import { initPage, el, textOf, formatDuration } from './page-init.js?v=6';
import { getQuizzes, getQuiz, getQuizQuestions, submitQuizAttempt } from './backend-api.js?v=4';

const root = document.getElementById('quiz-root');
const letters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

const difficultyLabel = {
  beginner: 'Débutant', facile: 'Débutant',
  intermediate: 'Intermédiaire', moyen: 'Intermédiaire',
  advanced: 'Avancé', difficile: 'Avancé'
};

function loading(message) {
  root.replaceChildren(el('p', { class: 'empty-state', text: message }));
}

function renderQuizList(quizzes) {
  root.replaceChildren(
    el('header', { class: 'page-hero' }, [
      el('p', { class: 'page-eyebrow', text: 'Quiz' }),
      el('h1', { class: 'page-title', text: 'Testez vos connaissances' }),
      el('p', { class: 'page-lead', text: 'Chaque tentative est corrigée côté serveur. Votre score, votre XP et votre progression sont enregistrés dans votre profil.' })
    ]),
    quizzes.length
      ? el('div', { class: 'card-grid' }, quizzes.map(quiz => el('article', { class: 'quiz-card' }, [
          el('h2', { class: 'quiz-card__title', text: textOf(quiz.title) }),
          el('p', { class: 'quiz-card__desc', text: textOf(quiz.description) }),
          el('div', { class: 'card-meta' }, [
            el('span', { class: 'badge', text: difficultyLabel[quiz.difficulty] || 'Quiz' }),
            el('span', { class: 'badge', text: `${quiz.questionCount ?? 0} question${(quiz.questionCount ?? 0) > 1 ? 's' : ''}` }),
            el('a', { class: 'button button--primary', href: `/quiz?slug=${encodeURIComponent(quiz.slug)}`, style: 'margin-left:auto', text: 'Commencer' })
          ])
        ])))
      : el('p', { class: 'empty-state', text: 'Aucun quiz publié pour le moment.' })
  );
}

async function renderQuiz(slug, auth) {
  loading('Chargement du quiz…');
  try {
    const [metaRes, questionsRes] = await Promise.all([getQuiz(slug), getQuizQuestions(slug)]);
    if (!metaRes.ok) throw new Error(metaRes.error || 'Quiz introuvable.');
    if (!questionsRes.ok) throw new Error(questionsRes.error || 'Questions indisponibles.');

    const quiz = metaRes.quiz;
    const questions = questionsRes.questions || [];
    const answers = new Map();
    let attemptId = crypto.randomUUID();
    const startedAt = Date.now();

    const header = el('header', { class: 'page-hero' }, [
      el('p', { class: 'page-eyebrow', text: 'Quiz' }),
      el('h1', { class: 'page-title', text: textOf(quiz.title) }),
      el('p', { class: 'page-lead', text: textOf(quiz.description) }),
      el('div', { class: 'quiz-meta' }, [
        el('span', { class: 'badge', text: difficultyLabel[quiz.difficulty] || 'Quiz' }),
        el('span', { class: 'badge', text: `${questions.length} question${questions.length > 1 ? 's' : ''}` }),
        el('span', { class: 'badge', text: `${quiz.totalPoints || questions.reduce((sum, q) => sum + (q.points || 1), 0)} points` }),
        quiz.timeLimitMinutes ? el('span', { class: 'badge', text: `${quiz.timeLimitMinutes} min` }) : null
      ])
    ]);

    const questionNodes = questions.map((question, index) => {
      const options = (question.options || []).map((option, optionIndex) => el('button', {
        type: 'button',
        class: 'option',
        'data-question': question.id,
        'data-index': optionIndex,
        onclick: () => {
          answers.set(question.id, optionIndex);
          questionNodes[index].querySelectorAll('.option').forEach(node => {
            node.classList.toggle('is-selected', Number(node.dataset.index) === optionIndex);
          });
        }
      }, [
        el('span', { class: 'option__key', text: letters[optionIndex] || String(optionIndex + 1) }),
        el('span', { text: textOf(option.text) })
      ]));

      return el('article', { class: 'question-card' }, [
        el('div', { class: 'question-card__head' }, [
          el('span', { text: `Question ${index + 1} / ${questions.length}` }),
          el('span', { text: `${question.points || 1} pt` })
        ]),
        el('p', { class: 'question-card__text', text: textOf(question.text) }),
        question.imageUrl ? el('img', { src: question.imageUrl, alt: '', style: 'max-width:100%;border-radius:10px' }) : null,
        el('div', { class: 'option-list' }, options)
      ]);
    });

    const submitButton = el('button', { type: 'submit', class: 'button button--primary', text: 'Soumettre mes réponses' });
    const status = el('p', { class: 'page-lead', role: 'status' });
    const form = el('form', { class: 'quiz-shell' }, [
      ...questionNodes,
      el('div', { class: 'page-toolbar' }, [
        submitButton,
        el('a', { class: 'button button--ghost', href: '/quiz', text: 'Retour aux quiz' })
      ]),
      status
    ]);

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      status.replaceChildren(el('span', { text: 'Vérification de votre session…' }));
      const loggedIn = auth && typeof auth.requireAuth === 'function'
        ? await auth.requireAuth()
        : { ok: false };
      if (!loggedIn.ok) {
        status.replaceChildren(el('span', { text: 'Connectez-vous pour enregistrer votre score, puis cliquez à nouveau sur « Soumettre ».' }));
        return;
      }
      if (answers.size < questions.length) {
        status.replaceChildren(el('span', { text: `Répondez à toutes les questions (${answers.size}/${questions.length}).` }));
        return;
      }
      submitButton.disabled = true;
      submitButton.textContent = 'Correction…';
      status.replaceChildren();
      try {
        const res = await submitQuizAttempt(slug, {
          attemptId,
          timeTaken: Math.round((Date.now() - startedAt) / 1000),
          answers: questions.map(question => ({ questionId: question.id, answerIndex: answers.get(question.id) }))
        });
        if (!res.ok) throw new Error(res.error || 'Soumission impossible.');
        renderResult(quiz, res.result, slug, questions);
      } catch (error) {
        submitButton.disabled = false;
        submitButton.textContent = 'Soumettre mes réponses';
        status.replaceChildren(el('span', { text: error.message }));
      }
    });

    root.replaceChildren(header, form);
  } catch (error) {
    root.replaceChildren(el('p', { class: 'empty-state', text: error.message }));
  }
}

