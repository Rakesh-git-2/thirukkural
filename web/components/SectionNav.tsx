import Link from 'next/link';
import { SECTION_LABELS } from '@/lib/types.ts';

const SECTION_ICONS = {
  aram:  '🪔',
  porul: '🐘',
  inbam: '🌸',
};

const SECTION_DESC = {
  aram:  'Virtue, righteousness, and ethical living',
  porul: 'Wealth, statecraft, and worldly conduct',
  inbam: 'Love, longing, and the heart',
};

export function SectionNav() {
  return (
    <nav aria-label="Sections" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      {(['aram', 'porul', 'inbam'] as const).map((paal) => {
        const label = SECTION_LABELS[paal];
        return (
          <Link
            key={paal}
            href={`/explore?section=${paal}`}
            className="card card-dark p-6 text-center group hover:scale-[1.02] transition-transform"
          >
            <div className="text-3xl mb-2">{SECTION_ICONS[paal]}</div>
            <div
              className={`font-tamil text-xl font-semibold mb-1 ${
                paal === 'aram' ? 'text-maroon-700' :
                paal === 'porul' ? 'text-teal-700' : 'text-saffron-700'
              }`}
            >
              {label.tamil}
            </div>
            <div className="text-sm font-medium text-stone-700 mb-2">
              {label.english}
            </div>
            <div className="text-xs text-stone-500">{SECTION_DESC[paal]}</div>
          </Link>
        );
      })}
    </nav>
  );
}
