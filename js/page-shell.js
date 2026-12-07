// Shared public page shell for the catalogue, quiz, profile and leaderboard
// pages. Injects the same header/auth markup used by index.html so the
// existing auth-ui module keeps working without duplicating 200 lines of HTML.

const HEADER = `
<a class="skip-link" href="#main-content">Aller au contenu</a>
<header class="site-header">
  <div class="container navbar navbar--plain">
    <div class="navbar__brand">
      <a class="brand" href="/">
        <span class="brand__mark" aria-hidden="true">
          <svg viewBox="0 0 32 32" fill="none"><rect x="7.5" y="7.5" width="17" height="17" rx="3" stroke="currentColor" stroke-width="1.4"/><rect x="12" y="12" width="8" height="8" rx="1.6" fill="currentColor"/><path d="M11 3.5v4M16 3.5v4M21 3.5v4M11 24.5v4M16 24.5v4M21 24.5v4M3.5 11h4M3.5 16h4M3.5 21h4M24.5 11h4M24.5 16h4M24.5 21h4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>
        </span>
        <span class="brand__copy"><strong>Inside the Computer</strong><span>Laboratoire numérique interactif</span></span>
      </a>
    </div>
    <nav class="navbar__nav" id="primary-nav" aria-label="Navigation principale">
      <button type="button" class="nav-close" data-nav-close aria-label="Fermer le menu">×</button>
      <ul>
        <li><a href="/"><span class="nav-index">00</span><span>Accueil</span></a></li>
        <li><a href="/courses"><span class="nav-index">01</span><span>Cours</span></a></li>
        <li><a href="/quiz"><span class="nav-index">02</span><span>Quiz</span></a></li>
        <li><a href="/leaderboard"><span class="nav-index">03</span><span>Classement</span></a></li>
        <li><a href="/profile"><span class="nav-index">04</span><span>Profil</span></a></li>
      </ul>
    </nav>
    <div class="navbar__auth">
      <div class="profile-menu" id="profile-menu">
        <button type="button" class="profile-btn" id="profile-btn" aria-haspopup="true" aria-expanded="false">
          <span class="profile-avatar" id="profile-avatar">U</span>
          <span id="profile-name">Connexion</span>
        </button>
        <div class="profile-dropdown" id="profile-dropdown" role="menu">
          <button type="button" class="profile-dropdown__item" id="profile-item-profile" role="menuitem">Mon profil</button>
          <button type="button" class="profile-dropdown__item" id="profile-item-admin" role="menuitem" style="display:none">Administration</button>
          <button type="button" class="profile-dropdown__item profile-dropdown__item--danger" id="profile-item-logout" role="menuitem">Déconnexion</button>
        </div>
      </div>
      <button class="menu-toggle" type="button" data-menu-toggle aria-controls="primary-nav" aria-expanded="false" aria-label="Ouvrir le menu">
        <span class="menu-toggle__bars" aria-hidden="true"><span></span><span></span></span>
      </button>
    </div>
  </div>

  <div class="auth-overlay" id="auth-overlay" aria-hidden="true" hidden>
    <div class="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-modal-title">
      <div class="auth-modal__header">
        <h2 id="auth-modal-title" class="auth-modal__title">Connexion</h2>
        <button type="button" class="auth-modal__close" id="auth-close-btn" aria-label="Fermer">×</button>
      </div>
      <div class="auth-tabs">
        <button type="button" class="auth-tab is-active" data-auth-tab="login">Connexion</button>
        <button type="button" class="auth-tab" data-auth-tab="register">Créer un compte</button>
      </div>
      <div class="auth-modal__body">
        <form id="auth-form-login" class="ds-form" novalidate>
          <div class="ds-form__group">
            <label class="ds-form__label" for="login-email">E-mail</label>
            <input type="email" id="login-email" placeholder="vous@exemple.com" autocomplete="email"/>
            <div class="ds-form__error" role="alert" aria-live="polite" id="login-email-error"></div>
          </div>
          <div class="ds-form__group">
            <label class="ds-form__label" for="login-password">Mot de passe</label>
            <div class="ds-form__row">
              <input type="password" id="login-password" placeholder="••••••••" autocomplete="current-password"/>
              <button type="button" class="ds-form__checkbox" id="login-toggle-pw" aria-label="Afficher le mot de passe">👁</button>
            </div>
            <div class="ds-form__error" role="alert" aria-live="polite" id="login-password-error"></div>
          </div>
          <div class="ds-form__group ds-form__row">
            <label class="ds-form__checkbox"><input type="checkbox" id="login-remember"/> Se souvenir de moi</label>
            <a href="#" class="auth-forgot" id="auth-forgot">Mot de passe oublié ?</a>
          </div>
          <div class="ds-form__error" role="alert" aria-live="polite" id="login-error"></div>
          <button type="submit" class="button button--primary" id="login-submit">Se connecter</button>
          <p style="margin:10px 0 0;text-align:center;color:var(--ds-text-muted);font-size:0.88rem">Pas encore de compte ? <a href="#" class="auth-footer__link" id="show-register">Créer un compte</a></p>
        </form>
        <form id="auth-form-register" class="ds-form" novalidate style="display:none">
          <div class="ds-form__group">
            <label class="ds-form__label" for="register-name">Nom complet</label>
            <input type="text" id="register-name" placeholder="Jean Dupont" autocomplete="name"/>
            <div class="ds-form__error" role="alert" aria-live="polite" id="register-name-error"></div>
          </div>
          <div class="ds-form__group">
            <label class="ds-form__label" for="register-email">E-mail</label>
            <input type="email" id="register-email" placeholder="vous@exemple.com" autocomplete="email"/>
            <div class="ds-form__error" role="alert" aria-live="polite" id="register-email-error"></div>
          </div>
          <div class="ds-form__group">
            <label class="ds-form__label" for="register-password">Mot de passe</label>
            <div class="ds-form__row">
              <input type="password" id="register-password" placeholder="••••••••" autocomplete="new-password"/>
              <button type="button" class="ds-form__checkbox" id="register-toggle-pw" aria-label="Afficher le mot de passe">👁</button>
            </div>
            <div class="ds-form__error" role="alert" aria-live="polite" id="register-password-error"></div>
          </div>
          <div class="ds-form__group">
            <label class="ds-form__label" for="register-confirm">Confirmer le mot de passe</label>
            <input type="password" id="register-confirm" placeholder="••••••••" autocomplete="new-password"/>
            <div class="ds-form__error" role="alert" aria-live="polite" id="register-confirm-error"></div>
          </div>
          <div class="ds-form__error" role="alert" aria-live="polite" id="register-error"></div>
          <button type="submit" class="button button--primary" id="register-submit">Créer le compte</button>
          <p style="margin:10px 0 0;text-align:center;color:var(--ds-text-muted);font-size:0.88rem">Déjà un compte ? <a href="#" class="auth-footer__link" id="show-login">Se connecter</a></p>
        </form>
      </div>
      <div class="auth-footer">
        <span class="auth-footer__text" id="auth-status"></span>
        <button type="button" class="button button--ghost" id="auth-close">Continuer en invité</button>
      </div>
    </div>
  </div>
</header>
<div class="nav-scrim" data-nav-scrim hidden></div>
`;

const FOOTER = `
<footer class="site-footer">
  <div class="container site-footer__inner">
    <p class="site-footer__meta">Inside the Computer — plateforme d'apprentissage.</p>
    <nav class="site-footer__links" aria-label="Liens de pied de page">
      <a href="/courses">Cours</a>
      <a href="/quiz">Quiz</a>
      <a href="/leaderboard">Classement</a>
      <a href="/profile">Profil</a>
    </nav>
  </div>
</footer>
`;

export function mountShell() {
  const host = document.getElementById('site-shell');
  if (!host) return;
  host.innerHTML = HEADER;
  const main = document.getElementById('main-content');
  if (main && !document.querySelector('.site-footer')) {
    main.insertAdjacentHTML('afterend', FOOTER);
  }
}
