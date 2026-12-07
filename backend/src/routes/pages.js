const express = require('express');
const { getDatabase } = require('../db');
const { authMiddleware, adminMiddleware, optionalAuth } = require('../middleware/auth');
const { toPage } = require('../lib/mappers');
const xss = require('xss');

const router = express.Router();

function errorJson(res, status, code, message) {
  return res.status(status).json({ ok: false, code, error: message });
}

const ALLOWED_BLOCK_TYPES = new Set(['heading', 'text', 'list', 'code', 'image', 'link']);
function sanitizeBlock(block) {
  if (!block || typeof block !== 'object') return null;
  if (!ALLOWED_BLOCK_TYPES.has(block.type)) return null;
  const safe = { type: block.type };
  if (typeof block.text === 'string') safe.text = xss(block.text).slice(0, 5000);
  if (typeof block.title === 'string') safe.title = xss(block.title).slice(0, 300);
  if (Array.isArray(block.items)) safe.items = block.items.map(i => (typeof i === 'string' ? xss(i).slice(0, 500) : null)).filter(Boolean);
  if (typeof block.code === 'string') safe.code = block.code.slice(0, 10000);
  if (typeof block.language === 'string') safe.language = block.language.slice(0, 50);
  if (typeof block.src === 'string') safe.src = xss(block.src).slice(0, 1000);
  if (typeof block.alt === 'string') safe.alt = xss(block.alt).slice(0, 300);
  if (typeof block.href === 'string') safe.href = xss(block.href).slice(0, 1000);
  if (typeof block.label === 'string') safe.label = xss(block.label).slice(0, 200);
  if (typeof block.level === 'number' && Number.isFinite(block.level)) safe.level = Math.min(Math.max(block.level, 1), 6);
  if (block.order !== undefined) safe.order = Number(block.order);
  return safe;
}

function sanitizeContent(content) {
  if (!Array.isArray(content)) return [];
  return content.map(sanitizeBlock).filter(Boolean);
}

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

function pagination(query, defaultLimit = 50) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || defaultLimit));
  return { page, limit, from: (page - 1) * limit, to: page * limit - 1 };
}

router.get('/', async (req, res, next) => {
  try {
    const db = getDatabase();
    const { template } = req.query;
    const { page, limit, from, to } = pagination(req.query);

    let query = db.from('pages').select('*', { count: 'exact' }).eq('is_published', true);
    if (template) query = query.eq('template', template);
    const { data, count, error } = await query
      .order('created_at', { ascending: false })
      .range(from, to);
    if (error) throw error;

    const total = count || 0;
    res.json({
      ok: true,
      pages: (data || []).map(toPage),
      total,
      page,
      totalPages: Math.ceil(total / limit)
    });
  } catch (error) {
    next(error);
  }
});

const adminAuth = [authMiddleware, adminMiddleware];

router.get('/admin', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { template, isPublished } = req.query;
    const { page, limit, from, to } = pagination(req.query);

    let query = db.from('pages').select('*', { count: 'exact' });
    if (template) query = query.eq('template', template);
    if (isPublished !== undefined) query = query.eq('is_published', isPublished === 'true');
    const { data, count, error } = await query
      .order('updated_at', { ascending: false })
      .range(from, to);
    if (error) throw error;

    const total = count || 0;
    res.json({
      ok: true,
      pages: (data || []).map(toPage),
      total,
      page,
      totalPages: Math.ceil(total / limit)
    });
  } catch (error) {
    next(error);
  }
});

