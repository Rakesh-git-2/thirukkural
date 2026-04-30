import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getKural, searchKurals, getChapters, getChapter, getRandomKural, getStats } from './api.ts';

const mockFetch = vi.fn();
vi.stubGlobal('fetch', mockFetch);

function mockOk(data: unknown) {
  return Promise.resolve({
    ok: true,
    status: 200,
    json: () => Promise.resolve({ data, meta: { timestamp: new Date().toISOString() } }),
    text: () => Promise.resolve(''),
  } as unknown as Response);
}

function mockError(status: number, body = '') {
  return Promise.resolve({
    ok: false,
    status,
    json: () => Promise.reject(new Error()),
    text: () => Promise.resolve(body),
  } as unknown as Response);
}

beforeEach(() => {
  mockFetch.mockReset();
});

describe('getKural()', () => {
  it('fetches /api/kurals/:id', async () => {
    mockFetch.mockReturnValueOnce(mockOk({ id: 42 }));
    const result = await getKural(42);
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/kurals/42'),
      expect.any(Object),
    );
    expect((result as any).id).toBe(42);
  });

  it('throws on non-ok response', async () => {
    mockFetch.mockReturnValueOnce(mockError(404, 'not found'));
    await expect(getKural(9999)).rejects.toThrow('API 404');
  });
});

describe('searchKurals()', () => {
  it('encodes the query in the URL', async () => {
    mockFetch.mockReturnValueOnce(mockOk([]));
    await searchKurals('virtue wealth');
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining('q=virtue%20wealth'),
      expect.any(Object),
    );
  });

  it('passes limit parameter', async () => {
    mockFetch.mockReturnValueOnce(mockOk([]));
    await searchKurals('rain', 5);
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining('limit=5'),
      expect.any(Object),
    );
  });

  it('encodes Tamil query correctly', async () => {
    mockFetch.mockReturnValueOnce(mockOk([]));
    await searchKurals('அறம்');
    const url = mockFetch.mock.calls[0][0] as string;
    expect(url).toContain('/api/kurals?q=');
    // Should be percent-encoded Tamil unicode
    expect(url).not.toContain('அறம்');
  });
});

describe('getChapters()', () => {
  it('fetches /api/chapters', async () => {
    mockFetch.mockReturnValueOnce(mockOk([]));
    await getChapters();
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/chapters'),
      expect.any(Object),
    );
  });
});

describe('getChapter()', () => {
  it('fetches /api/chapters/:id', async () => {
    mockFetch.mockReturnValueOnce(mockOk({ id: 1 }));
    await getChapter(1);
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/chapters/1'),
      expect.any(Object),
    );
  });
});

describe('getRandomKural()', () => {
  it('fetches /api/random without section', async () => {
    mockFetch.mockReturnValueOnce(mockOk({ id: 100 }));
    await getRandomKural();
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/random'),
      expect.any(Object),
    );
    const url = mockFetch.mock.calls[0][0] as string;
    expect(url).not.toContain('section=');
  });

  it('includes section param when provided', async () => {
    mockFetch.mockReturnValueOnce(mockOk({ id: 50, section: 'aram' }));
    await getRandomKural('aram');
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining('section=aram'),
      expect.any(Object),
    );
  });
});

describe('getStats()', () => {
  it('fetches /api/stats', async () => {
    mockFetch.mockReturnValueOnce(mockOk({ total_kurals: 1330 }));
    const result = await getStats();
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/stats'),
      expect.any(Object),
    );
    expect((result as any).total_kurals).toBe(1330);
  });
});
