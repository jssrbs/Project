const express = require('express');
const bcrypt = require('bcrypt');
const { getDatabase } = require('../db');
const { toUser } = require('../lib/mappers');
const {
  generateToken,
  setTokenCookie,
  clearTokenCookie,
  authMiddleware,
  optionalAuth
} = require('../middleware/auth');

const router = express.Router();
const SALT_ROUNDS = 12;

function errorJson(res, status, code, message) {
  return res.status(status).json({ ok: false, code, error: message });
}

function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validatePassword(password) {
  return typeof password === 'string' && password.length >= 8;
}

function isDuplicate(error) {
  return error && (error.code === '23505' || /duplicate key/i.test(error.message || ''));
}

router.post('/register', async (req, res, next) => {
  try {
    const { email, password, name } = req.body || {};

    if (!email || !password) {
      return errorJson(res, 400, 'VALIDATION_ERROR', 'Email and password are required.');
    }
    const normalizedEmail = String(email).trim().toLowerCase();
    if (!validateEmail(normalizedEmail)) {
      return errorJson(res, 400, 'VALIDATION_ERROR', 'Invalid email format.');
    }
    if (!validatePassword(password)) {
      return errorJson(res, 400, 'VALIDATION_ERROR', 'Password must be at least 8 characters.');
    }

    const db = getDatabase();
    const { data: existing, error: lookupError } = await db
      .from('users')
      .select('id')
      .eq('email', normalizedEmail)
      .maybeSingle();
    if (lookupError) throw lookupError;
    if (existing) {
      return errorJson(res, 409, 'EMAIL_EXISTS', 'This email is already registered. Please log in.');
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const { data, error } = await db
      .from('users')
      .insert({
        email: normalizedEmail,
        password_hash: passwordHash,
        name: (name || '').trim().slice(0, 60) || normalizedEmail.split('@')[0],
        lang: 'fr',
        role: 'user',
        suspended: false,
        avatar_url: '',
        xp: 0,
        level: 1,
        average_quiz_percentage: 0,
        stats: { quizAttempts: 0, quizzesCompleted: 0, coursesCompleted: 0, averageQuizPercentage: 0 },
        settings: { theme: 'light', notifications: true }
      })
      .select('*')
      .single();
    if (error) throw error;

    const user = toUser(data);
    setTokenCookie(res, generateToken(user));

    res.status(201).json({ ok: true, user });
  } catch (error) {
    // Race between the existence check above and the unique email index.
    if (isDuplicate(error)) {
      return errorJson(res, 409, 'EMAIL_EXISTS', 'This email is already registered. Please log in.');
    }
    next(error);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};

    if (!email || !password) {
      return errorJson(res, 400, 'VALIDATION_ERROR', 'Email and password are required.');
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const db = getDatabase();
    const { data, error } = await db
      .from('users')
      .select('*')
      .eq('email', normalizedEmail)
      .maybeSingle();
    if (error) throw error;
    if (!data) {
      return errorJson(res, 401, 'USER_NOT_FOUND', 'No account found with this email. Please register.');
    }

    const valid = await bcrypt.compare(password, data.password_hash || '');
    if (!valid) {
      return errorJson(res, 401, 'INVALID_PASSWORD', 'Incorrect password. Please try again.');
    }
    if (data.suspended === true) {
      return errorJson(res, 403, 'ACCOUNT_SUSPENDED', 'This account has been suspended. Contact an administrator.');
    }

    await db.from('users').update({ last_active: new Date().toISOString() }).eq('id', data.id);

    const user = toUser(data);
    setTokenCookie(res, generateToken(user));

    res.json({ ok: true, user });
  } catch (error) {
    next(error);
  }
});

router.post('/logout', (_req, res) => {
  clearTokenCookie(res);
  res.json({ ok: true, message: 'Logged out successfully.' });
});

router.get('/me', optionalAuth, async (req, res) => {
  if (!req.user) {
    return res.json({ ok: false, user: null });
  }
  res.json({ ok: true, user: req.user });
});

router.put('/profile', authMiddleware, async (req, res, next) => {
  try {
    const { name, lang, settings, avatarUrl } = req.body || {};
    const updates = {};
    if (typeof name === 'string' && name.trim()) updates.name = name.trim().slice(0, 60);
    if (lang === 'fr' || lang === 'ar') updates.lang = lang;
    if (typeof avatarUrl === 'string') {
      const safeAvatar = avatarUrl.trim().slice(0, 500);
      if (safeAvatar === '' || /^(https?:\/\/|\/api\/files\/)/i.test(safeAvatar)) updates.avatar_url = safeAvatar;
    }
    if (settings && typeof settings === 'object') {
      updates.settings = {
        ...(req.user.settings || {}),
        ...(typeof settings.theme === 'string' ? { theme: settings.theme } : {}),
        ...(typeof settings.notifications === 'boolean' ? { notifications: settings.notifications } : {})
      };
    }
    if (!Object.keys(updates).length) {
      return errorJson(res, 400, 'VALIDATION_ERROR', 'No valid fields to update.');
    }
    updates.updated_at = new Date().toISOString();

    const db = getDatabase();
    const { data, error } = await db
      .from('users')
      .update(updates)
      .eq('id', req.user.id)
      .select('*')
      .single();
    if (error) throw error;
    res.json({ ok: true, user: toUser(data) });
  } catch (error) {
    next(error);
  }
});

router.put('/password', authMiddleware, async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword) {
      return errorJson(res, 400, 'VALIDATION_ERROR', 'Current and new password are required.');
    }
    if (!validatePassword(newPassword)) {
      return errorJson(res, 400, 'VALIDATION_ERROR', 'New password must be at least 8 characters.');
    }

    const db = getDatabase();
    const { data, error } = await db
      .from('users')
      .select('password_hash')
      .eq('id', req.user.id)
      .single();
    if (error) throw error;

    const valid = await bcrypt.compare(currentPassword, data.password_hash || '');
    if (!valid) {
      return errorJson(res, 401, 'INVALID_CREDENTIALS', 'Current password is incorrect.');
    }

    const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
    const { error: updateError } = await db
      .from('users')
      .update({ password_hash: passwordHash, updated_at: new Date().toISOString() })
      .eq('id', req.user.id);
    if (updateError) throw updateError;
    res.json({ ok: true, message: 'Password updated successfully.' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
