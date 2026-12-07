const express = require('express');
const bcrypt = require('bcrypt');
const { getDatabase } = require('../db');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');
const { getGamificationSettings, saveGamificationSettings } = require('../lib/gamification');
const { indexResource } = require('../ai/indexer');
const { invalidateCache } = require('../ai/retrieval');
const {
  textOf,
  toUser,
  toCategory,
  toCourse,
  toQuiz,
  toQuestion,
  toSection,
  toResource,
  toReference,
  toQuizResult,
  toProgress,
  toAchievement
} = require('../lib/mappers');

const router = express.Router();
const adminAuth = [authMiddleware, adminMiddleware];

function errorJson(res, status, code, message) {
  return res.status(status).json({ ok: false, code, error: message });
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function isUuid(value) {
  return typeof value === 'string' && UUID_RE.test(value);
}

function mergeLocale(current, incoming, fallback = { fr: '', ar: '' }) {
  const base = current && typeof current === 'object' ? current : fallback;
  const next = { ...base };
  if (incoming && typeof incoming === 'object') {
    if (incoming.fr !== undefined) next.fr = incoming.fr;
    if (incoming.ar !== undefined) next.ar = incoming.ar;
  }
  return next;
}

function escapeLike(value) {
  return String(value).replace(/[(),%]/g, ' ').trim();
}

async function countAdmins(db, excludeId) {
  let query = db.from('users').select('id', { count: 'exact', head: true }).eq('role', 'admin').neq('suspended', true);
  if (excludeId) query = query.neq('id', excludeId);
  const { count, error } = await query;
  if (error) throw error;
  return count || 0;
}

async function isLastAdmin(db, targetId) {
  return (await countAdmins(db, targetId)) === 0;
}

const QUESTION_TYPES = new Set(['single', 'qcm', 'vrai_faux', 'true_false', 'multiple', 'ordre', 'correspondance']);

function normalizeOptions(options, correctAnswer) {
  const list = Array.isArray(options) ? options : [];
  const selectedIndex = Number.isInteger(Number(correctAnswer)) ? Number(correctAnswer) : -1;
  return list.map((option, index) => {
    if (typeof option === 'string') return { text: { fr: option, ar: '' }, isCorrect: index === selectedIndex };
    return {
      text: {
        fr: option?.text?.fr ?? (typeof option?.text === 'string' ? option.text : '') ?? '',
        ar: option?.text?.ar ?? ''
      },
      isCorrect: option?.isCorrect === true || (selectedIndex >= 0 && index === selectedIndex)
    };
  });
}

async function recalculateQuizTotals(db, quizId) {
  const { data, error } = await db.from('questions').select('points').eq('quiz_id', quizId);
  if (error) throw error;
  const totalPoints = (data || []).reduce((sum, question) => sum + (Number(question.points) || 1), 0);
  await db
    .from('quizzes')
    .update({ total_points: totalPoints, updated_at: new Date().toISOString() })
    .eq('id', quizId);
}





router.get('/users', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { page = 1, limit = 20, search, status } = req.query;
    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 20));
    const from = (pageNum - 1) * limitNum;

    let query = db.from('users').select('*', { count: 'exact' });
    if (search) {
      const q = escapeLike(search);
      if (q) query = query.or(`email.ilike.%${q}%,name.ilike.%${q}%`);
    }
    if (status === 'suspended') query = query.eq('suspended', true);
    if (status === 'active') query = query.eq('suspended', false);

    const { data, count, error } = await query
      .order('created_at', { ascending: false })
      .range(from, from + limitNum - 1);
    if (error) throw error;

    const total = count || 0;
    res.json({
      ok: true,
      users: (data || []).map(toUser),
      total,
      page: pageNum,
      pages: Math.max(1, Math.ceil(total / limitNum))
    });
  } catch (error) {
    next(error);
  }
});

router.post('/users', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { email, password, name, isAdmin, role, lang } = req.body || {};
    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (!normalizedEmail || !password || String(password).length < 8 || !name) {
      return errorJson(res, 400, 'VALIDATION_ERROR', 'Email, nom et mot de passe (8 caractères minimum) sont requis.');
    }
    const { data: existing } = await db.from('users').select('id').eq('email', normalizedEmail).maybeSingle();
    if (existing) return errorJson(res, 409, 'DUPLICATE', 'Cet email est déjà utilisé.');

    const passwordHash = await bcrypt.hash(String(password), 12);
    const isAdminUser = isAdmin === true || role === 'admin';

    const { data, error } = await db
      .from('users')
      .insert({
        email: normalizedEmail,
        password_hash: passwordHash,
        name: String(name).trim().slice(0, 60),
        lang: lang === 'ar' ? 'ar' : 'fr',
        role: isAdminUser ? 'admin' : 'user',
        suspended: false,
        xp: 0,
        level: 1,
        avatar_url: ''
      })
      .select('*')
      .single();
    if (error) throw error;
    res.status(201).json({ ok: true, user: toUser(data) });
  } catch (error) {
    if (error && error.code === '23505') return errorJson(res, 409, 'DUPLICATE', 'Cet email est déjà utilisé.');
    next(error);
  }
});

router.get('/users/:id/details', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    if (!isUuid(req.params.id)) return errorJson(res, 400, 'VALIDATION_ERROR', 'Utilisateur invalide.');

    const { data: userRow, error } = await db.from('users').select('*').eq('id', req.params.id).maybeSingle();
    if (error) throw error;
    if (!userRow) return errorJson(res, 404, 'NOT_FOUND', 'Utilisateur non trouvé.');

    const [resultsRes, progressRes, achievementsRes, coursesRes] = await Promise.all([
      db.from('quiz_results').select('*').eq('user_id', req.params.id).order('created_at', { ascending: false }).limit(100),
      db.from('course_progress').select('*').eq('user_id', req.params.id),
      db.from('achievements').select('*').eq('user_id', req.params.id).order('awarded_at', { ascending: false }),
      db.from('courses').select('id, title, slug')
    ]);
    for (const r of [resultsRes, progressRes, achievementsRes, coursesRes]) if (r.error) throw r.error;

    const courses = (coursesRes.data || []).map(toCourse);
    const courseMap = new Map(courses.map((course) => [course.id, course]));
    const results = (resultsRes.data || []).map(toQuizResult);
    const progress = (progressRes.data || []).map(toProgress);

    res.json({
      ok: true,
      user: toUser(userRow),
      quizResults: results.map((result) => ({
        id: result.id,
        quizTitle: textOf(result.quizTitle) || result.quizSlug || 'Quiz',
        score: result.score,
        maxScore: result.maxScore || result.total || 0,
        percentage: result.percentage,
        passed: result.passed === true,
        completedAt: result.completedAt || result.createdAt
      })),
      completedCourses: progress
        .filter((doc) => doc.completed === true && courseMap.has(doc.courseId))
        .map((doc) => {
          const course = courseMap.get(doc.courseId);
          return {
            id: course.id,
            title: course.title,
            slug: course.slug,
            completedAt: doc.completedAt || doc.updatedAt
          };
        }),
      achievements: (achievementsRes.data || []).map(toAchievement).map((item) => ({
        key: item.key, title: item.title, icon: item.icon, awardedAt: item.awardedAt
      }))
    });
  } catch (error) {
    next(error);
  }
});

router.get('/users/:id', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    if (!isUuid(req.params.id)) return errorJson(res, 400, 'VALIDATION_ERROR', 'Utilisateur invalide.');
    const { data, error } = await db.from('users').select('*').eq('id', req.params.id).maybeSingle();
    if (error) throw error;
    if (!data) return errorJson(res, 404, 'NOT_FOUND', 'Utilisateur non trouvé.');
    res.json({ ok: true, user: toUser(data) });
  } catch (error) {
    next(error);
  }
});

