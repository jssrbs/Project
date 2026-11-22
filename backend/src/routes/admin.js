const express = require('express');
const { getDatabase } = require('../db');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');
const { ObjectId } = require('mongodb');

const router = express.Router();

function errorJson(res, status, code, message) {
  return res.status(status).json({ ok: false, code, error: message });
}

function toObjectId(id) {
  try { return new ObjectId(id); } catch { return null; }
}

function sanitizeDoc(doc) {
  if (!doc) return null;
  const { _id, ...rest } = doc;
  return { id: _id.toString(), ...rest };
}

function sanitizeUser(doc) {
  if (!doc) return null;
  const { passwordHash, _id, ...rest } = doc;
  return { id: _id.toString(), ...rest, isAdmin: doc.isAdmin || false };
}

const adminAuth = [authMiddleware, adminMiddleware];

router.get('/users', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { page = 1, limit = 20, search } = req.query;
    const filter = {};
    if (search) {
      filter.$or = [
        { email: { $regex: search, $options: 'i' } },
        { name: { $regex: search, $options: 'i' } }
      ];
    }
    const skip = (Number(page) - 1) * Number(limit);
    const [users, total] = await Promise.all([
      db.collection('users').find(filter, { projection: { passwordHash: 0 } })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit))
        .toArray(),
      db.collection('users').countDocuments(filter)
    ]);
    res.json({ ok: true, users: users.map(sanitizeUser), total, page: Number(page), pages: Math.ceil(total / Number(limit)) });
  } catch (error) {
    next(error);
  }
});

router.get('/users/:id', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const user = await db.collection('users').findOne(
      { _id: toObjectId(req.params.id) },
      { projection: { passwordHash: 0 } }
    );
    if (!user) return errorJson(res, 404, 'NOT_FOUND', 'Utilisateur non trouvé.');
    res.json({ ok: true, user: sanitizeUser(user) });
  } catch (error) {
    next(error);
  }
});

router.put('/users/:id', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { name, email, isAdmin, lang, settings } = req.body || {};
    const updates = {};
    if (typeof name === 'string' && name.trim()) updates.name = name.trim().slice(0, 60);
    if (typeof email === 'string' && email.trim()) {
      const existing = await db.collection('users').findOne({ email: email.toLowerCase(), _id: { $ne: toObjectId(req.params.id) } });
      if (existing) return errorJson(res, 409, 'EMAIL_EXISTS', 'Cet email est déjà utilisé.');
      updates.email = email.toLowerCase().trim();
    }
    if (typeof isAdmin === 'boolean') updates.isAdmin = isAdmin;
    if (lang === 'fr' || lang === 'ar') updates.lang = lang;
    if (settings && typeof settings === 'object') {
      if (typeof settings.theme === 'string') updates['settings.theme'] = settings.theme;
      if (typeof settings.notifications === 'boolean') updates['settings.notifications'] = settings.notifications;
    }
    if (!Object.keys(updates).length) return errorJson(res, 400, 'VALIDATION_ERROR', 'Aucun champ valide à mettre à jour.');
    updates.updatedAt = new Date();

    await db.collection('users').updateOne({ _id: toObjectId(req.params.id) }, { $set: updates });
    const user = await db.collection('users').findOne({ _id: toObjectId(req.params.id) }, { projection: { passwordHash: 0 } });
    res.json({ ok: true, user: sanitizeUser(user) });
  } catch (error) {
    next(error);
  }
});

router.delete('/users/:id', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const targetId = toObjectId(req.params.id);
    if (targetId.equals(req.user._id)) return errorJson(res, 400, 'VALIDATION_ERROR', 'Vous ne pouvez pas supprimer votre propre compte.');
    
    await db.collection('users').deleteOne({ _id: targetId });
    res.json({ ok: true, message: 'Utilisateur supprimé.' });
  } catch (error) {
    next(error);
  }
});

