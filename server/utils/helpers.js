const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const GST_RATE = 0.18, FEE_RATE = 0.03;
const r2 = (n) => Math.round(n * 100) / 100;
const calc = (unit, qty) => {
  const subtotal = r2(unit * qty), tax = r2(subtotal * GST_RATE), fee = r2(subtotal * FEE_RATE);
  return { subtotal, tax, fee, total: r2(subtotal + tax + fee) };
};
const sign = (u) => jwt.sign({ id: u._id, role: u.role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES || '7d' });
const safeUser = (u) => ({ id: u._id, name: u.name, email: u.email, phone: u.phone, role: u.role, createdAt: u.createdAt });
const rid = (p) => `${p}-${Date.now().toString(36).toUpperCase()}${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
module.exports = { GST_RATE, FEE_RATE, calc, sign, safeUser, rid, wrap, r2 };
