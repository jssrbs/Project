const express = require('express');
const rateLimit = require('express-rate-limit');
const { getDatabase } = require('../db');
const { optionalAuth, authMiddleware } = require('../middleware/auth');
const { getGamificationSettings, awardXp, refreshUserStats, grantAchievements, levelForXp } = require('../lib/gamification');
const {
  textOf,
  toCategory,
  toCourse,
  toQuiz,
  toQuestion,
  toSection,
  toResource,
  toReference,
  toQuizResult,
  toProgress
} = require('../lib/mappers');

const router = express.Router();

function errorJson(res, status, code, message) {
  return res.status(status).json({ ok: false, code, error: message });
}

function isPublishedCourse(course) {
  return Boolean(course) && course.isPublished === true;
}

function isPublishedQuiz(quiz) {
  return Boolean(quiz) && quiz.isActive === true;
}

function publicQuestion(question, index) {
  return {
    id: question.id,
    order: question.order ?? index,
    type: question.type || 'qcm',
    text: question.text,
    points: Number(question.points) || 1,
    imageUrl: question.imageUrl || '',
    options: (question.options || []).map((option, optionIndex) => ({
      index: optionIndex,
      text: option?.text ?? option?.label ?? option
    }))
  };
}

function correctIndex(question) {
  return (question.options || []).findIndex((option) => option && option.isCorrect === true);
}

function optionText(option) {
  if (option == null) return '';
  if (typeof option === 'string') return option;
  return option.text ?? option.label ?? '';
}

async function courseQuizIds(db, courseId) {
  const { data, error } = await db
    .from('sections')
    .select('quiz_ids')
    .eq('course_id', courseId)
    .eq('is_published', true);
  if (error) throw error;
  return (data || []).flatMap((section) => (section.quiz_ids || []).map(String));
}

async function evaluateCourseCompletion(db, userId, courseId, courseTitle = '') {
  const quizIds = await courseQuizIds(db, courseId);

  const { data: sections, error: sectionsError } = await db
    .from('sections')
    .select('id')
    .eq('course_id', courseId)
    .eq('is_published', true);
  if (sectionsError) throw sectionsError;
  const sectionIds = (sections || []).map((section) => section.id);

  let resourceCount = 0;
  if (sectionIds.length) {
    const { count, error: countError } = await db
      .from('resources')
      .select('id', { count: 'exact', head: true })
      .in('section_id', sectionIds)
      .eq('is_published', true);
    if (countError) throw countError;
    resourceCount = count || 0;
  }

  const { data: progressRow, error: progressError } = await db
    .from('course_progress')
    .select('*')
    .eq('user_id', userId)
    .eq('course_id', courseId)
    .maybeSingle();
  if (progressError) throw progressError;
  const progress = toProgress(progressRow);

  const completedResources = progress?.completedResources?.length || 0;
  const completedQuizIds = new Set((progress?.completedQuizzes || []).map(String));
  const quizzesDone = quizIds.filter((id) => completedQuizIds.has(id)).length;
  const requirements = resourceCount + quizIds.length;
  const done = completedResources + quizzesDone;
  const completed = requirements > 0 && done >= requirements;

  if (progress) {
    await db
      .from('course_progress')
      .update({
        completed,
        completed_at: completed ? (progress.completedAt || new Date().toISOString()) : null,
        updated_at: new Date().toISOString()
      })
      .eq('id', progress.id);
  } else if (completed) {
    await db.from('course_progress').insert({
      user_id: userId,
      course_id: courseId,
      completed_resources: [],
      completed_quizzes: [],
      completed: true,
      completed_at: new Date().toISOString()
    });
  }

  let xp = null;
  if (completed && !progress?.xpAwarded) {
    const settings = await getGamificationSettings(db);
    xp = await awardXp(db, userId, `course:${courseId}`, settings.courseComplete, {
      courseId,
      courseCompleted: true,
      courseTitle
    });
    await db
      .from('course_progress')
      .update({ xp_awarded: true, completed_at: new Date().toISOString() })
      .eq('user_id', userId)
      .eq('course_id', courseId);
    await refreshUserStats(db, userId);
    const { data: user } = await db.from('users').select('xp').eq('id', userId).maybeSingle();
    await grantAchievements(db, userId, {
      totalXp: user?.xp || 0,
      level: levelForXp(user?.xp || 0).level,
      courseCompleted: true
    });
  }

  return {
    completed,
    requirements,
    done,
    resourcesDone: completedResources,
    resourcesTotal: resourceCount,
    quizzesDone,
    quizzesTotal: quizIds.length,
    xp
  };
}

