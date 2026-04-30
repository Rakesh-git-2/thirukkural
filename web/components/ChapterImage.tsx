'use client';

import { useState } from 'react';
import Image from 'next/image';

interface ChapterImageProps {
  chapterId: number;
  chapterName?: string;
  className?: string;
  priority?: boolean;
  fill?: boolean;
  width?: number;
  height?: number;
}

/**
 * ChapterImage — tries .webp first, falls back to .svg placeholder.
 * Both are in /images/chapters/{NNN}.{webp,svg}.
 */
export function ChapterImage({
  chapterId,
  chapterName,
  className = '',
  priority = false,
  fill = false,
  width = 600,
  height = 340,
}: ChapterImageProps) {
  const padded = String(chapterId).padStart(3, '0');
  const [src, setSrc] = useState(`/images/chapters/${padded}.webp`);

  const handleError = () => {
    // Fall back to SVG placeholder
    if (!src.endsWith('.svg')) {
      setSrc(`/images/chapters/${padded}.svg`);
    }
  };

  if (fill) {
    return (
      <Image
        src={src}
        alt={chapterName ? `${chapterName} illustration` : `Chapter ${chapterId}`}
        fill
        className={`object-cover ${className}`}
        priority={priority}
        onError={handleError}
        unoptimized={src.endsWith('.svg')}
      />
    );
  }

  return (
    <Image
      src={src}
      alt={chapterName ? `${chapterName} illustration` : `Chapter ${chapterId}`}
      width={width}
      height={height}
      className={`object-cover ${className}`}
      priority={priority}
      onError={handleError}
      unoptimized={src.endsWith('.svg')}
    />
  );
}
