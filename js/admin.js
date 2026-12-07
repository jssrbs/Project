import { t, onLanguageChange, applyTranslations } from './translations.js';
import { 
  adminGetUsers, adminGetUser, adminCreateUser, adminUpdateUser, adminDeleteUser, adminUpdateUserStatus,
  adminGetCategories, adminCreateCategory, adminUpdateCategory, adminDeleteCategory,
  adminGetQuizzes, adminCreateQuiz, adminUpdateQuiz, adminDeleteQuiz,
  adminGetQuestions, adminCreateQuestion, adminUpdateQuestion, adminDeleteQuestion,
  adminGetCourses, adminCreateCourse, adminUpdateCourse, adminDeleteCourse,
  adminGetSections, adminCreateSection, adminUpdateSection, adminDeleteSection,
  adminGetResources, adminCreateResource, adminUpdateResource, adminDeleteResource,
  adminGetReferences, adminCreateReference, adminUpdateReference, adminDeleteReference,
  adminGetAiDocuments, adminReindexAiDocuments,
  adminGetQuizStats, adminGetUserStats, adminGetOverview, adminGetResults, adminGetResult,
  adminGetRankings, adminGetGamificationSettings, adminUpdateGamificationSettings,
  authMe,
  uploadFile
} from './backend-api.js?v=4';

let state = {
  root: null,
  body: null,
  currentTab: 'overview',
  currentView: 'list',
  currentEntity: null,
  currentEntityId: null,
  searchQuery: '',
  page: 1,
  totalPages: 1,
  unsub: null,
  tabs: [
    { id: 'overview', label: 'Vue d’ensemble', group: 'Pilotage' },
    { id: 'stats', label: 'admin.tabs.stats', group: 'Pilotage' },
    { id: 'results', label: 'Résultats', group: 'Pilotage' },
    { id: 'rankings', label: 'Classement', group: 'Pilotage' },
    { id: 'settings', label: 'Paramètres', group: 'Pilotage' },
    { id: 'courses', label: 'admin.tabs.courses', group: 'Contenu' },
    { id: 'sections', label: 'admin.tabs.sections', group: 'Contenu' },
    { id: 'resources', label: 'admin.tabs.resources', group: 'Contenu' },
    { id: 'references', label: 'admin.tabs.references', group: 'Contenu' },
    { id: 'ai', label: 'Documents IA', group: 'Contenu' },
    { id: 'categories', label: 'admin.tabs.categories', group: 'Contenu' },
    { id: 'quizzes', label: 'admin.tabs.quizzes', group: 'Évaluation' },
    { id: 'questions', label: 'admin.tabs.questions', group: 'Évaluation' },
    { id: 'users', label: 'admin.tabs.users', group: 'Comptes' }
  ]
};

function create(tag, attrs = {}, children = []) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of [].concat(children)) if (c != null) el.append(c);
  return el;
}

function renderTabs() {
  const groups = [];
  state.tabs.forEach(tab => {
    const name = tab.group || 'Général';
    let bucket = groups.find(item => item.name === name);
    if (!bucket) {
      bucket = { name, tabs: [] };
      groups.push(bucket);
    }
    bucket.tabs.push(tab);
  });

  const tabButton = (tab) => create('button', {
    class: `admin-tab ${state.currentTab === tab.id ? 'is-active' : ''}`,
    type: 'button',
    role: 'tab',
    'aria-selected': state.currentTab === tab.id,
    'data-tab': tab.id,
    title: t(tab.label),
    onclick: () => switchTab(tab.id)
  }, [
    create('span', { class: 'admin-tab__label', text: t(tab.label) })
  ]);

  return create('nav', { class: 'admin-tabs', 'aria-label': 'Sections d’administration' },
    groups.map((bucket, index) => create('div', {
      class: `admin-tabs__group${index === 0 ? ' admin-tabs__group--first' : ''}`
    }, [
      create('p', { class: 'admin-tabs__title', text: bucket.name }),
      create('div', { class: 'admin-tabs__list', role: 'tablist', 'aria-label': bucket.name },
        bucket.tabs.map(tabButton))
    ]))
  );
}

async function switchTab(tabId) {
  state.currentTab = tabId;
  state.currentView = 'list';
  state.currentEntity = null;
  state.currentEntityId = null;
  state.page = 1;
  state.searchQuery = '';
  state.root?.querySelectorAll('.admin-tab').forEach(button => {
    const active = button.dataset.tab === tabId;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-selected', String(active));
  });
  await renderTabContent();
}

let renderQueue = Promise.resolve();
let renderPending = false;

function renderTabContent() {
  if (renderPending) return renderQueue;
  renderPending = true;
  const run = renderQueue.then(async () => {
    renderPending = false;
    await performTabRender();
  });
  renderQueue = run.catch(() => {});
  return run;
}

async function performTabRender() {
  const tab = state.tabs.find(t => t.id === state.currentTab);
  if (!tab || !state.body) return;

  state.body.innerHTML = '';
  state.body.className = 'admin-body';

  const addButton = state.currentView === 'list' && !['overview', 'results', 'rankings', 'settings', 'stats', 'ai'].includes(tab.id)
    ? create('button', { class: 'button button--primary admin-header__add', onclick: () => showCreateForm(tab.id) }, [
        create('span', { text: '+' }),
        create('span', { text: t('admin.addNew') })
      ])
    : null;

  const header = create('header', { class: 'admin-header' }, [
    create('h1', { class: 'admin-header__title', text: t(tab.label) }),
    tab.id === 'courses' && state.currentView === 'list'
      ? create('div', { class: 'admin-header__actions' }, [
          create('button', { class: 'button button--ghost admin-import-open', onclick: () => openCourseImport() }, [
            create('span', { text: '⇪' }),
            create('span', { text: 'Importer un cours' })
          ]),
          addButton
        ])
      : addButton,
    state.currentView !== 'list' 
      ? create('button', { class: 'button button--ghost admin-header__back', onclick: () => { state.currentView = 'list'; state.currentEntity = null; state.currentEntityId = null; renderTabContent(); } }, [
          create('span', { text: '←' }),
          create('span', { text: t('admin.backToList') })
        ])
      : null
  ]);
  state.body.append(header);

  if (state.currentView === 'list' && ['users', 'categories', 'quizzes', 'questions', 'courses', 'sections', 'resources', 'references', 'results', 'rankings'].includes(tab.id)) {
    state.body.append(create('div', { class: 'admin-search' }, [
      create('input', {
        type: 'search',
        class: 'admin-search__input',
        placeholder: t('admin.searchPlaceholder'),
        value: state.searchQuery,
        oninput: (e) => { state.searchQuery = e.target.value; state.page = 1; renderTabContent(); }
      })
    ]));
  }

  try {
    switch (tab.id) {
      case 'overview': await renderOverview(); break;
      case 'results': await renderResults(); break;
      case 'rankings': await renderRankings(); break;
      case 'settings': await renderSettings(); break;
      case 'dashboard': await renderDashboard(); break;
      case 'users': await renderUsers(); break;
      case 'categories': await renderCategories(); break;
      case 'quizzes': await renderQuizzes(); break;
      case 'questions': await renderQuestions(); break;
      case 'courses': await renderCourses(); break;
      case 'sections': await renderSections(); break;
      case 'resources': await renderResources(); break;
      case 'references': await renderReferences(); break;
      case 'ai': await renderAiDocuments(); break;
      case 'stats': await renderStats(); break;
    }
  } catch (error) {
    console.error('Admin render error:', error);
    state.body.append(create('p', { class: 'admin-error', text: error.message }));
  }
}

