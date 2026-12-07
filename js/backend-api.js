import './api-config.js';

const API_BASE = String(window.INSIDE_API_BASE || '').replace(/\/$/, '');
const SESSION_KEY = 'insideComputerSessionId';

function getSessionId() {
  let id = sessionStorage.getItem(SESSION_KEY);
  if (!id) {
    id = globalThis.crypto?.randomUUID
      ? crypto.randomUUID()
      : `session-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
    sessionStorage.setItem(SESSION_KEY, id);
  }
  return id;
}

async function send(path, payload) {
  if (!API_BASE) return null;
  try {
    const response = await fetch(`${API_BASE}/api/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: getSessionId(), ...payload })
    });
    if (!response.ok) {
      console.warn(`Learning data was not saved (${response.status}).`);
      return null;
    }
    return await response.json();
  } catch (error) {
    console.info('Backend unavailable; learning data was not sent.', error.message);
    return null;
  }
}

export function trackSectionView(section) {
  return send('events', { eventType: 'section_view', section });
}

export function trackQuizResult(score, total) {
  return send('quiz-results', {
    score,
    total,
    percentage: total ? Math.round((score / total) * 100) : 0
  });
}

/* ------------------------------------------------------------------ */
/* Auth helpers (HTTP-only cookies, same-origin credentials included) */
/* ------------------------------------------------------------------ */

async function apiFetch(path, { method = 'GET', body, headers = {} } = {}) {
  if (!API_BASE) throw new Error('API base not configured.');
  const init = {
    method,
    headers: { 'Accept': 'application/json', ...headers },
    credentials: 'include'
  };
  if (body instanceof FormData) {
    init.body = body;
  } else if (body) {
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  const response = await fetch(`${API_BASE}/api/${path}`, init);
  let data;
  try { data = await response.json(); } catch (_) { data = {}; }
  if (!response.ok) {
    const err = new Error(data.error || `HTTP ${response.status}`);
    err.code = data.code;
    err.status = response.status;
    err.data = data;
    throw err;
  }
  return data;
}

export function authRegister(email, password, name) {
  return apiFetch('auth/register', { method: 'POST', body: { email, password, name } });
}

export function authLogin(email, password) {
  return apiFetch('auth/login', { method: 'POST', body: { email, password } });
}

export function authLogout() {
  return apiFetch('auth/logout', { method: 'POST' });
}

export function authMe() {
  return apiFetch('auth/me', { method: 'GET' });
}

export function authUpdateProfile(updates) {
  return apiFetch('auth/profile', { method: 'PUT', body: updates });
}

export function authUpdatePassword({ currentPassword, newPassword }) {
  return apiFetch('auth/password', { method: 'PUT', body: { currentPassword, newPassword } });
}

/* ------------------------------------------------------------------ */
/* Search                                                             */
/* ------------------------------------------------------------------ */

export function searchResources(q, { limit = 10, page, type } = {}) {
  if (!API_BASE) return Promise.resolve({ ok: true, results: [], query: q || '' });
  const url = new URL(`${API_BASE}/api/search`);
  url.searchParams.set('q', q);
  url.searchParams.set('limit', String(limit));
  if (page) url.searchParams.set('page', String(page));
  if (type && type !== 'all') url.searchParams.set('type', type);
  return fetch(url, { credentials: 'include' }).then(async (response) => {
    let data;
    try { data = await response.json(); } catch (_) { data = {}; }
    if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);
    return data;
  });
}

/* ------------------------------------------------------------------ */
/* Admin API wrappers                                                 */
/* ------------------------------------------------------------------ */

function jsonResp(response) {
  return response.json().then(data => {
    if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);
    return data;
  });
}

function adminPath(path) { return 'admin/' + path; }

export function adminGetUsers({ page = 1, limit = 20, search, status } = {}) {
  const url = new URL(`${API_BASE}/api/${adminPath('users')}`);
  url.searchParams.set('page', String(page));
  url.searchParams.set('limit', String(limit));
  if (search) url.searchParams.set('search', search);
  if (status) url.searchParams.set('status', status);
  return fetch(url, { credentials: 'include' }).then(jsonResp);
}

export function adminCreateUser(body) { return apiFetch(adminPath('users'), { method: 'POST', body }); }
export function adminGetUser(id) { return apiFetch(adminPath('users/' + id)); }
export function adminGetUserDetails(id) { return apiFetch(adminPath('users/' + id + '/details')); }
export function adminUpdateUser(id, body) { return apiFetch(adminPath('users/' + id), { method: 'PUT', body }); }
export function adminDeleteUser(id) { return apiFetch(adminPath('users/' + id), { method: 'DELETE' }); }
export function adminUpdateUserRole(id, isAdmin) { return apiFetch(adminPath('users/' + id + '/role'), { method: 'PUT', body: { isAdmin } }); }
export function adminUpdateUserStatus(id, suspended) { return apiFetch(adminPath('users/' + id + '/status'), { method: 'PUT', body: { suspended } }); }

