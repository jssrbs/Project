// Local, dependency-free French tutor.
//
// The site must never break because a third-party API key was rotated,
// revoked or rate-limited. When the live AI provider is unavailable we answer
// from this curated knowledge base instead. It covers the same six sections as
// the course, in French, with no network access required.

function normalize(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

const TOPICS = [
  {
    id: 'cpu',
    patterns: [/\bcpu\b/, /processeur/, /centre de calcul/, /unite de controle/, /\bual\b/, /\balu\b/, /registre/],
    answer: () => [
      'Le **processeur (CPU)** est le centre de calcul de l\'ordinateur : il lit, décode et exécute les instructions des programmes. C\'est lui qui effectue les calculs et prend les décisions logiques.',
      '',
      'À l\'intérieur, on distingue trois parties :',
      '- l\'**unité de contrôle** dirige le déroulement des instructions ;',
      '- l\'**UAL (ALU)** réalise les calculs et les comparaisons logiques ;',
      '- les **registres** sont de très petites mémoires ultra-rapides qui contiennent les données en cours de traitement.',
      '',
      'Le cycle d\'instruction se résume en trois temps : **lecture** de l\'instruction en mémoire, **décodage** de son sens, puis **exécution** de l\'opération. Le CPU échange ensuite ses résultats avec la RAM et coordonne les autres composants via la carte mère.',
      '',
      'Exemple concret : quand vous ouvrez un document, le CPU exécute les instructions du logiciel pour afficher le contenu et réagir à vos actions.',
      '',
      'Petite vérification : sauriez-vous dire quelle partie du CPU effectue réellement les calculs ?'
    ].join('\n')
  },
  {
    id: 'ram',
    patterns: [/\bram\b/, /memoire vive/, /memoire de travail/, /memoire temporaire/],
    answer: () => [
      'La **mémoire vive (RAM)** est la mémoire de travail rapide de l\'ordinateur. Elle conserve temporairement les données et les instructions utilisées *au moment présent*.',
      '',
      '- Elle sert de zone d\'échange très rapide entre le CPU, les programmes et les fichiers chargés.',
      '- Une page web ouverte ou une vidéo en cours de lecture occupent de la RAM.',
      '- Elle est **volatile** : son contenu disparaît en général quand l\'ordinateur s\'éteint.',
      '',
      'À ne pas confondre avec le **stockage** (SSD ou disque dur), qui garde les données dans le temps, même machine éteinte. Le stockage est plus lent : les données y sont d\'abord lues, puis chargées en RAM avant d\'être traitées par le CPU.',
      '',
      'Exemple : ouvrir une photo l\'enregistre d\'abord sur le SSD, puis la copie en RAM pour que le CPU puisse la traiter rapidement.',
      '',
      'Question pour vous : que devient le contenu de la RAM quand on éteint l\'ordinateur ?'
    ].join('\n')
  },
  {
    id: 'gpu',
    patterns: [/\bgpu\b/, /carte graphique/, /calcul visuel/, /processeur graphique/],
    answer: () => [
      'La **carte graphique (GPU)** est le composant spécialisé dans le calcul visuel. Son point fort est le **parallélisme** : elle traite en même temps de nombreuses opérations liées aux images, à la vidéo et à l\'affichage.',
      '',
      'Son fonctionnement simplifié :',
      '1. elle reçoit des données préparées par le CPU et la RAM ;',
      '2. elle produit les images ;',
      '3. elle les envoie vers l\'écran.',
      '',
      'Le CPU reste le chef d\'orchestre : il délègue au GPU les tâches graphiques répétitives, pendant qu\'il s\'occupe de la logique du programme.',
      '',
      'Exemple : pendant la lecture d\'une vidéo, le GPU aide à préparer et à afficher les images une par une, très rapidement.',
      '',
      'À retenir : le CPU est polyvalent et exécute des instructions variées ; le GPU est spécialisé et excelle dans le calcul massivement parallèle.'
    ].join('\n')
  },
  {
    id: 'stockage',
    patterns: [/stockage/, /\bssd\b/, /\bhdd\b/, /disque dur/, /disque ssd/],
    answer: () => [
      'Le **stockage** (SSD ou disque dur) est la mémoire qui conserve les données dans le temps : le système, les applications et vos fichiers restent enregistrés même quand l\'ordinateur est éteint.',
      '',
      'Le trajet d\'une donnée est le suivant : elle est **lue depuis le stockage**, puis **chargée en RAM**, avant d\'être traitée par le CPU.',
      '',
      '- Un **SSD** n\'a pas de pièces mécaniques : il est généralement plus rapide et plus silencieux.',
      '- Un **HDD** (disque dur mécanique) utilise des plateaux qui tournent : il est souvent plus lent mais moins cher au gigaoctet.',
      '',
      'Exemple : votre système d\'exploitation et vos documents sont enregistrés sur le SSD. Quand vous ouvrez un fichier, il est copié en RAM pour être traité.',
      '',
      'À retenir : stockage = conserver ; RAM = travailler temporairement.'
    ].join('\n')
  },
  {
    id: 'carte-mere',
    patterns: [/carte mere/, /\bbus\b/, /connecte tous les composants/],
    answer: () => [
      'La **carte mère** est la plateforme qui relie tous les composants. Elle permet leur alimentation et transporte les signaux et les données entre eux.',
      '',
      'Elle sert de carrefour de communication : les **bus** et les **ports** relient le CPU, la RAM, le GPU, le stockage et les périphériques. Sans elle, les composants seraient isolés les uns des autres.',
      '',
      'Exemple : quand vous branchez un clavier ou un écran, la carte mère participe à la transmission des informations entre ce périphérique et le reste de la machine.',
      '',
      'À retenir : la carte mère ne calcule pas à la place du CPU, mais elle rend possible la circulation des informations entre tous les éléments.'
    ].join('\n')
  },
  {
    id: 'alimentation',
    patterns: [/alimentation/, /bloc d'alimentation/, /energie electrique/, /alimenter/],
    answer: () => [
      'L\'**alimentation** fournit l\'énergie électrique aux composants. Elle adapte le courant du secteur et distribue l\'énergie nécessaire à l\'ordinateur.',
      '',
      'Son rôle dans la circulation : elle alimente la carte mère, qui distribue ensuite l\'énergie aux différents composants (CPU, RAM, GPU, stockage, ventilateurs…).',
      '',
      'Exemple concret : sans alimentation, aucun composant ne peut fonctionner, même si les données sont bien enregistrées sur le disque.',
      '',
      'À retenir : l\'alimentation ne transporte pas les données, elle fournit l\'énergie qui rend le traitement possible.'
    ].join('\n')
  },
  {
    id: 'peripheriques',
    patterns: [/peripherique/, /clavier/, /souris/, /microphone/, /ecran/, /haut-parleur/, /imprimante/, /entree et de sortie/],
    answer: () => [
      'Les **périphériques** sont les interfaces entre l\'utilisateur et la machine. On distingue :',
      '',
      '- les **périphériques d\'entrée**, qui envoient des informations *vers* l\'ordinateur : clavier, souris, microphone, webcam ;',
      '- les **périphériques de sortie**, qui présentent les résultats *de* l\'ordinateur : écran, haut-parleurs, imprimante.',
      '',
      'Ils communiquent avec le système via la carte mère et les contrôleurs associés.',
      '',
      'Exemple : vous tapez la lettre « A » sur le clavier (entrée). Cette information est transformée en donnée numérique, traitée par le CPU, puis affichée à l\'écran (sortie).',
      '',
      'À retenir : entrée = la machine reçoit ; sortie = la machine restitue.'
    ].join('\n')
  },
  {
    id: 'circulation',
    patterns: [/circulation/, /touche a\b/, /appuie sur la touche/, /trajet de la donnee/, /chemin de la donnee/, /saisie/],
    answer: () => [
      'Voici le trajet simplifié d\'une donnée quand vous appuyez sur la touche **A** (modèle pédagogique ; le trajet réel varie selon le matériel et le logiciel) :',
      '',
      '1. **Saisie** : le clavier détecte l\'appui et envoie un signal numérique au système.',
      '2. **Représentation numérique** : la lettre A est encodée. En ASCII, A correspond à 65, soit `01000001` en binaire sur 1 octet.',
      '3. **Mémoire** : la valeur encodée est stockée temporairement en RAM pour être accessible rapidement.',
      '4. **Traitement** : le processeur exécute les instructions du programme : il lit la donnée, la traite et prépare le résultat.',
      '5. **Affichage** : le système graphique transforme l\'information en pixels et l\'écran affiche la lettre A.',
      '',
      'Ce parcours relie les périphériques, la mémoire, le CPU, le GPU et l\'affichage : c\'est un bon résumé de la façon dont les composants collaborent.'
    ].join('\n')
  },
  {
    id: 'binaire',
    patterns: [/binaire/, /\bbit\b/, /\boctet\b/, /decimal/, /0 et 1/, /division par 2/],
    answer: () => [
      'Le **binaire** est le langage de base de l\'ordinateur : il n\'utilise que deux chiffres, `0` et `1`.',
      '',
      '- Un **bit** vaut 0 ou 1 : c\'est la plus petite unité d\'information.',
      '- Un **octet** regroupe 8 bits. Il peut donc représenter 256 valeurs différentes (de 0 à 255).',
      '',
      'Pour convertir un nombre décimal en binaire, on le divise par 2 et on note les restes, puis on lit les restes **de bas en haut** sur 8 bits.',
      '',
      'Exemple : **13** en binaire.',
      '13 ÷ 2 = 6 reste 1',
      '6 ÷ 2 = 3 reste 0',
      '3 ÷ 2 = 1 reste 1',
      '1 ÷ 2 = 0 reste 1',
      '',
      'En lisant les restes du bas vers le haut : `1101`, soit `00001101` sur 8 bits.',
      '',
      'Exercice : convertissez **25** en binaire. Indice : commencez par 25 ÷ 2.'
    ].join('\n')
  },
  {
    id: 'ascii',
    patterns: [/ascii/, /unicode/, /utf-?8/, /encodage/, /caractere accentue/],
    answer: () => [
      'Pour représenter du texte, l\'ordinateur encode chaque caractère sous forme de nombre.',
      '',
      '- **ASCII** associe un code aux caractères de base. Par exemple, la lettre **A** correspond à **65**, soit `01000001` en binaire.',
      '- **Unicode** représente un très grand nombre de caractères : lettres du monde entier, symboles, emoji.',
      '- **UTF-8** encode les caractères Unicode en un ou plusieurs octets. Les caractères accentués ou les emoji peuvent donc occuper plusieurs octets, alors qu\'une lettre ASCII simple en occupe un seul.',
      '',
      'Exemple : le « é » n\'existe pas en ASCII de base ; en UTF-8, il est encodé sur deux octets.',
      '',
      'À retenir : ASCII = petit jeu de caractères ; Unicode = catalogue universel ; UTF-8 = façon efficace de l\'écrire en octets.'
    ].join('\n')
  },
  {
    id: 'image',
    patterns: [/image/, /pixel/, /\brgb\b/, /resolution/, /profondeur de couleur/, /png/, /jpeg/, /webp/, /compression/, /svg/],
    answer: () => [
      'Une **image numérique** est composée de **pixels** : chaque pixel est le plus petit élément de l\'image, avec une couleur.',
      '',
      '- **Résolution** : nombre de pixels en largeur × hauteur. Plus elle est élevée, plus l\'image est détaillée (et volumineuse).',
      '- **RGB** : une couleur est formée de Rouge, Vert et Bleu, avec une valeur de 0 à 255 par canal.',
      '- **Profondeur de couleur** : nombre de bits utilisés pour coder la couleur.',
      '',
      'Formats et compression :',
      '- **PNG** : compression sans perte, idéal pour les graphiques et la transparence ;',
      '- **JPEG** : compression avec perte, efficace pour les photos ;',
      '- **WebP** : format moderne, avec ou sans perte.',
      '',
      'Taille non compressée d\'une image RGB 24 bits : largeur × hauteur × 3 octets.',
      '',
      'Exemple : une image de 100 × 100 pixels en RGB pèse au minimum 100 × 100 × 3 = 30 000 octets, avant compression.'
    ].join('\n')
  },
  {
    id: 'video',
    patterns: [/video/, /\bfps\b/, /images par seconde/, /codec/, /h\.?264/, /\bav1\b/, /compression video/, /conteneur/],
    answer: () => [
      'Une **vidéo** est une suite d\'images fixes affichées très rapidement. Notre œil les perçoit comme un mouvement continu.',
      '',
      '- **FPS** (images par seconde) : influence la fluidité. Peu de FPS = mouvement saccadé ; davantage de FPS = mouvement plus fluide.',
      '- **Résolution** : dimensions de chaque image (largeur × hauteur).',
      '- **Compression** : réduit les données en exploitant les ressemblances entre images.',
      '',
      'Deux familles de compression :',
      '- **intra-image** : chaque image est compressée seule ;',
      '- **inter-images** : on ne mémorise que ce qui change d\'une image à l\'autre, grâce aux **images clés** et à l\'**estimation du mouvement**.',
      '',
      'Le **codec** (par exemple H.264 ou AV1) est la méthode de codage/décodage. Le **conteneur** regroupe la vidéo, l\'audio et les métadonnées.',
      '',
      'Pipeline : images → encodage → données compressées → décodage → écran.',
      '',
      'Exemple : à 30 FPS, une vidéo de 1 seconde contient 30 images.'
    ].join('\n')
  }
];

const QUIZ_QUESTIONS = [
  {
    question: 'Quel composant exécute les instructions d\'un programme ?',
    options: ['A) La carte mère', 'B) Le CPU', 'C) Le disque SSD'],
    correct: 'B',
    explanation: 'Le CPU (processeur) lit et exécute les instructions des programmes.'
  },
  {
    question: 'Combien de bits contient un octet ?',
    options: ['A) 8', 'B) 16', 'C) 4'],
    correct: 'A',
    explanation: 'Un octet regroupe 8 bits et peut donc coder 256 valeurs (0 à 255).'
  },
  {
    question: 'Que signifie RGB ?',
    options: ['A) Rapid Graphics Buffer', 'B) Rouge, Vert, Bleu', 'C) Résolution Globale Binaire'],
    correct: 'B',
    explanation: 'RGB désigne les trois canaux de couleur Rouge, Vert et Bleu, chacun de 0 à 255.'
  }
];

function quizReply() {
  const lines = [
    'Voici un petit quiz sur le parcours. Répondez par **A**, **B** ou **C** (par exemple : « 1B »), et je corrigerai ensuite.',
    ''
  ];
  QUIZ_QUESTIONS.forEach((item, index) => {
    lines.push(`**Question ${index + 1}** — ${item.question}`);
    item.options.forEach((option) => lines.push(`- ${option}`));
    lines.push('');
  });
  lines.push('Prenez votre temps : il n\'y a pas de note, seulement l\'occasion de vérifier ce que vous avez compris.');
  return lines.join('\n');
}

function correctionFor(text) {
  // Accept "B", "1B", "1 b", "question 2 : A", etc.
  const compact = normalize(text).replace(/\s+/g, '');
  const matches = [...compact.matchAll(/([1-3])\s*([abc])/g)];
  const pairs = matches.length
    ? matches.map((match) => ({ index: Number(match[1]) - 1, choice: match[2].toUpperCase() }))
    : null;

  if (pairs) {
    const lines = ['Voici la correction :', ''];
    pairs.forEach(({ index, choice }) => {
      const item = QUIZ_QUESTIONS[index];
      if (!item) return;
      const ok = choice === item.correct;
      lines.push(`**Question ${index + 1}** — ${ok ? 'correct' : 'pas tout à fait'}.`);
      lines.push(`Votre réponse : ${choice}. Bonne réponse : **${item.correct}**. ${item.explanation}`);
      lines.push('');
    });
    lines.push('Voulez-vous une explication plus détaillée sur une des notions ?');
    return lines.join('\n');
  }

  // A single letter answered without a number: check the first question only.
  const single = /^([abc])$/i.exec(compact);
  if (single) {
    const item = QUIZ_QUESTIONS[0];
    const choice = single[1].toUpperCase();
    const ok = choice === item.correct;
    return [
      `Pour la **question 1** : ${ok ? 'c\'est correct !' : 'ce n\'est pas la bonne réponse.'}`,
      `Bonne réponse : **${item.correct}**. ${item.explanation}`,
      '',
      'Donnez-moi vos réponses aux questions 2 et 3 sous la forme « 2A » ou « 3C » pour continuer la correction.'
    ].join('\n');
  }

  return null;
}

const HELP = [
  'Je suis le tuteur du parcours **Inside the Computer**. Je réponds aux questions sur :',
  '',
  '- les composants : CPU, RAM, GPU, stockage, carte mère, alimentation, périphériques ;',
  '- la circulation des données (par exemple quand on appuie sur la touche A) ;',
  '- le binaire, les bits, les octets et l\'encodage ASCII / Unicode / UTF-8 ;',
  '- les images : pixels, résolution, RGB, formats et compression ;',
  '- la vidéo : FPS, codecs, compression et conteneurs ;',
  '- le quiz de synthèse et des exercices.',
  '',
  'Posez votre question avec vos propres mots, ou demandez-moi par exemple : « Explique-moi la RAM », « C\'est quoi un pixel ? » ou « Fais-moi un quiz ».'
].join('\n');

function isGreeting(text) {
  return /^(bonjour|salut|bonsoir|hello|hey|coucou|hi)\b/.test(text)
    || /\b(comment vas[- ]tu|ca va)\b/.test(text);
}

function isThanks(text) {
  return /\b(merci|thanks|top|super|parfait)\b/.test(text);
}

function isQuizRequest(text) {
  return /\b(quiz|quizz|question|questions|entrainement|exercice|exercices|test|teste[- ]moi|interroge)\b/.test(text);
}

const EXCERPT_STOPWORDS = new Set([
  'pour', 'dans', 'avec', 'cette', 'leur', 'plus', 'sont', 'etre', 'une', 'des', 'les',
  'que', 'qui', 'quoi', 'comment', 'pourquoi', 'quel', 'quelle', 'explique', 'document',
  'cours', 'site', 'donne', 'donner', 'peux', 'peut', 'veux', 'vouloir', 'savoir'
]);

function excerptTokens(text) {
  const source = String(text || '');
  // Keep short uppercase acronyms (TCP, IP, RAM, OSI, CPU…) even though they are
  // shorter than the usual 4-character minimum.
  const acronyms = new Set(
    (source.match(/\b[A-Z][A-Z0-9]{1,5}\b/g) || []).map((token) => token.toLowerCase())
  );
  return normalize(source)
    .split(/[^a-z0-9]+/)
    .filter((token) => {
      if (!token || EXCERPT_STOPWORDS.has(token)) return false;
      if (token.length >= 4) return true;
      return token.length >= 2 && acronyms.has(token);
    });
}

function bestExcerpt(messages, excerpts) {
  const list = Array.isArray(excerpts) ? excerpts : [];
  if (!list.length) return null;
  const lastUser = [...(Array.isArray(messages) ? messages : [])].reverse()
    .find((message) => message && message.role === 'user');
  const tokens = excerptTokens(lastUser && lastUser.content);
  if (!tokens.length) return null;

  let best = null;
  let bestScore = 0;
  for (const excerpt of list) {
    const haystack = normalize(excerpt.text);
    let score = 0;
    for (const token of tokens) {
      if (haystack.includes(token)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      best = excerpt;
    }
  }

  const ratio = bestScore / tokens.length;
  // One clear hit is enough when the question is short ("TCP", "probabilités").
  const enough = bestScore >= 2 || (bestScore >= 1 && tokens.length <= 2);
  if (best && enough && ratio >= 0.34) {
    return { excerpt: best, score: bestScore, ratio };
  }
  return null;
}

function shorten(text, maxChars = 900) {
  const value = String(text || '').trim();
  if (value.length <= maxChars) return value;
  const cut = value.slice(0, maxChars);
  const lastStop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('\n'));
  return (lastStop > maxChars * 0.5 ? cut.slice(0, lastStop + 1) : cut).trim() + '…';
}

const NOT_FOUND = [
  'Cette information ne figure pas dans le site ni dans les documents fournis.',
  '',
  'Le tuteur répond uniquement à partir du cours du site et des documents ajoutés par l\'administrateur.',
  'Vous pouvez :',
  '- reformuler votre question avec les termes du cours ;',
  '- demander par exemple : « Explique-moi le CPU », « C\'est quoi un pixel ? » ou « Fais-moi un quiz » ;',
  '- demander à l\'administrateur d\'ajouter le document correspondant.'
].join('\n');

/**
 * Build a French answer for the last user message, offline.
 * When `options.excerpts` contains relevant admin documents, the answer is
 * taken from them; otherwise it stays inside the site's own lesson content.
 * Always returns a non-empty string.
 */
function answerLocally(messages, options = {}) {
  const list = Array.isArray(messages) ? messages : [];
  const lastUser = [...list].reverse().find((message) => message && message.role === 'user');
  const text = normalize(lastUser && lastUser.content);

  if (!text) return HELP;

  // Correction of a quiz answer takes priority over everything else.
  const correction = correctionFor(text);
  if (correction) return correction;

  if (isQuizRequest(text)) return quizReply();

  if (isGreeting(text) && text.length <= 40) {
    return [
      'Bonjour ! Je suis le tuteur du parcours **Inside the Computer**.',
      '',
      'Je réponds uniquement à partir du contenu du site et des documents ajoutés par l\'administrateur.',
      '',
      'Sur quoi voulez-vous travailler aujourd\'hui ?'
    ].join('\n');
  }

  if (isThanks(text) && text.length <= 40) {
    return 'Avec plaisir ! Si vous voulez, je peux vous proposer un petit quiz ou approfondir une notion du cours.';
  }

  // Admin documents first: if a chunk clearly matches, answer from it.
  const match = bestExcerpt(list, options.excerpts);
  if (match) {
    return [
      `D'après « ${match.excerpt.title} » :`,
      '',
      shorten(match.excerpt.text),
      '',
      'Cette réponse provient uniquement d\'un document ajouté par l\'administrateur.'
    ].join('\n');
  }

  const matches = TOPICS.filter((topic) => topic.patterns.some((pattern) => pattern.test(text)));
  if (matches.length === 1) return matches[0].answer();

  if (matches.length > 1) {
    // Answer the most specific match (the one whose match occurs earliest and
    // whose keyword list is the least generic) then offer the others.
    const primary = matches[0];
    const others = matches.slice(1).map((topic) => topic.id);
    const labels = {
      cpu: 'le processeur',
      ram: 'la RAM',
      gpu: 'le GPU',
      stockage: 'le stockage',
      'carte-mere': 'la carte mère',
      alimentation: 'l\'alimentation',
      peripheriques: 'les périphériques',
      circulation: 'la circulation des données',
      binaire: 'le binaire',
      ascii: 'l\'encodage ASCII/UTF-8',
      image: 'les images numériques',
      video: 'la vidéo'
    };
    const followUp = others.length
      ? `\n\nVotre question touche aussi ${others.map((id) => labels[id] || id).join(' et ')}. Demandez-le-moi si vous voulez des précisions.`
      : '';
    return primary.answer() + followUp;
  }

  return NOT_FOUND;
}

module.exports = {
  answerLocally,
  QUIZ_QUESTIONS,
  TOPICS
};
