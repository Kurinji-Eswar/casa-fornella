# Casa Fornella Pizzeria — wood-fired pizza ordering, Tiruchirappalli

React (Vite, Tailwind, Redux Toolkit, Framer Motion, GSAP, three.js) in `client/`, Express + MongoDB + Socket.IO API in `server/`.

## Quick start (no accounts needed)
```
cd server && npm install && npm run dev:memory   # in-memory MongoDB, simulated payments, emails printed in this console
cd client && npm install && npm run dev          # http://localhost:5173
```
Optional `client/.env` with `VITE_DEMO=1` pre-fills the demo login (`aria@forno.test` / `Pizza@123`).

## Real setup
1. `cp server/.env.example server/.env` and fill it in (comments explain each value):
   - **MongoDB Atlas** → `MONGO_URI`
   - two random secrets → `JWT_SECRET`, `JWT_REFRESH_SECRET`
   - first staff account → `ADMIN_EMAIL`, `ADMIN_PASSWORD` (created on first start; sign in at `/admin/login`)
   - **Resend** → `RESEND_API_KEY`, `MAIL_FROM`
   - **Google sign-in** → `GOOGLE_CLIENT_ID` (and the same value as `VITE_GOOGLE_CLIENT_ID` in `client/.env`)
   - **Razorpay** (test mode first) → `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
2. `cd server && npm start`, `cd client && npm run dev`.
3. Razorpay webhook (needs a public URL — deploy, or use a tunnel while testing): `https://YOUR-DOMAIN/api/payments/webhook` with events `payment.captured`, `payment.failed`, `order.paid`, `refund.processed`.

## How login works
- Passwords are hashed with bcrypt. Sessions are two httpOnly cookies: a 15-minute access cookie and a 30-day refresh cookie (rotated on use). Nothing is kept in localStorage.
- New accounts get a 6-digit email code (15 min, 5 tries). Ordering needs a verified email. Google accounts are verified automatically.
- Password reset links are single-use, valid 1 hour, and sign the account out everywhere.
- Rate limits on sign-in, sign-up, codes and resets. Live order updates only reach the order's owner and staff.

## How payment works (Razorpay)
1. `POST /api/orders` validates the bag, prices it on the server (pair deal, FIRST10, delivery fee), saves the order as *awaiting payment* and creates a Razorpay order for the exact amount.
2. The browser opens Razorpay Checkout (cards, UPI, netbanking, wallets).
3. `POST /api/payments/verify` checks Razorpay's HMAC signature, then marks the order paid, uses stock, alerts the kitchen and emails a confirmation. The webhook does the same if the tab is closed mid-payment (idempotent).
4. Cancelling before the kitchen starts issues a Razorpay refund; `refund.processed` marks it refunded.
Without Razorpay keys and with `DEMO_MODE=true`, a simulated payment window is used instead.

## Production
`NODE_ENV=production` refuses weak secrets and disables demo mode. Build the client (`cd client && npm run build`); the server then serves `client/dist` itself so the site and API share one domain (first-party cookies). Set `CLIENT_ORIGIN` to that domain and `TRUST_PROXY=true` behind a proxy.

## Deploy to Render (one service, free tier)

The server runs the API and serves the built site from the same address, so sign-in cookies work without cross-site setup. `render.yaml` describes the service.

1. **GitHub:** push this folder to a **private** repo. `.env` is ignored and must never be committed.
2. **Atlas:** Network Access → Add IP Address → **Allow access from anywhere** (`0.0.0.0/0`). Render has no fixed IP.
3. **Render:** New → **Blueprint** → pick the repo. Fill the blank values from your `server/.env`. Leave `CLIENT_ORIGIN` for step 4.
4. After the first deploy, copy the address (e.g. `https://casa-fornella.onrender.com`), set it as `CLIENT_ORIGIN` in Render → Environment, and save (it redeploys).
5. **Razorpay webhook:** Account & Settings → Webhooks → Add: URL `https://<your-app>.onrender.com/api/payments/webhook`, events `payment.captured`, `payment.failed`, `order.paid`, `refund.processed`, and a secret. Put the same secret in Render as `RAZORPAY_WEBHOOK_SECRET`.
6. Check `https://<your-app>.onrender.com/api/health` returns `{"ok":true}`.

Free-tier notes: the service sleeps after ~15 minutes idle (the first visit then takes ~30–60 s, and the low-stock check doesn't run while asleep). Resend's test sender only delivers to your own Resend email until you verify a domain.

## Tests
`cd server && npm test` — end-to-end API tests on an in-memory MongoDB (sign-up, verification, sessions, pricing, Razorpay signature, webhook, refunds, access control, password reset, sockets).

## Notes
Store details (address, phone, email, delivery PINs) live in `client/src/content.js` and `server/src/pricing.js`; the phone, email and street address are placeholders. Pizza and builder images are rendered by the site's own 3D code.
