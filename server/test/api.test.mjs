// End-to-end API tests against an in-memory MongoDB and a stand-in Razorpay client.
// Run: npm test   (needs network once to download the MongoDB binary)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import { MongoMemoryServer } from 'mongodb-memory-server';

const KEY_SECRET = 'test_key_secret_123', HOOK = 'test_webhook_secret_456';
Object.assign(process.env, { NODE_ENV: 'test', DEMO_MODE: 'true', JWT_SECRET: 'a'.repeat(40), JWT_REFRESH_SECRET: 'b'.repeat(40), RAZORPAY_KEY_ID: 'rzp_test_x', RAZORPAY_KEY_SECRET: KEY_SECRET, RAZORPAY_WEBHOOK_SECRET: HOOK, ADMIN_EMAIL: 'boss@casafornella.test', ADMIN_PASSWORD: 'Admin@12345', CLIENT_ORIGIN: 'http://localhost:5173' });

let mongo, srv, base, stop, mongoose, config;
const refunds = []; let n = 0;
const fakeRzp = { orders: { create: async ({ amount }) => ({ id: `order_T${++n}`, amount, currency: 'INR' }) }, payments: { fetch: async () => ({ method: 'upi' }), refund: async (pid, body) => { refunds.push({ pid, ...body }); return { id: `rfnd_${pid}` }; } } };
const sign = (s, d) => crypto.createHmac('sha256', s).update(d).digest('hex');

