const router = require('express').Router();
const crypto = require('crypto');
const mongoose = require('mongoose');
const { Booking, Payment, Ticket, Invoice } = require('../models');
const { requireUser } = require('../utils/auth');
const { rid, wrap } = require('../utils/helpers');
const { rzp, isSimulated, releaseSeats } = require('../utils/booking');
router.use(requireUser);
const bad = (res, m, s = 400) => res.status(s).json({ message: m });

router.get('/config', (req, res) => res.json({ mode: isSimulated() ? 'simulated' : 'razorpay', keyId: process.env.RAZORPAY_KEY_ID || null }));
router.get('/mine', wrap(async (req, res) => res.json({ payments: await Payment.find({ user: req.user._id }).sort('-createdAt').populate({ path: 'booking', select: 'bookingId ticketType quantity event', populate: { path: 'event', select: 'title' } }).lean() })));

async function getPayable(req, res) {
  if (!mongoose.isValidObjectId(req.body.bookingId)) { bad(res, 'Invalid booking.'); return null; }
  const b = await Booking.findOne({ _id: req.body.bookingId, user: req.user._id });
  if (!b) { bad(res, 'Booking not found.', 404); return null; }
  if (b.status === 'confirmed') { bad(res, 'This booking is already paid.', 409); return null; }
  if (b.status !== 'pending' || b.expiresAt < new Date()) { bad(res, 'This reservation expired. Please select your tickets again.', 410); return null; }
  return b;
}

// Idempotent: only the first successful call confirms the booking and issues tickets + invoice.
async function finalize(b, pay) {
  const claimed = await Booking.updateOne({ _id: b._id, status: 'pending' }, { status: 'confirmed' });
  if (!claimed.modifiedCount) return;
  await Ticket.insertMany(b.attendees.map((a) => ({ booking: b._id, event: b.event, user: b.user, code: rid('TKT'), attendeeName: a.name, ticketType: b.ticketType })));
  await Invoice.create({ number: rid('INV'), booking: b._id, payment: pay._id, user: b.user, amount: b.total });
}

router.post('/order', wrap(async (req, res) => {
  const b = await getPayable(req, res); if (!b) return;
  await Booking.updateOne({ _id: b._id }, { expiresAt: new Date(Date.now() + 15 * 60e3) });
  await Payment.updateMany({ booking: b._id, status: 'created' }, { status: 'failed' });
  if (isSimulated()) {
    const p = await Payment.create({ booking: b._id, user: req.user._id, mode: 'simulated', orderId: rid('SIMORD'), amount: b.total, status: 'created' });
    return res.json({ mode: 'simulated', orderId: p.orderId, amount: b.total, notice: 'SIMULATED PAYMENT - no real money is transferred.' });
  }
  const order = await rzp().orders.create({ amount: Math.round(b.total * 100), currency: 'INR', receipt: b.bookingId });
  await Payment.create({ booking: b._id, user: req.user._id, mode: 'razorpay', orderId: order.id, amount: b.total, status: 'created' });
  res.json({ mode: 'razorpay', orderId: order.id, amount: b.total, keyId: process.env.RAZORPAY_KEY_ID, name: req.user.name, email: req.user.email });
}));

// Razorpay: signature verified on the server with the secret. Frontend "success" alone is never trusted.
router.post('/verify', wrap(async (req, res) => {
  if (isSimulated()) return bad(res, 'Razorpay is not configured.', 400);
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature, method } = req.body;
  const b = await getPayable(req, res); if (!b) return;
  const pay = await Payment.findOne({ booking: b._id, orderId: razorpay_order_id, status: 'created' });
  if (!pay) return bad(res, 'Payment order not found.', 404);
  const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET).update(`${razorpay_order_id}|${razorpay_payment_id}`).digest('hex');
  const a = Buffer.from(expected), c = Buffer.from(String(razorpay_signature || ''));
  if (a.length !== c.length || !crypto.timingSafeEqual(a, c)) { pay.status = 'failed'; await pay.save(); return bad(res, 'Payment verification failed. You have not been charged for this booking.', 400); }
  const rp = await rzp().payments.fetch(razorpay_payment_id);  // double-check with Razorpay itself
  if (rp.order_id !== razorpay_order_id || !['captured', 'authorized'].includes(rp.status) || rp.amount !== Math.round(b.total * 100)) { pay.status = 'failed'; await pay.save(); return bad(res, 'Payment could not be confirmed.', 400); }
  Object.assign(pay, { paymentId: razorpay_payment_id, signature: razorpay_signature, txnId: razorpay_payment_id, method: rp.method || method, status: 'success' }); await pay.save();
  await finalize(b, pay);
  res.json({ bookingId: b._id, message: 'Payment verified. Booking confirmed.' });
}));

// Demo mode only (no Razorpay keys). Clearly labelled; never reports real money movement.
router.post('/simulate', wrap(async (req, res) => {
  if (!isSimulated()) return bad(res, 'Simulation is disabled when Razorpay is configured.', 403);
  const { method = 'UPI', outcome = 'success' } = req.body;
  const b = await getPayable(req, res); if (!b) return;
  const pay = await Payment.findOne({ booking: b._id, status: 'created', mode: 'simulated' });
  if (!pay) return bad(res, 'Start the payment first.', 400);
  pay.method = method;
  if (outcome !== 'success') { pay.status = 'failed'; await pay.save(); return bad(res, 'Simulated payment failed. Your seats are held - you can try again.', 402); }
  Object.assign(pay, { status: 'success', paymentId: rid('SIMPAY'), txnId: rid('SIMTXN') }); await pay.save();
  await finalize(b, pay);
  res.json({ bookingId: b._id, message: 'Simulated payment successful (demo - no real money moved).' });
}));
module.exports = router;
