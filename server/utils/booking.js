const { Event, Booking, Payment, Ticket } = require('../models');
const Razorpay = require('razorpay');
const rzp = () => (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET)
  ? new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET }) : null;
const isSimulated = () => !rzp();

const releaseSeats = (b) => Event.updateOne({ _id: b.event, 'ticketTypes._id': b.ticketTypeId }, { $inc: { 'ticketTypes.$.available': b.quantity } });

async function expireStale() {
  const stale = await Booking.find({ status: 'pending', expiresAt: { $lt: new Date() } });
  for (const b of stale) {
    const r = await Booking.updateOne({ _id: b._id, status: 'pending' }, { status: 'expired' });
    if (r.modifiedCount) await releaseSeats(b);
  }
}

// Cancels a confirmed booking: free until 48h before start (admin may force), refunds, frees seats.
async function cancelBooking(b, { force = false } = {}) {
  if (b.status !== 'confirmed') { const e = new Error('Only confirmed bookings can be cancelled.'); e.status = 400; throw e; }
  const ev = await Event.findById(b.event);
  const hoursLeft = (new Date(ev.startsAt) - Date.now()) / 36e5;
  const eligible = force || hoursLeft >= 48;
  const claimed = await Booking.updateOne({ _id: b._id, status: 'confirmed' }, { status: 'cancelled', cancelledAt: new Date() });
  if (!claimed.modifiedCount) { const e = new Error('Booking already changed.'); e.status = 409; throw e; }
  await releaseSeats(b);
  await Ticket.updateMany({ booking: b._id }, { status: 'cancelled' });
  if (!eligible) { await Booking.updateOne({ _id: b._id }, { refundStatus: 'not_eligible' }); return { refunded: false, message: 'Cancelled. Not eligible for a refund (less than 48 hours before the event).' }; }
  const pay = await Payment.findOne({ booking: b._id, status: 'success' });
  if (pay) {
    if (pay.mode === 'razorpay' && rzp()) {
      const rf = await rzp().payments.refund(pay.paymentId, { amount: Math.round(b.total * 100) });
      pay.refundId = rf.id;
    }
    pay.status = 'refunded'; await pay.save();
  }
  await Booking.updateOne({ _id: b._id }, { refundStatus: 'processed', refundAmount: b.total });
  return { refunded: true, message: `Cancelled. Refund of INR ${b.total.toFixed(2)} processed${pay?.mode === 'simulated' ? ' (simulated)' : ''}.` };
}
module.exports = { rzp, isSimulated, releaseSeats, expireStale, cancelBooking };
