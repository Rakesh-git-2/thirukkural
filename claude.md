# CLAUDE.md — Thirukkural API & Tamil-Themed UI

## Project Overview

A beautiful, production-grade Thirukkural web application with a public REST API. The project showcases strong engineering (edge-deployed API, full-text search in Tamil & English, proper caching) and stunning UI design inspired by South Indian temple architecture, kolam patterns, and traditional Tamil aesthetics.

**Thirukkural**: Ancient Tamil text by Thiruvalluvar — 1330 couplets (kurals) organized into 133 chapters (adhikarams) across 3 sections (paals): Aram (virtue), Porul (wealth), Inbam (love).

---

## Architecture

### Stack
- **Frontend**: Next.js 14+ (App Router, static export)
- **API**: Cloudflare Workers + KV Store
- **Images**: Cloudflare R2 (or GitHub-hosted for MVP)
- **Deployment**: Cloudflare Pages (frontend) + Cloudflare Workers (API)
- **Cost**: $0/month on free tiers

### Data Model

```typescript
interface Kural {
  id: number;              // 1–1330
  tamil: string;           // Original Tamil couplet
  transliteration: string; // Romanized Tamil
  english: string;         // English translation
  explanation: string;     // Brief English explanation
  mv_explanation: string;  // Mu. Varadarajan's Tamil explanation
  chapter_id: number;      // 1–133
  section: 'aram' | 'porul' | 'inbam';
  kural_number: number;    // Position within chapter (1–10)
  keywords: string[];      // For search indexing
}

interface Adhikaram {
  id: number;              // 1–133
  name_tamil: string;      // Tamil chapter name
  name_english: string;    // English chapter name
  section: 'aram' | 'porul' | 'inbam';
  description: string;     // What this chapter covers
  illustration_url: string;
  illustration_theme: string; // e.g. "temple at dawn", "lotus pond"
  kural_range: [number, number]; // [start_id, end_id]
}

interface Paal {
  id: 'aram' | 'porul' | 'inbam';
  name_tamil: string;      // அறத்துப்பால் / பொருட்பால் / காமத்துப்பால்
  name_english: string;    // Virtue / Wealth / Love
  chapter_range: [number, number];
  chapter_count: number;
}
```

### API Endpoints

```
GET /api/kurals/:id            → Single kural + chapter context + illustration
GET /api/kurals?q=&lang=ta|en  → Full-text search (Tamil Unicode + English)
GET /api/chapters/:id          → Chapter info + all 10 kurals + illustration
GET /api/sections/:paal        → Section overview + chapter list
GET /api/random                → Random kural
GET /api/random?section=aram   → Random kural from specific section
GET /api/stats                 → Total counts, section breakdowns
```

**API Features**:
- CORS headers for public access
- ETag caching (content is immutable)
- Rate limiting (100 req/min per IP)
- OpenAPI/Swagger spec at /api/docs
- Proper error responses with Tamil-flavored messages
- Response format: JSON with `data`, `meta` wrapper

**Example Response**:
```json
{
  "data": {
    "id": 1,
    "tamil": "அகர முதல எழுத்தெல்லாம் ஆதி\nபகவன் முதற்றே உலகு",
    "transliteration": "Agara mudhala ezhuththellaam aadhi\nbhagavan mudhatre ulagu",
    "english": "A, as its first of letters, every speech maintains;\nThe 'Primal Deity' is first through all the world's domains.",
    "explanation": "As the letter A is the first of all letters, so the eternal God is first in the world.",
    "chapter": {
      "id": 1,
      "name_tamil": "கடவுள் வாழ்த்து",
      "name_english": "The Praise of God",
      "illustration_url": "/images/chapters/001-praise-of-god.webp"
    },
    "section": "aram"
  },
  "meta": { "timestamp": "2026-03-28T12:00:00Z" }
}
```

---

## UI Design System