async function renderOverview() {
  const container = create('div', { class: 'admin-dashboard' });
  try {
    const res = await adminGetOverview();
    if (!res.ok) return showError(res.error);
    const s = res.stats;

    const cards = [
      { label: 'Étudiants', value: s.students, icon: '👥' },
      { label: 'Cours publiés', value: `${s.publishedCourses}/${s.courses}`, icon: '📚' },
      { label: 'Quiz publiés', value: `${s.publishedQuizzes}/${s.quizzes}`, icon: '❓' },
      { label: 'Tentatives (30 j)', value: s.attempts30, icon: '📝' },
      { label: 'Score moyen', value: `${s.averageScore}%`, icon: '📊' },
      { label: 'Taux de réussite', value: `${s.attempts30 ? Math.round((s.passed30 / s.attempts30) * 100) : 0}%`, icon: '✅' }
    ];
    container.append(create('div', { class: 'admin-stats-grid' }, cards.map(card => create('article', { class: 'admin-stat-card' }, [
      create('div', { class: 'admin-stat-card__icon', text: card.icon }),
      create('div', { class: 'admin-stat-card__value', text: card.value }),
      create('div', { class: 'admin-stat-card__label', text: card.label })
    ]))));

    const quick = create('section', { class: 'admin-quick-actions' }, [
      create('h2', { class: 'admin-section-title', text: 'Actions rapides' }),
      create('div', { class: 'admin-action-grid' }, [
        create('button', { class: 'admin-action-btn', onclick: () => switchTab('users') }, [create('span', { class: 'admin-action-btn__icon', text: '👥' }), create('span', { text: 'Gérer les utilisateurs' })]),
        create('button', { class: 'admin-action-btn', onclick: () => switchTab('quizzes') }, [create('span', { class: 'admin-action-btn__icon', text: '❓' }), create('span', { text: 'Gérer les quiz' })]),
        create('button', { class: 'admin-action-btn', onclick: () => switchTab('courses') }, [create('span', { class: 'admin-action-btn__icon', text: '📚' }), create('span', { text: 'Gérer les cours' })]),
        create('button', { class: 'admin-action-btn', onclick: () => switchTab('settings') }, [create('span', { class: 'admin-action-btn__icon', text: '⚙️' }), create('span', { text: 'Règles de gamification' })])
      ])
    ]);
    container.append(quick);

    const columns = create('div', { class: 'admin-columns' }, [
      create('section', { class: 'admin-panel' }, [
        create('h2', { class: 'admin-section-title', text: 'Derniers résultats' }),
        res.recentResults.length
          ? create('table', { class: 'admin-table' }, [
              create('thead', {}, create('tr', {}, [
                create('th', { text: 'Étudiant' }),
                create('th', { text: 'Quiz' }),
                create('th', { text: 'Score' }),
                create('th', { text: 'Date' })
              ])),
              create('tbody', {}, res.recentResults.map(item => create('tr', {}, [
                create('td', {}, [create('strong', { text: item.userName }), create('small', { class: 'admin-muted', text: item.userEmail })]),
                create('td', { text: item.quizTitle }),
                create('td', {}, create('span', { class: `admin-badge admin-badge--${item.passed ? 'active' : 'inactive'}` }, `${item.percentage}%`)),
                create('td', { text: formatDate(item.createdAt) })
              ])))
            ])
          : create('p', { class: 'admin-empty', text: 'Aucun résultat pour le moment.' })
      ]),
      create('section', { class: 'admin-panel' }, [
        create('h2', { class: 'admin-section-title', text: 'Meilleurs apprenants' }),
        res.topLearners.length
          ? create('ol', { class: 'admin-ranking-list' }, res.topLearners.map(user => create('li', {}, [
              create('span', { class: 'admin-ranking-list__name', text: user.name || user.email }),
              create('span', { class: 'admin-ranking-list__xp', text: `${user.xp || 0} XP` })
            ])))
          : create('p', { class: 'admin-empty', text: 'Aucun apprenant.' })
      ])
    ]);
    container.append(columns);

    if (res.activity?.length) {
      const max = Math.max(...res.activity.map(day => day.attempts), 1);
      container.append(create('section', { class: 'admin-panel' }, [
        create('h2', { class: 'admin-section-title', text: 'Tentatives des 30 derniers jours' }),
        create('div', { class: 'admin-activity' }, res.activity.map(day => create('div', {
          class: 'admin-activity__bar',
          title: `${day._id}: ${day.attempts}`,
          style: { height: `${Math.max(4, Math.round((day.attempts / max) * 100))}%` }
        })))
      ]));
    }
  } catch (error) {
    console.error('Overview error:', error);
    container.append(create('p', { class: 'admin-error', text: error.message }));
  }
  state.body.append(container);
}

async function renderResults() {
  const res = await adminGetResults({ page: state.page, limit: 20, search: state.searchQuery });
  if (!res.ok) return showError(res.error);
  state.totalPages = res.pages;

  renderEntityTable({
    columns: [
      { key: 'user', label: 'Étudiant', render: r => create('div', {}, [
        create('strong', { text: r.userName }),
        create('small', { class: 'admin-muted', text: r.userEmail })
      ]) },
      { key: 'quizTitle', label: 'Quiz', render: r => r.quizTitle },
      { key: 'score', label: 'Score', render: r => `${r.score}/${r.maxScore}` },
      { key: 'percentage', label: '%', render: r => create('span', { class: `admin-badge admin-badge--${r.passed ? 'active' : 'inactive'}` }, `${r.percentage}%`) },
      { key: 'createdAt', label: 'Date', render: r => formatDate(r.createdAt) }
    ],
    data: res.results,
    actions: [
      { label: 'Détails', class: 'admin-btn--edit', onclick: (r) => showResultModal(r.id) }
    ],
    pagination: { page: state.page, total: state.totalPages, onChange: (p) => { state.page = p; renderTabContent(); } }
  });
}

async function showResultModal(id) {
  try {
    const res = await adminGetResult(id);
    if (!res.ok) return showToast(res.error, 'error');
    const result = res.result;
    const overlay = create('div', { class: 'admin-modal' }, [
      create('div', { class: 'admin-modal__dialog' }, [
        create('header', { class: 'admin-modal__header' }, [
          create('h2', { text: result.quizTitle || 'Résultat' }),
          create('button', { class: 'admin-modal__close', onclick: () => overlay.remove(), text: '×' })
        ]),
        create('div', { class: 'admin-modal__body' }, [
          create('p', {}, [create('strong', { text: 'Étudiant : ' }), document.createTextNode(`${result.userName} (${result.userEmail})`)]),
          create('p', { text: `Score : ${result.score}/${result.maxScore ?? result.total ?? 0} — ${result.percentage}% — ${result.passed ? 'réussi' : 'échoué'}` }),
          create('p', { text: `Temps : ${Math.floor((result.timeTaken || 0) / 60)} min ${(result.timeTaken || 0) % 60} s` }),
          create('h3', { text: 'Réponses' }),
          ...(result.answers || []).map((answer, index) => create('div', { class: `admin-answer ${answer.isCorrect ? 'is-correct' : 'is-wrong'}` }, [
            create('p', {}, [create('strong', { text: `${index + 1}. ${answer.questionText || ''}` })]),
            create('small', { text: `Réponse : ${(answer.options || [])[answer.selectedIndex] || '—'} — ${answer.isCorrect ? 'correcte' : 'incorrecte'}` }),
            answer.explanation ? create('p', { class: 'admin-muted', text: answer.explanation }) : null
          ]))
        ])
      ])
    ]);
    overlay.addEventListener('click', (event) => { if (event.target === overlay) overlay.remove(); });
    document.body.append(overlay);
  } catch (error) {
    showToast(error.message, 'error');
  }
}

async function renderRankings() {
  const res = await adminGetRankings({ page: state.page, limit: 20, search: state.searchQuery });
  if (!res.ok) return showError(res.error);
  state.totalPages = res.pages;

  renderEntityTable({
    columns: [
      { key: 'position', label: '#', render: r => `#${r.position}` },
      { key: 'name', label: 'Utilisateur', render: r => create('div', {}, [
        create('strong', { text: r.name || '—' }),
        create('small', { class: 'admin-muted', text: r.email || '' })
      ]) },
      { key: 'level', label: 'Niveau', render: r => `Niv. ${r.level || 1}` },
      { key: 'xp', label: 'XP', render: r => `${r.xp || 0}` },
      { key: 'courses', label: 'Cours', render: r => r.stats?.coursesCompleted || 0 },
      { key: 'quizzes', label: 'Quiz', render: r => r.stats?.quizzesCompleted || 0 },
      { key: 'avg', label: 'Moyenne', render: r => `${r.averageQuizPercentage || 0}%` }
    ],
    data: res.rankings,
    pagination: { page: state.page, total: state.totalPages, onChange: (p) => { state.page = p; renderTabContent(); } }
  });
}

async function renderSettings() {
  const res = await adminGetGamificationSettings();
  if (!res.ok) return showError(res.error);
  const settings = res.settings;

  const fields = [
    { key: 'courseComplete', label: 'XP — cours terminé' },
    { key: 'quizComplete', label: 'XP — quiz terminé' },
    { key: 'correctAnswer', label: 'XP — bonne réponse' },
    { key: 'perfectQuizBonus', label: 'XP — bonus quiz parfait' },
    { key: 'passingScore', label: 'Score de réussite (%)' }
  ];

  const form = create('form', { class: 'admin-form' }, [
    create('div', { class: 'admin-form__header' }, [create('h2', { text: 'Règles de gamification' })]),
    ...fields.map(field => create('div', { class: 'admin-form__field' }, [
      create('label', { class: 'admin-form__label', text: field.label }),
      create('input', { type: 'number', name: field.key, class: 'admin-form__input', min: 0, value: settings[field.key] })
    ])),
    create('div', { class: 'admin-form__actions' }, [
      create('button', { type: 'submit', class: 'button button--primary' }, 'Enregistrer')
    ])
  ]);

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = {};
    for (const field of fields) data[field.key] = Number(new FormData(form).get(field.key)) || 0;
    try {
      const updated = await adminUpdateGamificationSettings(data);
      if (updated.ok) showToast(t('admin.toast.saved'));
      else showToast(updated.error, 'error');
    } catch (error) {
      showToast(error.message, 'error');
    }
  });

  state.body.append(create('section', { class: 'admin-panel admin-panel--form' }, [form]));
}

