'use client';

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';

interface SearchBarProps {
  placeholder?: string;
  className?: string;
  defaultValue?: string;
}

export function SearchBar({
  placeholder = 'Search in Tamil or English…',
  className = '',
  defaultValue = '',
}: SearchBarProps) {
  const router = useRouter();
  const [query, setQuery] = useState(defaultValue);

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const q = query.trim();
      if (q.length >= 2) {
        router.push(`/explore?q=${encodeURIComponent(q)}`);
      }
    },
    [query, router],
  );

  return (
    <form onSubmit={handleSubmit} className={`relative ${className}`}>
      <div className="relative flex items-center">
        {/* Search icon */}
        <svg
          className="absolute left-4 w-5 h-5 text-stone-400 pointer-events-none"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
          />
        </svg>

        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={placeholder}
          className="w-full pl-12 pr-4 py-3 rounded-xl border border-stone-200 bg-white shadow-sm
                     focus:outline-none focus:ring-2 focus:ring-gold-500 focus:border-transparent
                     font-tamil text-stone-900 placeholder:text-stone-400 placeholder:font-sans
                     dark:bg-stone-800 dark:border-stone-700 dark:text-stone-100"
          aria-label="Search kurals"
        />

        <button
          type="submit"
          className="absolute right-2 btn-primary py-1.5 px-3 text-sm"
          disabled={query.trim().length < 2}
        >
          தேடு
        </button>
      </div>
    </form>
  );
}
