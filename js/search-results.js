import { searchResources } from './backend-api.js?v=4';
import { localResults } from './search.js?v=2';

const section = document.getElementById('search-results');
const list = document.getElementById('search-results-list');
const summary = document.getElementById('search-results-summary');
const empty = document.getElementById('search-results-empty');
const pagination = document.getElementById('search-results-pagination');
const pageInfo = document.getElementById('search-page-info');
const filters = section?.querySelectorAll('.search-filter');
const prevBtn = pagination?.querySelector('[data-page="prev"]');
const nextBtn = pagination?.querySelector('[data-page="next"]');

let currentQuery = '';
let currentPage = 1;
let currentTotal = 0;
let currentLimit = 10;
let currentFilter = 'all';
let currentResults = [];

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text == null ? '' : String(text);
  return div.innerHTML;
}

function highlightText(text, query) {
  if (!query) return escapeHtml(text);
  const needle = String(query).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const haystack = normalize(String(text));
  const idx = haystack.indexOf(needle);
  if (idx === -1) return escapeHtml(text);
  const original = String(text);
  const before = escapeHtml(original.slice(0, idx));
  const match = escapeHtml(original.slice(idx, idx + query.length));
  const after = escapeHtml(original.slice(idx + query.length));
  return `${before}<mark>${match}</mark>${after}`;
}

function normalize(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function getQueryParam(key) {
  try { return new URLSearchParams(window.location.search).get(key); } catch (_) { return null; }
}

function renderResults(results, query, total, page, pages) {
  if (!list || !summary || !empty || !pagination || !pageInfo) return;
  currentResults = results;
  currentQuery = query;
  currentPage = page;
  currentTotal = total;

  list.replaceChildren();

  if (!results.length) {
    section.hidden = false;
    empty.hidden = false;
    list.hidden = true;
    pagination.hidden = true;
    if (summary) summary.textContent = `Aucun résultat pour « ${query} ».`;
    return;
  }

  empty.hidden = true;
  list.hidden = false;
  pagination.hidden = false;

  if (summary) {
    summary.textContent = `${total} résultat${total > 1 ? 's' : ''} pour « ${query} » (page ${page} sur ${pages})`;
  }

  const typeLabel = { page: 'Page éducative', quiz: 'Quiz', course: 'Cours' };

  for (const item of results) {
    const card = document.createElement('article');
    card.className = 'search-results__card';
    const slug = item.slug || item.id || '';
    const type = item.type || 'page';
    let href = `#home`;
    if (type === 'quiz') href = '#synthese';
    else if (type === 'course') href = '#decouvrir';
    else if (item.view) href = `/#${item.view}`;
    else if (slug) href = `#${slug}`;
    card.innerHTML =
      `<span class="search-results__kind">${typeLabel[type] || type}</span>` +
      '<div>' +
        `<h3 class="search-results__title">${highlightText(item.title || item.slug || 'Sans titre', query)}</h3>` +
        (item.subtitle ? `<p class="search-results__subtitle">${highlightText(item.subtitle, query)}</p>` : '') +
      '</div>' +
      `<a class="search-results__link" href="${escapeHtml(href)}" data-nav-link="${escapeHtml(String(item.view || slug || type))}">Voir →</a>`;
    list.appendChild(card);
  }

  if (pageInfo) {
    pageInfo.textContent = `Page ${page} sur ${Math.max(1, pages)}`;
  }
  prevBtn.disabled = page <= 1;
  nextBtn.disabled = page >= pages || pages === 0;
}

async function loadResults(query, { page = 1, type = 'all', limit = 10 } = {}) {
  if (!section) return;
  try {
    const data = await searchResources(query, { limit, page, type });
    let results = Array.isArray(data.results) ? data.results.slice() : [];
    let total = Number(data.total) || 0;
    let pages = Number(data.pages) || 0;

    // On the "all" view, also include the built-in course sections so the
    // results page is useful even when no content has been published yet.
    if (type === 'all' && page === 1) {
      const seen = new Set(results.map((item) => normalize(item.title || item.slug || '')));
      const local = localResults(query).filter((item) => {
        const key = normalize(item.title || '');
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      results = local.concat(results);
      total += local.length;
    }

    if (results.length && pages < 1) pages = 1;

    renderResults(results, query, total, page, pages);
  } catch (error) {
    console.error('Search results load failed:', error);
    if (list) list.replaceChildren();
    if (empty) empty.hidden = false;
    if (list) list.hidden = true;
    if (pagination) pagination.hidden = true;
    if (summary) summary.textContent = 'Erreur lors du chargement des résultats.';
  }
}

function initFilters() {
  if (!filters) return;
  filters.forEach((btn) => {
    btn.addEventListener('click', () => {
      filters.forEach((b) => b.classList.toggle('is-active', b === btn));
      currentFilter = btn.dataset.filter || 'all';
      currentPage = 1;
      if (currentQuery) loadResults(currentQuery, { page: currentPage, type: currentFilter });
    });
  });
}

function initPagination() {
  if (!prevBtn || !nextBtn) return;
  prevBtn.addEventListener('click', () => {
    if (currentPage > 1 && currentQuery) {
      loadResults(currentQuery, { page: currentPage - 1, type: currentFilter });
    }
  });
  nextBtn.addEventListener('click', () => {
    if (currentQuery) {
      loadResults(currentQuery, { page: currentPage + 1, type: currentFilter });
    }
  });
}

function handleCardClick(event) {
  const link = event.target.closest('[data-nav-link]');
  if (!link) return;
  const view = link.dataset.navLink;
  const sections = ['home', 'decouvrir', 'circulation', 'binaire', 'images', 'video', 'synthese'];
  if (sections.includes(view)) {
    event.preventDefault();
    // Leave the /search URL so the chosen section loads in the normal app shell.
    window.location.href = `/#${view}`;
  }
}

export function initSearchResults() {
  if (!section) return;
  initFilters();
  initPagination();
  section.addEventListener('click', handleCardClick);
}

export function showSearchResults() {
  if (!section) return;
  document.querySelectorAll('main [data-view]').forEach((el) => { el.hidden = true; el.classList.remove('is-active'); });
  section.hidden = false;
  section.classList.add('is-active');
  document.body.dataset.view = 'search-results';
  const q = getQueryParam('q');
  if (q) loadResults(q, { page: 1, type: currentFilter });
}

export function isSearchResultsPage() {
  return window.location.pathname === '/search' || window.location.pathname === '/search/';
}