router.put('/users/:id', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const userId = req.params.id;
    if (!isUuid(userId)) return errorJson(res, 400, 'VALIDATION_ERROR', 'Utilisateur invalide.');

    const { name, email, lang, settings, avatarUrl, isAdmin, role, password } = req.body || {};
    const { data: current, error } = await db.from('users').select('*').eq('id', userId).maybeSingle();
    if (error) throw error;
    if (!current) return errorJson(res, 404, 'NOT_FOUND', 'Utilisateur non trouvé.');

    const updates = {};
    if (typeof name === 'string' && name.trim()) updates.name = name.trim().slice(0, 60);
    if (typeof email === 'string' && email.trim()) {
      const normalizedEmail = email.toLowerCase().trim();
      const { data: existing } = await db.from('users').select('id').eq('email', normalizedEmail).neq('id', userId).maybeSingle();
      if (existing) return errorJson(res, 409, 'EMAIL_EXISTS', 'Cet email est déjà utilisé.');
      updates.email = normalizedEmail;
    }
    if (lang === 'fr' || lang === 'ar') updates.lang = lang;
    if (typeof avatarUrl === 'string') {
      const safe = avatarUrl.trim().slice(0, 500);
      if (safe === '' || /^(https?:\/\/|\/api\/files\/)/i.test(safe)) updates.avatar_url = safe;
    }
    if (settings && typeof settings === 'object') {
      updates.settings = {
        ...(current.settings || {}),
        ...(typeof settings.theme === 'string' ? { theme: settings.theme } : {}),
        ...(typeof settings.notifications === 'boolean' ? { notifications: settings.notifications } : {})
      };
    }
    if (role === 'admin' || role === 'user') updates.role = role;
    else if (typeof isAdmin === 'boolean') updates.role = isAdmin ? 'admin' : 'user';

    if (updates.role === 'user' && current.role === 'admin') {
      if (String(userId) === String(req.user.id)) {
        return errorJson(res, 400, 'VALIDATION_ERROR', 'Vous ne pouvez pas retirer votre propre rôle administrateur.');
      }
      if (await isLastAdmin(db, userId)) return errorJson(res, 400, 'LAST_ADMIN', 'Impossible de retirer le dernier administrateur.');
    }

    if (typeof password === 'string' && password) {
      if (password.length < 8) return errorJson(res, 400, 'VALIDATION_ERROR', 'Le mot de passe doit contenir au moins 8 caractères.');
      updates.password_hash = await bcrypt.hash(password, 12);
    }

    if (!Object.keys(updates).length) return errorJson(res, 400, 'VALIDATION_ERROR', 'Aucun champ valide à mettre à jour.');
    updates.updated_at = new Date().toISOString();

    const { data, error: updateError } = await db.from('users').update(updates).eq('id', userId).select('*').single();
    if (updateError) throw updateError;
    res.json({ ok: true, user: toUser(data) });
  } catch (error) {
    if (error && error.code === '23505') return errorJson(res, 409, 'EMAIL_EXISTS', 'Cet email est déjà utilisé.');
    next(error);
  }
});

router.put('/users/:id/role', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const userId = req.params.id;
    if (!isUuid(userId)) return errorJson(res, 400, 'VALIDATION_ERROR', 'Utilisateur invalide.');
    const role = req.body?.role || (typeof req.body?.isAdmin === 'boolean' ? (req.body.isAdmin ? 'admin' : 'user') : null);
    if (role !== 'admin' && role !== 'user') return errorJson(res, 400, 'VALIDATION_ERROR', 'Le rôle doit être "admin" ou "user".');

    const { data: target, error } = await db.from('users').select('*').eq('id', userId).maybeSingle();
    if (error) throw error;
    if (!target) return errorJson(res, 404, 'NOT_FOUND', 'Utilisateur non trouvé.');
    if (role === 'user' && String(userId) === String(req.user.id)) {
      return errorJson(res, 400, 'VALIDATION_ERROR', 'Vous ne pouvez pas retirer votre propre rôle administrateur.');
    }
    if (role === 'user' && await isLastAdmin(db, userId)) {
      return errorJson(res, 400, 'LAST_ADMIN', 'Impossible de retirer le dernier administrateur.');
    }

    const { data, error: updateError } = await db
      .from('users')
      .update({ role, updated_at: new Date().toISOString() })
      .eq('id', userId)
      .select('*')
      .single();
    if (updateError) throw updateError;
    res.json({ ok: true, user: toUser(data) });
  } catch (error) {
    next(error);
  }
});

router.put('/users/:id/status', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const userId = req.params.id;
    if (!isUuid(userId)) return errorJson(res, 400, 'VALIDATION_ERROR', 'Utilisateur invalide.');
    const suspended = req.body?.suspended;
    if (typeof suspended !== 'boolean') return errorJson(res, 400, 'VALIDATION_ERROR', 'Le champ suspended doit être un booléen.');
    if (String(userId) === String(req.user.id) && suspended) {
      return errorJson(res, 400, 'VALIDATION_ERROR', 'Vous ne pouvez pas suspendre votre propre compte.');
    }
    const { data: target, error } = await db.from('users').select('*').eq('id', userId).maybeSingle();
    if (error) throw error;
    if (!target) return errorJson(res, 404, 'NOT_FOUND', 'Utilisateur non trouvé.');
    if (suspended && target.role === 'admin' && await isLastAdmin(db, userId)) {
      return errorJson(res, 400, 'LAST_ADMIN', 'Impossible de suspendre le dernier administrateur.');
    }
    const { data, error: updateError } = await db
      .from('users')
      .update({ suspended, updated_at: new Date().toISOString() })
      .eq('id', userId)
      .select('*')
      .single();
    if (updateError) throw updateError;
    res.json({ ok: true, user: toUser(data) });
  } catch (error) {
    next(error);
  }
});

router.delete('/users/:id', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const targetId = req.params.id;
    if (!isUuid(targetId)) return errorJson(res, 400, 'VALIDATION_ERROR', 'Utilisateur invalide.');
    if (String(targetId) === String(req.user.id)) return errorJson(res, 400, 'VALIDATION_ERROR', 'Vous ne pouvez pas supprimer votre propre compte.');

    const { data: target, error } = await db.from('users').select('*').eq('id', targetId).maybeSingle();
    if (error) throw error;
    if (!target) return errorJson(res, 404, 'NOT_FOUND', 'Utilisateur non trouvé.');
    if (target.role === 'admin' && await isLastAdmin(db, targetId)) {
      return errorJson(res, 400, 'LAST_ADMIN', 'Impossible de supprimer le dernier administrateur.');
    }

    const { error: deleteError } = await db.from('users').delete().eq('id', targetId);
    if (deleteError) throw deleteError;
    res.json({ ok: true, message: 'Utilisateur supprimé.' });
  } catch (error) {
    next(error);
  }
});





router.get('/categories', adminAuth, async (_req, res, next) => {
  try {
    const db = getDatabase();
    const { data, error } = await db.from('quiz_categories').select('*').order('order_num', { ascending: true });
    if (error) throw error;
    res.json({ ok: true, categories: (data || []).map(toCategory) });
  } catch (error) {
    next(error);
  }
});

router.post('/categories', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { slug, title, name, description, icon, order, isActive } = req.body || {};
    const label = title || name;
    if (!slug || !label?.fr) return errorJson(res, 400, 'VALIDATION_ERROR', 'Slug et titre (fr) sont requis.');
    const { data: existing } = await db.from('quiz_categories').select('id').eq('slug', slug).maybeSingle();
    if (existing) return errorJson(res, 409, 'DUPLICATE', 'Ce slug existe déjà.');

    const { data, error } = await db
      .from('quiz_categories')
      .insert({
        slug,
        title: { fr: label.fr, ar: label.ar || '' },
        description: { fr: description?.fr || '', ar: description?.ar || '' },
        icon: icon || '📚',
        order_num: Number(order) || 0,
        is_active: isActive !== false
      })
      .select('*')
      .single();
    if (error) throw error;
    res.status(201).json({ ok: true, category: toCategory(data) });
  } catch (error) {
    if (error && error.code === '23505') return errorJson(res, 409, 'DUPLICATE', 'Ce slug existe déjà.');
    next(error);
  }
});

router.put('/categories/:id', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { slug, title, name, description, icon, order, isActive } = req.body || {};
    const label = title || name;
    const { data: current, error } = await db.from('quiz_categories').select('*').eq('id', req.params.id).maybeSingle();
    if (error) throw error;
    if (!current) return errorJson(res, 404, 'NOT_FOUND', 'Catégorie non trouvée.');

    const updates = {};
    if (slug && slug !== current.slug) {
      const { data: conflict } = await db.from('quiz_categories').select('id').eq('slug', slug).neq('id', req.params.id).maybeSingle();
      if (conflict) return errorJson(res, 409, 'DUPLICATE', 'Ce slug existe déjà.');
      updates.slug = slug;
    }
    if (label && (label.fr !== undefined || label.ar !== undefined)) updates.title = mergeLocale(current.title, label);
    if (description && (description.fr !== undefined || description.ar !== undefined)) {
      updates.description = mergeLocale(current.description, description);
    }
    if (icon) updates.icon = icon;
    if (order !== undefined) updates.order_num = Number(order) || 0;
    if (isActive !== undefined) updates.is_active = Boolean(isActive);
    if (!Object.keys(updates).length) return errorJson(res, 400, 'VALIDATION_ERROR', 'Aucun champ valide à mettre à jour.');

    const { data, error: updateError } = await db
      .from('quiz_categories')
      .update(updates)
      .eq('id', req.params.id)
      .select('*')
      .single();
    if (updateError) throw updateError;
    res.json({ ok: true, category: toCategory(data) });
  } catch (error) {
    next(error);
  }
});

