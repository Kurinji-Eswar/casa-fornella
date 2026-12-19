import express from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { OAuth2Client } from 'google-auth-library';
import { config } from './config.js';
import { User, Token } from './models.js';
import { mails } from './mail.js';

/* ---------- sessions: short-lived access cookie + rotating refresh cookie (both httpOnly) ---------- */
export const ACCESS = 'cf_at', REFRESH = 'cf_rt';
const base = () => ({ httpOnly: true, sameSite: 'lax', secure: config.cookieSecure });
export function setSession(res, user) {
  const access = jwt.sign({ sub: user.id, role: user.role, v: user.tokenVersion }, config.accessSecret, { expiresIn: '15m' });
  const refresh = jwt.sign({ sub: user.id, v: user.tokenVersion }, config.refreshSecret, { expiresIn: '30d' });
  res.cookie(ACCESS, access, { ...base(), path: '/', maxAge: 15 * 60e3 });
  res.cookie(REFRESH, refresh, { ...base(), path: '/api/auth', maxAge: 30 * 864e5 });
}
export function clearSession(res) { res.clearCookie(ACCESS, { ...base(), path: '/' }); res.clearCookie(REFRESH, { ...base(), path: '/api/auth' }); }

/** Resolves the user from an access token string; throws with .code 'expired' | 'auth'. */
export async function userFromAccess(token) {
  if (!token) throw Object.assign(new Error('Please sign in'), { code: 'auth' });
  let p; try { p = jwt.verify(token, config.accessSecret); } catch (e) { throw Object.assign(new Error('Please sign in'), { code: e.name === 'TokenExpiredError' ? 'expired' : 'auth' }); }
  const u = await User.findById(p.sub);
  if (!u || u.tokenVersion !== p.v) throw Object.assign(new Error('Please sign in'), { code: 'auth' });
  return u;
}
export const requireAuth = roles => async (req, res, next) => {
  try {
    const u = await userFromAccess(req.cookies?.[ACCESS]);
    if (roles && !roles.includes(u.role)) return res.status(403).json({ message: 'You do not have access to this.' });
    req.user = u; next();
  } catch (e) { res.status(401).json({ message: 'Please sign in', code: e.code || 'auth' }); }
};
export const requireVerified = (req, res, next) => req.user.verified ? next() : res.status(403).json({ message: 'Verify your email before ordering. We sent you a 6-digit code.', code: 'unverified' });

/* ---------- helpers ---------- */
const sha = s => crypto.createHash('sha256').update(String(s)).digest('hex');
const same = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const parse = (schema, body) => { const r = schema.safeParse(body ?? {}); if (!r.success) throw Object.assign(new Error(r.error.issues[0]?.message || 'Invalid input'), { status: 400 }); return r.data; };
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const email = z.string().trim().toLowerCase().email('Enter a valid email address').max(254);
const password = z.string().min(8, 'Use a password of at least 8 characters').max(128);
const phone = z.string().trim().regex(/^(\+?\d[\d\s-]{7,15})?$/, 'Enter a valid phone number').optional().default('');

async function issueVerifyCode(user) {
  await Token.deleteMany({ user: user._id, kind: 'verify' });
  const code = String(crypto.randomInt(100000, 1000000));
  await Token.create({ user: user._id, kind: 'verify', hash: sha(code), expiresAt: new Date(Date.now() + 15 * 60e3) });
  await mails.verify(user.email, user.name, code);
  return code;
}

const google = config.googleClientId ? new OAuth2Client(config.googleClientId) : null;
const limiter = (max, windowMin, keyBody) => rateLimit({ windowMs: windowMin * 60e3, max, standardHeaders: 'draft-7', legacyHeaders: false,
  keyGenerator: keyBody ? req => `${req.ip}|${String(req.body?.email || '').toLowerCase()}` : undefined,
  message: { message: 'Too many attempts. Please wait a few minutes and try again.' } });

