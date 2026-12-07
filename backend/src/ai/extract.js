// Extract plain text from admin-provided documents (PDF, TXT, MD, HTML).
// Only used server-side when indexing an admin upload/import.

const pdfParse = require('pdf-parse');

const FETCH_TIMEOUT_MS = 20000;
const MAX_TEXT_CHARS = 200000;
const MAX_FILE_BYTES = 20 * 1024 * 1024;

function cleanText(value) {
  return String(value || '')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t\u00a0]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function guessKind(url, contentType) {
  const clean = String(url || '').toLowerCase().split(/[?#]/)[0];
  const type = String(contentType || '').toLowerCase();
  if (type.includes('application/pdf') || clean.endsWith('.pdf')) return 'pdf';
  if (type.includes('text/markdown') || clean.endsWith('.md')) return 'markdown';
  if (type.includes('text/plain') || clean.endsWith('.txt')) return 'text';
  if (type.includes('text/html') || clean.endsWith('.html') || clean.endsWith('.htm')) return 'html';
  return 'unknown';
}

function htmlToText(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

async function fetchDocument(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      redirect: 'follow',
      headers: { 'User-Agent': 'InsideTheComputerBot/1.0' }
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const length = Number(response.headers.get('content-length') || 0);
    if (length && length > MAX_FILE_BYTES) throw new Error('Fichier trop volumineux pour l’indexation (20 Mo max).');
    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    if (buffer.length > MAX_FILE_BYTES) throw new Error('Fichier trop volumineux pour l’indexation (20 Mo max).');
    return { buffer, contentType: response.headers.get('content-type') || '' };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Download a document and return its plain text.
 * @returns {Promise<{ok:boolean, text:string, kind:string, reason?:string}>}
 */
async function extractTextFromUrl(url) {
  if (!/^https?:\/\//i.test(String(url || ''))) {
    return { ok: false, text: '', kind: 'unknown', reason: 'URL invalide' };
  }

  let document;
  try {
    document = await fetchDocument(url);
  } catch (error) {
    return { ok: false, text: '', kind: 'unknown', reason: error.message };
  }

  const kind = guessKind(url, document.contentType);
  try {
    let text = '';
    if (kind === 'pdf') {
      const parsed = await pdfParse(document.buffer);
      text = parsed.text;
    } else if (kind === 'html') {
      text = htmlToText(document.buffer.toString('utf8'));
    } else if (kind === 'text' || kind === 'markdown' || document.contentType.startsWith('text/')) {
      text = document.buffer.toString('utf8');
    } else {
      return { ok: false, text: '', kind, reason: 'Type non pris en charge' };
    }

    const cleaned = cleanText(text).slice(0, MAX_TEXT_CHARS);
    if (cleaned.length < 20) {
      return { ok: false, text: '', kind, reason: 'Aucun texte exploitable' };
    }
    return { ok: true, text: cleaned, kind };
  } catch (error) {
    return { ok: false, text: '', kind, reason: error.message };
  }
}

module.exports = { extractTextFromUrl, cleanText };