async function renderDashboard() {
  const container = create('div', { class: 'admin-dashboard' });

  try {
    const [quizStats, userStats] = await Promise.all([
      adminGetQuizStats(),
      adminGetUserStats()
    ]);
    
    if (quizStats.ok && userStats.ok) {
      const qs = quizStats.stats;
      const us = userStats.stats;
      
      const cards = [
        { label: 'admin.stats.totalUsers', value: us.totalUsers, icon: '👥' },
        { label: 'admin.stats.activeUsers', value: us.activeUsers, icon: '🟢' },
        { label: 'admin.stats.newUsers', value: us.newUsers, icon: '✨' },
        { label: 'admin.stats.totalAttempts', value: qs.totalAttempts, icon: '📝' },
        { label: 'admin.stats.avgScore', value: `${qs.avgScore}%`, icon: '📊' },
        { label: 'admin.stats.passRate', value: `${qs.passRate}%`, icon: '✅' }
      ];
      
      container.append(create('div', { class: 'admin-stats-grid' }, cards.map(card => create('article', { class: 'admin-stat-card' }, [
        create('div', { class: 'admin-stat-card__icon', text: card.icon }),
        create('div', { class: 'admin-stat-card__value', text: card.value }),
        create('div', { class: 'admin-stat-card__label', text: t(card.label) })
      ]))));
    }
  } catch (e) {
    console.error('Dashboard stats error:', e);
  }

  container.append(create('section', { class: 'admin-quick-actions' }, [
    create('h2', { class: 'admin-section-title', text: t('admin.quickActions') }),
    create('div', { class: 'admin-action-grid' }, [
      create('button', { class: 'admin-action-btn', onclick: () => { switchTab('users'); } }, [
        create('span', { class: 'admin-action-btn__icon', text: '👥' }),
        create('span', { text: t('admin.actions.manageUsers') })
      ]),
      create('button', { class: 'admin-action-btn', onclick: () => { switchTab('quizzes'); } }, [
        create('span', { class: 'admin-action-btn__icon', text: '❓' }),
        create('span', { text: t('admin.actions.manageQuizzes') })
      ]),
      create('button', { class: 'admin-action-btn', onclick: () => { switchTab('courses'); } }, [
        create('span', { class: 'admin-action-btn__icon', text: '📚' }),
        create('span', { text: t('admin.actions.manageCourses') })
      ]),
      create('button', { class: 'admin-action-btn', onclick: () => { switchTab('resources'); } }, [
        create('span', { class: 'admin-action-btn__icon', text: '📄' }),
        create('span', { text: t('admin.actions.manageResources') })
      ])
    ])
  ]));
  
  state.body.append(container);
}

async function renderUsers() {
  const res = await adminGetUsers({ page: state.page, limit: 20, search: state.searchQuery });
  if (!res.ok) return showError(res.error);
  
  state.totalPages = res.pages;
  renderEntityTable({
    columns: [
      { key: 'name', label: t('admin.users.name'), render: u => create('div', {}, [
        create('strong', { text: u.name || '—' }),
        create('small', { text: u.email, style: { display: 'block', color: 'var(--text-muted)' } })
      ])},
      { key: 'email', label: t('admin.users.email'), render: u => u.email },
      { key: 'isAdmin', label: t('admin.users.role'), render: u => create('span', { class: `admin-badge admin-badge--${u.isAdmin ? 'admin' : 'user'}` }, u.isAdmin ? t('admin.users.admin') : t('admin.users.user')) },
      { key: 'xp', label: 'XP', render: u => `${u.xp || 0} (Niv. ${u.level || 1})` },
      { key: 'suspended', label: 'Statut', render: u => create('span', { class: `admin-badge admin-badge--${u.suspended ? 'inactive' : 'active'}` }, u.suspended ? 'Suspendu' : 'Actif') },
      { key: 'lang', label: t('admin.users.lang'), render: u => u.lang },
      { key: 'createdAt', label: t('admin.users.created'), render: u => formatDate(u.createdAt) },
      { key: 'lastActive', label: t('admin.users.lastActive'), render: u => formatDate(u.lastActive) }
    ],
    data: res.users,
    actions: [
      { label: t('admin.actions.edit'), class: 'admin-btn--edit', onclick: (u) => showEditUser(u) },
      { label: (u) => (u.suspended ? 'Réactiver' : 'Suspendre'), class: 'admin-btn--delete', onclick: async (u) => {
        try {
          const result = await adminUpdateUserStatus(u.id, !u.suspended);
          if (result.ok) { showToast('Statut mis à jour.'); await renderTabContent(); }
          else showToast(result.error, 'error');
        } catch (error) { showToast(error.message, 'error'); }
      } }
    ],
    pagination: { page: state.page, total: state.totalPages, onChange: (p) => { state.page = p; renderTabContent(); } }
  });
}

async function renderCategories() {
  const res = await adminGetCategories();
  if (!res.ok) return showError(res.error);
  
  renderEntityTable({
    columns: [
      { key: 'slug', label: t('admin.categories.slug'), render: c => create('code', { text: c.slug }) },
      { key: 'title', label: t('admin.categories.title'), render: c => c.title?.fr || c.title },
      { key: 'icon', label: t('admin.categories.icon'), render: c => create('span', { style: { fontSize: '1.5rem' } }, c.icon) },
      { key: 'order', label: t('admin.categories.order'), render: c => c.order },
      { key: 'isActive', label: t('admin.categories.active'), render: c => create('span', { class: `admin-badge admin-badge--${c.isActive ? 'active' : 'inactive'}` }, c.isActive ? t('common.yes') : t('common.no')) }
    ],
    data: res.categories,
    actions: [
      { label: t('admin.actions.edit'), class: 'admin-btn--edit', onclick: (c) => showEditCategory(c) },
      { label: t('admin.actions.delete'), class: 'admin-btn--delete', onclick: (c) => confirmDelete('categories', c.id, c.title?.fr) }
    ]
  });
}

async function renderQuizzes() {
  const res = await adminGetQuizzes({ page: state.page, limit: 20, search: state.searchQuery });
  if (!res.ok) return showError(res.error);
  
  state.totalPages = res.pages;
  renderEntityTable({
    columns: [
      { key: 'slug', label: t('admin.quizzes.slug'), render: q => create('code', { text: q.slug }) },
      { key: 'title', label: t('admin.quizzes.title'), render: q => q.title?.fr || q.title },
      { key: 'category', label: t('admin.quizzes.category'), render: q => q.category?.title?.fr || q.category?.name?.fr || '—' },
      { key: 'course', label: 'Cours', render: q => q.course?.title?.fr || '—' },
      { key: 'difficulty', label: t('admin.quizzes.difficulty'), render: q => create('span', { class: `admin-badge admin-badge--${q.difficulty}` }, q.difficulty || '—') },
      { key: 'questions', label: 'Questions', render: q => `${q.questionCount || 0} / ${q.totalPoints || 0} pts` },
      { key: 'timeLimit', label: t('admin.quizzes.timeLimit'), render: q => (q.timeLimitMinutes || q.timeLimit) ? `${q.timeLimitMinutes || q.timeLimit} min` : '—' },
      { key: 'isActive', label: t('admin.quizzes.active'), render: q => create('span', { class: `admin-badge admin-badge--${q.isActive ? 'active' : 'inactive'}` }, q.isActive ? t('common.yes') : t('common.no')) }
    ],
    data: res.quizzes,
    actions: [
      { label: t('admin.actions.edit'), class: 'admin-btn--edit', onclick: (q) => showEditQuiz(q) },
      { label: t('admin.actions.questions'), class: 'admin-btn--questions', onclick: async (q) => { await switchTab('questions'); state.currentEntity = 'questions'; state.currentEntityId = q.id; await renderTabContent(); } },
      { label: t('admin.actions.delete'), class: 'admin-btn--delete', onclick: (q) => confirmDelete('quizzes', q.id, q.title?.fr) }
    ],
    pagination: { page: state.page, total: state.totalPages, onChange: (p) => { state.page = p; renderTabContent(); } }
  });
}

async function renderContextPicker({ label, items, placeholder }) {
  const wrap = create('div', { class: 'admin-panel' }, [
    create('label', { class: 'admin-form__label', text: label }),
    create('select', {
      class: 'admin-form__input',
      onchange: (event) => {
        state.currentEntityId = event.target.value || null;
        renderTabContent();
      }
    }, [
      create('option', { value: '', text: placeholder }),
      ...items.map(item => create('option', {
        value: item.id,
        text: item.title?.fr || item.title || item.slug
      }))
    ])
  ]);
  state.body.append(wrap);
}

async function renderQuestions() {
  if (!state.currentEntityId) {
    const res = await adminGetQuizzes({ limit: 100 });
    await renderContextPicker({
      label: 'Quiz',
      placeholder: 'Sélectionnez un quiz pour afficher ses questions…',
      items: res.ok ? res.quizzes : []
    });
    return;
  }
  
  const res = await adminGetQuestions(state.currentEntityId);
  if (!res.ok) return showError(res.error);
  
  renderEntityTable({
    columns: [
      { key: 'order', label: '#', render: q => q.order },
      { key: 'text', label: t('admin.questions.text'), render: q => create('div', { style: { maxWidth: '400px' } }, q.text?.fr || q.text) },
      { key: 'type', label: t('admin.questions.type'), render: q => create('span', { class: 'admin-badge' }, t(`admin.questionType.${q.type}`) || q.type) },
      { key: 'points', label: t('admin.questions.points'), render: q => q.points },
      { key: 'hasImage', label: t('admin.questions.image'), render: q => q.imageUrl ? create('span', { class: 'admin-badge admin-badge--active' }, t('common.yes')) : create('span', { class: 'admin-badge' }, t('common.no')) }
    ],
    data: res.questions,
    actions: [
      { label: t('admin.actions.edit'), class: 'admin-btn--edit', onclick: (q) => showEditQuestion(q) },
      { label: t('admin.actions.delete'), class: 'admin-btn--delete', onclick: (q) => confirmDelete('questions', q.id, q.text?.fr?.slice(0, 50)) }
    ]
  });
}

