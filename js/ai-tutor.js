import './api-config.js';

const API_BASE = String(window.INSIDE_API_BASE || '').replace(/\/+$/, '');
const ENDPOINT = `${API_BASE}/api/ai/chat`;

const MAX_INPUT = 1500;
const MAX_HISTORY = 12;
const MAX_REQUEST_CHARS = 7000;
const REQUEST_TIMEOUT_MS = 45000;

const HISTORY_KEY = 'insideAiTutorHistoryV1';
const LANGUAGE_KEY = 'insideAiTutorLanguageV1';

const STRINGS = {
  fr: {
    launcher: 'Tuteur IA',
    title: 'Tuteur IA',
    subtitle: 'Assistant pédagogique du cours',
    open: 'Ouvrir le tuteur IA',
    close: 'Fermer le tuteur IA',
    welcomeKicker: 'Assistant pédagogique',
    welcomeTitle: 'Bonjour, je suis votre tuteur IA.',
    welcomeBody:
      'Je connais le contenu de ce parcours : composants de l’ordinateur, circulation des données, binaire, images et vidéo. Posez une question ou lancez un petit quiz.',
    suggestionsLabel: 'Questions suggérées',
    suggestions: [
      'Explique-moi le processeur.',
      'Comment fonctionne le système binaire ?',
      'Explique les pixels avec un exemple.',
      'Fais-moi un petit quiz.'
    ],
    placeholder: 'Posez votre question…',
    send: 'Envoyer la question',
    clear: 'Effacer la conversation',
    clearShort: 'Effacer',
    thinking: 'L’assistant réfléchit…',
    replyReady: 'Nouvelle réponse du tuteur.',
    errorTitle: 'Un problème est survenu',
    retry: 'Réessayer',
    hint: 'Entrée pour envoyer · Maj+Entrée pour un retour à la ligne',
    note: 'Réponses générées par IA · vérifiez avec le cours.',
    cleared: 'Conversation effacée.',
    you: 'Vous',
    assistant: 'Tuteur IA',
    errors: {
      network: 'Impossible de joindre le serveur. Vérifiez que le backend est démarré (npm run dev dans backend/) et que l’adresse du site est autorisée (FRONTEND_ORIGIN).',
      timeout: 'L’assistant met trop de temps à répondre. Réessayez.',
      missing: 'L’assistant n’est pas encore configuré : la clé GEMINI_API_KEY (ou AI_API_KEY) est absente du fichier backend/.env.',
      rate: 'Trop de questions envoyées. Patientez une minute puis réessayez.',
      auth: 'La clé API de l’assistant est invalide. Vérifiez GEMINI_API_KEY (ou AI_API_KEY) dans backend/.env.',
      invalid: 'Votre message n’a pas pu être envoyé. Vérifiez sa longueur et réessayez.',
      empty: 'Le serveur a renvoyé une réponse vide. Réessayez.',
      generic: 'Une erreur est survenue. Réessayez dans un instant.'
    },
    invalidEmpty: 'Écrivez une question avant d’envoyer.',
    charCounter: (length) => `${length} / ${MAX_INPUT}`
  },
  ar: {
    launcher: 'المعلّم الذكي',
    title: 'المعلّم الذكي',
    subtitle: 'مساعد تعليمي للدرس',
    open: 'افتح المعلّم الذكي',
    close: 'أغلق المعلّم الذكي',
    welcomeKicker: 'مساعد تعليمي',
    welcomeTitle: 'مرحبًا، أنا معلّمك الذكي.',
    welcomeBody:
      'أعرف محتوى هذا المسار: مكوّنات الحاسوب، مرور البيانات، النظام الثنائي، الصور والفيديو. اطرح سؤالًا أو اطلب اختبارًا قصيرًا.',
    suggestionsLabel: 'أسئلة مقترحة',
    suggestions: [
      'اشرح لي المعالج.',
      'كيف يعمل النظام الثنائي؟',
      'اشرح البكسلات مع مثال.',
      'أعطني اختبارًا قصيرًا.'
    ],
    placeholder: 'اكتب سؤالك…',
    send: 'إرسال السؤال',
    clear: 'مسح المحادثة',
    clearShort: 'مسح',
    thinking: 'المساعد يفكّر…',
    replyReady: 'ردّ جديد من المعلّم.',
    errorTitle: 'حدث خطأ',
    retry: 'إعادة المحاولة',
    hint: 'Enter للإرسال · Shift+Enter لسطر جديد',
    note: 'إجابات مولّدة بالذكاء الاصطناعي · تحقّق من الدرس.',
    cleared: 'تم مسح المحادثة.',
    you: 'أنت',
    assistant: 'المعلّم الذكي',
    errors: {
      network: 'تعذّر الاتصال بالخادم. تأكّد من تشغيل الواجهة الخلفية ومن السماح بعنوان الموقع في FRONTEND_ORIGIN.',
      timeout: 'تأخّر المساعد في الرد. أعد المحاولة.',
      missing: 'المساعد غير مُهيَّأ بعد: مفتاح GEMINI_API_KEY (أو AI_API_KEY) غير موجود في الملف backend/.env.',
      rate: 'أرسلت أسئلة كثيرة. انتظر دقيقة ثم أعد المحاولة.',
      auth: 'مفتاح واجهة الذكاء الاصطناعي غير صالح. تحقّق من GEMINI_API_KEY (أو AI_API_KEY).',
      invalid: 'تعذّر إرسال رسالتك. تحقّق من طولها ثم أعد المحاولة.',
      empty: 'أعاد الخادم ردًّا فارغًا. أعد المحاولة.',
      generic: 'حدث خطأ. أعد المحاولة بعد قليل.'
    },
    invalidEmpty: 'اكتب سؤالًا قبل الإرسال.',
    charCounter: (length) => `${length} / ${MAX_INPUT}`
  }
};

