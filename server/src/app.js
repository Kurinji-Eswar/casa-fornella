import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { parse as parseCookie } from 'cookie';
import cron from 'node-cron';
import bcrypt from 'bcryptjs';
import Razorpay from 'razorpay';
import { Server } from 'socket.io';
import { config, paymentsLive } from './config.js';
import { User, Product, Ingredient, Order } from './models.js';
import { authRouter, userFromAccess, ACCESS } from './auth.js';
import { shopRouter, webhookHandler } from './shop.js';
import { seedProducts, seedIngredients } from './seed.js';
import { checkLowStock } from './stock.js';

/** Builds the HTTP server, API and Socket.IO. `rzp` can be injected (tests); otherwise built from env keys. */
export function createApp({ rzp } = {}) {
  const app = express();
  if (config.trustProxy) app.set('trust proxy', 1);
  const server = http.createServer(app);
  const io = new Server(server, { cors: { origin: config.clientOrigin, credentials: true } });
  const razor = rzp ?? (paymentsLive() ? new Razorpay({ key_id: config.rzp.keyId, key_secret: config.rzp.keySecret }) : null);

  app.disable('x-powered-by');
  // Content-Security-Policy: only this site, Google Fonts, Razorpay Checkout and Google sign-in may load code or frames.
  app.use(helmet({
    crossOriginEmbedderPolicy: false,
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", 'https://checkout.razorpay.com', 'https://*.razorpay.com', 'https://accounts.google.com/gsi/client'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com', 'https://accounts.google.com/gsi/style'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
        connectSrc: ["'self'", 'https://*.razorpay.com', 'https://accounts.google.com/gsi/'],
        frameSrc: ['https://*.razorpay.com', 'https://accounts.google.com/gsi/'],
        workerSrc: ["'self'", 'blob:'],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'", 'https://*.razorpay.com'],
        frameAncestors: ["'self'"],
        upgradeInsecureRequests: [],
      },
    },
  }));
  app.use(cors({ origin: config.clientOrigin, credentials: true }));
  app.use(cookieParser());
  const shop = shopRouter({ io, rzp: razor });
  app.post('/api/payments/webhook', express.raw({ type: 'application/json', limit: '1mb' }), webhookHandler(shop));
  app.use(express.json({ limit: '100kb' }));
  // REVISION is written by the deploy pipeline (the git commit of this release); handy to confirm what is live.
  const revFile = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../REVISION');
  const rev = fs.existsSync(revFile) ? fs.readFileSync(revFile, 'utf8').trim().slice(0, 40) : 'dev';
  app.get('/api/health', (_q, res) => res.json({ ok: true, rev }));
  app.use('/api/auth', authRouter());
  app.use('/api', shop.router);
  app.use('/api', (_q, res) => res.status(404).json({ message: 'Not found' }));

  // In production the same server can serve the built client, so cookies stay first-party.
  const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
  if (config.prod && fs.existsSync(dist)) {
    app.use(express.static(dist, { index: false, maxAge: '1y', setHeaders: (res, f) => { if (f.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache'); } }));
    // a missing file (anything with an extension) is a real 404; every other path is a page of the app
    app.get('*', (q, res) => /\.[a-z0-9]{2,5}$/i.test(q.path) ? res.status(404).type('text').send('Not found') : res.sendFile(path.join(dist, 'index.html')));
  }

  app.use((e, _q, res, _n) => {
    if (e.status && e.status < 500) return res.status(e.status).json({ message: e.message });
    if (e.error?.description) { console.error('[razorpay]', e.error.description); return res.status(502).json({ message: 'The payment provider did not respond. Please try again.' }); }
    console.error(e); res.status(500).json({ message: 'Something went wrong. Please try again.' });
  });

  // Sockets: only signed-in users, and only for their own orders (staff see everything).
  io.use(async (socket, next) => {
    try { socket.data.user = await userFromAccess(parseCookie(socket.handshake.headers.cookie || '')[ACCESS]); next(); } catch { next(new Error('unauthorized')); }
  });
  io.on('connection', s => {
    const u = s.data.user;
    s.on('track', async number => { const o = await Order.findOne({ number: String(number) }).select('user'); if (o && (u.role === 'admin' || String(o.user) === u.id)) s.join(`order:${number}`); });
    s.on('admin', () => { if (u.role === 'admin') s.join('admin'); });
  });

  // Jobs: low-stock log; in demo mode, auto-advance orders whose owner pressed "run live demo".
  const FLOW = ['placed', 'preparing', 'out_for_delivery', 'delivered'];
  const runStockCheck = () => checkLowStock().catch(e => console.error('[stock]', e.message));
  const jobs = [cron.schedule(config.stockCron, runStockCheck, { timezone: 'Asia/Kolkata' })];
  const firstCheck = setTimeout(runStockCheck, 5000); // also check shortly after start
  const demoTimer = config.demo ? setInterval(async () => {
    for (const o of await Order.find({ demoTrack: true, status: { $in: FLOW.slice(0, -1) } })) await shop.setStatus(o, FLOW[FLOW.indexOf(o.status) + 1]);
  }, 12000) : null;

  return { app, server, io, stop: () => { clearTimeout(firstCheck); jobs.forEach(j => j.stop()); if (demoTimer) clearInterval(demoTimer); io.close(); } };
}

/** First boot: menu, stock, the admin from ADMIN_EMAIL/ADMIN_PASSWORD, and (demo mode only) a demo customer. */
export async function bootstrap() {
  if (!(await Product.countDocuments())) await Product.insertMany(seedProducts.map(({ id, ...p }) => ({ slug: id, ...p })));
  if (!(await Ingredient.countDocuments())) await Ingredient.insertMany(seedIngredients.map(({ id, ...i }) => ({ key: id, ...i })));
  if (config.admin.email && config.admin.password && !(await User.exists({ email: config.admin.email })))
    await User.create({ name: config.admin.name, email: config.admin.email, role: 'admin', verified: true, passwordHash: await bcrypt.hash(config.admin.password, 11) });
  if (config.demo && !(await User.exists({ email: 'aria@forno.test' })))
    await User.create({ name: 'Aria Rossi', email: 'aria@forno.test', phone: '+91 94430 12345', verified: true, passwordHash: await bcrypt.hash('Pizza@123', 11), addresses: [{ label: 'Home', line: '7 Bharathiyar Salai, Tennur', city: 'Tiruchirappalli', pin: '620017', default: true }] });
}
