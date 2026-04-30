import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'Thirukkural — Personal Learning Project',
    template: '%s | Thirukkural',
  },
  description:
    'A personal learning project exploring all 1330 Thirukkural couplets by Thiruvalluvar. Not for commercial use.',
  keywords: ['Thirukkural', 'Tamil', 'Thiruvalluvar', 'learning', 'personal project'],
  robots: {
    index: false,
    follow: false,
    googleBot: { index: false, follow: false },
  },
  openGraph: {
    type: 'website',
    locale: 'ta_IN',
    alternateLocale: 'en_US',
    siteName: 'Thirukkural (Personal Project)',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ta" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body className="min-h-screen bg-stone-50 text-stone-900 antialiased">
        {/* Decorative header bar */}
        <div className="h-1 bg-gradient-to-r from-maroon-700 via-gold-500 to-maroon-700" />
        <main>{children}</main>
        <footer className="mt-16 border-t border-stone-200 py-8 text-center text-sm text-stone-500 space-y-1">
          <p className="font-tamil text-base text-maroon-700">
            திருக்குறள் — Thirukkural
          </p>
          <p>By Thiruvalluvar · ~2nd century BCE · Tamil verse is public domain</p>
          <p className="text-xs text-stone-400">
            Personal learning project · Not for commercial use ·{' '}
            Commentaries sourced from{' '}
            <a
              href="https://dailyprojectthirukkural.blogspot.com"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-stone-600"
            >
              Daily Project Thirukkural
            </a>
            {' '}· Rights belong to respective authors
          </p>
        </footer>
      </body>
    </html>
  );
}
