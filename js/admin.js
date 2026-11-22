import { t, onLanguageChange, applyTranslations } from './translations.js';
import { 
  adminGetUsers, adminGetUser, adminUpdateUser, adminDeleteUser,
  adminGetCategories, adminCreateCategory, adminUpdateCategory, adminDeleteCategory,
  adminGetQuizzes, adminCreateQuiz, adminUpdateQuiz, adminDeleteQuiz,
  adminGetQuestions, adminCreateQuestion, adminUpdateQuestion, adminDeleteQuestion,
  adminGetCourses, adminCreateCourse, adminUpdateCourse, adminDeleteCourse,
  adminGetSections, adminCreateSection, adminUpdateSection, adminDeleteSection,
  adminGetResources, adminCreateResource, adminUpdateResource, adminDeleteResource,
  adminGetReferences, adminCreateReference, adminUpdateReference, adminDeleteReference,
  adminGetQuizStats, adminGetUserStats
} from './backend-api.js';

let state = {
  root: null,
  body: null,
  currentTab: 'dashboard',
  currentView: 'list',
  currentEntity: null,
  currentEntityId: null,
  searchQuery: '',
  page: 1,
  totalPages: 1,
  unsub: null,
  tabs: [
    { id: 'dashboard', label: 'admin.tabs.dashboard', icon: '📊' },
    { id: 'users', label: 'admin.tabs.users', icon: '👥' },
    { id: 'categories', label: 'admin.tabs.categories', icon: '📁' },
    { id: 'quizzes', label: 'admin.tabs.quizzes', icon: '❓' },
    { id: 'questions', label: 'admin.tabs.questions', icon: '📝' },
    { id: 'courses', label: 'admin.tabs.courses', icon: '📚' },
    { id: 'sections', label: 'admin.tabs.sections', icon: '📖' },
    { id: 'resources', label: 'admin.tabs.resources', icon: '📄' },
    { id: 'references', label: 'admin.tabs.references', icon: '🔗' },
    { id: 'stats', label: 'admin.tabs.stats', icon: '📈' }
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
  return create('nav', { class: 'admin-tabs', role: 'tablist', 'aria-label': 'Admin sections' }, 
    state.tabs.map(tab => create('button', {
      class: `admin-tab ${state.currentTab === tab.id ? 'is-active' : ''}`,
      role: 'tab',
      'aria-selected': state.currentTab === tab.id,
      'data-tab': tab.id,
      onclick: () => switchTab(tab.id)
    }, [
      create('span', { class: 'admin-tab__icon', text: tab.icon }),
      create('span', { class: 'admin-tab__label', text: t(tab.label) })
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
  await renderTabContent();
}

async function renderTabContent() {
  const tab = state.tabs.find(t => t.id === state.currentTab);
  if (!tab) return;

  state.body.innerHTML = '';
  state.body.className = 'admin-body';

  const header = create('header', { class: 'admin-header' }, [
    create('h1', { class: 'admin-header__title', text: t(tab.label) }),
    state.currentView === 'list' && tab.id !== 'dashboard' && tab.id !== 'stats' 
      ? create('button', { class: 'button button--primary admin-header__add', onclick: () => showCreateForm(tab.id) }, [
          create('span', { text: '+' }),
          create('span', { text: t('admin.addNew') })
        ])
      : null,
    state.currentView !== 'list' 
      ? create('button', { class: 'button button--ghost admin-header__back', onclick: () => { state.currentView = 'list'; state.currentEntity = null; state.currentEntityId = null; renderTabContent(); } }, [
          create('span', { text: '←' }),
          create('span', { text: t('admin.backToList') })
        ])
      : null
  ]);
  state.body.append(header);

  if (state.currentView === 'list' && ['users', 'categories', 'quizzes', 'questions', 'courses', 'sections', 'resources', 'references'].includes(tab.id)) {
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

  switch (tab.id) {
    case 'dashboard': await renderDashboard(); break;
    case 'users': await renderUsers(); break;
    case 'categories': await renderCategories(); break;
    case 'quizzes': await renderQuizzes(); break;
    case 'questions': await renderQuestions(); break;
    case 'courses': await renderCourses(); break;
    case 'sections': await renderSections(); break;
    case 'resources': await renderResources(); break;
    case 'references': await renderReferences(); break;
    case 'stats': await renderStats(); break;
  }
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
      { key: 'lang', label: t('admin.users.lang'), render: u => u.lang },
      { key: 'createdAt', label: t('admin.users.created'), render: u => formatDate(u.createdAt) },
      { key: 'lastActive', label: t('admin.users.lastActive'), render: u => formatDate(u.lastActive) }
    ],
    data: res.users,
    actions: [
      { label: t('admin.actions.edit'), class: 'admin-btn--edit', onclick: (u) => showEditUser(u) },
      { label: t('admin.actions.delete'), class: 'admin-btn--delete', onclick: (u) => confirmDelete('users', u.id, u.name) }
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
      { key: 'category', label: t('admin.quizzes.category'), render: q => q.category?.title?.fr || '—' },
      { key: 'difficulty', label: t('admin.quizzes.difficulty'), render: q => create('span', { class: `admin-badge admin-badge--${q.difficulty}` }, t(`admin.difficulty.${q.difficulty}`) || q.difficulty) },
      { key: 'timeLimit', label: t('admin.quizzes.timeLimit'), render: q => q.timeLimit ? `${q.timeLimit} min` : '—' },
      { key: 'isActive', label: t('admin.quizzes.active'), render: q => create('span', { class: `admin-badge admin-badge--${q.isActive ? 'active' : 'inactive'}` }, q.isActive ? t('common.yes') : t('common.no')) }
    ],
    data: res.quizzes,
    actions: [
      { label: t('admin.actions.edit'), class: 'admin-btn--edit', onclick: (q) => showEditQuiz(q) },
      { label: t('admin.actions.questions'), class: 'admin-btn--questions', onclick: (q) => { state.currentEntity = 'questions'; state.currentEntityId = q.id; switchTab('questions'); } },
      { label: t('admin.actions.delete'), class: 'admin-btn--delete', onclick: (q) => confirmDelete('quizzes', q.id, q.title?.fr) }
    ],
    pagination: { page: state.page, total: state.totalPages, onChange: (p) => { state.page = p; renderTabContent(); } }
  });
}

async function renderQuestions() {
  if (!state.currentEntityId) {
    state.body.append(create('p', { class: 'admin-empty', text: t('admin.questions.selectQuiz') }));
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
      { label: t('admin.actions.sections'), class: 'admin-btn--sections', onclick: (c) => { state.currentEntity = 'sections'; state.currentEntityId = c.id; switchTab('sections'); } },
      { label: t('admin.actions.delete'), class: 'admin-btn--delete', onclick: (c) => confirmDelete('courses', c.id, c.title?.fr) }
    ]
  });
}

async function renderSections() {
  if (!state.currentEntityId) {
    state.body.append(create('p', { class: 'admin-empty', text: t('admin.sections.selectCourse') }));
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
      { label: t('admin.actions.resources'), class: 'admin-btn--resources', onclick: (s) => { state.currentEntity = 'resources'; state.currentEntityId = s.id; switchTab('resources'); } },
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
      { label: t('admin.actions.references'), class: 'admin-btn--references', onclick: (r) => { state.currentEntity = 'references'; state.currentEntityId = r.id; switchTab('references'); } },
      { label: t('admin.actions.delete'), class: 'admin-btn--delete', onclick: (r) => confirmDelete('resources', r.id, r.title?.fr) }
    ],
    pagination: res.pages ? { page: state.page, total: state.totalPages, onChange: (p) => { state.page = p; renderTabContent(); } } : null
  });
}