async function renderCourses() {
  const res = await adminGetCourses();
  if (!res.ok) return showError(res.error);
  
  renderEntityTable({
    columns: [
      { key: 'slug', label: t('admin.courses.slug'), render: c => create('code', { text: c.slug }) },
      { key: 'title', label: t('admin.courses.title'), render: c => c.title?.fr || c.title },
      { key: 'order', label: t('admin.courses.order'), render: c => c.order },
      { key: 'isPublished', label: t('admin.courses.published'), render: c => create('span', { class: `admin-badge admin-badge--${c.isPublished ? 'active' : 'inactive'}` }, c.isPublished ? t('common.yes') : t('common.no')) }
    ],
    data: res.courses,
    actions: [
      { label: t('admin.actions.edit'), class: 'admin-btn--edit', onclick: (c) => showEditCourse(c) },
      { label: t('admin.actions.sections'), class: 'admin-btn--sections', onclick: async (c) => { await switchTab('sections'); state.currentEntity = 'sections'; state.currentEntityId = c.id; await renderTabContent(); } },
      { label: t('admin.actions.delete'), class: 'admin-btn--delete', onclick: (c) => confirmDelete('courses', c.id, c.title?.fr) }
    ]
  });
}

async function renderSections() {
  if (!state.currentEntityId) {
    const res = await adminGetCourses();
    await renderContextPicker({
      label: 'Cours',
      placeholder: 'Sélectionnez un cours pour afficher ses sections…',
      items: res.ok ? res.courses : []
    });
    return;
  }
  
  const res = await adminGetSections({ courseId: state.currentEntityId });
  if (!res.ok) return showError(res.error);
  
  renderEntityTable({
    columns: [
      { key: 'slug', label: t('admin.sections.slug'), render: s => create('code', { text: s.slug }) },
      { key: 'title', label: t('admin.sections.title'), render: s => s.title?.fr || s.title },
      { key: 'durationMinutes', label: t('admin.sections.duration'), render: s => `${s.durationMinutes || 0} min` },
      { key: 'order', label: t('admin.sections.order'), render: s => s.order },
      { key: 'isPublished', label: t('admin.sections.published'), render: s => create('span', { class: `admin-badge admin-badge--${s.isPublished ? 'active' : 'inactive'}` }, s.isPublished ? t('common.yes') : t('common.no')) }
    ],
    data: res.sections,
    actions: [
      { label: t('admin.actions.edit'), class: 'admin-btn--edit', onclick: (s) => showEditSection(s) },
      { label: t('admin.actions.resources'), class: 'admin-btn--resources', onclick: async (s) => { await switchTab('resources'); state.currentEntity = 'resources'; state.currentEntityId = s.id; await renderTabContent(); } },
      { label: t('admin.actions.delete'), class: 'admin-btn--delete', onclick: (s) => confirmDelete('sections', s.id, s.title?.fr) }
    ]
  });
}

async function renderResources() {
  const filter = state.currentEntityId ? { sectionId: state.currentEntityId } : { page: state.page, limit: 20, search: state.searchQuery };
  const res = await adminGetResources(filter);
  if (!res.ok) return showError(res.error);
  
  if (res.pages) state.totalPages = res.pages;
  
  renderEntityTable({
    columns: [
      { key: 'slug', label: t('admin.resources.slug'), render: r => create('code', { text: r.slug }) },
      { key: 'title', label: t('admin.resources.title'), render: r => r.title?.fr || r.title },
      { key: 'type', label: t('admin.resources.type'), render: r => create('span', { class: `admin-badge admin-badge--${r.type}` }, t(`admin.resourceType.${r.type}`) || r.type) },
      { key: 'order', label: t('admin.resources.order'), render: r => r.order },
      { key: 'isPublished', label: t('admin.resources.published'), render: r => create('span', { class: `admin-badge admin-badge--${r.isPublished ? 'active' : 'inactive'}` }, r.isPublished ? t('common.yes') : t('common.no')) }
    ],
    data: res.resources,
    actions: [
      { label: t('admin.actions.edit'), class: 'admin-btn--edit', onclick: (r) => showEditResource(r) },
      { label: t('admin.actions.references'), class: 'admin-btn--references', onclick: async (r) => { await switchTab('references'); state.currentEntity = 'references'; state.currentEntityId = r.id; await renderTabContent(); } },
      { label: t('admin.actions.delete'), class: 'admin-btn--delete', onclick: (r) => confirmDelete('resources', r.id, r.title?.fr) }
    ],
    pagination: res.pages ? { page: state.page, total: state.totalPages, onChange: (p) => { state.page = p; renderTabContent(); } } : null
  });
}

async function renderReferences() {
  if (!state.currentEntityId) {
    const res = await adminGetResources({ limit: 100 });
    await renderContextPicker({
      label: 'Ressource',
      placeholder: 'Sélectionnez une ressource pour afficher ses références…',
      items: res.ok ? res.resources : []
    });
    return;
  }
  
  const res = await adminGetReferences({ resourceId: state.currentEntityId });
  if (!res.ok) return showError(res.error);
  
  renderEntityTable({
    columns: [
      { key: 'slug', label: t('admin.references.slug'), render: r => create('code', { text: r.slug }) },
      { key: 'title', label: t('admin.references.title'), render: r => r.title?.fr || r.title },
      { key: 'type', label: t('admin.references.type'), render: r => create('span', { class: `admin-badge admin-badge--${r.type}` }, r.type) },
      { key: 'url', label: t('admin.references.url'), render: r => r.url ? create('a', { href: r.url, target: '_blank', class: 'admin-link', text: r.url.slice(0, 50) + '...' }) : '—' },
      { key: 'isActive', label: t('admin.references.active'), render: r => create('span', { class: `admin-badge admin-badge--${r.isActive ? 'active' : 'inactive'}` }, r.isActive ? t('common.yes') : t('common.no')) }
    ],
    data: res.references,
    actions: [
      { label: t('admin.actions.edit'), class: 'admin-btn--edit', onclick: (r) => showEditReference(r) },
      { label: t('admin.actions.delete'), class: 'admin-btn--delete', onclick: (r) => confirmDelete('references', r.id, r.title?.fr) }
    ]
  });
}

async function renderAiDocuments() {
  const res = await adminGetAiDocuments();
  if (!res.ok) return showError(res.error);

  const documents = res.documents || [];
  const summary = res.summary || { total: 0, indexed: 0, pending: 0, unsupported: 0 };

  const statusMeta = {
    indexed: { label: 'Indexé', badge: 'active' },
    pending: { label: 'À indexer', badge: 'inactive' },
    unsupported: { label: 'Format non pris en charge', badge: 'inactive' },
    no_file: { label: 'Aucun fichier', badge: 'inactive' }
  };

  async function runReindex(resourceId, label) {
    try {
      showToast(resourceId ? 'Indexation du document…' : 'Indexation de tous les documents…', 'info');
      const result = resourceId
        ? await adminReindexAiDocuments({ resourceId })
        : await adminReindexAiDocuments();
      if (result.failures?.length) {
        showToast(`${result.indexed || 0} document(s) indexé(s), ${result.failures.length} échec(s).`, 'error');
      } else {
        showToast(`${label} : ${result.indexed || 0} document(s) indexé(s).`);
      }
      await renderTabContent();
    } catch (error) {
      showToast(error.message || 'Indexation impossible.', 'error');
    }
  }

  state.body.append(create('section', { class: 'admin-panel admin-ai__intro' }, [
    create('h2', { class: 'admin-section-title', text: 'Documents lus par le tuteur IA' }),
    create('p', { class: 'admin-muted', text: "Le tuteur répond uniquement à partir du contenu du site et des documents indexés ci-dessous. Les fichiers PDF, TXT, MD et HTML sont lus automatiquement. Les formats Word, PowerPoint, Excel et ZIP ne sont pas lisibles : convertissez-les en PDF avant l'import." }),
    create('div', { class: 'admin-ai__actions' }, [
      create('button', {
        class: 'button button--primary',
        type: 'button',
        onclick: () => runReindex('', 'Tous les documents')
      }, [
        create('span', { text: '↻' }),
        create('span', { text: 'Tout réindexer' })
      ])
    ])
  ]));

  state.body.append(create('div', { class: 'admin-stats-grid' }, [
    { label: 'Documents', value: summary.total, icon: '📄' },
    { label: 'Indexés (lisibles par l’IA)', value: summary.indexed, icon: '✅' },
    { label: 'À indexer / sans fichier', value: summary.pending, icon: '⏳' },
    { label: 'Formats non pris en charge', value: summary.unsupported, icon: '⚠️' }
  ].map((card) => create('article', { class: 'admin-stat-card' }, [
    create('div', { class: 'admin-stat-card__icon', text: card.icon }),
    create('div', { class: 'admin-stat-card__value', text: card.value }),
    create('div', { class: 'admin-stat-card__label', text: card.label })
  ])))); 

  if (!documents.length) {
    state.body.append(create('p', {
      class: 'admin-empty',
      text: "Aucun document pour le moment. Importez un cours depuis l'onglet « Cours » : son fichier sera automatiquement lisible par le tuteur."
    }));
    return;
  }

  renderEntityTable({
    columns: [
      {
        key: 'title',
        label: 'Document',
        render: (doc) => create('div', { class: 'admin-ai__doc' }, [
          create('strong', { text: doc.title }),
          create('small', { class: 'admin-muted', text: doc.fileName || doc.slug })
        ])
      },
      { key: 'courseTitle', label: 'Cours', render: (doc) => doc.courseTitle || '—' },
      {
        key: 'status',
        label: 'État',
        render: (doc) => {
          const meta = statusMeta[doc.status] || statusMeta.pending;
          return create('span', { class: `admin-badge admin-badge--${meta.badge}` }, meta.label);
        }
      },
      {
        key: 'chars',
        label: 'Texte indexé',
        render: (doc) => create('div', {}, [
          create('span', { text: doc.chars ? `${doc.chars.toLocaleString('fr-FR')} caractères` : '—' }),
          doc.chunks ? create('small', { class: 'admin-muted', text: `${doc.chunks} extrait(s)` }) : null
        ])
      },
      { key: 'indexedAt', label: 'Indexé le', render: (doc) => doc.indexedAt ? formatDate(doc.indexedAt) : '—' }
    ],
    data: documents,
    actions: [
      {
        label: 'Réindexer',
        class: 'admin-btn--edit',
        onclick: (doc) => runReindex(doc.id, doc.title)
      }
    ]
  });
}

