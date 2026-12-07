// Backend Supabase client configuration.
//
// The API server owns all database access. It uses the service_role (secret)
// key, which bypasses Row Level Security, so it must never be exposed to the
// browser. The anon client is provided for read-only, RLS-protected queries.

const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = (process.env.SUPABASE_URL || '').trim().replace(/\/$/, '');
const supabaseServiceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
const supabaseAnonKey = (process.env.SUPABASE_ANON_KEY || '').trim();

const isConfigured = Boolean(supabaseUrl && supabaseServiceKey);

if (!isConfigured) {
  console.warn(
    '[supabase] SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required. ' +
    'Copy backend/.env.example to backend/.env and fill in your project keys.'
  );
}

const clientOptions = {
  auth: { autoRefreshToken: false, persistSession: false },
  global: { headers: { 'X-Client-Info': 'inside-the-computer-api' } }
};

// Service-role client: full access, server side only.
// createClient() throws when the URL is invalid, so fall back to a harmless
// placeholder to keep the process bootable while surfacing clear errors at
// request time (see assertConfigured below).
function createSafeClient(key) {
  if (!supabaseUrl || !key) return null;
  try {
    return createClient(supabaseUrl, key, clientOptions);
  } catch (error) {
    console.error('[supabase] Could not create client:', error.message);
    return null;
  }
}

const supabaseAdmin = createSafeClient(supabaseServiceKey);
const supabaseAnon = createSafeClient(supabaseAnonKey);

function assertConfigured() {
  if (!supabaseAdmin) {
    throw new Error('Supabase is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in backend/.env.');
  }
  return supabaseAdmin;
}

module.exports = {
  supabaseAdmin,
  supabaseAnon,
  isConfigured,
  assertConfigured,
  SUPABASE_URL: supabaseUrl
};