const ICONS = {
  chat: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4.5 6.8c0-1.2 1-2.2 2.2-2.2h10.6c1.2 0 2.2 1 2.2 2.2v7.1c0 1.2-1 2.2-2.2 2.2h-5.2l-4.6 3.4c-.4.3-1 .05-1-.45v-2.95c-1-.1-1.8-.95-1.8-2V6.8Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M8.5 9.4h7M8.5 12.6h4.6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  spark: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="5.5" y="5.5" width="13" height="13" rx="3" stroke="currentColor" stroke-width="1.5"/><rect x="9.4" y="9.4" width="5.2" height="5.2" rx="1.1" fill="currentColor"/><path d="M8.6 2.7v2.3M12 2.7v2.3M15.4 2.7v2.3M8.6 19v2.3M12 19v2.3M15.4 19v2.3M2.7 8.6h2.3M2.7 12h2.3M2.7 15.4h2.3M19 8.6h2.3M19 12h2.3M19 15.4h2.3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 7h14M9.5 7V5.5c0-.6.4-1 1-1h3c.6 0 1 .4 1 1V7M7 7l.8 11.1c.05.6.55 1.1 1.2 1.1h6c.65 0 1.15-.5 1.2-1.1L17 7M10.2 10.5v5.2M13.8 10.5v5.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  send: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20 4 3.8 10.4c-.7.3-.7 1.3 0 1.6l6 2.3 2.3 6c.3.7 1.3.7 1.6 0L20 4Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="m20 4-9.7 10.3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  retry: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M20 4.5V9h-4.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  alert: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 8v5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="16.6" r="1" fill="currentColor"/><path d="M10.3 4.3 3.2 17a2 2 0 0 0 1.7 3h14.2a2 2 0 0 0 1.7-3L13.7 4.3a2 2 0 0 0-3.4 0Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="8.5" r="3.2" stroke="currentColor" stroke-width="1.7"/><path d="M5.5 19c.7-3 3.2-4.6 6.5-4.6s5.8 1.6 6.5 4.6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>'
};


const state = {
  open: false,
  sending: false,
  lang: 'fr',
  history: [],
  error: null,
  controller: null,
  timedOut: false,
  discard: false
};

let root;
let launcher;
let panel;
let messagesEl;
let textarea;
let sendBtn;
let counterEl;
let langButtons;
let titleEl;
let subtitleEl;
let launcherLabel;
let hintEl;
let noteEl;
let clearBtn;
let closeBtn;


function t(key) {
  const dictionary = STRINGS[state.lang] || STRINGS.fr;
  return dictionary[key];
}