router.get('/categories', async (_req, res, next) => {
  try {
    const db = getDatabase();
    const { data, error } = await db
      .from('quiz_categories')
      .select('*')
      .eq('is_active', true)
      .order('order_num', { ascending: true });
    if (error) throw error;
    res.json({ ok: true, categories: (data || []).map(toCategory) });
  } catch (error) {
    next(error);
  }
});

router.get('/categories/:slug', async (req, res, next) => {
  try {
    const db = getDatabase();
    const { data, error } = await db
      .from('quiz_categories')
      .select('*')
      .eq('slug', req.params.slug)
      .maybeSingle();
    if (error) throw error;
    if (!data) return errorJson(res, 404, 'NOT_FOUND', 'Catégorie non trouvée.');
    res.json({ ok: true, category: toCategory(data) });
  } catch (error) {
    next(error);
  }
});

router.get('/quizzes', optionalAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { categoryId, courseId } = req.query;

    let query = db
      .from('quizzes')
      .select('*')
      .eq('is_active', true)
      .neq('status', 'draft');
    if (categoryId) query = query.eq('category_id', categoryId);
    if (courseId) query = query.eq('course_id', courseId);

    const { data, error } = await query.order('order_num', { ascending: true }).order('created_at', { ascending: false });
    if (error) throw error;

    const quizzes = (data || []).map(toQuiz);
    const ids = quizzes.map((quiz) => quiz.id);

    const countMap = new Map();
    if (ids.length) {
      const { data: questions, error: questionsError } = await db
        .from('questions')
        .select('quiz_id, points')
        .in('quiz_id', ids);
      if (questionsError) throw questionsError;
      for (const question of questions || []) {
        const entry = countMap.get(question.quiz_id) || { count: 0, points: 0 };
        entry.count += 1;
        entry.points += Number(question.points) || 1;
        countMap.set(question.quiz_id, entry);
      }
    }

    const courseIds = [...new Set(quizzes.map((quiz) => quiz.courseId).filter(Boolean))];
    const courseMap = new Map();
    if (courseIds.length) {
      const { data: courses, error: coursesError } = await db
        .from('courses')
        .select('id, title, slug')
        .in('id', courseIds);
      if (coursesError) throw coursesError;
      for (const course of courses || []) courseMap.set(course.id, toCourse(course));
    }

    res.json({
      ok: true,
      quizzes: quizzes.map((quiz) => ({
        ...quiz,
        questionCount: countMap.get(quiz.id)?.count || 0,
        totalPoints: countMap.get(quiz.id)?.points || 0,
        course: quiz.courseId ? courseMap.get(quiz.courseId) || null : null
      }))
    });
  } catch (error) {
    next(error);
  }
});

router.get('/quizzes/:slug', optionalAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { data, error } = await db
      .from('quizzes')
      .select('*')
      .eq('slug', req.params.slug)
      .maybeSingle();
    if (error) throw error;
    if (!data) return errorJson(res, 404, 'NOT_FOUND', 'Quiz non trouvé.');
    const quiz = toQuiz(data);
    if (!isPublishedQuiz(quiz) && !req.user?.isAdmin) return errorJson(res, 404, 'NOT_FOUND', 'Quiz non trouvé.');

    const { count } = await db
      .from('questions')
      .select('id', { count: 'exact', head: true })
      .eq('quiz_id', quiz.id);

    let course = null;
    if (quiz.courseId) {
      const { data: courseRow } = await db
        .from('courses')
        .select('id, title, slug')
        .eq('id', quiz.courseId)
        .maybeSingle();
      course = toCourse(courseRow);
    }

    res.json({ ok: true, quiz: { ...quiz, questionCount: count || 0, course } });
  } catch (error) {
    next(error);
  }
});

