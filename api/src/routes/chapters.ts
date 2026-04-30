import { Hono } from 'hono';
import type { Env } from '../types.ts';
import { ok, err } from '../utils/response.ts';
import { getChapters, getChapterMap, getKurals } from '../utils/data.ts';

const chapters = new Hono<{ Bindings: Env }>();

// GET /api/chapters — list all 133 chapters
chapters.get('/', async (c) => {
  const chapterList = await getChapters(c.env);
  return ok(c, chapterList, { total: chapterList.length });
});

// GET /api/chapters/:id — chapter info + all 10 kurals
chapters.get('/:id', async (c) => {
  const id = parseInt(c.req.param('id'), 10);
  if (isNaN(id) || id < 1 || id > 133) {
    return err(c, 400, 'Chapter ID must be between 1 and 133');
  }

  const [chapterMap, allKurals] = await Promise.all([
    getChapterMap(c.env),
    getKurals(c.env),
  ]);

  const chapter = chapterMap.get(id);
  if (!chapter) return err(c, 404, `Chapter ${id} not found`);

  const chapterKurals = allKurals.filter(k => k.chapter_id === id);

  return ok(c, {
    ...chapter,
    kurals: chapterKurals,
  });
});

export default chapters;
