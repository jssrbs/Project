// Shared bootstrap for the public platform pages.
import { mountShell } from './page-shell.js';
import { initTranslations } from './translations.js';

export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key === 'html') node.innerHTML = value;
    else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value);
    else if (key === 'dataset') Object.assign(node.dataset, value);
    else node.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of [].concat(children)) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

export function textOf(value) {
  if (!value) return '';
  if (typeof value === 'string') return value;
  return value.fr || value.ar || '';
}

export function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function formatDuration(seconds) {
  const total = Math.max(0, Number(seconds) || 0);
  const minutes = Math.floor(total / 60);
  return minutes ? `${minutes} min ${total % 60} s` : `${total} s`;
}

export async function initPage() {
  mountShell();
  // Mark a non-home view so translations don't replace the page's own <title>.
  document.body.dataset.view = 'page';
  try { initTranslations(); } catch (_) {}

  const menuToggle = document.querySelector('[data-menu-toggle]');
  const nav = document.getElementById('primary-nav');
  const scrim = document.querySelector('[data-nav-scrim]');
  const navClose = document.querySelector('[data-nav-close]');
  if (menuToggle && nav) {
    const setMenuOpen = (open) => {
      document.body.classList.toggle('nav-open', open);
      nav.classList.toggle('is-open', open);
      menuToggle.setAttribute('aria-expanded', String(open));
      menuToggle.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
      if (scrim) scrim.hidden = !open;
      if (open && navClose) navClose.focus();
    };
    menuToggle.addEventListener('click', () => {
      setMenuOpen(!document.body.classList.contains('nav-open'));
    });
    if (navClose) navClose.addEventListener('click', () => { setMenuOpen(false); menuToggle.focus(); });
    if (scrim) scrim.addEventListener('click', () => setMenuOpen(false));
    nav.addEventListener('click', (event) => {
      if (event.target.closest('a')) setMenuOpen(false);
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && document.body.classList.contains('nav-open')) {
        setMenuOpen(false);
        menuToggle.focus();
      }
    });
  }

  let auth;
  try {
    auth = await import('./auth-ui.js?v=2');
    auth.initAuthUI();
  } catch (error) {
    console.error('Auth UI init error:', error);
  }
  return auth || null;
}
