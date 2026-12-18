import express from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { config, paymentsLive } from './config.js';
import { User, Product, Ingredient, Movement, Order, Catering, STATUSES, nextOrderNumber } from './models.js';
import { requireAuth, requireVerified, parse, wrap } from './auth.js';
import { SERVED_PINS, quote } from './pricing.js';
import { BUILDER, facts } from './seed.js';
import { mails } from './mail.js';

const hmac = (secret, data) => crypto.createHmac('sha256', secret).update(data).digest('hex');
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const PAID = ['paid', 'refund_pending', 'refunded'];

/**
 * Catalogue, orders, Razorpay payments (create → verify signature → webhook → refunds) and admin routes.
 * `rzp` is a Razorpay client (or a stand-in in tests); null means payments are not configured.
 */
export function shopRouter({ io, rzp }) {
  const r = express.Router();
  const emitOrder = o => { io?.to(`order:${o.number}`).emit('order:update', o.toPublic()); io?.to('admin').emit('order:update', o.toPublic()); };
  const setStatus = async (o, status) => { o.status = status; o.history.push({ status, at: new Date() }); await o.save(); emitOrder(o); };

  /* ---------- stock ---------- */
  async function consume(order) {
    const used = [];
    for (const it of order.items) {
      const keys = it.custom ? [it.custom.base, it.custom.sauce, it.custom.cheese, ...(it.custom.veg || [])] : ((await Product.findOne({ slug: it.productId }))?.recipe || []);
      for (const key of keys) {
        const row = await Ingredient.findOne({ key }); if (!row) continue;
        const per = { base: 0.25, sauce: 0.08, cheese: 0.12 }[row.category] ?? 0.04, q = +Math.min(row.stock, per * it.qty).toFixed(2);
        if (q <= 0) continue;
        const upd = await Ingredient.findOneAndUpdate({ key }, { $inc: { stock: -q } }, { new: true });
        used.push({ key, qty: q }); await Movement.create({ ingredient: row.name, ingredientKey: key, change: -q, reason: `Order ${order.number}`, by: 'system', balance: +upd.stock.toFixed(2) });
        if (upd.stock <= upd.min) io?.to('admin').emit('stock:low', upd.toPublic());
      }
    }
    order.used = used;
  }
  async function restock(order) {
    for (const { key, qty } of order.used || []) {
      const upd = await Ingredient.findOneAndUpdate({ key }, { $inc: { stock: qty } }, { new: true });
      if (upd) await Movement.create({ ingredient: upd.name, ingredientKey: key, change: qty, reason: `Cancelled ${order.number}`, by: 'system', balance: +upd.stock.toFixed(2) });
    }
    order.used = [];
  }

  /** Idempotent: safe to call from the browser callback and the webhook. */
  async function markPaid(order, { paymentId, method }) {
    const fresh = await Order.findOneAndUpdate({ _id: order._id, 'payment.status': { $in: ['created', 'failed'] } },
      { $set: { 'payment.status': 'paid', 'payment.paymentId': paymentId, 'payment.method': method || '', 'payment.paidAt': new Date(), status: 'placed' }, $push: { history: { status: 'placed', at: new Date() } } }, { new: true });
    if (!fresh) return Order.findById(order._id); // already paid
    await consume(fresh); await fresh.save();
    io?.to('admin').emit('order:new', fresh.toPublic()); emitOrder(fresh);
    mails.orderConfirmed(fresh.email, fresh);
    return fresh;
  }

  async function cancelOrder(order, by) {
    if (order.status === 'cancelled') return order;
    if (order.payment.status === 'paid') {
      if (order.payment.provider === 'razorpay' && rzp) {
        const refund = await rzp.payments.refund(order.payment.paymentId, { amount: Math.round(order.total * 100), notes: { order: order.number, by } });
        order.payment.refundId = refund.id; order.payment.status = 'refund_pending';
        order.refundNote = 'Refund started to your original payment method. Banks usually take 5–7 working days.';
      } else { order.payment.status = 'refunded'; order.refundNote = 'Refunded (test payment, no money moved).'; }
      await restock(order);
    } else order.refundNote = null;
    await setStatus(order, 'cancelled');
    if (order.payment.status !== 'created') mails.refund(order.email, order);
    return order;
  }

  /* ---------- catalogue & info ---------- */
  r.get('/products', wrap(async (_q, res) => res.json((await Product.find({ active: true }).sort({ createdAt: 1 })).map(p => p.toPublic()))));
  r.get('/products/:id', wrap(async (req, res) => { const p = await Product.findOne({ slug: req.params.id, active: true }); p ? res.json(p.toPublic()) : res.status(404).json({ message: 'Not found' }); }));
  r.get('/builder', (_q, res) => res.json(BUILDER));
  r.get('/info', (_q, res) => res.json({ pins: SERVED_PINS, payments: paymentsLive() ? 'razorpay' : config.demo ? 'mock' : 'off', google: Boolean(config.googleClientId) }));
  r.post('/catering', wrap(async (req, res) => {
    const b = parse(z.object({ name: z.string().trim().min(1).max(80), email: z.string().trim().email(), date: z.string().max(20).optional().default(''), guests: z.coerce.number().int().min(10, 'Catering starts at 10 guests').max(500), notes: z.string().max(2000).optional().default('') }), req.body);
    await Catering.create(b); if (config.storeInbox) mails.catering(config.storeInbox, b);
    res.status(201).json({ message: `Thanks ${b.name.split(' ')[0]}! We'll email ${b.email} within one working day with a quote.` });
  }));

  /* ---------- orders ---------- */
  const hasPaidOrder = user => Order.exists({ user: user._id, 'payment.status': { $in: ['paid', 'refund_pending'] }, status: { $ne: 'cancelled' } });
  r.post('/promo/validate', requireAuth(), wrap(async (req, res) => {
    const code = String(req.body?.code || '').trim().toUpperCase();
    if (code !== 'FIRST10') return res.status(404).json({ message: 'That code is not valid. Try FIRST10 on your first order.' });
    if (await hasPaidOrder(req.user)) return res.status(400).json({ message: 'FIRST10 is for first orders only, and this account already has one.' });
    res.json({ code, message: '10% off your first order (up to ₹150).' });
  }));

  const ItemSchema = z.object({
    productId: z.string().max(60).optional(), qty: z.coerce.number().int().min(1).max(20),
    custom: z.object({ base: z.string(), sauce: z.string(), cheese: z.string(), veg: z.array(z.string()).max(9).default([]) }).optional(),
  }).refine(i => Boolean(i.productId) !== Boolean(i.custom), 'Each item must be a menu pizza or a custom pizza');
  const pick = (list, id) => list.find(x => x.id === id);

  r.post('/orders', requireAuth(), requireVerified, wrap(async (req, res) => {
    const b = parse(z.object({ items: z.array(ItemSchema).min(1, 'Your bag is empty').max(30), address: z.string().trim().min(8, 'Enter your full address').max(300), pin: z.string().regex(/^\d{6}$/, 'Enter a 6-digit PIN code'), promo: z.string().trim().toUpperCase().max(20).optional().nullable() }), req.body);
    if (!SERVED_PINS[b.pin]) return res.status(400).json({ message: `We don't deliver to ${b.pin} yet.` });
    if (!paymentsLive() && !config.demo) return res.status(503).json({ message: 'Online payments are not available right now. Please call us to order.' });
    const lines = [];
    for (const it of b.items) {
      if (it.custom) {
        const c = it.custom, base = pick(BUILDER.bases, c.base), sauce = pick(BUILDER.sauces, c.sauce), cheese = pick(BUILDER.cheeses, c.cheese), veg = [...new Set(c.veg)].map(v => pick(BUILDER.veg, v));
        if (!base || !sauce || !cheese || veg.some(v => !v)) return res.status(400).json({ message: 'One of your custom pizza choices is no longer available.' });
        const price = BUILDER.basePrice + base.price + sauce.price + cheese.price + veg.reduce((s, v) => s + v.price, 0);
        const f = facts([c.base, c.sauce, c.cheese, ...veg.map(v => v.id)]);
        lines.push({ name: 'Custom pizza', qty: it.qty, price, custom: { base: c.base, sauce: c.sauce, cheese: c.cheese, veg: veg.map(v => v.id) }, ingredients: f.ingredients, allergens: f.allergens });
      } else {
        const p = await Product.findOne({ slug: it.productId, active: true });
        if (!p) return res.status(400).json({ message: 'An item in your bag is no longer on the menu. Remove it and try again.' });
        lines.push({ name: p.name, qty: it.qty, price: p.price, productId: p.slug, ingredients: p.ingredients, allergens: p.allergens });
      }
    }
    const first = !(await hasPaidOrder(req.user));
    if (b.promo && (b.promo !== 'FIRST10' || !first)) return res.status(400).json({ message: 'That promo code can no longer be applied. Remove it and try again.' });
    const q = quote(lines, b.promo || null, first);
    const order = await Order.create({
      number: await nextOrderNumber(), user: req.user._id, customer: req.user.name, email: req.user.email, phone: req.user.phone,
      items: lines, ...q, promo: q.code ? 'FIRST10' : null, status: 'pending_payment', history: [{ status: 'pending_payment', at: new Date() }],
      address: `${b.address}, ${SERVED_PINS[b.pin]}, Tiruchirappalli ${b.pin}`, pin: b.pin, payment: { status: 'created', provider: paymentsLive() ? 'razorpay' : 'mock' },
    });
    if (order.payment.provider === 'razorpay') {
      const ro = await rzp.orders.create({ amount: Math.round(q.total * 100), currency: 'INR', receipt: order.number, notes: { order: order.number, user: req.user.id } });
      order.payment.rzpOrderId = ro.id; await order.save();
      return res.status(201).json({ order: order.toPublic(), payment: { provider: 'razorpay', key: config.rzp.keyId, orderId: ro.id, amount: ro.amount, currency: 'INR', name: 'Casa Fornella Pizzeria', description: `Order ${order.number}`, prefill: { name: req.user.name, email: req.user.email, contact: req.user.phone || undefined } } });
    }
    res.status(201).json({ order: order.toPublic(), payment: { provider: 'mock', amount: Math.round(q.total * 100) } });
  }));

  const mine = (req, number) => Order.findOne({ number, user: req.user._id });
  r.get('/orders/mine', requireAuth(), wrap(async (req, res) => res.json((await Order.find({ user: req.user._id, 'payment.status': { $in: PAID } }).sort({ createdAt: -1 }).limit(50)).map(o => o.toPublic()))));
  r.get('/orders/:id', requireAuth(), wrap(async (req, res) => {
    const o = await Order.findOne({ number: req.params.id, ...(req.user.role === 'admin' ? {} : { user: req.user._id }) });
    o ? res.json(o.toPublic()) : res.status(404).json({ message: 'Order not found' });
  }));
  r.post('/orders/:id/cancel', requireAuth(), wrap(async (req, res) => {
    const o = await mine(req, req.params.id); if (!o) return res.status(404).json({ message: 'Order not found' });
    if (o.status !== 'placed' && o.status !== 'pending_payment') return res.status(400).json({ message: 'The kitchen has already started on this order, so it can no longer be cancelled.' });
    res.json((await cancelOrder(o, 'customer')).toPublic());
  }));
  if (config.demo) r.post('/orders/:id/simulate', requireAuth(), wrap(async (req, res) => { const o = await mine(req, req.params.id); if (!o) return res.status(404).json({ message: 'Not found' }); o.demoTrack = true; await o.save(); res.json({ ok: true }); }));

  /* ---------- payments ---------- */
  r.post('/payments/verify', requireAuth(), wrap(async (req, res) => {
    const b = parse(z.object({ orderId: z.string(), razorpay_order_id: z.string(), razorpay_payment_id: z.string(), razorpay_signature: z.string() }), req.body);
    const o = await mine(req, b.orderId);
    if (!o || o.payment.provider !== 'razorpay' || o.payment.rzpOrderId !== b.razorpay_order_id) return res.status(400).json({ message: 'Payment does not match this order.' });
    if (!same(hmac(config.rzp.keySecret, `${b.razorpay_order_id}|${b.razorpay_payment_id}`), b.razorpay_signature)) return res.status(400).json({ message: 'We could not confirm this payment. If money was taken it will be refunded automatically.' });
    let method = ''; try { method = (await rzp.payments.fetch(b.razorpay_payment_id))?.method || ''; } catch { /* optional detail */ }
    res.json({ order: (await markPaid(o, { paymentId: b.razorpay_payment_id, method })).toPublic() });
  }));
  r.post('/payments/failed', requireAuth(), wrap(async (req, res) => {
    const o = await mine(req, String(req.body?.orderId || ''));
    if (o && o.payment.status === 'created') { o.payment.status = 'failed'; await o.save(); }
    res.json({ ok: true });
  }));
  if (config.demo) r.post('/payments/mock', requireAuth(), wrap(async (req, res) => {
    const o = await mine(req, String(req.body?.orderId || '')); if (!o || o.payment.provider !== 'mock') return res.status(400).json({ message: 'Not a test-mode order.' });
    if (!req.body?.ok) { o.payment.status = 'failed'; await o.save(); return res.status(402).json({ message: 'Test payment failed. Nothing was charged.' }); }
    res.json({ order: (await markPaid(o, { paymentId: `pay_test_${crypto.randomBytes(6).toString('hex')}`, method: 'test' })).toPublic() });
  }));

  /* ---------- admin ---------- */
  const admin = requireAuth(['admin']);
  r.get('/admin/stats', admin, wrap(async (_q, res) => {
    const paid = { 'payment.status': { $in: ['paid'] }, status: { $ne: 'cancelled' } };
    const [revenueAgg, orders, active, customers, lowStock] = await Promise.all([
      Order.aggregate([{ $match: paid }, { $group: { _id: null, sum: { $sum: '$total' } } }]), Order.countDocuments({ 'payment.status': { $in: PAID } }),
      Order.countDocuments({ status: { $in: ['placed', 'preparing', 'baking', 'out_for_delivery'] } }), User.countDocuments({ role: 'customer' }),
      Ingredient.countDocuments({ $expr: { $lte: ['$stock', '$min'] } }),
    ]);
    const since = new Date(); since.setHours(0, 0, 0, 0); since.setDate(since.getDate() - 6);
    const days = await Order.aggregate([{ $match: { ...paid, createdAt: { $gte: since } } }, { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Kolkata' } }, revenue: { $sum: '$total' } } }]);
    const series = Array.from({ length: 7 }, (_, i) => { const d = new Date(since); d.setDate(d.getDate() + i); const k = d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }); return { day: d.toLocaleDateString('en', { weekday: 'short' }), revenue: days.find(x => x._id === k)?.revenue || 0 }; });
    res.json({ orders, revenue: revenueAgg[0]?.sum || 0, active, lowStock, customers, series });
  }));
  r.get('/admin/orders', admin, wrap(async (_q, res) => res.json((await Order.find({ 'payment.status': { $in: PAID } }).sort({ createdAt: -1 }).limit(200)).map(o => o.toPublic()))));
  r.patch('/admin/orders/:id', admin, wrap(async (req, res) => {
    const { status } = parse(z.object({ status: z.enum(STATUSES.filter(s => s !== 'pending_payment' && s !== 'baking')) }), req.body);
    const o = await Order.findOne({ number: req.params.id }); if (!o) return res.status(404).json({ message: 'Not found' });
    if (status === 'cancelled') await cancelOrder(o, req.user.email); else await setStatus(o, status);
    res.json(o.toPublic());
  }));
  r.get('/admin/inventory', admin, wrap(async (_q, res) => res.json((await Ingredient.find().sort({ category: 1, name: 1 })).map(i => i.toPublic()))));
  r.post('/admin/inventory', admin, wrap(async (req, res) => {
    const b = parse(z.object({ name: z.string().trim().min(2).max(60), unit: z.string().trim().max(8).default('kg'), stock: z.coerce.number().min(0).default(0), min: z.coerce.number().min(0).default(5), category: z.enum(['base', 'sauce', 'cheese', 'topping', 'other']).default('other') }), req.body);
    const key = b.name.toLowerCase().replace(/\W+/g, '-'); if (await Ingredient.exists({ key })) return res.status(409).json({ message: 'That ingredient already exists.' });
    res.status(201).json((await Ingredient.create({ key, ...b })).toPublic());
  }));
  r.post('/admin/inventory/:id/adjust', admin, wrap(async (req, res) => {
    const b = parse(z.object({ delta: z.coerce.number().refine(n => n !== 0 && Math.abs(n) < 10000, 'Enter a non-zero amount'), reason: z.string().max(60).default('Manual adjustment') }), req.body);
    const row = await Ingredient.findOneAndUpdate({ key: req.params.id, stock: { $gte: -b.delta } }, { $inc: { stock: b.delta } }, { new: true });
    if (!row) return res.status(400).json({ message: 'Stock cannot go below zero.' });
    await Movement.create({ ingredient: row.name, ingredientKey: row.key, change: b.delta, reason: b.reason, by: req.user.name, balance: +row.stock.toFixed(2) });
    if (row.stock <= row.min) io?.to('admin').emit('stock:low', row.toPublic()); res.json(row.toPublic());
  }));
  r.patch('/admin/inventory/:id', admin, wrap(async (req, res) => {
    const b = parse(z.object({ min: z.coerce.number().min(0, 'Threshold cannot be negative').max(100000) }), req.body);
    const row = await Ingredient.findOne({ key: req.params.id }); if (!row) return res.status(404).json({ message: 'Not found' });
    row.min = b.min; if (row.stock > row.min) row.alertedAt = undefined; await row.save(); res.json(row.toPublic());
  }));
  r.get('/admin/movements', admin, wrap(async (_q, res) => res.json((await Movement.find().sort({ createdAt: -1 }).limit(100)).map(m => ({ id: m.id, ingredient: m.ingredient, ingredientId: m.ingredientKey, change: m.change, reason: m.reason, by: m.by, at: m.createdAt, balance: m.balance })))));
  const ProductInput = z.object({ name: z.string().trim().min(2).max(60), price: z.coerce.number().int().min(1).max(5000), desc: z.string().trim().max(400).default(''), kind: z.string().trim().max(40).default('New'), category: z.enum(['classic', 'veg', 'meat', 'seafood']).default('classic'), recipe: z.array(z.string()).max(12).optional(), image: z.string().max(200).optional() });
  const withFacts = (b, recipe) => { const f = facts(recipe); return { ...b, recipe, ingredients: f.ingredients, allergens: f.allergens, vegetarian: f.vegetarian, vegan: f.vegan, veg: f.vegetarian, spice: f.spice }; };
  r.post('/admin/products', admin, wrap(async (req, res) => {
    const b = parse(ProductInput, req.body); const recipe = b.recipe?.length ? b.recipe : ['classic', 'marinara', 'mozzarella'];
    let slug = b.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); if (await Product.exists({ slug })) slug += '-' + crypto.randomBytes(2).toString('hex');
    res.status(201).json((await Product.create({ slug, image: b.image || '/img/pizza/margherita.webp', size: '12 inch · 8 slices · serves 1–2', tags: [], ...withFacts(b, recipe) })).toPublic());
  }));
  r.put('/admin/products/:id', admin, wrap(async (req, res) => {
    const b = parse(ProductInput.partial(), req.body); const p = await Product.findOne({ slug: req.params.id }); if (!p) return res.status(404).json({ message: 'Not found' });
    Object.assign(p, b.recipe ? withFacts(b, b.recipe) : b); await p.save(); res.json(p.toPublic());
  }));
  r.delete('/admin/products/:id', admin, wrap(async (req, res) => { await Product.updateOne({ slug: req.params.id }, { active: false }); res.json({ ok: true }); }));

  return { router: r, markPaid, cancelOrder, setStatus };
}

