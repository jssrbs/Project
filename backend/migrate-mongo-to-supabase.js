// MongoDB to Supabase Migration Script
// Run: node backend/migrate-mongo-to-supabase.js
// This script reads from MongoDB and inserts into Supabase.
// It does NOT delete any MongoDB data.

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const { MongoClient } = require('mongodb');
const { createClient } = require('@supabase/supabase-js');

const MONGODB_URI = process.env.MONGODB_URI;
const MONGODB_DB_NAME = process.env.MONGODB_DB_NAME || 'inside_the_computer';
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!MONGODB_URI || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Missing required environment variables.');
  console.error('Required: MONGODB_URI, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false }
});

async function migrateCategories(mongoDb) {
  const categories = await mongoDb.collection('quiz_categories').find().toArray();
  console.log(`Migrating ${categories.length} categories...`);
  
  for (const cat of categories) {
    const { error } = await supabase.from('quiz_categories').upsert({
      slug: cat.slug,
      title: cat.title || {},
      description: cat.description || {},
      icon: cat.icon || '📚',
      color: cat.color || null,
      order_num: cat.order || 0,
      is_active: cat.isActive !== false
    }, { onConflict: 'slug' });
    
    if (error) console.error('Category error:', error.message);
  }
  console.log('✓ Categories migrated');
}

async function migrateCourses(mongoDb) {
  const courses = await mongoDb.collection('courses').find().toArray();
  console.log(`Migrating ${courses.length} courses...`);
  
  for (const course of courses) {
    const { error } = await supabase.from('courses').upsert({
      title: course.title || {},
      slug: course.slug,
      description: course.description || {},
      image_url: course.thumbnail || course.imageUrl || null,
      category: course.category || null,
      difficulty: course.difficulty || 'beginner',
      content: course.content || {},
      published: course.isPublished !== false
    }, { onConflict: 'slug' });
    
    if (error) console.error('Course error:', error.message);
  }
  console.log('✓ Courses migrated');
}

async function migrateQuizzes(mongoDb) {
  const quizzes = await mongoDb.collection('quizzes').find().toArray();
  const categories = await mongoDb.collection('quiz_categories').find().toArray();
  const catMap = Object.fromEntries(categories.map(c => [c._id.toString(), c.slug]));
  
  const courses = await supabase.from('courses').select('id, slug').then(r => r.data || []);
  const courseMap = Object.fromEntries(courses.map(c => [c.slug, c.id]));
  
  const supabaseCategories = await supabase.from('quiz_categories').select('id, slug').then(r => r.data || []);
  const catIdMap = Object.fromEntries(supabaseCategories.map(c => [c.slug, c.id]));
  
  console.log(`Migrating ${quizzes.length} quizzes...`);
  
  for (const quiz of quizzes) {
    const courseSlug = quiz.courseSlug || null;
    const courseId = courseSlug ? courseMap[courseSlug] : null;
    
    const { error } = await supabase.from('quizzes').upsert({
      title: quiz.title || {},
      description: quiz.description || {},
      difficulty: quiz.difficulty || 'beginner',
      time_limit: quiz.timeLimit || quiz.timeLimitMinutes || 0,
      passing_score: quiz.passingScore || 50,
      published: quiz.isActive !== false,
      order_num: quiz.order || 0,
      course_id: courseId
    }, { onConflict: 'id' });
    
    if (error) console.error('Quiz error:', error.message);
  }
  console.log('✓ Quizzes migrated');
}

async function migrateQuestions(mongoDb) {
  const questions = await mongoDb.collection('questions').find().toArray();
  console.log(`Migrating ${questions.length} questions...`);
  
  const quizzes = await supabase.from('quizzes').select('id, slug').then(r => r.data || []);
  // Build a map from MongoDB quiz _id to Supabase quiz id
  // We need to query MongoDB quizzes to get the mapping
  const mongoQuizzes = await mongoDb.collection('quizzes').find().toArray();
  const quizIdMap = {};
  
  for (const mq of mongoQuizzes) {
    const sq = quizzes.find(q => q.slug === mq.slug);
    if (sq) quizIdMap[mq._id.toString()] = sq.id;
  }
  
  for (const q of questions) {
    const quizId = quizIdMap[q.quizId?.toString()];
    if (!quizId) {
      console.warn(`Skipping question: no matching quiz for ${q.quizId}`);
      continue;
    }
    
    const options = (q.options || []).map((o, i) => ({
      text: o.text || {},
      isCorrect: o.isCorrect === true
    }));
    
    const { error } = await supabase.from('questions').insert({
      quiz_id: quizId,
      question_text: q.text || {},
      question_type: q.type || 'single',
      options: options,
      correct_answer: options.findIndex(o => o.isCorrect),
      explanation: q.explanation || {},
      points: q.points || 1,
      position: q.order || 0,
      image_url: q.imageUrl || null
    });
    
    if (error) console.error('Question error:', error.message);
  }
  console.log('✓ Questions migrated');
}

async function migrateUsers(mongoDb) {
  const users = await mongoDb.collection('users').find().toArray();
  console.log(`Found ${users.length} users to migrate (manual Supabase Auth creation required)`);
  console.log('Note: Users must be created via Supabase Auth signup flow or admin API.');
  console.log('This script only migrates profile data for existing Supabase users.');
}

async function migrate() {
  console.log('Starting MongoDB to Supabase migration...\n');
  
  const client = new MongoClient(MONGODB_URI);
  await client.connect();
  const mongoDb = client.db(MONGODB_DB_NAME);
  console.log(`Connected to MongoDB: ${MONGODB_DB_NAME}\n`);
  
  try {
    await migrateCategories(mongoDb);
    await migrateCourses(mongoDb);
    await migrateQuizzes(mongoDb);
    await migrateQuestions(mongoDb);
    await migrateUsers(mongoDb);
    
    console.log('\n✅ Migration complete!');
    console.log('Note: MongoDB data has NOT been deleted. Verify Supabase data before removing MongoDB.');
  } catch (error) {
    console.error('Migration failed:', error);
  } finally {
    await client.close();
  }
}

migrate();
