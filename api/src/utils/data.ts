/**
 * Data loader — fetches JSON data files from ASSETS binding.
 *
 * In development, Wrangler serves files from ../data/ via the ASSETS fetcher.
 * In production, files are bundled as Workers Assets.
 *
 * Results are cached in memory per isolate lifecycle.
 */
import type { Env, Kural, Adhikaram, Paal, SearchIndex } from '../types.ts';

const cache: {
  kurals?: Kural[];
  chapters?: Adhikaram[];
  sections?: Paal[];
  searchIndex?: SearchIndex;
  kuralMap?: Map<number, Kural>;
  chapterMap?: Map<number, Adhikaram>;
  sectionMap?: Map<string, Paal>;
} = {};

async function fetchJson<T>(env: Env, path: string): Promise<T> {
  const res = await env.ASSETS.fetch(`http://assets/${path}`);
  if (!res.ok) throw new Error(`Failed to load ${path}: ${res.status}`);
  return res.json<T>();
}

export async function getKurals(env: Env): Promise<Kural[]> {
  if (!cache.kurals) {
    cache.kurals = await fetchJson<Kural[]>(env, 'kurals.json');
  }
  return cache.kurals;
}

export async function getKuralMap(env: Env): Promise<Map<number, Kural>> {
  if (!cache.kuralMap) {
    const kurals = await getKurals(env);
    cache.kuralMap = new Map(kurals.map(k => [k.id, k]));
  }
  return cache.kuralMap;
}

export async function getChapters(env: Env): Promise<Adhikaram[]> {
  if (!cache.chapters) {
    cache.chapters = await fetchJson<Adhikaram[]>(env, 'chapters.json');
  }
  return cache.chapters;
}

export async function getChapterMap(env: Env): Promise<Map<number, Adhikaram>> {
  if (!cache.chapterMap) {
    const chapters = await getChapters(env);
    cache.chapterMap = new Map(chapters.map(c => [c.id, c]));
  }
  return cache.chapterMap;
}

export async function getSections(env: Env): Promise<Paal[]> {
  if (!cache.sections) {
    cache.sections = await fetchJson<Paal[]>(env, 'sections.json');
  }
  return cache.sections;
}

export async function getSectionMap(env: Env): Promise<Map<string, Paal>> {
  if (!cache.sectionMap) {
    const sections = await getSections(env);
    cache.sectionMap = new Map(sections.map(s => [s.id, s]));
  }
  return cache.sectionMap;
}

export async function getSearchIndex(env: Env): Promise<SearchIndex> {
  if (!cache.searchIndex) {
    cache.searchIndex = await fetchJson<SearchIndex>(env, 'search-index.json');
  }
  return cache.searchIndex;
}