router.delete('/categories/:id', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { data: category, error } = await db.from('quiz_categories').select('id').eq('id', req.params.id).maybeSingle();
    if (error) throw error;
    if (!category) return errorJson(res, 404, 'NOT_FOUND', 'Catégorie non trouvée.');

    const { count } = await db
      .from('quizzes')
      .select('id', { count: 'exact', head: true })
      .eq('category_id', category.id);
    if (count > 0) return errorJson(res, 400, 'HAS_DEPENDENCIES', `Cette catégorie contient ${count} quiz. Supprimez-les d'abord.`);

    const { error: deleteError } = await db.from('quiz_categories').delete().eq('id', category.id);
    if (deleteError) throw deleteError;
    res.json({ ok: true, message: 'Catégorie supprimée.' });
  } catch (error) {
    next(error);
  }
});





router.get('/quizzes', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { categoryId, courseId, isActive, page = 1, limit = 50, search } = req.query;
    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 50));
    const from = (pageNum - 1) * limitNum;

    let query = db.from('quizzes').select('*', { count: 'exact' });
    if (isUuid(categoryId)) query = query.eq('category_id', categoryId);
    if (isUuid(courseId)) query = query.eq('course_id', courseId);
    if (isActive !== undefined) query = query.eq('is_active', isActive === 'true');

    const { data, count, error } = await query
      .order('order_num', { ascending: true })
      .order('created_at', { ascending: false })
      .range(from, from + limitNum - 1);
    if (error) throw error;

    let quizzes = (data || []).map(toQuiz);
    if (search) {
      const needle = String(search).toLowerCase();
      quizzes = quizzes.filter((quiz) => `${textOf(quiz.title)} ${textOf(quiz.description)} ${quiz.slug}`.toLowerCase().includes(needle));
    }

    const categoryIds = [...new Set(quizzes.map((quiz) => quiz.categoryId).filter(Boolean))];
    const courseIds = [...new Set(quizzes.map((quiz) => quiz.courseId).filter(Boolean))];
    const quizIds = quizzes.map((quiz) => quiz.id);

    const [categoryRows, courseRows, questionRows] = await Promise.all([
      categoryIds.length ? db.from('quiz_categories').select('*').in('id', categoryIds) : { data: [] },
      courseIds.length ? db.from('courses').select('*').in('id', courseIds) : { data: [] },
      quizIds.length ? db.from('questions').select('quiz_id, points').in('quiz_id', quizIds) : { data: [] }
    ]);
    for (const r of [categoryRows, courseRows, questionRows]) if (r.error) throw r.error;

    const catMap = new Map((categoryRows.data || []).map((row) => [row.id, toCategory(row)]));
    const courseMap = new Map((courseRows.data || []).map((row) => [row.id, toCourse(row)]));
    const countMap = new Map();
    for (const question of questionRows.data || []) {
      const entry = countMap.get(question.quiz_id) || { count: 0, points: 0 };
      entry.count += 1;
      entry.points += Number(question.points) || 1;
      countMap.set(question.quiz_id, entry);
    }

    const total = search ? quizzes.length : (count || 0);
    res.json({
      ok: true,
      quizzes: quizzes.map((quiz) => ({
        ...quiz,
        course: quiz.courseId ? courseMap.get(quiz.courseId) || null : null,
        category: quiz.categoryId ? catMap.get(quiz.categoryId) || null : null,
        questionCount: countMap.get(quiz.id)?.count || 0,
        totalPoints: countMap.get(quiz.id)?.points || 0
      })),
      total,
      page: pageNum,
      pages: Math.max(1, Math.ceil(total / limitNum))
    });
  } catch (error) {
    next(error);
  }
});

router.post('/quizzes', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { categoryId, courseId, slug, title, description, difficulty, timeLimit, timeLimitMinutes, passingScore, order, isActive, status, totalPoints } = req.body || {};
    if (!slug || !title?.fr) return errorJson(res, 400, 'VALIDATION_ERROR', 'Le slug et le titre (fr) sont requis.');
    if (categoryId && !isUuid(categoryId)) return errorJson(res, 400, 'VALIDATION_ERROR', 'categoryId invalide.');
    if (courseId && !isUuid(courseId)) return errorJson(res, 400, 'VALIDATION_ERROR', 'courseId invalide.');
    const { data: existing } = await db.from('quizzes').select('id').eq('slug', slug).maybeSingle();
    if (existing) return errorJson(res, 409, 'DUPLICATE', 'Ce slug existe déjà.');

    const published = isActive !== false && status !== 'draft';
    const { data, error } = await db
      .from('quizzes')
      .insert({
        category_id: isUuid(categoryId) ? categoryId : null,
        course_id: isUuid(courseId) ? courseId : null,
        slug,
        title: { fr: title.fr, ar: title.ar || '' },
        description: { fr: description?.fr || '', ar: description?.ar || '' },
        difficulty: difficulty || 'beginner',
        time_limit: Number(timeLimit ?? timeLimitMinutes) || 0,
        passing_score: Number.isFinite(Number(passingScore)) ? Number(passingScore) : 50,
        total_points: Number(totalPoints) || 0,
        order_num: Number(order) || 0,
        is_active: published,
        status: published ? 'published' : 'draft'
      })
      .select('*')
      .single();
    if (error) throw error;
    res.status(201).json({ ok: true, quiz: toQuiz(data) });
  } catch (error) {
    if (error && error.code === '23505') return errorJson(res, 409, 'DUPLICATE', 'Ce slug existe déjà.');
    next(error);
  }
});

router.put('/quizzes/:id', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const id = req.params.id;
    if (!isUuid(id)) return errorJson(res, 400, 'VALIDATION_ERROR', 'Quiz invalide.');
    const { data: current, error } = await db.from('quizzes').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    if (!current) return errorJson(res, 404, 'NOT_FOUND', 'Quiz non trouvé.');

    const { categoryId, courseId, slug, title, description, difficulty, timeLimit, timeLimitMinutes, passingScore, order, isActive, status } = req.body || {};
    const updates = {};
    if (categoryId !== undefined) {
      if (categoryId && !isUuid(categoryId)) return errorJson(res, 400, 'VALIDATION_ERROR', 'categoryId invalide.');
      updates.category_id = isUuid(categoryId) ? categoryId : null;
    }
    if (courseId !== undefined) {
      if (courseId && !isUuid(courseId)) return errorJson(res, 400, 'VALIDATION_ERROR', 'courseId invalide.');
      updates.course_id = isUuid(courseId) ? courseId : null;
    }
    if (slug && slug !== current.slug) {
      const { data: conflict } = await db.from('quizzes').select('id').eq('slug', slug).neq('id', id).maybeSingle();
      if (conflict) return errorJson(res, 409, 'DUPLICATE', 'Ce slug existe déjà.');
      updates.slug = slug;
    }
    if (title) updates.title = mergeLocale(current.title, title);
    if (description) updates.description = mergeLocale(current.description, description);
    if (difficulty) updates.difficulty = difficulty;
    if (timeLimit !== undefined || timeLimitMinutes !== undefined) {
      updates.time_limit = Number(timeLimit ?? timeLimitMinutes) || 0;
    }
    if (passingScore !== undefined) updates.passing_score = Number(passingScore) || 0;
    if (order !== undefined) updates.order_num = Number(order) || 0;
    if (isActive !== undefined) {
      updates.is_active = Boolean(isActive);
      updates.status = isActive ? 'published' : 'draft';
    } else if (status !== undefined) {
      updates.status = status === 'draft' ? 'draft' : 'published';
      updates.is_active = updates.status === 'published';
    }

    const { data: questions } = await db.from('questions').select('points').eq('quiz_id', id);
    updates.total_points = (questions || []).reduce((sum, question) => sum + (Number(question.points) || 1), 0);
    if (!Object.keys(updates).length) return errorJson(res, 400, 'VALIDATION_ERROR', 'Aucun champ valide à mettre à jour.');

    const { data, error: updateError } = await db.from('quizzes').update(updates).eq('id', id).select('*').single();
    if (updateError) throw updateError;
    res.json({ ok: true, quiz: toQuiz(data) });
  } catch (error) {
    next(error);
  }
});

