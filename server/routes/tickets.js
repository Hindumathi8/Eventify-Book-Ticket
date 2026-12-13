const router = require('express').Router();
const { Ticket } = require('../models');
const { requireAdmin } = require('../utils/auth');
const { wrap } = require('../utils/helpers');
const view = (t) => ({ valid: t.status === 'valid', status: t.status, code: t.code, attendee: t.attendeeName, ticketType: t.ticketType, event: t.event && { title: t.event.title, startsAt: t.event.startsAt, venue: t.event.venue }, usedAt: t.usedAt });
router.get('/verify/:code', wrap(async (req, res) => {
  const t = await Ticket.findOne({ code: req.params.code }).populate('event', 'title startsAt venue');
  if (!t) return res.status(404).json({ valid: false, message: 'Ticket not found.' });
  res.json(view(t));
}));
router.post('/checkin/:code', requireAdmin, wrap(async (req, res) => {
  const t = await Ticket.findOneAndUpdate({ code: req.params.code, status: 'valid' }, { status: 'used', usedAt: new Date() }, { new: true }).populate('event', 'title startsAt venue');
  if (!t) { const x = await Ticket.findOne({ code: req.params.code }); return res.status(x ? 409 : 404).json({ valid: false, message: x ? `Ticket is ${x.status}.` : 'Ticket not found.' }); }
  res.json({ ...view(t), message: 'Checked in.' });
}));
module.exports = router;