router.get('/categories', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const categories = await db.collection('quiz_categories').find().sort({ order: 1 }).toArray();
    res.json({ ok: true, categories: categories.map(sanitizeDoc) });
  } catch (error) {
    next(error);
  }
});

router.post('/categories', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { slug, title, description, icon, order, isActive } = req.body || {};
    if (!slug || !title?.fr) return errorJson(res, 400, 'VALIDATION_ERROR', 'Slug et titre (fr) sont requis.');
    if (await db.collection('quiz_categories').findOne({ slug })) return errorJson(res, 409, 'DUPLICATE', 'Ce slug existe déjà.');

    const doc = {
      slug,
      title: { fr: title.fr, ar: title.ar || '' },
      description: { fr: description?.fr || '', ar: description?.ar || '' },
      icon: icon || '📚',
      order: Number(order) || 0,
      isActive: isActive !== false,
      createdAt: new Date(),
      updatedAt: new Date()
    };
    const result = await db.collection('quiz_categories').insertOne(doc);
    res.status(201).json({ ok: true, category: sanitizeDoc({ ...doc, _id: result.insertedId }) });
  } catch (error) {
    next(error);
  }
});

router.put('/categories/:id', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { slug, title, description, icon, order, isActive } = req.body || {};
    const updates = { updatedAt: new Date() };
    if (slug) updates.slug = slug;
    if (title?.fr) updates['title.fr'] = title.fr;
    if (title?.ar !== undefined) updates['title.ar'] = title.ar;
    if (description?.fr !== undefined) updates['description.fr'] = description.fr;
    if (description?.ar !== undefined) updates['description.ar'] = description.ar;
    if (icon) updates.icon = icon;
    if (order !== undefined) updates.order = Number(order);
    if (isActive !== undefined) updates.isActive = isActive;

    await db.collection('quiz_categories').updateOne({ _id: toObjectId(req.params.id) }, { $set: updates });
    const category = await db.collection('quiz_categories').findOne({ _id: toObjectId(req.params.id) });
    res.json({ ok: true, category: sanitizeDoc(category) });
  } catch (error) {
    next(error);
  }
});

router.delete('/categories/:id', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const category = await db.collection('quiz_categories').findOne({ _id: toObjectId(req.params.id) });
    if (!category) return errorJson(res, 404, 'NOT_FOUND', 'Catégorie non trouvée.');
    
    const quizCount = await db.collection('quizzes').countDocuments({ categoryId: category._id });
    if (quizCount > 0) return errorJson(res, 400, 'HAS_DEPENDENCIES', `Cette catégorie contient ${quizCount} quiz. Supprimez-les d'abord.`);
    
    await db.collection('quiz_categories').deleteOne({ _id: category._id });
    res.json({ ok: true, message: 'Catégorie supprimée.' });
  } catch (error) {
    next(error);
  }
});

router.get('/quizzes', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { categoryId, isActive, page = 1, limit = 50 } = req.query;
    const filter = {};
    if (categoryId) filter.categoryId = toObjectId(categoryId);
    if (isActive !== undefined) filter.isActive = isActive === 'true';
    
    const skip = (Number(page) - 1) * Number(limit);
    const [quizzes, total] = await Promise.all([
      db.collection('quizzes').find(filter).sort({ order: 1 }).skip(skip).limit(Number(limit)).toArray(),
      db.collection('quizzes').countDocuments(filter)
    ]);
    
    const categoryIds = [...new Set(quizzes.map(q => q.categoryId).filter(Boolean))];
    const categories = await db.collection('quiz_categories').find({ _id: { $in: categoryIds } }).toArray();
    const catMap = Object.fromEntries(categories.map(c => [c._id.toString(), c]));
    
    res.json({ ok: true, quizzes: quizzes.map(q => ({ ...sanitizeDoc(q), category: catMap[q.categoryId?.toString()] })), total, page: Number(page), pages: Math.ceil(total / Number(limit)) });
  } catch (error) {
    next(error);
  }
});

