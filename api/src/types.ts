// Canonical data types — mirrors data/scripts/build-database.ts

export interface Kural {
  id: number;
  tamil: string;
  transliteration: string;
  english: string;
  explanation: string;
  mv_explanation: string;
  chapter_id: number;
  section: 'aram' | 'porul' | 'inbam';
  kural_number: number;
  keywords: string[];
}

export interface Adhikaram {
  id: number;
  name_tamil: string;
  name_english: string;
  section: 'aram' | 'porul' | 'inbam';
  description: string;
  illustration_url: string;
  illustration_theme: string;
  kural_range: [number, number];
}

export interface Paal {
  id: 'aram' | 'porul' | 'inbam';
  name_tamil: string;
  name_english: string;
  chapter_range: [number, number];
  chapter_count: number;
}

export interface SearchDoc {
  id: number;
  chapter_id: number;
  section: 'aram' | 'porul' | 'inbam';
  tamil: string;
  transliteration: string;
  english: string;
  chapter_name_en: string;
  chapter_name_ta: string;
}

export interface SearchIndex {
  trigrams: Record<string, number[]>;
  words: Record<string, number[]>;
  docs: Record<string, SearchDoc>;
  meta: {
    total_kurals: number;
    total_trigrams: number;
    total_words: number;
    generated_at: string;
  };
}


/**
 * Shape of a successful response produced by `ok()`.
 */
export interface ApiSuccess<T = unknown> {
  data: T;
  meta: Record<string, unknown> & { timestamp: string };
}

/**
 * Shape of an error response produced by `err()`.
 */
export interface ApiError {
  error: {
    status: number;
    message: string;
    tamil_message: string;
  };
}
