export const fr = {
  meta: {
    title: "Inside the Computer — Comprendre le fonctionnement d'un ordinateur",
    description: "Parcours interactif en français pour comprendre les composants, les données, le binaire, les images et la vidéo."
  },
  a11y: { skip: "Aller au contenu", nav: "Navigation principale", openMenu: "Ouvrir le menu", closeMenu: "Fermer le menu" },
  brand: { name: "Inside the Computer", tagline: "Laboratoire numérique interactif" },
  nav: { home: "Accueil", decouvrir: "Découvrir", circulation: "Circulation", binaire: "Binaire", images: "Images", video: "Vidéo", synthese: "Synthèse" },
  common: { next: "Section suivante", back: "Retour", previous: "Précédent", play: "Lecture", pause: "Pause", restart: "Recommencer", reset: "Réinitialiser", step: "Étape", interactive: "Interactif", explore: "Explorer", select: "Sélectionner", yes: "Oui", no: "Non" },
  home: {
    kicker: "Projet universitaire — Parcours d'apprentissage",
    title: "Comprendre le fonctionnement d'un ordinateur",
    lead: "Explorez les composants, suivez le trajet des données, manipulez le binaire, composez des pixels et observez comment les images deviennent une vidéo.",
    ctaStart: "Commencer le parcours", ctaFlow: "Suivre une donnée"
  },
  decouvrir: {
    eyebrow: "Section 1", title: "Découvrir l'ordinateur",
    lead: "Un ordinateur combine plusieurs composants spécialisés. Sélectionnez un composant pour comprendre son rôle, ses échanges et un exemple concret.",
    status: "Interactif", hint: "Survolez ou sélectionnez un composant pour afficher son rôle.",
    labels: { role: "Rôle", comm: "Communication", example: "Exemple", note: "À retenir" },
    parts: {
      cpu: { name: "Processeur (CPU)", chip: "Calcul", tagline: "Le centre de calcul qui exécute les instructions.", role: "Le CPU lit, décode et exécute les instructions des programmes. Il effectue les calculs et prend les décisions logiques.", comm: "Il échange rapidement des données avec la RAM, coordonne les périphériques via la carte mère et envoie du travail au GPU si nécessaire.", example: "Quand vous ouvrez un document, le CPU exécute les instructions du logiciel pour afficher le contenu et réagir à vos actions." },
      ram: { name: "Mémoire vive (RAM)", chip: "Temporaire", tagline: "La mémoire de travail rapide de l'ordinateur.", role: "La RAM conserve temporairement les données et instructions utilisées au moment présent.", comm: "Elle sert de zone d'échange rapide entre le CPU, les programmes et les fichiers chargés depuis le stockage.", example: "Une page web ouverte ou une vidéo en cours de lecture utilise la RAM pour un accès rapide.", note: "La RAM est volatile : son contenu disparaît en général lorsque l'ordinateur s'éteint." },
      gpu: { name: "Carte graphique (GPU)", chip: "Affichage", tagline: "Le composant spécialisé dans le calcul visuel.", role: "Le GPU traite en parallèle de nombreuses opérations liées aux images, à la vidéo et à l'affichage.", comm: "Il reçoit des données préparées par le CPU et la RAM, produit des images, puis envoie le résultat vers l'écran.", example: "Lors de la lecture d'une vidéo, le GPU aide à préparer et afficher les images." },
      storage: { name: "Stockage (SSD/HDD)", chip: "Durable", tagline: "La mémoire qui conserve les données dans le temps.", role: "Le stockage garde le système, les applications et les fichiers même lorsque l'ordinateur est éteint.", comm: "Les données sont lues depuis le stockage puis chargées en RAM avant d'être traitées par le CPU.", example: "Vos documents et le système d'exploitation sont enregistrés sur un SSD ou un disque dur.", note: "Un SSD est généralement plus rapide qu'un disque dur mécanique (HDD)." },
      motherboard: { name: "Carte mère", chip: "Connexion", tagline: "La plateforme qui relie tous les composants.", role: "La carte mère connecte les composants et permet leur alimentation et leurs échanges de signaux.", comm: "Elle transporte les données entre CPU, RAM, GPU, stockage et périphériques grâce à des bus et des ports.", example: "Quand vous branchez un clavier ou un écran, la carte mère participe à la transmission des informations." },
      io: { name: "Périphériques d'entrée et de sortie", chip: "Interaction", tagline: "Les interfaces entre l'utilisateur et la machine.", role: "Les périphériques d'entrée envoient des informations à l'ordinateur. Les périphériques de sortie présentent les résultats.", comm: "Ils communiquent avec le système via la carte mère et les contrôleurs associés.", example: "Entrée : clavier, souris, microphone. Sortie : écran, haut-parleurs, imprimante." }
    }
  },
  circulation: {
    eyebrow: "Section 2", title: "Comment circulent les données ?",
    lead: "Exemple : un étudiant appuie sur la touche A. Suivez les étapes, de la saisie à l'affichage.",
    status: "Interactif", caveat: "Modèle pédagogique simplifié : le trajet réel peut varier selon le matériel et le logiciel.",
    controls: { play: "Lancer", pause: "Pause", next: "Étape suivante", prev: "Précédent", restart: "Recommencer", step: "Étape" },
    nodes: { keyboard: "Clavier", encode: "Encodage", ram: "RAM", cpu: "CPU", display: "Affichage", screen: "Écran" },
    steps: [
      { label: "Saisie", title: "La touche A est détectée", body: "Le clavier détecte l'appui sur la touche A et envoie un signal numérique au système.", detail: "Entrée : touche A" },
      { label: "Représentation numérique", title: "Le caractère est encodé", body: "Le caractère A est représenté par un code. En ASCII, A correspond à 65, soit 01000001 en binaire sur 1 octet.", detail: "A → ASCII 65 → 01000001" },
      { label: "Mémoire", title: "La donnée est placée en RAM", body: "La valeur encodée est stockée temporairement en RAM pour que les programmes puissent y accéder rapidement.", detail: "01000001 en mémoire vive" },
      { label: "Traitement", title: "Le CPU traite l'information", body: "Le processeur exécute les instructions du programme : il lit la donnée, la traite et prépare le résultat à afficher.", detail: "Traitement par le CPU" },
      { label: "Affichage", title: "Le résultat apparaît à l'écran", body: "Le système graphique transforme l'information en pixels. L'écran affiche alors la lettre A.", detail: "Pixels ? écran : A" }
    ]
  },
  binaire: {
    eyebrow: "Section 3", title: "Le langage binaire",
    lead: "Les ordinateurs représentent l'information avec des 0 et des 1. Manipulez des bits, convertissez des nombres et observez l'encodage des caractères.",
    status: "Interactif",
    tabs: { switches: "Bits", dec2bin: "Décimal → binaire", bin2dec: "Binaire → décimal", text: "Texte" },
    facts: [
      { t: "Bit", b: "Un bit vaut 0 ou 1 : la plus petite unité d'information." },
      { t: "Octet", b: "Un octet regroupe 8 bits. Il peut représenter 256 valeurs (0 à 255)." },
      { t: "ASCII", b: "ASCII associe certains caractères à des codes, par exemple A = 65." },
      { t: "Unicode", b: "Unicode représente un très grand nombre de caractères (lettres, symboles, emoji)." }
    ],
    switches: { title: "Interrupteurs binaires", lead: "Activez les bits pour composer un octet et lire sa valeur décimale.", decimal: "Valeur décimale", byte: "Octet (8 bits)", sum: "Calcul", example: "Exemple" },
    dec2bin: { title: "Convertisseur décimal → binaire", lead: "Entrez un nombre entre 0 et 255 pour obtenir sa représentation binaire sur 8 bits.", input: "Nombre décimal (0–255)", convert: "Convertir", result: "Résultat binaire", steps: "étapes (divisions par 2)", error: "Entrez un entier entre 0 et 255.", nonneg: "Entrez un entier positif ou nul.", range: "Utilisez une valeur entre 0 et 255 pour un octet." },
    bin2dec: { title: "Convertisseur binaire → décimal", lead: "Entrez un nombre binaire (composé de 0 et de 1) pour obtenir sa valeur décimale.", input: "Nombre binaire", convert: "Convertir", result: "Résultat décimal", empty: "Entrez un nombre binaire.", invalid: "Utilisez uniquement 0 et 1.", length: "Nombre trop long (16 bits max)." },
    text: { title: "Encodage de texte (ASCII / Unicode)", lead: "Saisissez un caractère ou un mot pour voir les codes associés.", input: "Texte", empty: "Saisissez du texte pour afficher son encodage.", char: "Caractère", code: "Code", hex: "Hexadécimal", bin: "Binaire (UTF-8)", note: "Les caractères accentués ou les emoji peuvent utiliser plusieurs octets en UTF-8." }
  },
  images: {
    eyebrow: "Section 4", title: "Comment une image est-elle affichée ?",
    lead: "Une image numérique est une grille de pixels. Chaque pixel possède une couleur, souvent décrite en RGB (Rouge, Vert, Bleu).",
    status: "Interactif",
    facts: [
      { t: "Pixel", b: "Plus petit élément d'une image numérique." },
      { t: "Résolution", b: "Nombre de pixels en largeur × hauteur." },
      { t: "RGB", b: "Couleur formée par Rouge, Vert, Bleu (valeurs 0–255)." },
      { t: "Profondeur", b: "Nombre de bits utilisés pour coder la couleur." },
      { t: "Formats", b: "PNG, JPEG, WebP : choix selon qualité, transparence et taille." },
      { t: "Compression", b: "Réduit la taille du fichier, avec ou sans perte d'information." }
    ],
    lab: {
      title: "Laboratoire de pixels", lead: "Cliquez ou glissez sur la grille pour dessiner. Chaque case est un pixel.",
      color: "Couleur", paint: "Peindre", erase: "Effacer", clear: "Effacer la grille", grid: "Grille", zoom: "Zoom",
      selected: "Pixel sélectionné", none: "Sélectionnez un pixel pour voir ses valeurs.", pos: "Position", rgb: "RGB", hex: "Hexadécimal", channels: "Canaux (binaire 8 bits)"
    },
    res: { title: "Résolution et détail", lead: "La même forme paraît plus détaillée avec davantage de pixels.", low: "Moins de pixels", high: "Plus de pixels", note: "Plus de pixels permettent de représenter plus de détails." }
  },
  video: {
    eyebrow: "Section 5", title: "Comment fonctionne une vidéo ?",
    lead: "Une vidéo affiche une succession rapide d'images. Les FPS, la résolution, les codecs et le décodage déterminent la fluidité et la taille.",
    status: "Interactif",
    facts: [
      { t: "Images successives", b: "Une vidéo est une suite d'images fixes affichées rapidement." },
      { t: "FPS", b: "Images par seconde : influence la fluidité du mouvement." },
      { t: "Résolution", b: "Dimensions de chaque image (largeur × hauteur)." },
      { t: "Compression", b: "Réduit les données en exploitant les ressemblances entre images." },
      { t: "Codec", b: "Méthode de codage/décodage (ex. H.264, AV1)." },
      { t: "Décodage", b: "Le système reconstruit les images compressées pour les afficher." }
    ],
    sim: {
      title: "Simulateur FPS", lead: "Faites varier les images par seconde pour observer la fluidité du mouvement.",
      fps: "Images par seconde (FPS)", play: "Lire", pause: "Pause", restart: "Recommencer",
      frame: "Image", total: "Images totales", note: "Un FPS plus élevé donne généralement un mouvement plus fluide.", noteLow: "Avec peu d'images par seconde, le mouvement paraît saccadé.", noteHigh: "Avec davantage d'images par seconde, le mouvement paraît plus fluide.", resolution: "Résolution", duration: "Durée"
    }
  },
  synthese: {
    eyebrow: "Section 6", title: "Récapitulatif et quiz",
    lead: "Revoyez les notions essentielles, puis vérifiez votre compréhension avec un quiz interactif.",
    status: "Interactif", recapTitle: "Ce qu'il faut retenir",
    recap: [
      "Le CPU traite les instructions, la RAM stocke temporairement, le GPU aide à l'affichage, le stockage conserve les données, et la carte mère relie l'ensemble.",
      "Une action comme appuyer sur A devient une donnée numérique, passe par la mémoire et le traitement, puis produit un affichage.",
      "Le binaire utilise des bits (0/1). Un octet contient 8 bits. ASCII et Unicode encodent les caractères.",
      "Une image est formée de pixels ; la résolution, le RGB et la profondeur de couleur influencent son rendu et sa taille.",
      "Une vidéo est une séquence d'images. Les FPS influencent la fluidité ; codecs et compression réduisent les données."
    ],
    quiz: {
      title: "Quiz interactif", intro: "Répondez aux questions pour vérifier votre compréhension. Aucun chronométre : prenez le temps de réfléchir.",
      start: "Commencer le quiz", next: "Question suivante", finish: "Voir le résultat", restart: "Recommencer",
      score: "Score", correct: "Bonne réponse", incorrect: "Réponse à revoir",
      progress: "Question {current} sur {total}", result: "Vous avez obtenu {score} sur {total}.", choose: "Choisir une réponse",
      completeTitle: "Quiz terminé", review: "Conseil : revenez aux sections concernées pour consolider les notions.",
      questions: [
        { q: "Quel composant exécute les instructions d'un programme ?", options: ["Le CPU", "Le SSD", "L'écran", "Le clavier"], a: 0, why: "Le CPU (processeur) lit et exécute les instructions des programmes.", example: "Quand vous ouvrez un document, le CPU exécute les instructions du logiciel pour l'afficher." },
        { q: "Que signifie l'acronyme CPU ?", options: ["Central Processing Unit", "Computer Power Unit", "Central Program Unit", "Core Processing Unit"], a: 0, why: "CPU signifie Central Processing Unit (unité centrale de traitement).", example: "C'est le « cerveau » de l'ordinateur qui pilote les calculs." },
        { q: "Quelle partie du CPU effectue les calculs et comparaisons logiques ?", options: ["L'UAL (ALU)", "Le clavier", "L'écran", "Le stockage"], a: 0, why: "L'UAL (unité arithmétique et logique) réalise les calculs et les comparaisons.", example: "Le calcul 2 + 2 = 4 est effectué par l'UAL du CPU." },
        { q: "Quel composant du CPU dirige le déroulement des instructions ?", options: ["L'unité de contrôle", "La carte mère", "L'alimentation", "Le GPU"], a: 0, why: "L'unité de contrôle interprète et ordonne les étapes lecture, décodage, exécution.", example: "Elle indique au CPU quand lire l'instruction suivante en mémoire." },
        { q: "À quoi servent les registres du CPU ?", options: ["À stocker temporairement des données en cours de traitement", "À afficher des images", "À conserver des fichiers durablement", "À se connecter à Internet"], a: 0, why: "Les registres sont de très petites mémoires ultra-rapides du CPU.", example: "Ils contiennent le nombre sur lequel le CPU travaille à l'instant T." },
        { q: "Quel est le rôle principal de la RAM ?", options: ["Stocker durablement les fichiers", "Conserver temporairement les données en cours d'utilisation", "Afficher les pixels", "Alimenter l'ordinateur"], a: 1, why: "La RAM est une mémoire de travail rapide et temporaire.", example: "Une page web ouverte ou une vidéo en lecture occupe de la RAM." },
        { q: "La RAM est-elle volatile ?", options: ["Oui", "Non"], a: 0, why: "La RAM est volatile : son contenu disparaît quand l'ordinateur s'éteint.", example: "Les documents non enregistrés sont perdus à l'extinction." },
        { q: "Quelle est la différence entre la RAM et le stockage ?", options: ["RAM = travail temporaire, stockage = conservation durable", "RAM = conservation durable, stockage = travail temporaire", "Ils font la même chose", "Aucune différence"], a: 0, why: "La RAM travaille temporairement ; le stockage (SSD/HDD) garde les données dans le temps.", example: "Un fichier est lu depuis le SSD, puis chargé en RAM avant d'être traité." },
        { q: "Que devient le contenu de la RAM quand on éteint l'ordinateur ?", options: ["Il disparaît", "Il est sauvegardé", "Il passe sur le SSD", "Il s'affiche à l'écran"], a: 0, why: "La RAM est volatile, son contenu est perdu à l'extinction.", example: "Redémarrer l'ordinateur vide la mémoire vive." },
        { q: "Quel composant est spécialisé dans le calcul visuel ?", options: ["Le GPU", "Le clavier", "Le SSD", "L'alimentation"], a: 0, why: "Le GPU (carte graphique) traite les opérations liées aux images et à l'affichage.", example: "Pendant la lecture d'une vidéo, le GPU prépare et affiche les images." },
        { q: "Quel est l'avantage principal du GPU ?", options: ["Le parallélisme", "Le stockage durable", "La saisie au clavier", "L'alimentation électrique"], a: 0, why: "Le GPU traite en parallèle de nombreuses opérations visuelles à la fois.", example: "Il gère plusieurs pixels d'une image simultanément." },
        { q: "Le GPU prépare les images puis les envoie vers quoi ?", options: ["L'écran", "Le clavier", "Le stockage", "Le microphone"], a: 0, why: "Le GPU produit les images et les envoie vers l'écran pour affichage.", example: "Le résultat du calcul visuel s'affiche sur votre moniteur." },
        { q: "Quel composant conserve les données même ordinateur éteint ?", options: ["Le stockage (SSD/HDD)", "La RAM", "Le GPU", "Le clavier"], a: 0, why: "Le stockage garde le système, les applications et les fichiers durablement.", example: "Votre système d'exploitation reste enregistré sur le SSD." },
        { q: "Un SSD est-il généralement plus rapide qu'un disque dur mécanique (HDD) ?", options: ["Oui", "Non"], a: 0, why: "Un SSD n'a pas de pièces mécaniques et est généralement plus rapide.", example: "Le démarrage de l'ordinateur est plus rapide sur un SSD." },
        { q: "Quel est le trajet d'une donnée du stockage à l'affichage ?", options: ["Stockage → RAM → CPU → écran", "Écran → CPU → RAM → stockage", "RAM → écran → CPU → stockage", "CPU → stockage → écran → RAM"], a: 0, why: "La donnée est lue depuis le stockage, chargée en RAM, traitée par le CPU, puis affichée.", example: "Vous ouvrez une photo : elle suit ce chemin avant d'apparaître." },
        { q: "Quel élément relie principalement tous les composants entre eux ?", options: ["La carte mère", "Le haut-parleur", "Le fichier JPEG", "Le codec seul"], a: 0, why: "La carte mère connecte les composants et transporte leurs échanges de données.", example: "Elle relie le CPU, la RAM, le GPU et le stockage via des bus." },
        { q: "Sans la carte mère, les composants seraient-ils isolés ?", options: ["Oui", "Non"], a: 0, why: "La carte mère sert de carrefour de communication entre tous les éléments.", example: "Sans elle, le CPU ne pourrait pas envoyer de données à la RAM." },
        { q: "Quel composant fournit l'énergie électrique aux composants ?", options: ["L'alimentation", "Le CPU", "La RAM", "Le clavier"], a: 0, why: "L'alimentation adapte le courant du secteur et distribue l'énergie nécessaire.", example: "Elle alimente la carte mère, qui distribue ensuite l'énergie aux composants." },
        { q: "L'alimentation transporte-t-elle des données ?", options: ["Non", "Oui"], a: 0, why: "L'alimentation fournit l'énergie, pas les données.", example: "Sans alimentation, aucun composant ne peut fonctionner même si les données sont sur le disque." },
        { q: "Quel est un exemple de périphérique d'entrée ?", options: ["Le clavier", "L'écran", "L'imprimante", "Le haut-parleur"], a: 0, why: "Un périphérique d'entrée envoie des informations vers l'ordinateur.", example: "Vous tapez sur le clavier pour envoyer des informations à l'ordinateur." },
        { q: "Quel est un exemple de périphérique de sortie ?", options: ["L'écran", "Le clavier", "La souris", "Le microphone"], a: 0, why: "Un périphérique de sortie présente les résultats de l'ordinateur.", example: "L'écran affiche le texte que vous avez écrit au clavier." },
        { q: "Les périphériques communiquent avec le système via quoi ?", options: ["La carte mère", "Le stockage", "L'écran", "Le clavier"], a: 0, why: "Les périphériques communiquent avec le système via la carte mère et ses contrôleurs.", example: "Le clavier envoie son signal à l'ordinateur par l'intermédiaire de la carte mère." },
        { q: "Quand vous appuyez sur la touche A, quelle est la première étape ?", options: ["La saisie", "L'affichage", "Le stockage", "La compression"], a: 0, why: "La saisie est la première étape : le clavier détecte l'appui et envoie un signal numérique.", example: "Le clavier transforme l'appui sur la touche A en donnée numérique." },
        { q: "En ASCII, la lettre A correspond à quel nombre décimal ?", options: ["65", "1", "10", "97"], a: 0, why: "En ASCII, la lettre A majuscule correspond au code 65 (01000001 en binaire).", example: "Le code 65 s'écrit 01000001 en binaire sur 1 octet." },
        { q: "Dans quel composant la valeur encodée est-elle stockée temporairement ?", options: ["La RAM", "Le stockage", "Le GPU", "Le clavier"], a: 0, why: "La valeur encodée est stockée temporairement en RAM pour un accès rapide.", example: "Les programmes y accèdent rapidement pour traiter la donnée." },
        { q: "Quelle est la plus petite unité d'information en binaire ?", options: ["Le bit", "L'octet", "Le pixel", "Le codec"], a: 0, why: "Un bit vaut 0 ou 1, c'est la plus petite unité d'information.", example: "Un seul bit peut représenter deux états : allumé ou éteint." },
        { q: "Combien de bits contient un octet ?", options: ["8", "4", "16", "64"], a: 0, why: "Un octet regroupe 8 bits et peut représenter 256 valeurs (0 à 255).", example: "Un octet suffit pour coder une lettre ASCII comme A." },
        { q: "Comment convertir un nombre décimal en binaire ?", options: ["En divisant par 2 et en notant les restes", "En multipliant par 10", "En ajoutant des zéros", "En soustrayant 1"], a: 0, why: "On divise le nombre par 2 et on note les restes, puis on lit les restes de bas en haut.", example: "13 en binaire donne 1101 (soit 00001101 sur 8 bits)." },
        { q: "Le binaire n'utilise que quels chiffres ?", options: ["0 et 1", "0 à 9", "A à Z", "0, 1 et 2"], a: 0, why: "Le binaire est le langage de base de l'ordinateur et n'utilise que 0 et 1.", example: "Tous les fichiers de l'ordinateur sont finalement représentés en 0 et 1." },
        { q: "Que signifie ASCII ?", options: ["Un code qui associe des nombres aux caractères de base", "Un format d'image", "Un type de processeur", "Un réseau d'ordinateurs"], a: 0, why: "ASCII associe un code numérique aux caractères de base du clavier.", example: "La lettre A correspond au code ASCII 65." },
        { q: "Quelle est la différence entre ASCII et Unicode ?", options: ["ASCII = jeu de base, Unicode = catalogue universel de caractères", "ASCIO = universel, Unicode = de base", "Ils sont identiques", "ASCII sert aux images, Unicode au texte"], a: 0, why: "ASCII couvre les caractères de base ; Unicode représente lettres du monde entier, symboles et emoji.", example: "Unicode permet d'écrire du texte en arabe, chinois ou d'ajouter des emoji." },
        { q: "Qu'est-ce que l'UTF-8 ?", options: ["Une façon d'encoder les caractères Unicode en un ou plusieurs octets", "Un format vidéo", "Un type de processeur", "Un réseau sans fil"], a: 0, why: "L'UTF-8 encode les caractères Unicode en octets ; les caractères accentués ou emoji peuvent prendre plusieurs octets.", example: "Le caractère é occupe deux octets en UTF-8." },
        { q: "De quoi est composée une image numérique ?", options: ["De pixels", "De pistes audio", "De paquets réseau uniquement", "De secteurs mécaniques"], a: 0, why: "Une image numérique est une grille de pixels, chaque pixel ayant une couleur.", example: "Une photo est formée de milliers de petits points colorés appelés pixels." },
        { q: "Que signifie RGB ?", options: ["Rouge, Vert, Bleu", "Rouge, Gris, Bleu", "Rouge, Jaune, Bleu", "Rouge, Vert, Jaune"], a: 0, why: "Une couleur RGB est formée de Rouge, Vert et Bleu, chaque canal valant de 0 à 255.", example: "Le rouge pur est RGB(255, 0, 0)." },
        { q: "Quel format d'image utilise une compression sans perte ?", options: ["PNG", "JPEG", "MP4", "ZIP"], a: 0, why: "Le PNG utilise une compression sans perte, adapté aux graphiques et à la transparence.", example: "Un logo avec fond transparent est souvent enregistré en PNG." },
        { q: "Quelle est la formule de la taille non compressée d'une image RGB 24 bits ?", options: ["Largeur × Hauteur × 3 octets", "Largeur + Hauteur", "Largeur × Hauteur", "Largeur × Hauteur × 8 octets"], a: 0, why: "Une image RGB 24 bits utilise 3 octets par pixel (1 par canal rouge/vert/bleu).", example: "Une image de 100 × 100 pixels pèse au moins 30 000 octets avant compression." },
        { q: "Que signifie FPS dans une vidéo ?", options: ["Images par seconde", "Fichiers par seconde", "Pixels fixes standard", "Fréquence de stockage"], a: 0, why: "Le FPS indique le nombre d'images affichées chaque seconde et influence la fluidité du mouvement.", example: "À 30 FPS, une seconde de vidéo contient 30 images." },
        { q: "Qu'est-ce qu'un codec vidéo ?", options: ["Une méthode de codage et décodage", "Un type d'écran", "Un périphérique d'entrée", "Un format d'image"], a: 0, why: "Un codec (par exemple H.264 ou AV1) est la méthode de codage/décodage de la vidéo.", example: "Le codec compresse la vidéo pour réduire sa taille puis la décodifie pour l'afficher." },
        { q: "Peu de FPS produit-il un mouvement fluide ?", options: ["Non", "Oui"], a: 0, why: "Peu de FPS rend le mouvement saccadé ; davantage de FPS le rend plus fluide.", example: "Une vidéo à 10 FPS paraît saccadée, contrairement à 60 FPS." },
        { q: "Que regroupe un conteneur vidéo ?", options: ["Vidéo, audio et métadonnées", "Seulement des images", "Seulement du son", "Seulement du texte"], a: 0, why: "Le conteneur regroupe la vidéo, l'audio et les métadonnées, le son étant synchronisé avec les images.", example: "Un fichier MP4 est un conteneur vidéo courant." }
      ]
    }
  },
  footer: { line: "Inside the Computer — parcours interactif sur le fonctionnement d'un ordinateur.", note: "Projet éducatif en HTML, CSS et JavaScript." },
  noscript: { title: "JavaScript est requis.", body: "Ce parcours utilise JavaScript pour la navigation et les activités interactives." },
  admin: {
    tabs: { dashboard: "Tableau de bord", users: "Utilisateurs", categories: "Catégories", quizzes: "Quiz", questions: "Questions", courses: "Cours", sections: "Sections", resources: "Ressources", references: "Références", stats: "Statistiques" },
    addNew: "Ajouter", backToList: "Retour à la liste", searchPlaceholder: "Rechercher…",
    quickActions: "Actions rapides",
    actions: { manageUsers: "Gérer les utilisateurs", manageQuizzes: "Gérer les quiz", manageCourses: "Gérer les cours", manageResources: "Gérer les ressources", edit: "Modifier", delete: "Supprimer", questions: "Voir les questions", sections: "Voir les sections", resources: "Voir les ressources", references: "Voir les références", actions: "Actions" },
    empty: "Aucun élément trouvé.", confirm: { delete: "Supprimer cet élément ?" },
    toast: { saved: "Enregistré.", deleted: "Supprimé." },
    accessDenied: "Accès réservé aux administrateurs.",
    stats: {
      totalUsers: "Utilisateurs totaux", activeUsers: "Actifs (30 j)", newUsers: "Nouveaux (30 j)",
      totalAttempts: "Tentatives de quiz", avgScore: "Score moyen", passRate: "Taux de réussite",
      quizStats: "Statistiques des quiz", userStats: "Statistiques utilisateurs",
      totalAttempts: "Tentatives totales", uniqueUsers: "Utilisateurs uniques",
      byQuiz: "Par quiz", topUsers: "Meilleurs utilisateurs",
      quiz: "Quiz", attempts: "Tentatives", bestScore: "Meilleur score",
      loadError: "Erreur lors du chargement des statistiques."
    },
    users: { name: "Nom", email: "E-mail", role: "Rôle", lang: "Langue", created: "Créé le", lastActive: "Dernière activité", admin: "Administrateur", user: "Utilisateur" },
    categories: { slug: "Slug", title: "Titre", titleFr: "Titre (fr)", titleAr: "Titre (ar)", descFr: "Description (fr)", descAr: "Description (ar)", icon: "Icône", order: "Ordre", active: "Actif", isActive: "Actif", yes: "Oui", no: "Non" },
    quizzes: { slug: "Slug", title: "Titre", titleFr: "Titre (fr)", titleAr: "Titre (ar)", descFr: "Description (fr)", descAr: "Description (ar)", category: "Catégorie", difficulty: "Difficulté", timeLimit: "Limite de temps", passingScore: "Score de passage", active: "Actif", isActive: "Actif", facile: "Facile", moyen: "Moyen", difficile: "Difficile" },
    questions: { text: "Texte", textFr: "Question (fr)", textAr: "Question (ar)", type: "Type", options: "Options", optionsHelp: "Tableau JSON des options de réponse.", explanationFr: "Explication (fr)", explanationAr: "Explication (ar)", order: "Ordre", imageUrl: "URL image", points: "Points", image: "Image", selectQuiz: "Sélectionnez un quiz pour voir ses questions.", qcm: "QCM", vrai_faux: "Vrai / Faux", ordre: "Ordre", correspondance: "Correspondance" },
    courses: { slug: "Slug", title: "Titre", titleFr: "Titre (fr)", titleAr: "Titre (ar)", descFr: "Description (fr)", descAr: "Description (ar)", thumbnail: "Vignette", order: "Ordre", published: "Publié", isPublished: "Publié", selectCourse: "Sélectionnez un cours pour voir ses sections." },
    sections: { slug: "Slug", title: "Titre", titleFr: "Titre (fr)", titleAr: "Titre (ar)", descFr: "Description (fr)", descAr: "Description (ar)", duration: "Durée (min)", order: "Ordre", published: "Publié", isPublished: "Publié", course: "Cours", quizzes: "Quiz associés", duration: "Durée" },
    resources: { slug: "Slug", title: "Titre", titleFr: "Titre (fr)", titleAr: "Titre (ar)", descFr: "Description (fr)", descAr: "Description (ar)", type: "Type", content: "Contenu (JSON)", contentHelp: "Contenu structuré de la ressource.", order: "Ordre", published: "Publié", isPublished: "Publié", section: "Section", imageUrl: "URL image", tags: "Étiquettes", lesson: "Leçon", diagram: "Diagramme", simulation: "Simulation", tool: "Outil", calculator: "Calculatrice", reference: "Référence" },
    references: { slug: "Slug", title: "Titre", titleFr: "Titre (fr)", titleAr: "Titre (ar)", type: "Type", url: "URL", descFr: "Description (fr)", descAr: "Description (ar)", order: "Ordre", active: "Actif", isActive: "Actif", resource: "Ressource", internal: "Interne", external: "Externe" },
    forms: { editCourse: "Modifier le cours", createCourse: "Créer un cours", editQuiz: "Modifier le quiz", createQuiz: "Créer un quiz", editQuestion: "Modifier la question", createQuestion: "Créer une question", editPage: "Modifier la page", createPage: "Créer une page", editUser: "Modifier l'utilisateur", createUser: "Créer un utilisateur", editCategory: "Modifier la catégorie", createCategory: "Créer une catégorie", editSection: "Modifier la section", createSection: "Créer une section", editResource: "Modifier la ressource", createResource: "Créer une ressource", editReference: "Modifier la référence", createReference: "Créer une référence" }
  }
};

