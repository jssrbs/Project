// Supabase client configuration
// Import this in your HTML files before other modules

import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

// Get config from window or data attributes on html element
const supabaseUrl = window.SUPABASE_URL || document.documentElement.getAttribute('data-supabase-url') || '';
const supabaseAnonKey = window.SUPABASE_ANON_KEY || document.documentElement.getAttribute('data-supabase-anon-key') || '';

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('Supabase URL or anon key not configured. Set SUPABASE_URL and SUPABASE_ANON_KEY.');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true
  }
});

// Helper: Get current user
export async function getCurrentUser() {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error) return null;
  return user;
}

// Helper: Get current session
export async function getCurrentSession() {
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error) return null;
  return session;
}

// Helper: Sign up
export async function signUp(email, password, fullName) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
        username: email.split('@')[0]
      }
    }
  });
  if (error) throw error;
  return data;
}

// Helper: Sign in
export async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password
  });
  if (error) throw error;
  return data;
}

// Helper: Sign out
export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

// Helper: Reset password
export async function resetPassword(email) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/reset-password`
  });
  if (error) throw error;
}

// Helper: Get profile
export async function getProfile(userId) {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();
  if (error) throw error;
  return data;
}

// Helper: Update profile
export async function updateProfile(userId, updates) {
  const { data, error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', userId)
    .select()
    .single();
  if (error) throw error;
  return data;
}

// Helper: Check if user is admin
export async function isAdmin(userId) {
  const { data, error } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', userId)
    .single();
  if (error) return false;
  return data?.role === 'admin';
}

// Helper: Get courses
export async function getCourses() {
  const { data, error } = await supabase
    .from('courses')
    .select('*')
    .eq('published', true)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

// Helper: Get quizzes
export async function getQuizzes(courseId = null) {
  let query = supabase.from('quizzes').select('*').eq('published', true);
  if (courseId) query = query.eq('course_id', courseId);
  const { data, error } = await query.order('order_num', { ascending: true });
  if (error) throw error;
  return data;
}

// Helper: Get questions for a quiz
export async function getQuestions(quizId) {
  const { data, error } = await supabase
    .from('questions')
    .select('*')
    .eq('quiz_id', quizId)
    .order('position', { ascending: true });
  if (error) throw error;
  return data;
}

// Helper: Submit quiz result
export async function submitQuizResult(userId, quizId, score, maxScore, percentage, passed, timeTaken, answers) {
  const { data, error } = await supabase
    .from('quiz_results')
    .insert({
      user_id: userId,
      quiz_id: quizId,
      score,
      max_score: maxScore,
      percentage,
      passed,
      time_taken: timeTaken,
      answers
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

// Helper: Get leaderboard
export async function getLeaderboard(limit = 10) {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, username, avatar_url, total_xp, level')
    .order('total_xp', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data;
}

// Helper: Get user quiz results
export async function getUserQuizResults(userId) {
  const { data, error } = await supabase
    .from('quiz_results')
    .select('*, quizzes(title)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

// Helper: Get user course progress
export async function getUserCourseProgress(userId) {
  const { data, error } = await supabase
    .from('course_progress')
    .select('*, courses(title, slug)')
    .eq('user_id', userId);
  if (error) throw error;
  return data;
}

// Helper: Update course progress
export async function updateCourseProgress(userId, courseId, completedLessons, progressPercentage, completed) {
  const { data, error } = await supabase
    .from('course_progress')
    .upsert({
      user_id: userId,
      course_id: courseId,
      completed_lessons: completedLessons,
      progress_percentage: progressPercentage,
      completed,
      updated_at: new Date().toISOString()
    }, { onConflict: 'user_id,course_id' })
    .select()
    .single();
  if (error) throw error;
  return data;
}

// Helper: Upload course image
export async function uploadCourseImage(file) {
  const fileExt = file.name.split('.').pop();
  const fileName = `${Math.random().toString(36).substring(2)}.${fileExt}`;
  const filePath = `course-images/${fileName}`;

  const { error: uploadError } = await supabase.storage
    .from('course-images')
    .upload(filePath, file);

  if (uploadError) throw uploadError;

  const { data } = supabase.storage
    .from('course-images')
    .getPublicUrl(filePath);

  return data.publicUrl;
}
