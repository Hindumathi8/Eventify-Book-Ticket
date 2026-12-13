# Eventify

React + Vite + Tailwind client, Express + MongoDB server. Payments: Razorpay test mode, or a clearly labelled simulated mode when no keys are set.

## Run it
Prerequisites: Node 18+, MongoDB running locally (or an Atlas URI).

```bash
# 1. API
cd server && cp .env.example .env     # edit JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
npm install && npm run seed && npm run dev

# 2. Web (new terminal)
cd client && npm install && npm run dev
```
Open http://localhost:5173. Admin login: http://localhost:5173/admin/login (credentials come from `server/.env`).

## Why logins don't break
- In dev the browser only talks to :5173; Vite proxies `/api` and `/uploads` to :5000, so there is no CORS or URL mismatch. For production set `VITE_API_URL` and `CLIENT_URL`.
- JWT in `Authorization: Bearer`; on refresh the app calls `/api/auth/me` before deciding who is logged in.
- Expired/invalid/blocked sessions are cleared automatically with a clear message. Wrong passwords show "Incorrect email or password" (no fake success).
- Users sign in at `/login`, admins at `/admin/login` (separate endpoints, roles checked on the server from the database on every request).
- The admin account is created by `npm run seed` from `.env`. Nothing is hardcoded in the frontend.
- One session per browser: logging in as admin replaces a user session (and vice versa). Use another browser profile for both at once.

## Payments
- No Razorpay keys: simulated flow, labelled everywhere (checkout, invoice, tickets). No money moves.
- With `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` (test keys): the order is created server-side, the signature is verified with HMAC, the payment is re-fetched from Razorpay and amount-checked before the booking is confirmed.
- Pricing (GST 18%, convenience fee 3%) is always computed on the server.
- Seats are reserved atomically when a booking is created (no overselling) and held 15 minutes; unpaid holds are released automatically.
- Cancellation: full refund if 48+ hours before the event; admins can override.

## Tests
With the server running and seeded: `cd server && node test-api.js` (see file for env vars).