router.post('/admin', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { slug, title, description, content, template, coverImage, isPublished } = req.body || {};
    if (!slug || !title?.fr) return errorJson(res, 400, 'VALIDATION_ERROR', 'Slug et titre (fr) sont requis.');
    const finalSlug = slugify(slug);
    if (!finalSlug) return errorJson(res, 400, 'VALIDATION_ERROR', 'Slug invalide.');

    const { data: existing } = await db.from('pages').select('id').eq('slug', finalSlug).maybeSingle();
    if (existing) return errorJson(res, 409, 'DUPLICATE', 'Ce slug existe déjà.');

    const { data, error } = await db
      .from('pages')
      .insert({
        slug: finalSlug,
        title: { fr: xss(title.fr).slice(0, 300), ar: title.ar ? xss(title.ar).slice(0, 300) : '' },
        description: { fr: description?.fr ? xss(description.fr).slice(0, 2000) : '', ar: description?.ar ? xss(description.ar).slice(0, 2000) : '' },
        content: sanitizeContent(content),
        template: template || 'lesson',
        cover_image: coverImage || '',
        is_published: isPublished !== false,
        is_draft: isPublished === false,
        created_by: req.user.id
      })
      .select('*')
      .single();
    if (error) throw error;
    res.status(201).json({ ok: true, page: toPage(data) });
  } catch (error) {
    next(error);
  }
});

router.put('/admin/:id', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { slug, title, description, content, template, coverImage, isPublished, isDraft } = req.body || {};
    const updates = {};
    if (slug) {
      const finalSlug = slugify(slug);
      if (!finalSlug) return errorJson(res, 400, 'VALIDATION_ERROR', 'Slug invalide.');
      const { data: conflict } = await db
        .from('pages')
        .select('id')
        .eq('slug', finalSlug)
        .neq('id', req.params.id)
        .maybeSingle();
      if (conflict) return errorJson(res, 409, 'DUPLICATE', 'Ce slug existe déjà.');
      updates.slug = finalSlug;
    }
    if (title?.fr) updates.title = { fr: xss(title.fr).slice(0, 300), ar: title.ar ? xss(title.ar).slice(0, 300) : '' };
    else if (title?.ar !== undefined) updates.title = { fr: '', ar: xss(title.ar).slice(0, 300) };
    if (description?.fr !== undefined || description?.ar !== undefined) {
      updates.description = {
        fr: description?.fr !== undefined ? xss(description.fr).slice(0, 2000) : '',
        ar: description?.ar !== undefined ? xss(description.ar).slice(0, 2000) : ''
      };
    }
    if (content !== undefined) updates.content = sanitizeContent(content);
    if (template) updates.template = template;
    if (coverImage !== undefined) updates.cover_image = coverImage;
    if (isPublished !== undefined) {
      updates.is_published = isPublished === true;
      updates.is_draft = isPublished === false;
    }
    if (isDraft !== undefined) updates.is_draft = isDraft === true;

    if (!Object.keys(updates).length) return errorJson(res, 400, 'VALIDATION_ERROR', 'Aucun champ valide à mettre à jour.');

    const { data, error } = await db
      .from('pages')
      .update(updates)
      .eq('id', req.params.id)
      .select('*')
      .maybeSingle();
    if (error) throw error;
    if (!data) return errorJson(res, 404, 'NOT_FOUND', 'Page non trouvée.');
    res.json({ ok: true, page: toPage(data) });
  } catch (error) {
    next(error);
  }
});

router.delete('/admin/:id', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { data, error } = await db
      .from('pages')
      .delete()
      .eq('id', req.params.id)
      .select('id')
      .maybeSingle();
    if (error) throw error;
    if (!data) return errorJson(res, 404, 'NOT_FOUND', 'Page non trouvée.');
    res.json({ ok: true, message: 'Page supprimée.' });
  } catch (error) {
    next(error);
  }
});

// Must stay AFTER the '/admin' routes, otherwise '/:slug' swallows GET /admin.
router.get('/:slug', optionalAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    let query = db.from('pages').select('*').eq('slug', req.params.slug);
    if (!req.user || !req.user.isAdmin) query = query.eq('is_published', true);
    const { data, error } = await query.maybeSingle();
    if (error) throw error;
    if (!data) return errorJson(res, 404, 'NOT_FOUND', 'Page non trouvée.');
    res.json({ ok: true, page: toPage(data) });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
