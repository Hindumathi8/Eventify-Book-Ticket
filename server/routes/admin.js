const router = require('express').Router();
const path = require('path');
const multer = require('multer');
const mongoose = require('mongoose');
const { User, Event, Booking, Payment } = require('../models');
const { requireAdmin } = require('../utils/auth');
const { cancelBooking } = require('../utils/booking');
const { wrap } = require('../utils/helpers');
router.use(requireAdmin);
const bad = (res, m, s = 400) => res.status(s).json({ message: m });
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const valid = (id) => mongoose.isValidObjectId(id);

const upload = multer({
  storage: multer.diskStorage({ destination: path.join(__dirname, '..', 'uploads'), filename: (r, f, cb) => cb(null, `${Date.now()}-${Math.round(Math.random() * 1e6)}${path.extname(f.originalname).toLowerCase()}`) }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (r, f, cb) => (/^image\/(png|jpe?g|webp|gif)$/.test(f.mimetype) ? cb(null, true) : cb(new Error('Only PNG, JPG, WebP or GIF images are allowed.'))),
});
router.post('/upload', upload.single('image'), (req, res) => req.file ? res.json({ url: `/uploads/${req.file.filename}` }) : bad(res, 'No image received.'));

router.get('/stats', wrap(async (req, res) => {
  const since = new Date(Date.now() - 30 * 864e5);
  const [events, users, bookings, successful, pendingPayments, rev, recent, daily] = await Promise.all([
    Event.countDocuments(), User.countDocuments({ role: 'user' }), Booking.countDocuments({ status: 'confirmed' }),
    Payment.countDocuments({ status: 'success' }), Booking.countDocuments({ status: 'pending', expiresAt: { $gt: new Date() } }),
    Payment.aggregate([{ $match: { status: 'success' } }, { $group: { _id: null, t: { $sum: '$amount' } } }]),
    Booking.find({ status: { $ne: 'expired' } }).sort('-createdAt').limit(8).populate('user', 'name email').populate('event', 'title').lean(),
    Payment.aggregate([{ $match: { status: 'success', createdAt: { $gte: since } } }, { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Kolkata' } }, revenue: { $sum: '$amount' }, count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
  ]);
  res.json({ events, users, bookings, successful, pendingPayments, revenue: rev[0]?.t || 0, recent, daily: daily.map((d) => ({ date: d._id, revenue: d.revenue, count: d.count })) });
}));

// ---- events
const clean = (b) => ({ title: b.title, description: b.description, category: b.category, venue: b.venue, city: b.city, startsAt: b.startsAt, endsAt: b.endsAt, image: b.image, organizer: b.organizer, terms: b.terms, featured: !!b.featured, published: b.published !== false });
router.get('/events', wrap(async (req, res) => res.json({ events: await Event.find().sort('-startsAt').lean() })));
router.post('/events', wrap(async (req, res) => {
  const d = clean(req.body); const tt = req.body.ticketTypes || [];
  if (new Date(d.endsAt) <= new Date(d.startsAt)) return bad(res, 'End time must be after the start time.');
  const ev = await Event.create({ ...d, ticketTypes: tt.map((t) => ({ name: t.name, price: +t.price, total: +t.total, available: +t.total })) });
  res.status(201).json({ event: ev });
}));
router.put('/events/:id', wrap(async (req, res) => {
  if (!valid(req.params.id)) return bad(res, 'Invalid event.', 404);
  const ev = await Event.findById(req.params.id); if (!ev) return bad(res, 'Event not found.', 404);
  const d = clean(req.body); if (new Date(d.endsAt) <= new Date(d.startsAt)) return bad(res, 'End time must be after the start time.');
  const incoming = req.body.ticketTypes || [];
  const next = [];
  for (const t of incoming) {
    const old = t._id && ev.ticketTypes.id(t._id);
    if (old) { const sold = old.total - old.available; if (+t.total < sold) return bad(res, `${old.name}: ${sold} tickets already sold, total cannot go below that.`); next.push({ _id: old._id, name: t.name, price: +t.price, total: +t.total, available: +t.total - sold }); }
    else next.push({ name: t.name, price: +t.price, total: +t.total, available: +t.total });
  }
  for (const o of ev.ticketTypes) if (!next.find((n) => String(n._id) === String(o._id)) && o.total - o.available > 0) return bad(res, `${o.name} has sold tickets and cannot be removed.`);
  Object.assign(ev, d, { ticketTypes: next }); await ev.save(); res.json({ event: ev });
}));
router.patch('/events/:id/publish', wrap(async (req, res) => {
  const ev = await Event.findByIdAndUpdate(req.params.id, { published: !!req.body.published }, { new: true });
  ev ? res.json({ event: ev }) : bad(res, 'Event not found.', 404);
}));
router.delete('/events/:id', wrap(async (req, res) => {
  if (await Booking.exists({ event: req.params.id, status: { $in: ['confirmed', 'pending'] } })) return bad(res, 'This event has active bookings. Unpublish it instead, or cancel the bookings first.', 409);
  await Event.findByIdAndDelete(req.params.id); res.json({ message: 'Event deleted.' });
}));

// ---- bookings
router.get('/bookings', wrap(async (req, res) => {
  const { search, event, status, from, to } = req.query; const q = { status: { $ne: 'expired' } };
  if (search) q.bookingId = new RegExp(esc(search), 'i');
  if (event && valid(event)) q.event = event;
  if (status) q.status = status;
  if (from || to) q.createdAt = { ...(from && { $gte: new Date(from) }), ...(to && { $lte: new Date(new Date(to).getTime() + 864e5 - 1) }) };
  const bookings = await Booking.find(q).sort('-createdAt').limit(300).populate('user', 'name email phone').populate('event', 'title startsAt').lean();
  const pays = await Payment.find({ booking: { $in: bookings.map((b) => b._id) } }).lean();
  res.json({ bookings: bookings.map((b) => ({ ...b, payment: pays.filter((p) => String(p.booking) === String(b._id)).pop() })) });
}));
router.post('/bookings/:id/cancel', wrap(async (req, res) => {
  const b = valid(req.params.id) && await Booking.findById(req.params.id); if (!b) return bad(res, 'Booking not found.', 404);
  res.json(await cancelBooking(b, { force: !!req.body.force }));
}));

// ---- users
router.get('/users', wrap(async (req, res) => {
  const q = { role: 'user' }; if (req.query.search) { const rx = new RegExp(esc(req.query.search), 'i'); q.$or = [{ name: rx }, { email: rx }]; }
  const users = await User.find(q).select('-passwordHash -resetTokenHash').sort('-createdAt').limit(300).lean();
  const counts = await Booking.aggregate([{ $match: { status: 'confirmed' } }, { $group: { _id: '$user', n: { $sum: 1 } } }]);
  res.json({ users: users.map((u) => ({ ...u, bookings: counts.find((c) => String(c._id) === String(u._id))?.n || 0 })) });
}));
router.get('/users/:id/bookings', wrap(async (req, res) => res.json({ bookings: await Booking.find({ user: req.params.id, status: { $ne: 'expired' } }).sort('-createdAt').populate('event', 'title startsAt').lean() })));
router.patch('/users/:id/block', wrap(async (req, res) => {
  const u = await User.findOne({ _id: req.params.id, role: 'user' }); if (!u) return bad(res, 'User not found.', 404);
  u.blocked = !!req.body.blocked; await u.save(); res.json({ blocked: u.blocked });
}));

// ---- payments
router.get('/payments', wrap(async (req, res) => {
  const q = {}; if (req.query.status) q.status = req.query.status;
  const payments = await Payment.find(q).sort('-createdAt').limit(300).populate('user', 'name email').populate('booking', 'bookingId').lean();
  res.json({ payments });
}));
router.get('/reports/revenue', wrap(async (req, res) => {
  const rows = await Payment.aggregate([{ $match: { status: { $in: ['success', 'refunded'] } } }, { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } }, gross: { $sum: '$amount' }, refunded: { $sum: { $cond: [{ $eq: ['$status', 'refunded'] }, '$amount', 0] } }, transactions: { $sum: 1 } } }, { $sort: { _id: -1 } }]);
  res.json({ report: rows.map((r) => ({ month: r._id, gross: r.gross, refunded: r.refunded, net: r.gross - r.refunded, transactions: r.transactions })) });
}));
module.exports = router;
