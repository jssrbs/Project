const express = require('express');
const { getDatabase } = require('../db');
const { authMiddleware, optionalAuth } = require('../middleware/auth');
const { getGamificationSettings, levelProgress } = require('../lib/gamification');
const {
  textOf,
  num,
  toUser,
  toCourse,
  toQuizResult,
  toProgress,
  toAchievement
} = require('../lib/mappers');

const router = express.Router();

function errorJson(res, status, code, message) {
  return res.status(status).json({ ok: false, code, error: message });
}

function publicName(user) {
  return String(user.name || 'Étudiant').slice(0, 60);
}

function publicAvatar(user) {
  return typeof user.avatarUrl === 'string' ? user.avatarUrl : '';
}

function rankSorter(a, b) {
  if ((b.xp || 0) !== (a.xp || 0)) return (b.xp || 0) - (a.xp || 0);
  if ((b.averageQuizPercentage || 0) !== (a.averageQuizPercentage || 0)) {
    return (b.averageQuizPercentage || 0) - (a.averageQuizPercentage || 0);
  }
  const aTime = a.xpAchievedAt ? new Date(a.xpAchievedAt).getTime() : Infinity;
  const bTime = b.xpAchievedAt ? new Date(b.xpAchievedAt).getTime() : Infinity;
  if (aTime !== bTime) return aTime - bTime;
  return String(a.id).localeCompare(String(b.id));
}

async function computeRanks(db) {
  const { data, error } = await db
    .from('users')
    .select('*')
    .neq('suspended', true);
  if (error) throw error;
  const users = (data || []).map(toUser);
  users.sort(rankSorter);
  return users;
}

router.get('/leaderboard', optionalAuth, async (req, res, next) => {
  try {
    const db = getDatabase();
    const requestedPage = Number.parseInt(req.query.page, 10);
    const requestedLimit = Number.parseInt(req.query.limit, 10);
    const limit = Number.isFinite(requestedLimit) && requestedLimit > 0 ? Math.min(requestedLimit, 50) : 10;
    const page = Number.isFinite(requestedPage) && requestedPage > 0 ? requestedPage : 1;

    const users = await computeRanks(db);
    const total = users.length;
    const pages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, pages);
    const start = (safePage - 1) * limit;
    const slice = users.slice(start, start + limit);

    const toEntry = (user, position) => ({
      position,
      name: publicName(user),
      avatarUrl: publicAvatar(user),
      xp: Number(user.xp) || 0,
      level: Number(user.level) || levelProgress(Number(user.xp) || 0).level,
      completedCourses: user.stats?.coursesCompleted || 0,
      completedQuizzes: user.stats?.quizzesCompleted || 0,
      averageQuizPercentage: Number(user.averageQuizPercentage) || 0
    });

    const ranking = slice.map((user, index) => toEntry(user, start + index + 1));
    const top3 = users.slice(0, 3).map((user, index) => toEntry(user, index + 1));

    const currentIndex = req.user ? users.findIndex((user) => String(user.id) === String(req.user.id)) : -1;
    const current = currentIndex >= 0 ? {
      position: currentIndex + 1,
      name: publicName(users[currentIndex]),
      avatarUrl: publicAvatar(users[currentIndex]),
      xp: Number(users[currentIndex].xp) || 0,
      level: Number(users[currentIndex].level) || 1
    } : null;

    res.json({
      ok: true,
      top3,
      ranking,
      total,
      page: safePage,
      pages,
      limit,
      current,
      tieBreaker: 'XP, puis moyenne des quiz, puis date d’obtention du score'
    });
  } catch (error) {
    next(error);
  }
});

