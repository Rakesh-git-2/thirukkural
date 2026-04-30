// Canonical data types — mirrors API response shapes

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
  chapter?: ChapterSummary;
}

export interface ChapterSummary {
  id: number;
  name_tamil: string;
  name_english: string;
  illustration_url: string;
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
  kurals?: Kural[];
}

export interface Paal {
  id: 'aram' | 'porul' | 'inbam';
  name_tamil: string;
  name_english: string;
  chapter_range: [number, number];
  chapter_count: number;
  chapters?: Adhikaram[];
}

export interface SearchResult {
  id: number;
  score: number;
  tamil: string;
  transliteration: string;
  english: string;
  chapter_id: number;
  section: 'aram' | 'porul' | 'inbam';
  chapter_name_en: string;
  chapter_name_ta: string;
}

export interface ApiResponse<T> {
  data: T;
  meta: {
    timestamp: string;
    [key: string]: unknown;
  };
}

export const SECTION_LABELS: Record<'aram' | 'porul' | 'inbam', { tamil: string; english: string; color: string }> = {
  aram:   { tamil: 'அறத்துப்பால்', english: 'Virtue',  color: 'maroon' },
  porul:  { tamil: 'பொருட்பால்',   english: 'Wealth',  color: 'teal'   },
  inbam:  { tamil: 'காமத்துப்பால்', english: 'Love',    color: 'saffron' },
};
