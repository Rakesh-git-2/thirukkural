import { Hono } from 'hono';
import type { Env } from '../types.ts';
import { ok, err } from '../utils/response.ts';
import { getKuralMap, getChapterMap } from '../utils/data.ts';

const kurals = new Hono<{ Bindings: Env }>();

// GET /api/kurals/:id
kurals.get('/:id', async (c) => {
  const id = parseInt(c.req.param('id'), 10);
  if (isNaN(id) || id < 1 || id > 1330) {
    return err(c, 400, 'Kural ID must be between 1 and 1330');
  }

  const [kuralMap, chapterMap] = await Promise.all([
    getKuralMap(c.env),
    getChapterMap(c.env),
  ]);

  const kural = kuralMap.get(id);
  if (!kural) return err(c, 404, `Kural ${id} not found`);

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

export default kurals;
