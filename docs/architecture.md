# Architecture

## Overview

The project is a monorepo with three distinct layers: a data pipeline, a Cloudflare Worker API, and a Next.js static frontend. All production infrastructure runs on Cloudflare's free tier.

```
Browser
  │
  ├─► Cloudflare Pages (CDN edge)
  │     └─ Static HTML/CSS/JS (Next.js export)
  │
  └─► Cloudflare Workers (API edge)
        ├─ Workers Assets  ← kurals.json, chapters.json, search-index.json
        └─ KV Store        ← rate limit counters
```

---

## Repository Structure

```
thirukkural/
├── data/
│   ├── kurals.json              # 1,330 kural records (1.3 MB)
│   ├── chapters.json            # 133 chapter records
│   ├── sections.json            # 3 paal records
│   ├── search-index.json        # Pre-built trigram + word index (5.9 MB)
│   └── scripts/
│       ├── scrape-blog.ts       # Stage 1: fetch from Blogger API
│       ├── build-database.ts    # Stage 2: normalize → canonical JSON
│       ├── generate-search-index.ts  # Stage 3: build search index
│       ├── generate-illustrations.ts # AI image generation (CF Workers AI)
│       └── generate-placeholders.ts  # SVG fallback images
│
├── api/                         # Cloudflare Worker
│   ├── wrangler.toml
│   ├── vitest.config.ts
│   └── src/
│       ├── index.ts             # Hono app entry point + router
│       ├── types.ts             # Canonical TypeScript interfaces + Env bindings
│       ├── middleware/
│       │   ├── cors.ts          # Open CORS (public API)
│       │   ├── rateLimit.ts     # KV-backed rate limiter (100 req/min/IP)
│       │   └── cache.ts         # ETag + Cache-Control (1 year, immutable)
│       ├── routes/
│       │   ├── kurals.ts        # GET /:id
│       │   ├── search.ts        # GET ?q=
│       │   ├── chapters.ts      # GET / and /:id
│       │   ├── sections.ts      # GET / and /:paal
│       │   ├── random.ts        # GET / with optional ?section=
│       │   └── stats.ts         # GET /
│       └── utils/
│           ├── data.ts          # Lazy in-memory cache over ASSETS
│           ├── search.ts        # Trigram + word search engine
│           └── response.ts      # Standardized ok() / err() wrappers
│
└── web/                         # Next.js 15 frontend
    ├── next.config.ts           # output: 'export' (static)
    ├── tailwind.config.ts       # Custom Tamil color palette
    ├── vitest.config.ts
    ├── app/
    │   ├── layout.tsx           # Root layout, Noto Sans Tamil font
    │   ├── page.tsx             # Home (SSG)
    │   ├── explore/page.tsx     # Search + browse (CSR)
    │   ├── kural/[id]/page.tsx  # Kural detail — 1,330 static pages
    │   ├── chapter/[id]/page.tsx # Chapter view — 133 static pages
    │   └── about/page.tsx
    ├── components/
    │   ├── KuralCard.tsx
    │   ├── KuralOfTheDay.tsx    # Deterministic daily pick by date
    │   ├── ChapterImage.tsx     # webp → svg fallback chain
    │   ├── SearchBar.tsx
    │   ├── KolamPattern.tsx     # Decorative SVG dividers
    │   └── SectionNav.tsx
    └── lib/
        ├── api.ts               # fetch wrappers for Worker API
        ├── types.ts             # Frontend-side TypeScript interfaces
        └── utils.ts             # getDailyKuralId, formatKuralId, chapterIllustrationUrl
```

---

## Data Pipeline

### Stage 1 — Scrape

