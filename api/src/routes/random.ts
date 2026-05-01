import { Hono } from 'hono';
import { ok, err } from '../utils/response.ts';
import { getKurals, getChapterMap } from '../utils/data.ts';

const random = new Hono();

const VALID_SECTIONS = new Set(['aram', 'porul', 'inbam']);

// GET /api/random — random kural
// GET /api/random?section=aram — random from a section
random.get('/', async (c) => {
  // Never cache random responses
  c.header('Cache-Control', 'no-store');

  const sectionFilter = c.req.query('section')?.toLowerCase();
  if (sectionFilter && !VALID_SECTIONS.has(sectionFilter)) {
    return err(c, 400, 'Section must be one of: aram, porul, inbam');
  }

  const [allKurals, chapterMap] = await Promise.all([getKurals(), getChapterMap()]);

  const pool = sectionFilter
    ? allKurals.filter(k => k.section === sectionFilter)
    : allKurals;

  if (pool.length === 0) return err(c, 404, 'No kurals found');

  const kural = pool[Math.floor(Math.random() * pool.length)];
  const chapter = chapterMap.get(kural.chapter_id);

  return ok(c, {
    ...kural,
    chapter: chapter
      ? {
          id: chapter.id,
          name_tamil: chapter.name_tamil,
          name_english: chapter.name_english,
          illustration_url: chapter.illustration_url,
        }
      : null,
  });
});

export default random;
