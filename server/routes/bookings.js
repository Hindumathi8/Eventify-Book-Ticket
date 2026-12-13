const router = require('express').Router();
const mongoose = require('mongoose');
const { Event, Booking, Payment, Ticket, Invoice, User } = require('../models');
const { requireUser } = require('../utils/auth');
const { calc, rid, wrap } = require('../utils/helpers');
const { releaseSeats, cancelBooking } = require('../utils/booking');
const { buildPdf } = require('../utils/pdf');
router.use(requireUser);
const bad = (res, m, s = 400) => res.status(s).json({ message: m });

router.post('/', wrap(async (req, res) => {
  const { eventId, ticketTypeId, quantity, attendees } = req.body;
  const qty = parseInt(quantity, 10);
  if (!mongoose.isValidObjectId(eventId) || !mongoose.isValidObjectId(ticketTypeId)) return bad(res, 'Invalid event or ticket type.');
  if (!(qty >= 1 && qty <= 10)) return bad(res, 'You can book between 1 and 10 tickets at a time.');
  if (!Array.isArray(attendees) || attendees.length !== qty || attendees.some((a) => !a.name || a.name.trim().length < 2 || !/^\S+@\S+\.\S+$/.test(a.email || '')))
    return bad(res, 'Enter a valid name and email for every attendee.');
  const ev = await Event.findOne({ _id: eventId, published: true, startsAt: { $gt: new Date() } });
  if (!ev) return bad(res, 'This event is not available for booking.', 404);
  const tt = ev.ticketTypes.id(ticketTypeId);
  if (!tt) return bad(res, 'Ticket category not found.', 404);

  // one open reservation per user+event: release the old one first (no duplicate holds)
  const open = await Booking.find({ user: req.user._id, event: ev._id, status: 'pending' });
  for (const o of open) { const r = await Booking.updateOne({ _id: o._id, status: 'pending' }, { status: 'expired' }); if (r.modifiedCount) await releaseSeats(o); }

  // atomic seat reservation => no overselling
  const r = await Event.updateOne(
    { _id: ev._id, ticketTypes: { $elemMatch: { _id: tt._id, available: { $gte: qty } } } },
    { $inc: { 'ticketTypes.$.available': -qty } });
  if (!r.modifiedCount) return bad(res, `Only ${tt.available} ${tt.name} seat(s) left. Reduce the quantity and try again.`, 409);

  const b = await Booking.create({
    bookingId: rid('EVT'), user: req.user._id, event: ev._id, ticketType: tt.name, ticketTypeId: tt._id, unitPrice: tt.price,
    quantity: qty, attendees: attendees.map((a) => ({ name: a.name.trim(), email: a.email.trim() })),
    ...calc(tt.price, qty), status: 'pending', expiresAt: new Date(Date.now() + 15 * 60e3),
  });
  res.status(201).json({ booking: b });
}));

router.get('/mine', wrap(async (req, res) => {
  const bookings = await Booking.find({ user: req.user._id, status: { $ne: 'expired' } }).sort('-createdAt').populate('event', 'title image venue city startsAt endsAt').lean();
  res.json({ bookings });
}));

const mineOr404 = async (req) => {
  if (!mongoose.isValidObjectId(req.params.id)) return null;
  const q = { _id: req.params.id }; if (req.user.role !== 'admin') q.user = req.user._id;
  return Booking.findOne(q);
};
router.get('/:id', wrap(async (req, res) => {
  const b = await mineOr404(req); if (!b) return bad(res, 'Booking not found.', 404);
  const [event, payment, tickets, invoice] = await Promise.all([Event.findById(b.event).lean(), Payment.findOne({ booking: b._id }).sort('-createdAt').lean(), Ticket.find({ booking: b._id }).lean(), Invoice.findOne({ booking: b._id }).lean()]);
  res.json({ booking: b, event, payment, tickets, invoice });
}));
router.post('/:id/cancel', wrap(async (req, res) => {
  const b = await mineOr404(req); if (!b) return bad(res, 'Booking not found.', 404);
  res.json(await cancelBooking(b));
}));
router.get('/:id/pdf/:kind', wrap(async (req, res) => {
  const kind = req.params.kind === 'invoice' ? 'invoice' : 'ticket';
  const b = await mineOr404(req); if (!b) return bad(res, 'Booking not found.', 404);
  if (!['confirmed', 'cancelled'].includes(b.status)) return bad(res, 'Booking is not confirmed yet.');
  const [event, user, payment, invoice, tickets] = await Promise.all([Event.findById(b.event), User.findById(b.user), Payment.findOne({ booking: b._id, status: { $in: ['success', 'refunded'] } }), Invoice.findOne({ booking: b._id }), Ticket.find({ booking: b._id }).sort('createdAt')]);
  if (!payment) return bad(res, 'No successful payment found for this booking.', 404);
  const buf = await buildPdf({ booking: b, event, user, payment, invoice, tickets }, kind);
  res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${kind}-${b.bookingId}.pdf"` }).send(buf);
}));
module.exports = router;
