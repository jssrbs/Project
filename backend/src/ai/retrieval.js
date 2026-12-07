// Retrieval over the site's own course content and the documents that an
// administrator uploaded or imported. The tutor is only allowed to use these
// excerpts, never general world knowledge.

const { supabaseAdmin } = require('../supabase');

const CACHE_TTL_MS = 60000;
const CHUNK_SIZE = 1100;
const CHUNK_OVERLAP = 180;
const MAX_CHUNKS_PER_DOC = 40;

const STOPWORDS = new Set([
  'le', 'la', 'les', 'un', 'une', 'des', 'de', 'du', 'au', 'aux', 'et', 'ou', 'a', 'à',
  'en', 'dans', 'sur', 'pour', 'par', 'avec', 'sans', 'que', 'qui', 'quoi', 'dont', 'où',
  'est', 'sont', 'etre', 'être', 'ce', 'cet', 'cette', 'ces', 'il', 'elle', 'ils', 'elles',
  'je', 'tu', 'nous', 'vous', 'on', 'me', 'moi', 'te', 'toi', 'se', 'son', 'sa', 'ses',
  'mon', 'ma', 'mes', 'ton', 'ta', 'tes', 'leur', 'leurs', 'y', 'ne', 'pas', 'plus',
  'comme', 'mais', 'donc', 'alors', 'si', 'tout', 'tous', 'toute', 'toutes', 'peut',
  'comment', 'pourquoi', 'quand', 'quel', 'quelle', 'quels', 'quelles', 'explique',
  'expliquez', 'dis', 'dire', 'donne', 'donner', 'fait', 'faire', 'sais', 'savoir',
  'cest', 'c', 'd', 'l', 's', 'n', 'j', 'm', 't', 'qu'
]);

function normalize(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function tokenize(value) {
  const tokens = normalize(value).split(/[^a-z0-9]+/);
  return tokens.filter((token) => token.length >= 3 && !STOPWORDS.has(token));
}

function chunkText(text) {
  const value = String(text || '').trim();
  if (!value) return [];
  const chunks = [];
  let start = 0;
  while (start < value.length && chunks.length < MAX_CHUNKS_PER_DOC) {
    let end = Math.min(start + CHUNK_SIZE, value.length);
    if (end < value.length) {
      const boundary = value.lastIndexOf('. ', end);
      if (boundary > start + CHUNK_SIZE * 0.5) end = boundary + 1;
    }
    chunks.push(value.slice(start, end).trim());
    if (end >= value.length) break;
    start = Math.max(end - CHUNK_OVERLAP, start + 1);
  }
  return chunks.filter((chunk) => chunk.length > 40);
}

let cache = { at: 0, documents: null };

async function loadDocuments() {
  if (cache.documents && Date.now() - cache.at < CACHE_TTL_MS) return cache.documents;
  if (!supabaseAdmin) return [];

  const { data, error } = await supabaseAdmin
    .from('resources')
    .select('id,slug,title,content,type,is_published')
    .eq('is_published', true);

  if (error) {
    console.error('[retrieval] load documents:', error.message);
    return cache.documents || [];
  }

  const documents = (data || [])
    .map((row) => {
      const content = row.content || {};
      const text = typeof content.text === 'string' ? content.text.trim() : '';
      if (text.length < 20) return null;
      const title = row.title && (row.title.fr || row.title.ar) ? (row.title.fr || row.title.ar) : row.slug;
      return {
        id: row.id,
        slug: row.slug,
        title,
        source: content.fileName || content.url || row.slug,
        chunks: chunkText(text)
      };
    })
    .filter(Boolean);

  cache = { at: Date.now(), documents };
  return documents;
}

function invalidateCache() {
  cache = { at: 0, documents: null };
}

function questionFrom(messages) {
  const userMessages = (Array.isArray(messages) ? messages : [])
    .filter((message) => message && message.role === 'user')
    .map((message) => String(message.content || ''));
  return userMessages.slice(-2).join(' ');
}

/**
 * Return the most relevant document excerpts for the conversation, or [].
 */
async function retrieveContext(messages, { maxChars = 6500, maxExcerpts = 5, courseSlug = '' } = {}) {
  const question = questionFrom(messages);
  const questionTokens = tokenize(question);
  if (!questionTokens.length) return { excerpts: [], documents: 0, scope: [] };

  const documents = await loadDocuments();
  if (!documents.length) return { excerpts: [], documents: 0, scope: [] };

  // Scope selection: an explicit course page wins; otherwise, if the question
  // names a document/course ("probabilité"), answer from that course only.
  let scope = documents;
  const requested = String(courseSlug || '').trim();
  if (requested) {
    const exact = documents.filter((document) => document.slug === requested);
    if (exact.length) scope = exact;
  }
  if (scope === documents) {
    const normalizedQuestion = normalize(question);
    const byTitle = documents.filter((document) => {
      const title = normalize(document.title);
      return title.length >= 4 && normalizedQuestion.includes(title);
    });
    if (byTitle.length) scope = byTitle;
  }

  // Inverse document frequency over chunks, so rare words matter more.
  const allChunks = [];
  for (const document of scope) {
    const titleTokens = new Set(tokenize(document.title));
    for (const chunk of document.chunks) {
      allChunks.push({ document, chunk, titleTokens, tokens: new Set(tokenize(chunk)) });
    }
  }
  if (!allChunks.length) return { excerpts: [], documents: documents.length, scope: scope.map((d) => d.title) };

  const documentFrequency = new Map();
  for (const entry of allChunks) {
    for (const token of entry.tokens) {
      documentFrequency.set(token, (documentFrequency.get(token) || 0) + 1);
    }
  }

  const queryTokens = new Set(questionTokens);
  const scored = allChunks.map((entry) => {
    let score = 0;
    for (const token of queryTokens) {
      if (!entry.tokens.has(token)) continue;
      const df = documentFrequency.get(token) || 1;
      score += Math.log(1 + allChunks.length / df);
    }
    // Strongly favour the document whose title is being asked about.
    let titleHits = 0;
    for (const token of queryTokens) {
      if (entry.titleTokens.has(token)) titleHits += 1;
    }
    score += titleHits * 2.5;
    return { ...entry, score };
  });

  scored.sort((a, b) => b.score - a.score);

  const best = scored[0]?.score || 0;
  if (best <= 0) return { excerpts: [], documents: documents.length, scope: scope.map((d) => d.title) };

  const minimum = Math.max(best * 0.45, 0.35);
  const excerpts = [];
  let usedChars = 0;
  const seen = new Set();

  for (const entry of scored) {
    if (entry.score < minimum) break;
    const key = entry.document.id + ':' + entry.chunk.slice(0, 80);
    if (seen.has(key)) continue;
    if (usedChars + entry.chunk.length > maxChars && excerpts.length) break;
    seen.add(key);
    excerpts.push({
      title: entry.document.title,
      slug: entry.document.slug,
      text: entry.chunk,
      score: Number(entry.score.toFixed(3))
    });
    usedChars += entry.chunk.length;
    if (excerpts.length >= maxExcerpts) break;
  }

  return { excerpts, documents: documents.length, scope: scope.map((d) => d.title) };
}

module.exports = { retrieveContext, invalidateCache, tokenize, chunkText, countIndexedDocuments };

async function countIndexedDocuments() {
  try {
    const documents = await loadDocuments();
    return documents.length;
  } catch (_) {
    return 0;
  }
}
