import { type ClassValue, clsx } from 'clsx';

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

/** Kural ID → daily kural (deterministic by date) */
export function getDailyKuralId(): number {
  const now = new Date();
  const dayOfYear = Math.floor(
    (now.getTime() - new Date(now.getFullYear(), 0, 0).getTime()) / 86400000,
  );
  return ((dayOfYear - 1) % 1330) + 1;
}

/** Format a kural ID as a 4-digit string: 1 → "0001" */
export function formatKuralId(id: number): string {
  return String(id).padStart(4, '0');
}

/** Chapter ID → illustration URL (placeholder until real images generated) */
export function chapterIllustrationUrl(chapterId: number): string {
  const padded = String(chapterId).padStart(3, '0');
  return `/images/chapters/${padded}.webp`;
}
