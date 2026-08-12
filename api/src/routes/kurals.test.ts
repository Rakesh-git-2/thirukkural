import { describe, it, expect, vi, beforeAll } from 'vitest';
import app from '../index.ts';
import { okJson } from '../test-utils.ts';

// ── Mock the data layer so tests run without a real DB ─────────────────────────
const mockKurals = [
  { id: 1,    tamil: 'அகர முதல', transliteration: 'agara mudala', english: 'A as its first', explanation: 'God is first', mv_explanation: '', chapter_id: 1, section: 'aram' as const, kural_number: 1, keywords: [] },
  { id: 2,    tamil: 'கற்றதனால்',  transliteration: 'katradhanal',  english: 'rain virtue',   explanation: 'Rain brings wealth', mv_explanation: '', chapter_id: 1, section: 'aram' as const, kural_number: 2, keywords: [] },
  { id: 1330, tamil: 'ஊடல் உணர்தல்', transliteration: 'uudal',     english: 'joy of union',  explanation: 'Love reconciled', mv_explanation: '', chapter_id: 133, section: 'inbam' as const, kural_number: 10, keywords: [] },
];

const mockChapters = [
  { id: 1,   name_tamil: 'கடவுள் வாழ்த்து', name_english: 'Praise of God',         section: 'aram' as const,  description: '', illustration_url: '/images/chapters/001.svg', illustration_theme: '', kural_range: [1, 10]   as [number,number] },
  { id: 133, name_tamil: 'ஊடல் உவகை',       name_english: 'Joy of Reconciliation', section: 'inbam' as const, description: '', illustration_url: '/images/chapters/133.svg', illustration_theme: '', kural_range: [1321, 1330] as [number,number] },
];

const mockSections = [
  { id: 'aram'  as const, name_tamil: 'அறத்துப்பால்', name_english: 'Virtue', chapter_range: [1,38]    as [number,number], chapter_count: 38 },
  { id: 'porul' as const, name_tamil: 'பொருட்பால்',  name_english: 'Wealth', chapter_range: [39,108]  as [number,number], chapter_count: 70 },
  { id: 'inbam' as const, name_tamil: 'காமத்துப்பால்', name_english: 'Love', chapter_range: [109,133] as [number,number], chapter_count: 25 },
];

vi.mock('../utils/data.ts', () => ({
  getKurals:     async () => mockKurals,
  getKuralMap:   async () => new Map(mockKurals.map(k => [k.id, k])),
  getChapters:   async () => mockChapters,
  getChapterMap: async () => new Map(mockChapters.map(c => [c.id, c])),
  getSections:   async () => mockSections,
  getSectionMap: async () => new Map(mockSections.map(s => [s.id, s])),
  getSearchIndex: async () => ({
    trigrams: { 'vir': [2], 'irt': [2], 'rtu': [2] },
    words: { 'rain': [2], 'virtue': [2] },
    docs: {
      '2': { id: 2, chapter_id: 1, section: 'aram', tamil: 'கற்றதனால்', transliteration: 'katradhanal', english: 'rain virtue', chapter_name_en: 'Praise of God', chapter_name_ta: 'கடவுள் வாழ்த்து' },
    },
    meta: { total_kurals: 3, total_trigrams: 3, total_words: 2, generated_at: '2024-01-01T00:00:00.000Z' },
  }),
}));

// ── /api/kurals/:id ────────────────────────────────────────────────────────────
describe('GET /api/kurals/:id', () => {
  it('returns kural 1 with correct shape', async () => {
    const res = await app.request('/api/kurals/1');
    expect(res.status).toBe(200);
    const body = await okJson(res);
    expect(body.data.id).toBe(1);
    expect(typeof body.data.tamil).toBe('string');
    expect(body.data.chapter).toBeDefined();
    expect(body.meta.timestamp).toBeDefined();
  });

  it('returns kural 1330 (last)', async () => {
    const res = await app.request('/api/kurals/1330');
    expect(res.status).toBe(200);
    const body = await okJson(res);
    expect(body.data.id).toBe(1330);
  });

  it('returns 400 for id=0', async () => {
    const res = await app.request('/api/kurals/0');
    expect(res.status).toBe(400);
  });

  it('returns 400 for id=1331', async () => {
    const res = await app.request('/api/kurals/1331');
    expect(res.status).toBe(400);
  });

  it('returns 400 for non-numeric id', async () => {
    const res = await app.request('/api/kurals/abc');
    expect(res.status).toBe(400);
  });

  it('returns 400 for negative id', async () => {
    const res = await app.request('/api/kurals/-1');
    expect(res.status).toBe(400);
  });
});

// ── /api/kurals?q= (search) ────────────────────────────────────────────────────
describe('GET /api/kurals?q= (search)', () => {
  it('returns 400 when q param is absent', async () => {
    const res = await app.request('/api/kurals');
    expect(res.status).toBe(400);
  });

  it('returns 400 when q is too short (< 2 chars)', async () => {
    const res = await app.request('/api/kurals?q=a');
    expect(res.status).toBe(400);
  });

  it('returns array of results for English query', async () => {
    const res = await app.request('/api/kurals?q=virtue');
    expect(res.status).toBe(200);
    const body = await okJson(res);
    expect(Array.isArray(body.data)).toBe(true);
  });

  it('returns empty array for query with no matches', async () => {
    const res = await app.request('/api/kurals?q=xyzzyqqqq');
    expect(res.status).toBe(200);
    const body = await okJson(res);
    expect(Array.isArray(body.data)).toBe(true);
  });

  it('each result has id, tamil, english, chapter_id', async () => {
    const res = await app.request('/api/kurals?q=rain');
    const body = await okJson(res);
    if (body.data.length > 0) {
      const r = body.data[0];
      expect(r).toHaveProperty('id');
      expect(r).toHaveProperty('tamil');
      expect(r).toHaveProperty('english');
      expect(r).toHaveProperty('chapter_id');
    }
  });
});

// ── /api/random ────────────────────────────────────────────────────────────────
describe('GET /api/random', () => {
  it('returns a kural with required fields', async () => {
    const res = await app.request('/api/random');
    expect(res.status).toBe(200);
    const body = await okJson(res);
    expect(body.data.id).toBeGreaterThanOrEqual(1);
    expect(body.data.id).toBeLessThanOrEqual(1330);
  });

  it('accepts section filter', async () => {
    const res = await app.request('/api/random?section=aram');
    expect(res.status).toBe(200);
    const body = await okJson(res);
    expect(body.data.section).toBe('aram');
  });

  it('returns 400 for invalid section', async () => {
    const res = await app.request('/api/random?section=invalid');
    expect(res.status).toBe(400);
  });

  it('sets Cache-Control: no-store', async () => {
    const res = await app.request('/api/random');
    expect(res.headers.get('cache-control')).toBe('no-store');
  });
});

// ── /api/stats ─────────────────────────────────────────────────────────────────
describe('GET /api/stats', () => {
  it('returns stats with correct shape', async () => {
    const res = await app.request('/api/stats');
    expect(res.status).toBe(200);
    const body = await okJson(res);
    expect(typeof body.data.total_kurals).toBe('number');
    expect(typeof body.data.total_chapters).toBe('number');
    expect(body.data.by_section).toHaveProperty('aram');
    expect(body.data.by_section).toHaveProperty('porul');
    expect(body.data.by_section).toHaveProperty('inbam');
  });
});
