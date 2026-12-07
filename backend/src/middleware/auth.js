const jwt = require('jsonwebtoken');
const { getDatabase } = require('../db');
const { toUser } = require('../lib/mappers');

const DEV_FALLBACK_SECRET = 'dev-secret-change-in-production';
const JWT_SECRET = process.env.JWT_SECRET || DEV_FALLBACK_SECRET;
if (process.env.NODE_ENV === 'production') {
  // Refuse to run in production with a publicly known signing key: anyone could forge admin tokens.
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET === DEV_FALLBACK_SECRET) {
    throw new Error('JWT_SECRET must be set to a long random value in production.');
  }
  if (process.env.JWT_SECRET.length < 32) {
    console.warn('JWT_SECRET is shorter than 32 characters. Use a longer random value.');
  }
}
const JWT_EXPIRES = process.env.JWT_EXPIRES || '7d';

const COOKIE_NAME = process.env.COOKIE_NAME || 'inside_computer_token';
const COOKIE_DOMAIN = process.env.COOKIE_DOMAIN || undefined;
const COOKIE_SECURE = process.env.COOKIE_SECURE === 'true';
const COOKIE_SAME_SITE = process.env.COOKIE_SAME_SITE || 'Lax';
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

function tokenCookieOptions() {
  return {
    httpOnly: true,
    secure: IS_PRODUCTION ? true : COOKIE_SECURE,
    sameSite: IS_PRODUCTION && !COOKIE_DOMAIN ? 'None' : COOKIE_SAME_SITE,
    domain: COOKIE_DOMAIN,
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
  };
}

function isAdminUser(user) {
  return Boolean(user && (user.isAdmin === true || user.role === 'admin'));
}

function generateToken(user) {
  return jwt.sign(
    { userId: user.id, email: user.email, role: user.role || (user.isAdmin ? 'admin' : 'user') },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES }
  );
}

function setTokenCookie(res, token) {
  res.cookie(COOKIE_NAME, token, tokenCookieOptions());
}

function clearTokenCookie(res) {
  res.clearCookie(COOKIE_NAME, {
    path: '/',
    domain: COOKIE_DOMAIN,
    secure: IS_PRODUCTION ? true : COOKIE_SECURE,
    sameSite: IS_PRODUCTION && !COOKIE_DOMAIN ? 'None' : COOKIE_SAME_SITE
  });
}

async function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (_) {
    return null;
  }
}

function getTokenFromRequest(req) {
  // Prefer the HTTP-only cookie; fall back to Bearer header for API clients.
  if (req.signedCookies && req.signedCookies[COOKIE_NAME]) return req.signedCookies[COOKIE_NAME];
  if (req.cookies && req.cookies[COOKIE_NAME]) return req.cookies[COOKIE_NAME];
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) return authHeader.slice(7);
  return null;
}

async function loadUser(userId) {
  const db = getDatabase();
  const { data, error } = await db
    .from('users')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  return data ? toUser(data) : null;
}

async function authMiddleware(req, res, next) {
  const token = getTokenFromRequest(req);
  if (!token) {
    return res.status(401).json({ ok: false, code: 'UNAUTHORIZED', error: 'Authentication required.' });
  }

  const decoded = await verifyToken(token);
  if (!decoded || !decoded.userId) {
    clearTokenCookie(res);
    return res.status(401).json({ ok: false, code: 'TOKEN_INVALID', error: 'Invalid or expired token.' });
  }

  try {
    const user = await loadUser(decoded.userId);
    if (!user) {
      clearTokenCookie(res);
      return res.status(401).json({ ok: false, code: 'USER_NOT_FOUND', error: 'User no longer exists.' });
    }
    if (user.suspended === true) {
      clearTokenCookie(res);
      return res.status(403).json({ ok: false, code: 'ACCOUNT_SUSPENDED', error: 'This account has been suspended.' });
    }
    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

function adminMiddleware(req, res, next) {
  if (!req.user || !isAdminUser(req.user)) {
    return res.status(403).json({ ok: false, code: 'FORBIDDEN', error: 'Admin access required.' });
  }
  next();
}

async function optionalAuth(req, _res, next) {
  const token = getTokenFromRequest(req);
  if (!token) return next();
  const decoded = await verifyToken(token);
  if (!decoded || !decoded.userId) return next();
  try {
    const user = await loadUser(decoded.userId);
    if (user && user.suspended !== true) req.user = user;
  } catch (_) {}
  next();
}

module.exports = {
  generateToken,
  verifyToken,
  setTokenCookie,
  clearTokenCookie,
  getTokenFromRequest,
  authMiddleware,
  adminMiddleware,
  optionalAuth,
  isAdminUser,
  JWT_SECRET,
  JWT_EXPIRES,
  COOKIE_NAME
};
