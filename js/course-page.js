import { initPage, el, textOf } from './page-init.js?v=6';
import { getCourse, completeResource } from './backend-api.js?v=4';

const difficultyLabel = {
  beginner: 'Débutant',
  facil: 'Débutant',
  facile: 'Débutant',
  intermediate: 'Intermédiaire',
  moyen: 'Intermédiaire',
  advanced: 'Avancé',
  difficile: 'Avancé'
};

const difficultyClass = {
  beginner: 'badge--green', facil: 'badge--green', facile: 'badge--green',
  intermediate: 'badge--amber', moyen: 'badge--amber',
  advanced: 'badge--purple', difficile: 'badge--purple'
};

const resourceIcon = {
  video: '🎬',
  pdf: '📄',
  article: '📝',
  exercise: '🧪',
  link: '🔗',
  code: '💻'
};

const root = document.getElementById('course-detail');
let slug = '';
let state = { course: null, sections: [], quizzes: [], progress: null };
let signedIn = false;

function courseMeta(course, sections, quizzes) {
  const level = course.difficulty || course.level || 'beginner';
  return el('div', { class: 'card-meta' }, [
    el('span', { class: `badge ${difficultyClass[level] || ''}`, text: difficultyLabel[level] || level || 'Cours' }),
    el('span', { class: 'badge', text: `${sections.length} section${sections.length === 1 ? '' : 's'}` }),
    el('span', { class: 'badge', text: `${quizzes.length} quiz` }),
    course.estimatedHours ? el('span', { class: 'badge', text: `${course.estimatedHours} h` }) : null,
    ...(Array.isArray(course.tags) ? course.tags.slice(0, 6).map(tag => el('span', { class: 'badge', text: tag })) : [])
  ]);
}

function progressSummary(progress, sections, quizzes) {
  const totalResources = sections.reduce((sum, section) => sum + (section.resources?.length || 0), 0);
  const doneResources = (progress?.completedResources || []).filter(id =>
    sections.some(section => (section.resources || []).some(resource => String(resource.id) === String(id)))
  ).length;
  const doneQuizzes = (progress?.completedQuizzes || []).filter(id =>
    quizzes.some(quiz => String(quiz.id) === String(id))
  ).length;
  const total = totalResources + quizzes.length;
  const done = doneResources + doneQuizzes;
  const percentage = total ? Math.round((done / total) * 100) : 0;

  return el('section', { class: 'panel', style: 'margin-top:22px' }, [
    el('h2', { class: 'panel__title', text: progress?.completed ? 'Cours terminé 🎉' : 'Votre progression' }),
    el('div', { class: 'progress', style: 'margin:14px 0' }, [
      el('div', { class: 'progress__bar', style: `width:${percentage}%` })
    ]),
    el('div', { class: 'card-meta' }, [
      el('span', { class: 'badge badge--green', text: `${percentage}%` }),
      el('span', { class: 'badge', text: `${doneResources}/${totalResources} ressource${totalResources > 1 ? 's' : ''}` }),
      el('span', { class: 'badge', text: `${doneQuizzes}/${quizzes.length} quiz` })
    ])
  ]);
}

function resourceRow(resource, course) {
  const done = (state.progress?.completedResources || []).some(id => String(id) === String(resource.id));
  const content = resource.content || {};
  const href = content.url || resource.imageUrl || '';
  const type = String(resource.type || 'article').toLowerCase();

  return el('li', { class: 'course-resource' }, [
    el('span', { class: 'course-resource__icon', text: resourceIcon[type] || '📘' }),
    el('div', { class: 'course-resource__body' }, [
      el('div', { class: 'course-resource__title' }, [
        href
          ? el('a', { href, target: '_blank', rel: 'noopener noreferrer', text: textOf(resource.title) })
          : el('span', { text: textOf(resource.title) }),
        done ? el('span', { class: 'badge badge--green', text: 'Terminé' }) : null
      ]),
      textOf(resource.description)
        ? el('p', { class: 'course-resource__desc', text: textOf(resource.description) })
        : null
    ]),
    signedIn && !done
      ? el('button', {
          type: 'button',
          class: 'button button--ghost',
          text: 'Marquer terminé',
          onclick: async (event) => {
            event.target.disabled = true;
            event.target.textContent = '…';
            try {
              const res = await completeResource(course.slug, resource.id);
              if (res?.progress) {
                state.progress = {
                  completed: res.progress.completed,
                  completedResources: state.progress?.completedResources || [],
                  completedQuizzes: state.progress?.completedQuizzes || []
                };
                // Optimistically record the resource, then reload authoritative state.
                if (!state.progress.completedResources.some(id => String(id) === String(resource.id))) {
                  state.progress.completedResources.push(resource.id);
                }
              }
              await loadCourse({ silent: true });
            } catch (error) {
              event.target.disabled = false;
              event.target.textContent = 'Marquer terminé';
              alert(error.message || 'Impossible de mettre à jour la progression.');
            }
          }
        })
      : null
  ]);
}

