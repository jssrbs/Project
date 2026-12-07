import { initPage, el, textOf } from './page-init.js?v=6';
import { getCourses, getQuizzes } from './backend-api.js?v=4';

const courseGrid = document.getElementById('course-grid');
const quizGrid = document.getElementById('quiz-grid');
const searchInput = document.getElementById('course-search');
const filters = document.querySelectorAll('[data-filter]');

let allCourses = [];
let allQuizzes = [];
let activeFilter = 'all';
let query = '';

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

function matches(item) {
  const level = item.difficulty || item.level || 'beginner';
  if (activeFilter !== 'all' && level !== activeFilter) return false;
  if (!query) return true;
  const haystack = `${textOf(item.title)} ${textOf(item.description)} ${item.slug || ''}`.toLowerCase();
  return haystack.includes(query);
}

function renderCourses() {
  const list = allCourses.filter(matches);
  courseGrid.replaceChildren(...(list.length ? list.map(course => {
    const level = course.difficulty || course.level || 'beginner';
    const image = course.imageUrl || course.thumbnail;
    return el('article', { class: 'course-card' }, [
      image
        ? el('div', { class: 'course-card__media course-card__media--image' }, el('img', { src: image, alt: textOf(course.title), loading: 'lazy' }))
        : el('div', { class: 'course-card__media', text: '💻' }),
      el('h3', { class: 'course-card__title', text: textOf(course.title) }),
      el('p', { class: 'course-card__desc', text: textOf(course.description) || 'Parcours guidé avec leçons et quiz.' }),
      Array.isArray(course.tags) && course.tags.length
        ? el('div', { class: 'card-meta' }, course.tags.slice(0, 4).map(tag => el('span', { class: 'badge', text: tag })))
        : null,
      el('div', { class: 'card-meta' }, [
        el('span', { class: `badge ${difficultyClass[level] || ''}`, text: difficultyLabel[level] || level }),
        el('span', { class: 'badge', text: (() => { const n = course.sectionCount ?? course.sections?.length ?? 0; return `${n} section${n > 1 ? 's' : ''}`; })() }),
        course.estimatedHours ? el('span', { class: 'badge', text: `${course.estimatedHours} h` }) : null,
        el('a', { class: 'button button--ghost', href: `/course?slug=${encodeURIComponent(course.slug)}`, style: 'margin-left:auto', text: 'Voir le cours' })
      ])
    ]);
  }) : [el('p', { class: 'empty-state', text: 'Aucun cours ne correspond à votre recherche.' })]));
}

function renderQuizzes() {
  const list = allQuizzes.filter(matches);
  quizGrid.replaceChildren(...(list.length ? list.map(quiz => {
    const level = quiz.difficulty || 'beginner';
    return el('article', { class: 'quiz-card' }, [
      el('h3', { class: 'quiz-card__title', text: textOf(quiz.title) }),
      el('p', { class: 'quiz-card__desc', text: textOf(quiz.description) || 'Testez vos connaissances.' }),
      el('div', { class: 'card-meta' }, [
        el('span', { class: `badge ${difficultyClass[level] || ''}`, text: difficultyLabel[level] || level }),
        el('span', { class: 'badge', text: (() => { const n = quiz.questionCount ?? quiz.questions?.length ?? 0; return `${n} question${n > 1 ? 's' : ''}`; })() }),
        quiz.timeLimitMinutes ? el('span', { class: 'badge', text: `${quiz.timeLimitMinutes} min` }) : null,
        el('a', { class: 'button button--primary', href: `/quiz?slug=${encodeURIComponent(quiz.slug)}`, style: 'margin-left:auto', text: 'Commencer' })
      ])
    ]);
  }) : [el('p', { class: 'empty-state', text: 'Aucun quiz ne correspond à votre recherche.' })]));
}

function renderAll() {
  renderCourses();
  renderQuizzes();
}

async function main() {
  await initPage();

  try {
    const [coursesRes, quizzesRes] = await Promise.all([getCourses(), getQuizzes()]);
    allCourses = coursesRes.courses || [];
    allQuizzes = quizzesRes.quizzes || [];
  } catch (error) {
    courseGrid.replaceChildren(el('p', { class: 'empty-state', text: error.message }));
    return;
  }
  renderAll();

  searchInput?.addEventListener('input', (event) => {
    query = event.target.value.trim().toLowerCase();
    renderAll();
  });

  filters.forEach(button => button.addEventListener('click', () => {
    activeFilter = button.dataset.filter;
    filters.forEach(item => item.classList.toggle('is-active', item === button));
    renderAll();
  }));
}

main();
