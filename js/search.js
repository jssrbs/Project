import { searchResources } from './backend-api.js?v=4';
import { navigateTo, getCurrentView } from './navigation.js';

const headerSlot = document.getElementById('search-slot-header');
const homeSlot = document.getElementById('search-slot-home');
const bar = headerSlot?.querySelector('.search-bar') || document.querySelector('.search-bar');
const input = bar?.querySelector('#search-input') || document.getElementById('search-input');
const clearBtn = bar?.querySelector('#search-clear') || document.getElementById('search-clear');
const dropdown = bar?.querySelector('#search-dropdown') || document.getElementById('search-dropdown');

/* ------------------------------------------------------------------ */
/* Persistent search query                                              */
/* ------------------------------------------------------------------ */

let searchQuery = '';

function persistQuery(q) {
  searchQuery = String(q || '').trim();
  if (input) input.value = searchQuery;
  if (clearBtn) clearBtn.style.display = searchQuery ? '' : 'none';
}

/* ------------------------------------------------------------------ */
/* Local section index (always available, works offline / DB down)     */
/* ------------------------------------------------------------------ */

const SECTIONS = [
  {
    id: 'section-decouvrir',
    view: 'decouvrir',
    title: 'Découvrir l’ordinateur',
    subtitle: 'Composants essentiels : CPU, RAM, carte mère, stockage…',
    keywords: 'composants composant ordinateur cpu processeur ram mémoire carte mere mère gpu carte graphique alimentation stockage disque ssd hdd boitier boîtier refroidissement decouvrir découvrir'
  },
  {
    id: 'section-circulation',
    view: 'circulation',
    title: 'Circulation des données',
    subtitle: 'De la touche A à l’écran, bus, mémoire et registres.',
    keywords: 'circulation données donnees trajet flux bus mémoire memoire registre entrée entree sortie clavier touche écran ecran affichage'
  },
  {
    id: 'section-binaire',
    view: 'binaire',
    title: 'Langage binaire',
    subtitle: 'Bits, octets, conversions, ASCII et Unicode.',
    keywords: 'binaire bit bits octet octets langage conversion ascii unicode encodage hexadécimal hexadecimal nombre nombres'
  },
  {
    id: 'section-images',
    view: 'images',
    title: 'Images numériques',
    subtitle: 'Pixels, RGB, résolution, profondeur de couleur et formats.',
    keywords: 'image images pixel pixels rgb couleur résolution resolution profondeur format jpeg png compression photo affichage'
  },
  {
    id: 'section-video',
    view: 'video',
    title: 'Vidéo',
    subtitle: 'Images par seconde, codecs, bitrate et décodage.',
    keywords: 'video vidéo fps image par seconde codec bitrate decodage décodage compression flux mouvement animation'
  },
  {
    id: 'section-synthese',
    view: 'synthese',
    title: 'Synthèse et quiz',
    subtitle: 'Récapitulatif des notions et quiz interactif.',
    keywords: 'synthese synthèse quiz récapitulatif recapitulatif test question questions évaluation evaluation révision revision'
  },
  {
    id: 'section-home',
    view: 'home',
    title: 'Accueil',
    subtitle: 'Parcours complet en 6 étapes.',
    keywords: 'accueil home parcours début debut commencer introduction présentation presentation'
  }
];

const SLUG_VIEWS = [
  [/^(components|composants|decouvrir)/, 'decouvrir'],
  [/^(data-flow|circulation|donnees)/, 'circulation'],
  [/^(binary|binaire|bits?)/, 'binaire'],
  [/^(images?|pixels?)/, 'images'],
  [/^(video|videos?)/, 'video'],
  [/^(synth|quiz|synthese)/, 'synthese']
];

const KIND_LABELS = {
  section: 'Section',
  page: 'Page',
  quiz: 'Quiz',
  course: 'Cours'
};

/* ------------------------------------------------------------------ */
/* Helpers                                                              */
/* ------------------------------------------------------------------ */

function normalize(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text == null ? '' : String(text);
  return div.innerHTML;
}