router.get('/quizzes/:slug/questions', optionalAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { data, error } = await db
      .from('quizzes')
      .select('*')
      .eq('slug', req.params.slug)
      .maybeSingle();
    if (error) throw error;
    if (!data) return errorJson(res, 404, 'NOT_FOUND', 'Quiz non trouvé.');
    const quiz = toQuiz(data);
    if (!isPublishedQuiz(quiz) && !req.user?.isAdmin) return errorJson(res, 404, 'NOT_FOUND', 'Quiz non trouvé.');

    const { data: questions, error: questionsError } = await db
      .from('questions')
      .select('*')
      .eq('quiz_id', quiz.id)
      .order('order_num', { ascending: true });
    if (questionsError) throw questionsError;

    res.json({
      ok: true,
      quiz,
      questions: (questions || []).map(toQuestion).map(publicQuestion)
    });
  } catch (error) {
    next(error);
  }
});

const submitLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { ok: false, code: 'RATE_LIMITED', error: 'Too many quiz submissions. Please wait a moment.' }
});

function validAttemptId(value) {
  return typeof value === 'string' && /^[a-zA-Z0-9_-]{8,100}$/.test(value);
}

router.post('/quizzes/:slug/submit', submitLimiter, authMiddleware, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { attemptId, answers = [], timeTaken = 0 } = req.body || {};
    if (!validAttemptId(attemptId)) return errorJson(res, 400, 'VALIDATION_ERROR', 'A valid attemptId is required.');
    if (!Array.isArray(answers)) return errorJson(res, 400, 'VALIDATION_ERROR', 'answers must be an array.');

    const { data: quizRow, error: quizError } = await db
      .from('quizzes')
      .select('*')
      .eq('slug', req.params.slug)
      .maybeSingle();
    if (quizError) throw quizError;
    if (!quizRow) return errorJson(res, 404, 'NOT_FOUND', 'Quiz non trouvé.');
    const quiz = toQuiz(quizRow);
    if (!isPublishedQuiz(quiz)) return errorJson(res, 403, 'QUIZ_NOT_PUBLISHED', 'Ce quiz n’est pas publié.');

    const { data: existing } = await db
      .from('quiz_results')
      .select('*')
      .eq('user_id', req.user.id)
      .eq('attempt_id', attemptId)
      .maybeSingle();
    if (existing) {
      const result = toQuizResult(existing);
      return res.json({
        ok: true,
        duplicate: true,
        result: {
          id: result.id,
          score: result.score,
          maxScore: result.maxScore,
          percentage: result.percentage,
          passed: result.passed,
          xpAwarded: result.xpAwarded,
          answers: result.answers
        }
      });
    }

    const { data: questionRows, error: questionsError } = await db
      .from('questions')
      .select('*')
      .eq('quiz_id', quiz.id)
      .order('order_num', { ascending: true });
    if (questionsError) throw questionsError;
    const questions = (questionRows || []).map(toQuestion);
    if (!questions.length) return errorJson(res, 400, 'EMPTY_QUIZ', 'Ce quiz ne contient aucune question.');

    const answerMap = new Map(
      answers
        .filter((answer) => answer && typeof answer.questionId === 'string')
        .map((answer) => [answer.questionId, Number(answer.answerIndex)])
    );

    let score = 0;
    let maxScore = 0;
    let correctAnswers = 0;
    const review = questions.map((question, index) => {
      const points = Math.max(0, Number(question.points) || 1);
      const correct = correctIndex(question);
      const selectedRaw = answerMap.get(question.id);
      const selected = Number.isInteger(selectedRaw) && selectedRaw >= 0 && selectedRaw < (question.options || []).length ? selectedRaw : null;
      const isCorrect = selected !== null && selected === correct;
      if (isCorrect) {
        score += points;
        correctAnswers += 1;
      }
      maxScore += points;
      return {
        questionId: question.id,
        order: question.order ?? index,
        questionText: textOf(question.text),
        questionType: question.type || 'qcm',
        options: (question.options || []).map(optionText),
        selectedIndex: selected,
        correctIndex: correct,
        isCorrect,
        points,
        pointsAwarded: isCorrect ? points : 0,
        explanation: textOf(question.explanation)
      };
    });

    const percentage = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
    const settings = await getGamificationSettings(db);
    const passingScore = Number.isFinite(Number(quiz.passingScore)) ? Number(quiz.passingScore) : settings.passingScore;
    const passed = percentage >= passingScore;
    const perfect = percentage === 100;
    const completionSeconds = Math.max(0, Math.min(60 * 60 * 12, Math.round(Number(timeTaken) || 0)));
    const now = new Date().toISOString();

    const { data: inserted, error: insertError } = await db
      .from('quiz_results')
      .insert({
        user_id: req.user.id,
        quiz_id: quiz.id,
        quiz_slug: quiz.slug,
        quiz_title: quiz.title,
        course_id: quiz.courseId || null,
        attempt_id: attemptId,
        answers: review,
        score,
        max_score: maxScore,
        total: maxScore,
        percentage,
        passed,
        passing_score: passingScore,
        correct_answers: correctAnswers,
        question_count: questions.length,
        time_taken: completionSeconds,
        created_at: now,
        completed_at: now
      })
      .select('*')
      .single();

    if (insertError) {
      if (insertError.code === '23505' || /duplicate key/i.test(insertError.message || '')) {
        const { data: duplicate } = await db
          .from('quiz_results')
          .select('*')
          .eq('user_id', req.user.id)
          .eq('attempt_id', attemptId)
          .maybeSingle();
        return res.json({ ok: true, duplicate: true, result: duplicate ? toQuizResult(duplicate) : null });
      }
      throw insertError;
    }

    const xpTotal = settings.quizComplete + (settings.correctAnswer * correctAnswers) + (perfect ? settings.perfectQuizBonus : 0);
    const award = await awardXp(db, req.user.id, `quiz:${quiz.id}:${attemptId}`, xpTotal, {
      quizId: quiz.id,
      quizTitle: textOf(quiz.title),
      correctAnswers,
      perfect
    });

    // Track course-level activity for quizzes belonging to a course (directly or through a section).
    let courseId = quiz.courseId;
    if (!courseId) {
      const { data: section } = await db
        .from('sections')
        .select('course_id')
        .contains('quiz_ids', [quiz.id])
        .maybeSingle();
      courseId = section?.course_id || null;
    }

    if (courseId) {
      const { data: progressRow } = await db
        .from('course_progress')
        .select('*')
        .eq('user_id', req.user.id)
        .eq('course_id', courseId)
        .maybeSingle();
      if (progressRow) {
        const completedQuizzes = new Set((progressRow.completed_quizzes || []).map(String));
        completedQuizzes.add(String(quiz.id));
        await db
          .from('course_progress')
          .update({ completed_quizzes: [...completedQuizzes], updated_at: now })
          .eq('id', progressRow.id);
      } else {
        await db.from('course_progress').insert({
          user_id: req.user.id,
          course_id: courseId,
          completed_resources: [],
          completed_quizzes: [quiz.id],
          completed: false
        });
      }
    }

    await db
      .from('quiz_results')
      .update({ xp_awarded: award?.points || 0, course_id: courseId || null })
      .eq('id', inserted.id);

    const stats = await refreshUserStats(db, req.user.id);
    if (courseId) {
      const { data: courseRow } = await db.from('courses').select('title').eq('id', courseId).maybeSingle();
      await evaluateCourseCompletion(db, req.user.id, courseId, textOf(courseRow?.title));
    }
    const { data: userRow } = await db.from('users').select('xp').eq('id', req.user.id).maybeSingle();
    await grantAchievements(db, req.user.id, {
      totalXp: userRow?.xp || 0,
      level: levelForXp(userRow?.xp || 0).level,
      quizCount: stats.quizzes,
      perfect
    });

    res.json({
      ok: true,
      result: {
        id: inserted.id,
        score,
        maxScore,
        percentage,
        passed,
        correctAnswers,
        questionCount: questions.length,
        xpAwarded: award?.points || 0,
        timeTaken: completionSeconds,
        answers: review
      }
    });
  } catch (error) {
    next(error);
  }
});

