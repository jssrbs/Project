-- =====================================================
-- Inside the Computer — Supabase schema
-- =====================================================
-- Run this file once in: Supabase Dashboard > SQL Editor > New query.
--
-- IMPORTANT: This script resets the application tables (it drops and recreates
-- them). The previous "MongoDB compatibility" schema never worked with the
-- backend, so there is no usable data to preserve. If you already store data
-- here, back it up before running this file.
--
-- The backend talks to Supabase with the service_role key (it bypasses RLS),
-- so Row Level Security is enabled below without permissive write policies.
-- Public read policies are provided for the catalogue so the anon key can also
-- read published content safely.
-- =====================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- -----------------------------------------------------
-- Clean slate for the application tables
-- -----------------------------------------------------
DROP TABLE IF EXISTS course_references CASCADE;
DROP TABLE IF EXISTS resources CASCADE;
DROP TABLE IF EXISTS sections CASCADE;
DROP TABLE IF EXISTS user_achievements CASCADE;
DROP TABLE IF EXISTS achievements CASCADE;
DROP TABLE IF EXISTS xp_ledger CASCADE;
DROP TABLE IF EXISTS course_progress CASCADE;
DROP TABLE IF EXISTS quiz_results CASCADE;
DROP TABLE IF EXISTS questions CASCADE;
DROP TABLE IF EXISTS quizzes CASCADE;
DROP TABLE IF EXISTS courses CASCADE;
DROP TABLE IF EXISTS quiz_categories CASCADE;
DROP TABLE IF EXISTS pages CASCADE;
DROP TABLE IF EXISTS learning_events CASCADE;
DROP TABLE IF EXISTS settings CASCADE;
DROP TABLE IF EXISTS uploads CASCADE;
DROP TABLE IF EXISTS profiles CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- -----------------------------------------------------
-- updated_at helper
-- -----------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- USERS (application accounts, email + bcrypt password)
-- =====================================================
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  suspended BOOLEAN NOT NULL DEFAULT FALSE,
  lang TEXT NOT NULL DEFAULT 'fr',
  xp INTEGER NOT NULL DEFAULT 0,
  level INTEGER NOT NULL DEFAULT 1,
  avatar_url TEXT NOT NULL DEFAULT '',
  average_quiz_percentage NUMERIC(5,2) NOT NULL DEFAULT 0,
  stats JSONB NOT NULL DEFAULT '{"quizAttempts":0,"quizzesCompleted":0,"coursesCompleted":0,"averageQuizPercentage":0}'::jsonb,
  settings JSONB NOT NULL DEFAULT '{"theme":"light","notifications":true}'::jsonb,
  xp_achieved_at TIMESTAMPTZ,
  last_active TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_xp ON users(xp DESC);
CREATE INDEX idx_users_created ON users(created_at DESC);

CREATE TRIGGER trg_users_updated_at BEFORE UPDATE ON users
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- =====================================================
-- QUIZ CATEGORIES
-- =====================================================
CREATE TABLE quiz_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title JSONB NOT NULL DEFAULT '{}',
  description JSONB NOT NULL DEFAULT '{}',
  icon TEXT NOT NULL DEFAULT '📚',
  color TEXT,
  order_num INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_quiz_categories_order ON quiz_categories(order_num);

CREATE TRIGGER trg_quiz_categories_updated_at BEFORE UPDATE ON quiz_categories
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- =====================================================
-- COURSES
-- =====================================================
CREATE TABLE courses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title JSONB NOT NULL DEFAULT '{}',
  description JSONB NOT NULL DEFAULT '{}',
  content JSONB NOT NULL DEFAULT '{}',
  thumbnail TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  category TEXT,
  difficulty TEXT NOT NULL DEFAULT 'beginner',
  level TEXT NOT NULL DEFAULT 'beginner',
  estimated_hours NUMERIC(6,1) NOT NULL DEFAULT 0,
  tags TEXT[] NOT NULL DEFAULT '{}',
  language TEXT NOT NULL DEFAULT 'fr',
  order_num INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'draft')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_courses_published ON courses(is_published);
CREATE INDEX idx_courses_order ON courses(order_num);

