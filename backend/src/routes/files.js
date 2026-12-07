const express = require('express');
const multer = require('multer');
const { getDatabase } = require('../db');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');

const router = express.Router();

const BUCKET = 'uploads';
const ALLOWED_IMAGE = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml']);
const ALLOWED_DOCUMENT = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
  'text/markdown',
  'application/zip',
  'application/x-zip-compressed'
]);
const MAX_BYTES = 25 * 1024 * 1024;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES, files: 1 },
  fileFilter(_req, file, cb) {
    if (ALLOWED_IMAGE.has(file.mimetype) || ALLOWED_DOCUMENT.has(file.mimetype)) return cb(null, true);
    const error = new Error('Type de fichier non pris en charge. Utilisez PDF, DOCX, PPTX, XLSX, TXT, MD, ZIP, PNG, JPEG, WebP, GIF ou SVG.');
    error.code = 'INVALID_FILE_TYPE';
    return cb(error);
  }
});

function safeName(name) {
  return String(name || 'file')
    .replace(/[^\w.\- ]+/g, '_')
    .slice(0, 120) || 'file';
}

function uniquePath(folder, name) {
  const random = Math.random().toString(36).slice(2, 10);
  return `${folder}/${Date.now()}-${random}-${safeName(name)}`;
}

function uploadErrorMessage(error) {
  const message = error.code === 'LIMIT_FILE_SIZE'
    ? 'Fichier trop volumineux (maximum 25 Mo).'
    : error.message || 'Échec de l’envoi.';
  return { status: error.code === 'INVALID_FILE_TYPE' ? 400 : 413, code: error.code || 'UPLOAD_ERROR', message };
}

router.post('/upload', authMiddleware, adminMiddleware, (req, res) => {
  upload.single('file')(req, res, async (error) => {
    if (error) {
      const info = uploadErrorMessage(error);
      return res.status(info.status).json({ ok: false, code: info.code, error: info.message });
    }
    if (!req.file) return res.status(400).json({ ok: false, code: 'NO_FILE', error: 'No file was uploaded.' });

    try {
      const db = getDatabase();
      const folder = req.body?.kind === 'resource' ? 'resources' : 'images';
      const path = uniquePath(folder, req.file.originalname);
      const { error: uploadError } = await db.storage
        .from(BUCKET)
        .upload(path, req.file.buffer, { contentType: req.file.mimetype, upsert: false });
      if (uploadError) throw uploadError;

      const { data } = db.storage.from(BUCKET).getPublicUrl(path);
      return res.status(201).json({
        ok: true,
        file: {
          id: path,
          url: data.publicUrl,
          name: safeName(req.file.originalname),
          contentType: req.file.mimetype,
          size: req.file.size
        }
      });
    } catch (err) {
      console.error('[files] upload failed:', err.message);
      return res.status(500).json({ ok: false, code: 'UPLOAD_FAILED', error: 'The file could not be stored.' });
    }
  });
});

router.post('/avatar', authMiddleware, (req, res) => {
  upload.single('file')(req, res, async (error) => {
    if (error) {
      const info = uploadErrorMessage(error);
      return res.status(info.status).json({ ok: false, code: info.code, error: info.message });
    }
    if (!req.file || !ALLOWED_IMAGE.has(req.file.mimetype)) {
      return res.status(400).json({ ok: false, code: 'INVALID_IMAGE', error: 'An image file is required.' });
    }
    try {
      const db = getDatabase();
      const path = uniquePath(`avatars/${req.user.id}`, req.file.originalname);
      const { error: uploadError } = await db.storage
        .from(BUCKET)
        .upload(path, req.file.buffer, { contentType: req.file.mimetype, upsert: true });
      if (uploadError) throw uploadError;

      const { data } = db.storage.from(BUCKET).getPublicUrl(path);
      const url = data.publicUrl;
      await db
        .from('users')
        .update({ avatar_url: url, updated_at: new Date().toISOString() })
        .eq('id', req.user.id);
      return res.status(201).json({ ok: true, avatarUrl: url, file: { id: path, url } });
    } catch (err) {
      console.error('[files] avatar upload failed:', err.message);
      return res.status(500).json({ ok: false, code: 'UPLOAD_FAILED', error: 'The avatar could not be stored.' });
    }
  });
});

// Legacy download endpoint. New uploads return direct Supabase Storage URLs,
// so this only answers with a helpful 404.
router.get('/:id', (_req, res) => {
  res.status(404).json({ ok: false, code: 'NOT_FOUND', error: 'File not found. Use the public Supabase Storage URL.' });
});

module.exports = router;