router.delete('/quizzes/:id', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const id = req.params.id;
    if (!isUuid(id)) return errorJson(res, 400, 'VALIDATION_ERROR', 'Quiz invalide.');
    const { data: quiz, error } = await db.from('quizzes').select('id').eq('id', id).maybeSingle();
    if (error) throw error;
    if (!quiz) return errorJson(res, 404, 'NOT_FOUND', 'Quiz non trouvé.');

    await db.from('quiz_results').delete().eq('quiz_id', id);
    const { error: deleteError } = await db.from('quizzes').delete().eq('id', id);
    if (deleteError) throw deleteError;
    res.json({ ok: true, message: 'Quiz et ses questions supprimés.' });
  } catch (error) {
    next(error);
  }
});

router.get('/quizzes/:quizId/questions', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    if (!isUuid(req.params.quizId)) return errorJson(res, 400, 'VALIDATION_ERROR', 'Quiz invalide.');
    const { data, error } = await db
      .from('questions')
      .select('*')
      .eq('quiz_id', req.params.quizId)
      .order('order_num', { ascending: true });
    if (error) throw error;
    res.json({ ok: true, questions: (data || []).map(toQuestion) });
  } catch (error) {
    next(error);
  }
});

router.post('/quizzes/:quizId/questions', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const quizId = req.params.quizId;
    if (!isUuid(quizId)) return errorJson(res, 400, 'VALIDATION_ERROR', 'Quiz invalide.');
    const { text, type, options, correctAnswer, explanation, order, imageUrl, points } = req.body || {};
    if (!text?.fr || !type || !Array.isArray(options)) return errorJson(res, 400, 'VALIDATION_ERROR', 'text (fr), type, options (array) sont requis.');

    const { data: quiz } = await db.from('quizzes').select('id').eq('id', quizId).maybeSingle();
    if (!quiz) return errorJson(res, 404, 'NOT_FOUND', 'Quiz non trouvé.');

    const { data, error } = await db
      .from('questions')
      .insert({
        quiz_id: quizId,
        text: { fr: text.fr, ar: text.ar || '' },
        type,
        options: normalizeOptions(options, correctAnswer),
        explanation: { fr: explanation?.fr || '', ar: explanation?.ar || '' },
        order_num: Number(order) || 0,
        image_url: imageUrl || '',
        points: Number(points) || 1
      })
      .select('*')
      .single();
    if (error) throw error;
    await recalculateQuizTotals(db, quizId);
    res.status(201).json({ ok: true, question: toQuestion(data) });
  } catch (error) {
    next(error);
  }
});

router.put('/questions/:id', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const id = req.params.id;
    if (!isUuid(id)) return errorJson(res, 400, 'VALIDATION_ERROR', 'Question invalide.');
    const { data: current, error } = await db.from('questions').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    if (!current) return errorJson(res, 404, 'NOT_FOUND', 'Question non trouvée.');

    const { text, type, options, explanation, order, imageUrl, points } = req.body || {};
    const updates = {};
    if (text) updates.text = mergeLocale(current.text, text);
    if (type) updates.type = type;
    if (options && Array.isArray(options)) {
      updates.options = options.map((option) => ({
        text: {
          fr: option?.text?.fr ?? (typeof option?.text === 'string' ? option.text : '') ?? '',
          ar: option?.text?.ar ?? ''
        },
        isCorrect: option?.isCorrect === true
      }));
    }
    if (explanation) updates.explanation = mergeLocale(current.explanation, explanation);
    if (order !== undefined) updates.order_num = Number(order) || 0;
    if (imageUrl !== undefined) updates.image_url = imageUrl;
    if (points !== undefined) updates.points = Number(points) || 1;
    if (!Object.keys(updates).length) return errorJson(res, 400, 'VALIDATION_ERROR', 'Aucun champ valide à mettre à jour.');

    const { data, error: updateError } = await db.from('questions').update(updates).eq('id', id).select('*').single();
    if (updateError) throw updateError;
    await recalculateQuizTotals(db, current.quiz_id);
    res.json({ ok: true, question: toQuestion(data) });
  } catch (error) {
    next(error);
  }
});

router.delete('/questions/:id', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const id = req.params.id;
    if (!isUuid(id)) return errorJson(res, 400, 'VALIDATION_ERROR', 'Question invalide.');
    const { data: question, error } = await db.from('questions').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    if (!question) return errorJson(res, 404, 'NOT_FOUND', 'Question non trouvée.');
    const { error: deleteError } = await db.from('questions').delete().eq('id', id);
    if (deleteError) throw deleteError;
    await recalculateQuizTotals(db, question.quiz_id);
    res.json({ ok: true, message: 'Question supprimée.' });
  } catch (error) {
    next(error);
  }
});





router.get('/courses', adminAuth, async (_req, res, next) => {
  try {
    const db = getDatabase();
    const { data, error } = await db.from('courses').select('*').order('order_num', { ascending: true });
    if (error) throw error;
    res.json({ ok: true, courses: (data || []).map(toCourse) });
  } catch (error) {
    next(error);
  }
});

router.post('/courses', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const {
      slug, title, description, thumbnail, imageUrl, order, isPublished, status,
      category, difficulty, level, estimatedHours, tags, language
    } = req.body || {};
    if (!slug || !title?.fr) return errorJson(res, 400, 'VALIDATION_ERROR', 'Slug et titre (fr) sont requis.');
    const { data: existing } = await db.from('courses').select('id').eq('slug', slug).maybeSingle();
    if (existing) return errorJson(res, 409, 'DUPLICATE', 'Ce slug existe déjà.');

    const published = isPublished !== false && status !== 'draft';
    const difficultyValue = difficulty || level || 'beginner';
    const { data, error } = await db
      .from('courses')
      .insert({
        slug,
        title: { fr: title.fr, ar: title.ar || '' },
        description: { fr: description?.fr || '', ar: description?.ar || '' },
        thumbnail: thumbnail || imageUrl || '',
        image_url: imageUrl || thumbnail || '',
        category: category || 'informatique',
        difficulty: difficultyValue,
        level: level || difficultyValue,
        estimated_hours: Number(estimatedHours) || 0,
        tags: Array.isArray(tags) ? tags : String(tags || '').split(',').map((tag) => tag.trim()).filter(Boolean),
        language: language === 'ar' ? 'ar' : 'fr',
        order_num: Number(order) || 0,
        is_published: published,
        status: published ? 'published' : 'draft'
      })
      .select('*')
      .single();
    if (error) throw error;
    res.status(201).json({ ok: true, course: toCourse(data) });
  } catch (error) {
    if (error && error.code === '23505') return errorJson(res, 409, 'DUPLICATE', 'Ce slug existe déjà.');
    next(error);
  }
});

router.put('/courses/:id', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const id = req.params.id;
    if (!isUuid(id)) return errorJson(res, 400, 'VALIDATION_ERROR', 'Cours invalide.');
    const { data: current, error } = await db.from('courses').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    if (!current) return errorJson(res, 404, 'NOT_FOUND', 'Cours non trouvé.');

    const {
      slug, title, description, thumbnail, imageUrl, order, isPublished, status,
      category, difficulty, level, estimatedHours, tags, language
    } = req.body || {};
    const updates = {};
    if (slug && slug !== current.slug) {
      const { data: conflict } = await db.from('courses').select('id').eq('slug', slug).neq('id', id).maybeSingle();
      if (conflict) return errorJson(res, 409, 'DUPLICATE', 'Ce slug existe déjà.');
      updates.slug = slug;
    }
    if (title) updates.title = mergeLocale(current.title, title);
    if (description) updates.description = mergeLocale(current.description, description);
    if (thumbnail !== undefined) updates.thumbnail = thumbnail;
    if (imageUrl !== undefined) updates.image_url = imageUrl;
    if (category !== undefined) updates.category = category;
    if (difficulty !== undefined) { updates.difficulty = difficulty; updates.level = difficulty; }
    else if (level !== undefined) { updates.level = level; updates.difficulty = level; }
    if (estimatedHours !== undefined) updates.estimated_hours = Number(estimatedHours) || 0;
    if (tags !== undefined) {
      updates.tags = Array.isArray(tags) ? tags : String(tags || '').split(',').map((tag) => tag.trim()).filter(Boolean);
    }
    if (language !== undefined) updates.language = language === 'ar' ? 'ar' : 'fr';
    if (order !== undefined) updates.order_num = Number(order) || 0;
    if (isPublished !== undefined) {
      updates.is_published = isPublished === true;
      updates.status = isPublished ? 'published' : 'draft';
    } else if (status !== undefined) {
      updates.status = status === 'draft' ? 'draft' : 'published';
      updates.is_published = updates.status === 'published';
    }
    if (!Object.keys(updates).length) return errorJson(res, 400, 'VALIDATION_ERROR', 'Aucun champ valide à mettre à jour.');

    const { data, error: updateError } = await db.from('courses').update(updates).eq('id', id).select('*').single();
    if (updateError) throw updateError;
    res.json({ ok: true, course: toCourse(data) });
  } catch (error) {
    next(error);
  }
});

