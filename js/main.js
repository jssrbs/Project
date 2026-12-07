import { trackSectionView } from './backend-api.js?v=4';
import { initTranslations, t } from './translations.js';
import { initNavigation, getCurrentView, navigateTo } from './navigation.js';
import { initExperience } from './experience.js';
import { initAiTutor } from './ai-tutor.js?v=6';
import { initAuthUI, getAuthUser } from './auth-ui.js?v=6';
import { initSearch, persistQuery, searchQuery } from './search.js?v=3';
import { initSearchResults, isSearchResultsPage, showSearchResults } from './search-results.js?v=2';

const labLoaders = {
  decouvrir: () => import('./computer.js').then((m) => m.initComputerLab),
  circulation: () => import('./follow-data.js').then((m) => m.initFollowDataLab),
  binaire: () => import('./binary.js').then((m) => m.initBinaryLab),
  images: () => import('./image-simulator.js').then((m) => m.initImageLab),
  video: () => import('./video-simulator.js').then((m) => m.initVideoLab),
  synthese: () => import('./quiz.js?v=3').then((m) => m.initQuizLab)
};

const PENDING = Symbol('pending');
const mountedLabs = new Map();

async function mountView(view) {
  const load = labLoaders[view];
  if (!load || mountedLabs.has(view)) return;
  mountedLabs.set(view, PENDING);
  try {
    const initializer = await load();
    const root = document.getElementById(`${view}-lab`);
    if (!root) return;
    const instance = initializer(root);
    if (instance) {
      mountedLabs.set(view, instance);
      document.dispatchEvent(new CustomEvent('app:labmounted', { detail: { view } }));
    } else {
      mountedLabs.delete(view);
    }
  } catch (error) {
    mountedLabs.delete(view);
    console.error(`Chargement impossible pour « ${view} ».`, error);
  }
}

function init() {
  document.documentElement.classList.add('js');
  initTranslations();

  // If on /search path, show the search results page instead of hash views.
  if (isSearchResultsPage()) {
    try { initNavigation(); } catch (error) { console.error('Navigation init error:', error); }
    try { initAuthUI(); } catch (error) { console.error('Auth UI init error:', error); }
    try { initSearch(); } catch (error) { console.error('Search init error:', error); }
    try { initSearchResults(); } catch (error) { console.error('Search results init error:', error); }
    showSearchResults();
    document.documentElement.classList.add('is-ready');
    return;
  }

  document.addEventListener('app:navigate', (event) => {
    mountView(event.detail.view);
    trackSectionView(event.detail.view);
  });
  try { initNavigation(); } catch (error) { console.error('Navigation init error:', error); }
  try { initExperience(); } catch (error) { console.error('Experience init error:', error); }
  try { initAuthUI(); } catch (error) { console.error('Auth UI init error:', error); }
  try { initSearch(); } catch (error) { console.error('Search init error:', error); }
  try { initSearchResults(); } catch (error) { console.error('Search results init error:', error); }
  try {
    initAiTutor();
  } catch (error) {
    console.error('Le tuteur IA n’a pas pu être initialisé.', error);
  }
  mountView(getCurrentView());
  trackSectionView(getCurrentView());
  document.documentElement.classList.add('is-ready');
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
  init();
}