async function renderStats() {
  const container = create('div', { class: 'admin-stats' });
  
  try {
    const [quizStats, userStats] = await Promise.all([
      adminGetQuizStats({ days: 30 }),
      adminGetUserStats({ days: 30 })
    ]);
    
    if (quizStats.ok) {
      container.append(create('section', { class: 'admin-stats-section' }, [
        create('h2', { class: 'admin-section-title', text: t('admin.stats.quizStats') }),
        create('div', { class: 'admin-stats-grid' }, [
          createStatCard(t('admin.stats.totalAttempts'), quizStats.stats.totalAttempts, '📝'),
          createStatCard(t('admin.stats.uniqueUsers'), quizStats.stats.uniqueUsers, '👤'),
          createStatCard(t('admin.stats.avgScore'), `${quizStats.stats.avgScore}%`, '📊'),
          createStatCard(t('admin.stats.passRate'), `${quizStats.stats.passRate}%`, '✅')
        ]),
        quizStats.stats.byQuiz?.length ? create('div', { class: 'admin-stats-table' }, [
          create('h3', { text: t('admin.stats.byQuiz') }),
          create('table', { class: 'admin-table' }, [
            create('thead', {}, create('tr', {}, [
              create('th', { text: t('admin.stats.quiz') }),
              create('th', { text: t('admin.stats.attempts') }),
              create('th', { text: t('admin.stats.avgScore') }),
              create('th', { text: t('admin.stats.passRate') })
            ])),
            create('tbody', {}, quizStats.stats.byQuiz.map(q => create('tr', {}, [
              create('td', { text: q.quizTitle || q.quizSlug }),
              create('td', { text: q.count }),
              create('td', { text: `${q.avgScore}%` }),
              create('td', { text: `${q.passRate}%` })
            ])))
          ])
        ]) : null
      ]));
    }
    
    if (userStats.ok) {
      container.append(create('section', { class: 'admin-stats-section' }, [
        create('h2', { class: 'admin-section-title', text: t('admin.stats.userStats') }),
        create('div', { class: 'admin-stats-grid' }, [
          createStatCard(t('admin.stats.totalUsers'), userStats.stats.totalUsers, '👥'),
          createStatCard(t('admin.stats.activeUsers'), userStats.stats.activeUsers, '🟢'),
          createStatCard(t('admin.stats.newUsers'), userStats.stats.newUsers, '✨')
        ]),
        userStats.stats.topUsers?.length ? create('div', { class: 'admin-stats-table' }, [
          create('h3', { text: t('admin.stats.topUsers') }),
          create('table', { class: 'admin-table' }, [
            create('thead', {}, create('tr', {}, [
              create('th', { text: t('admin.users.name') }),
              create('th', { text: t('admin.stats.attempts') }),
              create('th', { text: t('admin.stats.avgScore') }),
              create('th', { text: t('admin.stats.bestScore') })
            ])),
            create('tbody', {}, userStats.stats.topUsers.map(u => create('tr', {}, [
              create('td', { text: u.name || u.email }),
              create('td', { text: u.attempts }),
              create('td', { text: `${u.avgScore}%` }),
              create('td', { text: `${u.bestScore}%` })
            ])))
          ])
        ]) : null
      ]));
    }
  } catch (e) {
    console.error('Stats error:', e);
    container.append(create('p', { class: 'admin-error', text: t('admin.stats.loadError') }));
  }
  
  state.body.append(container);
}

function createStatCard(label, value, icon) {
  return create('article', { class: 'admin-stat-card' }, [
    create('div', { class: 'admin-stat-card__icon', text: icon }),
    create('div', { class: 'admin-stat-card__value', text: value }),
    create('div', { class: 'admin-stat-card__label', text: label })
  ]);
}

function renderEntityTable({ columns, data, actions, pagination }) {
  if (!data.length) {
    state.body.append(create('p', { class: 'admin-empty', text: t('admin.empty') }));
    const paginationEl = pagination ? renderPagination(pagination) : null;
  if (paginationEl) state.body.append(paginationEl);
    return;
  }
  
  const table = create('div', { class: 'admin-table-wrap' }, [
    create('table', { class: 'admin-table' }, [
      create('thead', {}, create('tr', {}, [
        ...columns.map(col => create('th', { text: col.label })),
        actions?.length ? create('th', { text: t('admin.actions.actions') }) : null
      ])),
      create('tbody', {}, data.map(item => create('tr', {}, [
        ...columns.map(col => create('td', {}, col.render ? col.render(item) : item[col.key])),
        actions?.length ? create('td', { class: 'admin-table__actions' }, 
          actions.map(a => create('button', { 
            class: `admin-btn ${a.class}`, 
            onclick: () => a.onclick(item),
            text: typeof a.label === 'function' ? a.label(item) : a.label
          }))
        ) : null
      ])))
    ])
  ]);
  
  state.body.append(table);
  const paginationEl = pagination ? renderPagination(pagination) : null;
  if (paginationEl) state.body.append(paginationEl);
}

function renderPagination({ page, total, onChange }) {
  if (total <= 1) return null;
  return create('nav', { class: 'admin-pagination' }, [
    create('button', { class: 'admin-page-btn', disabled: page <= 1, onclick: () => onChange(page - 1), text: '←' }),
    create('span', { class: 'admin-page-info', text: `${page} / ${total}` }),
    create('button', { class: 'admin-page-btn', disabled: page >= total, onclick: () => onChange(page + 1), text: '→' })
  ]);
}

function slugify(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'cours';
}

