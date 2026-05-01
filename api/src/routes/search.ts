import { Hono } from 'hono';
import { ok, err } from '../utils/response.ts';
import { getSearchIndex } from '../utils/data.ts';
import { search } from '../utils/search.ts';

const searchRoute = new Hono();

// GET /api/kurals?q=QUERY&limit=20
searchRoute.get('/', async (c) => {
  // Search results are query-dependent; cache for 5 minutes
  c.header('Cache-Control', 'public, max-age=300');

  const q = c.req.query('q')?.trim() ?? '';
  const limit = Math.min(parseInt(c.req.query('limit') ?? '20', 10), 50);

  if (!q) {
    return err(c, 400, 'Query parameter "q" is required');
  }
  if (q.length < 2) {
    return err(c, 400, 'Query must be at least 2 characters');
  }

  const index = await getSearchIndex();
  const results = search(index, q, limit);

  return ok(c, results, { query: q, total: results.length, limit });
});

export default searchRoute;
