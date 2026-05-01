/**
 * Data layer — loads Thirukkural data from Neon PostgreSQL.
 *
 * The data is immutable (1330 fixed kurals), so everything is cached in memory
 * indefinitely after the first load.  Fly.io's scale-to-zero means each new
 * machine instance does one warm-up query, then serves from memory.
 */
import { neon, type NeonQueryFunction } from '@neondatabase/serverless';
import type { Kural, Adhikaram, Paal, SearchIndex, SearchDoc } from '../types.ts';

// ── Lazy SQL client (initialised once, reused for all queries) ─────────────────
let _sql: NeonQueryFunction<false, false> | null = null;

function getSql(): NeonQueryFunction<false, false> {
  if (!_sql) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error('DATABASE_URL environment variable is not set');
    _sql = neon(url);
  }
  return _sql;
}

// ── In-memory cache ────────────────────────────────────────────────────────────
const cache: {
  kurals?: Kural[];
  chapters?: Adhikaram[];
  sections?: Paal[];
  searchIndex?: SearchIndex;
  kuralMap?: Map<number, Kural>;
  chapterMap?: Map<number, Adhikaram>;
  sectionMap?: Map<string, Paal>;
} = {};

// ── Data loaders ───────────────────────────────────────────────────────────────

export async function getKurals(): Promise<Kural[]> {
  if (!cache.kurals) {
    const rows = await getSql()`
      SELECT id, tamil, transliteration, english, explanation, mv_explanation,
             chapter_id, section, kural_number, keywords
      FROM kurals ORDER BY id
    `;
    cache.kurals = rows as unknown as Kural[];
  }
  return cache.kurals;
}

export async function getKuralMap(): Promise<Map<number, Kural>> {
  if (!cache.kuralMap) {
    cache.kuralMap = new Map((await getKurals()).map(k => [k.id, k]));
  }
  return cache.kuralMap;
}

export async function getChapters(): Promise<Adhikaram[]> {
  if (!cache.chapters) {
    const rows = await getSql()`
      SELECT id, name_tamil, name_english, section, description,
             illustration_url, illustration_theme, kural_range
      FROM chapters ORDER BY id
    `;
    cache.chapters = rows as unknown as Adhikaram[];
  }
  return cache.chapters;
}

export async function getChapterMap(): Promise<Map<number, Adhikaram>> {
  if (!cache.chapterMap) {
    cache.chapterMap = new Map((await getChapters()).map(c => [c.id, c]));
  }
  return cache.chapterMap;
}

export async function getSections(): Promise<Paal[]> {
  if (!cache.sections) {
    const rows = await getSql()`
      SELECT id, name_tamil, name_english, chapter_range, chapter_count
      FROM sections ORDER BY chapter_range[1]
    `;
    cache.sections = rows as unknown as Paal[];
  }
  return cache.sections;
}

export async function getSectionMap(): Promise<Map<string, Paal>> {
  if (!cache.sectionMap) {
    cache.sectionMap = new Map((await getSections()).map(s => [s.id, s]));
  }
  return cache.sectionMap;
}

// ── Search index (built in-memory from DB data) ────────────────────────────────

function extractTrigrams(text: string): string[] {
  const result: string[] = [];
  const n = text.normalize('NFC').toLowerCase();
  for (let i = 0; i <= n.length - 3; i++) result.push(n.slice(i, i + 3));
  return result;
}

function extractWords(text: string): string[] {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^a-z\u0B80-\u0BFF\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 3);
}

function addToIndex(index: Record<string, number[]>, key: string, id: number) {
  if (!index[key]) index[key] = [];
  if (!index[key].includes(id)) index[key].push(id);
}

export async function getSearchIndex(): Promise<SearchIndex> {
  if (!cache.searchIndex) {
    const [kurals, chapters] = await Promise.all([getKurals(), getChapters()]);
    const chapterMap = new Map(chapters.map(c => [c.id, c]));

    const trigrams: Record<string, number[]> = {};
    const words: Record<string, number[]> = {};
    const docs: Record<string, SearchDoc> = {};

    for (const k of kurals) {
      const chapter = chapterMap.get(k.chapter_id);
      docs[String(k.id)] = {
        id: k.id,
        chapter_id: k.chapter_id,
        section: k.section,
        tamil: k.tamil,
        transliteration: k.transliteration,
        english: k.english,
        chapter_name_en: chapter?.name_english ?? '',
        chapter_name_ta: chapter?.name_tamil ?? '',
      };

      const indexText = [k.english, k.explanation, k.transliteration, k.tamil].join(' ');
      for (const tg of extractTrigrams(indexText)) addToIndex(trigrams, tg, k.id);
      for (const w of extractWords(indexText)) addToIndex(words, w, k.id);
    }

    cache.searchIndex = {
      trigrams,
      words,
      docs,
      meta: {
        total_kurals: kurals.length,
        total_trigrams: Object.keys(trigrams).length,
        total_words: Object.keys(words).length,
        generated_at: new Date().toISOString(),
      },
    };
  }
  return cache.searchIndex;
}
