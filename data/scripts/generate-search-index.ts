/**
 * generate-search-index.ts
 *
 * Builds a fast full-text search index over all 1330 kurals.
 *
 * Strategy:
 *   - For each kural, extract searchable tokens from:
 *       Tamil verse, transliteration, English translation/explanation,
 *       MV commentary, chapter name (Tamil + English), section name, keywords
 *   - Build a trigram index: Map<trigram, kural_id[]>
 *     Used by the API for substring search in both Tamil Unicode and English
 *   - Also build a keyword → kural_id[] inverted index for exact word search
 *   - Output: data/search-index.json
 *
 * Run: npx tsx data/scripts/generate-search-index.ts
 */

import { readFileSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..', '..');
const DATA_DIR = join(ROOT, 'data');

// ─── Types ────────────────────────────────────────────────────────────────────

interface Kural {
  id: number;
  tamil: string;
  transliteration: string;
  english: string;
  explanation: string;
  mv_explanation: string;
  chapter_id: number;
  section: 'aram' | 'porul' | 'inbam';
  kural_number: number;
  keywords: string[];
}

interface Adhikaram {
  id: number;
  name_tamil: string;
  name_english: string;
  section: 'aram' | 'porul' | 'inbam';
  description: string;
  illustration_url: string;
  illustration_theme: string;
  kural_range: [number, number];
}

export interface SearchIndex {
  // trigram → sorted list of kural IDs that contain that trigram
  trigrams: Record<string, number[]>;
  // lowercased word → sorted list of kural IDs
  words: Record<string, number[]>;
  // kural_id → pre-computed search document (for ranking/display)
  docs: Record<number, SearchDoc>;
  meta: {
    total_kurals: number;
    total_trigrams: number;
    total_words: number;
    generated_at: string;
  };
}

interface SearchDoc {
  id: number;
  chapter_id: number;
  section: 'aram' | 'porul' | 'inbam';
  // Plain text fields for snippet extraction
  tamil: string;
  transliteration: string;
  english: string;
  chapter_name_en: string;
  chapter_name_ta: string;
}

// ─── Tokenization ─────────────────────────────────────────────────────────────

/**
 * Generate character trigrams from a string.
 * Works on both Tamil Unicode and English.
 */
function trigrams(text: string): Set<string> {
  const result = new Set<string>();
  const normalized = text
    .normalize('NFC')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
  for (let i = 0; i <= normalized.length - 3; i++) {
    result.add(normalized.slice(i, i + 3));
  }
  return result;
}

const ENGLISH_STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
  'of', 'with', 'by', 'from', 'is', 'are', 'was', 'were', 'be', 'been',
  'being', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would',
  'could', 'should', 'may', 'might', 'it', 'its', 'this', 'that', 'these',
  'those', 'he', 'she', 'we', 'they', 'who', 'what', 'which', 'as', 'if',
  'not', 'no', 'so', 'can', 'i', 'you', 'his', 'her', 'our', 'their',
]);

/**
 * Extract meaningful English words from text.
 */