/** Razorpay webhook: must receive the raw body to check the signature. */
export function webhookHandler({ markPaid }) {
  return async (req, res) => {
    const sig = req.get('x-razorpay-signature') || '';
    if (!config.rzp.webhookSecret || !same(hmac(config.rzp.webhookSecret, req.body), sig)) return res.status(400).json({ message: 'Bad signature' });
    let evt; try { evt = JSON.parse(req.body.toString('utf8')); } catch { return res.status(400).end(); }
    try {
      const pay = evt.payload?.payment?.entity, refund = evt.payload?.refund?.entity;
      if ((evt.event === 'payment.captured' || evt.event === 'order.paid') && pay?.order_id) {
        const o = await Order.findOne({ 'payment.rzpOrderId': pay.order_id }); if (o) await markPaid(o, { paymentId: pay.id, method: pay.method });
      } else if (evt.event === 'payment.failed' && pay?.order_id) {
        await Order.updateOne({ 'payment.rzpOrderId': pay.order_id, 'payment.status': 'created' }, { 'payment.status': 'failed' });
      } else if (evt.event === 'refund.processed' && refund?.payment_id) {
        await Order.updateOne({ 'payment.paymentId': refund.payment_id }, { 'payment.status': 'refunded', refundNote: 'Refund processed to your original payment method.' });
      }
    } catch (e) { console.error('[webhook]', e.message); return res.status(500).end(); } // Razorpay retries on non-2xx
    res.json({ ok: true });
  };
}
