const router = require('express').Router();
const { Event } = require('../models');
const { wrap } = require('../utils/helpers');
const mongoose = require('mongoose');
const pub = { published: true };
const sold = (e) => e.ticketTypes.reduce((a, t) => a + t.total - t.available, 0);

router.get('/home', wrap(async (req, res) => {
  const up = await Event.find({ ...pub, startsAt: { $gt: new Date() } }).sort('startsAt').lean();
  const trending = [...up].sort((a, b) => sold(b) - sold(a)).slice(0, 6);
  res.json({ featured: up.filter((e) => e.featured).slice(0, 6), trending, upcoming: up.slice(0, 8) });
}));

router.get('/', wrap(async (req, res) => {
  const { search, category, city, date, sort = 'date', page = 1, limit = 12 } = req.query;
  const q = { ...pub, startsAt: { $gt: new Date(Date.now() - 864e5) } };
  if (category && category !== 'All') q.category = category;
  if (city) q.city = new RegExp(`^${city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
  if (search) { const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'); q.$or = [{ title: rx }, { city: rx }, { venue: rx }, { category: rx }]; }
  if (date) { const d = new Date(date); if (!isNaN(d)) { const s = new Date(d.setHours(0, 0, 0, 0)); q.startsAt = { $gte: s, $lt: new Date(s.getTime() + 864e5) }; } }
  const total = await Event.countDocuments(q);
  const events = await Event.find(q).sort(sort === 'price' ? 'ticketTypes.price startsAt' : 'startsAt').skip((page - 1) * limit).limit(+limit).lean();
  res.json({ events, total, pages: Math.ceil(total / limit) });
}));
router.get('/cities', wrap(async (req, res) => res.json(await Event.distinct('city', pub))));

router.get('/:id', wrap(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Event not found.' });
  const e = await Event.findOne({ _id: req.params.id, ...pub }).lean();
  if (!e) return res.status(404).json({ message: 'Event not found.' });
  res.json({ event: e });
}));
module.exports = router;
