const PDFDocument = require('pdfkit');
const QRCode = require('qrcode');
const fmtD = (d) => new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });
const inr = (n) => `INR ${Number(n).toFixed(2)}`;
const P = '#6d28d9';

function header(doc, title) {
  doc.rect(0, 0, doc.page.width, 90).fill('#0b1020');
  doc.fillColor('#a78bfa').fontSize(26).font('Helvetica-Bold').text('EVENTIFY', 40, 30);
  doc.fillColor('#ffffff').fontSize(12).font('Helvetica').text(title, 40, 36, { align: 'right', width: doc.page.width - 80 });
  doc.fillColor('#000').moveDown(3); doc.y = 110;
}
const row = (doc, k, v, y) => { doc.font('Helvetica').fillColor('#555').fontSize(10).text(k, 40, y); doc.font('Helvetica-Bold').fillColor('#111').text(String(v), 200, y, { width: 340 }); };

async function buildPdf({ booking, event, user, payment, invoice, tickets }, kind) {
  const doc = new PDFDocument({ size: 'A4', margin: 40 });
  const chunks = []; doc.on('data', (c) => chunks.push(c));
  const done = new Promise((r) => doc.on('end', () => r(Buffer.concat(chunks))));

  if (kind === 'invoice') {
    header(doc, 'TAX INVOICE');
    let y = 115;
    [['Invoice No.', invoice.number], ['Booking ID', booking.bookingId], ['Booking date', fmtD(booking.createdAt)],
     ['Customer', user.name], ['Email', user.email], ['Event', event.title], ['Date & venue', `${fmtD(event.startsAt)} - ${event.venue}, ${event.city}`],
     ['Ticket category', booking.ticketType], ['Tickets', booking.quantity], ['Price per ticket', inr(booking.unitPrice)]]
      .forEach(([k, v]) => { row(doc, k, v, y); y += 20; });
    y += 10; doc.moveTo(40, y).lineTo(555, y).strokeColor('#ddd').stroke(); y += 12;
    [['Subtotal', inr(booking.subtotal)], ['GST (18%)', inr(booking.tax)], ['Convenience fee (3%)', inr(booking.fee)]].forEach(([k, v]) => { row(doc, k, v, y); y += 20; });
    doc.font('Helvetica-Bold').fontSize(14).fillColor(P).text('Total paid', 40, y + 4).text(inr(booking.total), 200, y + 4); y += 40;
    [['Payment method', `${payment.method || 'n/a'}${payment.mode === 'simulated' ? ' (SIMULATED - demo, no real money moved)' : ''}`],
     ['Transaction ID', payment.txnId], ['Payment status', payment.status.toUpperCase()]].forEach(([k, v]) => { row(doc, k, v, y); y += 20; });
    doc.fontSize(8).fillColor('#888').text('This is a computer-generated invoice.', 40, 780);
  } else {
    for (let i = 0; i < tickets.length; i++) {
      if (i) doc.addPage();
      const t = tickets[i];
      header(doc, `ADMIT ONE  -  ${i + 1} of ${tickets.length}`);
      doc.font('Helvetica-Bold').fontSize(22).fillColor('#111').text(event.title, 40, 120, { width: 515 });
      let y = doc.y + 14;
      [['Date', fmtD(event.startsAt)], ['Venue', `${event.venue}, ${event.city}`], ['Category', t.ticketType], ['Attendee', t.attendeeName], ['Booking ID', booking.bookingId], ['Ticket code', t.code]]
        .forEach(([k, v]) => { row(doc, k, v, y); y += 22; });
      const base = (process.env.CLIENT_URL || 'http://localhost:5173').split(',')[0].trim();
      const qr = await QRCode.toBuffer(`${base}/verify/${t.code}`, { width: 240, margin: 1 });
      doc.image(qr, 40, y + 20, { width: 180 });
      doc.fontSize(9).fillColor('#666').text('Scan at the gate. Each code works once.', 235, y + 90, { width: 300 });
      if (payment.mode === 'simulated') doc.fillColor('#b45309').text('DEMO TICKET - issued via simulated payment.', 235, y + 120, { width: 300 });
    }
  }
  doc.end(); return done;
}
module.exports = { buildPdf };
