const express = require('express');
const bcrypt = require('bcrypt');
const { ObjectId } = require('mongodb');
const { getDatabase } = require('../db');
const { generateToken, authMiddleware, optionalAuth } = require('../middleware/auth');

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

function sanitizeUser(user) {
  const { passwordHash, ...rest } = user;
  return { ...rest, id: user._id.toString(), isAdmin: user.isAdmin || false };
}

router.post('/register', async (req, res, next) => {
  try {
    const { email, password, name } = req.body || {};

    if (!email || !password) {
      return errorJson(res, 400, 'VALIDATION_ERROR', 'Email and password are required.');
    }
    if (!validateEmail(email)) {
      return errorJson(res, 400, 'VALIDATION_ERROR', 'Invalid email format.');
    }
    if (!validatePassword(password)) {
      return errorJson(res, 400, 'VALIDATION_ERROR', 'Password must be at least 8 characters.');
    }

    const db = getDatabase();
    const existing = await db.collection('users').findOne({ email: email.toLowerCase() });
    if (existing) {
      return errorJson(res, 409, 'EMAIL_EXISTS', 'An account with this email already exists.');
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const now = new Date();

    const result = await db.collection('users').insertOne({
      email: email.toLowerCase(),
      passwordHash,
      name: (name || '').trim().slice(0, 60) || email.split('@')[0],
      lang: 'fr',
      createdAt: now,
      lastActive: now,
      settings: { theme: 'dark', notifications: true }
    });

    const user = await db.collection('users').findOne({ _id: result.insertedId });
    const token = generateToken(user);

    res.status(201).json({ ok: true, user: sanitizeUser(user), token });
  } catch (error) {
    next(error);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};

    if (!email || !password) {
      return errorJson(res, 400, 'VALIDATION_ERROR', 'Email and password are required.');
    }

    const db = getDatabase();
    const user = await db.collection('users').findOne({ email: email.toLowerCase() });
    if (!user) {
      return errorJson(res, 401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return errorJson(res, 401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    await db.collection('users').updateOne(
      { _id: user._id },
      { $set: { lastActive: new Date() } }
    );

    const token = generateToken(user);
    res.json({ ok: true, user: sanitizeUser(user), token });
  } catch (error) {
    next(error);
  }
});

router.get('/me', authMiddleware, async (req, res) => {
  res.json({ ok: true, user: sanitizeUser(req.user) });
});

router.post('/logout', authMiddleware, async (req, res) => {
  res.json({ ok: true, message: 'Logged out successfully.' });
});

router.put('/profile', authMiddleware, async (req, res, next) => {
  try {
    const { name, lang, settings } = req.body || {};
    const updates = {};
    if (typeof name === 'string' && name.trim()) updates.name = name.trim().slice(0, 60);
    if (lang === 'fr' || lang === 'ar') updates.lang = lang;
    if (settings && typeof settings === 'object') {
      if (typeof settings.theme === 'string') updates['settings.theme'] = settings.theme;
      if (typeof settings.notifications === 'boolean') updates['settings.notifications'] = settings.notifications;
    }
    if (!Object.keys(updates).length) {
      return errorJson(res, 400, 'VALIDATION_ERROR', 'No valid fields to update.');
    }
    updates.updatedAt = new Date();

    const db = getDatabase();
    await db.collection('users').updateOne({ _id: req.user._id }, { $set: updates });
    const user = await db.collection('users').findOne({ _id: req.user._id });
    res.json({ ok: true, user: sanitizeUser(user) });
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
    const user = await db.collection('users').findOne({ _id: req.user._id });
    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) {
      return errorJson(res, 401, 'INVALID_CREDENTIALS', 'Current password is incorrect.');
    }

    const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
    await db.collection('users').updateOne(
      { _id: user._id },
      { $set: { passwordHash, updatedAt: new Date() } }
    );
    res.json({ ok: true, message: 'Password updated successfully.' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;