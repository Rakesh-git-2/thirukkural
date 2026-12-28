# Thirukkural by Rakesh

A production-grade web application and public REST API for all 1330 verses of the Thirukkural — the ancient Tamil classic by Thiruvalluvar.

---

## What is the Thirukkural?

The Thirukkural (திருக்குறள்) is a classical Tamil text written by the poet-philosopher Thiruvalluvar, estimated to be around 2,000 years old. It consists of **1,330 couplets (kurals)** organized into **133 chapters (adhikarams)** across three books (paals):

| Book | Tamil | Chapters | Kurals |
|---|---|---|---|
| Aram | அறத்துப்பால் (Virtue) | 1–38 | 1–380 |
| Porul | பொருட்பால் (Wealth / Governance) | 39–108 | 381–1080 |
| Inbam | காமத்துப்பால் (Love) | 109–133 | 1081–1330 |

---

## Screenshots

| Home | Explore |
|---|---|
| ![Home page showing hero with Thiruvalluvar illustration, search bar, and Kural of the Day](docs/screenshots/home.png) | ![Explore page showing section cards and chapter grid](docs/screenshots/explore.png) |

| Kural Detail | Chapter View |
|---|---|
| ![Kural detail showing Tamil verse, transliteration, English translation and MV commentary](docs/screenshots/kural-detail.png) | ![Chapter view showing chapter hero card and list of kurals](docs/screenshots/chapter.png) |

---

## Live URLs

- **Frontend**: https://thirukkural-54t.pages.dev (Cloudflare Pages)
- **API**: https://thirukkural-rs.fly.dev (Fly.io — Singapore)

> Local dev: frontend on `http://localhost:3001`, API on `http://localhost:3000`

---

## Data Sources & Credits

### Primary Source — Daily Project Thirukkural Blog

