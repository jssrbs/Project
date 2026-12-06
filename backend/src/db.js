const { supabaseAdmin, supabaseAnon } = require('./supabase');

function getDatabase() {
  return supabaseAdmin;
}

function isDatabaseConnected() {
  return true;
}

async function connectDatabase() {
  return supabaseAdmin;
}

async function ensureDatabase() {
  return supabaseAdmin;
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
  supabaseAnon
};