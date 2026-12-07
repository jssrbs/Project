import {
  authRegister, authLogin, authLogout, authMe, authUpdateProfile
} from './backend-api.js?v=4';
import { t } from './translations.js';

const overlay = document.getElementById('auth-overlay');
const modal = document.querySelector('.auth-modal');
const closeBtn = document.getElementById('auth-close-btn');
const closeGuest = document.getElementById('auth-close');
const loginForm = document.getElementById('auth-form-login');
const registerForm = document.getElementById('auth-form-register');
const loginTab = document.querySelector('[data-auth-tab="login"]');
const registerTab = document.querySelector('[data-auth-tab="register"]');
const showRegister = document.getElementById('show-register');
const showLogin = document.getElementById('show-login');
const forgotLink = document.getElementById('auth-forgot');

const profileBtn = document.getElementById('profile-btn');
const profileName = document.getElementById('profile-name');
const profileAvatar = document.getElementById('profile-avatar');
const profileMenu = document.getElementById('profile-menu');
const profileDropdown = document.getElementById('profile-dropdown');
const profileItemAdmin = document.getElementById('profile-item-admin');
const profileItemLogout = document.getElementById('profile-item-logout');
const profileItemProfile = document.getElementById('profile-item-profile');

const AUTH_SEEN_KEY = 'insideComputer:auth:seen';
const MODAL_CLOSE_KEY = 'insideComputer:auth:modal:closed';

let currentUser = null;
let modalOpen = false;

function setStatus(formId, message, type = 'error') {
  const targetId = formId === 'auth-form-login'
    ? 'login-error'
    : formId === 'auth-form-register'
      ? 'register-error'
      : formId;
  const el = document.getElementById(targetId);
  if (!el) return;
  el.textContent = message || '';
  el.className = `ds-form__${type === 'success' ? 'success' : 'error'}`;
  el.hidden = !message;
}

function clearErrors(form) {
  form.querySelectorAll('.ds-form__error').forEach(el => { el.textContent = ''; el.hidden = true; });
}

function setFieldError(inputId, message) {
  const el = document.getElementById(inputId + '-error');
  if (!el) return;
  el.textContent = message || '';
  el.hidden = !message;
}

function showModal() {
  if (!overlay || !modal) return;
  overlay.hidden = false;
  overlay.style.display = 'flex';
  overlay.setAttribute('aria-hidden', 'false');
  modalOpen = true;
  document.body.style.overflow = 'hidden';
  focusFirst(loginForm);
}

function hideModal() {
  if (!overlay || !modal) return;
  overlay.hidden = true;
  overlay.style.display = 'none';
  overlay.setAttribute('aria-hidden', 'true');
  modalOpen = false;
  document.body.style.overflow = '';
  sessionStorage.setItem(MODAL_CLOSE_KEY, '1');
}

function focusFirst(form) {
  const input = form.querySelector('input');
  if (input) setTimeout(() => input.focus(), 50);
}