router.post('/quizzes', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { categoryId, slug, title, description, difficulty, timeLimit, passingScore, order, isActive } = req.body || {};
    if (!categoryId || !slug || !title?.fr) return errorJson(res, 400, 'VALIDATION_ERROR', 'categoryId, slug et titre (fr) sont requis.');
    if (!toObjectId(categoryId)) return errorJson(res, 400, 'VALIDATION_ERROR', 'categoryId invalide.');
    if (await db.collection('quizzes').findOne({ slug })) return errorJson(res, 409, 'DUPLICATE', 'Ce slug existe déjà.');

    const doc = {
      categoryId: toObjectId(categoryId),
      slug,
      title: { fr: title.fr, ar: title.ar || '' },
      description: { fr: description?.fr || '', ar: description?.ar || '' },
      difficulty: difficulty || 'facile',
      timeLimit: Number(timeLimit) || 0,
      passingScore: Number(passingScore) || 50,
      order: Number(order) || 0,
      isActive: isActive !== false,
      createdAt: new Date(),
      updatedAt: new Date()
    };
    const result = await db.collection('quizzes').insertOne(doc);
    res.status(201).json({ ok: true, quiz: sanitizeDoc({ ...doc, _id: result.insertedId }) });
  } catch (error) {
    next(error);
  }
});

router.put('/quizzes/:id', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { categoryId, slug, title, description, difficulty, timeLimit, passingScore, order, isActive } = req.body || {};
    const updates = { updatedAt: new Date() };
    if (categoryId) {
      if (!toObjectId(categoryId)) return errorJson(res, 400, 'VALIDATION_ERROR', 'categoryId invalide.');
      updates.categoryId = toObjectId(categoryId);
    }
    if (slug) updates.slug = slug;
    if (title?.fr) updates['title.fr'] = title.fr;
    if (title?.ar !== undefined) updates['title.ar'] = title.ar;
    if (description?.fr !== undefined) updates['description.fr'] = description.fr;
    if (description?.ar !== undefined) updates['description.ar'] = description.ar;
    if (difficulty) updates.difficulty = difficulty;
    if (timeLimit !== undefined) updates.timeLimit = Number(timeLimit);
    if (passingScore !== undefined) updates.passingScore = Number(passingScore);
    if (order !== undefined) updates.order = Number(order);
    if (isActive !== undefined) updates.isActive = isActive;

    await db.collection('quizzes').updateOne({ _id: toObjectId(req.params.id) }, { $set: updates });
    const quiz = await db.collection('quizzes').findOne({ _id: toObjectId(req.params.id) });
    res.json({ ok: true, quiz: sanitizeDoc(quiz) });
  } catch (error) {
    next(error);
  }
});

router.delete('/quizzes/:id', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const quiz = await db.collection('quizzes').findOne({ _id: toObjectId(req.params.id) });
    if (!quiz) return errorJson(res, 404, 'NOT_FOUND', 'Quiz non trouvé.');
    
    await db.collection('questions').deleteMany({ quizId: quiz._id });
    await db.collection('quiz_results').deleteMany({ quizId: quiz._id });
    await db.collection('quizzes').deleteOne({ _id: quiz._id });
    res.json({ ok: true, message: 'Quiz et ses questions supprimés.' });
  } catch (error) {
    next(error);
  }
});

router.get('/quizzes/:quizId/questions', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const questions = await db.collection('questions')
      .find({ quizId: toObjectId(req.params.quizId) })
      .sort({ order: 1 })
      .toArray();
    res.json({ ok: true, questions: questions.map(sanitizeDoc) });
  } catch (error) {
    next(error);
  }
});

