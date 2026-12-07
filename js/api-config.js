// API base URL configuration.
// Priority:
// 1. window.INSIDE_API_BASE (inline override set before modules load)
// 2. data-api-base attribute on the <html> element (set at deploy time)
// 3. <meta name="api-base" content="..."> tag
// 4. Same-origin relative path "" (backend on same domain/Vercel function)
(function () {
  var configuredBase = '';
  if (typeof window !== 'undefined' && window.INSIDE_API_BASE) {
    configuredBase = window.INSIDE_API_BASE;
  } else if (typeof document !== 'undefined' && document.documentElement) {
    var attr = document.documentElement.getAttribute('data-api-base');
    if (attr) configuredBase = attr;
    if (!configuredBase) {
      var meta = document.querySelector('meta[name="api-base"]');
      if (meta && meta.getAttribute('content')) configuredBase = meta.getAttribute('content');
    }
  }
  // Local development: when the page is served by a static dev server (Live Server on :5500,
  // etc.) the API is the Express app on port 3000.
  if (!configuredBase && typeof window !== 'undefined') {
    var loc = window.location;
    var isLocalHost = loc.hostname === 'localhost' || loc.hostname === '127.0.0.1';
    if (isLocalHost && loc.port && loc.port !== '3000') {
      configuredBase = loc.protocol + '//' + loc.hostname + ':3000';
    }
  }
  window.INSIDE_API_BASE = String(configuredBase || window.location.origin || '').replace(/\/$/, '');
})();