All 1330 kurals were collected from **[Daily Project Thirukkural](https://dailyprojectthirukkural.blogspot.com)**, a Blogger-hosted archive that publishes each kural as an individual post with rich commentary. This blog is the primary upstream source for:

- **Tamil verse** — original two-line couplet in Tamil Unicode
- **Transliteration** — Romanized Tamil
- **English translation** — verse-level translation
- **Mu. Varadarajan commentary** (mu_explanation) — Tamil prose explanation by scholar Mu. Varadarajan (மு. வரதராசன்), one of the foremost Tamil literary scholars of the 20th century
- **Parimelazhagar commentary** — classical Tamil commentary
- **Full meaning** — expanded English explanation

### Commentators

| Name | Language | Notes |
|---|---|---|
| **Mu. Varadarajan** (மு. வரதராசன்) | Tamil | 20th-century Tamil scholar; his commentaries are considered among the most accessible modern Tamil prose explanations of the Kural |
| **Parimelazhagar** (பரிமேலழகர்) | Classical Tamil | 13th-century scholar; wrote one of the most authoritative medieval commentaries |
| **Salamon** | English | English prose commentary included in the blog source |

### Chapter & Section Metadata

Chapter names in Tamil and English, section assignments, and kural range boundaries are derived from standard canonical references and validated against the 10-kurals-per-chapter structure defined by the text itself.

### Illustration Themes

AI illustration prompts for all 133 chapters were written by the project authors, drawing on the cultural and thematic content of each chapter. Actual illustrations are generated using **Cloudflare Workers AI** (`@cf/bytedance/stable-diffusion-xl-lightning`).

---

## How the Data Was Collected

The data pipeline runs in three stages. All scripts are in `data/scripts/` and can be re-run at any time.

### Stage 1 — Scraping (`scrape-blog.ts`)

The scraper fetches all posts from the blog using the **Blogger JSON Feed API**:

```
https://www.blogger.com/feeds/1158688811633439843/posts/default
```

**Two-phase fetch strategy:**

1. **Main feed** — Paginated fetch of all posts in batches of 150, with 800ms delay between pages to avoid rate limiting. Newer posts have richer HTML structure (structured `<h3>` tags for each field).

2. **Per-chapter label fetch** — For any chapter that has fewer than 10 kurals after the main feed, the scraper fetches posts by their Blogger label (`Athikaaram_031`, etc.) to fill gaps.

**HTML parsing challenge:** The blog evolved over time — older posts and newer posts use different HTML structures for the same content. The parser handles five distinct formats for extracting the Tamil verse:
- `<h2><span>குறள் N</span></h2>` (headings with span)
- `<h3>குறள் N</h3>` (plain headings)
- `<b>குறள் N</b>` (bold tags)
- `<div>குறள் N</div>` (div-wrapped)
- `<p>குறள் N<br/>LINE1<br/>LINE2</p>` (paragraph with line breaks)

Output: `data/raw-posts.json` — one record per kural with raw scraped fields.

### Stage 2 — Database Build (`build-database.ts`)

Normalizes the raw posts into three canonical JSON files:

- Assigns each kural to its correct chapter and section based on `Athikaaram_NNN` labels
- Applies Unicode NFC normalization to all Tamil text
- Constructs chapter records with illustration URLs and AI prompt themes
- Validates: exactly 1330 kurals, 133 chapters × 10 kurals each, correct section assignments
- Writes `data/kurals.json`, `data/chapters.json`, `data/sections.json`

Three kurals (346, 477, 1164) use hardcoded fallback data because the blog posts for those kurals have non-standard HTML that the parser cannot handle.

### Stage 3 — Search Index (`generate-search-index.ts`)

Builds a pre-computed search index for full-text search across Tamil and English:

- **Word index** — exact token lookup for English words (3+ chars, stop words filtered) and Tamil tokens (Unicode range `஀–௿`)
- **Trigram index** — 3-character substrings for fuzzy/substring matching

Output: `data/search-index.json` (~5.9 MB) — loaded once per Cloudflare Worker isolate at runtime.

### Running the Pipeline

```bash
# Full pipeline (scrape → build → index)
npm run data:all

# Individual stages
npm run data:scrape        # ~5–10 min, fetches from Blogger API
npm run data:build         # <5 sec, normalizes and validates
npm run data:search-index  # ~10 sec, builds search index
```

---

## API

All endpoints return `{ data: T, meta: { timestamp: string } }` on success, or `{ error: { status, message, tamil_message } }` on failure.

```
GET /api/kurals/:id            → Single kural (1–1330) with chapter context
GET /api/kurals?q=QUERY        → Full-text search (Tamil + English)
GET /api/chapters              → All 133 chapters
GET /api/chapters/:id          → Chapter info + all 10 kurals
GET /api/sections              → All 3 paals
GET /api/sections/:paal        → Section + chapter list  (aram | porul | inbam)
GET /api/random                → Random kural
GET /api/random?section=aram   → Random kural from a specific section
GET /api/stats                 → Total counts + section breakdown
```

Rate limit: 100 requests/minute per IP.

---

## Running Locally

```bash
npm install

# Start API (copy api/.env.local.example → api/.env.local, fill in DATABASE_URL)
npm run api:dev       # → http://localhost:3000

# Start frontend (Next.js)
npm run web:dev       # → http://localhost:3001
```

### Generating Illustrations

Copy `.env.example` to `.env` and fill in your Cloudflare credentials, then:

```bash
# Preview prompts without calling the API
npm run illustrations:dry-run

# Generate all 133 chapter illustrations (uses Cloudflare Workers AI)
npm run illustrations:generate

# Generate a single chapter
npx tsx data/scripts/generate-illustrations.ts --chapter=1

# Resume from a specific chapter
npx tsx data/scripts/generate-illustrations.ts --start=50
```

Free tier quota: ~10,000 neurons/day (~31 images/day on the lightning model).

---

## Testing

```bash
npm run test        # all workspaces
npm run test:api    # API unit + integration tests (runs in workerd)
npm run test:web    # Web utility tests (jsdom)
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 15 (App Router, static export) |
| Frontend hosting | Cloudflare Pages |
| API | Hono + Node.js (`@hono/node-server`) |
| API hosting | Fly.io (Singapore, auto-stop) |
| Database | Neon PostgreSQL (Singapore, auto-suspend) |
| Rate limiting | In-memory (+ Cloudflare WAF outer limit) |
| Search index | Built in-memory from DB at startup (trigram + word) |
| Illustrations | Cloudflare Workers AI (SDXL Lightning) |
| Image storage | Cloudflare R2 / `/public/images/` |
| Testing | Vitest |

---

## Copyright & Legal

This is a **personal learning project** — non-commercial, not affiliated with any publisher.

| Content | Status |
|---|---|
| Tamil verse (குறள்) | Public domain (~2,000 years old) |
| Parimelazhagar commentary | Public domain (13th century) |
| Mu. Varadarajan commentary (`mv_explanation`) | Likely protected until ~2034 (died 1974; India: 60 years post-death) |
| Blog commentary / explanations | Blog author's copyright |
| Project source code | MIT License |

The `mv_explanation` and `explanation` fields contain content that may be under copyright. This project uses them solely for personal education under fair use principles. If you are a rights holder and object to this use, please open an issue and the content will be removed.

See [NOTICE.md](NOTICE.md) for full attribution details.
