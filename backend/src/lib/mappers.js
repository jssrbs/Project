// Row <-> API mapping helpers.
//
// Database columns are snake_case; the public API consumed by the frontend is
// camelCase. Keeping the mapping in one place avoids leaking column names and
// lets the query layer stay readable.

function textOf(value) {
  if (!value) return '';
  if (typeof value === 'string') return value;
  return value.fr || value.en || value.ar || '';
}

function json(value, fallback = {}) {
  if (value === null || value === undefined) return fallback;
  return value;
}

function num(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function bool(value, fallback = false) {
  return value === null || value === undefined ? fallback : value === true;
}

function iso(value) {
  return value || null;
}

function toUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    name: row.name || '',
    role: row.role || 'user',
    isAdmin: row.role === 'admin',
    suspended: row.suspended === true,
    lang: row.lang || 'fr',
    xp: num(row.xp),
    level: num(row.level, 1),
    avatarUrl: row.avatar_url || '',
    averageQuizPercentage: num(row.average_quiz_percentage),
    stats: json(row.stats, {}),
    settings: json(row.settings, {}),
    xpAchievedAt: iso(row.xp_achieved_at),
    lastActive: iso(row.last_active),
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at)
  };
}

function toCategory(row) {
  if (!row) return null;
  const title = json(row.title, {});
  return {
    id: row.id,
    slug: row.slug,
    title,
    name: title,
    description: json(row.description, {}),
    icon: row.icon || '📚',
    color: row.color || null,
    order: num(row.order_num),
    isActive: row.is_active !== false,
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at)
  };
}

function toCourse(row) {
  if (!row) return null;
  const difficulty = row.difficulty || row.level || 'beginner';
  return {
    id: row.id,
    slug: row.slug,
    title: json(row.title, {}),
    description: json(row.description, {}),
    content: json(row.content, {}),
    thumbnail: row.thumbnail || row.image_url || '',
    imageUrl: row.image_url || row.thumbnail || '',
    category: row.category || null,
    difficulty,
    level: row.level || difficulty,
    estimatedHours: num(row.estimated_hours),
    tags: Array.isArray(row.tags) ? row.tags : [],
    language: row.language || 'fr',
    order: num(row.order_num),
    isPublished: row.is_published !== false && row.status !== 'draft',
    status: row.status || 'published',
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at)
  };
}

function toQuiz(row) {
  if (!row) return null;
  const timeLimit = num(row.time_limit);
  return {
    id: row.id,
    categoryId: row.category_id || null,
    courseId: row.course_id || null,
    slug: row.slug,
    title: json(row.title, {}),
    description: json(row.description, {}),
    difficulty: row.difficulty || 'beginner',
    timeLimit,
    timeLimitMinutes: timeLimit,
    passingScore: num(row.passing_score, 50),
    totalPoints: num(row.total_points),
    order: num(row.order_num),
    isActive: row.is_active !== false && row.status !== 'draft',
    status: row.status || 'published',
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at)
  };
}

function toQuestion(row) {
  if (!row) return null;
  return {
    id: row.id,
    quizId: row.quiz_id,
    text: json(row.text, {}),
    type: row.type || 'qcm',
    options: Array.isArray(row.options) ? row.options : [],
    explanation: json(row.explanation, {}),
    order: num(row.order_num),
    imageUrl: row.image_url || '',
    points: num(row.points, 1),
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at)
  };
}

function toSection(row) {
  if (!row) return null;
  return {
    id: row.id,
    courseId: row.course_id,
    slug: row.slug,
    title: json(row.title, {}),
    description: json(row.description, {}),
    durationMinutes: num(row.duration_minutes),
    order: num(row.order_num),
    isPublished: row.is_published !== false,
    quizIds: Array.isArray(row.quiz_ids) ? row.quiz_ids : [],
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at)
  };
}

function toResource(row) {
  if (!row) return null;
  return {
    id: row.id,
    sectionId: row.section_id,
    slug: row.slug,
    title: json(row.title, {}),
    description: json(row.description, {}),
    type: row.type,
    content: json(row.content, {}),
    order: num(row.order_num),
    isPublished: row.is_published !== false,
    imageUrl: row.image_url || '',
    tags: Array.isArray(row.tags) ? row.tags : [],
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at)
  };
}

function toReference(row) {
  if (!row) return null;
  return {
    id: row.id,
    resourceId: row.resource_id,
    slug: row.slug,
    title: json(row.title, {}),
    type: row.type,
    url: row.url || null,
    description: json(row.description, {}),
    order: num(row.order_num),
    isActive: row.is_active !== false,
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at)
  };
}

function toPage(row) {
  if (!row) return null;
  return {
    id: row.id,
    slug: row.slug,
    title: json(row.title, {}),
    description: json(row.description, {}),
    content: Array.isArray(row.content) ? row.content : [],
    template: row.template || 'lesson',
    coverImage: row.cover_image || '',
    isPublished: row.is_published !== false,
    isDraft: row.is_draft === true,
    createdBy: row.created_by || null,
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at)
  };
}

function toQuizResult(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id || null,
    quizId: row.quiz_id || null,
    courseId: row.course_id || null,
    quizSlug: row.quiz_slug || '',
    quizTitle: json(row.quiz_title, {}),
    attemptId: row.attempt_id || null,
    answers: Array.isArray(row.answers) ? row.answers : [],
    score: num(row.score),
    maxScore: num(row.max_score),
    total: num(row.total),
    percentage: num(row.percentage),
    passed: row.passed === true,
    passingScore: num(row.passing_score, 50),
    correctAnswers: num(row.correct_answers),
    questionCount: num(row.question_count),
    timeTaken: num(row.time_taken),
    xpAwarded: num(row.xp_awarded),
    createdAt: iso(row.created_at),
    completedAt: iso(row.completed_at)
  };
}

function toProgress(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    courseId: row.course_id,
    completedResources: Array.isArray(row.completed_resources) ? row.completed_resources : [],
    completedQuizzes: Array.isArray(row.completed_quizzes) ? row.completed_quizzes : [],
    completed: row.completed === true,
    completedAt: iso(row.completed_at),
    xpAwarded: row.xp_awarded === true,
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at)
  };
}

function toAchievement(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    key: row.key,
    title: row.title || '',
    icon: row.icon || '🏅',
    description: row.description || '',
    awardedAt: iso(row.awarded_at)
  };
}

module.exports = {
  textOf,
  num,
  bool,
  toUser,
  toCategory,
  toCourse,
  toQuiz,
  toQuestion,
  toSection,
  toResource,
  toReference,
  toPage,
  toQuizResult,
  toProgress,
  toAchievement
};
