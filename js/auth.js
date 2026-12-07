import { t, onLanguageChange, applyTranslations } from './translations.js';
import {
  authRegister, authLogin, authMe, authLogout,
  getStoredAuth, setStoredAuth, clearStoredAuth, isAuthenticated
} from './backend-api.js?v=4';

const listeners = new Set();
let currentUser = null;
let initializing = false;

const adminNavItem = document.getElementById('admin-nav-item');

function notify() {
  listeners.forEach(fn => {
    try { fn(currentUser); } catch (_) {}
  });

  if (adminNavItem) {
    adminNavItem.hidden = !currentUser?.isAdmin;
  }
}

function setUser(user) {
  currentUser = user;
  notify();
}

async function initAuth() {
  if (initializing) return;
  initializing = true;
  try {
    if (isAuthenticated()) {
      const res = await authMe();
      if (res.ok && res.user) {
        setStoredAuth(getStoredAuth().token, res.user);
        setUser(res.user);
      } else {
        clearStoredAuth();
        setUser(null);
      }
    }
  } catch (_) {
    clearStoredAuth();
    setUser(null);
  } finally {
    initializing = false;
  }
}

async function register(email, password, name) {
  const res = await authRegister(email, password, name);
  if (res.ok && res.user && res.token) {
    setStoredAuth(res.token, res.user);
    setUser(res.user);
    return { ok: true };
  }
  return { ok: false, error: res.error || res.code || 'Registration failed.' };
}

async function login(email, password) {
  const res = await authLogin(email, password);
  if (res.ok && res.user && res.token) {
    setStoredAuth(res.token, res.user);
    setUser(res.user);
    return { ok: true };
  }
  return { ok: false, error: res.error || res.code || 'Login failed.' };
}

async function logout() {
  await authLogout();
  clearStoredAuth();
  setUser(null);
  return { ok: true };
}

async function refreshUser() {
  if (!isAuthenticated()) return { ok: false };
  const res = await authMe();
  if (res.ok && res.user) {
    setStoredAuth(getStoredAuth().token, res.user);
    setUser(res.user);
    return { ok: true };
  }
  clearStoredAuth();
  setUser(null);
  return { ok: false };
}

export function getUser() { return currentUser; }
export function getIsAuthenticated() { return !!currentUser; }
export function onAuthChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export { initAuth, register, login, logout, refreshUser };
