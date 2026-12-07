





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
  
  
  if (!configuredBase && typeof window !== 'undefined') {
    var loc = window.location;
    var isLocalHost = loc.hostname === 'localhost' || loc.hostname === '127.0.0.1';
    if (isLocalHost && loc.port && loc.port !== '3000') {
      configuredBase = loc.protocol + '//' + loc.hostname + ':3000';
    }
  }
  window.INSIDE_API_BASE = String(configuredBase || window.location.origin || '').replace(/\/$/, '');
})();
