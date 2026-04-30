import type { Metadata } from 'next';
import Link from 'next/link';
import { KolamDivider } from '@/components/KolamPattern.tsx';

export const metadata: Metadata = {
  title: 'About Thirukkural',
  description: 'About Thiruvalluvar and the Thirukkural — 1330 couplets of ancient Tamil wisdom.',
};

export default function AboutPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      <h1 className="text-3xl font-bold text-stone-900 mb-2">About Thirukkural</h1>
      <KolamDivider className="mb-8" />

      <div className="prose prose-stone max-w-none space-y-6">
        <section className="card p-6">
          <h2 className="text-xl font-semibold text-maroon-700 mb-3 flex items-center gap-2">
            <span>📜</span> Thiruvalluvar
          </h2>
          <p className="text-stone-600 leading-relaxed">
            Thiruvalluvar was an ancient Tamil poet and philosopher who composed the Thirukkural,
            one of the greatest works of Tamil literature and world literature. Though the exact
            dates of his life are debated, his work is estimated to have been written between
            200 BCE and 400 CE.
          </p>
        </section>

        <section className="card p-6">
          <h2 className="text-xl font-semibold text-maroon-700 mb-3 flex items-center gap-2">
            <span>📖</span> The Thirukkural
          </h2>
          <p className="text-stone-600 leading-relaxed mb-4">
            The Thirukkural consists of 1,330 couplets (kurals), each containing exactly seven
            words, organized into 133 chapters (adhikarams) of 10 couplets each. The work is
            divided into three sections:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { name: 'அறத்துப்பால்', english: 'Aram (Virtue)', chapters: '38 chapters', desc: 'Dharma, righteousness, ethical conduct' },
              { name: 'பொருட்பால்', english: 'Porul (Wealth)', chapters: '70 chapters', desc: 'Governance, statecraft, worldly success' },
              { name: 'காமத்துப்பால்', english: 'Inbam (Love)', chapters: '25 chapters', desc: 'Love, longing, and romance' },
            ].map(s => (
              <div key={s.english} className="bg-stone-50 rounded-lg p-4">
                <p className="font-tamil text-maroon-700 font-semibold">{s.name}</p>
                <p className="text-sm font-medium text-stone-700 mt-1">{s.english}</p>
                <p className="text-xs text-stone-500 mt-1">{s.chapters}</p>
                <p className="text-xs text-stone-400 mt-1">{s.desc}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="card p-6">
          <h2 className="text-xl font-semibold text-maroon-700 mb-3 flex items-center gap-2">
            <span>🌐</span> This Project
          </h2>
          <p className="text-stone-600 leading-relaxed mb-4">
            This website provides a clean, fast interface to read all 1330 Thirukkural couplets,
            with full-text search in both Tamil and English. The data was sourced from public
            domain translations and the Daily Project Thirukkural blog.
          </p>
          <div className="flex gap-3 flex-wrap">
            <Link href="/explore" className="btn-primary text-sm">Explore Kurals</Link>
            <Link href="/" className="btn-secondary text-sm">Home</Link>
          </div>
        </section>
      </div>
    </div>
  );
}