router.post('/quizzes/:quizId/questions', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { text, type, options, correctAnswer, explanation, order, imageUrl, points } = req.body || {};
    if (!text?.fr || !type || !options || !Array.isArray(options)) return errorJson(res, 400, 'VALIDATION_ERROR', 'text (fr), type, options (array) sont requis.');
    
    const quiz = await db.collection('quizzes').findOne({ _id: toObjectId(req.params.quizId) });
    if (!quiz) return errorJson(res, 404, 'NOT_FOUND', 'Quiz non trouvé.');

    const doc = {
      quizId: quiz._id,
      text: { fr: text.fr, ar: text.ar || '' },
      type,
      options: options.map((o, i) => ({ text: { fr: o.text?.fr || '', ar: o.text?.ar || '' }, isCorrect: o.isCorrect === true || i === correctAnswer })),
      explanation: { fr: explanation?.fr || '', ar: explanation?.ar || '' },
      order: Number(order) || 0,
      imageUrl: imageUrl || '',
      points: Number(points) || 1,
      createdAt: new Date(),
      updatedAt: new Date()
    };
    const result = await db.collection('questions').insertOne(doc);
    res.status(201).json({ ok: true, question: sanitizeDoc({ ...doc, _id: result.insertedId }) });
  } catch (error) {
    next(error);
  }
});

router.put('/questions/:id', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { text, type, options, explanation, order, imageUrl, points } = req.body || {};
    const updates = { updatedAt: new Date() };
    if (text?.fr) updates['text.fr'] = text.fr;
    if (text?.ar !== undefined) updates['text.ar'] = text.ar;
    if (type) updates.type = type;
    if (options && Array.isArray(options)) {
      updates.options = options.map((o, i) => ({ text: { fr: o.text?.fr || '', ar: o.text?.ar || '' }, isCorrect: o.isCorrect === true }));
    }
    if (explanation?.fr !== undefined) updates['explanation.fr'] = explanation.fr;
    if (explanation?.ar !== undefined) updates['explanation.ar'] = explanation.ar;
    if (order !== undefined) updates.order = Number(order);
    if (imageUrl !== undefined) updates.imageUrl = imageUrl;
    if (points !== undefined) updates.points = Number(points);

    await db.collection('questions').updateOne({ _id: toObjectId(req.params.id) }, { $set: updates });
    const question = await db.collection('questions').findOne({ _id: toObjectId(req.params.id) });
    res.json({ ok: true, question: sanitizeDoc(question) });
  } catch (error) {
    next(error);
  }
});

router.delete('/questions/:id', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    await db.collection('questions').deleteOne({ _id: toObjectId(req.params.id) });
    res.json({ ok: true, message: 'Question supprimée.' });
  } catch (error) {
    next(error);
  }
});

router.get('/courses', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const courses = await db.collection('courses').find().sort({ order: 1 }).toArray();
    res.json({ ok: true, courses: courses.map(sanitizeDoc) });
  } catch (error) {
    next(error);
  }
});

router.post('/courses', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { slug, title, description, thumbnail, order, isPublished } = req.body || {};
    if (!slug || !title?.fr) return errorJson(res, 400, 'VALIDATION_ERROR', 'Slug et titre (fr) sont requis.');
    if (await db.collection('courses').findOne({ slug })) return errorJson(res, 409, 'DUPLICATE', 'Ce slug existe déjà.');

    const doc = {
      slug,
      title: { fr: title.fr, ar: title.ar || '' },
      description: { fr: description?.fr || '', ar: description?.ar || '' },
      thumbnail: thumbnail || '',
      order: Number(order) || 0,
      isPublished: isPublished !== false,
      createdAt: new Date(),
      updatedAt: new Date()
    };
    const result = await db.collection('courses').insertOne(doc);
    res.status(201).json({ ok: true, course: sanitizeDoc({ ...doc, _id: result.insertedId }) });
  } catch (error) {
    next(error);
  }
});

