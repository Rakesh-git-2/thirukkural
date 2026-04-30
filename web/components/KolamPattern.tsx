'use client';

/**
 * KolamPattern — decorative SVG kolam/rangoli motifs.
 * Used as section dividers, hero backgrounds, loading indicators.
 */

interface KolamProps {
  variant?: 'divider' | 'corner' | 'hero';
  className?: string;
}

export function KolamDivider({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <div className="flex-1 h-px bg-gradient-to-r from-transparent to-gold-300" />
      <KolamDot />
      <div className="flex-1 h-px bg-gradient-to-l from-transparent to-gold-300" />
    </div>
  );
}

export function KolamDot({ size = 24 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="text-gold-500"
    >
      {/* Central dot */}
      <circle cx="12" cy="12" r="2" fill="currentColor" />
      {/* Surrounding dots */}
      <circle cx="12" cy="4" r="1.5" fill="currentColor" opacity="0.6" />
      <circle cx="12" cy="20" r="1.5" fill="currentColor" opacity="0.6" />
      <circle cx="4" cy="12" r="1.5" fill="currentColor" opacity="0.6" />
      <circle cx="20" cy="12" r="1.5" fill="currentColor" opacity="0.6" />
      <circle cx="6.34" cy="6.34" r="1.2" fill="currentColor" opacity="0.4" />
      <circle cx="17.66" cy="6.34" r="1.2" fill="currentColor" opacity="0.4" />
      <circle cx="6.34" cy="17.66" r="1.2" fill="currentColor" opacity="0.4" />
      <circle cx="17.66" cy="17.66" r="1.2" fill="currentColor" opacity="0.4" />
      {/* Connecting lines */}
      <line x1="12" y1="6" x2="12" y2="18" stroke="currentColor" strokeWidth="0.5" opacity="0.3" />
      <line x1="6" y1="12" x2="18" y2="12" stroke="currentColor" strokeWidth="0.5" opacity="0.3" />
      <line x1="7.76" y1="7.76" x2="16.24" y2="16.24" stroke="currentColor" strokeWidth="0.5" opacity="0.3" />
      <line x1="16.24" y1="7.76" x2="7.76" y2="16.24" stroke="currentColor" strokeWidth="0.5" opacity="0.3" />
    </svg>
  );
}

export function KolamLoading() {
  return (
    <div className="flex items-center justify-center gap-2 py-8">
      <div className="animate-pulse flex gap-2">
        {[0, 1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="w-2 h-2 rounded-full bg-gold-500"
            style={{ animationDelay: `${i * 0.15}s` }}
          />
        ))}
      </div>
      <span className="font-tamil text-sm text-stone-400 ml-2">படிக்கிறது...</span>
    </div>
  );
}