function openCourseImport() {
  if (document.querySelector('.admin-import-modal')) return;

  let mode = 'file';

  const titleInput = create('input', {
    type: 'text', class: 'admin-form__input', name: 'title',
    placeholder: 'Ex. : Introduction aux réseaux'
  });
  const descInput = create('textarea', {
    class: 'admin-form__input', name: 'description',
    placeholder: 'Courte description du cours (optionnel)'
  });
  const fileInput = create('input', {
    type: 'file', class: 'admin-import__file', name: 'file',
    accept: '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.md,.zip,application/pdf,text/plain,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/zip'
  });
  const fileName = create('p', { class: 'admin-import__filename', text: 'Aucun fichier sélectionné (PDF, DOCX, PPTX, TXT, MD, ZIP — 25 Mo max).' });
  const urlInput = create('input', {
    type: 'url', class: 'admin-form__input', name: 'url',
    placeholder: 'https://exemple.com/cours-en-ligne'
  });
  const errorEl = create('p', { class: 'admin-import__error', role: 'alert' });
  errorEl.hidden = true;

  const setError = (message = '') => {
    errorEl.textContent = message;
    errorEl.hidden = !message;
  };

  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    if (!file) {
      fileName.textContent = 'Aucun fichier sélectionné (PDF, DOCX, PPTX, TXT, MD, ZIP — 25 Mo max).';
      return;
    }
    fileName.textContent = `${file.name} · ${(file.size / 1024 / 1024).toFixed(1)} Mo`;
    if (!titleInput.value.trim()) titleInput.value = file.name.replace(/\.[^.]+$/, '');
  });

  const filePanel = create('div', { class: 'admin-import__panel' }, [
    create('label', { class: 'admin-import__drop' }, [
      create('span', { class: 'admin-import__drop-icon', text: '⇪' }),
      create('strong', { text: 'Choisir un fichier sur cet ordinateur' }),
      create('span', { class: 'admin-import__hint', text: 'Le fichier sera stocké dans Supabase et rattaché au cours.' }),
      fileInput
    ]),
    fileName
  ]);

  const urlPanel = create('div', { class: 'admin-import__panel' }, [
    create('label', { class: 'admin-form__label', text: 'Lien du cours sur un autre site' }),
    urlInput,
    create('p', { class: 'admin-form__help', text: 'Le cours apparaîtra dans la liste avec un lien qui ouvre le site source.' })
  ]);
  urlPanel.hidden = true;

  const fileTab = create('button', { type: 'button', class: 'admin-import__tab is-active', onclick: () => setMode('file') }, [
    create('span', { text: '💻' }),
    create('span', { text: 'Depuis mon ordinateur' })
  ]);
  const urlTab = create('button', { type: 'button', class: 'admin-import__tab', onclick: () => setMode('url') }, [
    create('span', { text: '🌐' }),
    create('span', { text: 'Depuis un autre site' })
  ]);

  function setMode(next) {
    mode = next;
    const isFile = mode === 'file';
    fileTab.classList.toggle('is-active', isFile);
    urlTab.classList.toggle('is-active', !isFile);
    filePanel.hidden = !isFile;
    urlPanel.hidden = isFile;
    setError('');
  }

  const submitBtn = create('button', { type: 'submit', class: 'button button--primary' }, 'Importer le cours');
  const overlay = create('div', { class: 'admin-modal admin-import-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Importer un cours' });

  const close = () => {
    document.removeEventListener('keydown', onKey);
    overlay.remove();
  };
  const onKey = (event) => {
    if (event.key === 'Escape') close();
  };
  document.addEventListener('keydown', onKey);

  const form = create('form', {
    class: 'admin-import__form',
    onsubmit: async (event) => {
      event.preventDefault();
      setError('');

      const url = urlInput.value.trim();
      const file = fileInput.files?.[0];
      if (mode === 'file' && !file) return setError('Choisissez un fichier à importer.');
      if (mode === 'url' && !url) return setError('Indiquez le lien du cours.');

      if (mode === 'url') {
        try {
          const parsed = new URL(url);
          if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('protocol');
        } catch (_) {
          return setError('Le lien doit commencer par http:// ou https://.');
        }
      }

      if (mode === 'file' && file.size > 25 * 1024 * 1024) {
        return setError('Le fichier dépasse la limite de 25 Mo.');
      }

      const fallbackTitle = mode === 'file'
        ? file.name.replace(/\.[^.]+$/, '')
        : (() => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch (_) { return 'Cours importé'; } })();
      const title = titleInput.value.trim() || fallbackTitle;
      const description = descInput.value.trim();

      submitBtn.disabled = true;
      submitBtn.textContent = mode === 'file' ? 'Envoi du fichier…' : 'Import en cours…';

      let course = null;
      try {
        let resourceUrl = url;
        let storedName = '';

        if (mode === 'file') {
          const uploaded = await uploadFile(file, { kind: 'resource' });
          resourceUrl = uploaded?.file?.url;
          storedName = uploaded?.file?.name || file.name;
          if (!resourceUrl) throw new Error('Le fichier n’a pas pu être envoyé.');
        }

        const baseSlug = slugify(title);
        const unique = `${baseSlug}-${Date.now().toString(36).slice(-6)}`;

        const courseRes = await adminCreateCourse({
          slug: unique,
          title: { fr: title },
          description: { fr: description },
          category: 'import',
          difficulty: 'beginner',
          tags: ['import', mode === 'file' ? 'fichier' : 'site web'],
          status: 'published',
          isPublished: true
        });
        if (!courseRes?.ok || !courseRes.course?.id) {
          throw new Error(courseRes?.error || 'La création du cours a échoué.');
        }
        course = courseRes.course;

        const sectionRes = await adminCreateSection({
          courseId: course.id,
          slug: `${unique}-contenu`,
          title: { fr: 'Contenu du cours' },
          description: { fr: '' },
          order: 0,
          isPublished: true
        });
        if (!sectionRes?.ok || !sectionRes.section?.id) {
          throw new Error(sectionRes?.error || 'La création de la section a échoué.');
        }

        const resourceRes = await adminCreateResource({
          sectionId: sectionRes.section.id,
          slug: `${unique}-support`,
          title: { fr: title },
          description: { fr: description },
          type: 'lesson',
          content: {
            url: resourceUrl,
            source: mode === 'file' ? 'upload' : 'external',
            fileName: storedName,
            importedAt: new Date().toISOString()
          },
          order: 0,
          isPublished: true
        });
        if (!resourceRes?.ok) {
          throw new Error(resourceRes?.error || 'Le rattachement du contenu a échoué.');
        }

        close();
        showToast('Cours importé et publié.');
        await switchTab('courses');
        await renderTabContent();
      } catch (error) {
        if (course?.id) await adminDeleteCourse(course.id).catch(() => {});
        setError(error.message || 'Import impossible. Réessayez.');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Importer le cours';
      }
    }
  }, [
    create('div', { class: 'admin-import__tabs' }, [fileTab, urlTab]),
    create('div', { class: 'admin-form__field' }, [
      create('label', { class: 'admin-form__label', text: 'Titre du cours' }),
      titleInput
    ]),
    create('div', { class: 'admin-form__field' }, [
      create('label', { class: 'admin-form__label', text: 'Description (optionnel)' }),
      descInput
    ]),
    filePanel,
    urlPanel,
    errorEl,
    create('div', { class: 'admin-modal__actions' }, [
      create('button', { type: 'button', class: 'button button--ghost', onclick: close }, 'Annuler'),
      submitBtn
    ])
  ]);

  overlay.append(create('div', { class: 'admin-modal__dialog admin-import' }, [
    create('header', { class: 'admin-modal__header' }, [
      create('h2', { text: 'Importer un cours' }),
      create('button', { type: 'button', class: 'admin-modal__close', 'aria-label': 'Fermer', onclick: close, text: '×' })
    ]),
    create('div', { class: 'admin-modal__body' }, [form])
  ]));

  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) close();
  });

  document.body.append(overlay);
  window.setTimeout(() => titleInput.focus(), 60);
}

function showCreateForm(entityType) {
  state.currentView = 'create';
  state.currentEntity = entityType;
  if (entityType !== 'questions') state.currentEntityId = null;
  renderForm(entityType);
}

function showEditUser(user) { state.currentView = 'edit'; state.currentEntity = 'users'; state.currentEntityId = user.id; renderForm('users', user); }
function showEditCategory(cat) { state.currentView = 'edit'; state.currentEntity = 'categories'; state.currentEntityId = cat.id; renderForm('categories', cat); }
function showEditQuiz(quiz) { state.currentView = 'edit'; state.currentEntity = 'quizzes'; state.currentEntityId = quiz.id; renderForm('quizzes', quiz); }
function showEditQuestion(q) { state.currentView = 'edit'; state.currentEntity = 'questions'; state.currentEntityId = q.id; renderForm('questions', q); }
function showEditCourse(course) { state.currentView = 'edit'; state.currentEntity = 'courses'; state.currentEntityId = course.id; renderForm('courses', course); }
function showEditSection(section) { state.currentView = 'edit'; state.currentEntity = 'sections'; state.currentEntityId = section.id; renderForm('sections', section); }
function showEditResource(resource) { state.currentView = 'edit'; state.currentEntity = 'resources'; state.currentEntityId = resource.id; renderForm('resources', resource); }
function showEditReference(ref) { state.currentView = 'edit'; state.currentEntity = 'references'; state.currentEntityId = ref.id; renderForm('references', ref); }

async function renderForm(entityType, data = null) {
  const isEdit = !!data;
  const formConfig = getFormConfig(entityType, data);
  
  const form = create('form', { class: 'admin-form', onsubmit: (e) => handleFormSubmit(e, entityType, isEdit) }, [
    create('div', { class: 'admin-form__header' }, [
      create('h2', { text: isEdit ? t(`admin.forms.edit${capitalize(entityType.slice(0, -1))}`) : t(`admin.forms.create${capitalize(entityType.slice(0, -1))}`) })
    ]),
    ...formConfig.fields.map(field => renderFormField(field, data)),
    create('div', { class: 'admin-form__actions' }, [
      create('button', { type: 'button', class: 'button button--ghost', onclick: () => { state.currentView = 'list'; state.currentEntity = null; state.currentEntityId = null; renderTabContent(); } }, t('common.cancel')),
      create('button', { type: 'submit', class: 'button button--primary' }, isEdit ? t('common.save') : t('common.create'))
    ])
  ]);
  
  state.body.append(form);
  await hydrateFormSelects(entityType, form);
}

function fillSelect(form, name, options, multiple = false) {
  const select = form.querySelector(`select[name="${name}"]`);
  if (!select) return;
  const selected = new Set(multiple
    ? Array.from(select.selectedOptions || []).map(option => option.value)
    : select.value ? [select.value] : []);
  select.replaceChildren(...options.map(option => create('option', {
    value: option.value,
    selected: selected.has(String(option.value)),
    text: option.label
  })));
}

