// Create (or promote) the first administrator account.
//
// Usage:
//   ADMIN_SETUP_EMAIL=you@example.com ADMIN_SETUP_PASSWORD=secret npm run setup:admin
//
// or pass the values as positional arguments:
//   node backend/src/setup-admin.js you@example.com secret
//
// The account is stored in the Supabase `users` table with role = 'admin'.
// Re-running the script is safe: an existing email is promoted to admin and
// its password is reset to the supplied value.

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const bcrypt = require('bcrypt');
const { getDatabase } = require('./db');
const { isConfigured } = require('./supabase');

const SALT_ROUNDS = 12;

async function main() {
  if (!isConfigured) {
    console.error('Supabase is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in backend/.env.');
    process.exitCode = 1;
    return;
  }

  const [argEmail, argPassword] = process.argv.slice(2);
  const email = String(process.env.ADMIN_SETUP_EMAIL || argEmail || '').trim().toLowerCase();
  const password = String(process.env.ADMIN_SETUP_PASSWORD || argPassword || '');

  if (!email || !password) {
    console.error('Missing credentials. Set ADMIN_SETUP_EMAIL and ADMIN_SETUP_PASSWORD, or pass email and password as arguments.');
    process.exitCode = 1;
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error('Invalid email format.');
    process.exitCode = 1;
    return;
  }
  if (password.length < 8) {
    console.error('Password must be at least 8 characters.');
    process.exitCode = 1;
    return;
  }

  const db = getDatabase();
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  const { data: existing, error: lookupError } = await db
    .from('users')
    .select('id, email')
    .eq('email', email)
    .maybeSingle();
  if (lookupError) throw lookupError;

  if (existing) {
    const { error } = await db
      .from('users')
      .update({
        role: 'admin',
        suspended: false,
        password_hash: passwordHash,
        updated_at: new Date().toISOString()
      })
      .eq('id', existing.id);
    if (error) throw error;
    console.log(`Promoted existing account ${email} to administrator (password reset).`);
    return;
  }

  const { error } = await db.from('users').insert({
    email,
    password_hash: passwordHash,
    name: email.split('@')[0],
    lang: 'fr',
    role: 'admin',
    suspended: false,
    avatar_url: '',
    xp: 0,
    level: 1,
    average_quiz_percentage: 0,
    stats: { quizAttempts: 0, quizzesCompleted: 0, coursesCompleted: 0, averageQuizPercentage: 0 },
    settings: { theme: 'light', notifications: true }
  });
  if (error) throw error;

  console.log(`Created administrator account ${email}.`);
}

main().catch((error) => {
  console.error('Failed to set up administrator:', error.message || error);
  process.exitCode = 1;
});