export function adminGetCategories() { return apiFetch(adminPath('categories')); }
export function adminCreateCategory(body) { return apiFetch(adminPath('categories'), { method: 'POST', body }); }
export function adminUpdateCategory(id, body) { return apiFetch(adminPath('categories/' + id), { method: 'PUT', body }); }
export function adminDeleteCategory(id) { return apiFetch(adminPath('categories/' + id), { method: 'DELETE' }); }

export function adminGetQuizzes({ page = 1, limit = 50, categoryId, courseId, isActive, search } = {}) {
  const url = new URL(`${API_BASE}/api/${adminPath('quizzes')}`);
  url.searchParams.set('page', String(page));
  url.searchParams.set('limit', String(limit));
  if (categoryId) url.searchParams.set('categoryId', categoryId);
  if (courseId) url.searchParams.set('courseId', courseId);
  if (isActive !== undefined) url.searchParams.set('isActive', String(isActive));
  if (search) url.searchParams.set('search', search);
  return fetch(url, { credentials: 'include' }).then(jsonResp);
}
export function adminCreateQuiz(body) { return apiFetch(adminPath('quizzes'), { method: 'POST', body }); }
export function adminUpdateQuiz(id, body) { return apiFetch(adminPath('quizzes/' + id), { method: 'PUT', body }); }
export function adminDeleteQuiz(id) { return apiFetch(adminPath('quizzes/' + id), { method: 'DELETE' }); }

export function adminGetQuestions(quizId) { return apiFetch(adminPath('quizzes/' + quizId + '/questions')); }
export function adminCreateQuestion(quizId, body) { return apiFetch(adminPath('quizzes/' + quizId + '/questions'), { method: 'POST', body }); }
export function adminUpdateQuestion(id, body) { return apiFetch(adminPath('questions/' + id), { method: 'PUT', body }); }
export function adminDeleteQuestion(id) { return apiFetch(adminPath('questions/' + id), { method: 'DELETE' }); }

export function adminGetCourses() { return apiFetch(adminPath('courses')); }
export function adminCreateCourse(body) { return apiFetch(adminPath('courses'), { method: 'POST', body }); }
export function adminUpdateCourse(id, body) { return apiFetch(adminPath('courses/' + id), { method: 'PUT', body }); }
export function adminDeleteCourse(id) { return apiFetch(adminPath('courses/' + id), { method: 'DELETE' }); }

export function adminGetSections({ courseId } = {}) {
  const url = new URL(`${API_BASE}/api/${adminPath('sections')}`);
  if (courseId) url.searchParams.set('courseId', courseId);
  return fetch(url, { credentials: 'include' }).then(jsonResp);
}
export function adminCreateSection(body) { return apiFetch(adminPath('sections'), { method: 'POST', body }); }
export function adminUpdateSection(id, body) { return apiFetch(adminPath('sections/' + id), { method: 'PUT', body }); }
export function adminDeleteSection(id) { return apiFetch(adminPath('sections/' + id), { method: 'DELETE' }); }

export function adminGetResources({ sectionId, type, page = 1, limit = 50, search } = {}) {
  const url = new URL(`${API_BASE}/api/${adminPath('resources')}`);
  if (sectionId) url.searchParams.set('sectionId', sectionId);
  if (type) url.searchParams.set('type', type);
  if (search) url.searchParams.set('search', search);
  url.searchParams.set('page', String(page));
  url.searchParams.set('limit', String(limit));
  return fetch(url, { credentials: 'include' }).then(jsonResp);
}
export function adminCreateResource(body) { return apiFetch(adminPath('resources'), { method: 'POST', body }); }
export function adminUpdateResource(id, body) { return apiFetch(adminPath('resources/' + id), { method: 'PUT', body }); }
export function adminDeleteResource(id) { return apiFetch(adminPath('resources/' + id), { method: 'DELETE' }); }

export function adminGetReferences({ resourceId, page = 1, limit = 50 } = {}) {
  const url = new URL(`${API_BASE}/api/${adminPath('references')}`);
  if (resourceId) url.searchParams.set('resourceId', resourceId);
  url.searchParams.set('page', String(page));
  url.searchParams.set('limit', String(limit));
  return fetch(url, { credentials: 'include' }).then(jsonResp);
}
export function adminCreateReference(body) { return apiFetch(adminPath('references'), { method: 'POST', body }); }
export function adminUpdateReference(id, body) { return apiFetch(adminPath('references/' + id), { method: 'PUT', body }); }
export function adminDeleteReference(id) { return apiFetch(adminPath('references/' + id), { method: 'DELETE' }); }

