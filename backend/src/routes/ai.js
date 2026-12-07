const express = require('express');
const rateLimit = require('express-rate-limit');
const { buildGroundedPrompt } = require('../ai/knowledge');
const { answerLocally } = require('../ai/fallback');
const { retrieveContext, countIndexedDocuments } = require('../ai/retrieval');
const {
  listProviders,
  createClient,
  isAiConfigured,
  providerIds,
  readProvider,
  getModel
} = require('../ai/providers');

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


const clients = new Map();

function getClient(provider) {
  const signature = `${provider.id}|${provider.key.slice(-6)}|${provider.baseURL}|${provider.model}`;
  if (!clients.has(signature)) {
    clients.set(signature, createClient(provider));
  }
  return clients.get(signature);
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
    providers: providerIds(),
    // "live" = at least one provider configured, "local" = offline French tutor.
    mode: configured ? 'live' : 'local',
    fallback: true,
    documents: await countIndexedDocuments(),
    grounding: 'site+admin-documents'
  };

  if (req.query.probe !== '1') return res.json(payload);

  if (!configured) return res.json({ ...payload, reachable: false, probe: 'no_key' });

  const failures = [];
  for (const provider of listProviders()) {
    try {
      const openai = getClient(provider);
      await openai.chat.completions.create({
        model: provider.model,
        max_tokens: 1,
        messages: [{ role: 'user', content: 'ping' }]
      });
      return res.json({ ...payload, reachable: true, probe: 'ok', activeProvider: provider.id });
    } catch (error) {
      console.error('[AI] probe échouée:', provider.id, '-', error && error.message);
      failures.push({
        provider: provider.id,
        probe: error && error.status ? `http_${error.status}` : (error && error.name) || 'error'
      });
    }
  }

  return res.json({
    ...payload,
    mode: 'local',
    reachable: false,
    probe: failures[0] ? failures[0].probe : 'error',
    failures
  });
});

router.post('/chat', aiLimiter, async (req, res) => {
  const body = req.body || {};

  const validation = normalizeMessages(body.messages);
  if (validation.error) {
    return errorJson(res, 400, 'AI_INVALID_REQUEST', validation.error);
  }

  const messages = validation.messages;
  const language = 'fr';
  const providers = listProviders();

  // Retrieve the only sources the tutor is allowed to use.
  const courseSlug = typeof body.courseSlug === 'string' ? body.courseSlug.trim() : '';
  let context = { excerpts: [], documents: 0, scope: [] };
  try {
    context = await retrieveContext(messages, { courseSlug });
  } catch (error) {
    console.error('[AI] retrieval:', error && error.message);
  }

  const sources = [...new Set(context.excerpts.map((excerpt) => excerpt.title))];
  const localAnswer = (reason) => res.json({
    ok: true,
    reply: answerLocally(messages, context),
    language,
    mode: 'local',
    sources,
    ...(reason ? { reason } : {})
  });

  // No key at all: answer offline so the tutor always works.
  if (!providers.length) return localAnswer();

  let lastError = null;
  let lastEmpty = false;

  for (const provider of providers) {
    try {
      const openai = getClient(provider);
      const completion = await openai.chat.completions.create({
        model: provider.model,
        temperature: 0.15,
        max_tokens: 800,
        messages: [
          { role: 'system', content: buildGroundedPrompt(context.excerpts) },
          ...messages
        ]
      });

      const reply = completion.choices?.[0]?.message?.content?.trim();
      if (!reply) {
        lastEmpty = true;
        continue;
      }

      return res.json({
        ok: true,
        reply,
        language,
        mode: 'live',
        provider: provider.id,
        sources,
        model: completion.model || provider.model
      });
    } catch (error) {
      lastError = error;
      console.warn(`[AI] ${provider.id} indisponible:`, error && error.name, '-', error && error.message);
    }
  }

  // Every provider failed (revoked key, quota, outage): silently degrade to the
  // built-in French tutor. Students never see a provider error.
  const errorName = lastError && lastError.name;
  const errorMessage = String(lastError && lastError.message ? lastError.message : '');
  const reason = lastEmpty ? 'empty_response'
    : errorName === 'APIConnectionTimeoutError' || errorName === 'AbortError' || /timed out/i.test(errorMessage)
      ? 'timeout'
      : (lastError && lastError.status ? `http_${lastError.status}` : 'unavailable');

  console.warn(`[AI] repli local (${reason}).`);
  return localAnswer(reason);
});

module.exports = router;
