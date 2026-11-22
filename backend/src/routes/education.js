const express = require('express');
const { getDatabase } = require('../db');
const { optionalAuth, authMiddleware } = require('../middleware/auth');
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

router.get('/categories', async (req, res, next) => {
  try {
    const db = getDatabase();
    const categories = await db.collection('quiz_categories')
      .find({ isActive: true })
      .sort({ order: 1 })
      .toArray();
    res.json({ ok: true, categories: categories.map(sanitizeDoc) });
  } catch (error) {
    next(error);
  }
});

router.get('/categories/:slug', async (req, res, next) => {
  try {
    const db = getDatabase();
    const category = await db.collection('quiz_categories').findOne({ slug: req.params.slug });
    if (!category) return errorJson(res, 404, 'NOT_FOUND', 'Catégorie non trouvée.');
    res.json({ ok: true, category: sanitizeDoc(category) });
  } catch (error) {
    next(error);
  }
});

router.get('/quizzes', async (req, res, next) => {
  try {
    const db = getDatabase();
    const { categoryId, isActive = 'true' } = req.query;
    const filter = {};
    if (categoryId) filter.categoryId = toObjectId(categoryId);
    if (isActive === 'true') filter.isActive = true;
    
    const quizzes = await db.collection('quizzes')
      .find(filter)
      .sort({ order: 1 })
      .toArray();

    let countMap = new Map();
    if (quizzes.length) {
      const counts = await db.collection('questions').aggregate([
        { $match: { quizId: { $in: quizzes.map(q => q._id) } } },
        { $group: { _id: '$quizId', count: { $sum: 1 } } }
      ]).toArray();
      countMap = new Map(counts.map(c => [c._id.toString(), c.count]));
    }

    res.json({
      ok: true,
      quizzes: quizzes.map(quiz => ({
        ...sanitizeDoc(quiz),
        questionCount: countMap.get(quiz._id.toString()) || 0
      }))
    });
  } catch (error) {
    next(error);
  }
});

router.get('/quizzes/:slug', async (req, res, next) => {
  try {
    const db = getDatabase();
    const quiz = await db.collection('quizzes').findOne({ slug: req.params.slug });
    if (!quiz) return errorJson(res, 404, 'NOT_FOUND', 'Quiz non trouvé.');
    res.json({ ok: true, quiz: sanitizeDoc(quiz) });
  } catch (error) {
    next(error);
  }
});

router.get('/quizzes/:slug/questions', async (req, res, next) => {
  try {
    const db = getDatabase();
    const quiz = await db.collection('quizzes').findOne({ slug: req.params.slug });
    if (!quiz) return errorJson(res, 404, 'NOT_FOUND', 'Quiz non trouvé.');

    const questions = await db.collection('questions')
      .find({ quizId: quiz._id })
      .sort({ order: 1 })
      .toArray();

    const sanitized = questions.map(q => {
      const { _id, options, ...rest } = q;
      const correctAnswer = options.findIndex(o => o.isCorrect);
      const safeOptions = options.map(({ isCorrect, ...opt }) => opt);
      return { id: _id.toString(), ...rest, correctAnswer, options: safeOptions };
    });

    res.json({ ok: true, quiz: sanitizeDoc(quiz), questions: sanitized });
  } catch (error) {
    next(error);
  }
});

