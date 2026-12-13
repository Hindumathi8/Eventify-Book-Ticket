const router = require('express').Router();
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { User } = require('../models');
const { sign, safeUser, wrap } = require('../utils/helpers');
const { requireUser } = require('../utils/auth');
const bad = (res, m, s = 400) => res.status(s).json({ message: m });
const emailOk = (e) => /^\S+@\S+\.\S+$/.test(e || '');
const pwOk = (p) => typeof p === 'string' && p.length >= 8 && /[A-Za-z]/.test(p) && /\d/.test(p);

router.post('/register', wrap(async (req, res) => {
  const { name, email, password, phone } = req.body;
  if (!name || name.trim().length < 2) return bad(res, 'Enter your full name.');
  if (!emailOk(email)) return bad(res, 'Enter a valid email address.');
  if (!pwOk(password)) return bad(res, 'Password needs at least 8 characters with a letter and a number.');
  if (await User.findOne({ email: email.toLowerCase() })) return bad(res, 'An account with this email already exists. Try logging in.', 409);
  const u = await User.create({ name: name.trim(), email, phone: phone || '', passwordHash: await bcrypt.hash(password, 12), role: 'user' });
  res.status(201).json({ token: sign(u), user: safeUser(u) });
}));

const login = (role) => wrap(async (req, res) => {
  const { email, password } = req.body;
  if (!emailOk(email) || !password) return bad(res, 'Enter your email and password.');
  const u = await User.findOne({ email: email.toLowerCase() });
  const ok = u && await bcrypt.compare(password, u.passwordHash);
  if (!ok) return bad(res, 'Incorrect email or password.', 401);
  if (u.blocked) return bad(res, 'This account has been blocked. Contact support.', 403);
  if (u.role !== role) return bad(res, role === 'admin' ? 'This account is not an admin account.' : 'Admins must sign in on the Admin login page.', 403);
  res.json({ token: sign(u), user: safeUser(u) });
});
router.post('/login', login('user'));
router.post('/admin/login', login('admin'));

router.get('/me', requireUser, (req, res) => res.json({ user: safeUser(req.user) }));
router.put('/me', requireUser, wrap(async (req, res) => {
  const { name, phone, password, currentPassword } = req.body;
  if (name !== undefined) { if (name.trim().length < 2) return bad(res, 'Enter your full name.'); req.user.name = name.trim(); }
  if (phone !== undefined) req.user.phone = phone;
  if (password) {
    if (!(await bcrypt.compare(currentPassword || '', req.user.passwordHash))) return bad(res, 'Current password is incorrect.', 401);
    if (!pwOk(password)) return bad(res, 'New password needs at least 8 characters with a letter and a number.');
    req.user.passwordHash = await bcrypt.hash(password, 12);
  }
  await req.user.save(); res.json({ user: safeUser(req.user) });
}));

router.post('/forgot', wrap(async (req, res) => {
  const u = emailOk(req.body.email) && await User.findOne({ email: req.body.email.toLowerCase() });
  const out = { message: 'If that email is registered, a reset link has been generated.' };
  if (u) {
    const token = crypto.randomBytes(32).toString('hex');
    u.resetTokenHash = crypto.createHash('sha256').update(token).digest('hex'); u.resetExpires = new Date(Date.now() + 3600e3); await u.save();
    const link = `${(process.env.CLIENT_URL || '').split(',')[0]}/reset-password/${token}`;
    console.log(`[DEV] Password reset link for ${u.email}: ${link}`);   // plug an email service in here for production
    if (process.env.NODE_ENV !== 'production') out.devResetLink = link;  // demo only: no email service configured
  }
  res.json(out);
}));
router.post('/reset', wrap(async (req, res) => {
  const { token, password } = req.body;
  if (!pwOk(password)) return bad(res, 'Password needs at least 8 characters with a letter and a number.');
  const h = crypto.createHash('sha256').update(token || '').digest('hex');
  const u = await User.findOne({ resetTokenHash: h, resetExpires: { $gt: new Date() } });
  if (!u) return bad(res, 'This reset link is invalid or has expired.');
  u.passwordHash = await bcrypt.hash(password, 12); u.resetTokenHash = undefined; u.resetExpires = undefined; await u.save();
  res.json({ message: 'Password updated. You can log in now.' });
}));
module.exports = router;