router.get('/courses', async (_req, res, next) => {
  try {
    const db = getDatabase();
    const { data, error } = await db
      .from('courses')
      .select('*')
      .eq('is_published', true)
      .neq('status', 'draft')
      .order('order_num', { ascending: true })
      .order('created_at', { ascending: false });
    if (error) throw error;

    const courses = (data || []).map(toCourse);
    const ids = courses.map((course) => course.id);

    const sectionMap = new Map();
    const quizMap = new Map();
    if (ids.length) {
      const { data: sections } = await db
        .from('sections')
        .select('course_id')
        .in('course_id', ids)
        .eq('is_published', true);
      for (const section of sections || []) {
        sectionMap.set(section.course_id, (sectionMap.get(section.course_id) || 0) + 1);
      }

      const { data: quizzes } = await db
        .from('quizzes')
        .select('course_id')
        .in('course_id', ids)
        .eq('is_active', true);
      for (const quiz of quizzes || []) {
        quizMap.set(quiz.course_id, (quizMap.get(quiz.course_id) || 0) + 1);
      }
    }

    res.json({
      ok: true,
      courses: courses.map((course) => ({
        ...course,
        sectionCount: sectionMap.get(course.id) || 0,
        quizCount: quizMap.get(course.id) || 0
      }))
    });
  } catch (error) {
    next(error);
  }
});