`scrape-blog.ts` fetches all posts from the Blogger JSON Feed API for [dailyprojectthirukkural.blogspot.com](https://dailyprojectthirukkural.blogspot.com). Posts are fetched in two phases:

1. **Main paginated feed** — batches of 150, 800ms delay between pages
2. **Per-chapter label fetch** — fills any chapters that came up short in phase 1

The parser handles 5 distinct HTML formats used across the blog's posting history. Output is `data/raw-posts.json`.

### Stage 2 — Build

`build-database.ts` normalizes raw posts into canonical JSON:
- Assigns chapter and section from `Athikaaram_NNN` post labels
- Applies NFC Unicode normalization to all Tamil text
- Validates exactly 1330 kurals in 133 chapters × 10 each
- Outputs `kurals.json`, `chapters.json`, `sections.json`

### Stage 3 — Index

`generate-search-index.ts` pre-computes two indexes from `kurals.json`:

- **Word index** `Record<string, number[]>` — maps English tokens (3+ chars, stop words excluded) and Tamil Unicode tokens to kural IDs
- **Trigram index** `Record<string, number[]>` — maps 3-char substrings (NFC lowercase) to kural IDs

The index is loaded once per Worker isolate and held in memory. It is never rebuilt at runtime.

---

## API Layer

### Framework

[Hono](https://hono.dev) — a lightweight TypeScript web framework designed for Cloudflare Workers. ~15KB, no Node.js dependencies.

### Bindings (`Env`)

```ts
interface Env {
  ASSETS: Fetcher;            // Workers Assets — serves data/*.json files
  RATE_LIMIT_PER_MINUTE: string;  // env var (default "100")
  RATE_LIMIT_KV: KVNamespace; // Cloudflare KV for rate limit counters
}
```

### Middleware Stack

Applied to every request in order:

```
cors → rateLimit → etag → route handler
```

**cors.ts** — Sets `Access-Control-Allow-Origin: *` for public API access. Allows GET and OPTIONS only. Cache hint: 24 hours.

**rateLimit.ts** — Reads and writes a `{ count, resetAt }` counter in KV, keyed by IP (`cf-connecting-ip`). 60-second sliding window. Returns `X-RateLimit-*` headers on every response; 429 when exceeded. Uses `expirationTtl: 60` so KV auto-expires counters — no cleanup needed. Counters are eventually consistent across CF edge regions (approximate, not exact).

**cache.ts** — Computes a 16-char SHA-1 ETag from the response `data` field only (not `meta.timestamp`, which changes per request). Returns 304 Not Modified when `If-None-Match` matches. Sets `Cache-Control: public, max-age=31536000, immutable` on all 200 responses — safe because kural data never changes.

### Data Loading

`utils/data.ts` wraps all JSON files with a lazy in-memory cache:

```ts
const cache: { kurals?: Kural[]; chapters?: Adhikaram[]; ... } = {};

export async function getKurals(env: Env): Promise<Kural[]> {
  if (!cache.kurals) {
    cache.kurals = await fetchJson<Kural[]>(env, 'kurals.json');
  }
  return cache.kurals;
}
```

Files are fetched via `env.ASSETS.fetch('http://assets/kurals.json')` — Workers Assets serves them from Cloudflare's edge, bundled at deploy time. Maps (`kuralMap`, `chapterMap`) are built on first access for O(1) ID lookups.

### Search Engine

`utils/search.ts` implements a two-tier scoring model:

```
score(kural) = (word matches × 3) + (trigram matches × 1)
```

- **English words**: tokenize, filter stop words + length < 3, look up in `index.words`
- **Tamil tokens**: split on whitespace, detect Unicode range `U+0B80–U+0BFF`, look up in `index.words`
- **Trigrams**: generate all 3-char substrings of the normalized query, look up in `index.trigrams`

Results are sorted by score descending, sliced to `limit` (default 20, max 50).

---

## Frontend Layer

### Build Strategy

Next.js 15 with `output: 'export'` (static HTML export). All pages are pre-rendered at build time:

- **1,330 kural pages** — `generateStaticParams()` in `kural/[id]/page.tsx`
- **133 chapter pages** — `generateStaticParams()` in `chapter/[id]/page.tsx`
- **Home, Explore, About** — static or client-side

No server-side rendering. The deployed artifact is a directory of static files served from Cloudflare Pages.

### Server vs Client Components

| Page/Component | Type | Reason |
|---|---|---|
| `kural/[id]/page.tsx` | Server (SSG) | All data available at build time |
| `chapter/[id]/page.tsx` | Server (SSG) | All data available at build time |
| `page.tsx` (Home) | Server (SSG) | Static shell; KuralOfTheDay is CSR |
| `explore/page.tsx` | Client | User-driven search requires runtime API calls |
| `KuralOfTheDay.tsx` | Client | Deterministic daily ID computed from `new Date()` |

### API Client

`lib/api.ts` wraps all Worker endpoints with typed fetch functions. In development, requests go to `http://localhost:8787`. In production, to the deployed Worker URL, configured via `NEXT_PUBLIC_API_URL`.

### Image Fallback Chain

`ChapterImage.tsx` attempts to load chapter illustrations in order:

```
/images/chapters/{NNN}.webp   (AI-generated, ~50–100KB)
  │ on error
  └─► /images/chapters/{NNN}.svg   (SVG placeholder, always present)
```

All 133 SVG placeholders are pre-generated and committed. WebP images are generated separately via the illustration pipeline and are optional.

### Fonts

Noto Sans Tamil is loaded from Google Fonts via `@import` in `globals.css`. It is applied to all elements with `.font-tamil` via a Tailwind custom class. `font-display: swap` allows text to render immediately with fallback while the Tamil font loads.

---

## Cloudflare Infrastructure

| Service | Usage | Free Tier Limit |
|---|---|---|
| Workers | API runtime | 100,000 requests/day |
| Workers Assets | Static JSON data files | Bundled with Worker |
| KV | Rate limit counters | 100,000 reads/day, 1,000 writes/day |
| Pages | Frontend hosting | Unlimited requests |
| R2 | Chapter illustration images | 10 GB storage |
| Workers AI | Image generation (one-time) | 10,000 neurons/day |

All production costs are $0/month at expected traffic levels.

---

## Testing

### API Tests (`api/`)

Uses `@cloudflare/vitest-pool-workers` — tests run inside an actual `workerd` runtime, giving access to real KV, ASSETS bindings, and Web Crypto API. No mocking of Cloudflare globals.

- `src/utils/search.test.ts` — unit tests for the search scoring algorithm
- `src/utils/response.test.ts` — verifies `ok()`/`err()` response shapes and Tamil messages
- `src/routes/kurals.test.ts` — integration tests against real data via ASSETS binding

### Web Tests (`web/`)

Standard Vitest with jsdom environment.

- `lib/utils.test.ts` — `getDailyKuralId()`, `formatKuralId()`, `chapterIllustrationUrl()`
- `lib/api.test.ts` — API client URL construction with mocked fetch

```bash
npm run test        # all tests
npm run test:api    # API only (runs in workerd)
npm run test:web    # web only (jsdom)
```

---

## Known Limitations

| Area | Limitation |
|---|---|
| Search | No NLP, no stemming, no relevance snippets — pure trigram + word scoring |
| Rate limiting | Eventually consistent across CF edge nodes — approximate, not strict |
| Search index | 5.9 MB loaded per isolate — no incremental or streaming load |
| Data freshness | Scraped from external blog; blog structure changes would break the parser |
| Illustrations | AI-generated WebP images not yet generated — SVG placeholders in use |
| Dark mode | Tailwind `darkMode: 'class'` configured but toggle UI not built |
