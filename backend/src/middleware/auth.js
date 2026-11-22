const jwt = require('jsonwebtoken');
const { getDatabase } = require('../db');

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-in-production';
const JWT_EXPIRES = process.env.JWT_EXPIRES || '7d';

function generateToken(user) {
  return jwt.sign(
    { userId: user._id.toString(), email: user.email, isAdmin: user.isAdmin || false },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES }
  );
}

async function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (_) {
    return null;
  }
}

async function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ ok: false, code: 'UNAUTHORIZED', error: 'Authentication required.' });
  }

  const token = authHeader.slice(7);
  const decoded = await verifyToken(token);
  if (!decoded) {
    return res.status(401).json({ ok: false, code: 'TOKEN_INVALID', error: 'Invalid or expired token.' });
  }

  try {
    const db = getDatabase();
    const user = await db.collection('users').findOne(
      { _id: new (require('mongodb').ObjectId)(decoded.userId) },
      { projection: { passwordHash: 0 } }
    );
    if (!user) {
      return res.status(401).json({ ok: false, code: 'USER_NOT_FOUND', error: 'User no longer exists.' });
    }
    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

function adminMiddleware(req, res, next) {
  if (!req.user || !req.user.isAdmin) {
    return res.status(403).json({ ok: false, code: 'FORBIDDEN', error: 'Admin access required.' });
  }
  next();
}

async function optionalAuth(req, _res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }
  const token = authHeader.slice(7);
  const decoded = await verifyToken(token);
  if (!decoded) return next();
  try {
    const db = getDatabase();
    const user = await db.collection('users').findOne(
      { _id: new (require('mongodb').ObjectId)(decoded.userId) },
      { projection: { passwordHash: 0 } }
    );
    if (user) req.user = user;
  } catch (_) {}
  next();
}

module.exports = {
  generateToken,
  verifyToken,
  authMiddleware,
  adminMiddleware,
  optionalAuth,
  JWT_SECRET,
  JWT_EXPIRES
};