router.get('/courses/:slug', optionalAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { data: courseRow, error } = await db
      .from('courses')
      .select('*')
      .eq('slug', req.params.slug)
      .maybeSingle();
    if (error) throw error;
    if (!courseRow) return errorJson(res, 404, 'NOT_FOUND', 'Cours non trouvé.');
    const course = toCourse(courseRow);
    if (!isPublishedCourse(course) && !req.user?.isAdmin) return errorJson(res, 404, 'NOT_FOUND', 'Cours non trouvé.');

    const { data: sectionRows, error: sectionsError } = await db
      .from('sections')
      .select('*')
      .eq('course_id', course.id)
      .eq('is_published', true)
      .order('order_num', { ascending: true });
    if (sectionsError) throw sectionsError;
    const sections = (sectionRows || []).map(toSection);

    const sectionIds = sections.map((section) => section.id);
    let resources = [];
    if (sectionIds.length) {
      const { data: resourceRows, error: resourcesError } = await db
        .from('resources')
        .select('*')
        .in('section_id', sectionIds)
        .eq('is_published', true)
        .order('order_num', { ascending: true });
      if (resourcesError) throw resourcesError;
      resources = (resourceRows || []).map(toResource);
    }

    const sectionQuizIds = sections.flatMap((section) => section.quizIds || []);
    const quizFilter = new Set([...sectionQuizIds, course.id]);
    const { data: directCourseQuizzes } = await db
      .from('quizzes')
      .select('*')
      .eq('course_id', course.id)
      .eq('is_active', true)
      .order('order_num', { ascending: true });
    const { data: linkedQuizzes } = sectionQuizIds.length
      ? await db.from('quizzes').select('*').in('id', sectionQuizIds).eq('is_active', true).order('order_num', { ascending: true })
      : { data: [] };

    const quizById = new Map();
    for (const row of [...(directCourseQuizzes || []), ...(linkedQuizzes || [])]) quizById.set(row.id, toQuiz(row));
    const quizzes = [...quizById.values()];

    let progress = null;
    if (req.user) {
      const { data: progressRow } = await db
        .from('course_progress')
        .select('*')
        .eq('user_id', req.user.id)
        .eq('course_id', course.id)
        .maybeSingle();
      progress = toProgress(progressRow);
    }

    const resourceMap = new Map();
    for (const resource of resources) {
      if (!resourceMap.has(resource.sectionId)) resourceMap.set(resource.sectionId, []);
      resourceMap.get(resource.sectionId).push(resource);
    }

    res.json({
      ok: true,
      course,
      sections: sections.map((section) => ({
        ...section,
        resourceCount: (resourceMap.get(section.id) || []).length,
        resources: resourceMap.get(section.id) || []
      })),
      quizzes: quizzes.map((quiz) => ({
        id: quiz.id,
        slug: quiz.slug,
        title: quiz.title,
        description: quiz.description,
        difficulty: quiz.difficulty,
        timeLimitMinutes: quiz.timeLimitMinutes,
        passingScore: quiz.passingScore,
        totalPoints: quiz.totalPoints
      })),
      progress: progress ? {
        completed: progress.completed === true,
        completedResources: (progress.completedResources || []).map(String),
        completedQuizzes: (progress.completedQuizzes || []).map(String)
      } : { completed: false, completedResources: [], completedQuizzes: [] }
    });
  } catch (error) {
    next(error);
  }
});

