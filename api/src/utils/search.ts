/**
 * Full-text search over the pre-built search index.
 * Supports Tamil Unicode and English.
 */
import type { SearchIndex } from '../types.ts';

/**
 * Normalize query for trigram lookup — NFC + lowercase.
 */
function normalizeQuery(q: string): string {
  return q.normalize('NFC').toLowerCase().trim();
}

/**
 * Generate trigrams from a string.
 */
function trigrams(text: string): string[] {
  const result: string[] = [];
  for (let i = 0; i <= text.length - 3; i++) {
    result.push(text.slice(i, i + 3));
  }
  return result;
}

/**
 * Extract English words (3+ chars, no stop words).
 */
const STOP = new Set(['the', 'and', 'or', 'is', 'are', 'was', 'of', 'in', 'a', 'an', 'to', 'for']);
function englishWords(q: string): string[] {
  return q
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 3 && !STOP.has(w));
}

export interface SearchResult {
  id: number;
  score: number;
  tamil: string;
  transliteration: string;
  english: string;
  chapter_id: number;
  section: 'aram' | 'porul' | 'inbam';
  chapter_name_en: string;
  chapter_name_ta: string;
}

/**
 * Search the index for the given query string.
 *
 * Strategy:
 *  1. Word match (exact token) — high weight (3× per match)
 *  2. Trigram match — 1× per matching trigram
 *  3. Rank by total score, return top N
 */
export function search(
  index: SearchIndex,
  query: string,
  limit = 20,
): SearchResult[] {
  const normalized = normalizeQuery(query);
  if (normalized.length < 2) return [];

  const scores = new Map<number, number>();

  const addScore = (ids: number[], weight: number) => {
    for (const id of ids) {
      scores.set(id, (scores.get(id) ?? 0) + weight);
    }
  };

  // ── Word-level matching (high precision) ───────────────────────────────────
  const words = englishWords(normalized);
  for (const word of words) {
    const ids = index.words[word];
    if (ids) addScore(ids, 3);
  }

  // Also try Tamil word lookup (exact token match)
  const tamilTokens = normalized.split(/\s+/).filter(t => /[\u0B80-\u0BFF]/.test(t));
  for (const token of tamilTokens) {
    const ids = index.words[token];
    if (ids) addScore(ids, 3);
  }

  // ── Trigram matching (fuzzy / substring) ──────────────────────────────────
  const tgs = trigrams(normalized);
  for (const tg of tgs) {
    const ids = index.trigrams[tg];
    if (ids) addScore(ids, 1);
  }

  if (scores.size === 0) return [];

  // ── Rank and return ────────────────────────────────────────────────────────
  const ranked = [...scores.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit);

  return ranked.map(([id, score]) => {
    const doc = index.docs[String(id)];
    return {
      id,
      score,
      tamil: doc?.tamil ?? '',
      transliteration: doc?.transliteration ?? '',
      english: doc?.english ?? '',
      chapter_id: doc?.chapter_id ?? 0,
      section: doc?.section ?? 'aram',
      chapter_name_en: doc?.chapter_name_en ?? '',
      chapter_name_ta: doc?.chapter_name_ta ?? '',
    };
  });
}