async function renderReferences() {
  if (!state.currentEntityId) {
    state.body.append(create('p', { class: 'admin-empty', text: t('admin.references.selectResource') }));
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
    if (pagination) state.body.append(renderPagination(pagination));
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
            text: a.label 
          }))
        ) : null
      ])))
    ])
  ]);
  
  state.body.append(table);
  if (pagination) state.body.append(renderPagination(pagination));
}

function renderPagination({ page, total, onChange }) {
  if (total <= 1) return null;
  return create('nav', { class: 'admin-pagination' }, [
    create('button', { class: 'admin-page-btn', disabled: page <= 1, onclick: () => onChange(page - 1), text: '←' }),
    create('span', { class: 'admin-page-info', text: `${page} / ${total}` }),
    create('button', { class: 'admin-page-btn', disabled: page >= total, onclick: () => onChange(page + 1), text: '→' })
  ]);
}

function showCreateForm(entityType) {
  state.currentView = 'create';
  state.currentEntity = entityType;
  state.currentEntityId = null;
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

function renderForm(entityType, data = null) {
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
}

function getFormConfig(entityType, data) {
  const isEdit = !!data;
  const configs = {
    users: {
      fields: [
        { name: 'name', label: t('admin.users.name'), type: 'text', required: true },
        { name: 'email', label: t('admin.users.email'), type: 'email', required: true },
        { name: 'isAdmin', label: t('admin.users.isAdmin'), type: 'checkbox' },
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
        { name: 'categoryId', label: t('admin.quizzes.category'), type: 'select', required: true, options: [] },
        { name: 'slug', label: t('admin.quizzes.slug'), type: 'text', required: true, disabled: isEdit },
        { name: 'title.fr', label: t('admin.quizzes.titleFr'), type: 'text', required: true },
        { name: 'title.ar', label: t('admin.quizzes.titleAr'), type: 'text' },
        { name: 'description.fr', label: t('admin.quizzes.descFr'), type: 'textarea' },
        { name: 'description.ar', label: t('admin.quizzes.descAr'), type: 'textarea' },
        { name: 'difficulty', label: t('admin.quizzes.difficulty'), type: 'select', required: true, options: ['facile', 'moyen', 'difficile'].map(v => ({ value: v, label: t(`admin.difficulty.${v}`) || v })) },
        { name: 'timeLimit', label: t('admin.quizzes.timeLimit'), type: 'number', placeholder: '0 = pas de limite' },
        { name: 'passingScore', label: t('admin.quizzes.passingScore'), type: 'number', value: 50 },
        { name: 'order', label: t('admin.quizzes.order'), type: 'number', value: 0 },
        { name: 'isActive', label: t('admin.quizzes.isActive'), type: 'checkbox', checked: true }
      ]
    },
    questions: {
      fields: [
        { name: 'text.fr', label: t('admin.questions.textFr'), type: 'textarea', required: true },
        { name: 'text.ar', label: t('admin.questions.textAr'), type: 'textarea' },
        { name: 'type', label: t('admin.questions.type'), type: 'select', required: true, options: ['qcm', 'vrai_faux', 'ordre', 'correspondance'].map(v => ({ value: v, label: t(`admin.questionType.${v}`) || v })) },
        { name: 'options', label: t('admin.questions.options'), type: 'json', required: true, help: t('admin.questions.optionsHelp') },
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
        { name: 'thumbnail', label: t('admin.courses.thumbnail'), type: 'text', placeholder: 'https://...' },
        { name: 'order', label: t('admin.courses.order'), type: 'number', value: 0 },
        { name: 'isPublished', label: t('admin.courses.isPublished'), type: 'checkbox', checked: true }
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
    if (key === 'options' || key === 'content' || key === 'quizIds' || key === 'tags') {
      try {
        data[key] = key === 'tags' ? value.split(',').map(t => t.trim()).filter(Boolean) : JSON.parse(value);
      } catch {
        data[key] = key === 'tags' ? value.split(',').map(t => t.trim()).filter(Boolean) : [];
      }
    } else if (key === 'isAdmin' || key === 'isActive' || key === 'isPublished') {
      data[key] = formData.get(key) === 'on';
    } else {
      setNestedValue(data, key, value);
    }
  }

  ['isAdmin', 'isActive', 'isPublished'].forEach(k => {
    if (!(k in data) && !formData.has(k)) data[k] = false;
  });
  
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

  const { isAuthenticated, getStoredAuth } = await import('./auth.js');
  const { user } = getStoredAuth();
  
  if (!isAuthenticated() || !user?.isAdmin) {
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
    currentTab: 'dashboard',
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
