# Thirukkural — Implementation Plan

## Critical Path

```
Data Foundation → API Layer → Frontend Shell → Feature Pages → Illustrations → Polish
   (1–2 days)     (2–3 days)    (1 day)          (3–4 days)      (parallel)     (1–2 days)
```

---

## Data Source

**Blog**: https://dailyprojectthirukkural.blogspot.com/
**Author**: Rajesh alias Balasubramanian
**Total posts**: 1,506 (1,330 kurals + additional content)
**Blogger JSON Feed API**: `/feeds/posts/default?alt=json&max-results=500`

Each kural post contains:
- Tamil verse (both lines)
- IAST transliteration
- English translation
- Mu. Varadarajan's Tamil commentary
- Chapter name (Tamil + English)
- Section (aram / porul / inbam)
- Word-by-word meanings, multiple commentaries

---

## Phase 1 — Data Foundation

### 1.1 Repo Initialization
- npm workspace monorepo (root `package.json` with `api` and `web` workspaces)
- Tooling for scripts: `tsx`, `zod`

### 1.2 Data Acquisition — `data/scripts/scrape-blog.ts`
- Fetch all posts via Blogger JSON Feed API in batches of 500 (3 requests)
- Filter to kural posts by detecting kural number in title/content
- Extract: Tamil verse, transliteration, English translation, MV commentary, chapter Tamil/English name, section
- Save raw output to `data/raw/blog-posts.json`

### 1.3 Build + Validate — `data/scripts/build-database.ts`
Normalizes scrape output into 3 canonical JSON files:

**`data/kurals.json`** (1330 records):
```json
{
  "id": 1,
  "tamil": "அகர முதல எழுத்தெல்லாம் ஆதி\nபகவன் முதற்றே உலகு",
  "transliteration": "...",
  "english": "...",
  "explanation": "...",
  "mv_explanation": "...",
  "chapter_id": 1,
  "section": "aram",
  "kural_number": 1,
  "keywords": []
}
```

**`data/chapters.json`** (133 records):
```json
{
  "id": 1,
  "name_tamil": "கடவுள் வாழ்த்து",
  "name_english": "Praise of God",
  "section": "aram",
  "description": "...",
  "illustration_url": "/images/chapters/001-praise-of-god.webp",
  "illustration_theme": "Ancient Tamil temple gopuram at golden sunrise",
  "kural_range": [1, 10]
}
```

**`data/sections.json`** (3 records):
```json
{ "id": "aram", "name_tamil": "அறத்துப்பால்", "name_english": "Virtue", "chapter_range": [1, 38], "chapter_count": 38 }
```

**Validations**:
- Exactly 1330 kurals, 133 chapters, 3 sections
- IDs 1–1330 all present, no duplicates
- Each chapter has exactly 10 kurals (kural_numbers 1–10)
- `kural_range` math: `[(chapter_id-1)*10+1, chapter_id*10]`
- Tamil Unicode NFC normalization on all Tamil strings (U+0B80–U+0BFF block)
- Section assignments: aram Ch 1–38, porul Ch 39–108, inbam Ch 109–133

### 1.4 Search Index — `data/scripts/generate-search-index.ts`
- Precompute trigram index for Tamil + English
- Output: `data/search-index.json`
- Structure: `{ "en_trigrams": { "virt": [1,2] }, "ta_trigrams": { "அகர": [1] } }`

---

## Phase 2 — API Layer (Cloudflare Worker)

### Stack
- **Router**: Hono v4 (lightweight, fast CF Worker framework)
- **Runtime**: Cloudflare Workers
- **Storage**: Bundle JSON into Worker (avoid KV for reads); KV only for rate limit counters
- **Tooling**: `wrangler@^4.78`, `@cloudflare/workers-types`, `vitest`

### Structure
```
api/
├── wrangler.toml
├── openapi.yaml
└── src/
    ├── index.ts              # Hono router entry
    ├── routes/
    │   ├── kurals.ts
    │   ├── chapters.ts
    │   ├── sections.ts
    │   ├── random.ts
    │   └── search.ts
    ├── middleware/
    │   ├── cors.ts           # Allow-Origin: *, OPTIONS preflight
    │   ├── cache.ts          # Cache-Control headers by route type
    │   └── rateLimit.ts      # KV-backed, 100 req/min, 429 + Tamil error
    └── utils/
        ├── response.ts       # { data, meta: { timestamp } } wrapper
        └── search.ts         # Trigram search against bundled index
```

### Endpoints

| Endpoint | Cache | Notes |
|----------|-------|-------|
| `GET /api/kurals/:id` | immutable | Embed chapter inline |
| `GET /api/kurals?q=&lang=ta\|en` | 5 min | Trigram search |
| `GET /api/chapters/:id` | immutable | All 10 kurals embedded |
| `GET /api/sections/:paal` | immutable | Chapter list |
| `GET /api/random[?section=]` | no-store | Math.random() within range |
| `GET /api/stats` | immutable | Static counts |

### Tamil Search Logic
1. NFC-normalize query and haystack
2. Tokenize into trigrams
3. Intersect kural ID lists from precomputed index
4. Rank by match count
5. Min query length: 3 chars; min trigram matches: 2

**Risk**: Verify bundle size with `wrangler deploy --dry-run` — must stay under 1MB compressed.

---

## Phase 3 — Frontend (Next.js)

### Stack
- **Framework**: Next.js 16+ with `output: 'export'` (static)
- **Styling**: Tailwind CSS v4 (`@theme` in globals.css — NOT the old config format)
- **Animations**: Framer Motion v12
- **Fonts**: Self-hosted Noto Sans Tamil WOFF2 (avoids Google Fonts FOIT)
- **Dark mode**: `next-themes`
- **PWA**: `@ducanh2912/next-pwa`

