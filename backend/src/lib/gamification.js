// Gamification helpers backed by Supabase/Postgres.

const DEFAULT_GAMIFICATION = {
  courseComplete: 100,
  quizComplete: 20,
  correctAnswer: 5,
  perfectQuizBonus: 30,
  passingScore: 50,
  levels: [
    { level: 1, min: 0, max: 99, name: 'Débutant' },
    { level: 2, min: 100, max: 249, name: 'Apprenti' },
    { level: 3, min: 250, max: 499, name: 'Intermédiaire' },
    { level: 4, min: 500, max: 999, name: 'Avancé' },
    { level: 5, min: 1000, max: null, name: 'Expert' }
  ]
};

const SETTINGS_KEY = 'gamification';

function toNonNegativeInt(value, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.round(n);
}

function normalizeSettings(input = {}) {
  return {
    courseComplete: toNonNegativeInt(input.courseComplete, DEFAULT_GAMIFICATION.courseComplete),
    quizComplete: toNonNegativeInt(input.quizComplete, DEFAULT_GAMIFICATION.quizComplete),
    correctAnswer: toNonNegativeInt(input.correctAnswer, DEFAULT_GAMIFICATION.correctAnswer),
    perfectQuizBonus: toNonNegativeInt(input.perfectQuizBonus, DEFAULT_GAMIFICATION.perfectQuizBonus),
    passingScore: Math.min(100, toNonNegativeInt(input.passingScore, DEFAULT_GAMIFICATION.passingScore)),
    levels: DEFAULT_GAMIFICATION.levels
  };
}

async function getGamificationSettings(db) {
  try {
    const { data, error } = await db
      .from('settings')
      .select('value')
      .eq('key', SETTINGS_KEY)
      .maybeSingle();
    if (error) throw error;
    return normalizeSettings(data?.value || {});
  } catch (_) {
    return normalizeSettings({});
  }
}

async function saveGamificationSettings(db, values) {
  const normalized = normalizeSettings(values);
  const { error } = await db
    .from('settings')
    .upsert({ key: SETTINGS_KEY, value: normalized, updated_at: new Date().toISOString() }, { onConflict: 'key' });
  if (error) throw error;
  return normalized;
}

function levelForXp(xp, levels = DEFAULT_GAMIFICATION.levels) {
  const value = Math.max(0, Number(xp) || 0);
  const list = Array.isArray(levels) && levels.length ? levels : DEFAULT_GAMIFICATION.levels;
  for (let i = list.length - 1; i >= 0; i -= 1) {
    if (value >= list[i].min) return list[i];
  }
  return list[0];
}

function levelProgress(xp, levels = DEFAULT_GAMIFICATION.levels) {
  const current = levelForXp(xp, levels);
  if (current.max == null) {
    return { level: current.level, name: current.name, currentXp: xp, levelMin: current.min, levelMax: null, nextLevel: null, progress: 100, xpToNext: 0 };
  }
  const span = Math.max(1, current.max - current.min + 1);
  const progress = Math.max(0, Math.min(100, Math.round(((xp - current.min) / span) * 100)));
  return {
    level: current.level,
    name: current.name,
    currentXp: xp,
    levelMin: current.min,
    levelMax: current.max,
    nextLevel: current.level + 1,
    progress,
    xpToNext: Math.max(0, current.max + 1 - xp)
  };
}

/**
 * Award XP exactly once per activity key. Returns null when already awarded.
 */
async function awardXp(db, userId, activityKey, points, meta = {}) {
  const award = Math.max(0, Math.round(Number(points) || 0));
  if (!userId || !activityKey || award <= 0) return null;

  const { data: ledger, error: insertError } = await db
    .from('xp_ledger')
    .insert({ user_id: userId, activity_key: activityKey, points: award, meta })
    .select('id')
    .maybeSingle();

  if (insertError) {
    if (insertError.code === '23505' || /duplicate key/i.test(insertError.message || '')) return null;
    throw insertError;
  }

  const { data: current, error: readError } = await db
    .from('users')
    .select('xp')
    .eq('id', userId)
    .maybeSingle();
  if (readError) throw readError;

  const xp = (Number(current?.xp) || 0) + award;
  const levelInfo = levelForXp(xp);
  const now = new Date().toISOString();
  const { error: updateError } = await db
    .from('users')
    .update({ xp, level: levelInfo.level, xp_achieved_at: now, updated_at: now })
    .eq('id', userId);
  if (updateError) throw updateError;

  await grantAchievements(db, userId, { totalXp: xp, level: levelInfo.level, ...meta });
  return { xp, points: award, ledgerId: ledger?.id, level: levelInfo.level };
}

const ACHIEVEMENTS = {
  first_quiz: { title: 'Premier quiz terminé', icon: '🎯', description: 'Terminer votre premier quiz.' },
  perfect_quiz: { title: 'Sans faute', icon: '💎', description: 'Obtenir 100 % à un quiz.' },
  quiz_master: { title: 'Quiz master', icon: '🏆', description: 'Terminer 10 quiz différents.' },
  first_course: { title: 'Premier cours terminé', icon: '🎓', description: 'Terminer votre premier cours.' },
  level_3: { title: 'Niveau 3 atteint', icon: '⚡', description: 'Atteindre le niveau 3.' },
  level_5: { title: 'Niveau 5 atteint', icon: '👑', description: 'Atteindre le niveau 5.' }
};

async function grantAchievements(db, userId, meta = {}) {
  const keys = [];
  if (meta.perfect) keys.push('perfect_quiz');
  if (meta.level >= 3) keys.push('level_3');
  if (meta.level >= 5) keys.push('level_5');
  if (meta.courseCompleted) keys.push('first_course');
  if (meta.quizCount >= 1) keys.push('first_quiz');
  if (meta.quizCount >= 10) keys.push('quiz_master');
  if (!keys.length) return;

  const rows = keys.map((key) => ({
    user_id: userId,
    key,
    title: ACHIEVEMENTS[key].title,
    icon: ACHIEVEMENTS[key].icon,
    description: ACHIEVEMENTS[key].description,
    awarded_at: new Date().toISOString()
  }));

  const { error } = await db
    .from('achievements')
    .upsert(rows, { onConflict: 'user_id,key', ignoreDuplicates: true });
  if (error && error.code !== '23505') throw error;
}

async function refreshUserStats(db, userId) {
  const { data: results, error } = await db
    .from('quiz_results')
    .select('quiz_id, percentage')
    .eq('user_id', userId);
  if (error) throw error;

  const attempts = results?.length || 0;
  const quizzes = new Set((results || []).map((row) => row.quiz_id).filter(Boolean)).size;
  const averageQuizPercentage = attempts
    ? Math.round((results || []).reduce((sum, row) => sum + (Number(row.percentage) || 0), 0) / attempts)
    : 0;

  const { count: completedCourses } = await db
    .from('course_progress')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('completed', true);

  const stats = {
    quizAttempts: attempts,
    quizzesCompleted: quizzes,
    coursesCompleted: completedCourses || 0,
    averageQuizPercentage
  };

  await db
    .from('users')
    .update({
      stats,
      average_quiz_percentage: averageQuizPercentage,
      updated_at: new Date().toISOString()
    })
    .eq('id', userId);

  return { attempts, quizzes, completedCourses: completedCourses || 0, averageQuizPercentage };
}

module.exports = {
  DEFAULT_GAMIFICATION,
  SETTINGS_KEY,
  ACHIEVEMENTS,
  normalizeSettings,
  getGamificationSettings,
  saveGamificationSettings,
  levelForXp,
  levelProgress,
  awardXp,
  grantAchievements,
  refreshUserStats
};