router.put('/courses/:id', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { slug, title, description, thumbnail, order, isPublished } = req.body || {};
    const updates = { updatedAt: new Date() };
    if (slug) updates.slug = slug;
    if (title?.fr) updates['title.fr'] = title.fr;
    if (title?.ar !== undefined) updates['title.ar'] = title.ar;
    if (description?.fr !== undefined) updates['description.fr'] = description.fr;
    if (description?.ar !== undefined) updates['description.ar'] = description.ar;
    if (thumbnail !== undefined) updates.thumbnail = thumbnail;
    if (order !== undefined) updates.order = Number(order);
    if (isPublished !== undefined) updates.isPublished = isPublished;

    await db.collection('courses').updateOne({ _id: toObjectId(req.params.id) }, { $set: updates });
    const course = await db.collection('courses').findOne({ _id: toObjectId(req.params.id) });
    res.json({ ok: true, course: sanitizeDoc(course) });
  } catch (error) {
    next(error);
  }
});

router.delete('/courses/:id', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const course = await db.collection('courses').findOne({ _id: toObjectId(req.params.id) });
    if (!course) return errorJson(res, 404, 'NOT_FOUND', 'Cours non trouvé.');
    
    const sections = await db.collection('sections').find({ courseId: course._id }).toArray();
    const sectionIds = sections.map(s => s._id);
    await db.collection('resources').deleteMany({ sectionId: { $in: sectionIds } });
    await db.collection('sections').deleteMany({ courseId: course._id });
    await db.collection('courses').deleteOne({ _id: course._id });
    res.json({ ok: true, message: 'Cours et ses sections supprimés.' });
  } catch (error) {
    next(error);
  }
});

router.get('/sections', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { courseId } = req.query;
    const filter = courseId ? { courseId: toObjectId(courseId) } : {};
    const sections = await db.collection('sections').find(filter).sort({ order: 1 }).toArray();
    res.json({ ok: true, sections: sections.map(sanitizeDoc) });
  } catch (error) {
    next(error);
  }
});

router.post('/sections', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { courseId, slug, title, description, durationMinutes, order, isPublished, quizIds } = req.body || {};
    if (!courseId || !slug || !title?.fr) return errorJson(res, 400, 'VALIDATION_ERROR', 'courseId, slug et titre (fr) sont requis.');
    if (!toObjectId(courseId)) return errorJson(res, 400, 'VALIDATION_ERROR', 'courseId invalide.');
    if (await db.collection('sections').findOne({ slug })) return errorJson(res, 409, 'DUPLICATE', 'Ce slug existe déjà.');

    const doc = {
      courseId: toObjectId(courseId),
      slug,
      title: { fr: title.fr, ar: title.ar || '' },
      description: { fr: description?.fr || '', ar: description?.ar || '' },
      durationMinutes: Number(durationMinutes) || 0,
      order: Number(order) || 0,
      isPublished: isPublished !== false,
      quizIds: (quizIds || []).map(id => toObjectId(id)).filter(Boolean),
      createdAt: new Date(),
      updatedAt: new Date()
    };
    const result = await db.collection('sections').insertOne(doc);
    res.status(201).json({ ok: true, section: sanitizeDoc({ ...doc, _id: result.insertedId }) });
  } catch (error) {
    next(error);
  }
});

router.put('/sections/:id', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { courseId, slug, title, description, durationMinutes, order, isPublished, quizIds } = req.body || {};
    const updates = { updatedAt: new Date() };
    if (courseId) {
      if (!toObjectId(courseId)) return errorJson(res, 400, 'VALIDATION_ERROR', 'courseId invalide.');
      updates.courseId = toObjectId(courseId);
    }
    if (slug) updates.slug = slug;
    if (title?.fr) updates['title.fr'] = title.fr;
    if (title?.ar !== undefined) updates['title.ar'] = title.ar;
    if (description?.fr !== undefined) updates['description.fr'] = description.fr;
    if (description?.ar !== undefined) updates['description.ar'] = description.ar;
    if (durationMinutes !== undefined) updates.durationMinutes = Number(durationMinutes);
    if (order !== undefined) updates.order = Number(order);
    if (isPublished !== undefined) updates.isPublished = isPublished;
    if (quizIds) updates.quizIds = quizIds.map(id => toObjectId(id)).filter(Boolean);

    await db.collection('sections').updateOne({ _id: toObjectId(req.params.id) }, { $set: updates });
    const section = await db.collection('sections').findOne({ _id: toObjectId(req.params.id) });
    res.json({ ok: true, section: sanitizeDoc(section) });
  } catch (error) {
    next(error);
  }
});

