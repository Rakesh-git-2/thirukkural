import { Hono } from 'hono';
import type { Env } from '../types.ts';
import { ok } from '../utils/response.ts';
import { getKurals, getChapters, getSections } from '../utils/data.ts';

const stats = new Hono<{ Bindings: Env }>();

// GET /api/stats — aggregate counts and section breakdowns
stats.get('/', async (c) => {
  const [allKurals, allChapters, allSections] = await Promise.all([
    getKurals(c.env),
    getChapters(c.env),
    getSections(c.env),
  ]);

  const bySection = {
    aram: allKurals.filter(k => k.section === 'aram').length,
    porul: allKurals.filter(k => k.section === 'porul').length,
    inbam: allKurals.filter(k => k.section === 'inbam').length,
  };

  return ok(c, {
    total_kurals: allKurals.length,
    total_chapters: allChapters.length,
    total_sections: allSections.length,
    by_section: bySection,
    sections: allSections.map(s => ({
      id: s.id,
      name_tamil: s.name_tamil,
      name_english: s.name_english,
      chapter_count: s.chapter_count,
      kural_count: bySection[s.id],
    })),
  });
});

export default stats;
