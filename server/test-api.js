// End-to-end API check. Needs: server running (npm run dev), DB seeded, Razorpay keys UNSET (simulated mode).
// Usage: ADMIN_EMAIL=... ADMIN_PASSWORD=... node test-api.js   (Node 18+)
require('dotenv').config();
const B = process.env.API || `http://localhost:${process.env.PORT || 5000}/api`;
let pass = 0, fail = 0;
const call = async (m, p, body, tok) => { const r = await fetch(B + p, { method: m, headers: { 'Content-Type': 'application/json', ...(tok && { Authorization: `Bearer ${tok}` }) }, body: body && JSON.stringify(body) }); return { s: r.status, d: await r.json().catch(() => ({})), r }; };
const ok = (c, n) => { c ? pass++ : fail++; console.log(`${c ? 'PASS' : 'FAIL'}  ${n}`); };
(async () => {
  const email = `t${Date.now()}@test.com`, pw = 'Test@12345';
  let r = await call('POST', '/auth/register', { name: 'Test User', email, password: pw }); ok(r.s === 201 && r.d.token, 'register'); const tok = r.d.token;
  r = await call('POST', '/auth/register', { name: 'Test User', email, password: pw }); ok(r.s === 409, 'duplicate email rejected');
  r = await call('POST', '/auth/login', { email, password: 'wrong123' }); ok(r.s === 401, 'wrong password rejected');
  r = await call('POST', '/auth/login', { email, password: pw }); ok(r.s === 200, 'user login');
  r = await call('GET', '/auth/me', null, tok); ok(r.s === 200 && r.d.user.email === email, 'session restore (/me)');
  r = await call('GET', '/auth/me', null, 'garbage'); ok(r.s === 401, 'bad token rejected');
  r = await call('GET', '/admin/stats', null, tok); ok(r.s === 403, 'normal user blocked from admin API');
  r = await call('POST', '/auth/admin/login', { email, password: pw }); ok(r.s === 403, 'user cannot use admin login');
  r = await call('POST', '/auth/admin/login', { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD }); ok(r.s === 200, 'admin login'); const adm = r.d.token;
  r = await call('GET', '/admin/stats', null, adm); ok(r.s === 200, 'admin stats');
  r = await call('GET', '/events'); ok(r.s === 200 && r.d.events.length > 0, 'event listing'); const ev = r.d.events.find((e) => e.ticketTypes.some((t) => t.available >= 3));
  const tt = ev.ticketTypes.find((t) => t.available >= 3), before = tt.available;
  const att = (n) => Array.from({ length: n }, (_, i) => ({ name: `Guest ${i + 1}`, email: `g${i}@test.com` }));
  r = await call('POST', '/bookings', { eventId: ev._id, ticketTypeId: tt._id, quantity: 999, attendees: att(1) }, tok); ok(r.s === 400, 'qty > 10 rejected');
  r = await call('POST', '/bookings', { eventId: ev._id, ticketTypeId: tt._id, quantity: 2, attendees: att(2) }, tok); ok(r.s === 201, 'booking created'); const b = r.d.booking;
  ok(Math.abs(b.total - tt.price * 2 * 1.21) < 0.02, 'server total = subtotal + 18% GST + 3% fee');
  r = await call('GET', `/events/${ev._id}`); ok(r.d.event.ticketTypes.find((t) => t._id === tt._id).available === before - 2, 'seats reserved');
  r = await call('POST', '/payments/order', { bookingId: b._id }, tok); ok(r.s === 200 && r.d.mode === 'simulated', 'payment order (simulated)');
  r = await call('POST', '/payments/simulate', { bookingId: b._id, method: 'UPI', outcome: 'failure' }, tok); ok(r.s === 402, 'failed payment does not confirm');
  r = await call('GET', `/bookings/${b._id}`, null, tok); ok(r.d.booking.status === 'pending', 'booking still pending after failed payment');
  r = await call('POST', '/payments/order', { bookingId: b._id }, tok); r = await call('POST', '/payments/simulate', { bookingId: b._id, method: 'UPI' }, tok); ok(r.s === 200, 'simulated payment success');
  r = await call('GET', `/bookings/${b._id}`, null, tok); ok(r.d.booking.status === 'confirmed' && r.d.tickets.length === 2 && r.d.invoice, 'confirmed with 2 tickets + invoice'); const code = r.d.tickets[0].code;
  const pdf = await fetch(`${B}/bookings/${b._id}/pdf/invoice`, { headers: { Authorization: `Bearer ${tok}` } }); const buf = Buffer.from(await pdf.arrayBuffer()); ok(pdf.status === 200 && buf.slice(0, 4).toString() === '%PDF', 'invoice PDF');
  const tp = await fetch(`${B}/bookings/${b._id}/pdf/ticket`, { headers: { Authorization: `Bearer ${tok}` } }); ok(tp.status === 200, 'ticket PDF with QR');
  r = await call('GET', `/tickets/verify/${code}`); ok(r.d.valid === true, 'QR verify: valid');
  r = await call('POST', `/tickets/checkin/${code}`, null, adm); ok(r.s === 200, 'admin check-in');
  r = await call('GET', `/tickets/verify/${code}`); ok(r.d.status === 'used', 'ticket now used');
  r = await call('POST', '/payments/simulate', { bookingId: b._id, method: 'UPI' }, tok); ok(r.s === 409, 'cannot pay twice');
  // overselling: ask for more than remain
  r = await call('POST', '/bookings', { eventId: ev._id, ticketTypeId: tt._id, quantity: 10, attendees: att(10) }, tok);
  if (before - 2 < 10) ok(r.s === 409, 'overselling prevented'); else { ok(r.s === 201, 'second booking'); await call('POST', '/bookings', { eventId: ev._id, ticketTypeId: tt._id, quantity: 1, attendees: att(1) }, tok); }
  r = await call('POST', `/bookings/${b._id}/cancel`, null, tok); ok(r.s === 200, 'cancel booking');
  r = await call('GET', `/events/${ev._id}`); const now = r.d.event.ticketTypes.find((t) => t._id === tt._id).available; ok(now >= before - 1, 'seats released after cancel');
  r = await call('GET', '/payments/mine', null, tok); ok(r.d.payments.some((p) => p.status === 'refunded'), 'refund recorded');
  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('Test run crashed:', e.message); process.exit(1); });