router.delete('/sections/:id', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const section = await db.collection('sections').findOne({ _id: toObjectId(req.params.id) });
    if (!section) return errorJson(res, 404, 'NOT_FOUND', 'Section non trouvée.');
    
    await db.collection('resources').deleteMany({ sectionId: section._id });
    await db.collection('sections').deleteOne({ _id: section._id });
    res.json({ ok: true, message: 'Section et ses ressources supprimées.' });
  } catch (error) {
    next(error);
  }
});

router.get('/resources', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { sectionId, type, page = 1, limit = 50 } = req.query;
    const filter = {};
    if (sectionId) filter.sectionId = toObjectId(sectionId);
    if (type) filter.type = type;
    
    const skip = (Number(page) - 1) * Number(limit);
    const [resources, total] = await Promise.all([
      db.collection('resources').find(filter).sort({ order: 1 }).skip(skip).limit(Number(limit)).toArray(),
      db.collection('resources').countDocuments(filter)
    ]);
    res.json({ ok: true, resources: resources.map(sanitizeDoc), total, page: Number(page), pages: Math.ceil(total / Number(limit)) });
  } catch (error) {
    next(error);
  }
});

router.post('/resources', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { sectionId, slug, title, description, type, content, order, isPublished, imageUrl, tags } = req.body || {};
    if (!sectionId || !slug || !title?.fr || !type) return errorJson(res, 400, 'VALIDATION_ERROR', 'sectionId, slug, titre (fr) et type sont requis.');
    if (!toObjectId(sectionId)) return errorJson(res, 400, 'VALIDATION_ERROR', 'sectionId invalide.');
    if (await db.collection('resources').findOne({ slug })) return errorJson(res, 409, 'DUPLICATE', 'Ce slug existe déjà.');

    const validTypes = ['lesson', 'diagram', 'simulation', 'tool', 'calculator', 'reference'];
    if (!validTypes.includes(type)) return errorJson(res, 400, 'VALIDATION_ERROR', 'Type invalide.');

    const doc = {
      sectionId: toObjectId(sectionId),
      slug,
      title: { fr: title.fr, ar: title.ar || '' },
      description: { fr: description?.fr || '', ar: description?.ar || '' },
      type,
      content: content || {},
      order: Number(order) || 0,
      isPublished: isPublished !== false,
      imageUrl: imageUrl || '',
      tags: Array.isArray(tags) ? tags : [],
      createdAt: new Date(),
      updatedAt: new Date()
    };
    const result = await db.collection('resources').insertOne(doc);
    res.status(201).json({ ok: true, resource: sanitizeDoc({ ...doc, _id: result.insertedId }) });
  } catch (error) {
    next(error);
  }
});

