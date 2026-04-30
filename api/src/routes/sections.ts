import { Hono } from 'hono';
import type { Env } from '../types.ts';
import { ok, err } from '../utils/response.ts';
import { getSections, getSectionMap, getChapters } from '../utils/data.ts';

const sections = new Hono<{ Bindings: Env }>();

const VALID_SECTIONS = new Set(['aram', 'porul', 'inbam']);

// GET /api/sections — list all 3 paals
sections.get('/', async (c) => {
  const sectionList = await getSections(c.env);
  return ok(c, sectionList);
});

// GET /api/sections/:paal — section overview + chapter list
sections.get('/:paal', async (c) => {
  const paal = c.req.param('paal').toLowerCase();
  if (!VALID_SECTIONS.has(paal)) {
    return err(c, 400, 'Section must be one of: aram, porul, inbam');
  }

  const [sectionMap, allChapters] = await Promise.all([
    getSectionMap(c.env),
    getChapters(c.env),
  ]);

  const section = sectionMap.get(paal);
  if (!section) return err(c, 404, `Section "${paal}" not found`);

  const sectionChapters = allChapters.filter(ch => ch.section === paal);

  return ok(c, {
    ...section,
    chapters: sectionChapters,
  });
});

export default sections;