export function adminGetQuizStats({ days = 30, quizId } = {}) {
  const url = new URL(`${API_BASE}/api/${adminPath('stats/quiz')}`);
  url.searchParams.set('days', String(days));
  if (quizId) url.searchParams.set('quizId', quizId);
  return fetch(url, { credentials: 'include' }).then(jsonResp);
}
export function adminGetUserStats({ days = 30 } = {}) {
  const url = new URL(`${API_BASE}/api/${adminPath('stats/users')}`);
  url.searchParams.set('days', String(days));
  return fetch(url, { credentials: 'include' }).then(jsonResp);
}


/* ------------------------------------------------------------------ */
/* Admin: overview, results, rankings, settings                       */
/* ------------------------------------------------------------------ */

export function adminGetOverview() { return apiFetch(adminPath('overview')); }

export function adminGetResults({ page = 1, limit = 20, search, quizId, passed, from, to } = {}) {
  const url = new URL(`${API_BASE}/api/${adminPath('results')}`);
  url.searchParams.set('page', String(page));
  url.searchParams.set('limit', String(limit));
  if (search) url.searchParams.set('search', search);
  if (quizId) url.searchParams.set('quizId', quizId);
  if (passed !== undefined && passed !== '') url.searchParams.set('passed', String(passed));
  if (from) url.searchParams.set('from', from);
  if (to) url.searchParams.set('to', to);
  return fetch(url, { credentials: 'include' }).then(jsonResp);
}

export function adminGetResult(id) { return apiFetch(adminPath('results/' + id)); }

export function adminGetRankings({ page = 1, limit = 20, search, status } = {}) {
  const url = new URL(`${API_BASE}/api/${adminPath('rankings')}`);
  url.searchParams.set('page', String(page));
  url.searchParams.set('limit', String(limit));
  if (search) url.searchParams.set('search', search);
  if (status) url.searchParams.set('status', status);
  return fetch(url, { credentials: 'include' }).then(jsonResp);
}

export function adminGetGamificationSettings() { return apiFetch(adminPath('settings/gamification')); }
export function adminUpdateGamificationSettings(body) { return apiFetch(adminPath('settings/gamification'), { method: 'PUT', body }); }

/* ------------------------------------------------------------------ */
/* Public catalogue, quiz, leaderboard and student profile            */
/* ------------------------------------------------------------------ */

export function getCategories() { return apiFetch('categories'); }

export function getCourses() { return apiFetch('courses'); }

export function getCourse(slug) { return apiFetch('courses/' + encodeURIComponent(slug)); }

export function getCourseResources(slug) { return apiFetch('courses/' + encodeURIComponent(slug)); }

export function getQuizzes({ categoryId, difficulty, q } = {}) {
  const params = new URLSearchParams();
  if (categoryId) params.set('categoryId', categoryId);
  if (difficulty) params.set('difficulty', difficulty);
  if (q) params.set('q', q);
  const suffix = params.toString() ? `?${params.toString()}` : '';
  return apiFetch('quizzes' + suffix);
}

export function getQuiz(slug) { return apiFetch('quizzes/' + encodeURIComponent(slug)); }
export function getQuizQuestions(slug) { return apiFetch('quizzes/' + encodeURIComponent(slug) + '/questions'); }
export function submitQuizAttempt(slug, body) { return apiFetch('quizzes/' + encodeURIComponent(slug) + '/submit', { method: 'POST', body }); }

export function completeResource(courseSlug, resourceId) {
  return apiFetch(`courses/${encodeURIComponent(courseSlug)}/resources/${encodeURIComponent(resourceId)}/complete`, { method: 'POST' });
}

export function getSection(slug) { return apiFetch('sections/' + encodeURIComponent(slug)); }
export function getResource(slug) { return apiFetch('resources/' + encodeURIComponent(slug)); }
export function getReferences(options = {}) {
  const resourceId = typeof options === 'string' ? options : options?.resourceId;
  const suffix = resourceId ? `?resourceId=${encodeURIComponent(resourceId)}` : '';
  return apiFetch('references' + suffix);
}

export function getLeaderboard({ page = 1, limit = 10 } = {}) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  return apiFetch('leaderboard?' + params.toString());
}

export function getStudentProfile() { return apiFetch('student/profile'); }
export function getStudentResult(id) { return apiFetch('student/results/' + encodeURIComponent(id)); }

export async function uploadAvatar(file) {
  const form = new FormData();
  form.append('avatar', file);
  return apiFetch('files/avatar', { method: 'POST', body: form });
}

export async function uploadFile(file, { kind = 'image' } = {}) {
  const form = new FormData();
  form.append('file', file);
  form.append('kind', kind);
  return apiFetch('files/upload', { method: 'POST', body: form });
}
