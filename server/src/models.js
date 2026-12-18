import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const Address = new Schema({ label: { type: String, trim: true }, line: { type: String, trim: true }, city: { type: String, trim: true }, pin: String, default: Boolean });

const UserSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  phone: { type: String, default: '' },
  passwordHash: String,
  googleId: { type: String, index: { unique: true, sparse: true } },
  role: { type: String, enum: ['customer', 'admin'], default: 'customer' },
  verified: { type: Boolean, default: false },
  addresses: [Address],
  tokenVersion: { type: Number, default: 0 }, // bump to sign this user out everywhere
}, { timestamps: true });
UserSchema.methods.toPublic = function toPublic() {
  return {
    id: this.id, name: this.name, email: this.email, phone: this.phone, role: this.role, verified: this.verified,
    addresses: this.addresses.map(a => ({ id: a.id, label: a.label, line: a.line, city: a.city, pin: a.pin, default: !!a.default })),
    hasPassword: Boolean(this.passwordHash), google: Boolean(this.googleId),
  };
};
export const User = model('User', UserSchema);

// One-time codes and links (email verification, password reset). Only a hash is stored; Mongo deletes them on expiry.
export const Token = model('Token', new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', index: true },
  kind: { type: String, enum: ['verify', 'reset'], required: true },
  hash: { type: String, required: true, index: true },
  attempts: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
}));

const ProductSchema = new Schema({
  slug: { type: String, unique: true, required: true },
  name: { type: String, required: true }, kind: String, desc: String, price: { type: Number, required: true, min: 0 }, image: String,
  category: { type: String, default: 'classic' }, recipe: [String], size: String, mins: { type: Number, default: 30 }, tags: [String],
  ingredients: [String], allergens: [String], vegetarian: Boolean, vegan: Boolean, veg: Boolean, spice: { type: Number, default: 0 },
  active: { type: Boolean, default: true },
}, { timestamps: true });
ProductSchema.methods.toPublic = function toPublic() {
  const o = this.toObject(); delete o._id; delete o.__v; delete o.createdAt; delete o.updatedAt; return { ...o, id: this.slug };
};
export const Product = model('Product', ProductSchema);

const IngredientSchema = new Schema({ key: { type: String, unique: true }, name: String, unit: String, stock: Number, min: Number, category: String, alertedAt: Date }); // min = low-stock alert threshold
IngredientSchema.methods.toPublic = function toPublic() { return { id: this.key, name: this.name, unit: this.unit, stock: this.stock, min: this.min, category: this.category, alerted: Boolean(this.alertedAt) }; };
export const Ingredient = model('Ingredient', IngredientSchema);

export const Movement = model('Movement', new Schema({ ingredient: String, ingredientKey: String, change: Number, reason: String, by: String, balance: Number }, { timestamps: true }));
export const Counter = model('Counter', new Schema({ _id: String, seq: Number }));
export const Catering = model('Catering', new Schema({ name: String, email: String, date: String, guests: Number, notes: String }, { timestamps: true }));

export const STATUSES = ['pending_payment', 'placed', 'preparing', 'baking', 'out_for_delivery', 'delivered', 'cancelled'];
const OrderSchema = new Schema({
  number: { type: String, unique: true, required: true },
  user: { type: Schema.Types.ObjectId, ref: 'User', index: true, required: true },
  customer: String, email: String, phone: String,
  items: [{ _id: false, name: String, qty: Number, price: Number, productId: String, custom: Schema.Types.Mixed, ingredients: [String], allergens: [String] }],
  sub: Number, pair: Number, code: Number, fee: Number, total: Number, promo: String,
  status: { type: String, enum: STATUSES, default: 'pending_payment', index: true },
  history: [{ _id: false, status: String, at: Date }],
  address: String, pin: String,
  payment: {
    status: { type: String, enum: ['created', 'paid', 'failed', 'refund_pending', 'refunded'], default: 'created' },
    provider: { type: String, enum: ['razorpay', 'mock'] },
    rzpOrderId: { type: String, index: true }, paymentId: { type: String, index: true }, refundId: String, method: String, paidAt: Date,
  },
  used: [{ _id: false, key: String, qty: Number }],
  refundNote: String, demoTrack: Boolean,
}, { timestamps: true });
OrderSchema.methods.toPublic = function toPublic() {
  return {
    id: this.number, customer: this.customer, items: this.items, sub: this.sub, pair: this.pair, code: this.code, fee: this.fee, total: this.total, promo: this.promo,
    status: this.status, history: this.history, address: this.address, createdAt: this.createdAt, payment: this.payment?.status, refund: this.refundNote || null,
  };
};
export const Order = model('Order', OrderSchema);

export async function nextOrderNumber() {
  const c = await Counter.findByIdAndUpdate('order', { $inc: { seq: 1 } }, { new: true, upsert: true });
  return `CF-${1000 + c.seq}`;
}