fr.computer = {
  status: "Interactif",
  parts: {
    cpu: { name: fr.decouvrir.parts.cpu.name, chip: fr.decouvrir.parts.cpu.chip, tagline: fr.decouvrir.parts.cpu.tagline, role: fr.decouvrir.parts.cpu.role, comm: fr.decouvrir.parts.cpu.comm, example: fr.decouvrir.parts.cpu.example, cycle: { fetch: { name: "Lecture", body: "Le CPU lit l'instruction suivante depuis la mémoire." }, decode: { name: "Décodage", body: "Le CPU interpréte l'instruction." }, execute: { name: "Exécution", body: "Le CPU exécute l'opération demandée." } } },
    ram: { name: fr.decouvrir.parts.ram.name, chip: fr.decouvrir.parts.ram.chip, tagline: fr.decouvrir.parts.ram.tagline, role: fr.decouvrir.parts.ram.role, comm: fr.decouvrir.parts.ram.comm, example: fr.decouvrir.parts.ram.example, note: fr.decouvrir.parts.ram.note },
    gpu: { name: fr.decouvrir.parts.gpu.name, chip: fr.decouvrir.parts.gpu.chip, tagline: fr.decouvrir.parts.gpu.tagline, role: fr.decouvrir.parts.gpu.role, comm: fr.decouvrir.parts.gpu.comm, example: fr.decouvrir.parts.gpu.example },
    storage: { name: fr.decouvrir.parts.storage.name, chip: fr.decouvrir.parts.storage.chip, tagline: fr.decouvrir.parts.storage.tagline, role: fr.decouvrir.parts.storage.role, comm: fr.decouvrir.parts.storage.comm, example: fr.decouvrir.parts.storage.example, note: fr.decouvrir.parts.storage.note },
    motherboard: { name: fr.decouvrir.parts.motherboard.name, chip: fr.decouvrir.parts.motherboard.chip, tagline: fr.decouvrir.parts.motherboard.tagline, role: fr.decouvrir.parts.motherboard.role, comm: fr.decouvrir.parts.motherboard.comm, example: fr.decouvrir.parts.motherboard.example },
    power: { name: "Alimentation", chip: "Énergie", tagline: "Fournit l'énergie électrique aux composants.", role: "L'alimentation adapte le courant et distribue l'énergie nécessaire au fonctionnement de l'ordinateur.", comm: "Elle alimente la carte mère, qui distribue ensuite l'énergie aux composants.", example: "Sans alimentation stable, les composants ne peuvent pas fonctionner." },
    io: { name: fr.decouvrir.parts.io.name, chip: fr.decouvrir.parts.io.chip, tagline: fr.decouvrir.parts.io.tagline, role: fr.decouvrir.parts.io.role, comm: fr.decouvrir.parts.io.comm, example: fr.decouvrir.parts.io.example }
  },
  anatomy: { hint: "Survolez ou sélectionnez un composant sur le schéma", count: "7 composants reliés par des bus de données", components: "Composants de l'ordinateur", panelLabel: "Détails du composant", idleKicker: "Composants", idleTitle: "Sélectionnez un composant", idleBody: "Cliquez sur un élément du schéma pour afficher son rôle, ses échanges et un exemple concret.", inside: "Détails", cycle: "Cycle d'instruction", cycleHint: "étapes simplifiées", connected: "Connecté à", note: "À retenir", role: "Rôle", comm: "Communication", example: "Exemple" },
  board: { cpuSub: "CALCUL / CONTRÔLE", ramSub: "MÉMOIRE VIVE", gpuSub: "RENDU PARALLÈLE", storageSub: "SSD · HDD", boardSub: "CHIPSET · BUS", powerSub: "12 V · 5 V · 3,3 V", ioSub: "USB · AUDIO · RÉSEAU", ioLabel: "Entrées / sorties" }
};
fr.binaryLab = {
  title: "Langage binaire", status: "Interactif",
  intro: { bits: "Les ordinateurs représentent les informations avec des 0 et des 1. Testez les conversions et l'encodage." },
  tabs: { switches: "Bits", dec2bin: "Décimal → binaire", bin2dec: "Binaire → décimal", text: "Texte", journey: "Circulation" },
  facts: { bit: { t: "Bit", b: fr.binaire.facts[0].b }, byte: { t: "Octet", b: fr.binaire.facts[1].b }, ascii: { t: "ASCII", b: fr.binaire.facts[2].b }, unicode: { t: "Unicode", b: fr.binaire.facts[3].b }, utf8: { t: "UTF-8", b: "UTF-8 encode les caractères Unicode en un ou plusieurs octets." } },
  switches: { title: fr.binaire.switches.title, lead: fr.binaire.switches.lead, example: fr.binaire.switches.example },
  dec2bin: { title: fr.binaire.dec2bin.title, lead: fr.binaire.dec2bin.lead, input: fr.binaire.dec2bin.input, convert: fr.binaire.dec2bin.convert, result: fr.binaire.dec2bin.result, steps: fr.binaire.dec2bin.steps, nonneg: fr.binaire.dec2bin.nonneg, range: fr.binaire.dec2bin.range },
  bin2dec: { title: fr.binaire.bin2dec.title, lead: fr.binaire.bin2dec.lead, input: fr.binaire.bin2dec.input, convert: fr.binaire.bin2dec.convert, result: fr.binaire.bin2dec.result, empty: fr.binaire.bin2dec.empty, invalid: fr.binaire.bin2dec.invalid, length: fr.binaire.bin2dec.length },
  textlab: { title: fr.binaire.text.title, lead: fr.binaire.text.lead, input: fr.binaire.text.input, sample: "Exemples", note: fr.binaire.text.note, char: fr.binaire.text.char, code: fr.binaire.text.code, utf8: "UTF-8", bytes: "octets", binary: fr.binaire.text.bin },
  journeyLead: "Suivez le trajet d'une donnée dans l'ordinateur."
};
fr.followData = {
  title: "Circulation des données", caveat: fr.circulation.caveat,
  controls: { play: "Lancer", pause: "Pause", next: "Étape suivante", previous: "Précédent", restart: "Recommencer", speed: "Vitesse", progress: "Progression", step: "Étape" },
  diagram: { keyboard: "Clavier", processing: "Encodage / Mémoire", graphics: "Affichage", monitor: "Écran", signal: "Le trajet de la touche A." },
  steps: {
    "0": { label: fr.circulation.steps[0].label, title: fr.circulation.steps[0].title, body: fr.circulation.steps[0].body, detail: fr.circulation.steps[0].detail },
    "1": { label: fr.circulation.steps[1].label, title: fr.circulation.steps[1].title, body: fr.circulation.steps[1].body, detail: fr.circulation.steps[1].detail },
    "2": { label: fr.circulation.steps[2].label, title: fr.circulation.steps[2].title, body: fr.circulation.steps[2].body, detail: fr.circulation.steps[2].detail },
    "3": { label: fr.circulation.steps[3].label, title: fr.circulation.steps[3].title, body: fr.circulation.steps[3].body, detail: fr.circulation.steps[3].detail },
    "4": { label: fr.circulation.steps[4].label, title: fr.circulation.steps[4].title, body: fr.circulation.steps[4].body, detail: fr.circulation.steps[4].detail }
  }
};
fr.pixelLab = {
  status: "Interactif", eyebrow: fr.images.eyebrow, title: fr.images.title, lead: fr.images.lead,
  concepts: { title: "Notions clés", pixel: { t: "Pixel", b: fr.images.facts[0].b }, resolution: { t: "Résolution", b: fr.images.facts[1].b }, rgb: { t: "RGB", b: fr.images.facts[2].b }, channels: { t: "Canaux", b: "Rouge, Vert, Bleu composent la couleur d'un pixel." }, bitdepth: { t: "Profondeur", b: fr.images.facts[3].b }, formats: { t: "Formats", b: fr.images.facts[4].b }, compression: { t: "Compression", b: fr.images.facts[5].b } },
  grid: { title: fr.images.lab.title, lead: fr.images.lab.lead, color: fr.images.lab.color, toolPaint: fr.images.lab.paint, toolErase: fr.images.lab.erase, clear: fr.images.lab.clear, zoom: fr.images.lab.zoom, selected: fr.images.lab.selected, none: fr.images.lab.none, pos: fr.images.lab.pos, rgb: fr.images.lab.rgb, hex: fr.images.lab.hex, binary: fr.images.lab.channels },
  res: { title: fr.images.res.title, lead: fr.images.res.lead, compareLabel: "Comparer", note: fr.images.res.note },
  calc: { title: "Taille d'une image (non compressée)", lead: "Estimation simple : largeur × hauteur × 3 octets (RGB 24 bits).", width: "Largeur (px)", height: "Hauteur (px)", formula: "Formule", bytes: "Octets" },
  formats: { title: "Formats et compression", png: { t: "PNG", b: "Compression sans perte, adapté aux graphiques." }, jpeg: { t: "JPEG", b: "Compression avec perte, efficace pour les photos." }, svg: { t: "SVG", b: "Image vectorielle décrite par des formes." }, webp: { t: "WebP", b: "Format moderne, avec ou sans perte." }, raw: { t: "Données brutes", b: "Très volumineuses, proches des pixels non compressés." } },
  upload: { title: "Observer une image", lead: "Chargez une image locale pour l'inspecter (traitement dans votre navigateur).", pick: "Choisir une image", note: "Aucun envoi réseau : le fichier reste sur votre appareil." }
};
fr.videoLab = {
  status: "Interactif", eyebrow: fr.video.eyebrow, title: fr.video.title, lead: fr.video.lead,
  concepts: { title: "Notions clés", frames: { t: "Images", b: fr.video.facts[0].b }, fps: { t: "FPS", b: fr.video.facts[1].b }, resolution: { t: "Résolution", b: fr.video.facts[2].b }, codecs: { t: "Codecs", b: fr.video.facts[4].b }, compression: { t: "Compression", b: fr.video.facts[3].b }, audio: { t: "Audio", b: "Le son est synchronisé avec les images." }, containers: { t: "Conteneur", b: "Le fichier vidéo regroupe vidéo, audio et métadonnées." } },
  sim: { title: fr.video.sim.title, lead: fr.video.sim.lead, fps: fr.video.sim.fps, resolution: fr.video.sim.resolution, duration: fr.video.sim.duration, play: fr.video.sim.play, pause: fr.video.sim.pause, restart: fr.video.sim.restart, frame: fr.video.sim.frame, fpsOut: "FPS", resOut: "Résolution", total: fr.video.sim.total, note: fr.video.sim.note },
  compare: { title: "Comparer la fluidité", low: "Moins d'images/s", high: "Plus d'images/s", body: "La différence vient du nombre d'images affichées chaque seconde." },
  calc: { title: "Taille estimée (débit)", lead: "Estimation simplifiée : taille = débit × durée.", bitrate: "Débit (Mbit/s)", duration: "Durée (s)", formula: (v)=>`Débit ${v.br} Mbit/s × ${v.dur} s = ${v.bits} bits ≈ ${v.mb} Mo (décimal) / ${v.mib} Mio (binaire)`, bits: "Bits", mb: "Taille" },
  pipe: { title: "Du codage à l'affichage", frames: "Images", encoding: "Encodage", compressed: "Compressé", decoding: "Décodage", screen: "Écran", body: "Les images sont encodées/compressées, stockées ou transmises, puis décodées avant affichage." }
};
fr.modules = {
  quiz: {
    title: "Quiz interactif", placeholderTitle: "Quiz interactif", lead: fr.synthese.quiz.intro, placeholderBody: fr.synthese.quiz.intro,
    eyebrow: "ÉVALUATION DES CONNAISSANCES", resultEyebrow: "BILAN DE VOTRE PARCOURS",
    questionCount: "Questions", instantFeedback: "✓", feedbackLabel: "Correction immédiate",
    noTimer: "∞", timeLabel: "À votre rythme", questionLabel: "QUESTION",
    progressLabel: "Progression du quiz",
    levelGreat: "Très bonne maîtrise des notions", levelMid: "Bonne base, quelques notions à consolider",
    levelLow: "Continuez à vous entraîner : chaque étape compte",
    start: fr.synthese.quiz.start, next: fr.synthese.quiz.next, finish: fr.synthese.quiz.finish, restart: fr.synthese.quiz.restart,
    score: fr.synthese.quiz.score, correct: fr.synthese.quiz.correct, incorrect: fr.synthese.quiz.incorrect,
    progress: fr.synthese.quiz.progress, completeTitle: fr.synthese.quiz.completeTitle,
    completeBody: "Vous avez répondu correctement à {score} question(s) sur {total}.",
    choose: fr.synthese.quiz.choose, scope: ["Composants et circulation des données", "Binaire, images et vidéo", "Compréhension globale du parcours"],
    missions: [fr.synthese.quiz.review], questions: fr.synthese.quiz.questions
  }
};
fr.binary = fr.binaire; fr.image = fr.images;

