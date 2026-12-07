// Database access shim.
//
// Historically this module returned a MongoDB database handle. The application
// is now fully backed by Supabase/Postgres. Route files import getDatabase() and
// use the Supabase query builder (db.from('table')...).
const { supabaseAdmin, supabaseAnon, isConfigured, assertConfigured } = require('./supabase');

function getDatabase() {
  return assertConfigured();
}

function isDatabaseConnected() {
  return Boolean(supabaseAdmin);
}

async function connectDatabase() {
  return getDatabase();
}

async function ensureDatabase() {
  return getDatabase();
}

async function closeDatabase() {
  // Supabase manages connections internally.
}

module.exports = {
  connectDatabase,
  ensureDatabase,
  isDatabaseConnected,
  getDatabase,
  closeDatabase,
  supabaseAdmin,
  supabaseAnon,
  isConfigured,
  isDatabaseConfigured: isConfigured
};
