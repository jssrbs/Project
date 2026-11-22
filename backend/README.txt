BACKEND — INSIDE THE COMPUTER
=============================

Stack : Node.js, Express, MongoDB Node.js Driver, SDK OpenAI (utilisé aussi
pour Gemini via son endpoint compatible OpenAI), express-rate-limit.

Fournisseurs IA : Gemini (par défaut) ou OpenAI.
- Gemini : AI_PROVIDER=gemini, GEMINI_API_KEY=..., AI_MODEL=gemini-2.5-flash
- OpenAI : AI_PROVIDER=openai, AI_API_KEY=..., AI_MODEL=gpt-4o-mini

Routes disponibles :
GET  /api/health
GET  /api/ai/status
POST /api/events
POST /api/quiz-results
POST /api/ai/chat

Collections MongoDB :
learning_events
quiz_results

L'assistant IA ne stocke pas les conversations dans MongoDB.
L'historique reste dans sessionStorage côté navigateur.

Démarrage :
1. cd backend
2. npm install
3. Copier .env.example vers .env
4. Configurer MONGODB_URI dans .env
5. Ajouter AI_PROVIDER et GEMINI_API_KEY (ou AI_API_KEY pour OpenAI)
6. npm run dev

Le serveur doit afficher :
  MongoDB connected: InsideComputer
  Inside the Computer API listening on http://localhost:3000

Si MongoDB est indisponible, le serveur démarre quand même en mode dégradé :
l'IA et /api/health restent disponibles, les routes analytics répondent 503
jusqu'à la reconnexion automatique.

Vérification :
  http://localhost:3000/api/health
  http://localhost:3000/api/ai/status

DÉPANNAGE
---------
"Port 3000 is already in use"
  Un ancien serveur tourne encore. Le libérer :
  powershell -Command "Get-NetTCPConnection -LocalPort 3000 -State Listen | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }"
  Ou utiliser un autre port : set PORT=3001 && npm run dev

"Could not reach MongoDB" / "Server selection timed out"
  Votre IP publique n'est pas autorisée dans Atlas.
  Atlas > Network Access > Add IP Address > Add Current IP Address.

"Cannot resolve the MongoDB host" / querySrv ECONNREFUSED
  Le réseau bloque les requêtes DNS SRV. Changez de DNS (8.8.8.8) ou utilisez
  la chaîne "mongodb://" classique (Atlas > Connect > Drivers > Node.js,
  option sans SRV).

"tlsv1 alert internal error" / erreur TLS
  Coupure temporaire du handshake TLS (VPN, pare-feu ou proxy). Réessayer,
  désactiver le VPN ou changer de réseau.

"MongoDB authentication failed"
  Vérifiez l'utilisateur / mot de passe dans .env. Les caractères spéciaux
  du mot de passe doivent être encodés en pourcentage (%40 pour @, etc.).

Assistant IA :
- "Impossible de joindre le serveur" (frontend) : le backend n'écoute pas,
  ou l'origine du site est refusée par CORS. En développement, les origines
  localhost / 127.0.0.1 sur n'importe quel port sont acceptées. En production,
  ajouter l'origine exacte dans FRONTEND_ORIGIN et redémarrer.
- "AI_NOT_CONFIGURED" : aucune clé (GEMINI_API_KEY ou AI_API_KEY) dans .env.
- "AI_AUTH_ERROR" : clé invalide ou révoquée (Gemini ou OpenAI).
- "AI_MODEL_ERROR" : AI_MODEL inconnu (Gemini : gemini-2.5-flash,
  OpenAI : gpt-4o-mini).
- "AI_RATE_LIMITED" : limite AI_MAX_REQUESTS_PER_MINUTE atteinte.
- "AI_TIMEOUT" : réponse trop lente (augmenter AI_TIMEOUT_MS si nécessaire).

Le frontend local utilise js/api-config.js.
Ne jamais publier .env, les identifiants MongoDB ou la clé API IA.
