// Backwards-compatible shim over ../ai/providers.
// New code should require '../ai/providers' directly.

const providers = require('./providers');

function firstProvider() {
  const list = providers.listProviders();
  return list.length ? list[0] : null;
}

function getApiKey() {
  const provider = firstProvider();
  return provider ? provider.key : '';
}

function getBaseURL() {
  const provider = firstProvider();
  return provider ? provider.baseURL : '';
}

module.exports = {
  ...providers,
  getApiKey,
  getBaseURL
};
