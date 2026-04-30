import { describe, it, expect } from 'vitest';
import { env } from 'cloudflare:test';
import app from '../index.ts';

describe('GET /api/kurals/:id', () => {
  it('returns kural 1 with correct shape', async () => {
    const res = await app.request('/api/kurals/1', {}, env);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data.id).toBe(1);
    expect(typeof body.data.tamil).toBe('string');
    expect(body.data.chapter).toBeDefined();
    expect(body.meta.timestamp).toBeDefined();
  });

  it('returns kural 1330 (last)', async () => {
    const res = await app.request('/api/kurals/1330', {}, env);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data.id).toBe(1330);
  });

  it('returns 400 for id=0', async () => {
    const res = await app.request('/api/kurals/0', {}, env);
    expect(res.status).toBe(400);
  });

  it('returns 400 for id=1331', async () => {
    const res = await app.request('/api/kurals/1331', {}, env);
    expect(res.status).toBe(400);
  });

  it('returns 400 for non-numeric id', async () => {
    const res = await app.request('/api/kurals/abc', {}, env);
    expect(res.status).toBe(400);
  });

  it('returns 400 for negative id', async () => {
    const res = await app.request('/api/kurals/-1', {}, env);
    expect(res.status).toBe(400);
  });
});

describe('GET /api/kurals?q= (search)', () => {
  it('returns 400 when q param is absent', async () => {
    const res = await app.request('/api/kurals', {}, env);
    expect(res.status).toBe(400);
  });

  it('returns 400 when q is too short (< 2 chars)', async () => {
    const res = await app.request('/api/kurals?q=a', {}, env);
    expect(res.status).toBe(400);
  });

  it('returns array of results for English query', async () => {
    const res = await app.request('/api/kurals?q=virtue', {}, env);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body.data)).toBe(true);
  });

  it('returns empty array for query with no matches', async () => {
    const res = await app.request('/api/kurals?q=xyzzyqqqq', {}, env);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body.data)).toBe(true);
  });

  it('each result has id, tamil, english, chapter_id', async () => {
    const res = await app.request('/api/kurals?q=rain', {}, env);
    const body = await res.json();
    if (body.data.length > 0) {
      const r = body.data[0];
      expect(r).toHaveProperty('id');
      expect(r).toHaveProperty('tamil');
      expect(r).toHaveProperty('english');
      expect(r).toHaveProperty('chapter_id');
    }
  });
});

describe('GET /api/random', () => {
  it('returns a kural with required fields', async () => {
    const res = await app.request('/api/random', {}, env);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data.id).toBeGreaterThanOrEqual(1);
    expect(body.data.id).toBeLessThanOrEqual(1330);
  });

  it('accepts section filter', async () => {
    const res = await app.request('/api/random?section=aram', {}, env);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data.section).toBe('aram');
  });

  it('returns 400 for invalid section', async () => {
    const res = await app.request('/api/random?section=invalid', {}, env);
    expect(res.status).toBe(400);
  });
});

describe('GET /api/stats', () => {
  it('returns stats with total_kurals=1330', async () => {
    const res = await app.request('/api/stats', {}, env);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data.total_kurals).toBe(1330);
    expect(body.data.total_chapters).toBe(133);
  });
});
