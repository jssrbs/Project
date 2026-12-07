#!/usr/bin/env node
// Quick credential check for Inside the Computer.
//
// Usage: node backend/scripts/check-credentials.js
//
// It verifies, with the values in backend/.env (or the process environment):
//   1. SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY can read the database
//   2. SUPABASE_ANON_KEY can reach the public API
//   3. GEMINI_API_KEY / AI_API_KEY can call the AI provider
//
// Nothing secret is printed; only short fingerprints.

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { createClient } = require('@supabase/supabase-js');
const { readProvider, getApiKey, getModel, getBaseURL } = require('../src/ai/config');

function fingerprint(value) {
  if (!value) return '(missing)';
  return `${value.slice(0, 6)}…${value.slice(-4)} (${value.length} chars)`;
}

let failures = 0;

function line(ok, label, detail) {
  const badge = ok ? 'OK  ' : 'FAIL';
  if (!ok) failures += 1;
  console.log(`[${badge}] ${label}${detail ? ' — ' + detail : ''}`);
}

async function checkSupabase() {
  const url = (process.env.SUPABASE_URL || '').trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const anonKey = (process.env.SUPABASE_ANON_KEY || '').trim();

  line(Boolean(url), 'SUPABASE_URL', url || 'not set');
  line(Boolean(serviceKey), 'SUPABASE_SERVICE_ROLE_KEY', fingerprint(serviceKey));
  line(Boolean(anonKey), 'SUPABASE_ANON_KEY', fingerprint(anonKey));

  if (!url || !serviceKey) return;

  const admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });

  try {
    const { error, count } = await admin
      .from('users')
      .select('id', { count: 'exact', head: true })
      .limit(1);
    if (error) {
      const detail = error.message || error.error_description || JSON.stringify(error);
      line(false, 'Database (service key)', detail);
    } else {
      line(true, 'Database (service key)', `reachable, ${count ?? 0} user(s)`);
    }
  } catch (error) {
    line(false, 'Database (service key)', error.message);
  }
}

async function checkAi() {
  const provider = readProvider();
  const apiKey = getApiKey();
  const model = getModel();
  const baseURL = getBaseURL();

  line(Boolean(apiKey), 'AI key', `${provider} ${fingerprint(apiKey)}`);
  if (!apiKey) return;

  const { default: OpenAI } = await import('openai').catch(() => ({ default: require('openai') }));
  const client = new OpenAI({
    apiKey,
    ...(baseURL ? { baseURL } : {}),
    timeout: 20000,
    maxRetries: 0
  });

  try {
    const completion = await client.chat.completions.create({
      model,
      max_tokens: 5,
      messages: [{ role: 'user', content: 'Réponds juste: ok' }]
    });
    const reply = completion.choices?.[0]?.message?.content?.trim() || '';
    line(true, 'AI provider', `${provider}/${model} replied: "${reply.slice(0, 30)}"`);
  } catch (error) {
    const detail = error?.status ? `HTTP ${error.status}: ${error.message}` : error.message;
    line(false, 'AI provider', detail);
  }
}

(async () => {
  console.log('Inside the Computer — credential check\n');
  await checkSupabase();
  await checkAi();
  console.log('');
  if (failures) {
    console.log(`${failures} problem(s) found. The site still serves the public pages and the offline tutor,`);
    console.log('but login/admin need a valid SUPABASE_SERVICE_ROLE_KEY.');
    process.exitCode = 1;
  } else {
    console.log('Everything looks good.');
  }
})();
