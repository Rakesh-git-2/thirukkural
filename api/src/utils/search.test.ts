import { describe, it, expect } from 'vitest';
import { search, type SearchResult } from './search.ts';
import type { SearchIndex } from '../types.ts';

const mockIndex: SearchIndex = {
  docs: {
    '1': {
      id: 1,
      chapter_id: 1,
      section: 'aram',
      tamil: 'அகர முதல எழுத்தெல்லாம் ஆதி',
      transliteration: 'akara mudala',
      english: 'A as its first of letters every speech maintains',
      chapter_name_en: 'The Praise of God',
      chapter_name_ta: 'கடவுள் வாழ்த்து',
    },
    '2': {
      id: 2,
      chapter_id: 1,
      section: 'aram',
      tamil: 'கற்றதனால் ஆய பயனென்கொல்',
      transliteration: 'katradhanal',
      english: 'rain virtue wealth prosperity',
      chapter_name_en: 'The Praise of God',
      chapter_name_ta: 'கடவுள் வாழ்த்து',
    },
    '3': {
      id: 3,
      chapter_id: 2,
      section: 'aram',
      tamil: 'கற்றதனால்',
      transliteration: 'katradhanal aaya',
      english: 'learning benefits education',
      chapter_name_en: 'The Excellence of Rain',
      chapter_name_ta: 'வான்சிறப்பு',
    },
  },
  trigrams: {
    'let': [1],
    'ett': [1],
    'tte': [1],
    'ter': [1],
    'ers': [1],
    'rai': [2],
    'ain': [2],
    'vir': [2],
    'irt': [2],
    'rtu': [2],
    'lea': [3],
    'ear': [3],
    'arn': [3],
  },
  words: {
    'letters': [1],
    'speech': [1],
    'maintains': [1],
    'rain': [2],
    'virtue': [2],
    'wealth': [2],
    'prosperity': [2],
    'learning': [3],
    'benefits': [3],
    'education': [3],
    'கற்றதனால்': [2, 3],
  },
  meta: {
    total_kurals: 3,
    total_trigrams: 13,
    total_words: 11,
    generated_at: '2024-01-01T00:00:00.000Z',
  },
};

describe('search()', () => {
  it('returns [] for query shorter than 2 chars', () => {
    expect(search(mockIndex, 'a')).toEqual([]);
    expect(search(mockIndex, '')).toEqual([]);
  });

  it('returns [] when no matches found', () => {
    expect(search(mockIndex, 'xyzzy')).toEqual([]);
  });

  it('word match scores 3× per matching word (plus trigram contributions)', () => {
    const results = search(mockIndex, 'letters');
    expect(results).toHaveLength(1);
    expect(results[0].id).toBe(1);
    // 3 (word) + 5 trigrams (let, ett, tte, ter, ers) = 8
    expect(results[0].score).toBe(8);
  });

  it('trigram match scores 1× per matching trigram', () => {
    // 'let' is only a trigram in the index (not a word), and it's 3 chars
    // 'let' → trigram match for doc 1, score = 1
    const results = search(mockIndex, 'let');
    expect(results).toHaveLength(1);
    expect(results[0].id).toBe(1);
    expect(results[0].score).toBe(1);
  });

  it('multiple word matches accumulate score', () => {
    const results = search(mockIndex, 'rain virtue');
    const doc2 = results.find(r => r.id === 2);
    expect(doc2).toBeDefined();
    // 6 (words: rain+virtue) + 5 trigrams (rai, ain, vir, irt, rtu) = 11
    expect(doc2!.score).toBe(11);
  });

  it('filters out English stop words', () => {
    // 'the', 'and', 'of' are all stop words — should produce no word matches
    const results = search(mockIndex, 'the and of');
    // No word or trigram matches for these stop words → should be empty or only trigram hits
    // 'the' → trigrams: 'the' not in index; 'and' → 'and' not in index
    expect(results).toEqual([]);
  });

  it('filters out English words shorter than 3 chars', () => {
    // 'is', 'or', 'an' are < 3 chars or stop words
    const results = search(mockIndex, 'is or');
    expect(results).toEqual([]);
  });

  it('respects limit parameter', () => {
    const results = search(mockIndex, 'rain virtue wealth learning', 1);
    expect(results).toHaveLength(1);
  });

  it('returns results sorted by score descending', () => {
    // 'rain virtue' matches doc2 with score 6; 'learning' matches doc3 with score 3
    const results = search(mockIndex, 'rain virtue learning');
    expect(results[0].score).toBeGreaterThanOrEqual(results[1]?.score ?? 0);
  });

  it('matches Tamil Unicode tokens via word lookup', () => {
    const results = search(mockIndex, 'கற்றதனால்');
    expect(results.length).toBeGreaterThan(0);
    const ids = results.map(r => r.id);
    expect(ids).toContain(2);
    expect(ids).toContain(3);
    // Each gets score 3 from word match
    results.forEach(r => expect(r.score).toBeGreaterThanOrEqual(3));
  });

  it('result shape contains expected fields', () => {
    const results = search(mockIndex, 'letters');
    const r = results[0];
    expect(r).toHaveProperty('id');
    expect(r).toHaveProperty('score');
    expect(r).toHaveProperty('tamil');
    expect(r).toHaveProperty('transliteration');
    expect(r).toHaveProperty('english');
    expect(r).toHaveProperty('chapter_id');
    expect(r).toHaveProperty('section');
    expect(r).toHaveProperty('chapter_name_en');
    expect(r).toHaveProperty('chapter_name_ta');
  });
});
