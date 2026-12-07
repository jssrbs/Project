import { t, onLanguageChange, applyTranslations } from './translations.js';
import { getSection, getResource, getReferences } from './backend-api.js?v=4';

let state = {
  root: null,
  body: null,
  currentSection: null,
  currentResource: null,
  sectionData: null,
  sections: [],
  resourceData: null,
  referencesData: null,
  unsub: null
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

function renderBreadcrumb() {
  const parts = [];
  if (state.currentSection) {
    parts.push(create('span', { class: 'breadcrumb__item' }, [
      create('a', { href: '#', class: 'breadcrumb__link', onclick: (e) => { e.preventDefault(); showSectionList(); } }, [
        create('span', { text: t('learning.sections') || 'Sections' })
      ])
    ]));
    parts.push(create('span', { class: 'breadcrumb__sep', 'aria-hidden': 'true', text: '›' }));
    parts.push(create('span', { class: 'breadcrumb__item breadcrumb__item--current', text: state.sectionData?.title?.fr || state.sectionData?.title || state.currentSection }));
  }
  if (state.currentResource) {
    parts.push(create('span', { class: 'breadcrumb__sep', 'aria-hidden': 'true', text: '›' }));
    parts.push(create('span', { class: 'breadcrumb__item breadcrumb__item--current', text: state.resourceData?.title?.fr || state.resourceData?.title || state.currentResource }));
  }
  return create('nav', { class: 'breadcrumb', 'aria-label': 'Fil d\'Ariane' }, parts);
}

function renderSectionList() {
  state.currentSection = null;
  state.currentResource = null;
  state.sectionData = null;
  state.resourceData = null;
  state.referencesData = null;

  const body = state.body;
  body.replaceChildren();
  body.className = 'learning-ui';

  body.append(renderBreadcrumb());

  const sections = state.sections || [];
  if (!sections.length) {
    body.append(create('p', { class: 'learning-empty', text: 'Aucune section disponible.' }));
    return;
  }

  const grid = create('div', { class: 'learning-section-grid' }, sections.map(section => create('article', {
    class: 'learning-section-card',
    onclick: () => loadSection(section.slug)
  }, [
    create('div', { class: 'learning-section-card__icon' }, [
      create('span', { text: getSectionIcon(section.slug) })
    ]),
    create('h3', { class: 'learning-section-card__title', text: section.title?.fr || section.title || section.slug }),
    create('p', { class: 'learning-section-card__desc', text: section.description?.fr || section.description || '' }),
    create('div', { class: 'learning-section-card__meta' }, [
      create('span', { class: 'learning-section-card__duration', text: `${section.durationMinutes || 0} min` }),
      create('span', { class: 'learning-section-card__resources', text: `${section.quizIds?.length || 0} quiz, ${section.resourceCount || 0} ressources` })
    ])
  ])));
  body.append(grid);
}

function getSectionIcon(slug) {
  const icons = {
    decouvrir: '🖥️',
    circulation: '🔄',
    binaire: '💾',
    images: '🖼️',
    video: '🎬',
    synthese: '📋'
  };
  return icons[slug] || '📚';
}

async function loadSection(slug) {
  state.body.innerHTML = '<p class="learning-loading">Chargement de la section...</p>';
  try {
    const res = await getSection(slug);
    if (!res.ok || !res.section) throw new Error(res.error || 'Section non trouvée');
    
    state.currentSection = slug;
    state.sectionData = { ...res.section, resources: res.resources || [] };
    state.currentResource = null;
    state.resourceData = null;
    state.referencesData = null;
    renderSectionView();
  } catch (error) {
    console.error('Load section error:', error);
    state.body.innerHTML = `<p class="learning-error">Erreur: ${error.message}</p>`;
  }
}

function renderSectionView() {
  const section = state.sectionData;
  const resources = section?.resources || [];
  const body = state.body;
  body.replaceChildren();
  body.className = 'learning-ui';

  body.append(renderBreadcrumb());

  const header = create('header', { class: 'learning-section-header' }, [
    create('h2', { class: 'learning-section-header__title', text: section.title?.fr || section.title || 'Section' }),
    create('p', { class: 'learning-section-header__desc', text: section.description?.fr || section.description || '' }),
    create('div', { class: 'learning-section-header__meta' }, [
      create('span', { class: 'learning-meta', text: `⏱ ${section.durationMinutes || 0} min` }),
      create('span', { class: 'learning-meta', text: `📚 ${resources.length} ressources` })
    ])
  ]);
  body.append(header);

  if (!resources.length) {
    body.append(create('p', { class: 'learning-empty', text: 'Aucune ressource dans cette section.' }));
    return;
  }

  const grid = create('div', { class: 'learning-resource-grid' }, resources.map(resource => create('article', {
    class: 'learning-resource-card',
    'data-type': resource.type,
    onclick: () => loadResource(resource.slug)
  }, [
    create('div', { class: 'learning-resource-card__type' }, [
      create('span', { class: `learning-type-badge learning-type-badge--${resource.type}`, text: getTypeLabel(resource.type) })
    ]),
    create('h3', { class: 'learning-resource-card__title', text: resource.title?.fr || resource.title || resource.slug }),
    create('p', { class: 'learning-resource-card__desc', text: resource.description?.fr || resource.description || '' }),
    create('div', { class: 'learning-resource-card__footer' }, [
      create('span', { class: 'learning-resource-card__order', text: `#${resource.order || 0}` })
    ])
  ])));
  body.append(grid);
}

function getTypeLabel(type) {
  const labels = {
    lesson: '📖 Leçon',
    diagram: '📊 Diagramme',
    simulation: '🎮 Simulation',
    tool: '🔧 Outil',
    calculator: '🧮 Calculateur',
    reference: '📚 Référence'
  };
  return labels[type] || type;
}

async function loadResource(slug) {
  state.body.innerHTML = '<p class="learning-loading">Chargement de la ressource...</p>';
  try {
    const res = await getResource(slug);
    if (!res.ok || !res.resource) throw new Error(res.error || 'Ressource non trouvée');
    
    state.currentResource = slug;
    state.resourceData = res.resource;
    state.referencesData = null;
    renderResourceView();

    loadReferences(res.resource.id);
  } catch (error) {
    console.error('Load resource error:', error);
    state.body.innerHTML = `<p class="learning-error">Erreur: ${error.message}</p>`;
  }
}

async function loadReferences(resourceId) {
  try {
    const res = await getReferences(resourceId);
    if (res.ok && res.references) {
      state.referencesData = res.references;
      renderReferences();
    }
  } catch (error) {
    console.error('Load references error:', error);
  }
}

function renderResourceView() {
  const resource = state.resourceData;
  const body = state.body;
  body.replaceChildren();
  body.className = 'learning-ui';

  body.append(renderBreadcrumb());

  const header = create('header', { class: 'learning-resource-header' }, [
    create('span', { class: `learning-type-badge learning-type-badge--${resource.type}`, text: getTypeLabel(resource.type) }),
    create('h2', { class: 'learning-resource-header__title', text: resource.title?.fr || resource.title || 'Ressource' }),
    create('p', { class: 'learning-resource-header__desc', text: resource.description?.fr || resource.description || '' })
  ]);
  body.append(header);

  const content = create('div', { class: 'learning-resource-content' });
  
  switch (resource.type) {
    case 'lesson':
      renderLessonContent(content, resource);
      break;
    case 'diagram':
      renderDiagramContent(content, resource);
      break;
    case 'simulation':
      renderSimulationContent(content, resource);
      break;
    case 'tool':
      renderToolContent(content, resource);
      break;
    case 'calculator':
      renderCalculatorContent(content, resource);
      break;
    case 'reference':
      renderReferenceContent(content, resource);
      break;
    default:
      content.append(create('p', { text: `Type de ressource "${resource.type}" non supporté.` }));
  }
  
  body.append(content);

  body.append(create('section', { class: 'learning-references', id: 'learning-references' }));
  if (state.referencesData) renderReferences();
}

function renderLessonContent(container, resource) {
  const sections = resource.content?.sections || [];
  if (!sections.length) {
    container.append(create('p', { class: 'learning-empty', text: 'Contenu non disponible.' }));
    return;
  }

  sections.forEach(section => {
    const sectionEl = create('section', { class: 'learning-lesson-section', id: section.id }, [
      create('h3', { class: 'learning-lesson-section__title', text: section.title?.fr || section.title || '' }),
      create('div', { class: 'learning-lesson-section__body' }, [
        create('p', { text: section.body?.fr || section.body || '' })
      ])
    ]);
    container.append(sectionEl);
  });
}

function renderDiagramContent(container, resource) {
  const diagramType = resource.content?.diagramType;
  const parts = resource.content?.parts || [];
  
  container.append(create('div', { class: 'learning-diagram' }, [
    create('p', { class: 'learning-diagram__desc', text: resource.description?.fr || '' }),
    create('div', { class: 'learning-diagram__placeholder', 'data-diagram': diagramType }, [
      create('span', { class: 'learning-diagram__icon', text: '📊' }),
      create('p', { text: `Diagramme interactif: ${diagramType}` }),
      parts.length ? create('ul', { class: 'learning-diagram__parts' }, parts.map(p => create('li', { text: p }))) : null
    ])
  ]));
}

function renderSimulationContent(container, resource) {
  container.append(create('div', { class: 'learning-simulation' }, [
    create('p', { class: 'learning-simulation__desc', text: resource.description?.fr || '' }),
    create('div', { class: 'learning-simulation__placeholder', 'data-simulation': resource.slug }, [
      create('span', { class: 'learning-simulation__icon', text: '🎮' }),
      create('p', { text: `Simulation: ${resource.title?.fr || resource.slug}` }),
      create('p', { class: 'learning-simulation__note', text: 'Cette simulation serait intégrée ici.' })
    ])
  ]));
}

function renderToolContent(container, resource) {
  container.append(create('div', { class: 'learning-tool' }, [
    create('p', { class: 'learning-tool__desc', text: resource.description?.fr || '' }),
    create('div', { class: 'learning-tool__placeholder', 'data-tool': resource.slug }, [
      create('span', { class: 'learning-tool__icon', text: '🔧' }),
      create('p', { text: `Outil interactif: ${resource.title?.fr || resource.slug}` }),
      create('pre', { class: 'learning-tool__config' }, JSON.stringify(resource.content, null, 2))
    ])
  ]));
}

function renderCalculatorContent(container, resource) {
  container.append(create('div', { class: 'learning-calculator' }, [
    create('p', { class: 'learning-calculator__desc', text: resource.description?.fr || '' }),
    create('div', { class: 'learning-calculator__placeholder', 'data-calculator': resource.slug }, [
      create('span', { class: 'learning-calculator__icon', text: '🧮' }),
      create('p', { text: `Calculateur: ${resource.title?.fr || resource.slug}` }),
      create('p', { text: `Formule: ${resource.content?.formula || 'N/A'}` }),
      create('p', { text: `Unités: ${resource.content?.units?.join(', ') || 'N/A'}` })
    ])
  ]));
}

function renderReferenceContent(container, resource) {
  const format = resource.content?.format;
  const items = resource.content?.items || [];
  const formats = resource.content?.formats || [];
  
  container.append(create('div', { class: 'learning-reference' }, [
    create('p', { class: 'learning-reference__desc', text: resource.description?.fr || '' }),
    format === 'numbered-list' && items.length ? create('ol', { class: 'learning-reference__list' }, items.map(item => create('li', { text: item }))) : null,
    formats.length ? create('ul', { class: 'learning-reference__formats' }, formats.map(f => create('li', { text: f }))) : null
  ]));
}

function renderReferences() {
  const host = state.body.querySelector('#learning-references');
  if (!host) return;

  const refs = state.referencesData || [];
  host.replaceChildren();
  host.append(create('h3', { class: 'learning-references__title', text: t('learning.references') || 'Références et sources' }));

  if (!refs.length) {
    host.append(create('p', { class: 'learning-empty', text: 'Aucune référence disponible.' }));
    return;
  }

  host.append(create('ul', { class: 'learning-references__list' }, refs.map(ref => create('li', { class: 'learning-references__item' }, [
    create('a', {
      href: ref.url || '#',
      class: 'learning-references__link',
      target: ref.url ? '_blank' : '',
      rel: ref.url ? 'noopener' : '',
      text: ref.title?.fr || ref.title || ref.slug
    }),
    ref.description?.fr ? create('p', { class: 'learning-references__desc', text: ref.description.fr }) : null,
    ref.url ? create('span', { class: 'learning-references__url', text: ref.url }) : create('span', { class: 'learning-references__internal', text: 'Ressource interne' })
  ]))));
}

export async function initLearningLab(root) {
  if (!(root instanceof HTMLElement)) return null;
  if (state.root === root) return { root, destroy: destroyLearningLab };

  destroyLearningLab();

  state.root = root;
  state.body = root.querySelector('.lab-frame__body');
  if (!state.body) return null;
  state.sections = [];
  state.currentSection = null;
  state.currentResource = null;
  state.sectionData = null;
  state.resourceData = null;
  state.referencesData = null;

  root.classList.add('lab-frame--mounted', 'lab-frame--learning');
  root.dataset.moduleState = 'mounted';

  state.body.innerHTML = '<p class="learning-loading">Chargement des sections...</p>';
  
  try {
    const { getCourse } = await import('./backend-api.js');
    const res = await getCourse('inside-the-computer');
    if (res.ok && res.course) {
      state.sections = res.sections || [];
      renderSectionList();
    } else {
      throw new Error(res.error || 'Impossible de charger le cours');
    }
  } catch (error) {
    console.error('Learning lab init error:', error);
    state.body.innerHTML = `<p class="learning-error">${t('learning.loadError') || 'Erreur de chargement. Vérifiez votre connexion.'}</p>`;
  }

  state.unsub = onLanguageChange(() => { 
    if (state.root) {
      if (state.currentResource) renderResourceView();
      else if (state.currentSection) renderSectionView();
      else renderSectionList();
    }
  });

  return { root, destroy: destroyLearningLab };
}

export function destroyLearningLab() {
  if (state.unsub) try { state.unsub(); } catch (_) {}
  if (state.root) {
    state.root.classList.remove('lab-frame--mounted', 'lab-frame--learning');
    state.root.dataset.moduleState = 'pending';
    state.body?.replaceChildren();
  }
  state = {
    root: null,
    body: null,
    currentSection: null,
    currentResource: null,
    sectionData: null,
    sections: [],
    resourceData: null,
    referencesData: null,
    unsub: null
  };
}