router.post('/courses/:slug/resources/:resourceId/complete', authMiddleware, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { data: courseRow, error } = await db
      .from('courses')
      .select('*')
      .eq('slug', req.params.slug)
      .maybeSingle();
    if (error) throw error;
    if (!courseRow) return errorJson(res, 404, 'NOT_FOUND', 'Cours non trouvé.');
    const course = toCourse(courseRow);

    const resourceId = req.params.resourceId;
    const { data: resourceRow } = await db.from('resources').select('*').eq('id', resourceId).maybeSingle();
    if (!resourceRow) return errorJson(res, 404, 'NOT_FOUND', 'Ressource non trouvée.');
    const { data: sectionRow } = await db
      .from('sections')
      .select('id')
      .eq('id', resourceRow.section_id)
      .eq('course_id', course.id)
      .maybeSingle();
    if (!sectionRow) return errorJson(res, 400, 'VALIDATION_ERROR', 'Cette ressource n’appartient pas à ce cours.');

    const { data: progressRow } = await db
      .from('course_progress')
      .select('*')
      .eq('user_id', req.user.id)
      .eq('course_id', course.id)
      .maybeSingle();

    if (progressRow) {
      const completedResources = new Set((progressRow.completed_resources || []).map(String));
      completedResources.add(String(resourceId));
      await db
        .from('course_progress')
        .update({ completed_resources: [...completedResources], updated_at: new Date().toISOString() })
        .eq('id', progressRow.id);
    } else {
      await db.from('course_progress').insert({
        user_id: req.user.id,
        course_id: course.id,
        completed_resources: [resourceId],
        completed_quizzes: [],
        completed: false
      });
    }

    const evaluation = await evaluateCourseCompletion(db, req.user.id, course.id, textOf(course.title));
    res.json({ ok: true, progress: evaluation });
  } catch (error) {
    next(error);
  }
});

