/**
 * Thirukkural API — Cloudflare Worker
 *
 * Routes:
 *   GET /api/kurals/:id           → Single kural + chapter context
 *   GET /api/kurals?q=QUERY       → Full-text search (Tamil + English)
 *   GET /api/chapters             → All 133 chapters
 *   GET /api/chapters/:id         → Chapter + its 10 kurals
 *   GET /api/sections             → All 3 sections
 *   GET /api/sections/:paal       → Section + chapter list
 *   GET /api/random               → Random kural
 *   GET /api/random?section=aram  → Random from section
 *   GET /api/stats                → Aggregate stats
 */

import { Hono } from 'hono';
import type { Env } from './types.ts';
import { cors } from './middleware/cors.ts';
import { etag } from './middleware/cache.ts';
import { rateLimit } from './middleware/rateLimit.ts';
import { err } from './utils/response.ts';
import kuralsRoute from './routes/kurals.ts';
import searchRoute from './routes/search.ts';
import chaptersRoute from './routes/chapters.ts';
import sectionsRoute from './routes/sections.ts';
import randomRoute from './routes/random.ts';
import statsRoute from './routes/stats.ts';

const app = new Hono<{ Bindings: Env }>();

// ── Global middleware ──────────────────────────────────────────────────────────
app.use('*', cors);
app.use('*', rateLimit);
app.use('*', etag);

// ── Routes ─────────────────────────────────────────────────────────────────────
// Note: search (GET /api/kurals?q=) must come before /api/kurals/:id
app.route('/api/kurals', searchRoute);   // handles ?q= queries
app.route('/api/kurals', kuralsRoute);   // handles /:id
app.route('/api/chapters', chaptersRoute);
app.route('/api/sections', sectionsRoute);
app.route('/api/random', randomRoute);
app.route('/api/stats', statsRoute);

// ── Root / health ──────────────────────────────────────────────────────────────
app.get('/', (c) => {
  return c.json({
    name: 'Thirukkural API',
    version: '1.0.0',
    description: 'Personal learning project — REST API for all 1330 Thirukkural couplets',
    notice: 'This is a personal, non-commercial learning project. Tamil verse is public domain (~2nd century BCE). Commentaries sourced from dailyprojectthirukkural.blogspot.com — rights belong to respective authors. Not for commercial use.',
    endpoints: [
      'GET /api/kurals/:id',
      'GET /api/kurals?q=QUERY',
      'GET /api/chapters',
      'GET /api/chapters/:id',
      'GET /api/sections',
      'GET /api/sections/:paal',
      'GET /api/random',
      'GET /api/random?section=aram',
      'GET /api/stats',
    ],
    docs: '/api-docs',
  });
});

// ── 404 fallback ───────────────────────────────────────────────────────────────
app.notFound((c) => err(c, 404, 'Endpoint not found'));

// ── Error handler ──────────────────────────────────────────────────────────────
app.onError((error, c) => {
  console.error('Unhandled error:', error);
  return err(c, 500, 'An unexpected error occurred');
});

export default app;
