import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getChapter } from '@/lib/api.ts';
import { SECTION_LABELS } from '@/lib/types.ts';
import { KolamDivider } from '@/components/KolamPattern.tsx';
import { ChapterImage } from '@/components/ChapterImage.tsx';

interface Props {
  params: Promise<{ id: string }>;
}

export async function generateStaticParams() {
  return Array.from({ length: 133 }, (_, i) => ({ id: String(i + 1) }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const chapterId = parseInt(id, 10);
  if (isNaN(chapterId)) return {};
  try {
    const chapter = await getChapter(chapterId);
    return {
      title: `${chapter.name_tamil} — ${chapter.name_english}`,
      description: chapter.description,
    };
  } catch {
    return {};
  }
}

export default async function ChapterPage({ params }: Props) {
  const { id } = await params;
  const chapterId = parseInt(id, 10);
  if (isNaN(chapterId) || chapterId < 1 || chapterId > 133) notFound();

  let chapter;
  try {
    chapter = await getChapter(chapterId);
  } catch {
    notFound();
  }

  const section = SECTION_LABELS[chapter.section];

  return (
    <div className="max-w-4xl mx-auto px-4 py-12">
      {/* ── Breadcrumb ──────────────────────────────────────────────────── */}
      <nav className="text-sm text-stone-500 mb-8 flex items-center gap-2">
        <Link href="/" className="hover:text-maroon-700">Home</Link>
        <span>›</span>
        <Link href="/explore" className="hover:text-maroon-700">Explore</Link>
        <span>›</span>
        <span className="text-stone-700 font-tamil">{chapter.name_tamil}</span>
      </nav>

      {/* ── Chapter hero illustration ────────────────────────────────────── */}
      <div className="relative rounded-2xl overflow-hidden mb-8 aspect-[16/9]">
        <ChapterImage
          chapterId={chapterId}
          chapterName={chapter.name_english}
          fill
          priority
          className="transition-opacity duration-500"
        />
        {/* Gradient overlay for text legibility */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 p-6">
          <span className={`section-badge-${chapter.section} mb-2 inline-block`}>
            {section.english}
          </span>
          <h1 className="font-tamil text-3xl font-bold text-white mb-1 drop-shadow-lg">
            {chapter.name_tamil}
          </h1>
          <p className="text-stone-200 text-lg drop-shadow">{chapter.name_english}</p>
        </div>
      </div>

      {/* ── Chapter description ──────────────────────────────────────────── */}
      {chapter.description && (
        <p className="text-stone-500 text-sm mb-6 max-w-2xl">{chapter.description}</p>
      )}
      <KolamDivider className="mb-8" />

      {/* ── Kurals list ──────────────────────────────────────────────────── */}
      <div className="space-y-6">
        {chapter.kurals?.map((kural) => (
          <article key={kural.id} className="card p-6 group">
            <div className="flex items-center justify-between mb-3">
              <span className="kural-number">குறள் {kural.id}</span>
              <Link
                href={`/kural/${kural.id}`}
                className="text-xs text-maroon-600 hover:underline"
              >
                View →
              </Link>
            </div>
            <Link href={`/kural/${kural.id}`} className="block">
              <div className="kural-text text-stone-900 whitespace-pre-line mb-3 hover:text-maroon-800 transition-colors">
                {kural.tamil}
              </div>
              {kural.english && (
                <p className="text-sm text-stone-500 italic line-clamp-2">{kural.english}</p>
              )}
            </Link>
          </article>
        ))}
      </div>

      {/* ── Chapter navigation ────────────────────────────────────────────── */}
      <div className="flex items-center justify-between mt-12 pt-8 border-t border-stone-200">
        {chapterId > 1 ? (
          <Link
            href={`/chapter/${chapterId - 1}`}
            className="text-sm text-stone-500 hover:text-maroon-700"
          >
            ← Previous Chapter
          </Link>
        ) : <div />}
        {chapterId < 133 ? (
          <Link
            href={`/chapter/${chapterId + 1}`}
            className="text-sm text-stone-500 hover:text-maroon-700"
          >
            Next Chapter →
          </Link>
        ) : <div />}
      </div>
    </div>
  );
}
