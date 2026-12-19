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

## Deploy: GitHub Actions → AWS EC2

Live at https://casa-fornella-pizzeria.duckdns.org (Amazon Linux 2023, nginx with HTTPS → the Node app run by the systemd unit `casa-fornella.service`).
`.github/workflows/ci-cd.yml` runs on every push and pull request:

1. **Build and test**: installs the locked packages, builds the site and runs the server tests against an in-memory MongoDB.
2. **Deploy** (pushes to `main` only, after the tests pass): GitHub builds the release and copies it to EC2. `deploy/deploy.sh` unpacks it to `~/casa-fornella/releases/<commit>`, links `shared/.env`, installs server packages, points `current` at it, restarts the service and checks `/api/health`. If the new release is unhealthy it rolls back to the previous one. The last step checks the public URL serves the new commit (`/api/health` returns `rev`).

**One-time server setup** (already done on the current server): `bash deploy/bootstrap-ec2.sh`. It copies the server `.env` to `~/casa-fornella/shared/.env`, moves the running app into `releases/initial` and points `casa-fornella.service` at `~/casa-fornella/current` (servers without that unit get pm2 instead), and creates a deploy-only SSH key.

**Repository secrets** (Settings → Secrets and variables → Actions): `EC2_HOST`, `EC2_USER`, `EC2_SSH_KEY`, and optionally `EC2_KNOWN_HOSTS`. Secrets in `.env` never leave the server.

On the server: `journalctl -u casa-fornella -f` for logs, `ls ~/casa-fornella/releases` for releases. Manual rollback: `ln -sfn ~/casa-fornella/releases/<sha> ~/casa-fornella/current && sudo systemctl restart casa-fornella`.

## Tests
`cd server && npm test` — end-to-end API tests on an in-memory MongoDB (sign-up, verification, sessions, pricing, Razorpay signature, webhook, refunds, access control, password reset, sockets).

## Notes
Store details (address, phone, email, delivery PINs) live in `client/src/content.js` and `server/src/pricing.js`; the phone, email and street address are placeholders. Pizza and builder images are rendered by the site's own 3D code.