async function hydrateFormSelects(entityType, form) {
  try {
    if (entityType === 'quizzes') {
      const [categories, courses] = await Promise.all([adminGetCategories(), adminGetCourses()]);
      if (categories.ok) {
        fillSelect(form, 'categoryId', categories.categories.map(category => ({
          value: category.id,
          label: category.title?.fr || category.name?.fr || category.slug
        })));
      }
      if (courses.ok) {
        fillSelect(form, 'courseId', [{ value: '', label: '— Aucun cours —' }, ...courses.courses.map(course => ({
          value: course.id,
          label: course.title?.fr || course.slug
        }))]);
      }
    } else if (entityType === 'sections') {
      const [courses, quizzes] = await Promise.all([adminGetCourses(), adminGetQuizzes({ limit: 100 })]);
      if (courses.ok) {
        fillSelect(form, 'courseId', courses.courses.map(course => ({ value: course.id, label: course.title?.fr || course.slug })));
      }
      if (quizzes.ok) {
        fillSelect(form, 'quizIds', quizzes.quizzes.map(quiz => ({ value: quiz.id, label: quiz.title?.fr || quiz.slug })), true);
      }
    } else if (entityType === 'resources') {
      const sections = await adminGetSections({});
      if (sections.ok) {
        fillSelect(form, 'sectionId', sections.sections.map(section => ({ value: section.id, label: section.title?.fr || section.slug })));
      }
    } else if (entityType === 'references') {
      const resources = await adminGetResources({ limit: 100 });
      if (resources.ok) {
        fillSelect(form, 'resourceId', resources.resources.map(resource => ({ value: resource.id, label: resource.title?.fr || resource.slug })));
      }
    }
  } catch (error) {
    console.error('Form options error:', error);
  }
}

function getFormConfig(entityType, data) {
  const isEdit = !!data;
  const configs = {
    users: {
      fields: [
        { name: 'name', label: t('admin.users.name'), type: 'text', required: true },
        { name: 'email', label: t('admin.users.email'), type: 'email', required: true },
        { name: 'password', label: 'Mot de passe', type: 'password', required: !isEdit, help: isEdit ? 'Laisser vide pour conserver le mot de passe actuel.' : '8 caractères minimum.' },
        { name: 'isAdmin', label: t('admin.users.isAdmin'), type: 'checkbox' },
        { name: 'suspended', label: 'Compte suspendu', type: 'checkbox' },
        { name: 'lang', label: t('admin.users.lang'), type: 'select', options: [{ value: 'fr', label: 'Français' }, { value: 'ar', label: 'العربية' }] }
      ]
    },
    categories: {
      fields: [
        { name: 'slug', label: t('admin.categories.slug'), type: 'text', required: true, disabled: isEdit },
        { name: 'title.fr', label: t('admin.categories.titleFr'), type: 'text', required: true },
        { name: 'title.ar', label: t('admin.categories.titleAr'), type: 'text' },
        { name: 'description.fr', label: t('admin.categories.descFr'), type: 'textarea' },
        { name: 'description.ar', label: t('admin.categories.descAr'), type: 'textarea' },
        { name: 'icon', label: t('admin.categories.icon'), type: 'text', placeholder: '📚' },
        { name: 'order', label: t('admin.categories.order'), type: 'number', value: 0 },
        { name: 'isActive', label: t('admin.categories.isActive'), type: 'checkbox', checked: true }
      ]
    },
    quizzes: {
      fields: [
        { name: 'categoryId', label: t('admin.quizzes.category'), type: 'select', options: [] },
        { name: 'courseId', label: 'Cours associé', type: 'select', options: [] },
        { name: 'slug', label: t('admin.quizzes.slug'), type: 'text', required: true, disabled: isEdit },
        { name: 'title.fr', label: t('admin.quizzes.titleFr'), type: 'text', required: true },
        { name: 'title.ar', label: t('admin.quizzes.titleAr'), type: 'text' },
        { name: 'description.fr', label: t('admin.quizzes.descFr'), type: 'textarea' },
        { name: 'description.ar', label: t('admin.quizzes.descAr'), type: 'textarea' },
        { name: 'difficulty', label: t('admin.quizzes.difficulty'), type: 'select', required: true, options: [
          { value: 'beginner', label: 'Débutant' },
          { value: 'intermediate', label: 'Intermédiaire' },
          { value: 'advanced', label: 'Avancé' }
        ] },
        { name: 'timeLimitMinutes', label: 'Limite de temps (minutes)', type: 'number', placeholder: '0 = pas de limite' },
        { name: 'passingScore', label: t('admin.quizzes.passingScore'), type: 'number', value: 50 },
        { name: 'order', label: t('admin.quizzes.order'), type: 'number', value: 0 },
        { name: 'status', label: 'Statut', type: 'select', options: [{ value: 'published', label: 'Publié' }, { value: 'draft', label: 'Brouillon' }] }
      ]
    },
    questions: {
      fields: [
        { name: 'text.fr', label: t('admin.questions.textFr'), type: 'textarea', required: true },
        { name: 'text.ar', label: t('admin.questions.textAr'), type: 'textarea' },
        { name: 'type', label: t('admin.questions.type'), type: 'select', required: true, options: [
          { value: 'single', label: 'Choix unique' },
          { value: 'qcm', label: 'QCM' },
          { value: 'vrai_faux', label: 'Vrai / Faux' },
          { value: 'ordre', label: 'Ordre' },
          { value: 'correspondance', label: 'Correspondance' }
        ] },
        { name: 'options', label: t('admin.questions.options'), type: 'json', required: true, help: 'Tableau JSON, ex: [{"text":{"fr":"Le CPU","ar":""},"isCorrect":true}]' },
        { name: 'explanation.fr', label: t('admin.questions.explanationFr'), type: 'textarea' },
        { name: 'explanation.ar', label: t('admin.questions.explanationAr'), type: 'textarea' },
        { name: 'order', label: t('admin.questions.order'), type: 'number', value: 0 },
        { name: 'imageUrl', label: t('admin.questions.imageUrl'), type: 'text', placeholder: 'https://...' },
        { name: 'points', label: t('admin.questions.points'), type: 'number', value: 1 }
      ]
    },
    courses: {
      fields: [
        { name: 'slug', label: t('admin.courses.slug'), type: 'text', required: true, disabled: isEdit },
        { name: 'title.fr', label: t('admin.courses.titleFr'), type: 'text', required: true },
        { name: 'title.ar', label: t('admin.courses.titleAr'), type: 'text' },
        { name: 'description.fr', label: t('admin.courses.descFr'), type: 'textarea' },
        { name: 'description.ar', label: t('admin.courses.descAr'), type: 'textarea' },
        { name: 'imageUrl', label: 'Image (URL)', type: 'text', placeholder: 'https://...' },
        { name: 'category', label: 'Catégorie', type: 'text', value: 'informatique' },
        { name: 'difficulty', label: 'Niveau', type: 'select', options: [
          { value: 'beginner', label: 'Débutant' },
          { value: 'intermediate', label: 'Intermédiaire' },
          { value: 'advanced', label: 'Avancé' }
        ] },
        { name: 'estimatedHours', label: 'Durée estimée (heures)', type: 'number', value: 0 },
        { name: 'tags', label: 'Tags', type: 'text', placeholder: 'hardware, binaire, images' },
        { name: 'order', label: t('admin.courses.order'), type: 'number', value: 0 },
        { name: 'status', label: 'Statut', type: 'select', options: [{ value: 'published', label: 'Publié' }, { value: 'draft', label: 'Brouillon' }] }
      ]
    },
    sections: {
      fields: [
        { name: 'courseId', label: t('admin.sections.course'), type: 'select', required: true, options: [] },
        { name: 'slug', label: t('admin.sections.slug'), type: 'text', required: true, disabled: isEdit },
        { name: 'title.fr', label: t('admin.sections.titleFr'), type: 'text', required: true },
        { name: 'title.ar', label: t('admin.sections.titleAr'), type: 'text' },
        { name: 'description.fr', label: t('admin.sections.descFr'), type: 'textarea' },
        { name: 'description.ar', label: t('admin.sections.descAr'), type: 'textarea' },
        { name: 'durationMinutes', label: t('admin.sections.duration'), type: 'number', value: 0 },
        { name: 'order', label: t('admin.sections.order'), type: 'number', value: 0 },
        { name: 'isPublished', label: t('admin.sections.isPublished'), type: 'checkbox', checked: true },
        { name: 'quizIds', label: t('admin.sections.quizzes'), type: 'multiselect', options: [] }
      ]
    },
    resources: {
      fields: [
        { name: 'sectionId', label: t('admin.resources.section'), type: 'select', required: true, options: [] },
        { name: 'slug', label: t('admin.resources.slug'), type: 'text', required: true, disabled: isEdit },
        { name: 'title.fr', label: t('admin.resources.titleFr'), type: 'text', required: true },
        { name: 'title.ar', label: t('admin.resources.titleAr'), type: 'text' },
        { name: 'description.fr', label: t('admin.resources.descFr'), type: 'textarea' },
        { name: 'description.ar', label: t('admin.resources.descAr'), type: 'textarea' },
        { name: 'type', label: t('admin.resources.type'), type: 'select', required: true, options: ['lesson', 'diagram', 'simulation', 'tool', 'calculator', 'reference'].map(v => ({ value: v, label: t(`admin.resourceType.${v}`) || v })) },
        { name: 'content', label: t('admin.resources.content'), type: 'json', help: t('admin.resources.contentHelp') },
        { name: 'order', label: t('admin.resources.order'), type: 'number', value: 0 },
        { name: 'isPublished', label: t('admin.resources.isPublished'), type: 'checkbox', checked: true },
        { name: 'imageUrl', label: t('admin.resources.imageUrl'), type: 'text', placeholder: 'https://...' },
        { name: 'tags', label: t('admin.resources.tags'), type: 'text', placeholder: 'tag1, tag2, tag3' }
      ]
    },
    references: {
      fields: [
        { name: 'resourceId', label: t('admin.references.resource'), type: 'select', required: true, options: [] },
        { name: 'slug', label: t('admin.references.slug'), type: 'text', required: true, disabled: isEdit },
        { name: 'title.fr', label: t('admin.references.titleFr'), type: 'text', required: true },
        { name: 'title.ar', label: t('admin.references.titleAr'), type: 'text' },
        { name: 'type', label: t('admin.references.type'), type: 'select', required: true, options: [{ value: 'internal', label: t('admin.references.internal') }, { value: 'external', label: t('admin.references.external') }] },
        { name: 'url', label: t('admin.references.url'), type: 'text', placeholder: 'https://...' },
        { name: 'description.fr', label: t('admin.references.descFr'), type: 'textarea' },
        { name: 'description.ar', label: t('admin.references.descAr'), type: 'textarea' },
        { name: 'order', label: t('admin.references.order'), type: 'number', value: 0 },
        { name: 'isActive', label: t('admin.references.isActive'), type: 'checkbox', checked: true }
      ]
    }
  };
  
  return configs[entityType] || { fields: [] };
}

