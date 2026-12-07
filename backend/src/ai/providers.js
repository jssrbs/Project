// AI provider chain.
//
// The tutor is grounded in the site + admin documents, but the writing model is
// pluggable. Any OpenAI-compatible free provider works, so the site can run at
// zero cost:
//   - Google AI Studio / Gemini (free tier)
//   - Groq (free tier, very fast)
//   - OpenRouter (models tagged ":free")
//   - any custom OpenAI-compatible endpoint (AI_API_KEY + AI_BASE_URL)
//
// Providers are tried in order; the first one that answers is used. If none is
// configured, or all of them fail, the route falls back to the offline French
// tutor (see ../ai/fallback.js).

const OpenAI = require('openai');

const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/openai/';
const GEMINI_DEFAULT_MODEL = 'gemini-2.5-flash';
const GROQ_BASE_URL = 'https://api.groq.com/openai/v1';
const GROQ_DEFAULT_MODEL = 'llama-3.3-70b-versatile';
const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';
const OPENROUTER_DEFAULT_MODEL = 'meta-llama/llama-3.3-70b-instruct:free';
const OPENAI_DEFAULT_MODEL = 'gpt-4o-mini';

function env(name) {
  return String(process.env[name] || '').trim();
}

function explicitProvider() {
  const value = env('AI_PROVIDER').toLowerCase();
  return ['gemini', 'groq', 'openrouter', 'openai', 'custom'].includes(value) ? value : '';
}

/**
 * All usable providers, in the order they should be tried.
 * @returns {Array<{id:string,key:string,baseURL:string,model:string}>}
 */
function listProviders() {
  const explicit = explicitProvider();
  const genericKey = env('AI_API_KEY');
  const genericBase = env('AI_BASE_URL');
  const genericModel = env('AI_MODEL');

  const geminiKey = env('GEMINI_API_KEY')
    || (explicit === 'gemini' || genericKey.startsWith('AIza') ? genericKey : '');
  const customKey = genericBase ? genericKey : '';

  const configs = {
    gemini: geminiKey ? {
      id: 'gemini',
      key: geminiKey,
      baseURL: explicit === 'gemini' && genericBase ? genericBase : GEMINI_BASE_URL,
      model: genericModel || GEMINI_DEFAULT_MODEL
    } : null,
    groq: env('GROQ_API_KEY') ? {
      id: 'groq',
      key: env('GROQ_API_KEY'),
      baseURL: GROQ_BASE_URL,
      model: genericModel || GROQ_DEFAULT_MODEL
    } : null,
    openrouter: env('OPENROUTER_API_KEY') ? {
      id: 'openrouter',
      key: env('OPENROUTER_API_KEY'),
      baseURL: OPENROUTER_BASE_URL,
      model: genericModel || OPENROUTER_DEFAULT_MODEL
    } : null,
    openai: env('OPENAI_API_KEY') ? {
      id: 'openai',
      key: env('OPENAI_API_KEY'),
      baseURL: '',
      model: genericModel || OPENAI_DEFAULT_MODEL
    } : null,
    custom: customKey ? {
      id: 'custom',
      key: customKey,
      baseURL: genericBase,
      model: genericModel || OPENAI_DEFAULT_MODEL
    } : null
  };

  const order = ['gemini', 'groq', 'openrouter', 'openai', 'custom'];
  if (explicit) {
    order.splice(order.indexOf(explicit), 1);
    order.unshift(explicit);
  }

  const seen = new Set();
  const providers = [];
  for (const id of order) {
    const config = configs[id];
    if (!config) continue;
    const signature = `${config.baseURL}|${config.key}`;
    if (seen.has(signature)) continue;
    seen.add(signature);
    providers.push(config);
  }
  return providers;
}

function createClient(provider) {
  const timeout = Number.parseInt(process.env.AI_TIMEOUT_MS, 10);
  return new OpenAI({
    apiKey: provider.key,
    ...(provider.baseURL ? { baseURL: provider.baseURL } : {}),
    timeout: Number.isFinite(timeout) && timeout > 0 ? timeout : 30000,
    maxRetries: 0
  });
}

function isAiConfigured() {
  return listProviders().length > 0;
}

function providerIds() {
  return listProviders().map((provider) => provider.id);
}

// Backwards-compatible helpers used elsewhere.
function readProvider() {
  const providers = listProviders();
  return providers.length ? providers[0].id : (explicitProvider() || 'openai');
}

function getModel() {
  const providers = listProviders();
  return providers.length ? providers[0].model : (env('AI_MODEL') || OPENAI_DEFAULT_MODEL);
}

module.exports = {
  GEMINI_BASE_URL,
  GEMINI_DEFAULT_MODEL,
  OPENAI_DEFAULT_MODEL,
  listProviders,
  createClient,
  isAiConfigured,
  providerIds,
  readProvider,
  getModel
};
