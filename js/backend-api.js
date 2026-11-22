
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
      body: JSON.stringify({
        sessionId: getSessionId(),
        ...payload
      })
    });

    if (!response.ok) {
      console.warn(`Learning data was not saved (${response.status}).`);
      return null;
    }

    return await response.json();

  } catch (error) {
    console.info(
      'Backend unavailable; learning data was not sent.',
      error.message
    );
    return null;
  }
}

export function trackSectionView(section) {
  return send('events', {
    eventType: 'section_view',
    section
  });
}

export function trackQuizResult(score, total) {
  return send('quiz-results', {
    score,
    total,
    percentage: total
      ? Math.round((score / total) * 100)
      : 0
  });
}