function highlightText(text, query) {
  if (!query) return escapeHtml(text);
  const needle = normalize(query);
  const haystack = normalize(String(text));
  const idx = haystack.indexOf(needle);
  if (idx === -1) return escapeHtml(text);
  const original = String(text);
  const before = escapeHtml(original.slice(0, idx));
  const match = escapeHtml(original.slice(idx, idx + query.length));
  const after = escapeHtml(original.slice(idx + query.length));
  return `${before}<mark>${match}</mark>${after}`;
}

function localResults(query) {
  const needle = normalize(query);
  if (!needle) return [];
  const tokens = needle.split(/\s+/).filter(Boolean);
  return SECTIONS
    .map((section) => {
      const haystack = normalize(`${section.title} ${section.subtitle} ${section.keywords}`);
      let score = 0;
      for (const token of tokens) {
        if (haystack.includes(token)) score += token.length >= 3 ? 3 : 1;
        if (normalize(section.title).includes(token)) score += 4;
      }
      return score > 0 ? { ...section, type: 'section', score } : null;
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
}

function mergeResults(local, remote) {
  const seen = new Set(local.map((item) => item.id || `${item.type}:${item.slug}`));
  const merged = local.slice();
  for (const item of remote) {
    if (!item) continue;
    const key = item.id || `${item.type}:${item.slug}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(item);
  }
  return merged.slice(0, 10);
}

function viewForItem(item) {
  if (item.view) return item.view;
  if (item.type === 'quiz') return 'synthese';
  const haystack = normalize(`${item.slug || ''} ${item.title || ''} ${item.id || ''}`);
  for (const [pattern, view] of SLUG_VIEWS) {
    if (pattern.test(haystack)) return view;
  }
  if (item.type === 'course') return 'decouvrir';
  return 'home';
}

/* ------------------------------------------------------------------ */
/* Placement: home center vs. header                                  */
/* ------------------------------------------------------------------ */

function getActiveView() {
  try { return getCurrentView(); } catch (_) { return 'home'; }
}

function isSearchResultsPage() {
  return window.location.pathname === '/search' || window.location.pathname === '/search/';
}

function shouldUseHeader() {
  return true;
}

function placeSearchBar() {
  if (!bar || !headerSlot || !homeSlot) return;
  const useHeader = shouldUseHeader();
  const target = useHeader ? headerSlot : homeSlot;
  if (bar.parentElement === target) {
    bar.classList.toggle('search-bar--home', !useHeader);
    return;
  }

  const hadFocus = document.activeElement === input;
  const start = input?.selectionStart;
  const end = input?.selectionEnd;

  target.appendChild(bar);
  bar.classList.toggle('search-bar--home', !useHeader);

  if (hadFocus && input) {
    try {
      input.focus({ preventScroll: true });
      if (typeof start === 'number' && typeof end === 'number') input.setSelectionRange(start, end);
    } catch (_) { /* ignore focus/selection errors */ }
  }
}

/* ------------------------------------------------------------------ */
/* Dropdown rendering                                                   */
/* ------------------------------------------------------------------ */

let activeIndex = -1;
let items = [];
let requestToken = 0;

function open() {
  if (!dropdown) return;
  dropdown.hidden = false;
  dropdown.classList.add('is-open');
  dropdown.setAttribute('aria-hidden', 'false');
  input?.setAttribute('aria-expanded', 'true');
}

function close() {
  if (!dropdown) return;
  dropdown.hidden = true;
  dropdown.classList.remove('is-open');
  dropdown.setAttribute('aria-hidden', 'true');
  input?.setAttribute('aria-expanded', 'false');
  activeIndex = -1;
}

function render(results, query, { pending = false, showAll = false } = {}) {
  if (!dropdown) return;
  dropdown.replaceChildren();
  items = results;
  activeIndex = -1;

  if (!query) { close(); return; }

  if (!items.length) {
    const empty = document.createElement('div');
    empty.className = 'search-bar__empty';
    empty.textContent = pending
      ? 'Recherche en cours…'
      : `Aucun résultat pour « ${query} ».`;
    dropdown.appendChild(empty);
    open();
    return;
  }

  const header = document.createElement('div');
  header.className = 'search-bar__header';
  header.textContent = `${items.length} résultat${items.length > 1 ? 's' : ''}`;
  dropdown.appendChild(header);

  items.forEach((item, index) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'search-bar__item';
    el.setAttribute('role', 'option');
    el.setAttribute('aria-selected', 'false');
    el.dataset.index = String(index);
    el.innerHTML =
      `<span class="search-bar__item__kind">${escapeHtml(KIND_LABELS[item.type] || item.type || 'Résultat')}</span>` +
      '<span class="search-bar__item__body">' +
        `<span class="search-bar__item__title">${highlightText(item.title || item.slug || 'Sans titre', query)}</span>` +
        (item.subtitle ? `<span class="search-bar__item__desc">${highlightText(item.subtitle, query)}</span>` : '') +
      '</span>';
    el.addEventListener('mousedown', (event) => event.preventDefault());
    el.addEventListener('click', () => select(item));
    dropdown.appendChild(el);
  });

  if (showAll) {
    const all = document.createElement('button');
    all.type = 'button';
    all.className = 'search-bar__item search-bar__item--all';
    all.setAttribute('role', 'option');
    all.innerHTML = `<span class="search-bar__item__body"><span class="search-bar__item__title">Voir tous les résultats pour “${escapeHtml(query)}”</span><span class="search-bar__item__desc">Ouvrir la page de recherche</span></span>`;
    all.addEventListener('mousedown', (event) => event.preventDefault());
    all.addEventListener('click', () => {
      close();
      if (input) input.value = '';
      if (clearBtn) clearBtn.style.display = 'none';
      goToSearchResults(query);
    });
    dropdown.appendChild(all);
  }

  open();
}

function setActive(index) {
  if (!dropdown || items.length === 0) return;
  index = Math.max(0, Math.min(items.length - 1, index));
  activeIndex = index;
  dropdown.querySelectorAll('.search-bar__item').forEach((el, i) => {
    const active = i === index;
    el.classList.toggle('is-active', active);
    el.setAttribute('aria-selected', String(active));
    if (active) el.scrollIntoView({ block: 'nearest' });
  });
}

function select(item) {
  close();
  if (input) input.value = '';
  if (clearBtn) clearBtn.style.display = 'none';
  placeSearchBar();
  navigateTo(viewForItem(item), { focus: true });
}

function goToSearchResults(q) {
  persistQuery(q);
  const url = new URL(window.location.origin + '/search');
  url.searchParams.set('q', q);
  window.location.href = url.toString();
}

/* ------------------------------------------------------------------ */
/* Search lifecycle                                                     */
/* ------------------------------------------------------------------ */

async function onInput() {
  if (!input) return;
  const q = input.value.trim();
  persistQuery(q);
  placeSearchBar();

  const token = ++requestToken;
  if (!q) { close(); return; }

  const local = localResults(q);
  render(local, q, { pending: true, showAll: true });

  try {
    const data = await searchResources(q);
    if (token !== requestToken) return;
    render(mergeResults(local, data && Array.isArray(data.results) ? data.results : []), q, { showAll: true });
  } catch (_) {
    if (token !== requestToken) return;
    render(local, q, { showAll: true });
  }
}

function initSearch() {
  if (!bar || !input || !dropdown) return;

  let timer = null;
  input.addEventListener('input', () => {
    placeSearchBar();
    clearTimeout(timer);
    timer = setTimeout(onInput, 160);
  });
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      input.value = '';
      clearBtn.style.display = 'none';
      requestToken += 1;
      persistQuery('');
      close();
      placeSearchBar();
      input.focus();
    });
  }
  input.addEventListener('focus', () => {
    placeSearchBar();
    if (input.value.trim()) onInput();
  });
  input.addEventListener('blur', () => { setTimeout(close, 180); });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive(activeIndex < 0 ? 0 : activeIndex + 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive(activeIndex - 1);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (activeIndex >= 0 && items[activeIndex]) {
        select(items[activeIndex]);
      } else if (items[0]) {
        select(items[0]);
      } else {
        const q = input.value.trim();
        if (q) goToSearchResults(q);
      }
    } else if (event.key === 'Escape') {
      close();
    }
  });

  document.addEventListener('app:navigate', () => {
    placeSearchBar();
  });

  placeSearchBar();
}

export { initSearch, close as closeSearch, persistQuery, goToSearchResults, searchQuery, localResults };