const listeners = new Set();
function lookup(obj, key) { return String(key || '').split('.').reduce((n, s) => (n && typeof n === 'object' ? n[s] : undefined), obj); }
fr.computer.parts.cpu.parts = {
  control: { name: "Unité de contrôle", desc: "Dirige le déroulement des instructions et coordonne les autres éléments." },
  alu: { name: "UAL (unité arithmétique et logique)", desc: "Effectue les calculs et les comparaisons logiques." },
  registers: { name: "Registres", desc: "Très petites mémoires ultra-rapides qui contiennent les données en cours de traitement." }
};

export function t(key, values = {}) {
  let v = lookup(fr, key);
  if (v === undefined && key && !String(key).startsWith('modules.')) v = lookup(fr, 'modules.' + key);
  if (v === undefined) return key;
  if (typeof v === 'function') return v(values || {});
  if (typeof v !== 'string') return v;
  return v.replace(/\{(\w+)\}/g, (_, k) => (values && values[k] != null ? values[k] : `{${k}}`));
}
export function applyTranslations(root = document) {
  if (!root || !root.querySelectorAll) return;
  root.querySelectorAll('[data-i18n]').forEach((el) => { const v = t(el.dataset.i18n); if (typeof v === 'string') el.textContent = v; });
  root.querySelectorAll('[data-i18n-aria-label]').forEach((el) => { const v = t(el.dataset.i18nAriaLabel); if (typeof v === 'string') el.setAttribute('aria-label', v); });
  root.querySelectorAll('[data-i18n-title]').forEach((el) => { const v = t(el.dataset.i18nTitle); if (typeof v === 'string') el.setAttribute('title', v); });
  root.querySelectorAll('[data-i18n-placeholder]').forEach((el) => { const v = t(el.dataset.i18nPlaceholder); if (typeof v === 'string') el.setAttribute('placeholder', v); });
  root.querySelectorAll('[data-i18n-content]').forEach((el) => { const v = t(el.dataset.i18nContent); if (typeof v === 'string') el.setAttribute('content', v); });
  const view = document.body && document.body.dataset ? document.body.dataset.view : null;
  if (!view || view === 'home') document.title = t('meta.title');
}
export function initTranslations() { document.documentElement.lang = 'fr'; document.documentElement.dir = 'ltr'; if (document.documentElement.dataset) document.documentElement.dataset.lang = 'fr'; applyTranslations(); return 'fr'; }
export function getLanguage() { return 'fr'; }
export function setLanguage() { if (typeof document !== 'undefined') { document.documentElement.lang = 'fr'; document.documentElement.dir = 'ltr'; } applyTranslations(); listeners.forEach((fn) => { try { fn('fr'); } catch (e) {} }); return 'fr'; }
export function onLanguageChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export function getSupportedLanguages() { return ['fr']; }
export function dirFor() { return 'ltr'; }