router.get('/sections/:slug', async (req, res, next) => {
  try {
    const db = getDatabase();
    const { data, error } = await db
      .from('sections')
      .select('*')
      .eq('slug', req.params.slug)
      .maybeSingle();
    if (error) throw error;
    if (!data) return errorJson(res, 404, 'NOT_FOUND', 'Section non trouvée.');
    const section = toSection(data);
    if (!section.isPublished) return errorJson(res, 404, 'NOT_FOUND', 'Section non trouvée.');

    const { data: resources, error: resourcesError } = await db
      .from('resources')
      .select('*')
      .eq('section_id', section.id)
      .eq('is_published', true)
      .order('order_num', { ascending: true });
    if (resourcesError) throw resourcesError;

    res.json({ ok: true, section, resources: (resources || []).map(toResource) });
  } catch (error) {
    next(error);
  }
});

router.get('/resources/:slug', async (req, res, next) => {
  try {
    const db = getDatabase();
    const { data, error } = await db
      .from('resources')
      .select('*')
      .eq('slug', req.params.slug)
      .maybeSingle();
    if (error) throw error;
    if (!data) return errorJson(res, 404, 'NOT_FOUND', 'Ressource non trouvée.');
    const resource = toResource(data);
    if (!resource.isPublished) return errorJson(res, 404, 'NOT_FOUND', 'Ressource non trouvée.');

    const { data: referenceRows, error: referencesError } = await db
      .from('course_references')
      .select('*')
      .eq('resource_id', resource.id)
      .eq('is_active', true)
      .order('order_num', { ascending: true });
    if (referencesError) throw referencesError;

    res.json({ ok: true, resource, references: (referenceRows || []).map(toReference) });
  } catch (error) {
    next(error);
  }
});

router.get('/search', async (req, res, next) => {
  try {
    const db = getDatabase();
    const query = String(req.query.q || '').trim();
    if (!query) return res.json({ ok: true, results: [], query: '', total: 0, page: 1, pages: 0 });

    const parsedLimit = Number.parseInt(req.query.limit, 10);
    const limitNum = Number.isFinite(parsedLimit) && parsedLimit > 0 ? Math.min(parsedLimit, 25) : 10;
    const parsedPage = Number.parseInt(req.query.page, 10);
    const pageNum = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
    const typeFilter = req.query.type || '';
    const needle = query.toLowerCase();
    const matches = (fields) => fields.some((field) => String(field || '').toLowerCase().includes(needle));

    const collect = async (table, type, filterBuilder) => {
      let q = db.from(table).select('*');
      q = filterBuilder(q);
      const { data, error } = await q.limit(500);
      if (error) throw error;
      return (data || [])
        .filter((row) => matches([textOf(row.title), textOf(row.description), row.slug]))
        .map((row) => ({
          id: row.id,
          slug: row.slug,
          type,
          title: textOf(row.title) || row.slug,
          subtitle: String(textOf(row.description) || '').slice(0, 120),
          ...(type === 'course' ? { thumbnail: row.thumbnail || row.image_url || '' } : {}),
          ...(type === 'quiz' ? { difficulty: row.difficulty } : {})
        }));
    };

    const collectors = {
      page: () => collect('pages', 'page', (q) => q.eq('is_published', true)),
      quiz: () => collect('quizzes', 'quiz', (q) => q.eq('is_active', true).neq('status', 'draft')),
      course: () => collect('courses', 'course', (q) => q.eq('is_published', true).neq('status', 'draft'))
    };

    const selected = typeFilter && collectors[typeFilter] ? [typeFilter] : Object.keys(collectors);
    const groups = await Promise.all(selected.map((type) => collectors[type](type)));
    const results = groups.flat();
    const total = results.length;
    const start = (pageNum - 1) * limitNum;

    res.json({
      ok: true,
      results: results.slice(start, start + limitNum),
      query,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum)
    });
  } catch (error) {
    next(error);
  }
});

router.get('/references', async (req, res, next) => {
  try {
    const db = getDatabase();
    const { resourceId } = req.query;
    let query = db.from('course_references').select('*').eq('is_active', true);
    if (resourceId) query = query.eq('resource_id', resourceId);
    const { data, error } = await query.order('order_num', { ascending: true });
    if (error) throw error;
    res.json({ ok: true, references: (data || []).map(toReference) });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