router.post('/quizzes/:slug/submit', optionalAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { answers = [] } = req.body || {};
    const quiz = await db.collection('quizzes').findOne({ slug: req.params.slug });
    if (!quiz) return errorJson(res, 404, 'NOT_FOUND', 'Quiz non trouvé.');

    const questions = await db.collection('questions')
      .find({ quizId: quiz._id })
      .toArray();

    let score = 0;
    const results = questions.map(q => {
      const userAnswer = answers.find(a => a.questionId === q._id.toString());
      const correctOption = q.options.findIndex(o => o.isCorrect);
      const isCorrect = userAnswer?.answerIndex === correctOption;
      if (isCorrect) score++;
      return {
        questionId: q._id.toString(),
        userAnswer: userAnswer?.answerIndex ?? null,
        correctAnswer: correctOption,
        isCorrect,
        explanation: q.explanation
      };
    });

    const total = questions.length;
    const percentage = Math.round((score / total) * 100);
    const passed = percentage >= (quiz.passingScore || 50);

    const resultDoc = {
      quizId: quiz._id,
      quizSlug: quiz.slug,
      score,
      total,
      percentage,
      passed,
      answers: results,
      createdAt: new Date()
    };
    if (req.user) resultDoc.userId = req.user._id;
    if (req.body?.sessionId) resultDoc.sessionId = req.body.sessionId;

    const result = await db.collection('quiz_results').insertOne(resultDoc);

    if (req.user) {
      const section = await db.collection('sections').findOne({ quizIds: quiz._id });
      if (section) {
        await db.collection('user_progress').updateOne(
          { userId: req.user._id, section: section.slug },
          { 
            $set: { 
              completed: true, 
              bestScore: { $max: ['$bestScore', percentage] },
              completedAt: new Date(),
              updatedAt: new Date()
            },
            $inc: { timeSpent: req.body.durationSeconds || 0 }
          },
          { upsert: true }
        );
      }
    }

    res.json({
      ok: true,
      result: {
        id: result.insertedId.toString(),
        score,
        total,
        percentage,
        passed,
        results
      }
    });
  } catch (error) {
    next(error);
  }
});

router.get('/courses', async (req, res, next) => {
  try {
    const db = getDatabase();
    const courses = await db.collection('courses')
      .find({ isPublished: true })
      .sort({ order: 1 })
      .toArray();
    res.json({ ok: true, courses: courses.map(sanitizeDoc) });
  } catch (error) {
    next(error);
  }
});

router.get('/courses/:slug', async (req, res, next) => {
  try {
    const db = getDatabase();
    const course = await db.collection('courses').findOne({ slug: req.params.slug });
    if (!course) return errorJson(res, 404, 'NOT_FOUND', 'Cours non trouvé.');
    
    const sections = await db.collection('sections')
      .find({ courseId: course._id, isPublished: true })
      .sort({ order: 1 })
      .toArray();

    let counts = new Map();
    if (sections.length) {
      const grouped = await db.collection('resources').aggregate([
        { $match: { sectionId: { $in: sections.map(s => s._id) }, isPublished: true } },
        { $group: { _id: '$sectionId', count: { $sum: 1 } } }
      ]).toArray();
      counts = new Map(grouped.map(g => [g._id.toString(), g.count]));
    }

    res.json({
      ok: true,
      course: sanitizeDoc(course),
      sections: sections.map(section => ({
        ...sanitizeDoc(section),
        resourceCount: counts.get(section._id.toString()) || 0
      }))
    });
  } catch (error) {
    next(error);
  }
});

router.get('/sections/:slug', async (req, res, next) => {
  try {
    const db = getDatabase();
    const section = await db.collection('sections').findOne({ slug: req.params.slug });
    if (!section) return errorJson(res, 404, 'NOT_FOUND', 'Section non trouvée.');

    const resources = await db.collection('resources')
      .find({ sectionId: section._id, isPublished: true })
      .sort({ order: 1 })
      .toArray();

    res.json({ ok: true, section: sanitizeDoc(section), resources: resources.map(sanitizeDoc) });
  } catch (error) {
    next(error);
  }
});

router.get('/resources/:slug', async (req, res, next) => {
  try {
    const db = getDatabase();
    const resource = await db.collection('resources').findOne({ slug: req.params.slug });
    if (!resource) return errorJson(res, 404, 'NOT_FOUND', 'Ressource non trouvée.');

    const references = await db.collection('references')
      .find({ resourceId: resource._id, isActive: true })
      .sort({ order: 1 })
      .toArray();

    res.json({ ok: true, resource: sanitizeDoc(resource), references: references.map(sanitizeDoc) });
  } catch (error) {
    next(error);
  }
});

router.get('/references', async (req, res, next) => {
  try {
    const db = getDatabase();
    const { resourceId } = req.query;
    const filter = { isActive: true };
    if (resourceId) filter.resourceId = toObjectId(resourceId);
    
    const references = await db.collection('references')
      .find(filter)
      .sort({ order: 1 })
      .toArray();
    res.json({ ok: true, references: references.map(sanitizeDoc) });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
