# Casa Fornella Pizzeria

[![CI/CD](https://github.com/Kurinji-Eswar/casa-fornella/actions/workflows/ci-cd.yml/badge.svg)](https://github.com/Kurinji-Eswar/casa-fornella/actions/workflows/ci-cd.yml)
![Node](https://img.shields.io/badge/node-22-339933?logo=node.js&logoColor=white)
![React](https://img.shields.io/badge/react-18-61DAFB?logo=react&logoColor=black)
![MongoDB](https://img.shields.io/badge/mongodb-atlas-47A248?logo=mongodb&logoColor=white)
![AWS EC2](https://img.shields.io/badge/deployed%20on-AWS%20EC2-FF9900?logo=amazonaws&logoColor=white)

A full-stack pizza ordering site for a wood-fired pizzeria in Tiruchirappalli, Tamil Nadu: a 3D menu and pizza builder, real accounts, Razorpay payments, live order tracking and a staff dashboard with inventory.

**Live site:** https://casa-fornella-pizzeria.duckdns.org

![Casa Fornella Pizzeria](client/public/og-image.jpg)

## Contents

[Highlights](#highlights) · [Features](#features) · [iOS liquid glass navigation](#ios-liquid-glass-navigation) · [Tech stack](#tech-stack) · [How it fits together](#how-it-fits-together) · [Run it locally](#run-it-locally) · [Payments](#payments-razorpay) · [Security](#security) · [Tests](#tests) · [Deployment](#deployment-github-actions--aws-ec2) · [Project structure](#project-structure)

## Highlights

- **3D everywhere it matters:** a three.js hero, a step-by-step 3D pizza builder and a wood-fired oven animation, all running in the browser
- **Real commerce:** accounts with email verification, server-side pricing, Razorpay payments with webhooks and refunds
- **Live operations:** order status pushed to customers over WebSockets, a staff dashboard with inventory and low-stock email alerts
- **iOS-native feel:** a liquid glass tab bar on iPhone and iPad that you can press and slide, like iOS
- **Shipped properly:** every push to `main` is built, tested and deployed to AWS EC2 by GitHub Actions, with a health check and automatic rollback

## Features

**Customers**
- Animated 3D hero; the camera fits itself to the screen size, so the board, tomatoes and chillies are never cut off, and the edges fade softly into the page
- 3D pizza builder: start from an empty plate, pick a base, sauce, cheese and toppings and watch each one go on. Presets and *Surprise me* jump straight to the summary, the pizza survives a page refresh, and the plate is cleared once the pizza is in the bag
- The finished pizza goes into a wood-fired oven when it is added to the bag
- Menu with a 3D render of every pizza, veg/non-veg marks, spice levels, offers and promo codes (e.g. `FIRST10`)
- Sign-up with a 6-digit email code, sign-in, password reset by email, optional Google sign-in
- Delivery to 8 Tiruchirappalli PIN codes, server-side pricing, Razorpay checkout (cards, UPI, netbanking, wallets)
- Live order tracking: **Order received → In kitchen → Sent to delivery → Delivered**, updated instantly over WebSockets

**Staff** (separate login at `/admin/login`)
- Orders board with status changes pushed live to customers
- Inventory of bases, sauces, cheeses and toppings; stock is used automatically by each paid order, with manual adjustments and a movement log
- Low-stock email alerts on a schedule (node-cron), with a per-item threshold and one alert per item until it is restocked

## iOS liquid glass navigation

Shown on iPhone and iPad only; Android and desktop keep the regular navbar. Built in `client/src/components/LiquidTabBar.jsx`.

| Device | Navigation |
|---|---|
| iPhone, iPad in portrait | Glass tab bar at the bottom (Home, Menu, Build, Offers) with a round bag button, on every customer page. On the builder, the price and Next bar floats just above it |
| iPad in landscape | No bottom bar; the top navbar's links become the same glass tab control |

- **Press and slide:** the glass lens follows your finger, stretches with the speed of the swipe and turns into a clear magnifying drop, then settles on the tab you let go of. A plain tap works too.
- **Readable on any background:** the glass looks at what is behind it (before the first paint, and again whenever the page changes) and switches between dark and light text with a short fade. Until it knows, it shows neutral glass, so there is never a white flash.
- Respects the iPhone safe area (home indicator, notch) and adds bottom padding to pages so nothing is hidden behind the bar.

## Tech stack

| Layer | Tools |
|---|---|
| Client | React 18, Vite, Tailwind CSS, Redux Toolkit, Framer Motion, GSAP, three.js, Socket.IO client |
| Server | Node.js 22, Express, Mongoose, Socket.IO, zod, helmet, express-rate-limit, node-cron |
| Data | MongoDB Atlas |
| Auth | bcrypt, JWT in httpOnly cookies (15-min access + rotating 30-day refresh), Google Identity |
| Payments | Razorpay Orders API, HMAC signature check, webhooks, refunds |
| Email | Brevo (HTTP API), Resend fallback, console in development |
| Hosting | AWS EC2 (Amazon Linux 2023), nginx + Let's Encrypt, systemd |
| CI/CD | GitHub Actions: build, test, deploy with health check and automatic rollback |

## How it fits together

```
Browser ──HTTPS──▶ nginx (EC2) ──▶ Node/Express (systemd: casa-fornella)
                                     ├── serves the built React app (client/dist)
                                     ├── REST API  /api/*
                                     ├── Socket.IO live order updates
                                     └── node-cron low-stock check
                                  ──▶ MongoDB Atlas · Razorpay · Brevo
```

The API serves the website from the same domain, so the sign-in cookies are first-party and no cross-site setup is needed.

## Run it locally

Requires Node.js 22+.

**Quick start, no accounts needed** (in-memory database, simulated payments, emails printed in the terminal):

```bash
cd server && npm install && npm run dev:memory
cd client && npm install && npm run dev        # http://localhost:5173
```

**With real services:** copy `server/.env.example` to `server/.env` and fill it in (each value is explained in the file): MongoDB Atlas `MONGO_URI`, two random `JWT_*` secrets, the first staff account (`ADMIN_EMAIL`, `ADMIN_PASSWORD`), Razorpay test keys and an email provider. Then:

```bash
cd server && npm start
cd client && npm run dev
```

Useful server scripts: `npm test` (API tests), `npm run make-admin` (create or reset the staff login from `.env`).

## Payments (Razorpay)

1. `POST /api/orders` validates the bag, prices it on the server, saves the order as *awaiting payment* and creates a Razorpay order for that exact amount.
2. The browser opens Razorpay Checkout.
3. `POST /api/payments/verify` checks Razorpay's signature, then marks the order paid, uses stock, notifies the kitchen and emails a confirmation. The webhook (`/api/payments/webhook`) does the same if the tab is closed mid-payment; both are idempotent.
4. Cancelling before the kitchen starts issues a Razorpay refund.

In test mode use **Netbanking → any bank → Success**, or UPI ID `success@razorpay`.

## Security

- Passwords hashed with bcrypt; sessions are JWTs in httpOnly, SameSite cookies with short-lived access tokens and rotating refresh tokens
- Rate limits on sign-in, sign-up, verification and password-reset endpoints
- Request bodies validated with zod; prices are always recalculated on the server, never taken from the browser
- Razorpay payments confirmed by HMAC signature (checkout and webhook), and handled idempotently
- helmet with a strict Content Security Policy (only the site itself, Google Fonts, Razorpay and Google sign-in may load code or frames)
- The Node server listens on localhost only; nginx terminates TLS (Let's Encrypt) and is the only public entry point

## Tests

`cd server && npm test` runs end-to-end API tests on an in-memory MongoDB: sign-up and verification, sessions and refresh, server-side pricing, Razorpay signature and webhook, refunds, access control, password reset, sockets and low-stock alerts.

## Deployment (GitHub Actions → AWS EC2)

Every push and pull request runs `.github/workflows/ci-cd.yml`:

1. **Build and test**: installs the locked packages, builds the site and runs the server tests.
2. **Deploy** (pushes to `main` only, after the tests pass): the tested build is copied to EC2, where `deploy/deploy.sh` unpacks it to `~/casa-fornella/releases/<commit>`, links the server's `.env`, installs packages, switches `~/casa-fornella/current` to it and restarts the service. If `/api/health` does not report the new commit, it rolls back to the previous release. The last step checks the public site is serving the new commit.

Server layout:

```
~/casa-fornella/
├── releases/<commit>/   one folder per release (last 5 kept)
├── current -> releases/<commit>
└── shared/.env          secrets, kept only on the server
```

- One-time server setup: `deploy/bootstrap-ec2.sh` (already done on the live server).
- Repository secrets: `EC2_HOST`, `EC2_USER`, `EC2_SSH_KEY` (a deploy-only key), optional `EC2_KNOWN_HOSTS`.
- Logs: `journalctl -u casa-fornella -f`. Manual rollback: `ln -sfn ~/casa-fornella/releases/<commit> ~/casa-fornella/current && sudo systemctl restart casa-fornella`.

## Project structure

```
client/            React app (Vite)
  src/pages/       Landing, Menu, Builder, Shop (bag/checkout), Account (orders, tracking), Auth, Info, admin/
  src/components/  UI, navbar, cart, LiquidTabBar (iOS-only glass tab bar and top tabs), hero3d/ (hero scene), pizza3d/ (builder, oven, pizza kit)
  src/content.js   store details, delivery areas, offers
server/            Express API
  src/             app, auth, shop (orders, payments, admin), stock (low-stock job), mail, pricing, models, seed
  scripts/         dev-memory (local run without accounts), make-admin
  test/            API tests
deploy/            deploy.sh, bootstrap-ec2.sh, pm2 fallback config
.github/workflows/ CI/CD pipeline
```

## Notes

- Store phone, email and street address in `client/src/content.js` are placeholders.
- Never commit `.env` files; they are ignored by git. The live server keeps its own `.env`.
