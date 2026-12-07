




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