function tError(key) {
  return (STRINGS[state.lang] || STRINGS.fr).errors[key] || STRINGS.fr.errors.generic;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[character]));
}

function formatInline(value) {
  return value
    .replace(/`([^`\n]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
}

function renderMarkdown(text) {
  const lines = escapeHtml(text).split(/\r?\n/);
  let html = '';
  let listType = null;

  const closeList = () => {
    if (listType) {
      html += `</${listType}>`;
      listType = null;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      closeList();
      continue;
    }

    const bullet = /^[-•*]\s+(.*)$/.exec(line);
    const numbered = /^\d+[.)]\s+(.*)$/.exec(line);

    if (bullet || numbered) {
      const type = bullet ? 'ul' : 'ol';
      if (listType !== type) {
        closeList();
        html += `<${type}>`;
        listType = type;
      }
      html += `<li>${formatInline((bullet || numbered)[1])}</li>`;
      continue;
    }

    closeList();
    html += `<p>${formatInline(line)}</p>`;
  }

  closeList();
  return html || '<p></p>';
}

function persist() {
  try {
    sessionStorage.setItem(HISTORY_KEY, JSON.stringify(state.history));
    sessionStorage.setItem(LANGUAGE_KEY, state.lang);
  } catch (_) {
  }
}

function restore() {
  try {
    const savedLang = sessionStorage.getItem(LANGUAGE_KEY);
    if (savedLang === 'ar' || savedLang === 'fr') state.lang = savedLang;

    const raw = sessionStorage.getItem(HISTORY_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return;

    state.history = parsed
      .filter((message) => message
        && (message.role === 'user' || message.role === 'assistant')
        && typeof message.content === 'string'
        && message.content.trim())
      .slice(-30)
      .map((message) => ({ role: message.role, content: message.content.slice(0, 4000) }));
  } catch (_) {
    state.history = [];
  }
}

function scrollToBottom() {
  window.requestAnimationFrame(() => {
    if (messagesEl) messagesEl.scrollTop = messagesEl.scrollHeight;
  });
}

function announce(message) {
  let live = root?.querySelector('[data-ai-announcer]');
  if (!live) {
    live = document.createElement('p');
    live.className = 'sr-only';
    live.setAttribute('data-ai-announcer', '');
    live.setAttribute('aria-live', 'polite');
    root?.appendChild(live);
  }
  live.textContent = '';
  window.setTimeout(() => { live.textContent = message; }, 40);
}


function messageRow(message) {
  const isUser = message.role === 'user';
  const row = document.createElement('div');
  row.className = `ai-msg ai-msg--${isUser ? 'user' : 'assistant'}`;
  row.innerHTML = `
    <span class="ai-msg__avatar" aria-hidden="true">${isUser ? ICONS.user : ICONS.spark}</span>
    <div class="ai-msg__bubble" dir="auto">${renderMarkdown(message.content)}</div>
  `;
  return row;
}

function welcomeBlock() {
  const wrapper = document.createElement('div');
  wrapper.className = 'ai-tutor__welcome';
  const chips = t('suggestions')
    .map((suggestion) => `<button class="ai-tutor__chip" type="button" data-ai-suggestion="${escapeHtml(suggestion)}">${escapeHtml(suggestion)}</button>`)
    .join('');

  wrapper.innerHTML = `
    <span class="ai-tutor__welcome-kicker"><span class="signal-dot" aria-hidden="true"></span>${escapeHtml(t('welcomeKicker'))}</span>
    <h2>${escapeHtml(t('welcomeTitle'))}</h2>
    <p>${escapeHtml(t('welcomeBody'))}</p>
    <p class="ai-tutor__suggestions-label">${escapeHtml(t('suggestionsLabel'))}</p>
    <div class="ai-tutor__suggestions">${chips}</div>
  `;
  return wrapper;
}

function typingRow() {
  const row = document.createElement('div');
  row.className = 'ai-msg ai-msg--assistant';
  row.innerHTML = `
    <span class="ai-msg__avatar" aria-hidden="true">${ICONS.spark}</span>
    <div class="ai-typing">
      <span class="ai-typing__dots" aria-hidden="true"><i></i><i></i><i></i></span>
      <span>${escapeHtml(t('thinking'))}</span>
    </div>
  `;
  return row;
}

function errorBlock() {
  const wrapper = document.createElement('div');
  wrapper.className = 'ai-error';
  wrapper.setAttribute('role', 'alert');
  wrapper.innerHTML = `
    <span class="ai-error__head">${ICONS.alert}<span>${escapeHtml(t('errorTitle'))}</span></span>
    <p>${escapeHtml(state.error)}</p>
    <div class="ai-error__actions">
      <button class="ai-error__retry" type="button" data-ai-retry>${ICONS.retry}<span>${escapeHtml(t('retry'))}</span></button>
    </div>
  `;
  return wrapper;
}

function render() {
  if (!messagesEl) return;

  messagesEl.textContent = '';
  if (!state.history.length) messagesEl.appendChild(welcomeBlock());

  for (const message of state.history) {
    messagesEl.appendChild(messageRow(message));
  }

  if (state.sending) messagesEl.appendChild(typingRow());
  if (state.error) messagesEl.appendChild(errorBlock());

  messagesEl.querySelectorAll('[data-ai-suggestion]').forEach((button) => {
    button.disabled = state.sending;
    if (!button.dataset.bound) {
      button.dataset.bound = '1';
      button.addEventListener('click', () => submitValue(button.dataset.aiSuggestion));
    }
  });

  const retry = messagesEl.querySelector('[data-ai-retry]');
  if (retry) retry.addEventListener('click', retryRequest);

  messagesEl.setAttribute('aria-busy', String(state.sending));
  scrollToBottom();
}

function updateComposer() {
  if (!textarea || !sendBtn) return;
  const length = textarea.value.length;
  const empty = textarea.value.trim().length === 0;
  sendBtn.disabled = state.sending || empty;
  sendBtn.setAttribute('aria-busy', String(state.sending));
  if (counterEl) {
    counterEl.textContent = t('charCounter')(length);
    counterEl.classList.toggle('is-near', length > MAX_INPUT * 0.8);
  }
}

function applyLanguage() {
  if (!panel) return;
  panel.setAttribute('lang', state.lang);
  panel.setAttribute('dir', state.lang === 'ar' ? 'rtl' : 'ltr');

  titleEl.textContent = t('title');
  subtitleEl.textContent = t('subtitle');
  launcherLabel.textContent = t('launcher');
  launcher.setAttribute('aria-label', t('open'));
  panel.setAttribute('aria-label', t('title'));
  textarea.setAttribute('placeholder', t('placeholder'));
  textarea.setAttribute('aria-label', t('placeholder'));
  sendBtn.setAttribute('aria-label', t('send'));
  sendBtn.setAttribute('title', t('send'));
  clearBtn.setAttribute('aria-label', t('clear'));
  clearBtn.setAttribute('title', t('clear'));
  closeBtn.setAttribute('aria-label', t('close'));
  closeBtn.setAttribute('title', t('close'));
  hintEl.textContent = t('hint');
  noteEl.textContent = t('note');

  langButtons.forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.aiLang === state.lang));
  });

  render();
  updateComposer();
}