/* ---------- routes ---------- */
export function authRouter() {
  const r = express.Router();
  r.use(limiter(120, 15));

  r.post('/register', limiter(10, 60), wrap(async (req, res) => {
    const b = parse(z.object({ name: z.string().trim().min(1, 'Enter your name').max(80), email, password, phone }), req.body);
    if (await User.exists({ email: b.email })) return res.status(409).json({ message: 'An account with this email already exists. Try signing in.' });
    const user = await User.create({ name: b.name, email: b.email, phone: b.phone, passwordHash: await bcrypt.hash(b.password, 11) });
    const code = await issueVerifyCode(user);
    setSession(res, user);
    res.status(201).json({ user: user.toPublic(), ...(config.demo ? { devCode: code } : {}) });
  }));

  r.post('/verify', requireAuth(), wrap(async (req, res) => {
    const { code } = parse(z.object({ code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code') }), req.body);
    if (req.user.verified) return res.json({ user: req.user.toPublic() });
    const t = await Token.findOne({ user: req.user._id, kind: 'verify', expiresAt: { $gt: new Date() } });
    if (!t) return res.status(400).json({ message: 'That code has expired. Send a new one.' });
    if (t.attempts >= 5) return res.status(429).json({ message: 'Too many wrong codes. Send a new one.' });
    if (!same(t.hash, sha(code))) { t.attempts++; await t.save(); return res.status(400).json({ message: 'That code is not right. Check the latest email and try again.' }); }
    req.user.verified = true; await req.user.save(); await Token.deleteMany({ user: req.user._id, kind: 'verify' });
    res.json({ user: req.user.toPublic() });
  }));

  r.post('/verify/resend', limiter(4, 15), requireAuth(), wrap(async (req, res) => {
    if (req.user.verified) return res.status(400).json({ message: 'Your email is already verified.' });
    const code = await issueVerifyCode(req.user);
    res.json({ message: `We sent a new code to ${req.user.email}.`, ...(config.demo ? { devCode: code } : {}) });
  }));

  r.post('/login', limiter(10, 15, true), wrap(async (req, res) => {
    const b = parse(z.object({ email, password: z.string().min(1, 'Enter your password').max(128) }), req.body);
    const user = await User.findOne({ email: b.email });
    const ok = user?.passwordHash && await bcrypt.compare(b.password, user.passwordHash);
    if (!ok) return res.status(401).json({ message: user && !user.passwordHash ? 'This account uses Google sign-in. Continue with Google, or reset your password to add one.' : 'Incorrect email or password.' });
    setSession(res, user); res.json({ user: user.toPublic() });
  }));

  r.post('/google', limiter(20, 15), wrap(async (req, res) => {
    if (!google) return res.status(503).json({ message: 'Google sign-in is not set up on this server.' });
    const { credential } = parse(z.object({ credential: z.string().min(20) }), req.body);
    let p; try { p = (await google.verifyIdToken({ idToken: credential, audience: config.googleClientId })).getPayload(); } catch { return res.status(401).json({ message: 'Google sign-in failed. Please try again.' }); }
    if (!p?.email || !p.email_verified) return res.status(400).json({ message: 'Your Google account email is not verified.' });
    let user = await User.findOne({ $or: [{ googleId: p.sub }, { email: p.email.toLowerCase() }] });
    if (!user) user = await User.create({ name: p.name || p.email.split('@')[0], email: p.email, googleId: p.sub, verified: true });
    else { user.googleId = p.sub; user.verified = true; await user.save(); }
    setSession(res, user); res.json({ user: user.toPublic() });
  }));

  r.post('/refresh', wrap(async (req, res) => {
    try {
      const p = jwt.verify(req.cookies?.[REFRESH] || '', config.refreshSecret);
      const user = await User.findById(p.sub);
      if (!user || user.tokenVersion !== p.v) throw new Error('stale');
      setSession(res, user); res.json({ user: user.toPublic() });
    } catch { clearSession(res); res.status(401).json({ message: 'Please sign in', code: 'auth' }); }
  }));

  r.post('/logout', wrap(async (req, res) => {
    if (req.body?.all) { try { const u = await userFromAccess(req.cookies?.[ACCESS]); u.tokenVersion++; await u.save(); } catch { /* not signed in */ } }
    clearSession(res); res.json({ ok: true });
  }));

  r.post('/forgot', limiter(5, 60), wrap(async (req, res) => {
    const b = parse(z.object({ email }), req.body);
    const user = await User.findOne({ email: b.email }); let devLink;
    if (user) {
      await Token.deleteMany({ user: user._id, kind: 'reset' });
      const raw = crypto.randomBytes(32).toString('hex');
      await Token.create({ user: user._id, kind: 'reset', hash: sha(raw), expiresAt: new Date(Date.now() + 3600e3) });
      const link = `${config.clientOrigin}/reset?token=${raw}`; await mails.reset(user.email, user.name, link);
      if (config.demo) devLink = `/reset?token=${raw}`;
    }
    res.json({ message: 'If that email has an account, a reset link is on its way. It is valid for one hour.', ...(devLink ? { devLink } : {}) });
  }));

  r.post('/reset', limiter(10, 60), wrap(async (req, res) => {
    const b = parse(z.object({ token: z.string().regex(/^[a-f0-9]{64}$/, 'This reset link is invalid.'), password }), req.body);
    const t = await Token.findOne({ kind: 'reset', hash: sha(b.token), expiresAt: { $gt: new Date() } });
    if (!t) return res.status(400).json({ message: 'This reset link is invalid or has expired. Request a new one.' });
    const user = await User.findById(t.user); if (!user) return res.status(400).json({ message: 'This reset link is invalid.' });
    user.passwordHash = await bcrypt.hash(b.password, 11); user.tokenVersion++; user.verified = true; await user.save(); // the link proves the email
    await Token.deleteMany({ user: user._id, kind: 'reset' }); clearSession(res);
    res.json({ message: 'Password updated. Sign in with your new password.' });
  }));

  r.get('/me', requireAuth(), (req, res) => res.json({ user: req.user.toPublic() }));

  r.put('/profile', requireAuth(), wrap(async (req, res) => {
    const b = parse(z.object({
      name: z.string().trim().min(1).max(80).optional(), phone,
      addresses: z.array(z.object({ label: z.string().trim().min(1).max(30), line: z.string().trim().min(4).max(200), city: z.string().trim().max(60).default('Tiruchirappalli'), pin: z.string().regex(/^\d{6}$/, 'PIN codes have 6 digits'), default: z.boolean().optional() })).max(10).optional(),
    }), req.body);
    if (b.name) req.user.name = b.name; if (req.body?.phone !== undefined) req.user.phone = b.phone; if (b.addresses) req.user.addresses = b.addresses;
    await req.user.save(); res.json({ user: req.user.toPublic() });
  }));

  r.put('/password', requireAuth(), limiter(10, 60), wrap(async (req, res) => {
    const b = parse(z.object({ current: z.string().max(128).optional(), next: password }), req.body);
    if (req.user.passwordHash && !(b.current && await bcrypt.compare(b.current, req.user.passwordHash))) return res.status(400).json({ message: 'Your current password is not right.' });
    req.user.passwordHash = await bcrypt.hash(b.next, 11); req.user.tokenVersion++; await req.user.save();
    setSession(res, req.user); res.json({ message: 'Password changed. Other devices have been signed out.', user: req.user.toPublic() });
  }));

  return r;
}
export { parse, wrap };
