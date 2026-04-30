import Link from 'next/link';
import type { Kural } from '@/lib/types.ts';
import { SECTION_LABELS } from '@/lib/types.ts';
import { cn } from '@/lib/utils.ts';

interface KuralCardProps {
  kural: Kural;
  showChapter?: boolean;
  className?: string;
}

export function KuralCard({ kural, showChapter = true, className }: KuralCardProps) {
  const section = SECTION_LABELS[kural.section];

  return (
    <Link href={`/kural/${kural.id}`}>
      <article
        className={cn(
          'card card-dark p-6 group cursor-pointer',
          'border-l-4 hover:scale-[1.01] transition-transform',
          {
            'border-l-maroon-500': kural.section === 'aram',
            'border-l-teal-500':   kural.section === 'porul',
            'border-l-saffron-500': kural.section === 'inbam',
          },
          className,
        )}
      >
        {/* Section badge + kural number */}
        <div className="flex items-center justify-between mb-3">
          <span
            className={cn({
              'section-badge-aram': kural.section === 'aram',
              'section-badge-porul': kural.section === 'porul',
              'section-badge-inbam': kural.section === 'inbam',
            })}
          >
            {section.english}
          </span>
          <span className="kural-number">குறள் {kural.id}</span>
        </div>

        {/* Tamil verse */}
        <div className="kural-text text-stone-900 dark:text-stone-100 mb-4 whitespace-pre-line">
          {kural.tamil}
        </div>

        {/* Divider */}
        <div className="h-px bg-gradient-to-r from-gold-300 to-transparent mb-3" />

        {/* English / explanation */}
        {kural.english && (
          <p className="text-sm text-stone-600 dark:text-stone-400 italic line-clamp-2">
            {kural.english}
          </p>
        )}

        {/* Chapter name */}
        {showChapter && kural.chapter && (
          <p className="mt-3 text-xs text-stone-400 font-tamil">
            {kural.chapter.name_tamil} · {kural.chapter.name_english}
          </p>
        )}
      </article>
    </Link>
  );
}