function englishWords(text: string): Set<string> {
  const result = new Set<string>();
  const words = text
    .toLowerCase()
    .replace(/[^a-z\s'-]/g, ' ')
    .split(/\s+/);
  for (const w of words) {
    const clean = w.replace(/^[-']+|[-']+$/g, '');
    if (clean.length >= 3 && !ENGLISH_STOP_WORDS.has(clean)) {
      result.add(clean);
    }
  }
  return result;
}

/**
 * Extract Tamil word tokens (split on spaces, punctuation).
 */
function tamilWords(text: string): Set<string> {
  const result = new Set<string>();
  const words = text
    .normalize('NFC')
    .replace(/[^\u0B80-\u0BFF\s]/g, ' ')
    .split(/\s+/);
  for (const w of words) {
    if (w.length >= 2) result.add(w);
  }
  return result;
}

// ─── Index building ───────────────────────────────────────────────────────────

function addToIndex(
  index: Map<string, Set<number>>,
  keys: Set<string>,
  kuralId: number,
) {
  for (const key of keys) {
    if (!index.has(key)) index.set(key, new Set());
    index.get(key)!.add(kuralId);
  }
}

function serializeIndex(index: Map<string, Set<number>>): Record<string, number[]> {
  const result: Record<string, number[]> = {};
  for (const [key, ids] of index) {
    result[key] = [...ids].sort((a, b) => a - b);
  }
  return result;
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log('\n🔍 Generating search index...\n');

  const kurals: Kural[] = JSON.parse(readFileSync(join(DATA_DIR, 'kurals.json'), 'utf-8'));
  const chapters: Adhikaram[] = JSON.parse(readFileSync(join(DATA_DIR, 'chapters.json'), 'utf-8'));

  const chapterMap = new Map(chapters.map(c => [c.id, c]));

  const trigramIndex = new Map<string, Set<number>>();
  const wordIndex = new Map<string, Set<number>>();
  const docs: Record<number, SearchDoc> = {};

  let processed = 0;

  for (const kural of kurals) {
    const chapter = chapterMap.get(kural.chapter_id)!;

    // ── Build search document ──────────────────────────────────────────────
    docs[kural.id] = {
      id: kural.id,
      chapter_id: kural.chapter_id,
      section: kural.section,
      tamil: kural.tamil,
      transliteration: kural.transliteration,
      english: kural.english || kural.explanation,
      chapter_name_en: chapter?.name_english ?? '',
      chapter_name_ta: chapter?.name_tamil ?? '',
    };

    // ── Sources to index ───────────────────────────────────────────────────
    const tamilText = [
      kural.tamil,
      kural.mv_explanation,
      chapter?.name_tamil ?? '',
    ].join(' ');

    const englishText = [
      kural.english,
      kural.explanation,
      kural.transliteration,
      chapter?.name_english ?? '',
      kural.keywords.join(' '),
    ].join(' ');

    // ── Trigrams (Tamil + English combined) ────────────────────────────────
    addToIndex(trigramIndex, trigrams(tamilText), kural.id);
    addToIndex(trigramIndex, trigrams(englishText), kural.id);

    // ── Word tokens ────────────────────────────────────────────────────────
    addToIndex(wordIndex, englishWords(englishText), kural.id);
    addToIndex(wordIndex, tamilWords(tamilText), kural.id);

    processed++;
  }

  // ── Prune high-frequency trigrams (> 10% of corpus = > 133 kurals)
  // These are common Tamil syllable patterns that match almost everything
  // and waste space without adding search value.
  const MAX_TRIGRAM_HITS = Math.ceil(kurals.length * 0.10);
  for (const [key, ids] of trigramIndex) {
    if (ids.size > MAX_TRIGRAM_HITS) trigramIndex.delete(key);
  }

  // ── Serialize ──────────────────────────────────────────────────────────────
  const serializedTrigrams = serializeIndex(trigramIndex);
  const serializedWords = serializeIndex(wordIndex);

  const searchIndex: SearchIndex = {
    trigrams: serializedTrigrams,
    words: serializedWords,
    docs,
    meta: {
      total_kurals: kurals.length,
      total_trigrams: trigramIndex.size,
      total_words: wordIndex.size,
      generated_at: new Date().toISOString(),
    },
  };

  const outputPath = join(DATA_DIR, 'search-index.json');
  writeFileSync(outputPath, JSON.stringify(searchIndex));

  const fileSizeKB = Math.round(
    Buffer.byteLength(JSON.stringify(searchIndex)) / 1024,
  );

  console.log('📊 Index stats:');
  console.log(`   Kurals indexed:   ${processed}`);
  console.log(`   Unique trigrams:  ${trigramIndex.size.toLocaleString()}`);
  console.log(`   Unique words:     ${wordIndex.size.toLocaleString()}`);
  console.log(`   File size:        ~${fileSizeKB} KB`);
  console.log(`\n💾 Wrote: ${outputPath}`);

  // Sample search to verify
  const testQuery = 'virtue';
  const testTrigram = trigrams(testQuery);
  const hits = new Map<number, number>();
  for (const tg of testTrigram) {
    for (const id of (serializedTrigrams[tg] ?? [])) {
      hits.set(id, (hits.get(id) ?? 0) + 1);
    }
  }
  const top = [...hits.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([id, score]) => `#${id}(${score})`);
  console.log(`\n🔎 Test search "${testQuery}": top hits → ${top.join(', ')}`);
}

main().catch(console.error);
