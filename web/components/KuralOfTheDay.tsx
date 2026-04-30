'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getDailyKuralId } from '@/lib/utils.ts';
import type { Kural } from '@/lib/types.ts';
import { SECTION_LABELS } from '@/lib/types.ts';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'https://thirukkural-api.workers.dev';

export function KuralOfTheDay() {
  const [kural, setKural] = useState<Kural | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const id = getDailyKuralId();
    fetch(`${API_BASE}/api/kurals/${id}`)
      .then(r => r.json())
      .then(json => setKural(json.data))
      .catch(() => setError(true));
  }, []);

  if (error) {
    return (
      <div className="card p-8 text-center text-stone-400">
        Could not load kural. Please try again.
      </div>
    );
  }

  if (!kural) {
    return <div className="h-48 animate-pulse bg-stone-100 rounded-xl" />;
  }

  const section = SECTION_LABELS[kural.section];

  return (
    <Link href={`/kural/${kural.id}`}>
      <article className="card p-8 border-t-4 border-t-gold-500 hover:shadow-lg transition-shadow cursor-pointer">
        <div className="flex items-center justify-between mb-4">
          <span className={`section-badge-${kural.section}`}>{section.english}</span>
          <span className="kural-number">குறள் {kural.id}</span>
        </div>

        <div className="kural-text text-stone-900 text-3xl text-center whitespace-pre-line mb-6 leading-loose">
          {kural.tamil}
        </div>

        <div className="h-px bg-gradient-to-r from-transparent via-gold-300 to-transparent mb-4" />

        {kural.chapter && (
          <div className="text-center">
            <p className="font-tamil text-maroon-700 font-medium">{kural.chapter.name_tamil}</p>
            <p className="text-sm text-stone-500">{kural.chapter.name_english}</p>
          </div>
        )}

        {kural.english && (
          <p className="mt-4 text-stone-600 italic text-sm text-center max-w-xl mx-auto line-clamp-3">
            {kural.english}
          </p>
        )}
      </article>
    </Link>
  );
}