function renderFormField(field, data) {
  const value = data ? getNestedValue(data, field.name) : field.value;
  const isRequired = field.required;
  
  const label = create('label', { class: 'admin-form__label' }, [
    create('span', { text: field.label }),
    isRequired ? create('span', { class: 'admin-form__required', text: '*' }) : null
  ]);
  
  let input;
  switch (field.type) {
    case 'textarea':
      input = create('textarea', { class: 'admin-form__input', name: field.name, placeholder: field.placeholder, value: value || '' });
      break;
    case 'select':
      input = create('select', { class: 'admin-form__input', name: field.name }, 
        field.options?.map(opt => create('option', { value: opt.value, selected: opt.value === value }, opt.label))
      );
      break;
    case 'checkbox':
      input = create('div', { class: 'admin-form__checkbox' }, [
        create('input', { type: 'checkbox', class: 'admin-form__checkbox-input', name: field.name, checked: field.checked || value === true || value === 'true' }),
        create('span', { class: 'admin-form__checkbox-label', text: field.label })
      ]);
      return create('div', { class: 'admin-form__field' }, input);
    case 'number':
      input = create('input', { type: 'number', class: 'admin-form__input', name: field.name, placeholder: field.placeholder, value: value !== undefined ? value : '' });
      break;
    case 'json':
      input = create('textarea', { class: 'admin-form__input admin-form__input--json', name: field.name, placeholder: field.placeholder, value: value ? JSON.stringify(value, null, 2) : field.value ? JSON.stringify(field.value, null, 2) : '' });
      break
    case 'multiselect':
      input = create('select', { class: 'admin-form__input', name: field.name, multiple: true }, 
        field.options?.map(opt => create('option', { value: opt.value, selected: (value || []).includes(opt.value) }, opt.label))
      );
      break;
    default:
      input = create('input', { type: field.type || 'text', class: 'admin-form__input', name: field.name, placeholder: field.placeholder, value: value || '', disabled: field.disabled });
  }
  
  return create('div', { class: 'admin-form__field' }, [
    label,
    input,
    field.help ? create('small', { class: 'admin-form__help', text: field.help }) : null
  ]);
}

function getNestedValue(obj, path) {
  return path.split('.').reduce((o, k) => (o && o[k] !== undefined ? o[k] : undefined), obj);
}

function setNestedValue(obj, path, value) {
  const keys = path.split('.');
  const last = keys.pop();
  const target = keys.reduce((o, k) => o[k] = o[k] || {}, obj);
  target[last] = value;
}

async function handleFormSubmit(e, entityType, isEdit) {
  e.preventDefault();
  const formData = new FormData(e.target);
  const data = {};
  
  for (const [key, value] of formData.entries()) {
    if (key.endsWith('[]')) continue;
    if (key === 'quizIds') continue;
    if (key === 'options' || key === 'content' || key === 'tags') {
      try {
        data[key] = key === 'tags' ? value.split(',').map(t => t.trim()).filter(Boolean) : JSON.parse(value);
      } catch {
        data[key] = key === 'tags' ? value.split(',').map(t => t.trim()).filter(Boolean) : [];
      }
    } else if (key === 'isAdmin' || key === 'isActive' || key === 'isPublished' || key === 'suspended') {
      data[key] = formData.get(key) === 'on';
    } else if (key === 'password' && isEdit && !value) {
      
    } else {
      setNestedValue(data, key, value);
    }
  }

  if (formData.has('quizIds')) data.quizIds = formData.getAll('quizIds');

  ['isAdmin', 'isActive', 'isPublished', 'suspended'].forEach(k => {
    
    
    
    const field = e.target.querySelector(`[name="${k}"]`);
    if (!(k in data) && field && field.type === 'checkbox') data[k] = field.checked;
  });

  if (entityType === 'users' && !isEdit && !data.password) {
    showToast('Le mot de passe est requis pour créer un compte.', 'error');
    return;
  }
  
  try {
    let result;
    if (isEdit) {
      result = await callUpdateApi(entityType, state.currentEntityId, data);
    } else {
      result = await callCreateApi(entityType, data);
    }
    
    if (result.ok) {
      showToast(t('admin.toast.saved'));
      state.currentView = 'list';
      state.currentEntity = null;
      state.currentEntityId = null;
      await renderTabContent();
    } else {
      showToast(result.error, 'error');
    }
  } catch (error) {
    showToast(error.message, 'error');
  }
}

async function callCreateApi(entityType, data) {
  const api = {
    users: () => adminCreateUser(data),
    categories: () => adminCreateCategory(data),
    quizzes: () => adminCreateQuiz(data),
    questions: () => adminCreateQuestion(state.currentEntityId, data),
    courses: () => adminCreateCourse(data),
    sections: () => adminCreateSection(data),
    resources: () => adminCreateResource(data),
    references: () => adminCreateReference(data)
  };
  return api[entityType]();
}

async function callUpdateApi(entityType, id, data) {
  const api = {
    users: () => adminUpdateUser(id, data),
    categories: () => adminUpdateCategory(id, data),
    quizzes: () => adminUpdateQuiz(id, data),
    questions: () => adminUpdateQuestion(id, data),
    courses: () => adminUpdateCourse(id, data),
    sections: () => adminUpdateSection(id, data),
    resources: () => adminUpdateResource(id, data),
    references: () => adminUpdateReference(id, data)
  };
  return api[entityType]();
}

async function confirmDelete(entityType, id, name) {
  if (!confirm(`${t('admin.confirm.delete')} "${name}"?`)) return;
  
  try {
    const api = {
      users: () => adminDeleteUser(id),
      categories: () => adminDeleteCategory(id),
      quizzes: () => adminDeleteQuiz(id),
      questions: () => adminDeleteQuestion(id),
      courses: () => adminDeleteCourse(id),
      sections: () => adminDeleteSection(id),
      resources: () => adminDeleteResource(id),
      references: () => adminDeleteReference(id)
    };
    
    const result = await api[entityType]();
    if (result.ok) {
      showToast(t('admin.toast.deleted'));
      await renderTabContent();
    } else {
      showToast(result.error, 'error');
    }
  } catch (error) {
    showToast(error.message, 'error');
  }
}

function showError(message) {
  state.body.append(create('p', { class: 'admin-error', text: message }));
}

function showToast(message, type = 'success') {
  const toast = create('div', { class: `admin-toast admin-toast--${type}` }, message);
  document.body.append(toast);
  setTimeout(() => toast.remove(), 3000);
}

function formatDate(date) {
  if (!date) return '—';
  return new Date(date).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function capitalize(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export async function initAdminDashboard(root) {
  if (!(root instanceof HTMLElement)) return null;
  if (state.root === root) return { root, destroy: destroyAdminDashboard };

  destroyAdminDashboard();
  
  state.root = root;
  state.body = root.querySelector('.lab-frame__body');
  if (!state.body) return null;

  root.classList.add('lab-frame--mounted', 'lab-frame--admin');
  root.dataset.moduleState = 'mounted';

  const auth = await authMe().catch(() => null);
  if (!auth?.ok || !auth.user?.isAdmin) {
    state.body.innerHTML = `<p class="admin-error">${t('admin.accessDenied')}</p>`;
    return { root, destroy: destroyAdminDashboard };
  }

  const tabContainer = create('div', { class: 'admin-tabs-container' }, renderTabs());
  state.body.parentElement.insertBefore(tabContainer, state.body);
  
  await renderTabContent();

  state.unsub = onLanguageChange(() => {
    if (state.root) renderTabContent();
  });

  return { root, destroy: destroyAdminDashboard };
}

function destroyAdminDashboard() {
  if (state.unsub) try { state.unsub(); } catch (_) {}
  if (state.root) {
    const tabContainer = state.root.querySelector('.admin-tabs-container');
    tabContainer?.remove();
    state.root.classList.remove('lab-frame--mounted', 'lab-frame--admin');
    state.root.dataset.moduleState = 'pending';
    state.body?.replaceChildren();
  }
  state = {
    root: null,
    body: null,
    currentTab: 'overview',
    currentView: 'list',
    currentEntity: null,
    currentEntityId: null,
    searchQuery: '',
    page: 1,
    totalPages: 1,
    unsub: null,
    tabs: state.tabs
  };
}

