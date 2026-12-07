// Vercel serverless function wrapping the Express app.
// Handles all /api/* routes on the same domain as the frontend static site.
const app = require('../backend/src/server.js');
module.exports = app;
