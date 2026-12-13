require('dotenv').config();
const mongoose = require('mongoose'), bcrypt = require('bcryptjs');
const { User, Event } = require('./models');
const img = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1400&q=70`;
const day = (n, h = 19) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(h, 0, 0, 0); return d; };
const tt = (g, v, p, gn = 300, vn = 80, pn = 30) => [{ name: 'General Admission', price: g, total: gn, available: gn }, { name: 'VIP', price: v, total: vn, available: vn }, { name: 'Premium', price: p, total: pn, available: pn }];
const E = [
  ['Neon Horizon Live', 'Concerts', 'Jawaharlal Nehru Stadium', 'Hyderabad', 7, 'photo-1501386761578-eac5c94b800a', 1499, 3499, 6999, true, 'An open-air night of synthwave, live drums and a full light rig.'],
  ['Indie Roots Festival', 'Festivals', 'Shilpakala Vedika', 'Hyderabad', 14, 'photo-1459749411175-04bf5292ceea', 999, 2499, 4999, true, 'Two stages, twelve indie bands, food trucks and craft stalls.'],
  ['DevSummit India 2027', 'Technology', 'HICC Novotel', 'Hyderabad', 21, 'photo-1540575467063-178a50c2df87', 2499, 5999, 9999, true, 'Talks on AI, cloud and web from engineers who ship at scale.'],
  ['Stand-Up Saturday', 'Comedy', 'Phoenix Arena', 'Bengaluru', 5, 'photo-1585699324551-f6c309eedeca', 599, 1499, 2999, false, 'Five comics, one mic, zero filter.'],
  ['City Marathon 10K', 'Sports', 'Necklace Road', 'Hyderabad', 30, 'photo-1452626038306-9aae5e071dd3', 499, 999, 1999, false, 'A timed 10K through the city with medals and breakfast at the finish.'],
  ['Pottery & Pour Workshop', 'Workshops', 'Studio 9, Jubilee Hills', 'Hyderabad', 10, 'photo-1565193566173-7a0ee3dbe261', 799, 1599, 2499, false, 'Hands-on wheel throwing with a guided tasting at the end.'],
  ['Cricket Premier Night', 'Sports', 'Rajiv Gandhi Stadium', 'Hyderabad', 18, 'photo-1531415074968-036ba1b575da', 899, 2999, 7999, true, 'Floodlit T20 under the lights. Gates open at 5 PM.'],
  ['Midnight Jazz Sessions', 'Concerts', 'Blue Note Lounge', 'Mumbai', 3, 'photo-1415201364774-f6f0bb35f28f', 899, 1999, 3999, false, 'Intimate late-night jazz with a rotating cast of players.'],
].map(([title, category, venue, city, d, im, g, v, p, featured, description]) => ({ title, category, venue, city, startsAt: day(d), endsAt: day(d, 23), image: img(im), featured, description, ticketTypes: tt(g, v, p), organizer: { name: 'Eventify Live', email: 'hello@eventify.com' } }));

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in .env');
  const hash = await bcrypt.hash(ADMIN_PASSWORD, 12);
  await User.findOneAndUpdate({ email: ADMIN_EMAIL.toLowerCase() }, { name: 'Eventify Admin', passwordHash: hash, role: 'admin', blocked: false }, { upsert: true, new: true, setDefaultsOnInsert: true });
  console.log(`Admin ready: ${ADMIN_EMAIL}`);
  if (!(await Event.countDocuments())) { await Event.insertMany(E); console.log(`Seeded ${E.length} events`); } else console.log('Events already exist - skipped');
  await mongoose.disconnect();
})().catch((e) => { console.error(e.message); process.exit(1); });
