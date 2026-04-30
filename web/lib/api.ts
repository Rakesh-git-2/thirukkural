/**
 * API client for the Thirukkural Worker API.
 * Used in Next.js Server Components (SSG) and client-side fetches.
 */

import type { Kural, Adhikaram, Paal, SearchResult, ApiResponse } from './types.ts';

// In dev, the Worker runs on port 8787. In production, use the deployed URL.
const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? 'https://thirukkural-api.workers.dev';

async function apiFetch<T>(path: string): Promise<T> {
  const url = `${API_BASE}${path}`;
  const res = await fetch(url, { next: { revalidate: false } });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`API ${res.status}: ${text.slice(0, 200)}`);
  }
  const json: ApiResponse<T> = await res.json();
  return json.data;
}

export async function getKural(id: number): Promise<Kural> {
  return apiFetch<Kural>(`/api/kurals/${id}`);
}

export async function searchKurals(query: string, limit = 20): Promise<SearchResult[]> {
  return apiFetch<SearchResult[]>(
    `/api/kurals?q=${encodeURIComponent(query)}&limit=${limit}`,
  );
}

export async function getChapters(): Promise<Adhikaram[]> {
  return apiFetch<Adhikaram[]>('/api/chapters');
}

export async function getChapter(id: number): Promise<Adhikaram & { kurals: Kural[] }> {
  return apiFetch<Adhikaram & { kurals: Kural[] }>(`/api/chapters/${id}`);
}

export async function getSections(): Promise<Paal[]> {
  return apiFetch<Paal[]>('/api/sections');
}

export async function getSection(paal: 'aram' | 'porul' | 'inbam'): Promise<Paal & { chapters: Adhikaram[] }> {
  return apiFetch<Paal & { chapters: Adhikaram[] }>(`/api/sections/${paal}`);
}

export async function getRandomKural(section?: 'aram' | 'porul' | 'inbam'): Promise<Kural> {
  const query = section ? `?section=${section}` : '';
  return apiFetch<Kural>(`/api/random${query}`);
}

export async function getStats(): Promise<{
  total_kurals: number;
  total_chapters: number;
  total_sections: number;
  by_section: Record<string, number>;
}> {
  return apiFetch('/api/stats');
}
