/**
 * Explore page — browse by section, or view search results.
 * Reads `?q=` and `?section=` from URL params.
 */
'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useState, Suspense } from 'react';
import Link from 'next/link';
import { SearchBar } from '@/components/SearchBar.tsx';
import { KuralCard } from '@/components/KuralCard.tsx';
import { SectionNav } from '@/components/SectionNav.tsx';
import { KolamLoading, KolamDivider } from '@/components/KolamPattern.tsx';
import { ChapterImage } from '@/components/ChapterImage.tsx';
import type { SearchResult, Kural } from '@/lib/types.ts';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'https://thirukkural-api.workers.dev';

function SearchResults({ query }: { query: string }) {
  const [results, setResults] = useState<SearchResult[] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!query) return;
    setLoading(true);
    fetch(`${API_BASE}/api/kurals?q=${encodeURIComponent(query)}&limit=30`)
      .then(r => r.json())
      .then(json => setResults(json.data))
      .catch(() => setResults([]))
      .finally(() => setLoading(false));
  }, [query]);

  if (loading) return <KolamLoading />;
  if (!results?.length) {
    return (
      <div className="text-center py-12 text-stone-400">
        <p className="text-4xl mb-3">🔍</p>
        <p>No results for <strong>&quot;{query}&quot;</strong></p>
        <p className="text-sm mt-2">Try searching in Tamil or a different English word.</p>
      </div>
    );
  }

  return (
    <div>
      <p className="text-sm text-stone-500 mb-4">{results.length} results for &quot;{query}&quot;</p>
      <div className="grid gap-4">
        {results.map(r => (
          <Link key={r.id} href={`/kural/${r.id}`}>
            <article className="card p-5 hover:scale-[1.01] transition-transform">
              <div className="flex justify-between items-center mb-2">
                <span className="kural-number">குறள் {r.id}</span>
                <span className="text-xs text-stone-400">{r.chapter_name_en}</span>
              </div>
              <div className="kural-text text-stone-900 whitespace-pre-line mb-2">{r.tamil}</div>
              {r.english && <p className="text-sm text-stone-500 italic line-clamp-1">{r.english}</p>}
            </article>
          </Link>
        ))}
      </div>
    </div>
  );
}

function ExploreContent() {
  const searchParams = useSearchParams();
  const query = searchParams.get('q') ?? '';
  const section = searchParams.get('section') ?? '';

  return (
    <div className="max-w-5xl mx-auto px-4 py-12">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-stone-900 mb-2">
          {query ? `Search: "${query}"` : 'Explore Thirukkural'}
        </h1>
        <KolamDivider className="mb-6" />
        <SearchBar defaultValue={query} className="max-w-2xl" />
      </div>

      {query ? (
        <SearchResults query={query} />
      ) : (
        <div className="space-y-10">
          <section>
            <h2 className="text-lg font-semibold text-stone-700 mb-4">Browse by Section</h2>
            <SectionNav />
          </section>
          <section>
            <h2 className="text-lg font-semibold text-stone-700 mb-4">All Chapters</h2>
            <ChapterGrid section={section as 'aram' | 'porul' | 'inbam' | ''} />
          </section>
        </div>
      )}
    </div>
  );
}

function ChapterGrid({ section }: { section: 'aram' | 'porul' | 'inbam' | '' }) {
  const [chapters, setChapters] = useState<Array<{
    id: number; name_tamil: string; name_english: string;
    section: string; kural_range: [number, number];
  }> | null>(null);

  useEffect(() => {
    fetch(`${API_BASE}/api/chapters`)
      .then(r => r.json())
      .then(json => setChapters(json.data))
      .catch(() => setChapters([]));
  }, []);

  if (!chapters) return <KolamLoading />;

  const filtered = section ? chapters.filter(c => c.section === section) : chapters;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {filtered.map(ch => (
        <Link key={ch.id} href={`/chapter/${ch.id}`}>
          <div className="card overflow-hidden hover:scale-[1.02] hover:shadow-lg transition-all cursor-pointer group">
            {/* Thumbnail illustration */}
            <div className="relative h-32 overflow-hidden">
              <ChapterImage
                chapterId={ch.id}
                chapterName={ch.name_english}
                fill
                className="group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
              <span className="absolute bottom-2 right-2 text-xs text-white/80 bg-black/30 px-1.5 py-0.5 rounded">
                {ch.kural_range[0]}–{ch.kural_range[1]}
              </span>
            </div>
            {/* Text */}
            <div className="p-3">
              <p className="font-tamil text-maroon-700 font-medium leading-tight">{ch.name_tamil}</p>
              <p className="text-xs text-stone-500 mt-0.5">{ch.name_english}</p>
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
}

export default function ExplorePage() {
  return (
    <Suspense fallback={<KolamLoading />}>
      <ExploreContent />
    </Suspense>
  );
}
