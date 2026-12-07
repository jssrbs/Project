import { authLogin, authMe } from './backend-api.js?v=4';
import { initAdminDashboard } from './admin.js?v=7';

document.documentElement.lang = 'fr';
document.documentElement.dir = 'ltr';

const loginSection = document.getElementById('admin-login');
const dashboard = document.getElementById('admin-dashboard');
const form = document.getElementById('admin-login-form');
const emailInput = document.getElementById('admin-email');
const passwordInput = document.getElementById('admin-password');
const submitBtn = document.getElementById('admin-login-submit');
const errorEl = document.getElementById('admin-login-error');

function setError(message) {
  if (!errorEl) return;
  errorEl.textContent = message || '';
  errorEl.hidden = !message;
}

function showLogin(message = '') {
  if (loginSection) loginSection.hidden = false;
  if (dashboard) dashboard.hidden = true;
  setError(message);
  window.setTimeout(() => passwordInput?.focus(), 80);
}

function showDashboard() {
  if (loginSection) loginSection.hidden = true;
  if (dashboard) dashboard.hidden = false;
  const root = document.getElementById('admin-root');
  if (root) initAdminDashboard(root);
}

function friendlyError(error) {
  if (error?.code === 'INVALID_PASSWORD') return 'Mot de passe incorrect. Réessayez.';
  if (error?.code === 'USER_NOT_FOUND') return 'Aucun compte trouvé avec cet e-mail.';
  if (error?.code === 'ACCOUNT_SUSPENDED') return 'Ce compte est suspendu.';
  if (error?.status === 429) return 'Trop de tentatives. Patientez une minute puis réessayez.';
  if (error?.code === 'DATABASE_UNAVAILABLE' || error?.status === 503) {
    return 'Service momentanément indisponible. Réessayez dans quelques instants ou contactez l’administrateur.';
  }
  if (error?.status >= 500 || error?.code === 'INTERNAL_ERROR') {
    return 'Erreur serveur. Réessayez plus tard ou contactez l’administrateur.';
  }
  return 'Connexion impossible. Vérifiez vos identifiants et réessayez.';
}

async function startAdmin() {
  const auth = await authMe().catch(() => null);

  if (auth?.ok && auth.user?.isAdmin) {
    showDashboard();
    return;
  }

  if (auth?.ok && auth.user && !auth.user.isAdmin) {
    // A normal user session must not silently open the dashboard.
    showLogin('Ce compte n’a pas les droits administrateur. Utilisez un compte admin.');
    return;
  }

  showLogin();
}

if (form) {
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!emailInput || !passwordInput || !submitBtn) return;

    const email = emailInput.value.trim();
    const password = passwordInput.value;
    if (!email) return setError('E-mail requis.');
    if (!password) return setError('Mot de passe requis.');

    setError('');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Connexion…';

    try {
      const res = await authLogin(email, password);
      if (!res?.ok || !res.user) {
        setError('Connexion impossible. Réessayez.');
        return;
      }
      if (!res.user.isAdmin) {
        setError('Ce compte n’a pas les droits administrateur.');
        passwordInput.value = '';
        return;
      }

      passwordInput.value = '';
      showDashboard();
    } catch (error) {
      setError(friendlyError(error));
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Se connecter';
    }
  });
}

startAdmin().catch((error) => {
  console.error('Initialisation de l’administration impossible.', error);
  showLogin('Initialisation impossible. Rechargez la page.');
});