### Color Palette (extracted from reference images)
```css
:root {
  /* Primary — Deep Maroon (from kolam art) */
  --maroon-900: #3A0A12;
  --maroon-800: #5B0A1A;
  --maroon-700: #7A1428;
  --maroon-600: #9C1E36;
  --maroon-500: #B82E48;
  --maroon-100: #F5D5DC;
  --maroon-50:  #FDF0F3;

  /* Accent — Temple Gold */
  --gold-900: #4A3200;
  --gold-700: #8B6914;
  --gold-500: #D4A843;
  --gold-300: #E8CC7A;
  --gold-100: #F7EDCF;
  --gold-50:  #FDF8EC;

  /* Secondary — Gopuram Teal */
  --teal-900: #04342C;
  --teal-700: #0F6E56;
  --teal-500: #2A8B7A;
  --teal-300: #6BB5A5;
  --teal-100: #C5E4DC;
  --teal-50:  #E8F5F0;

  /* Warm — Sandstone */
  --sand-900: #3D2E1A;
  --sand-700: #7A5E3A;
  --sand-500: #C4A06A;
  --sand-300: #E0C99A;
  --sand-100: #F0E4CE;
  --sand-50:  #FAF5EA;

  /* Accent — Saffron */
  --saffron-700: #A85A1A;
  --saffron-500: #E87A2F;
  --saffron-300: #F2A76A;
  --saffron-100: #FCDDC4;

  /* Neutral — Temple Stone */
  --stone-900: #1A1814;
  --stone-700: #3D3A34;
  --stone-500: #6B6760;
  --stone-300: #A8A49C;
  --stone-100: #E0DDD6;
  --stone-50:  #F5F3EF;
}
```

### Visual Elements

**Kolam Patterns**: Use SVG kolam/rangoli patterns as:
- Section dividers between content areas
- Background textures (very subtle, low opacity)
- Loading animations (kolam dots connecting)
- Page transition elements

**Elephant Border**: Repeating elephant motif (from reference Image 2) as decorative borders for section headers.

**Gopuram Silhouette**: Subtle temple tower silhouettes in hero sections and page backgrounds.

**Typography**:
- Tamil text: Noto Sans Tamil (Google Fonts) — for kural display
- English text: Inter or similar clean sans-serif
- Kural display should be large, centered, with generous line-height
- Use traditional Tamil formatting where appropriate

### Page Structure

1. **Home** (`/`)
   - Hero with animated kolam pattern background
   - "Kural of the Day" card (prominent, with illustration)
   - Section navigation (Aram / Porul / Inbam) with visual cards
   - Quick search bar

2. **Explore** (`/explore`)
   - Browse by section → chapter → kural
   - Grid layout with chapter cards showing illustration thumbnails
   - Sidebar with section filters
   - Full-text search with results highlighting

3. **Kural Detail** (`/kural/[id]`)
   - Large Tamil text with transliteration below
   - English translation and explanation
   - Chapter illustration as hero/background
   - Navigation: prev/next kural, back to chapter
   - Share button (generates OG image with kural text)

4. **Chapter View** (`/chapter/[id]`)
   - Chapter illustration as hero
   - All 10 kurals listed with Tamil + English
   - Chapter description and context

5. **API Documentation** (`/api-docs`)
   - Interactive Swagger UI
   - Code examples in JS, Python, cURL
   - Rate limit info
   - "Try it" playground

6. **About** (`/about`)
   - About Thiruvalluvar and Thirukkural
   - Project credits
   - GitHub link

### UX Details
- Smooth page transitions (framer-motion)
- Kolam dot loading animation
- Dark mode support with adjusted temple palette
- PWA-ready for mobile
- Tamil/English language toggle
- Keyboard navigation (← → for prev/next kural)
- Social share with auto-generated OG images

---

## Image Strategy — Curated Illustrations

133 illustrations, one per adhikaram (chapter), with visual style varying by section:

### Aram (Virtue, Ch 1–38)
- **Style**: Warm watercolor, temple interiors, spiritual imagery
- **Palette**: Deep golds, warm maroons, soft saffron
- **Motifs**: Oil lamps, temple gopurams, lotus flowers, sacred rivers

### Porul (Wealth/Governance, Ch 39–108)
- **Style**: Earthy tones, governance scenes, nature
- **Palette**: Sandstone, earth browns, muted greens, royal blues
- **Motifs**: Elephants, fortresses, royal courts, agriculture, forests

### Inbam (Love, Ch 109–133)
- **Style**: Lush romantic watercolor, softer palette
- **Palette**: Soft pinks, gentle teals, moonlit blues, jasmine whites
- **Motifs**: Moonlit gardens, jasmine garlands, peacocks, lotus ponds

### Generation Approach
Pre-generate with Midjourney/DALL-E using consistent style prompts. Store as WebP (quality 80, ~50-100KB each) on Cloudflare R2 or in the repo's `/public/images/chapters/` directory for static export.

---

## Project Structure