router.put('/resources/:id', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { sectionId, slug, title, description, type, content, order, isPublished, imageUrl, tags } = req.body || {};
    const updates = { updatedAt: new Date() };
    if (sectionId) {
      if (!toObjectId(sectionId)) return errorJson(res, 400, 'VALIDATION_ERROR', 'sectionId invalide.');
      updates.sectionId = toObjectId(sectionId);
    }
    if (slug) updates.slug = slug;
    if (title?.fr) updates['title.fr'] = title.fr;
    if (title?.ar !== undefined) updates['title.ar'] = title.ar;
    if (description?.fr !== undefined) updates['description.fr'] = description.fr;
    if (description?.ar !== undefined) updates['description.ar'] = description.ar;
    if (type) {
      const validTypes = ['lesson', 'diagram', 'simulation', 'tool', 'calculator', 'reference'];
      if (!validTypes.includes(type)) return errorJson(res, 400, 'VALIDATION_ERROR', 'Type invalide.');
      updates.type = type;
    }
    if (content) updates.content = content;
    if (order !== undefined) updates.order = Number(order);
    if (isPublished !== undefined) updates.isPublished = isPublished;
    if (imageUrl !== undefined) updates.imageUrl = imageUrl;
    if (tags) updates.tags = Array.isArray(tags) ? tags : [];

    await db.collection('resources').updateOne({ _id: toObjectId(req.params.id) }, { $set: updates });
    const resource = await db.collection('resources').findOne({ _id: toObjectId(req.params.id) });
    res.json({ ok: true, resource: sanitizeDoc(resource) });
  } catch (error) {
    next(error);
  }
});

router.delete('/resources/:id', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const resource = await db.collection('resources').findOne({ _id: toObjectId(req.params.id) });
    if (!resource) return errorJson(res, 404, 'NOT_FOUND', 'Ressource non trouvée.');
    
    await db.collection('references').deleteMany({ resourceId: resource._id });
    await db.collection('resources').deleteOne({ _id: resource._id });
    res.json({ ok: true, message: 'Ressource et ses références supprimées.' });
  } catch (error) {
    next(error);
  }
});

router.get('/references', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { resourceId, page = 1, limit = 50 } = req.query;
    const filter = {};
    if (resourceId) filter.resourceId = toObjectId(resourceId);
    
    const skip = (Number(page) - 1) * Number(limit);
    const [references, total] = await Promise.all([
      db.collection('references').find(filter).sort({ order: 1 }).skip(skip).limit(Number(limit)).toArray(),
      db.collection('references').countDocuments(filter)
    ]);
    res.json({ ok: true, references: references.map(sanitizeDoc), total, page: Number(page), pages: Math.ceil(total / Number(limit)) });
  } catch (error) {
    next(error);
  }
});

router.post('/references', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { resourceId, slug, title, type, url, description, order, isActive } = req.body || {};
    if (!resourceId || !slug || !title?.fr || !type) return errorJson(res, 400, 'VALIDATION_ERROR', 'resourceId, slug, titre (fr) et type sont requis.');
    if (!toObjectId(resourceId)) return errorJson(res, 400, 'VALIDATION_ERROR', 'resourceId invalide.');
    if (!['internal', 'external'].includes(type)) return errorJson(res, 400, 'VALIDATION_ERROR', 'Type doit être "internal" ou "external".');
    if (type === 'external' && !url) return errorJson(res, 400, 'VALIDATION_ERROR', 'URL requise pour les références externes.');
    if (await db.collection('references').findOne({ resourceId: toObjectId(resourceId), slug })) return errorJson(res, 409, 'DUPLICATE', 'Ce slug existe déjà pour cette ressource.');

    const doc = {
      resourceId: toObjectId(resourceId),
      slug,
      title: { fr: title.fr, ar: title.ar || '' },
      type,
      url: type === 'external' ? url : null,
      description: { fr: description?.fr || '', ar: description?.ar || '' },
      order: Number(order) || 0,
      isActive: isActive !== false,
      createdAt: new Date(),
      updatedAt: new Date()
    };
    const result = await db.collection('references').insertOne(doc);
    res.status(201).json({ ok: true, reference: sanitizeDoc({ ...doc, _id: result.insertedId }) });
  } catch (error) {
    next(error);
  }
});