function trapFocus(event) {
  if (event.key !== 'Tab' || !modalOpen || !modal) return;
  const focusable = Array.from(modal.querySelectorAll(
    'button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
  )).filter((el) => el.offsetParent !== null);
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function resetForm(form) {
  if (!form) return;
  form.reset();
  clearErrors(form);
}

function switchTab(tab) {
  const isLogin = tab === 'login';
  loginForm.style.display = isLogin ? '' : 'none';
  registerForm.style.display = isLogin ? 'none' : '';
  loginTab.classList.toggle('is-active', isLogin);
  registerTab.classList.toggle('is-active', !isLogin);
  const title = document.getElementById('auth-modal-title');
  if (title) title.textContent = isLogin ? 'Connexion' : 'Créer un compte';
  clearErrors(loginForm);
  clearErrors(registerForm);
  focusFirst(isLogin ? loginForm : registerForm);
  setStatus('login-error', '');
  setStatus('register-error', '');
}

function togglePasswordVisibility(inputId, btnId) {
  const input = document.getElementById(inputId);
  const btn = document.getElementById(btnId);
  if (!input || !btn) return;
  const show = input.type === 'password';
  input.type = show ? 'text' : 'password';
  btn.textContent = show ? '🙈' : '👁';
}

async function initAuth() {
  try {
    const res = await authMe();
    if (res.ok && res.user) {
      currentUser = res.user;
      updateProfileUI(currentUser);
      return; // authenticated: never show modal
    }
  } catch (_) {
    // Not authenticated or backend unavailable.
  }

  // The site opens directly: no blocking login popup on arrival.
  // The modal only appears when the visitor clicks "Connexion" or a
  // protected action calls requireAuth().
  if (overlay) {
    overlay.hidden = true;
    overlay.style.display = '';
    overlay.setAttribute('aria-hidden', 'true');
  }
}

function updateProfileUI(user) {
  if (!user) return;
  currentUser = user;
  const name = user.name || user.email.split('@')[0] || 'Utilisateur';
  if (profileName) profileName.textContent = name;
  if (profileAvatar) profileAvatar.textContent = (name.charAt(0) || 'U').toUpperCase();
  if (profileBtn) profileBtn.style.display = 'inline-flex';
  if (profileItemAdmin) profileItemAdmin.style.display = user.isAdmin ? '' : 'none';
  if (profileDropdown) profileDropdown.style.display = 'none';
  if (profileBtn) profileBtn.setAttribute('aria-expanded', 'false');
}

function resetProfileUI() {
  currentUser = null;
  if (profileName) profileName.textContent = 'Connexion';
  if (profileAvatar) profileAvatar.textContent = 'U';
  if (profileBtn) profileBtn.style.display = 'inline-flex';
  if (profileItemAdmin) profileItemAdmin.style.display = 'none';
  if (profileDropdown) profileDropdown.style.display = 'none';
  if (profileBtn) profileBtn.setAttribute('aria-expanded', 'false');
}

async function handleLogin(e) {
  e.preventDefault();
  clearErrors(loginForm);
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  if (!email) { setFieldError('login-email', 'E-mail requis.'); return; }
  if (!password) { setFieldError('login-password', 'Mot de passe requis.'); return; }
  const btn = document.getElementById('login-submit');
  const original = btn.textContent;
  btn.disabled = true; btn.textContent = 'Connexion…';
  try {
    const res = await authLogin(email, password);
    if (res.ok && res.user) {
      currentUser = res.user;
      updateProfileUI(currentUser);
      resetForm(loginForm);
      hideModal();
      sessionStorage.setItem(AUTH_SEEN_KEY, '1');
      localStorage.setItem(AUTH_SEEN_KEY, '1');
    } else {
      setStatus('login-error', res.error || 'Connexion échouée.');
    }
  } catch (error) {
    if (error.code === 'USER_NOT_FOUND') {
      setStatus('login-error', 'Aucun compte trouvé avec cet e-mail. Veuillez vous inscrire.');
    } else if (error.code === 'INVALID_PASSWORD') {
      setStatus('login-error', 'Mot de passe incorrect. Réessayez.');
    } else if (error.code === 'ACCOUNT_SUSPENDED') {
      setStatus('login-error', 'Ce compte est suspendu. Contactez un administrateur.');
    } else if (error.status === 429) {
      setStatus('login-error', 'Trop de tentatives. Patientez une minute puis réessayez.');
    } else {
      setStatus('login-error', error.data?.error || error.message || 'Connexion échouée. Réessayez.');
    }
  } finally {
    btn.disabled = false; btn.textContent = original;
  }
}

async function handleRegister(e) {
  e.preventDefault();
  clearErrors(registerForm);
  const name = document.getElementById('register-name').value.trim();
  const email = document.getElementById('register-email').value.trim();
  const password = document.getElementById('register-password').value;
  const confirm = document.getElementById('register-confirm').value;
  let ok = true;
  if (!name) { setFieldError('register-name', 'Nom requis.'); ok = false; }
  if (!email) { setFieldError('register-email', 'E-mail requis.'); ok = false; }
  if (!password) { setFieldError('register-password', 'Mot de passe requis.'); ok = false; }
  else if (password.length < 8) { setFieldError('register-password', '8 caractères minimum.'); ok = false; }
  if (!confirm) { setFieldError('register-confirm', 'Confirmez le mot de passe.'); ok = false; }
  else if (password !== confirm) { setFieldError('register-confirm', 'Les mots de passe ne correspondent pas.'); ok = false; }
  if (!ok) return;
  const btn = document.getElementById('register-submit');
  const original = btn.textContent;
  btn.disabled = true; btn.textContent = 'Création…';
  try {
    const res = await authRegister(email, password, name);
    if (res.ok && res.user) {
      currentUser = res.user;
      updateProfileUI(currentUser);
      resetForm(registerForm);
      hideModal();
      sessionStorage.setItem(AUTH_SEEN_KEY, '1');
      localStorage.setItem(AUTH_SEEN_KEY, '1');
    } else {
      if (res.code === 'EMAIL_EXISTS') setFieldError('register-email', 'Cet e-mail est déjà enregistré. Connectez-vous.');
      else setStatus('register-error', res.error || 'Échec de l\'inscription. Réessayez.');
    }
  } catch (error) {
    if (error.code === 'EMAIL_EXISTS') setFieldError('register-email', 'Cet e-mail est déjà enregistré. Connectez-vous.');
    else setStatus('register-error', error.data?.error || error.message || 'Échec de l\'inscription. Réessayez.');
  } finally {
    btn.disabled = false; btn.textContent = original;
  }
}

async function handleLogout() {
  try { await authLogout(); } catch (_) {}
  resetProfileUI();
  sessionStorage.removeItem(AUTH_SEEN_KEY);
  localStorage.removeItem(AUTH_SEEN_KEY);
  if (overlay) { overlay.hidden = true; overlay.style.display = ''; overlay.setAttribute('aria-hidden', 'true'); }
}

function openProfileMenu() {
  const expanded = profileBtn.getAttribute('aria-expanded') === 'true';
  profileBtn.setAttribute('aria-expanded', String(!expanded));
  profileDropdown.style.display = expanded ? 'none' : 'flex';
}

function handleProfileClick() {
  if (!currentUser) {
    showModal();
    return;
  }
  openProfileMenu();
}

export function getAuthUser() { return currentUser; }
export function isAuth() { return !!currentUser; }
export function requireAuth() {
  return currentUser ? Promise.resolve({ ok: true, user: currentUser }) : authMe().then(res => {
    if (res.ok && res.user) { currentUser = res.user; updateProfileUI(currentUser); return { ok: true, user: currentUser }; }
    showModal();
    return { ok: false };
  }).catch(() => { showModal(); return { ok: false }; });
}

export function initAuthUI() {
  if (!overlay) return;
  closeBtn.addEventListener('click', hideModal);
  closeGuest.addEventListener('click', (e) => {
    e.preventDefault();
    hideModal();
    try { sessionStorage.setItem(AUTH_SEEN_KEY, '1'); } catch (_) {}
    try { localStorage.setItem(AUTH_SEEN_KEY, '1'); } catch (_) {}
    resetProfileUI();
  });
  overlay.addEventListener('click', (e) => { if (e.target === overlay) hideModal(); });

  loginTab.addEventListener('click', () => switchTab('login'));
  registerTab.addEventListener('click', () => switchTab('register'));
  showRegister.addEventListener('click', (e) => { e.preventDefault(); switchTab('register'); });
  showLogin.addEventListener('click', (e) => { e.preventDefault(); switchTab('login'); });
  forgotLink.addEventListener('click', (e) => { e.preventDefault(); setStatus('login-error', 'Réinitialisation envoyée par e-mail si le compte existe.', 'success'); });

  document.getElementById('login-toggle-pw').addEventListener('click', () => togglePasswordVisibility('login-password', 'login-toggle-pw'));
  document.getElementById('register-toggle-pw').addEventListener('click', () => togglePasswordVisibility('register-password', 'register-toggle-pw'));
  loginForm.addEventListener('submit', handleLogin);
  registerForm.addEventListener('submit', handleRegister);

  profileBtn.addEventListener('click', handleProfileClick);
  profileItemLogout.addEventListener('click', () => { profileDropdown.style.display = 'none'; handleLogout(); });
  profileItemProfile.addEventListener('click', () => { profileDropdown.style.display = 'none'; window.location.href = '/profile'; });
  if (profileItemAdmin) profileItemAdmin.addEventListener('click', () => { window.location.href = '/admin'; });

  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && modalOpen) hideModal(); });
  if (modal) modal.addEventListener('keydown', trapFocus);

  // Close profile dropdown when clicking outside.
  document.addEventListener('click', (e) => {
    if (profileMenu && profileDropdown && !profileMenu.contains(e.target)) {
      profileDropdown.style.display = 'none';
      if (profileBtn) profileBtn.setAttribute('aria-expanded', 'false');
    }
  });

  initAuth().catch(_ => {});
}
