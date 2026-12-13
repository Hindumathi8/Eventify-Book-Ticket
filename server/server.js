require('dotenv').config();
const express = require('express'), cors = require('cors'), helmet = require('helmet'), mongoose = require('mongoose'), path = require('path');
const rateLimit = require('express-rate-limit');
const { expireStale } = require('./utils/booking');

for (const k of ['MONGO_URI', 'JWT_SECRET']) if (!process.env[k]) { console.error(`Missing ${k} in server/.env (copy .env.example to .env)`); process.exit(1); }
const app = express();
const origins = (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map((s) => s.trim());
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: (o, cb) => (!o || origins.includes(o) || (process.env.NODE_ENV !== 'production' && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(o)) ? cb(null, true) : cb(new Error('Origin not allowed by CORS'))), methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'], allowedHeaders: ['Content-Type', 'Authorization'] }));
app.use(express.json({ limit: '1mb' }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.get('/api/health', (req, res) => res.json({ ok: true, db: mongoose.connection.readyState === 1 }));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60e3, max: 100, standardHeaders: true, message: { message: 'Too many attempts. Try again in a few minutes.' } }), require('./routes/auth'));
app.use('/api/events', require('./routes/events'));
app.use('/api/bookings', require('./routes/bookings'));
app.use('/api/payments', require('./routes/payments'));
app.use('/api/tickets', require('./routes/tickets'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api', (req, res) => res.status(404).json({ message: 'Route not found.' }));
app.use((err, req, res, next) => {
  if (err.name === 'ValidationError') return res.status(400).json({ message: Object.values(err.errors).map((e) => e.message).join(' ') });
  if (err.code === 11000) return res.status(409).json({ message: 'That value already exists.' });
  if (err.name === 'CastError') return res.status(400).json({ message: 'Invalid ID.' });
  if (err.message?.includes('CORS') || err.message?.includes('images')) return res.status(400).json({ message: err.message });
  console.error(err); res.status(err.status || 500).json({ message: err.status ? err.message : 'Something went wrong on our side. Please try again.' });
});

mongoose.connect(process.env.MONGO_URI).then(() => {
  const port = process.env.PORT || 5000;
  app.listen(port, () => console.log(`Eventify API on :${port} | payments: ${process.env.RAZORPAY_KEY_ID ? 'Razorpay test' : 'SIMULATED'}`));
  setInterval(() => expireStale().catch(console.error), 60e3);
}).catch((e) => { console.error('MongoDB connection failed:', e.message); process.exit(1); });