function sectionPanel(section, course) {
  const quizLinks = (section.quizIds || [])
    .map(id => state.quizzes.find(quiz => String(quiz.id) === String(id)))
    .filter(Boolean);

  return el('section', { class: 'panel' }, [
    el('div', { class: 'panel__head' }, [
      el('h2', { class: 'panel__title', text: textOf(section.title) }),
      el('div', { class: 'card-meta' }, [
        section.durationMinutes ? el('span', { class: 'badge', text: `${section.durationMinutes} min` }) : null,
        el('span', { class: 'badge badge--purple', text: `${(section.resources || []).length} ressource${(section.resources || []).length > 1 ? 's' : ''}` })
      ])
    ]),
    textOf(section.description) ? el('p', { class: 'panel__desc', text: textOf(section.description) }) : null,
    (section.resources || []).length
      ? el('ul', { class: 'course-resource-list' }, section.resources.map(resource => resourceRow(resource, course)))
      : el('p', { class: 'panel__desc', text: 'Aucune ressource publiée dans cette section.' }),
    quizLinks.length
      ? el('div', { class: 'card-meta', style: 'margin-top:14px' }, [
          el('span', { class: 'badge', text: 'Quiz de la section' }),
          ...quizLinks.map(quiz => el('a', {
            class: 'button button--primary',
            href: `/quiz?slug=${encodeURIComponent(quiz.slug)}`,
            text: textOf(quiz.title)
          }))
        ])
      : null
  ]);
}

function render() {
  const { course, sections, quizzes, progress } = state;
  if (!course) return;

  const image = course.imageUrl || course.thumbnail;
  const hero = el('header', { class: 'course-hero' }, [
    image
      ? el('div', { class: 'course-hero__media' }, el('img', { src: image, alt: textOf(course.title), loading: 'lazy' }))
      : el('div', { class: 'course-hero__media course-hero__media--fallback', text: '💻' }),
    el('div', { class: 'course-hero__body' }, [
      el('a', { class: 'page-eyebrow', href: '/courses', text: '← Tous les cours' }),
      el('h1', { class: 'page-title', text: textOf(course.title) }),
      el('p', { class: 'page-lead', text: textOf(course.description) || 'Parcours guidé avec leçons et quiz.' }),
      courseMeta(course, sections, quizzes)
    ])
  ]);

  const progressNode = signedIn ? progressSummary(progress, sections, quizzes) : null;

  const content = sections.length
    ? el('div', { class: 'panel-stack' }, sections.map(section => sectionPanel(section, course)))
    : el('p', { class: 'empty-state', text: 'Ce cours n’a pas encore de section publiée.' });

  // Quizzes not attached to a section (course-level quizzes).
  const linkedIds = new Set(sections.flatMap(section => (section.quizIds || []).map(String)));
  const looseQuizzes = quizzes.filter(quiz => !linkedIds.has(String(quiz.id)));
  const quizSection = looseQuizzes.length
    ? el('section', { class: 'panel' }, [
        el('h2', { class: 'panel__title', text: 'Quiz du cours' }),
        el('p', { class: 'panel__desc', text: 'Testez vos connaissances sur l’ensemble du cours.' }),
        el('div', { class: 'card-meta', style: 'margin-top:12px' }, looseQuizzes.map(quiz => el('a', {
          class: 'button button--primary',
          href: `/quiz?slug=${encodeURIComponent(quiz.slug)}`,
          text: textOf(quiz.title)
        })))
      ])
    : null;

  root.replaceChildren(
    ...[
      hero,
      progressNode,
      el('div', { class: 'course-body' }, [content, quizSection])
    ].filter(Boolean)
  );
}

async function loadCourse({ silent = false } = {}) {
  if (!silent) root.replaceChildren(el('p', { class: 'empty-state', text: 'Chargement du cours…' }));
  try {
    const res = await getCourse(slug);
    if (!res.ok) throw new Error(res.error || 'Cours introuvable.');
    state = {
      course: res.course,
      sections: res.sections || [],
      quizzes: res.quizzes || [],
      progress: res.progress || null
    };
    document.title = `${textOf(res.course.title) || 'Cours'} — Inside the Computer`;
    render();
  } catch (error) {
    root.replaceChildren(
      el('p', { class: 'empty-state', text: error.message }),
      el('div', { class: 'page-toolbar' }, el('a', { class: 'button button--ghost', href: '/courses', text: '← Retour aux cours' }))
    );
  }
}

async function main() {
  await initPage();
  try {
    const auth = await import('./auth-ui.js?v=6');
    signedIn = Boolean(auth.getAuthUser?.());
  } catch (_) {
    signedIn = false;
  }

  slug = new URLSearchParams(window.location.search).get('slug') || '';
  if (!slug) {
    root.replaceChildren(
      el('p', { class: 'empty-state', text: 'Aucun cours sélectionné.' }),
      el('div', { class: 'page-toolbar' }, el('a', { class: 'button button--primary', href: '/courses', text: 'Voir tous les cours' }))
    );
    return;
  }

  await loadCourse();
}

main();