router.get('/student/profile', authMiddleware, async (req, res, next) => {
  try {
    const db = getDatabase();
    const uid = req.user.id;

    const [
      settings,
      rankUsers,
      resultsRes,
      progressRes,
      achievementsRes,
      coursesRes,
      allCoursesRes
    ] = await Promise.all([
      getGamificationSettings(db),
      computeRanks(db),
      db.from('quiz_results').select('*').eq('user_id', uid).order('created_at', { ascending: false }).limit(100),
      db.from('course_progress').select('*').eq('user_id', uid),
      db.from('achievements').select('*').eq('user_id', uid).order('awarded_at', { ascending: false }),
      db.from('courses').select('*').eq('is_published', true),
      db.from('courses').select('*').eq('is_published', true)
    ]);

    for (const result of [resultsRes, progressRes, achievementsRes, coursesRes, allCoursesRes]) {
      if (result.error) throw result.error;
    }

    const results = (resultsRes.data || []).map(toQuizResult);
    const progressDocs = (progressRes.data || []).map(toProgress);
    const achievements = (achievementsRes.data || []).map(toAchievement);
    const courses = (coursesRes.data || []).map(toCourse);
    const allCourses = (allCoursesRes.data || []).map(toCourse);

    const courseMap = new Map(courses.map((course) => [course.id, course]));
    const progressMap = new Map(progressDocs.map((doc) => [doc.courseId, doc]));
    const rankIndex = rankUsers.findIndex((user) => String(user.id) === String(uid));
    const xp = Number(req.user.xp) || 0;
    const level = levelProgress(xp, settings.levels);

    const quizHistory = results.map((result) => {
      const course = result.courseId ? courseMap.get(result.courseId) : null;
      return {
        id: result.id,
        quizId: result.quizId || '',
        quizTitle: textOf(result.quizTitle) || 'Quiz',
        quizSlug: result.quizSlug || '',
        courseTitle: textOf(course?.title),
        score: result.score,
        maxScore: result.maxScore,
        percentage: result.percentage,
        passed: result.passed === true,
        timeTaken: result.timeTaken || 0,
        completedAt: result.completedAt || result.createdAt,
        xpAwarded: result.xpAwarded || 0
      };
    });

    const completedCourses = progressDocs
      .filter((doc) => doc.completed === true && courseMap.has(doc.courseId))
      .map((doc) => {
        const course = courseMap.get(doc.courseId);
        return {
          id: course.id,
          slug: course.slug,
          title: textOf(course.title),
          completedAt: doc.completedAt || doc.updatedAt
        };
      });

    const attemptCount = quizHistory.length;
    const averageQuizPercentage = attemptCount
      ? Math.round(quizHistory.reduce((sum, item) => sum + (Number(item.percentage) || 0), 0) / attemptCount)
      : 0;

    // Overall learning progress = completed requirements / requirements across published courses.
    let requirements = 0;
    let completedRequirements = 0;
    for (const course of allCourses) {
      const { data: sections } = await db
        .from('sections')
        .select('id, quiz_ids')
        .eq('course_id', course.id)
        .eq('is_published', true);
      const sectionIds = (sections || []).map((section) => section.id);
      const quizIds = new Set((sections || []).flatMap((section) => (section.quiz_ids || []).map(String)));

      let resourceCount = 0;
      if (sectionIds.length) {
        const { count } = await db
          .from('resources')
          .select('id', { count: 'exact', head: true })
          .in('section_id', sectionIds)
          .eq('is_published', true);
        resourceCount = count || 0;
      }

      const progress = progressMap.get(course.id);
      const doneResources = progress?.completedResources?.length || 0;
      const doneQuizzes = (progress?.completedQuizzes || []).filter((id) => quizIds.has(String(id))).length;
      requirements += resourceCount + quizIds.size;
      completedRequirements += doneResources + doneQuizzes;
    }
    const overallProgress = requirements > 0 ? Math.min(100, Math.round((completedRequirements / requirements) * 100)) : 0;

    res.json({
      ok: true,
      profile: {
        id: uid,
        name: req.user.name || req.user.email,
        email: req.user.email,
        avatarUrl: req.user.avatarUrl || '',
        role: req.user.role || 'user',
        registeredAt: req.user.createdAt,
        xp,
        level: level.level,
        levelName: level.name,
        levelProgress: level.progress,
        xpToNext: level.xpToNext,
        levelMin: level.levelMin,
        levelMax: level.levelMax,
        globalRank: rankIndex >= 0 ? rankIndex + 1 : null,
        totalStudents: rankUsers.length,
        completedQuizzes: new Set(quizHistory.map((item) => item.quizId)).size,
        averageQuizPercentage,
        overallProgress,
        achievements: achievements.map((achievement) => ({
          id: achievement.id,
          key: achievement.key,
          title: achievement.title,
          icon: achievement.icon,
          description: achievement.description,
          awardedAt: achievement.awardedAt
        })),
        quizHistory,
        completedCourses
      }
    });
  } catch (error) {
    next(error);
  }
});

router.get('/student/results/:id', authMiddleware, async (req, res, next) => {
  try {
    const db = getDatabase();
    const { data, error } = await db
      .from('quiz_results')
      .select('*')
      .eq('id', req.params.id)
      .eq('user_id', req.user.id)
      .maybeSingle();
    if (error) throw error;
    if (!data) return errorJson(res, 404, 'NOT_FOUND', 'Résultat non trouvé.');
    const result = toQuizResult(data);

    let quiz = null;
    let course = null;
    if (result.quizId) {
      const { data: quizRow } = await db
        .from('quizzes')
        .select('title, slug, description')
        .eq('id', result.quizId)
        .maybeSingle();
      quiz = quizRow;
    }
    if (result.courseId) {
      const { data: courseRow } = await db
        .from('courses')
        .select('title, slug')
        .eq('id', result.courseId)
        .maybeSingle();
      course = courseRow;
    }

    res.json({
      ok: true,
      result: {
        id: result.id,
        quizTitle: textOf(result.quizTitle) || textOf(quiz?.title) || 'Quiz',
        quizSlug: result.quizSlug || quiz?.slug || '',
        courseTitle: textOf(course?.title),
        score: result.score,
        maxScore: result.maxScore || result.total || 0,
        percentage: result.percentage,
        passed: result.passed === true,
        passingScore: result.passingScore,
        correctAnswers: result.correctAnswers,
        questionCount: result.questionCount,
        timeTaken: result.timeTaken || 0,
        completedAt: result.completedAt || result.createdAt,
        xpAwarded: result.xpAwarded || 0,
        answers: result.answers || []
      }
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
