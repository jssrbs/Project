const express = require('express');
const rateLimit = require('express-rate-limit');
const OpenAI = require('openai');
const { buildSystemPrompt, buildGroundedPrompt } = require('../ai/knowledge');
const { answerLocally } = require('../ai/fallback');
const { retrieveContext, countIndexedDocuments } = require('../ai/retrieval');
const {
  readProvider,
  getApiKey,
  getModel,
  getBaseURL,
  isAiConfigured
} = require('../ai/config');

const router = express.Router();

const MAX_MESSAGES = 12;
const MAX_MESSAGE_CHARS = 1500;
const MAX_TOTAL_CHARS = 8000;
const ALLOWED_ROLES = new Set(['user', 'assistant']);

const DEFAULT_MAX_REQUESTS = 10;

function errorJson(res, status, code, message) {
  return res.status(status).json({ ok: false, code, error: message });
}

function readPositiveInt(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}


const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: readPositiveInt(process.env.AI_MAX_REQUESTS_PER_MINUTE, DEFAULT_MAX_REQUESTS),
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_req, res) => errorJson(
    res,
    429,
    'AI_RATE_LIMITED',
    'Trop de questions envoyées. Patientez une minute avant de réessayer.'
  )
});


let client;
let clientSignature = '';

function getClient() {
  const apiKey = getApiKey();
  if (!apiKey) return null;

  const baseURL = getBaseURL();
  const provider = readProvider();
  const timeout = readPositiveInt(process.env.AI_TIMEOUT_MS, 30000);
  const signature = `${provider}|${apiKey.slice(-6)}|${baseURL}|${timeout}`;

  if (!client || clientSignature !== signature) {
    client = new OpenAI({
      apiKey,
      ...(baseURL ? { baseURL } : {}),
      timeout,
      maxRetries: 1
    });
    clientSignature = signature;
  }

  return client;
}


function normalizeMessages(input) {
  if (!Array.isArray(input) || input.length === 0) {
    return { error: 'Le champ « messages » doit être un tableau non vide.' };
  }
  if (input.length > MAX_MESSAGES) {
    return { error: `Trop de messages dans l'historique (maximum ${MAX_MESSAGES}).` };
  }

  const messages = [];
  let totalChars = 0;

  for (const raw of input) {
    if (!raw || typeof raw !== 'object') {
      return { error: 'Chaque message doit être un objet { role, content }.' };
    }
    const role = String(raw.role || '').trim();
    if (!ALLOWED_ROLES.has(role)) {
      return { error: 'Le rôle d\'un message doit être « user » ou « assistant ».' };
    }
    if (typeof raw.content !== 'string') {
      return { error: 'Le contenu d\'un message doit être du texte.' };
    }
    const content = raw.content.trim();
    if (!content) {
      return { error: 'Un message ne peut pas être vide.' };
    }
    if (content.length > MAX_MESSAGE_CHARS) {
      return { error: `Chaque message est limité à ${MAX_MESSAGE_CHARS} caractères.` };
    }
    totalChars += content.length;
    if (totalChars > MAX_TOTAL_CHARS) {
      return { error: `La conversation est trop longue (maximum ${MAX_TOTAL_CHARS} caractères).` };
    }
    messages.push({ role, content });
  }

  if (messages[messages.length - 1].role !== 'user') {
    return { error: 'Le dernier message doit venir de l\'étudiant.' };
  }

  return { messages };
}


router.get('/status', async (req, res) => {
  const configured = isAiConfigured();
  const payload = {
    ok: true,
    configured,
    provider: readProvider(),
    model: getModel(),
    // "live" = provider reachable, "local" = built-in French fallback.
    mode: configured ? 'live' : 'local',
    fallback: true,
    documents: await countIndexedDocuments(),
    grounding: 'site+admin-documents'
  };

  if (req.query.probe !== '1') return res.json(payload);

  if (!configured) return res.json({ ...payload, reachable: false, probe: 'no_key' });

  try {
    const openai = getClient();
    await openai.chat.completions.create({
      model: getModel(),
      max_tokens: 1,
      messages: [{ role: 'user', content: 'ping' }]
    });
    return res.json({ ...payload, reachable: true, probe: 'ok' });
  } catch (error) {
    console.error('[AI] probe échouée:', error && error.name, '-', error && error.message);
    return res.json({
      ...payload,
      mode: 'local',
      reachable: false,
      probe: error && error.status ? `http_${error.status}` : (error && error.name) || 'error'
    });
  }
});

router.post('/chat', aiLimiter, async (req, res) => {
  const body = req.body || {};

  const validation = normalizeMessages(body.messages);
  if (validation.error) {
    return errorJson(res, 400, 'AI_INVALID_REQUEST', validation.error);
  }

  const messages = validation.messages;
  const language = 'fr';
  const apiKey = getApiKey();

  // Retrieve the only sources the tutor is allowed to use.
  let context = { excerpts: [], documents: 0 };
  try {
    context = await retrieveContext(messages);
  } catch (error) {
    console.error('[AI] retrieval:', error && error.message);
  }

  // No key, or an unusable key: answer offline so the tutor always works.
  if (!apiKey) {
    return res.json({
      ok: true,
      reply: answerLocally(messages, context),
      language,
      mode: 'local',
      sources: context.excerpts.map((excerpt) => excerpt.title)
    });
  }

  const model = getModel();

  try {
    const openai = getClient();
    const completion = await openai.chat.completions.create({
      model,
      temperature: 0.15,
      max_tokens: 800,
      messages: [
        { role: 'system', content: buildGroundedPrompt(context.excerpts) },
        ...messages
      ]
    });

    const reply = completion.choices?.[0]?.message?.content?.trim();
    if (!reply) {
      return errorJson(res, 502, 'AI_EMPTY_RESPONSE', 'L\'assistant n\'a renvoyé aucune réponse. Réessayez.');
    }

    return res.json({
      ok: true,
      reply,
      language,
      mode: 'live',
      sources: context.excerpts.map((excerpt) => excerpt.title),
      model: completion.model || model
    });
  } catch (error) {
    console.error('[AI] erreur:', error && error.name, '-', error && error.message);

    const errorName = error && error.name;
    const errorMessage = String(error && error.message ? error.message : '');

    // Any provider failure (revoked key, quota, outage, timeout) silently
    // degrades to the built-in French tutor. Students never see a key error.
    const reason = errorName === 'APIConnectionTimeoutError' || errorName === 'AbortError' || /timed out/i.test(errorMessage)
      ? 'timeout'
      : (error && error.status ? `http_${error.status}` : 'unavailable');

    console.warn(`[AI] repli local (${reason}).`);
    return res.json({
      ok: true,
      reply: answerLocally(messages, context),
      language,
      mode: 'local',
      sources: context.excerpts.map((excerpt) => excerpt.title),
      reason
    });
  }
});

module.exports = router;