function renderResult(quiz, result, slug, questions) {
  const review = el('div', { class: 'answer-review' }, (result.answers || []).map((answer, index) => el('div', {
    class: `answer-review__item ${answer.isCorrect ? 'is-correct' : 'is-wrong'}`
  }, [
    el('p', {}, [
      el('strong', { text: `${index + 1}. ${answer.questionText || ''}` })
    ]),
    el('small', { text: `Votre réponse : ${(answer.options || [])[answer.selectedIndex] ?? 'aucune'} — ${answer.isCorrect ? 'correcte' : 'incorrecte'}` }),
    answer.explanation ? el('p', { class: 'page-lead', style: 'font-size:.85rem', text: answer.explanation }) : null
  ])));

  root.replaceChildren(
    el('header', { class: 'page-hero' }, [
      el('p', { class: 'page-eyebrow', text: 'Résultat' }),
      el('h1', { class: 'page-title', text: textOf(quiz.title) }),
      el('div', { class: 'quiz-result' }, [
        el('div', { class: 'quiz-result__score', text: `${result.percentage}%` }),
        el('div', { class: 'card-meta' }, [
          el('span', { class: `badge ${result.passed ? 'badge--green' : 'badge--amber'}`, text: result.passed ? 'Réussi' : 'À revoir' }),
          el('span', { class: 'badge', text: `${result.score}/${result.maxScore ?? result.total ?? 0} points` }),
          el('span', { class: 'badge', text: `${result.correctAnswers ?? 0} bonnes réponses` }),
          el('span', { class: 'badge', text: formatDuration(result.timeTaken) })
        ])
      ])
    ]),
    el('section', { class: 'panel' }, [
      el('h2', { class: 'panel__title', text: 'Correction détaillée' }),
      review
    ]),
    el('div', { class: 'page-toolbar' }, [
      el('a', { class: 'button button--primary', href: '/profile', text: 'Voir mon profil' }),
      el('a', { class: 'button button--ghost', href: `/quiz?slug=${encodeURIComponent(slug)}`, text: 'Refaire le quiz' }),
      el('a', { class: 'button button--ghost', href: '/quiz', text: 'Tous les quiz' })
    ])
  );
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function main() {
  const auth = await initPage();
  const slug = new URLSearchParams(window.location.search).get('slug');
  if (slug) {
    await renderQuiz(slug, auth);
    return;
  }
  loading('Chargement des quiz…');
  try {
    const res = await getQuizzes();
    renderQuizList(res.quizzes || []);
  } catch (error) {
    root.replaceChildren(el('p', { class: 'empty-state', text: error.message }));
  }
}

main();
