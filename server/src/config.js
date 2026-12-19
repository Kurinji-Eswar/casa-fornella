import 'dotenv/config';
import crypto from 'crypto';

const env = process.env;
const prod = env.NODE_ENV === 'production';

function secret(name) {
  const v = env[name];
  if (v && v.length >= 32) return v;
  if (prod) throw new Error(`${name} must be set to a random string of at least 32 characters (see server/.env.example)`);
  console.warn(`[config] ${name} not set — using a random value; sessions reset on every restart (fine for local dev).`);
  return crypto.randomBytes(48).toString('hex');
}

export const config = {
  prod,
  port: Number(env.PORT) || 5000,
  // Production listens on localhost only (nginx is the way in); set HOST=0.0.0.0 to listen on every interface.
  host: env.HOST || (prod ? '127.0.0.1' : undefined),
  mongoUri: env.MONGO_URI,
  clientOrigin: (env.CLIENT_ORIGIN || 'http://localhost:5173').replace(/\/$/, ''),
  accessSecret: secret('JWT_SECRET'),
  refreshSecret: secret('JWT_REFRESH_SECRET'),
  resendKey: env.RESEND_API_KEY || '',
  brevoKey: env.BREVO_API_KEY || '',
  // Brevo sender: a sender email you verified in Brevo (Senders, Domains & Dedicated IPs → Senders). A Gmail address works.
  brevoSender: env.BREVO_SENDER_EMAIL || '',
  mailFrom: env.MAIL_FROM || 'Casa Fornella Pizzeria <onboarding@resend.dev>',
  storeInbox: env.STORE_INBOX || '',
  stockAlertTo: (env.STOCK_ALERT_EMAIL || '').split(',').map(s => s.trim()).filter(Boolean), // empty = every staff account
  stockCron: env.STOCK_CHECK_CRON || '*/10 * * * *',
  googleClientId: env.GOOGLE_CLIENT_ID || '',
  rzp: { keyId: env.RAZORPAY_KEY_ID || '', keySecret: env.RAZORPAY_KEY_SECRET || '', webhookSecret: env.RAZORPAY_WEBHOOK_SECRET || '' },
  // DEMO_MODE: simulated payments when Razorpay keys are missing, the demo customer account, dev codes in responses.
  demo: env.DEMO_MODE === 'true' && !prod,
  admin: { email: (env.ADMIN_EMAIL || '').toLowerCase(), password: env.ADMIN_PASSWORD || '', name: env.ADMIN_NAME || 'Casa Fornella Admin' },
  trustProxy: env.TRUST_PROXY === 'true',
  cookieSecure: env.COOKIE_SECURE ? env.COOKIE_SECURE === 'true' : prod && (env.CLIENT_ORIGIN || '').startsWith('https://'),
};
export const paymentsLive = () => Boolean(config.rzp.keyId && config.rzp.keySecret);