class TutorError extends Error {
  constructor(code, status) {
    super(code);
    this.name = 'TutorError';
    this.code = code;
    this.status = status;
  }
}

function requestHistory() {
  const messages = state.history
    .filter((message) => message.role === 'user' || message.role === 'assistant')
    .map((message) => ({ role: message.role, content: message.content }));

  while (messages.length > MAX_HISTORY) messages.shift();

  let total = messages.reduce((sum, message) => sum + message.content.length, 0);
  while (messages.length > 1 && total > MAX_REQUEST_CHARS) {
    total -= messages[0].content.length;
    messages.shift();
  }

  return messages;
}

function errorKeyFor(code, status) {
  if (code === 'AI_NOT_CONFIGURED') return 'missing';
  if (code === 'AI_AUTH_ERROR') return 'auth';
  if (code === 'AI_RATE_LIMITED' || code === 'AI_UPSTREAM_RATE_LIMIT') return 'rate';
  if (code === 'AI_TIMEOUT') return 'timeout';
  if (code === 'AI_UNREACHABLE') return 'network';
  if (code === 'AI_INVALID_REQUEST') return 'invalid';
  if (code === 'AI_EMPTY_RESPONSE') return 'empty';
  if (status === 0) return 'network';
  return 'generic';
}

async function fetchReply() {
  if (state.sending) return;

  state.sending = true;
  state.error = null;
  state.discard = false;
  state.timedOut = false;
  render();
  updateComposer();
  announce(t('thinking'));

  const controller = new AbortController();
  state.controller = controller;
  const timer = window.setTimeout(() => {
    state.timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);

  try {
    if (!API_BASE) throw new TutorError('AI_UNREACHABLE', 0);

    const response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: requestHistory(),
        language: state.lang
      }),
      signal: controller.signal
    });

    const data = await response.json().catch(() => null);

    if (!response.ok || !data || data.ok === false) {
      throw new TutorError(data?.code || 'AI_ERROR', response.status);
    }

    const reply = typeof data.reply === 'string' ? data.reply.trim() : '';
    if (!reply) throw new TutorError('AI_EMPTY_RESPONSE', response.status);

    state.history.push({ role: 'assistant', content: reply });
    state.error = null;
    persist();
    announce(t('replyReady'));
  } catch (error) {
    if (state.discard) return;

    if (state.timedOut || (error && error.name === 'AbortError')) {
      state.error = tError('timeout');
    } else if (error instanceof TutorError) {
      state.error = tError(errorKeyFor(error.code, error.status));
    } else {
      state.error = tError('network');
    }
  } finally {
    window.clearTimeout(timer);
    state.controller = null;
    state.sending = false;
    render();
    updateComposer();
  }
}

