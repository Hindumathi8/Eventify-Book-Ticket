const mongoose = require('mongoose');
const { Schema, model } = mongoose;
const oid = (ref) => ({ type: Schema.Types.ObjectId, ref });

const User = model('User', new Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  phone: { type: String, trim: true, default: '' },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['user', 'admin'], default: 'user', index: true },
  blocked: { type: Boolean, default: false },
  resetTokenHash: String, resetExpires: Date,
}, { timestamps: true }));

const ticketType = new Schema({
  name: { type: String, enum: ['General Admission', 'VIP', 'Premium'], required: true },
  price: { type: Number, required: true, min: 0 },
  total: { type: Number, required: true, min: 0 },
  available: { type: Number, required: true, min: 0 },
});
const Event = model('Event', new Schema({
  title: { type: String, required: true, trim: true },
  description: { type: String, required: true },
  category: { type: String, enum: ['Concerts', 'Technology', 'Sports', 'Workshops', 'Festivals', 'Comedy'], required: true, index: true },
  venue: { type: String, required: true }, city: { type: String, required: true, index: true },
  startsAt: { type: Date, required: true, index: true }, endsAt: { type: Date, required: true },
  image: { type: String, default: '' },
  organizer: { name: { type: String, default: 'Eventify Live' }, email: { type: String, default: '' } },
  terms: { type: String, default: 'Tickets are non-transferable. Free cancellation up to 48 hours before the event. Carry a valid photo ID.' },
  featured: { type: Boolean, default: false }, published: { type: Boolean, default: true },
  ticketTypes: { type: [ticketType], validate: (v) => v.length > 0 },
}, { timestamps: true }));
Event.schema.index({ title: 'text', city: 'text', venue: 'text' });

const Booking = model('Booking', new Schema({
  bookingId: { type: String, unique: true, index: true },
  user: { ...oid('User'), index: true }, event: { ...oid('Event'), index: true },
  ticketType: String, ticketTypeId: Schema.Types.ObjectId, unitPrice: Number, quantity: Number,
  attendees: [{ name: String, email: String }],
  subtotal: Number, tax: Number, fee: Number, total: Number,
  status: { type: String, enum: ['pending', 'confirmed', 'cancelled', 'expired'], default: 'pending', index: true },
  expiresAt: Date, cancelledAt: Date,
  refundStatus: { type: String, enum: ['none', 'processed', 'not_eligible'], default: 'none' },
  refundAmount: { type: Number, default: 0 },
}, { timestamps: true }));

const Payment = model('Payment', new Schema({
  booking: { ...oid('Booking'), index: true }, user: oid('User'),
  mode: { type: String, enum: ['razorpay', 'simulated'] }, method: String,
  orderId: { type: String, index: true }, paymentId: String, signature: String,
  amount: Number, currency: { type: String, default: 'INR' },
  status: { type: String, enum: ['created', 'success', 'failed', 'refunded'], default: 'created', index: true },
  txnId: String, refundId: String,
}, { timestamps: true }));

const Ticket = model('Ticket', new Schema({
  booking: { ...oid('Booking'), index: true }, event: oid('Event'), user: oid('User'),
  code: { type: String, unique: true, index: true },
  attendeeName: String, ticketType: String,
  status: { type: String, enum: ['valid', 'used', 'cancelled'], default: 'valid' }, usedAt: Date,
}, { timestamps: true }));

const Invoice = model('Invoice', new Schema({
  number: { type: String, unique: true }, booking: oid('Booking'), payment: oid('Payment'), user: oid('User'),
  amount: Number,
}, { timestamps: true }));

module.exports = { User, Event, Booking, Payment, Ticket, Invoice };
