// Index an admin resource so the tutor can search its text.
// The extracted text is stored inside resources.content.text, so no schema
// change is needed and it travels with the existing course/resource model.

const { extractTextFromUrl } = require('./extract');
const { invalidateCache } = require('./retrieval');

const MIN_INDEXABLE_CHARS = 40;

/**
 * Ensure a resource row has content.text extracted from content.url.
 * @param {object} db Supabase client
 * @param {object} row resource row ({ id, content, ... })
 * @returns {Promise<object>} the (possibly updated) row
 */
async function indexResource(db, row) {
  if (!db || !row || !row.id) return row;
  const content = (row.content && typeof row.content === 'object') ? row.content : {};
  const url = content.url;
  if (!url) return row;

  const existing = typeof content.text === 'string' ? content.text.trim() : '';
  if (existing.length >= MIN_INDEXABLE_CHARS) return row;

  const extracted = await extractTextFromUrl(url);
  if (!extracted.ok) {
    console.warn('[indexer] extraction échouée:', url, '-', extracted.reason);
    return row;
  }

  const nextContent = {
    ...content,
    text: extracted.text,
    textKind: extracted.kind,
    indexedAt: new Date().toISOString()
  };

  const { data, error } = await db
    .from('resources')
    .update({ content: nextContent })
    .eq('id', row.id)
    .select('*')
    .single();

  if (error) {
    console.error('[indexer] sauvegarde du texte échouée:', error.message);
    return row;
  }

  invalidateCache();
  return data || { ...row, content: nextContent };
}

module.exports = { indexResource };