### Structure
```
web/
├── next.config.ts            # output: 'export', images: { unoptimized: true }
├── app/
│   ├── layout.tsx            # lang="ta-en", fonts, GopuramHeader, TamilFooter
│   ├── globals.css           # @theme with full Tamil palette + font vars
│   ├── page.tsx              # Home: KuralOfTheDay + SectionNav + SearchBar
│   ├── explore/page.tsx      # ChapterGrid, client-side section filter
│   ├── kural/[id]/page.tsx   # generateStaticParams → 1330 pages
│   ├── chapter/[id]/page.tsx # generateStaticParams → 133 pages
│   ├── api-docs/page.tsx     # 'use client' SwaggerUI
│   └── about/page.tsx
└── components/
    ├── KolamPattern.tsx      # Parametric SVG: divider / bg / animated loader
    ├── ElephantBorder.tsx    # SVG <symbol> + <use> repeat motif
    ├── GopuramHero.tsx       # Full-width SVG silhouette with gradient fade
    ├── KuralCard.tsx         # full | compact variants; lang="ta" on Tamil spans
    ├── ChapterGrid.tsx
    ├── SearchBar.tsx         # 'use client', 300ms debounce, TA/EN toggle
    ├── SectionNav.tsx        # 3 cards: maroon/sandstone/teal per section
    ├── KuralOfTheDay.tsx
    └── KeyboardNav.tsx       # 'use client', ArrowLeft/Right → router.push
```

### Data Fetching
- **Build time**: Server components import `../../data/*.json` directly
- **Runtime**: Only search + random call the Worker API (`web/lib/api.ts`)

### Key Details
- **Kural of the Day**: `(Date.now() / 86400000 | 0) % 1330 + 1` — deterministic, reproducible server-side
- **OG Images**: Dedicated CF Worker using `satori` + `resvg-wasm` — avoids 65MB of PNGs in repo
- **Tailwind v4**: Use `@theme` directive, not `tailwind.config.js` — breaking change from v3
- **Swagger UI**: Wrap in `next/dynamic({ ssr: false })` to fix TBT Lighthouse issue

---

## Phase 4 — Illustrations

**Prompts**: Already written in `agent_docs/image_illustration_prompts.md` (133 prompts)

### Workflow
1. `data/scripts/export-prompts.ts` → `prompts/prompts.csv` with `chapter_id, filename, full_prompt`
2. Generate in 3 section batches (Aram → Porul → Inbam) for palette consistency
3. `data/scripts/optimize-images.ts` using `sharp`:
   - Resize to 1280×720, WebP quality 80, max 200KB
   - Also generate 512×512 thumbnails (`*-thumb.webp`)
4. Drop into `web/public/images/chapters/`
5. Frontend falls back to section gradient SVG while images are missing

**File naming**: `001-praise-of-god.webp` → `133-joy-of-reconciliation.webp`
**Note**: Chapter 91's prompt is incomplete — needs a full prompt before generation.

---

## Phase 5 — Polish

### Animations (Framer Motion)
- Page transitions: `AnimatePresence` in layout, `motion.div` with `opacity: 0→1`
- Kolam loader: `motion.path` with `pathLength` 0→1, staggered segments
- Section card hover: `whileHover={{ y: -4 }}`
- Kural list entrance: `staggerChildren` on chapter kural list

### Keyboard Navigation
- `KeyboardNav.tsx` mounted in root layout
- `ArrowLeft`/`ArrowRight` on `/kural/:id` → `router.push`

### Lighthouse Targets (95+)
- **LCP**: `fetchpriority="high"` + `<link rel="preload">` on hero images
- **CLS**: `aspect-ratio: 16/9` on all illustrations
- **TBT**: `next/dynamic({ ssr: false })` for SwaggerUI
- **Font**: `font-display: swap` on self-hosted Noto Sans Tamil

### SEO
- JSON-LD `CreativeWork` schema on every kural page
- `app/sitemap.ts` → all 1330 kural + 133 chapter + static page URLs
- `lang="ta"` on all Tamil text spans

### Accessibility
- WCAG AA contrast (gold-on-maroon ~7:1 ✓)
- Skip-to-content link in layout
- `aria-label` on icon-only buttons
- `<nav>` landmarks for header and prev/next navigation

---

## Deployment

```
thirukkural.com
├── Cloudflare Pages → web/out
│   Build: cd web && npm run build
│   Output: web/out
│
└── /api/* → Cloudflare Worker (Hono)
    Routing: _routes.json or CF Service Bindings
```

**CI/CD** (GitHub Actions):
```
validate-data → deploy-worker → deploy-pages
```

---

## Solo Developer Timeline

| Days | Phase | Work |
|------|-------|------|
| 1 | Data | Scrape blog → normalize → 3 JSON files + validation |
| 2–3 | API | CF Worker + Hono, all endpoints, rate limiter, search |
| 4 | Frontend | Next.js scaffold, Tailwind theme, SVG components |
| 5–6 | Frontend | Home + Explore pages |
| 7–8 | Frontend | Kural detail (1330 pages) + Chapter view (133 pages) |
| 9 | Frontend | API docs, About, dark mode, PWA |
| 10 (parallel) | Illustrations | Generate in batches, optimize with sharp |
| 11 | Polish | Framer Motion, keyboard nav, Lighthouse fixes |
| 12 | Deploy | DNS, sitemap, README |