CREATE TRIGGER trg_courses_updated_at BEFORE UPDATE ON courses
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- =====================================================
-- QUIZZES
-- =====================================================
CREATE TABLE quizzes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID REFERENCES quiz_categories(id) ON DELETE SET NULL,
  course_id UUID REFERENCES courses(id) ON DELETE SET NULL,
  slug TEXT NOT NULL UNIQUE,
  title JSONB NOT NULL DEFAULT '{}',
  description JSONB NOT NULL DEFAULT '{}',
  difficulty TEXT NOT NULL DEFAULT 'beginner',
  time_limit INTEGER NOT NULL DEFAULT 0,
  passing_score INTEGER NOT NULL DEFAULT 50,
  total_points INTEGER NOT NULL DEFAULT 0,
  order_num INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'draft')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_quizzes_course ON quizzes(course_id);
CREATE INDEX idx_quizzes_category ON quizzes(category_id);
CREATE INDEX idx_quizzes_active ON quizzes(is_active);

CREATE TRIGGER trg_quizzes_updated_at BEFORE UPDATE ON quizzes
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- =====================================================
-- QUESTIONS
-- =====================================================
CREATE TABLE questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id UUID NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  text JSONB NOT NULL DEFAULT '{}',
  type TEXT NOT NULL DEFAULT 'qcm',
  options JSONB NOT NULL DEFAULT '[]',
  explanation JSONB NOT NULL DEFAULT '{}',
  order_num INTEGER NOT NULL DEFAULT 0,
  image_url TEXT NOT NULL DEFAULT '',
  points INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_questions_quiz ON questions(quiz_id);
CREATE INDEX idx_questions_order ON questions(quiz_id, order_num);

CREATE TRIGGER trg_questions_updated_at BEFORE UPDATE ON questions
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- =====================================================
-- SECTIONS
-- =====================================================
CREATE TABLE sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE,
  title JSONB NOT NULL DEFAULT '{}',
  description JSONB NOT NULL DEFAULT '{}',
  duration_minutes INTEGER NOT NULL DEFAULT 0,
  order_num INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  quiz_ids UUID[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_sections_course ON sections(course_id);

CREATE TRIGGER trg_sections_updated_at BEFORE UPDATE ON sections
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- =====================================================
-- RESOURCES
-- =====================================================
CREATE TABLE resources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id UUID NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE,
  title JSONB NOT NULL DEFAULT '{}',
  description JSONB NOT NULL DEFAULT '{}',
  type TEXT NOT NULL CHECK (type IN ('lesson', 'diagram', 'simulation', 'tool', 'calculator', 'reference')),
  content JSONB NOT NULL DEFAULT '{}',
  order_num INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  image_url TEXT NOT NULL DEFAULT '',
  tags TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_resources_section ON resources(section_id);

CREATE TRIGGER trg_resources_updated_at BEFORE UPDATE ON resources
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- =====================================================
-- COURSE REFERENCES (links attached to a resource)
-- =====================================================
CREATE TABLE course_references (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_id UUID NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  title JSONB NOT NULL DEFAULT '{}',
  type TEXT NOT NULL CHECK (type IN ('internal', 'external')),
  url TEXT,
  description JSONB NOT NULL DEFAULT '{}',
  order_num INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (resource_id, slug)
);

CREATE INDEX idx_course_references_resource ON course_references(resource_id);

CREATE TRIGGER trg_course_references_updated_at BEFORE UPDATE ON course_references
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- =====================================================
-- QUIZ RESULTS
-- =====================================================
CREATE TABLE quiz_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  quiz_id UUID REFERENCES quizzes(id) ON DELETE SET NULL,
  course_id UUID REFERENCES courses(id) ON DELETE SET NULL,
  quiz_slug TEXT,
  quiz_title JSONB NOT NULL DEFAULT '{}',
  attempt_id TEXT,
  answers JSONB NOT NULL DEFAULT '[]',
  score INTEGER NOT NULL DEFAULT 0,
  max_score INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL DEFAULT 0,
  percentage INTEGER NOT NULL DEFAULT 0,
  passed BOOLEAN NOT NULL DEFAULT FALSE,
  passing_score INTEGER NOT NULL DEFAULT 50,
  correct_answers INTEGER NOT NULL DEFAULT 0,
  question_count INTEGER NOT NULL DEFAULT 0,
  time_taken INTEGER NOT NULL DEFAULT 0,
  xp_awarded INTEGER NOT NULL DEFAULT 0,
  session_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  UNIQUE (user_id, attempt_id)
);

