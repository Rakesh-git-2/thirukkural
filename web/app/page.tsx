/**
 * Home page — shows kural of the day, section nav, and search bar.
 * Static export: kural of the day is determined client-side by date.
 */

import { Suspense } from 'react';
import Image from 'next/image';
import { KolamDivider } from '@/components/KolamPattern.tsx';
import { SectionNav } from '@/components/SectionNav.tsx';
import { SearchBar } from '@/components/SearchBar.tsx';
import { KuralOfTheDay } from '@/components/KuralOfTheDay.tsx';

export default function HomePage() {
  return (
    <div className="min-h-screen">
      {/* ── Hero ────────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden bg-gradient-to-b from-maroon-900 to-maroon-800 text-white py-20 px-4">
        {/* Subtle kolam texture overlay */}
        <div
          className="absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage: "radial-gradient(circle, #D4A843 1px, transparent 1px)",
            backgroundSize: '32px 32px',
          }}
        />
        <div className="relative max-w-5xl mx-auto flex flex-col sm:flex-row items-center gap-10">
          {/* Thiruvalluvar illustration */}
          <div className="flex-shrink-0">
            <Image
              src="/images/hero/thiruvalluvar.png"
              alt="Thiruvalluvar"
              width={220}
              height={280}
              priority
              className="drop-shadow-2xl rounded-lg"
            />
          </div>

          {/* Text + search */}
          <div className="text-center sm:text-left flex-1">
            <p className="text-gold-300 text-sm uppercase tracking-[0.3em] mb-3 font-medium">
              திருவள்ளுவர் · Thiruvalluvar
            </p>
            <h1 className="font-tamil text-4xl sm:text-5xl font-bold text-white mb-2">
              திருக்குறள்
            </h1>
            <p className="text-lg text-maroon-100 mb-8">
              1330 timeless couplets on Virtue, Wealth & Love
            </p>

            {/* Search bar */}
            <SearchBar
              placeholder="Search in Tamil or English…"
              className="max-w-xl sm:mx-0"
            />

            <div className="mt-6 flex items-center justify-center sm:justify-start gap-6 text-sm text-maroon-200">
              <span>1330 Kurals</span>
              <span className="w-1 h-1 rounded-full bg-gold-400" />
              <span>133 Chapters</span>
              <span className="w-1 h-1 rounded-full bg-gold-400" />
              <span>3 Sections</span>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-4 py-12 space-y-16">
        {/* ── Kural of the Day ──────────────────────────────────────────── */}
        <section>
          <h2 className="text-xl font-semibold text-stone-800 mb-2 flex items-center gap-2">
            <span className="text-gold-500">🪔</span>
            இன்றைய குறள்
            <span className="text-stone-400 font-normal text-base">· Kural of the Day</span>
          </h2>
          <KolamDivider className="mb-6" />
          <Suspense fallback={<div className="h-48 animate-pulse bg-stone-100 rounded-xl" />}>
            <KuralOfTheDay />
          </Suspense>
        </section>

        {/* ── Section navigation ─────────────────────────────────────────── */}
        <section>
          <h2 className="text-xl font-semibold text-stone-800 mb-2">
            Browse by Section
          </h2>
          <KolamDivider className="mb-6" />
          <SectionNav />
        </section>

        {/* ── Quick links ───────────────────────────────────────────────── */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { href: '/explore', label: 'Explore All', emoji: '📖' },
            { href: '/kural/1', label: 'First Kural', emoji: '🌅' },
            { href: '/kural/1330', label: 'Last Kural', emoji: '🌙' },
            { href: '/about', label: 'About', emoji: 'ℹ️' },
          ].map(({ href, label, emoji }) => (
            <a
              key={href}
              href={href}
              className="card p-4 text-center text-sm font-medium text-stone-700 hover:text-maroon-700 hover:border-gold-300 transition-colors"
            >
              <div className="text-2xl mb-1">{emoji}</div>
              {label}
            </a>
          ))}
        </section>
      </div>
    </div>
  );
}
