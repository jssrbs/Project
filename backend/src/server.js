const path = require('path');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const { supabaseAdmin, supabaseAnon } = require('./supabase');
const authRoutes = require('./routes/auth');
const analyticsRoutes = require('./routes/analytics');
const educationRoutes = require('./routes/education');
const adminRoutes = require('./routes/admin');
const pagesRoutes = require('./routes/pages');
const studentRoutes = require('./routes/student');
const filesRoutes = require('./routes/files');

const app = express();
const port = Number(process.env.PORT) || 3000;

if (process.env.TRUST_PROXY === 'true' || process.env.VERCEL) app.set('trust proxy', 1);

const allowedOrigins = (process.env.FRONTEND_ORIGIN || 'http://127.0.0.1:5501')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const isProduction = process.env.NODE_ENV === 'production';
const LOCAL_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },

  contentSecurityPolicy: isProduction ? undefined : { useDefaults: true, directives: { 'upgrade-insecure-requests': null } }
}));
app.use(cors({
  origin(origin, callback) {
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    if (!isProduction && LOCAL_ORIGIN.test(origin)) return callback(null, true);
    if (isProduction && allowedOrigins.length === 0) return callback(null, true);
    return callback(new Error(`Origin not allowed by CORS: ${origin}`));
  },
  credentials: true
}));
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

const publicDir = path.join(__dirname, '..', '..');
app.use('/css', express.static(path.join(publicDir, 'css')));
app.use('/js', express.static(path.join(publicDir, 'js')));
app.use('/assets', express.static(path.join(publicDir, 'assets')));

app.get('/favicon.svg', (_req, res) => {
  res.sendFile(path.join(publicDir, 'assets', 'favicon.svg'));
});

app.get('/robots.txt', (_req, res) => {
  res.type('text/plain').sendFile(path.join(publicDir, 'robots.txt'));
});

app.get('/sitemap.xml', (_req, res) => {
  res.type('application/xml').sendFile(path.join(publicDir, 'sitemap.xml'));
});

app.get('/', (_req, res) => {
  res.sendFile(path.join(publicDir, 'index.html'));
});

app.get('/admin', (_req, res) => {
  res.sendFile(path.join(publicDir, 'admin.html'));
});

app.get('/profile', (_req, res) => {
  res.sendFile(path.join(publicDir, 'profile.html'));
});

app.get('/leaderboard', (_req, res) => {
  res.sendFile(path.join(publicDir, 'leaderboard.html'));
});

app.get('/courses', (_req, res) => {
  res.sendFile(path.join(publicDir, 'courses.html'));
});

app.get('/course', (_req, res) => {
  res.sendFile(path.join(publicDir, 'course.html'));
});

app.get('/quiz', (_req, res) => {
  res.sendFile(path.join(publicDir, 'quiz.html'));
});

app.get('/api/health', async (_req, res) => {
  res.json({
    ok: true,
    service: 'inside-the-computer-api',
    database: 'supabase'
  });
});

app.use('/api', async (req, res, next) => {
  next();
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { ok: false, code: 'RATE_LIMITED', error: 'Too many attempts. Please try again later.' }
});
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);

app.use('/api/auth', authRoutes);
app.use('/api', educationRoutes);
app.use('/api', analyticsRoutes);
app.use('/api/pages', pagesRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', studentRoutes);
app.use('/api/files', filesRoutes);

app.use('/api', (_req, res) => {
  res.status(404).json({ ok: false, code: 'NOT_FOUND', error: 'Route API inconnue.' });
});

app.get('*', (_req, res) => {
  res.sendFile(path.join(publicDir, 'index.html'));
});

app.use((error, _req, res, _next) => {
  console.error(error.message);

  const status = error.message.includes('CORS') ? 403 : 500;
  res.status(status).json({
    error: status === 403 ? 'Origin not allowed.' : 'Internal server error.'
  });
});

let server;
let shuttingDown = false;

function listen() {
  return new Promise((resolve, reject) => {
    server = app.listen(port, () => {
      server.removeListener('error', reject);
      resolve();
    });
    server.once('error', reject);
  });
}

function portInUseHelp(error) {
  if (error && error.code === 'EADDRINUSE') {
    return [
      `Port ${port} is already in use.`,
      'Another copy of this API (or another app) is still running.',
      'Stop it with:  powershell -Command "Get-NetTCPConnection -LocalPort ' + port + ' -State Listen | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }"',
      'Or run this API on another port:  set PORT=3001 && npm run dev'
    ].join('\n');
  }
  return null;
}

async function start() {
  try {
    await listen();
  } catch (error) {
    const help = portInUseHelp(error);
    if (help) throw new Error(help);
    throw error;
  }

  console.log(`Inside the Computer API listening on http://localhost:${port}`);
}

async function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;

  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  process.exit(code);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

module.exports = app;

if (require.main === module) {
  start().catch((error) => {
    console.error('\nStartup failed:\n' + error.message + '\n');
    process.exit(1);
  });
}