/** Tiny cookie-keeping client. */
function client() {
  const jar = {};
  const call = async (path, { method = 'GET', body, headers = {}, raw } = {}) => {
    const res = await fetch(base + path, { method, headers: { 'content-type': 'application/json', cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; '), ...headers }, body: raw ?? (body ? JSON.stringify(body) : undefined) });
    for (const c of res.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv.split('='); if (!v) delete jar[k]; else jar[k] = v; }
    let data = {}; try { data = await res.json(); } catch { /* empty */ }
    return { status: res.status, data, cookies: res.headers.getSetCookie() };
  };
  return { call, jar };
}

before(async () => {
  mongo = await MongoMemoryServer.create();
  process.env.MONGO_URI = mongo.getUri();
  mongoose = (await import('mongoose')).default; await mongoose.connect(process.env.MONGO_URI);
  ({ config } = await import('../src/config.js'));
  const { createApp, bootstrap } = await import('../src/app.js');
  await bootstrap(); const a = createApp({ rzp: fakeRzp }); stop = a.stop;
  await new Promise(r => a.server.listen(0, r)); srv = a.server; base = `http://127.0.0.1:${srv.address().port}/api`;
});
after(async () => { stop(); srv.close(); await mongoose.disconnect(); await mongo.stop(); });

const A = client(); let code;
test('register sets httpOnly cookies and sends a code', async () => {
  const r = await A.call('/auth/register', { method: 'POST', body: { name: 'Meena K', email: 'Meena@Example.com', password: 'longenough1', phone: '+91 98940 00000' } });
  assert.equal(r.status, 201); assert.equal(r.data.user.email, 'meena@example.com'); assert.equal(r.data.user.verified, false);
  assert.ok(r.cookies.some(c => c.startsWith('cf_at=') && /HttpOnly/i.test(c))); assert.ok(r.cookies.some(c => c.startsWith('cf_rt=') && /Path=\/api\/auth/i.test(c)));
  code = r.data.devCode; assert.match(code, /^\d{6}$/);
  assert.equal((await A.call('/auth/register', { method: 'POST', body: { name: 'X', email: 'meena@example.com', password: 'longenough1' } })).status, 409);
  assert.equal((await A.call('/auth/register', { method: 'POST', body: { name: 'X', email: 'bad', password: 'short' } })).status, 400);
});
test('ordering is blocked until the email is verified', async () => {
  const r = await A.call('/orders', { method: 'POST', body: { items: [{ productId: 'margherita', qty: 1 }], address: '5 Sastri Road, Thillai Nagar', pin: '620018' } });
  assert.equal(r.status, 403); assert.equal(r.data.code, 'unverified');
});
test('verification code: wrong then right', async () => {
  const wrong = code === '111111' ? '222222' : '111111';
  assert.equal((await A.call('/auth/verify', { method: 'POST', body: { code: wrong } })).status, 400);
  const r = await A.call('/auth/verify', { method: 'POST', body: { code } }); assert.equal(r.status, 200); assert.equal(r.data.user.verified, true);
});
test('refresh rotates, logout clears, login works, wrong password refused', async () => {
  assert.equal((await A.call('/auth/refresh', { method: 'POST' })).status, 200);
  assert.equal((await A.call('/auth/logout', { method: 'POST' })).status, 200);
  assert.equal((await A.call('/auth/me')).status, 401);
  assert.equal((await A.call('/auth/login', { method: 'POST', body: { email: 'meena@example.com', password: 'nope-nope' } })).status, 401);
  const r = await A.call('/auth/login', { method: 'POST', body: { email: 'MEENA@example.com', password: 'longenough1' } }); assert.equal(r.status, 200);
  assert.equal((await A.call('/auth/me')).data.user.name, 'Meena K');
});

let o1, o2;
test('order: server prices it, promo applies, PIN is checked, Razorpay order is created', async () => {
  assert.equal((await A.call('/orders', { method: 'POST', body: { items: [{ productId: 'margherita', qty: 1 }], address: '5 Sastri Road, Thillai Nagar', pin: '400050' } })).status, 400);
  assert.equal((await A.call('/promo/validate', { method: 'POST', body: { code: 'first10' } })).status, 200);
  const r = await A.call('/orders', { method: 'POST', body: { items: [{ productId: 'margherita', qty: 2, price: 1 }, { custom: { base: 'thin', sauce: 'pesto', cheese: 'buffalo', veg: ['basil', 'basil'] }, qty: 1 }], address: '5 Sastri Road, Thillai Nagar', pin: '620018', promo: 'FIRST10' } });
  assert.equal(r.status, 201); o1 = r.data.order;
  // 2×399 + (249+20+40+70+20) = 1197; pair −100; FIRST10 10% of 1097 = 110 (cap 150); fee 0 (≥799)
  assert.deepEqual([o1.sub, o1.pair, o1.code, o1.fee, o1.total], [1197, 100, 110, 0, 987]);
  assert.equal(o1.status, 'pending_payment'); assert.equal(r.data.payment.provider, 'razorpay'); assert.equal(r.data.payment.amount, 98700); assert.equal(r.data.payment.key, 'rzp_test_x');
  assert.match(o1.id, /^CF-\d+$/); o1.rzp = r.data.payment.orderId;
  assert.equal((await A.call('/orders', { method: 'POST', body: { items: [{ custom: { base: 'thin', sauce: 'nope', cheese: 'buffalo', veg: [] }, qty: 1 }], address: '5 Sastri Road, Thillai Nagar', pin: '620018' } })).status, 400);
});
test('unpaid orders are hidden from history', async () => { assert.equal((await A.call('/orders/mine')).data.length, 0); });
test('payment verify: forged signature refused, real one marks paid and uses stock', async () => {
  const bad = await A.call('/payments/verify', { method: 'POST', body: { orderId: o1.id, razorpay_order_id: o1.rzp, razorpay_payment_id: 'pay_1', razorpay_signature: 'f'.repeat(64) } });
  assert.equal(bad.status, 400);
  const { Ingredient } = await import('../src/models.js'); const before = (await Ingredient.findOne({ key: 'classic' })).stock;
  const ok = await A.call('/payments/verify', { method: 'POST', body: { orderId: o1.id, razorpay_order_id: o1.rzp, razorpay_payment_id: 'pay_1', razorpay_signature: sign(KEY_SECRET, `${o1.rzp}|pay_1`) } });
  assert.equal(ok.status, 200); assert.equal(ok.data.order.status, 'placed'); assert.equal(ok.data.order.payment, 'paid');
  assert.ok((await Ingredient.findOne({ key: 'classic' })).stock < before);
  const again = await A.call('/payments/verify', { method: 'POST', body: { orderId: o1.id, razorpay_order_id: o1.rzp, razorpay_payment_id: 'pay_1', razorpay_signature: sign(KEY_SECRET, `${o1.rzp}|pay_1`) } });
  assert.equal(again.data.order.status, 'placed'); // idempotent
  assert.equal((await A.call('/orders/mine')).data.length, 1);
  assert.equal((await A.call('/promo/validate', { method: 'POST', body: { code: 'FIRST10' } })).status, 400); // used up
});
test('webhook: bad signature refused; payment.captured marks a second order paid', async () => {
  const r = await A.call('/orders', { method: 'POST', body: { items: [{ productId: 'diavola', qty: 1 }], address: '5 Sastri Road, Thillai Nagar', pin: '620006' } }); o2 = r.data.order; o2.rzp = r.data.payment.orderId;
  assert.equal(o2.fee, 39);
  const body = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_2', order_id: o2.rzp, method: 'card' } } } });
  assert.equal((await A.call('/payments/webhook', { method: 'POST', raw: body, headers: { 'x-razorpay-signature': 'nope' } })).status, 400);
  assert.equal((await A.call('/payments/webhook', { method: 'POST', raw: body, headers: { 'x-razorpay-signature': sign(HOOK, body) } })).status, 200);
  assert.equal((await A.call(`/orders/${o2.id}`)).data.payment, 'paid');
});
test('cancel before the kitchen starts refunds through Razorpay; refund.processed completes it', async () => {
  const r = await A.call(`/orders/${o2.id}/cancel`, { method: 'POST' });
  assert.equal(r.data.status, 'cancelled'); assert.equal(r.data.payment, 'refund_pending'); assert.deepEqual(refunds.at(-1).pid, 'pay_2'); assert.equal(refunds.at(-1).amount, o2.total * 100);
  const body = JSON.stringify({ event: 'refund.processed', payload: { refund: { entity: { id: 'rfnd_pay_2', payment_id: 'pay_2' } } } });
  await A.call('/payments/webhook', { method: 'POST', raw: body, headers: { 'x-razorpay-signature': sign(HOOK, body) } });
  assert.equal((await A.call(`/orders/${o2.id}`)).data.payment, 'refunded');
});
test('other users cannot see or cancel my order; staff routes need the admin role', async () => {
  const B = client(); await B.call('/auth/register', { method: 'POST', body: { name: 'Ravi', email: 'ravi@example.com', password: 'longenough2' } });
  assert.equal((await B.call(`/orders/${o1.id}`)).status, 404); assert.equal((await B.call(`/orders/${o1.id}/cancel`, { method: 'POST' })).status, 404);
  assert.equal((await B.call('/admin/stats')).status, 403);
  const S = client(); assert.equal((await S.call('/auth/login', { method: 'POST', body: { email: 'boss@casafornella.test', password: 'Admin@12345' } })).status, 200);
  const st = await S.call('/admin/stats'); assert.equal(st.status, 200); assert.equal(st.data.revenue, o1.total); assert.equal(st.data.series.length, 7);
  const p = await S.call(`/admin/orders/${o1.id}`, { method: 'PATCH', body: { status: 'preparing' } }); assert.equal(p.data.status, 'preparing');
  assert.equal((await A.call(`/orders/${o1.id}/cancel`, { method: 'POST' })).status, 400); // kitchen started
});
test('forgot/reset: single-use link, signs out old sessions', async () => {
  const f = await A.call('/auth/forgot', { method: 'POST', body: { email: 'meena@example.com' } }); const token = f.data.devLink.split('token=')[1];
  assert.equal((await A.call('/auth/forgot', { method: 'POST', body: { email: 'nobody@example.com' } })).data.devLink, undefined);
  assert.equal((await A.call('/auth/reset', { method: 'POST', body: { token, password: 'brandnew99' } })).status, 200);
  assert.equal((await A.call('/auth/reset', { method: 'POST', body: { token, password: 'brandnew99' } })).status, 400);
  assert.equal((await A.call('/auth/login', { method: 'POST', body: { email: 'meena@example.com', password: 'brandnew99' } })).status, 200);
});
test('test-mode payments when Razorpay keys are absent', async () => {
  const keep = config.rzp.keyId; config.rzp.keyId = '';
  try {
    const r = await A.call('/orders', { method: 'POST', body: { items: [{ productId: 'garden', qty: 1 }], address: '5 Sastri Road, Thillai Nagar', pin: '620018' } });
    assert.equal(r.data.payment.provider, 'mock');
    assert.equal((await A.call('/payments/mock', { method: 'POST', body: { orderId: r.data.order.id, ok: false } })).status, 402);
    const ok = await A.call('/payments/mock', { method: 'POST', body: { orderId: r.data.order.id, ok: true } }); assert.equal(ok.data.order.status, 'placed');
  } finally { config.rzp.keyId = keep; }
});
test('sockets reject visitors who are not signed in', async () => {
  const { io } = await import('socket.io-client');
  const err = await new Promise(res => { const s = io(base.replace('/api', ''), { transports: ['websocket'], reconnection: false }); s.on('connect_error', e => { s.close(); res(e.message); }); s.on('connect', () => { s.close(); res('connected'); }); });
  assert.equal(err, 'unauthorized');
});
test('low-stock alert: emails staff once, re-arms after restock; threshold is editable', async () => {
  const { checkLowStock } = await import('../src/stock.js'); const { Ingredient } = await import('../src/models.js');
  const S = client(); await S.call('/auth/login', { method: 'POST', body: { email: 'boss@casafornella.test', password: 'Admin@12345' } });
  await Ingredient.updateMany({}, { $unset: { alertedAt: 1 } }); await Ingredient.updateMany({}, { $set: { stock: 100 } });
  assert.equal((await S.call('/admin/inventory/classic', { method: 'PATCH', body: { min: 20 } })).data.min, 20);
  assert.equal((await S.call('/admin/inventory/classic/adjust', { method: 'POST', body: { delta: -85, reason: 'Wastage' } })).data.stock, 15);
  const first = await checkLowStock(); assert.deepEqual(first.map(i => i.name), ['Classic dough']);
  assert.equal((await checkLowStock()).length, 0); // no repeat while still low
  await S.call('/admin/inventory/classic/adjust', { method: 'POST', body: { delta: 30, reason: 'Restock' } });
  assert.equal((await checkLowStock()).length, 0); // above threshold again: quiet, re-armed
  await S.call('/admin/inventory/classic/adjust', { method: 'POST', body: { delta: -40, reason: 'Wastage' } });
  assert.equal((await checkLowStock()).length, 1); // alerts again
  assert.equal((await A.call('/admin/inventory/classic', { method: 'PATCH', body: { min: 1 } })).status, 403);
});