function submitValue(rawValue) {
  const value = String(rawValue || '').replace(/\s+$/g, '');
  if (state.sending) return;

  if (!value.trim()) {
    textarea?.focus();
    return;
  }

  if (value.length > MAX_INPUT) {
    state.error = tError('invalid');
    render();
    return;
  }

  state.history.push({ role: 'user', content: value.trim() });
  state.error = null;
  persist();

  if (textarea) {
    textarea.value = '';
    autoResize();
  }

  render();
  updateComposer();
  fetchReply();
}

function retryRequest() {
  if (state.sending) return;
  const last = state.history[state.history.length - 1];
  if (!last || last.role !== 'user') return;
  state.error = null;
  render();
  fetchReply();
}

function clearConversation() {
  if (state.controller) {
    state.discard = true;
    state.controller.abort();
    state.controller = null;
  }
  state.history = [];
  state.error = null;
  state.sending = false;
  try {
    sessionStorage.removeItem(HISTORY_KEY);
  } catch (_) {   }
  render();
  updateComposer();
  announce(t('cleared'));
  if (state.open) textarea?.focus();
}


function setOpen(open, { focus = true } = {}) {
  if (!root || !panel) return;
  state.open = Boolean(open);

  root.classList.toggle('is-open', state.open);
  launcher.setAttribute('aria-expanded', String(state.open));
  panel.setAttribute('aria-hidden', String(!state.open));
  document.body.classList.toggle('ai-tutor-open', state.open);

  if ('inert' in panel) {
    panel.inert = !state.open;
    launcher.inert = state.open;
  }
  launcher.setAttribute('aria-hidden', String(state.open));

  if (state.open) {
    render();
    scrollToBottom();
    if (focus) {
      window.requestAnimationFrame(() => textarea?.focus({ preventScroll: true }));
    }
  } else if (focus) {
    launcher.focus({ preventScroll: true });
  }
}


function autoResize() {
  if (!textarea) return;
  textarea.style.height = 'auto';
  textarea.style.height = `${Math.min(textarea.scrollHeight, 120)}px`;
}