router.delete('/courses/:id', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const id = req.params.id;
    if (!isUuid(id)) return errorJson(res, 400, 'VALIDATION_ERROR', 'Cours invalide.');
    const { data: course, error } = await db.from('courses').select('id').eq('id', id).maybeSingle();
    if (error) throw error;
    if (!course) return errorJson(res, 404, 'NOT_FOUND', 'Cours non trouvé.');

    
    const { error: deleteError } = await db.from('courses').delete().eq('id', id);
    if (deleteError) throw deleteError;
    invalidateCache();
    res.json({ ok: true, message: 'Cours et ses sections supprimés.' });
  } catch (error) {
    next(error);
  }
});





router.get('/sections', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    let query = db.from('sections').select('*');
    if (isUuid(req.query.courseId)) query = query.eq('course_id', req.query.courseId);
    const { data, error } = await query.order('order_num', { ascending: true });
    if (error) throw error;
    res.json({ ok: true, sections: (data || []).map(toSection) });
  } catch (error) {
    next(error);
  }
});

router.post('/sections', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { courseId, slug, title, description, durationMinutes, order, isPublished, quizIds } = req.body || {};
    if (!isUuid(courseId) || !slug || !title?.fr) return errorJson(res, 400, 'VALIDATION_ERROR', 'courseId, slug et titre (fr) sont requis.');
    const { data: existing } = await db.from('sections').select('id').eq('slug', slug).maybeSingle();
    if (existing) return errorJson(res, 409, 'DUPLICATE', 'Ce slug existe déjà.');

    const { data, error } = await db
      .from('sections')
      .insert({
        course_id: courseId,
        slug,
        title: { fr: title.fr, ar: title.ar || '' },
        description: { fr: description?.fr || '', ar: description?.ar || '' },
        duration_minutes: Number(durationMinutes) || 0,
        order_num: Number(order) || 0,
        is_published: isPublished !== false,
        quiz_ids: (quizIds || []).filter(isUuid)
      })
      .select('*')
      .single();
    if (error) throw error;
    res.status(201).json({ ok: true, section: toSection(data) });
  } catch (error) {
    if (error && error.code === '23505') return errorJson(res, 409, 'DUPLICATE', 'Ce slug existe déjà.');
    next(error);
  }
});

router.put('/sections/:id', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const id = req.params.id;
    if (!isUuid(id)) return errorJson(res, 400, 'VALIDATION_ERROR', 'Section invalide.');
    const { data: current, error } = await db.from('sections').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    if (!current) return errorJson(res, 404, 'NOT_FOUND', 'Section non trouvée.');

    const { courseId, slug, title, description, durationMinutes, order, isPublished, quizIds } = req.body || {};
    const updates = {};
    if (courseId !== undefined) {
      if (!isUuid(courseId)) return errorJson(res, 400, 'VALIDATION_ERROR', 'courseId invalide.');
      updates.course_id = courseId;
    }
    if (slug && slug !== current.slug) {
      const { data: conflict } = await db.from('sections').select('id').eq('slug', slug).neq('id', id).maybeSingle();
      if (conflict) return errorJson(res, 409, 'DUPLICATE', 'Ce slug existe déjà.');
      updates.slug = slug;
    }
    if (title) updates.title = mergeLocale(current.title, title);
    if (description) updates.description = mergeLocale(current.description, description);
    if (durationMinutes !== undefined) updates.duration_minutes = Number(durationMinutes) || 0;
    if (order !== undefined) updates.order_num = Number(order) || 0;
    if (isPublished !== undefined) updates.is_published = Boolean(isPublished);
    if (quizIds !== undefined) updates.quiz_ids = (quizIds || []).filter(isUuid);
    if (!Object.keys(updates).length) return errorJson(res, 400, 'VALIDATION_ERROR', 'Aucun champ valide à mettre à jour.');

    const { data, error: updateError } = await db.from('sections').update(updates).eq('id', id).select('*').single();
    if (updateError) throw updateError;
    res.json({ ok: true, section: toSection(data) });
  } catch (error) {
    next(error);
  }
});

router.delete('/sections/:id', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const id = req.params.id;
    if (!isUuid(id)) return errorJson(res, 400, 'VALIDATION_ERROR', 'Section invalide.');
    const { data: section, error } = await db.from('sections').select('id').eq('id', id).maybeSingle();
    if (error) throw error;
    if (!section) return errorJson(res, 404, 'NOT_FOUND', 'Section non trouvée.');
    const { error: deleteError } = await db.from('sections').delete().eq('id', id);
    if (deleteError) throw deleteError;
    res.json({ ok: true, message: 'Section et ses ressources supprimées.' });
  } catch (error) {
    next(error);
  }
});





const RESOURCE_TYPES = ['lesson', 'diagram', 'simulation', 'tool', 'calculator', 'reference'];

router.get('/resources', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { sectionId, type, page = 1, limit = 50, search } = req.query;
    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 50));
    const from = (pageNum - 1) * limitNum;

    let query = db.from('resources').select('*', { count: 'exact' });
    if (isUuid(sectionId)) query = query.eq('section_id', sectionId);
    if (type) query = query.eq('type', type);
    const { data, count, error } = await query
      .order('order_num', { ascending: true })
      .range(from, from + limitNum - 1);
    if (error) throw error;

    let resources = (data || []).map(toResource);
    if (search) {
      const needle = String(search).toLowerCase();
      resources = resources.filter((resource) => `${textOf(resource.title)} ${resource.slug}`.toLowerCase().includes(needle));
    }
    const total = search ? resources.length : (count || 0);

    res.json({
      ok: true,
      resources,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum)
    });
  } catch (error) {
    next(error);
  }
});

router.post('/resources', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { sectionId, slug, title, description, type, content, order, isPublished, imageUrl, tags } = req.body || {};
    if (!isUuid(sectionId) || !slug || !title?.fr || !type) return errorJson(res, 400, 'VALIDATION_ERROR', 'sectionId, slug, titre (fr) et type sont requis.');
    if (!RESOURCE_TYPES.includes(type)) return errorJson(res, 400, 'VALIDATION_ERROR', 'Type invalide.');
    const { data: existing } = await db.from('resources').select('id').eq('slug', slug).maybeSingle();
    if (existing) return errorJson(res, 409, 'DUPLICATE', 'Ce slug existe déjà.');

    const { data, error } = await db
      .from('resources')
      .insert({
        section_id: sectionId,
        slug,
        title: { fr: title.fr, ar: title.ar || '' },
        description: { fr: description?.fr || '', ar: description?.ar || '' },
        type,
        content: content || {},
        order_num: Number(order) || 0,
        is_published: isPublished !== false,
        image_url: imageUrl || '',
        tags: Array.isArray(tags) ? tags : String(tags || '').split(',').map((tag) => tag.trim()).filter(Boolean)
      })
      .select('*')
      .single();
    if (error) throw error;

    
    let resource = data;
    if (content && content.url) {
      try {
        resource = await indexResource(db, data);
      } catch (indexError) {
        console.error('[admin] resource indexing:', indexError.message);
      }
    }
    invalidateCache();

    res.status(201).json({ ok: true, resource: toResource(resource) });
  } catch (error) {
    if (error && error.code === '23505') return errorJson(res, 409, 'DUPLICATE', 'Ce slug existe déjà.');
    next(error);
  }
});

