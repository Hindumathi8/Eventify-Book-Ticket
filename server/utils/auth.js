const jwt = require('jsonwebtoken');
const { User } = require('../models');
const auth = (roles) => async (req, res, next) => {
  try {
    const h = req.headers.authorization || '';
    const token = h.startsWith('Bearer ') ? h.slice(7) : null;
    if (!token) return res.status(401).json({ message: 'Please log in to continue.', code: 'NO_TOKEN' });
    let p;
    try { p = jwt.verify(token, process.env.JWT_SECRET); }
    catch (e) { return res.status(401).json({ message: e.name === 'TokenExpiredError' ? 'Your session expired. Please log in again.' : 'Invalid session. Please log in again.', code: e.name === 'TokenExpiredError' ? 'TOKEN_EXPIRED' : 'BAD_TOKEN' }); }
    const user = await User.findById(p.id);
    if (!user) return res.status(401).json({ message: 'Account no longer exists.', code: 'BAD_TOKEN' });
    if (user.blocked) return res.status(403).json({ message: 'This account has been blocked. Contact support.', code: 'BLOCKED' });
    if (roles && !roles.includes(user.role)) return res.status(403).json({ message: 'You do not have access to this area.', code: 'FORBIDDEN' });
    req.user = user; next();
  } catch (e) { next(e); }
};
module.exports = { requireUser: auth(), requireAdmin: auth(['admin']) };