function buildWidget() {
  root = document.createElement('div');
  root.className = 'ai-tutor';
  root.setAttribute('data-ai-tutor', '');
  root.innerHTML = `
    <button class="ai-tutor__launcher" type="button" data-ai-launcher aria-expanded="false" aria-controls="ai-tutor-panel">
      <span class="ai-tutor__launcher-icon">${ICONS.chat}</span>
      <span class="ai-tutor__launcher-label"></span>
      <span class="ai-tutor__launcher-dot" aria-hidden="true"></span>
    </button>

    <section class="ai-tutor__panel" id="ai-tutor-panel" role="dialog" aria-modal="false" aria-hidden="true" inert>
      <header class="ai-tutor__header">
        <span class="ai-tutor__mark" aria-hidden="true">${ICONS.spark}</span>
        <span class="ai-tutor__titles">
          <h2 class="ai-tutor__title" id="ai-tutor-title" data-ai-title></h2>
          <span class="ai-tutor__subtitle" data-ai-subtitle></span>
        </span>
        <span class="ai-tutor__actions">
          <span class="ai-tutor__lang" role="group" aria-label="Langue / اللغة">
            <button type="button" data-ai-lang="fr" lang="fr" aria-pressed="true">FR</button>
            <button type="button" data-ai-lang="ar" lang="ar" aria-pressed="false">ع</button>
          </span>
          <button class="ai-tutor__icon-btn" type="button" data-ai-clear></button>
          <button class="ai-tutor__icon-btn" type="button" data-ai-close>${ICONS.close}</button>
        </span>
      </header>

      <div class="ai-tutor__body">
        <div class="ai-tutor__messages" data-ai-messages role="log" aria-label="Conversation"></div>
      </div>

      <div class="ai-tutor__composer">
        <div class="ai-tutor__input-row">
          <textarea class="ai-tutor__input" data-ai-input rows="1" maxlength="${MAX_INPUT}" enterkeyhint="send" autocomplete="off"></textarea>
          <button class="ai-tutor__send" type="button" data-ai-send>${ICONS.send}</button>
        </div>
        <div class="ai-tutor__meta">
          <span class="ai-tutor__hint" data-ai-hint></span>
          <span class="ai-tutor__counter" data-ai-counter aria-live="polite"></span>
        </div>
        <p class="ai-tutor__note" data-ai-note></p>
      </div>
    </section>
  `;

  document.body.appendChild(root);

  launcher = root.querySelector('[data-ai-launcher]');
  panel = root.querySelector('.ai-tutor__panel');
  messagesEl = root.querySelector('[data-ai-messages]');
  textarea = root.querySelector('[data-ai-input]');
  sendBtn = root.querySelector('[data-ai-send]');
  counterEl = root.querySelector('[data-ai-counter]');
  langButtons = Array.from(root.querySelectorAll('[data-ai-lang]'));
  titleEl = root.querySelector('[data-ai-title]');
  subtitleEl = root.querySelector('[data-ai-subtitle]');
  launcherLabel = root.querySelector('.ai-tutor__launcher-label');
  hintEl = root.querySelector('[data-ai-hint]');
  noteEl = root.querySelector('[data-ai-note]');
  clearBtn = root.querySelector('[data-ai-clear]');
  closeBtn = root.querySelector('[data-ai-close]');
  clearBtn.innerHTML = ICONS.trash;
}

function bindEvents() {
  launcher.addEventListener('click', () => setOpen(true));
  closeBtn.addEventListener('click', () => setOpen(false));
  clearBtn.addEventListener('click', clearConversation);

  sendBtn.addEventListener('click', () => {
    if (state.sending) return;
    submitValue(textarea.value);
  });

  textarea.addEventListener('input', () => {
    updateComposer();
    autoResize();
  });

  textarea.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
    event.preventDefault();
    if (state.sending) return;
    submitValue(textarea.value);
  });

  langButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const next = button.dataset.aiLang;
      if (next !== 'ar' && next !== 'fr') return;
      if (state.lang === next) return;
      state.lang = next;
      persist();
      applyLanguage();
      textarea.focus({ preventScroll: true });
    });
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && state.open) {
      event.preventDefault();
      setOpen(false);
    }
  });

  document.addEventListener('pointerdown', (event) => {
    if (!state.open) return;
    if (panel.contains(event.target) || launcher.contains(event.target)) return;
    setOpen(false, { focus: false });
  });
}


export function initAiTutor() {
  if (typeof document === 'undefined') return null;
  if (document.querySelector('[data-ai-tutor]')) return null;

  restore();
  buildWidget();
  bindEvents();
  applyLanguage();
  updateComposer();

  panel.setAttribute('aria-labelledby', 'ai-tutor-title');

  return {
    open: () => setOpen(true),
    close: () => setOpen(false),
    clear: clearConversation,
    setLanguage: (language) => {
      if (language !== 'ar' && language !== 'fr') return;
      state.lang = language;
      persist();
      applyLanguage();
    }
  };
}
