import { initPage, el, formatDate, formatDuration } from './page-init.js?v=6';
import { getStudentProfile, uploadAvatar } from './backend-api.js?v=4';

const root = document.getElementById('profile-root');

function initials(name) {
  return (name || 'U').trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
}

function renderLoginPrompt(auth) {
  root.replaceChildren(
    el('header', { class: 'page-hero' }, [
      el('p', { class: 'page-eyebrow', text: 'Profil' }),
      el('h1', { class: 'page-title', text: 'Votre progression' }),
      el('p', { class: 'page-lead', text: 'Connectez-vous pour voir votre XP, vos résultats et vos succès.' })
    ]),
    el('div', { class: 'panel' }, [
      el('h2', { class: 'panel__title', text: 'Connexion requise' }),
      el('p', { class: 'panel__desc', text: 'Votre profil est privé. Utilisez le bouton « Connexion » en haut de la page.' }),
      el('button', { type: 'button', class: 'button button--primary', text: 'Se connecter', onclick: () => auth?.requireAuth?.() })
    ])
  );
}

function statTile(label, value) {
  return el('div', { class: 'stat-tile' }, [
    el('div', { class: 'stat-tile__value', text: value }),
    el('div', { class: 'stat-tile__label', text: label })
  ]);
}

function renderProfile(profile) {
  const avatar = el('div', { class: 'profile-hero__avatar' },
    profile.avatarUrl
      ? [el('img', { src: profile.avatarUrl, alt: '' })]
      : initials(profile.name)
  );

  const hero = el('section', { class: 'profile-hero' }, [
    avatar,
    el('div', { class: 'profile-hero__info' }, [
      el('h1', { class: 'profile-hero__name', text: profile.name }),
      el('p', { class: 'profile-hero__email', text: profile.email }),
      el('div', { class: 'card-meta' }, [
        el('span', { class: 'badge', text: `Niveau ${profile.level} — ${profile.levelName}` }),
        el('span', { class: 'badge badge--purple', text: `${profile.xp} XP` }),
        profile.globalRank ? el('span', { class: 'badge badge--green', text: `Rang #${profile.globalRank} / ${profile.totalStudents}` }) : null
      ]),
      el('div', { class: 'progress', title: `${profile.levelProgress}%` }, [
        el('div', { class: 'progress__bar', style: `width:${Math.max(0, Math.min(100, profile.levelProgress))}%` })
      ]),
      el('p', { class: 'panel__desc', text: profile.xpToNext != null ? `${profile.xpToNext} XP avant le niveau suivant` : 'Niveau maximum atteint' })
    ]),
    el('label', { class: 'button button--ghost', style: 'margin-left:auto;cursor:pointer' }, [
      'Changer la photo',
      el('input', {
        type: 'file', accept: 'image/*', style: 'display:none',
        onchange: async (event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          try {
            const res = await uploadAvatar(file);
            if (res.ok) {
              event.target.value = '';
              await loadProfile();
            } else {
              alert(res.error || 'Téléversement impossible.');
            }
          } catch (error) {
            alert(error.message);
          }
        }
      })
    ])
  ]);

  const stats = el('div', { class: 'stat-grid' }, [
    statTile('XP total', profile.xp),
    statTile('Cours terminés', profile.completedCourses.length),
    statTile('Quiz terminés', profile.completedQuizzes),
    statTile('Moyenne quiz', `${profile.averageQuizPercentage}%`),
    statTile('Progression globale', `${profile.overallProgress}%`)
  ]);

  const achievements = el('section', { class: 'panel' }, [
    el('h2', { class: 'panel__title', text: 'Succès' }),
    profile.achievements.length
      ? el('div', { class: 'achievement-grid' }, profile.achievements.map(item => el('div', { class: 'achievement' }, [
          el('div', { class: 'achievement__icon', text: item.icon || '🏅' }),
          el('div', { class: 'achievement__title', text: item.title || item.key }),
          item.description ? el('div', { class: 'achievement__date', text: item.description }) : null,
          el('div', { class: 'achievement__date', text: formatDate(item.awardedAt) })
        ])))
      : el('p', { class: 'panel__desc', text: 'Terminez des cours et des quiz pour débloquer vos premiers succès.' })
  ]);

  const history = el('section', { class: 'panel' }, [
    el('h2', { class: 'panel__title', text: 'Historique des résultats' }),
    profile.quizHistory.length
      ? el('table', { class: 'history-table' }, [
          el('thead', {}, el('tr', {}, [
            el('th', { text: 'Quiz' }),
            el('th', { text: 'Score' }),
            el('th', { text: 'Statut' }),
            el('th', { text: 'Temps' }),
            el('th', { text: 'Date' })
          ])),
          el('tbody', {}, profile.quizHistory.map(item => el('tr', {}, [
            el('td', {}, [
              el('strong', { text: item.quizTitle }),
              item.courseTitle ? el('small', { style: 'display:block;color:var(--text-muted)', text: item.courseTitle }) : null
            ]),
            el('td', { text: `${item.score}/${item.maxScore} (${item.percentage}%)` }),
            el('td', {}, el('span', { class: `badge ${item.passed ? 'badge--green' : 'badge--amber'}`, text: item.passed ? 'Réussi' : 'Échoué' })),
            el('td', { text: formatDuration(item.timeTaken) }),
            el('td', { text: formatDate(item.completedAt) })
          ])))
        ])
      : el('p', { class: 'panel__desc', text: 'Aucun résultat pour le moment.' }),
    el('div', { class: 'page-toolbar' }, [
      el('a', { class: 'button button--primary', href: '/quiz', text: 'Passer un quiz' }),
      el('a', { class: 'button button--ghost', href: '/leaderboard', text: 'Voir le classement' })
    ])
  ]);

  const courses = el('section', { class: 'panel' }, [
    el('h2', { class: 'panel__title', text: 'Cours terminés' }),
    profile.completedCourses.length
      ? el('div', { class: 'card-meta' }, profile.completedCourses.map(course => el('a', {
          class: 'badge badge--green',
          href: `/course?slug=${encodeURIComponent(course.slug)}`,
          text: course.title
        })))
      : el('p', { class: 'panel__desc', text: 'Aucun cours terminé pour le moment.' })
  ]);

  root.replaceChildren(hero, stats, el('div', { class: 'panel-stack' }, [achievements, courses, history]));
}

async function loadProfile() {
  root.replaceChildren(el('p', { class: 'empty-state', text: 'Chargement de votre profil…' }));
  try {
    const res = await getStudentProfile();
    if (!res.ok) throw new Error(res.error || 'Profil indisponible.');
    renderProfile(res.profile);
  } catch (error) {
    root.replaceChildren(el('p', { class: 'empty-state', text: error.message }));
  }
}

async function main() {
  const auth = await initPage();
  let session = { ok: false };
  try {
    session = auth ? await auth.requireAuth() : { ok: false };
  } catch (_) {}
  if (!session.ok) {
    renderLoginPrompt(auth);
    return;
  }
  await loadProfile();
}

main();
