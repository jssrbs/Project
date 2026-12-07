import { initPage, el } from './page-init.js?v=6';
import { getLeaderboard } from './backend-api.js?v=4';

const root = document.getElementById('leaderboard-root');
const state = { page: 1, pages: 1, current: null };

function initials(name) {
  return (name || 'U').trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
}

function avatar(user) {
  return el('span', { class: 'podium__avatar' },
    user.avatarUrl ? [el('img', { src: user.avatarUrl, alt: '' })] : initials(user.name)
  );
}

function render(data) {
  state.pages = data.pages;
  state.current = data.current;

  const podium = data.top3?.length
    ? el('div', { class: 'podium' }, data.top3.map(user => el('div', { class: `podium__item podium__item--${user.position}` }, [
        el('span', { class: 'podium__rank', text: `#${user.position}` }),
        avatar(user),
        el('span', { class: 'podium__name', text: user.name }),
        el('span', { class: 'podium__xp', text: `${user.xp} XP` }),
        el('span', { class: 'badge', text: `Niveau ${user.level}` })
      ])))
    : null;

  const me = data.current
    ? el('div', { class: 'panel' }, [
        el('h2', { class: 'panel__title', text: 'Votre position' }),
        el('p', { class: 'panel__desc', text: `#${data.current.position} — ${data.current.name} — ${data.current.xp} XP (niveau ${data.current.level})` })
      ])
    : null;

  const table = el('section', { class: 'panel' }, [
    el('h2', { class: 'panel__title', text: 'Classement complet' }),
    data.ranking?.length
      ? el('table', { class: 'leaderboard-table' }, [
          el('thead', {}, el('tr', {}, [
            el('th', { text: '#' }),
            el('th', { text: 'Apprenant' }),
            el('th', { text: 'Niveau' }),
            el('th', { text: 'XP' }),
            el('th', { text: 'Cours' }),
            el('th', { text: 'Quiz' }),
            el('th', { text: 'Moyenne' })
          ])),
          el('tbody', {}, data.ranking.map(user => el('tr', {
            class: state.current && user.position === state.current.position ? 'is-me' : ''
          }, [
            el('td', { text: `#${user.position}` }),
            el('td', { text: user.name }),
            el('td', { text: `Niv. ${user.level}` }),
            el('td', { text: user.xp }),
            el('td', { text: user.completedCourses ?? 0 }),
            el('td', { text: user.completedQuizzes ?? 0 }),
            el('td', { text: `${user.averageQuizPercentage ?? 0}%` })
          ])))
        ])
      : el('p', { class: 'panel__desc', text: 'Le classement est vide pour le moment.' }),
    el('nav', { class: 'pager', 'aria-label': 'Pagination du classement' }, [
      el('button', {
        type: 'button', class: 'pager__btn', disabled: state.page <= 1,
        text: 'Précédent', onclick: () => load(state.page - 1)
      }),
      el('span', { class: 'pager__info', text: `Page ${data.page} / ${data.pages}` }),
      el('button', {
        type: 'button', class: 'pager__btn', disabled: state.page >= data.pages,
        text: 'Suivant', onclick: () => load(state.page + 1)
      })
    ])
  ]);

  root.replaceChildren(...[podium, me, table].filter(Boolean));
}

async function load(page = 1) {
  state.page = page;
  root.replaceChildren(el('p', { class: 'empty-state', text: 'Chargement du classement…' }));
  try {
    const res = await getLeaderboard({ page, limit: 10 });
    if (!res.ok) throw new Error(res.error || 'Classement indisponible.');
    render(res);
  } catch (error) {
    root.replaceChildren(el('p', { class: 'empty-state', text: error.message }));
  }
}

async function main() {
  await initPage();
  await load(1);
}

main();