CREATE INDEX idx_quiz_results_user ON quiz_results(user_id);
CREATE INDEX idx_quiz_results_quiz ON quiz_results(quiz_id);
CREATE INDEX idx_quiz_results_created ON quiz_results(created_at DESC);

-- =====================================================
-- COURSE PROGRESS
-- =====================================================
CREATE TABLE course_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  completed_resources UUID[] NOT NULL DEFAULT '{}',
  completed_quizzes UUID[] NOT NULL DEFAULT '{}',
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  xp_awarded BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, course_id)
);

CREATE INDEX idx_course_progress_user ON course_progress(user_id);
CREATE INDEX idx_course_progress_course ON course_progress(course_id);

CREATE TRIGGER trg_course_progress_updated_at BEFORE UPDATE ON course_progress
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- =====================================================
-- ACHIEVEMENTS (earned by users)
-- =====================================================
CREATE TABLE achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  icon TEXT NOT NULL DEFAULT '🏅',
  description TEXT NOT NULL DEFAULT '',
  awarded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, key)
);

CREATE INDEX idx_achievements_user ON achievements(user_id);

-- =====================================================
-- XP LEDGER (one row per awarded activity)
-- =====================================================
CREATE TABLE xp_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  activity_key TEXT NOT NULL,
  points INTEGER NOT NULL DEFAULT 0,
  meta JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, activity_key)
);

CREATE INDEX idx_xp_ledger_user ON xp_ledger(user_id);

-- =====================================================
-- APP SETTINGS (gamification rules, etc.)
-- =====================================================
CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_settings_updated_at BEFORE UPDATE ON settings
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- =====================================================
-- PAGES (page builder)
-- =====================================================
CREATE TABLE pages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title JSONB NOT NULL DEFAULT '{}',
  description JSONB NOT NULL DEFAULT '{}',
  content JSONB NOT NULL DEFAULT '[]',
  template TEXT NOT NULL DEFAULT 'lesson',
  cover_image TEXT NOT NULL DEFAULT '',
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  is_draft BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_pages_published ON pages(is_published);

CREATE TRIGGER trg_pages_updated_at BEFORE UPDATE ON pages
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- =====================================================
-- LEARNING EVENTS (anonymous analytics)
-- =====================================================
CREATE TABLE learning_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  section TEXT,
  metadata JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_learning_events_created ON learning_events(created_at DESC);

-- =====================================================
-- DEFAULT GAMIFICATION SETTINGS
-- =====================================================
INSERT INTO settings (key, value)
VALUES ('gamification', '{
  "courseComplete": 100,
  "quizComplete": 20,
  "correctAnswer": 5,
  "perfectQuizBonus": 30,
  "passingScore": 50
}'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- =====================================================
-- ROW LEVEL SECURITY
-- =====================================================
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE quiz_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE quiz_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE course_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE xp_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE learning_events ENABLE ROW LEVEL SECURITY;

-- Anyone may read the published catalogue. Writes stay limited to the backend
-- (service_role key), which bypasses RLS.
CREATE POLICY "Public read published courses" ON courses
  FOR SELECT USING (is_published = TRUE AND status = 'published');

CREATE POLICY "Public read active quizzes" ON quizzes
  FOR SELECT USING (is_active = TRUE AND status = 'published');

CREATE POLICY "Public read questions of active quizzes" ON questions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM quizzes
      WHERE quizzes.id = questions.quiz_id
        AND quizzes.is_active = TRUE
        AND quizzes.status = 'published'
    )
  );

CREATE POLICY "Public read active categories" ON quiz_categories
  FOR SELECT USING (is_active = TRUE);

CREATE POLICY "Public read published pages" ON pages
  FOR SELECT USING (is_published = TRUE);

-- =====================================================
-- STORAGE: public bucket for uploaded images / avatars
-- =====================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('uploads', 'uploads', TRUE)
ON CONFLICT (id) DO UPDATE SET public = TRUE;

DROP POLICY IF EXISTS "Public read uploads" ON storage.objects;
CREATE POLICY "Public read uploads" ON storage.objects
  FOR SELECT USING (bucket_id = 'uploads');