```
thirukkural/
├── CLAUDE.md                    # This file
├── README.md                    # Public readme
├── package.json
│
├── data/
│   ├── kurals.json              # All 1330 kurals
│   ├── chapters.json            # 133 adhikarams
│   ├── sections.json            # 3 paals
│   └── scripts/
│       ├── build-database.ts    # Script to compile/validate data
│       └── generate-search-index.ts
│
├── api/                         # Cloudflare Worker
│   ├── wrangler.toml
│   ├── src/
│   │   ├── index.ts             # Worker entry point + router
│   │   ├── routes/
│   │   │   ├── kurals.ts
│   │   │   ├── chapters.ts
│   │   │   ├── sections.ts
│   │   │   ├── random.ts
│   │   │   └── search.ts
│   │   ├── middleware/
│   │   │   ├── cors.ts
│   │   │   ├── cache.ts
│   │   │   └── rateLimit.ts
│   │   └── utils/
│   │       ├── response.ts      # Standard response wrapper
│   │       └── search.ts        # Tamil + English search logic
│   └── openapi.yaml             # Swagger spec
│
├── web/                         # Next.js frontend
│   ├── next.config.js           # Static export config
│   ├── tailwind.config.js       # Custom Tamil theme
│   ├── app/
│   │   ├── layout.tsx           # Root layout with Tamil fonts
│   │   ├── page.tsx             # Home
│   │   ├── explore/page.tsx
│   │   ├── kural/[id]/page.tsx
│   │   ├── chapter/[id]/page.tsx
│   │   ├── api-docs/page.tsx
│   │   └── about/page.tsx
│   ├── components/
│   │   ├── ui/                  # Base UI components
│   │   ├── KuralCard.tsx
│   │   ├── ChapterGrid.tsx
│   │   ├── SearchBar.tsx
│   │   ├── KolamPattern.tsx     # SVG kolam decorative patterns
│   │   ├── ElephantBorder.tsx   # Repeating elephant motif
│   │   ├── GopuramHero.tsx      # Temple silhouette backgrounds
│   │   ├── SectionNav.tsx
│   │   └── KuralOfTheDay.tsx
│   ├── lib/
│   │   ├── api.ts               # API client
│   │   ├── types.ts             # TypeScript interfaces
│   │   └── utils.ts
│   └── public/
│       ├── fonts/
│       ├── images/
│       │   ├── chapters/        # 133 chapter illustrations
│       │   ├── patterns/        # Kolam SVGs
│       │   └── og/              # Generated OG images
│       └── favicon.ico
│
├── prompts/                     # Midjourney/DALL-E prompts
│   └── chapter-illustrations.md # 133 prompts mapped to chapters
│
└── docs/
    └── architecture.md
```

---

## Build Order

### Phase 1: Data Foundation
1. Build the complete `kurals.json` with all 1330 kurals (Tamil, transliteration, English, explanations)
2. Build `chapters.json` with all 133 adhikarams
3. Build `sections.json` with the 3 paals
4. Write validation script to verify data integrity (counts, references, Unicode)

### Phase 2: API
1. Set up Cloudflare Worker with Hono router (lightweight, fast)
2. Implement all endpoints
3. Add CORS, caching (ETag), rate limiting middleware
4. Write OpenAPI spec
5. Add search with Tamil Unicode support

### Phase 3: Frontend
1. Next.js setup with Tamil theme (Tailwind config with custom colors)
2. KolamPattern + ElephantBorder + GopuramHero components
3. Home page with Kural of the Day
4. Explore page with chapter grid
5. Kural detail page with chapter illustration
6. Search functionality
7. API docs page with Swagger UI
8. Dark mode, PWA, OG image generation

### Phase 4: Illustrations
1. Generate Midjourney prompts for all 133 chapters
2. Generate images in batches
3. Optimize to WebP, upload to R2
4. Map URLs in chapters.json

### Phase 5: Polish
1. Page transitions (framer-motion)
2. Kolam loading animation
3. Keyboard navigation
4. Performance audit (Lighthouse 95+)
5. SEO (structured data, sitemaps)

---

## Data Sources for Kurals

Use publicly available Thirukkural datasets:
- GitHub repos with Thirukkural data in JSON/CSV format
- Tamil Virtual University translations
- Project Madurai texts
- GK Chettur's English translation (public domain)
- Mu. Varadarajan's Tamil explanations

Verify: all 1330 kurals present, proper Tamil Unicode (UTF-8), chapter mappings correct (Ch1 = kurals 1-10, Ch2 = kurals 11-20, etc.).

---

## Key Engineering Principles

- **Type-safe**: Full TypeScript across API and frontend
- **Edge-first**: API runs on Cloudflare's edge network globally
- **Static-first**: All pages pre-rendered, no server-side rendering needed
- **Zero-cost**: Entirely on free tiers (CF Pages + Workers + KV + R2)
- **Accessible**: WCAG 2.1 AA, proper Tamil language tags, keyboard nav
- **Fast**: Target <100ms API response, <1s page load, Lighthouse 95+
- **Beautiful**: Every pixel intentional, Tamil heritage in every detail