fr.binaryLab.dec2bin.label = fr.binaire.dec2bin.input;
fr.binaryLab.dec2bin.hint = fr.binaire.dec2bin.error;
fr.binaryLab.dec2bin.error = fr.binaire.dec2bin.error;
fr.binaryLab.dec2bin.padded = "Représentation sur 8 bits";
fr.binaryLab.dec2bin.readUp = "Lecture des restes";
fr.binaryLab.dec2bin.remainder = "reste";
fr.binaryLab.dec2bin.stepsTitle = fr.binaire.dec2bin.steps;
fr.binaryLab.bin2dec.label = fr.binaire.bin2dec.input;
fr.binaryLab.bin2dec.hint = fr.binaire.bin2dec.invalid;
fr.binaryLab.text = { title: fr.binaire.text.title, lead: fr.binaire.text.lead, label: fr.binaire.text.input, placeholder: "Ex. : A, Bonjour", noteTitle: "À noter", note: fr.binaire.text.note, empty: fr.binaire.text.empty, col: { char: fr.binaire.text.char, cp: fr.binaire.text.code, enc: "Type", bytes: "Octets", bin: fr.binaire.text.bin } };
fr.binaryLab.text.byteCount = "{n} octet(s)";
fr.pixelLab.grid.selected = "Pixel sélectionné";
fr.pixelLab.calc.kb = "Kio"; fr.pixelLab.calc.mb = "Mio"; fr.pixelLab.calc.note = "Estimation sans compression (RGB 24 bits).";
fr.pixelLab.upload = { title: "Observer une image", lead: "Chargez une image locale pour inspecter des pixels échantillonnés.", pick: "Choisir une image", file: "Fichier", dims: "Dimensions", sample: "Échantillon", none: "Aucune image chargée.", tip: "Le traitement reste dans votre navigateur." };
fr.videoLab.sim.framesTotal = "Images totales"; fr.videoLab.sim.counter = "Compteur d'images";
fr.videoLab.calc.note = "Estimation simplifiée à partir du débit.";
fr.videoLab.comp = { title: "Comparer la fluidité", low: { t: "Peu d'images/s", b: fr.video.sim.noteLow }, high: { t: "Plus d'images/s", b: fr.video.sim.noteHigh } };
Object.assign(fr.videoLab.comp, {
  intra: { t: "Compression intra-image", b: "Chaque image est compressée seule, comme une image fixe, en supprimant les détails peu visibles." },
  inter: { t: "Compression inter-images", b: "On ne mémorise que ce qui change d'une image à l'autre, car beaucoup de zones restent identiques." },
  key: { t: "Images clés", b: "Une image complète est enregistrée régulièrement ; les suivantes décrivent seulement les différences." },
  motion: { t: "Estimation du mouvement", b: "Le codeur repère les zones qui se déplacent et les décrit par un vecteur au lieu de les stocker à nouveau." }
});
fr.videoLab.pipe.cap = "Les images sont encodées, compressées, puis décodées pour l'affichage.";

export const translations = { fr };
