/**
 * Kural detail page — shows full kural with Tamil, transliteration,
 * English translation, explanations, and chapter context.
 *
 * Static export: generate all 1330 static pages at build time.
 */

import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getKural } from '@/lib/api.ts';
import { SECTION_LABELS } from '@/lib/types.ts';
import { KolamDivider } from '@/components/KolamPattern.tsx';
import { ChapterImage } from '@/components/ChapterImage.tsx';

interface Props {
  params: Promise<{ id: string }>;
}

export async function generateStaticParams() {
  // Generate params for all 1330 kurals
  return Array.from({ length: 1330 }, (_, i) => ({ id: String(i + 1) }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const kuralId = parseInt(id, 10);
  if (isNaN(kuralId) || kuralId < 1 || kuralId > 1330) return {};
  try {
    const kural = await getKural(kuralId);
    return {
      title: `குறள் ${kuralId} — ${kural.chapter?.name_english ?? ''}`,
      description: kural.tamil.slice(0, 160),
    };
  } catch {
    return {};
  }
}

export default async function KuralPage({ params }: Props) {
  const { id } = await params;
  const kuralId = parseInt(id, 10);

  if (isNaN(kuralId) || kuralId < 1 || kuralId > 1330) notFound();

  let kural;
  try {
    kural = await getKural(kuralId);
  } catch {
    notFound();
  }

  const section = SECTION_LABELS[kural.section];

  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      {/* ── Chapter illustration banner ──────────────────────────────────── */}
      {kural.chapter && (
        <div className="relative rounded-xl overflow-hidden h-40 mb-8">
          <ChapterImage
            chapterId={kural.chapter_id}
            chapterName={kural.chapter.name_english}
            fill
            priority
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/50 to-transparent" />
          <div className="absolute bottom-3 left-4 text-white">
            <p className="text-xs opacity-70 font-medium uppercase tracking-widest">Chapter {kural.chapter_id}</p>
            <p className="font-tamil text-lg font-semibold drop-shadow">{kural.chapter.name_tamil}</p>
          </div>
        </div>
      )}

      {/* ── Breadcrumb ──────────────────────────────────────────────────── */}
      <nav className="text-sm text-stone-500 mb-8 flex items-center gap-2">
        <Link href="/" className="hover:text-maroon-700">Home</Link>
        <span>›</span>
        <Link href="/explore" className="hover:text-maroon-700">Explore</Link>
        <span>›</span>
        {kural.chapter && (
          <>
            <Link href={`/chapter/${kural.chapter_id}`} className="hover:text-maroon-700 font-tamil">
              {kural.chapter.name_tamil}
            </Link>
            <span>›</span>
          </>
        )}
        <span className="text-stone-700">குறள் {kuralId}</span>
      </nav>

      {/* ── Main kural card ──────────────────────────────────────────────── */}
      <article className="card p-8 mb-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <span className={`section-badge-${kural.section} text-sm px-3 py-1`}>
            {section.tamil} · {section.english}
          </span>
          <span className="kural-number text-base">குறள் {kuralId}</span>
        </div>

        {/* Tamil verse — primary display */}
        <div className="text-center mb-6">
          <div className="kural-text text-3xl sm:text-4xl leading-loose whitespace-pre-line text-stone-900">
            {kural.tamil}
          </div>
        </div>

        <KolamDivider className="mb-6" />

        {/* Transliteration */}
        {kural.transliteration && (
          <div className="text-center mb-4">
            <p className="text-stone-500 italic text-sm">{kural.transliteration}</p>
          </div>
        )}

        {/* English translation */}
        {kural.english && (
          <div className="bg-gold-50 rounded-lg p-4 mb-4">
            <p className="text-xs font-medium uppercase tracking-widest text-gold-700 mb-2">
              English Translation
            </p>
            <p className="text-stone-700">{kural.english}</p>
          </div>
        )}

        {/* Explanation */}
        {kural.explanation && kural.explanation !== kural.english && (
          <div className="mb-4">
            <p className="text-xs font-medium uppercase tracking-widest text-stone-400 mb-2">
              Explanation
            </p>
            <p className="text-stone-600 text-sm leading-relaxed">{kural.explanation}</p>
          </div>
        )}

        {/* MV Commentary */}
        {kural.mv_explanation && (
          <div className="border-t border-stone-100 pt-4 mt-4">
            <p className="text-xs font-medium uppercase tracking-widest text-teal-600 mb-2">
              மு. வரதராசனார் உரை · MV Commentary
            </p>
            <p className="font-tamil text-sm text-stone-600 leading-relaxed">
              {kural.mv_explanation}
            </p>
          </div>
        )}
      </article>

      {/* ── Navigation ───────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between mt-8">
        {kuralId > 1 ? (
          <Link
            href={`/kural/${kuralId - 1}`}
            className="flex items-center gap-2 text-sm text-stone-500 hover:text-maroon-700 transition-colors"
          >
            ← குறள் {kuralId - 1}
          </Link>
        ) : <div />}

        {kural.chapter && (
          <Link
            href={`/chapter/${kural.chapter_id}`}
            className="text-sm text-maroon-700 hover:underline font-tamil"
          >
            {kural.chapter.name_tamil}
          </Link>
        )}

        {kuralId < 1330 ? (
          <Link
            href={`/kural/${kuralId + 1}`}
            className="flex items-center gap-2 text-sm text-stone-500 hover:text-maroon-700 transition-colors"
          >
            குறள் {kuralId + 1} →
          </Link>
        ) : <div />}
      </div>
    </div>
  );
}