router.put('/resources/:id', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const id = req.params.id;
    if (!isUuid(id)) return errorJson(res, 400, 'VALIDATION_ERROR', 'Ressource invalide.');
    const { data: current, error } = await db.from('resources').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    if (!current) return errorJson(res, 404, 'NOT_FOUND', 'Ressource non trouvée.');

    const { sectionId, slug, title, description, type, content, order, isPublished, imageUrl, tags } = req.body || {};
    const updates = {};
    if (sectionId !== undefined) {
      if (!isUuid(sectionId)) return errorJson(res, 400, 'VALIDATION_ERROR', 'sectionId invalide.');
      updates.section_id = sectionId;
    }
    if (slug && slug !== current.slug) {
      const { data: conflict } = await db.from('resources').select('id').eq('slug', slug).neq('id', id).maybeSingle();
      if (conflict) return errorJson(res, 409, 'DUPLICATE', 'Ce slug existe déjà.');
      updates.slug = slug;
    }
    if (title) updates.title = mergeLocale(current.title, title);
    if (description) updates.description = mergeLocale(current.description, description);
    if (type) {
      if (!RESOURCE_TYPES.includes(type)) return errorJson(res, 400, 'VALIDATION_ERROR', 'Type invalide.');
      updates.type = type;
    }
    if (content !== undefined) updates.content = content || {};
    if (order !== undefined) updates.order_num = Number(order) || 0;
    if (isPublished !== undefined) updates.is_published = Boolean(isPublished);
    if (imageUrl !== undefined) updates.image_url = imageUrl;
    if (tags !== undefined) {
      updates.tags = Array.isArray(tags) ? tags : String(tags || '').split(',').map((tag) => tag.trim()).filter(Boolean);
    }
    if (!Object.keys(updates).length) return errorJson(res, 400, 'VALIDATION_ERROR', 'Aucun champ valide à mettre à jour.');

    const { data, error: updateError } = await db.from('resources').update(updates).eq('id', id).select('*').single();
    if (updateError) throw updateError;

    let resource = data;
    if (updates.content && updates.content.url) {
      try {
        resource = await indexResource(db, data);
      } catch (indexError) {
        console.error('[admin] resource indexing:', indexError.message);
      }
    }
    invalidateCache();

    res.json({ ok: true, resource: toResource(resource) });
  } catch (error) {
    next(error);
  }
});

const UNSUPPORTED_DOCUMENT_EXTENSION = /\.(docx?|pptx?|xlsx?|zip)$/i;

function aiDocumentStatus(row) {
  const content = (row && row.content && typeof row.content === 'object') ? row.content : {};
  if (!content.url && !content.text) return 'no_file';
  const chars = typeof content.text === 'string' ? content.text.trim().length : 0;
  if (chars >= 40) return 'indexed';
  const name = String(content.fileName || content.url || '');
  if (UNSUPPORTED_DOCUMENT_EXTENSION.test(name)) return 'unsupported';
  return 'pending';
}

router.get('/ai/documents', adminAuth, async (_req, res, next) => {
  try {
    const db = getDatabase();
    const { data: rows, error } = await db
      .from('resources')
      .select('id,slug,title,content,is_published,section_id,updated_at')
      .order('updated_at', { ascending: false });
    if (error) throw error;

    const resources = rows || [];
    const sectionIds = [...new Set(resources.map((row) => row.section_id).filter(Boolean))];
    const { data: sections } = sectionIds.length
      ? await db.from('sections').select('id,title,course_id').in('id', sectionIds)
      : { data: [] };

    const courseIds = [...new Set((sections || []).map((section) => section.course_id).filter(Boolean))];
    const { data: courses } = courseIds.length
      ? await db.from('courses').select('id,title,slug').in('id', courseIds)
      : { data: [] };

    const sectionMap = new Map((sections || []).map((section) => [section.id, section]));
    const courseMap = new Map((courses || []).map((course) => [course.id, course]));

    const documents = resources.map((row) => {
      const content = (row.content && typeof row.content === 'object') ? row.content : {};
      const section = sectionMap.get(row.section_id) || null;
      const course = section ? courseMap.get(section.course_id) || null : null;
      const chars = typeof content.text === 'string' ? content.text.trim().length : 0;
      const title = row.title?.fr || row.title?.ar || row.slug;
      return {
        id: row.id,
        slug: row.slug,
        title,
        courseTitle: course?.title?.fr || course?.title?.ar || course?.slug || '',
        courseId: course?.id || null,
        sectionId: row.section_id || null,
        fileName: content.fileName || '',
        url: content.url || '',
        textKind: content.textKind || '',
        chars,
        chunks: chars ? Math.ceil(chars / 1100) : 0,
        indexedAt: content.indexedAt || null,
        isPublished: Boolean(row.is_published),
        status: aiDocumentStatus(row)
      };
    });

    const summary = {
      total: documents.length,
      indexed: documents.filter((doc) => doc.status === 'indexed').length,
      pending: documents.filter((doc) => doc.status === 'pending' || doc.status === 'no_file').length,
      unsupported: documents.filter((doc) => doc.status === 'unsupported').length
    };

    res.json({ ok: true, documents, summary });
  } catch (error) {
    next(error);
  }
});

router.post('/ai/reindex', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const resourceId = typeof req.body?.resourceId === 'string' ? req.body.resourceId : '';

    if (resourceId && !isUuid(resourceId)) {
      return errorJson(res, 400, 'VALIDATION_ERROR', 'Ressource invalide.');
    }

    let query = db.from('resources').select('*');
    if (resourceId) query = query.eq('id', resourceId);
    const { data, error } = await query;
    if (error) throw error;

    let indexed = 0;
    let skipped = 0;
    const failures = [];

    for (const row of data || []) {
      const content = row.content || {};
      if (!content.url) {
        skipped += 1;
        continue;
      }
      try {
        const updated = await indexResource(db, row);
        if ((updated.content && updated.content.text || '').length > 40) indexed += 1;
        else skipped += 1;
      } catch (indexError) {
        failures.push({ id: row.id, message: indexError.message });
      }
    }

    invalidateCache();
    res.json({ ok: true, total: (data || []).length, indexed, skipped, failures });
  } catch (error) {
    next(error);
  }
});

router.delete('/resources/:id', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const id = req.params.id;
    if (!isUuid(id)) return errorJson(res, 400, 'VALIDATION_ERROR', 'Ressource invalide.');
    const { data: resource, error } = await db.from('resources').select('id').eq('id', id).maybeSingle();
    if (error) throw error;
    if (!resource) return errorJson(res, 404, 'NOT_FOUND', 'Ressource non trouvée.');
    const { error: deleteError } = await db.from('resources').delete().eq('id', id);
    if (deleteError) throw deleteError;
    invalidateCache();
    res.json({ ok: true, message: 'Ressource et ses références supprimées.' });
  } catch (error) {
    next(error);
  }
});





router.get('/references', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { resourceId, page = 1, limit = 50 } = req.query;
    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 50));
    const from = (pageNum - 1) * limitNum;

    let query = db.from('course_references').select('*', { count: 'exact' });
    if (isUuid(resourceId)) query = query.eq('resource_id', resourceId);
    const { data, count, error } = await query
      .order('order_num', { ascending: true })
      .range(from, from + limitNum - 1);
    if (error) throw error;

    const total = count || 0;
    res.json({
      ok: true,
      references: (data || []).map(toReference),
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum)
    });
  } catch (error) {
    next(error);
  }
});

router.post('/references', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { resourceId, slug, title, type, url, description, order, isActive } = req.body || {};
    if (!isUuid(resourceId) || !slug || !title?.fr || !type) return errorJson(res, 400, 'VALIDATION_ERROR', 'resourceId, slug, titre (fr) et type sont requis.');
    if (!['internal', 'external'].includes(type)) return errorJson(res, 400, 'VALIDATION_ERROR', 'Type doit être "internal" ou "external".');
    if (type === 'external' && !url) return errorJson(res, 400, 'VALIDATION_ERROR', 'URL requise pour les références externes.');

    const { data: existing } = await db
      .from('course_references')
      .select('id')
      .eq('resource_id', resourceId)
      .eq('slug', slug)
      .maybeSingle();
    if (existing) return errorJson(res, 409, 'DUPLICATE', 'Ce slug existe déjà pour cette ressource.');

    const { data, error } = await db
      .from('course_references')
      .insert({
        resource_id: resourceId,
        slug,
        title: { fr: title.fr, ar: title.ar || '' },
        type,
        url: type === 'external' ? url : null,
        description: { fr: description?.fr || '', ar: description?.ar || '' },
        order_num: Number(order) || 0,
        is_active: isActive !== false
      })
      .select('*')
      .single();
    if (error) throw error;
    res.status(201).json({ ok: true, reference: toReference(data) });
  } catch (error) {
    if (error && error.code === '23505') return errorJson(res, 409, 'DUPLICATE', 'Ce slug existe déjà pour cette ressource.');
    next(error);
  }
});

router.put('/references/:id', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const id = req.params.id;
    if (!isUuid(id)) return errorJson(res, 400, 'VALIDATION_ERROR', 'Référence invalide.');
    const { data: current, error } = await db.from('course_references').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    if (!current) return errorJson(res, 404, 'NOT_FOUND', 'Référence non trouvée.');

    const { resourceId, slug, title, type, url, description, order, isActive } = req.body || {};
    const updates = {};
    if (resourceId !== undefined) {
      if (!isUuid(resourceId)) return errorJson(res, 400, 'VALIDATION_ERROR', 'resourceId invalide.');
      updates.resource_id = resourceId;
    }
    if (slug) updates.slug = slug;
    if (title) updates.title = mergeLocale(current.title, title);
    if (type) {
      if (!['internal', 'external'].includes(type)) return errorJson(res, 400, 'VALIDATION_ERROR', 'Type invalide.');
      updates.type = type;
    }
    if (url !== undefined) updates.url = url;
    if (description) updates.description = mergeLocale(current.description, description);
    if (order !== undefined) updates.order_num = Number(order) || 0;
    if (isActive !== undefined) updates.is_active = Boolean(isActive);
    if (!Object.keys(updates).length) return errorJson(res, 400, 'VALIDATION_ERROR', 'Aucun champ valide à mettre à jour.');

    const { data, error: updateError } = await db.from('course_references').update(updates).eq('id', id).select('*').single();
    if (updateError) throw updateError;
    res.json({ ok: true, reference: toReference(data) });
  } catch (error) {
    next(error);
  }
});