router.put('/references/:id', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { resourceId, slug, title, type, url, description, order, isActive } = req.body || {};
    const updates = { updatedAt: new Date() };
    if (resourceId) {
      if (!toObjectId(resourceId)) return errorJson(res, 400, 'VALIDATION_ERROR', 'resourceId invalide.');
      updates.resourceId = toObjectId(resourceId);
    }
    if (slug) updates.slug = slug;
    if (title?.fr) updates['title.fr'] = title.fr;
    if (title?.ar !== undefined) updates['title.ar'] = title.ar;
    if (type) {
      if (!['internal', 'external'].includes(type)) return errorJson(res, 400, 'VALIDATION_ERROR', 'Type invalide.');
      updates.type = type;
    }
    if (url !== undefined) updates.url = url;
    if (description?.fr !== undefined) updates['description.fr'] = description.fr;
    if (description?.ar !== undefined) updates['description.ar'] = description.ar;
    if (order !== undefined) updates.order = Number(order);
    if (isActive !== undefined) updates.isActive = isActive;

    await db.collection('references').updateOne({ _id: toObjectId(req.params.id) }, { $set: updates });
    const reference = await db.collection('references').findOne({ _id: toObjectId(req.params.id) });
    res.json({ ok: true, reference: sanitizeDoc(reference) });
  } catch (error) {
    next(error);
  }
});

router.delete('/references/:id', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    await db.collection('references').deleteOne({ _id: toObjectId(req.params.id) });
    res.json({ ok: true, message: 'Référence supprimée.' });
  } catch (error) {
    next(error);
  }
});

router.get('/stats/quiz', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { quizId, days = 30 } = req.query;
    const filter = { createdAt: { $gte: new Date(Date.now() - Number(days) * 24 * 60 * 60 * 1000) } };
    if (quizId) filter.quizId = toObjectId(quizId);
    
    const results = await db.collection('quiz_results').find(filter).toArray();
    
    const totalAttempts = results.length;
    const uniqueUsers = new Set(results.map(r => r.userId?.toString()).filter(Boolean)).size;
    const avgScore = results.length ? Math.round(results.reduce((sum, r) => sum + (r.percentage || 0), 0) / results.length) : 0;
    const passRate = results.length ? Math.round(results.filter(r => r.passed).length / results.length * 100) : 0;
    
    const byQuiz = await db.collection('quiz_results').aggregate([
      { $match: filter },
      { $group: { _id: '$quizId', count: { $sum: 1 }, avgScore: { $avg: '$percentage' }, passRate: { $avg: { $cond: ['$passed', 1, 0] } } } },
      { $lookup: { from: 'quizzes', localField: '_id', foreignField: '_id', as: 'quiz' } },
      { $unwind: '$quiz' },
      { $project: { quizSlug: '$quiz.slug', quizTitle: '$quiz.title.fr', count: 1, avgScore: { $round: ['$avgScore', 1] }, passRate: { $round: [{ $multiply: ['$passRate', 100] }, 1] } } }
    ]).toArray();
    
    res.json({ ok: true, stats: { totalAttempts, uniqueUsers, avgScore, passRate, byQuiz } });
  } catch (error) {
    next(error);
  }
});

router.get('/stats/users', adminAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { days = 30 } = req.query;
    const since = new Date(Date.now() - Number(days) * 24 * 60 * 60 * 1000);
    
    const [totalUsers, activeUsers, newUsers] = await Promise.all([
      db.collection('users').countDocuments(),
      db.collection('users').countDocuments({ lastActive: { $gte: since } }),
      db.collection('users').countDocuments({ createdAt: { $gte: since } })
    ]);
    
    const topUsers = await db.collection('quiz_results').aggregate([
      { $match: { createdAt: { $gte: since }, userId: { $exists: true } } },
      { $group: { _id: '$userId', attempts: { $sum: 1 }, avgScore: { $avg: '$percentage' }, bestScore: { $max: '$percentage' } } },
      { $sort: { attempts: -1 } },
      { $limit: 10 },
      { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user' } },
      { $unwind: '$user' },
      { $project: { name: '$user.name', email: '$user.email', attempts: 1, avgScore: { $round: ['$avgScore', 1] }, bestScore: 1 } }
    ]).toArray();
    
    res.json({ ok: true, stats: { totalUsers, activeUsers, newUsers, topUsers } });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
