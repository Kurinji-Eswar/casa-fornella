// Make (or fix) a staff account in the real database using ADMIN_EMAIL / ADMIN_PASSWORD from server/.env.
// Usage: npm run make-admin            -> uses .env values
//        npm run make-admin -- --remove-placeholder   -> also deletes the old you@example.com account
import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User } from '../src/models.js';

const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase(), password = process.env.ADMIN_PASSWORD || '';
if (!process.env.MONGO_URI) { console.error('MONGO_URI is not set in server/.env'); process.exit(1); }
if (!email || password.length < 8) { console.error('Set ADMIN_EMAIL and an ADMIN_PASSWORD of 8+ characters in server/.env first.'); process.exit(1); }

await mongoose.connect(process.env.MONGO_URI);
const hash = await bcrypt.hash(password, 11);
let u = await User.findOne({ email });
if (u) { u.role = 'admin'; u.verified = true; u.passwordHash = hash; u.tokenVersion++; await u.save(); console.log(`Updated ${email}: now a staff account with the password from .env.`); }
else { u = await User.create({ name: process.env.ADMIN_NAME || 'Casa Fornella Admin', email, role: 'admin', verified: true, passwordHash: hash }); console.log(`Created staff account ${email}.`); }
if (process.argv.includes('--remove-placeholder') && email !== 'you@example.com') {
  const r = await User.deleteOne({ email: 'you@example.com' }); console.log(r.deletedCount ? 'Removed the old you@example.com account.' : 'No you@example.com account to remove.');
}
await mongoose.disconnect();
console.log('Sign in at http://localhost:5173/admin/login with ADMIN_EMAIL and ADMIN_PASSWORD from server/.env.');