router.delete('/references/:id', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    if (!isUuid(req.params.id)) return errorJson(res, 400, 'VALIDATION_ERROR', 'Référence invalide.');
    const { error } = await db.from('course_references').delete().eq('id', req.params.id);
    if (error) throw error;
    res.json({ ok: true, message: 'Référence supprimée.' });
  } catch (error) {
    next(error);
  }
});





router.get('/stats/quiz', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { quizId, days = 30 } = req.query;
    const since = new Date(Date.now() - Number(days) * 24 * 60 * 60 * 1000).toISOString();

    let query = db.from('quiz_results').select('*').gte('created_at', since);
    if (isUuid(quizId)) query = query.eq('quiz_id', quizId);
    const { data, error } = await query;
    if (error) throw error;

    const results = data || [];
    const totalAttempts = results.length;
    const uniqueUsers = new Set(results.map((row) => row.user_id).filter(Boolean)).size;
    const avgScore = totalAttempts ? Math.round(results.reduce((sum, row) => sum + (Number(row.percentage) || 0), 0) / totalAttempts) : 0;
    const passRate = totalAttempts ? Math.round((results.filter((row) => row.passed).length / totalAttempts) * 100) : 0;

    const groups = new Map();
    for (const row of results) {
      if (!row.quiz_id) continue;
      const entry = groups.get(row.quiz_id) || { count: 0, sum: 0, passed: 0 };
      entry.count += 1;
      entry.sum += Number(row.percentage) || 0;
      if (row.passed) entry.passed += 1;
      groups.set(row.quiz_id, entry);
    }

    const quizIds = [...groups.keys()];
    const quizMap = new Map();
    if (quizIds.length) {
      const { data: quizzes } = await db.from('quizzes').select('id, slug, title').in('id', quizIds);
      for (const quiz of quizzes || []) quizMap.set(quiz.id, quiz);
    }

    const byQuiz = [...groups.entries()].map(([id, entry]) => {
      const quiz = quizMap.get(id);
      return {
        _id: id,
        quizSlug: quiz?.slug || '',
        quizTitle: textOf(quiz?.title) || '',
        count: entry.count,
        avgScore: Math.round((entry.sum / entry.count) * 10) / 10,
        passRate: Math.round((entry.passed / entry.count) * 1000) / 10
      };
    });

    res.json({ ok: true, stats: { totalAttempts, uniqueUsers, avgScore, passRate, byQuiz } });
  } catch (error) {
    next(error);
  }
});

router.get('/stats/users', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { days = 30 } = req.query;
    const since = new Date(Date.now() - Number(days) * 24 * 60 * 60 * 1000).toISOString();

    const [totalUsersRes, activeUsersRes, newUsersRes, resultsRes] = await Promise.all([
      db.from('users').select('id', { count: 'exact', head: true }),
      db.from('users').select('id', { count: 'exact', head: true }).gte('last_active', since),
      db.from('users').select('id', { count: 'exact', head: true }).gte('created_at', since),
      db.from('quiz_results').select('user_id, percentage').gte('created_at', since).not('user_id', 'is', null)
    ]);
    for (const r of [totalUsersRes, activeUsersRes, newUsersRes, resultsRes]) if (r.error) throw r.error;

    const groups = new Map();
    for (const row of resultsRes.data || []) {
      const entry = groups.get(row.user_id) || { attempts: 0, sum: 0, best: 0 };
      entry.attempts += 1;
      entry.sum += Number(row.percentage) || 0;
      entry.best = Math.max(entry.best, Number(row.percentage) || 0);
      groups.set(row.user_id, entry);
    }

    const topIds = [...groups.entries()].sort((a, b) => b[1].attempts - a[1].attempts).slice(0, 10).map(([id]) => id);
    const userMap = new Map();
    if (topIds.length) {
      const { data: users } = await db.from('users').select('id, name, email').in('id', topIds);
      for (const user of users || []) userMap.set(user.id, user);
    }

    const topUsers = topIds.map((id) => {
      const entry = groups.get(id);
      const user = userMap.get(id);
      return {
        name: user?.name || 'Utilisateur supprimé',
        email: user?.email || '',
        attempts: entry.attempts,
        avgScore: Math.round((entry.sum / entry.attempts) * 10) / 10,
        bestScore: entry.best
      };
    });

    res.json({
      ok: true,
      stats: {
        totalUsers: totalUsersRes.count || 0,
        activeUsers: activeUsersRes.count || 0,
        newUsers: newUsersRes.count || 0,
        topUsers
      }
    });
  } catch (error) {
    next(error);
  }
});

router.get('/dashboard', adminAuth, async (_req, res, next) => {
  try {
    const db = getDatabase();
    const [coursesRes, quizzesRes, pagesRes, usersRes, recentCoursesRes, recentEventsRes] = await Promise.all([
      db.from('courses').select('id', { count: 'exact', head: true }),
      db.from('quizzes').select('id', { count: 'exact', head: true }),
      db.from('pages').select('id', { count: 'exact', head: true }),
      db.from('users').select('id', { count: 'exact', head: true }),
      db.from('courses').select('*').order('created_at', { ascending: false }).limit(5),
      db.from('learning_events').select('*').order('created_at', { ascending: false }).limit(10)
    ]);
    for (const r of [coursesRes, quizzesRes, pagesRes, usersRes, recentCoursesRes, recentEventsRes]) if (r.error) throw r.error;

    res.json({
      ok: true,
      stats: {
        totalCourses: coursesRes.count || 0,
        totalQuizzes: quizzesRes.count || 0,
        totalPages: pagesRes.count || 0,
        totalUsers: usersRes.count || 0
      },
      recentCourses: (recentCoursesRes.data || []).map(toCourse),
      recentActivities: (recentEventsRes.data || []).map((row) => ({
        id: row.id,
        sessionId: row.session_id,
        eventType: row.event_type,
        section: row.section,
        createdAt: row.created_at
      }))
    });
  } catch (error) {
    next(error);
  }
});

function parsePagination(query, defaultLimit = 20, maxLimit = 100) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, Number.parseInt(query.limit, 10) || defaultLimit));
  return { page, limit, from: (page - 1) * limit, to: page * limit - 1 };
}

