# Setup — Inside the Computer

This project is a static frontend plus an Express API backed by Supabase (Postgres + Storage).

## 1. Database schema (required)

1. Open your Supabase project → **SQL Editor** → **New query**.
2. Paste the contents of [`supabase-migration.sql`](supabase-migration.sql) and run it.

The script recreates the application tables, enables Row Level Security, adds public read
policies for published content, seeds default gamification settings, and creates the public
`uploads` storage bucket.

> ⚠️ It drops and recreates the application tables. The previous Mongo-compatibility schema
> never worked with the backend, so there is normally no data to preserve. Back up first if
> you have real data.

## 2. Environment

Copy `backend/.env.example` to `backend/.env` and fill in:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server-side only — never expose in the browser)
- `JWT_SECRET` — a long random string in production (e.g. `openssl rand -hex 32`)

## 3. Install

```bash
npm install
```

## 4. Create the first administrator

```bash
# macOS / Linux
ADMIN_SETUP_EMAIL=you@example.com ADMIN_SETUP_PASSWORD=your-password npm run setup:admin

# Windows (PowerShell)
$env:ADMIN_SETUP_EMAIL='you@example.com'; $env:ADMIN_SETUP_PASSWORD='your-password'; npm run setup:admin
```

Or pass them directly:

```bash
node backend/src/setup-admin.js you@example.com your-password
```

Re-running promotes/resets an existing account to administrator. Sign in at `/admin`.

## 5. Run

```bash
npm start        # http://localhost:3000
npm run dev      # auto-reload
```

## Deploying to Vercel

Add `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `JWT_SECRET` and
`FRONTEND_ORIGIN` to the project's environment variables. `vercel.json` rewrites the app
entry points (`/courses`, `/course`, `/quiz`, `/admin`, `/profile`, `/leaderboard`).
