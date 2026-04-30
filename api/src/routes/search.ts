import { Hono } from 'hono';
import type { Env } from '../types.ts';
import { ok, err } from '../utils/response.ts';
import { getSearchIndex } from '../utils/data.ts';
import { search } from '../utils/search.ts';

const searchRoute = new Hono<{ Bindings: Env }>();

// GET /api/kurals?q=QUERY&limit=20&lang=ta|en
searchRoute.get('/', async (c) => {
  const q = c.req.query('q')?.trim() ?? '';
  const limit = Math.min(parseInt(c.req.query('limit') ?? '20', 10), 50);

  if (!q) {
    return err(c, 400, 'Query parameter "q" is required');
  }
  if (q.length < 2) {
    return err(c, 400, 'Query must be at least 2 characters');
  }

  const index = await getSearchIndex(c.env);
  const results = search(index, q, limit);

  return ok(c, results, {
    query: q,
    total: results.length,
    limit,
  });
});

export default searchRoute;