router.get('/overview', adminAuth, async (_req, res, next) => {
  try {
    const db = getDatabase();
    const since7 = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const since30 = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

    const [
      usersRes, adminsRes, suspendedRes, newUsers7Res, activeUsers7Res,
      coursesRes, publishedCoursesRes, quizzesRes, publishedQuizzesRes,
      questionsRes, resultsRes, attempts30Res, passed30Res, averageRes,
      recentResultsRes, topLearnersRes, recentUsersRes, recentCoursesRes, activityRes
    ] = await Promise.all([
      db.from('users').select('id', { count: 'exact', head: true }),
      db.from('users').select('id', { count: 'exact', head: true }).eq('role', 'admin'),
      db.from('users').select('id', { count: 'exact', head: true }).eq('suspended', true),
      db.from('users').select('id', { count: 'exact', head: true }).gte('created_at', since7),
      db.from('users').select('id', { count: 'exact', head: true }).gte('last_active', since7),
      db.from('courses').select('id', { count: 'exact', head: true }),
      db.from('courses').select('id', { count: 'exact', head: true }).eq('status', 'published'),
      db.from('quizzes').select('id', { count: 'exact', head: true }),
      db.from('quizzes').select('id', { count: 'exact', head: true }).eq('status', 'published'),
      db.from('questions').select('id', { count: 'exact', head: true }),
      db.from('quiz_results').select('id', { count: 'exact', head: true }),
      db.from('quiz_results').select('id', { count: 'exact', head: true }).gte('created_at', since30),
      db.from('quiz_results').select('id', { count: 'exact', head: true }).gte('created_at', since30).eq('passed', true),
      db.from('quiz_results').select('percentage'),
      db.from('quiz_results').select('*').order('created_at', { ascending: false }).limit(5),
      db.from('users').select('*').neq('role', 'admin').order('xp', { ascending: false }).limit(5),
      db.from('users').select('*').order('created_at', { ascending: false }).limit(5),
      db.from('courses').select('*').order('created_at', { ascending: false }).limit(5),
      db.from('quiz_results').select('created_at, passed').gte('created_at', since30)
    ]);

    for (const r of [
      usersRes, adminsRes, suspendedRes, newUsers7Res, activeUsers7Res,
      coursesRes, publishedCoursesRes, quizzesRes, publishedQuizzesRes,
      questionsRes, resultsRes, attempts30Res, passed30Res, averageRes,
      recentResultsRes, topLearnersRes, recentUsersRes, recentCoursesRes, activityRes
    ]) {
      if (r.error) throw r.error;
    }

    const users = usersRes.count || 0;
    const admins = adminsRes.count || 0;
    const percentages = (averageRes.data || []).map((row) => Number(row.percentage) || 0);
    const averageScore = percentages.length
      ? Math.round((percentages.reduce((sum, value) => sum + value, 0) / percentages.length) * 10) / 10
      : 0;

    const recentResults = recentResultsRes.data || [];
    const resultUserIds = [...new Set(recentResults.map((row) => row.user_id).filter(Boolean))];
    const userMap = new Map();
    if (resultUserIds.length) {
      const { data: resultUsers } = await db.from('users').select('id, name, email').in('id', resultUserIds);
      for (const user of resultUsers || []) userMap.set(user.id, user);
    }

    const activityMap = new Map();
    for (const row of activityRes.data || []) {
      if (!row.created_at) continue;
      const day = String(row.created_at).slice(0, 10);
      const entry = activityMap.get(day) || { _id: day, attempts: 0, passed: 0 };
      entry.attempts += 1;
      if (row.passed) entry.passed += 1;
      activityMap.set(day, entry);
    }

    res.json({
      ok: true,
      stats: {
        users,
        students: Math.max(0, users - admins),
        admins,
        suspended: suspendedRes.count || 0,
        newUsers7: newUsers7Res.count || 0,
        activeUsers7: activeUsers7Res.count || 0,
        courses: coursesRes.count || 0,
        publishedCourses: publishedCoursesRes.count || 0,
        quizzes: quizzesRes.count || 0,
        publishedQuizzes: publishedQuizzesRes.count || 0,
        questions: questionsRes.count || 0,
        results: resultsRes.count || 0,
        attempts30: attempts30Res.count || 0,
        passed30: passed30Res.count || 0,
        averageScore
      },
      recentResults: recentResults.map((row) => ({
        id: row.id,
        quizTitle: textOf(row.quiz_title),
        percentage: row.percentage || 0,
        passed: row.passed === true,
        createdAt: row.created_at,
        userName: userMap.get(row.user_id)?.name || 'Utilisateur supprimé',
        userEmail: userMap.get(row.user_id)?.email || ''
      })),
      topLearners: (topLearnersRes.data || []).map(toUser),
      recentUsers: (recentUsersRes.data || []).map(toUser),
      recentCourses: (recentCoursesRes.data || []).map(toCourse),
      activity: [...activityMap.values()].sort((a, b) => a._id.localeCompare(b._id))
    });
  } catch (error) {
    next(error);
  }
});

router.get('/results', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { page, limit } = parsePagination(req.query, 20, 100);
    const { search, quizId, passed, from, to } = req.query;

    let query = db.from('quiz_results').select('*', { count: 'exact' });
    if (isUuid(quizId)) query = query.eq('quiz_id', quizId);
    if (passed === 'true') query = query.eq('passed', true);
    if (passed === 'false') query = query.eq('passed', false);
    if (from) query = query.gte('created_at', new Date(from).toISOString());
    if (to) query = query.lte('created_at', new Date(to).toISOString());

    
    
    const { data, count, error } = search
      ? await query.order('created_at', { ascending: false }).limit(1000)
      : await query.order('created_at', { ascending: false }).range((page - 1) * limit, page * limit - 1);
    if (error) throw error;

    const rows = data || [];
    const userIds = [...new Set(rows.map((row) => row.user_id).filter(Boolean))];
    const quizIds = [...new Set(rows.map((row) => row.quiz_id).filter(Boolean))];

    const [usersRes, quizzesRes] = await Promise.all([
      userIds.length ? db.from('users').select('id, name, email').in('id', userIds) : { data: [] },
      quizIds.length ? db.from('quizzes').select('id, title').in('id', quizIds) : { data: [] }
    ]);
    for (const r of [usersRes, quizzesRes]) if (r.error) throw r.error;

    const userMap = new Map((usersRes.data || []).map((row) => [row.id, row]));
    const quizMap = new Map((quizzesRes.data || []).map((row) => [row.id, row]));

    let mapped = rows.map((row) => {
      const quiz = row.quiz_id ? quizMap.get(row.quiz_id) : null;
      const user = row.user_id ? userMap.get(row.user_id) : null;
      return {
        id: row.id,
        quizTitle: textOf(quiz?.title) || textOf(row.quiz_title) || 'Quiz supprimé',
        quizSlug: row.quiz_slug || '',
        score: row.score || 0,
        maxScore: row.max_score || row.total || 0,
        percentage: row.percentage || 0,
        passed: row.passed === true,
        correctAnswers: row.correct_answers || 0,
        questionCount: row.question_count || 0,
        timeTaken: row.time_taken || 0,
        createdAt: row.created_at,
        userName: user?.name || 'Utilisateur supprimé',
        userEmail: user?.email || ''
      };
    });

    const total = search ? mapped.length : (count || 0);
    if (search) {
      const needle = String(search).toLowerCase();
      mapped = mapped.filter((row) => `${row.userName} ${row.userEmail} ${row.quizTitle}`.toLowerCase().includes(needle));
    }
    const results = search ? mapped.slice((page - 1) * limit, page * limit) : mapped;

    res.json({
      ok: true,
      results,
      total: search ? mapped.length : total,
      page,
      pages: Math.max(1, Math.ceil((search ? mapped.length : total) / limit)),
      limit
    });
  } catch (error) {
    next(error);
  }
});

router.get('/results/:id', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    if (!isUuid(req.params.id)) return errorJson(res, 400, 'VALIDATION_ERROR', 'Invalid result id.');

    const { data: row, error } = await db.from('quiz_results').select('*').eq('id', req.params.id).maybeSingle();
    if (error) throw error;
    if (!row) return errorJson(res, 404, 'NOT_FOUND', 'Result not found.');

    const [userRes, quizRes] = await Promise.all([
      row.user_id ? db.from('users').select('id, name, email').eq('id', row.user_id).maybeSingle() : { data: null },
      row.quiz_id ? db.from('quizzes').select('title, slug').eq('id', row.quiz_id).maybeSingle() : { data: null }
    ]);

    const result = toQuizResult(row);
    res.json({
      ok: true,
      result: {
        ...result,
        quizTitle: textOf(quizRes.data?.title) || textOf(result.quizTitle),
        userName: userRes.data?.name || 'Utilisateur supprimé',
        userEmail: userRes.data?.email || ''
      }
    });
  } catch (error) {
    next(error);
  }
});

router.get('/rankings', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { page, limit, from, to } = parsePagination(req.query, 20, 100);
    const { search } = req.query;

    let query = db.from('users').select('*', { count: 'exact' });
    if (req.query.status === 'students') query = query.neq('role', 'admin');
    else if (req.query.status === 'admins') query = query.eq('role', 'admin');
    if (search) {
      const q = escapeLike(search);
      if (q) query = query.or(`name.ilike.%${q}%,email.ilike.%${q}%`);
    }

    const { data, count, error } = await query
      .order('xp', { ascending: false })
      .order('average_quiz_percentage', { ascending: false })
      .order('name', { ascending: true })
      .range(from, to);
    if (error) throw error;

    const total = count || 0;
    res.json({
      ok: true,
      rankings: (data || []).map((row, index) => ({
        position: from + index + 1,
        ...toUser(row),
        stats: row.stats || {},
        averageQuizPercentage: Number(row.average_quiz_percentage) || 0
      })),
      total,
      page,
      pages: Math.max(1, Math.ceil(total / limit)),
      limit
    });
  } catch (error) {
    next(error);
  }
});

router.get('/settings/gamification', adminAuth, async (_req, res, next) => {
  try {
    const db = getDatabase();
    const settings = await getGamificationSettings(db);
    res.json({ ok: true, settings });
  } catch (error) {
    next(error);
  }
});

router.put('/settings/gamification', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const settings = await saveGamificationSettings(db, req.body || {});
    res.json({ ok: true, settings });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
