# Thirukkural — Deployment Plan
# Fly.io + Neon + Cloudflare · Zero Cost · Production Grade

---

## Architecture Overview

```
                     ┌─────────────────────────────────────────────┐
                     │            Cloudflare (Free)                 │
                     │                                              │
  User ─────────────►│  CF Pages          CF CDN (proxy/cache)     │
                     │  (Next.js static)  ─────────────────────────►│──► Fly.io API
                     │                    Cache-Control: immutable  │    (Hono + Node.js)
                     │  CF WAF            Returns cached on hit     │         │
                     │  (DDoS + bots)     Forwards miss to Fly.io  │         │
                     └─────────────────────────────────────────────┘         │
                                                                              ▼
                                                                    ┌─────────────────┐
                                                                    │  Neon (Free)     │
                                                                    │  PostgreSQL      │
                                                                    │  full-text       │
                                                                    │  search +        │
                                                                    │  auto-suspend    │
                                                                    └─────────────────┘
```

### Why This Topology

| Concern | Solution |
|---------|----------|
| Static frontend bandwidth | CF Pages — unlimited, globally cached |
| API compute cost | Fly.io auto-stop machines (pay $0 when sleeping) |
| Database cost | Neon auto-suspend + only ~1.3MB of kural data |
| API request cost | CF CDN caches immutable data → Fly.io sees only cache misses |
| DDoS / bots | CF WAF + rate limiting rules (free plan) |
| Cold-start latency | CF CDN absorbs 95%+ of traffic; Fly.io wakes in ~2s |

**Expected origin load**: With immutable caching at CF edge, Fly.io handles only
cache misses. For 1330 fixed kurals that never change, each kural/chapter is cached
once per CF PoP — effectively zero ongoing origin cost.

---

## Free Tier Budget

| Service | Free Allowance | Projected Usage | Headroom |
|---------|---------------|-----------------|----------|
| **Cloudflare Pages** | Unlimited bandwidth, 500 builds/month | ~5 builds/month | 99% left |
| **Cloudflare CDN** | Unlimited proxied bandwidth | All static + cached API | Unlimited |
| **Cloudflare WAF** | 1 custom rate-limit rule, bot fight mode | 1 rule (burst protect) | Adequate |
| **Fly.io** | 3x shared-cpu-1x 256MB VMs, 160GB egress | 1 VM (auto-stop) | 2 VMs spare |
| **Neon** | 0.5GB storage, 191 compute-hours/month | ~1.3MB, <5 hrs/month | Massive |

**Hard limit risks:**
- Neon 0.5GB storage — kural data is ~1.3MB; safe.
- Fly.io 160GB egress — all responses flow through CF CDN (egress from Fly.io is only cache misses, negligible).
- CF Workers 100K req/day — not used for main API; only if you add edge rate-limit logic.

---

## Service-by-Service Setup

---

### 1. Neon — PostgreSQL Database

#### 1.1 Create Project

```bash
# Sign up at neon.tech, create project: "thirukkural"
# Free tier: 1 project, auto-suspend after 5 min idle, 0.5GB storage
# Copy the connection string — looks like:
# postgresql://user:password@ep-xxx.us-east-2.aws.neon.tech/thirukkural?sslmode=require
```

#### 1.2 Schema

```sql
-- Run once in Neon console or via migration script

CREATE EXTENSION IF NOT EXISTS unaccent;

CREATE TABLE sections (
  id        TEXT PRIMARY KEY,          -- 'aram' | 'porul' | 'inbam'
  name_tamil    TEXT NOT NULL,
  name_english  TEXT NOT NULL,
  chapter_range INT[2] NOT NULL,
  chapter_count INT NOT NULL
);

CREATE TABLE chapters (
  id                INT  PRIMARY KEY,  -- 1–133
  name_tamil        TEXT NOT NULL,
  name_english      TEXT NOT NULL,
  section           TEXT NOT NULL REFERENCES sections(id),
  description       TEXT NOT NULL,
  illustration_url  TEXT NOT NULL,
  illustration_theme TEXT NOT NULL,
  kural_range       INT[2] NOT NULL
);

CREATE TABLE kurals (
  id               INT  PRIMARY KEY,   -- 1–1330
  tamil            TEXT NOT NULL,
  transliteration  TEXT NOT NULL,
  english          TEXT NOT NULL,
  explanation      TEXT NOT NULL,
  mv_explanation   TEXT NOT NULL,
  chapter_id       INT  NOT NULL REFERENCES chapters(id),
  section          TEXT NOT NULL REFERENCES sections(id),
  kural_number     INT  NOT NULL,      -- 1–10 within chapter
  keywords         TEXT[] NOT NULL DEFAULT '{}',
  -- Full-text search vectors (pre-computed, indexed)
  search_en        TSVECTOR GENERATED ALWAYS AS (
                     to_tsvector('english', coalesce(english,'') || ' ' || coalesce(explanation,''))
                   ) STORED,
  search_ta        TSVECTOR GENERATED ALWAYS AS (
                     to_tsvector('simple', coalesce(tamil,'') || ' ' || coalesce(transliteration,''))
                   ) STORED
);

CREATE INDEX idx_kurals_chapter   ON kurals(chapter_id);
CREATE INDEX idx_kurals_section   ON kurals(section);
CREATE INDEX idx_kurals_search_en ON kurals USING GIN(search_en);
CREATE INDEX idx_kurals_search_ta ON kurals USING GIN(search_ta);
```

#### 1.3 Seed Script

```typescript
// data/scripts/seed-neon.ts  (run once)
// npx tsx data/scripts/seed-neon.ts
import { neon } from '@neondatabase/serverless';
import kurals from '../kurals.json';
import chapters from '../chapters.json';
import sections from '../sections.json';

const sql = neon(process.env.DATABASE_URL!);

async function seed() {
  // Insert sections, chapters, kurals in order
  // Use sql.transaction() for atomic bulk insert
  // All data is immutable — seed once, never update
}
```

#### 1.4 Security — Neon

- **Connection string in secrets only** — never in code or git
- **SSL required**: `?sslmode=require` always in connection string
- **Read-only role**: Create a `thirukkural_readonly` role for the API
  ```sql
  CREATE ROLE thirukkural_readonly LOGIN PASSWORD 'generated-strong-password';
  GRANT CONNECT ON DATABASE thirukkural TO thirukkural_readonly;
  GRANT SELECT ON ALL TABLES IN SCHEMA public TO thirukkural_readonly;
  ```
- **No writes from API**: All data is immutable; the API role has SELECT only
- **Connection pooling**: Use Neon's built-in PgBouncer endpoint (`-pooler` hostname)
  for the API to avoid connection exhaustion on Fly.io

---

### 2. Fly.io — API Server

#### 2.1 Project Setup

```bash
# Install flyctl
brew install flyctl       # macOS
flyctl auth login

# Initialize from api/ directory
cd api
flyctl launch             # creates fly.toml, skips deploy for now
# App name: thirukkural-api
# Region: Singapore (sin) — closest to Tamil Nadu users
# Don't add Postgres (using Neon instead)
# Don't deploy yet
```

#### 2.2 Adapt API from CF Workers to Node.js

The existing Hono app runs on CF Workers runtime. Fly.io runs Node.js.
Only the entry point and the `Env` bindings pattern need to change.

**Key changes required:**
1. Replace `wrangler.toml` bindings (`env.ASSETS`, `env.RATE_LIMIT_KV`) with environment variables
2. Add `@neondatabase/serverless` for database reads
3. Replace JSON-bundled data with SQL queries
4. Keep all middleware (cors, rateLimit, etag) — they're Hono middleware, framework-agnostic
5. Add `@hono/node-server` adapter

```bash
cd api
npm install @hono/node-server @neondatabase/serverless
npm install -D @types/node
```

**New entry point** (`api/src/server.ts`):
```typescript
import { serve } from '@hono/node-server';
import app from './index.ts';

const port = parseInt(process.env.PORT ?? '3000');
serve({ fetch: app.fetch, port }, () => {
  console.log(`Thirukkural API running on port ${port}`);
});
```

#### 2.3 `fly.toml`

```toml
app = "thirukkural-api"
primary_region = "sin"          # Singapore — closest to India

[build]
  dockerfile = "Dockerfile"

[env]
  NODE_ENV = "production"
  PORT = "3000"
  RATE_LIMIT_PER_MINUTE = "100"

[http_service]
  internal_port = 3000
  force_https = true            # Fly.io terminates TLS for free
  auto_stop_machines = "stop"   # Stop when no traffic (zero cost at rest)
  auto_start_machines = true    # Auto-wake on first request
  min_machines_running = 0      # Allow full scale-to-zero
  [http_service.concurrency]
    type = "requests"
    hard_limit = 250
    soft_limit = 200

[[vm]]
  size = "shared-cpu-1x"
  memory = "256mb"

[checks]
  [checks.health]
    grace_period = "10s"
    interval = "30s"
    method = "GET"
    path = "/"
    protocol = "http"
    timeout = "5s"
```

#### 2.4 `Dockerfile`

```dockerfile
FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci --production=false
COPY . .
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --production --ignore-scripts
COPY --from=builder /app/dist ./dist
EXPOSE 3000
CMD ["node", "dist/server.js"]
```

#### 2.5 Secrets

```bash
# Set secrets — stored encrypted in Fly.io, injected as env vars
flyctl secrets set DATABASE_URL="postgresql://thirukkural_readonly:PASSWORD@ep-xxx-pooler.us-east-2.aws.neon.tech/thirukkural?sslmode=require"

# Verify (values are never shown after setting)
flyctl secrets list
```

#### 2.6 Deploy

```bash
flyctl deploy
flyctl status
flyctl logs        # tail live logs
```

#### 2.7 Security — Fly.io

- **Force HTTPS**: `force_https = true` in fly.toml — plain HTTP redirects to HTTPS
- **Secrets only**: `DATABASE_URL` set via `flyctl secrets set`, never in fly.toml or git
- **Scale-to-zero**: Machine stops when idle — reduces attack surface
- **Internal port only**: Port 3000 not exposed externally; Fly.io proxy handles TLS termination
- **No SSH in prod**: `flyctl wireguard` if debugging needed; disable otherwise
- **Add security headers** in Hono middleware:

```typescript
// api/src/middleware/security.ts
import type { MiddlewareHandler } from 'hono';

export const securityHeaders: MiddlewareHandler = async (c, next) => {
  await next();
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('X-Frame-Options', 'DENY');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  c.header('Permissions-Policy', 'interest-cohort=()');
  // No CSP on API — only JSON responses
};
```

---

### 3. Cloudflare — CDN, Pages, WAF

#### 3.1 Domain Setup

```
# Add your domain to Cloudflare (free plan)
# Update nameservers at your registrar to Cloudflare's
# DNS records:
#
#   thirukkural.com     A      → CF Pages (proxied, orange cloud ON)
#   www.thirukkural.com CNAME  → thirukkural.com (proxied)
#   api.thirukkural.com CNAME  → thirukkural-api.fly.dev (proxied, orange cloud ON)
```

**Critical**: The orange cloud (proxied) on `api.thirukkural.com` means:
- Fly.io's real IP is never exposed
- CF caches, applies WAF, and handles TLS
- CF's IP is what the internet sees

#### 3.2 Cloudflare Pages — Frontend

```bash
# Connect GitHub repo in CF Pages dashboard
# Project name: thirukkural
# Framework preset: Next.js (Static Export)
# Build command: cd web && npm run build
# Build output directory: web/out
# Root directory: /
#
# Environment variables (CF Pages):
#   NEXT_PUBLIC_API_URL = https://api.thirukkural.com
```

Or via Wrangler CLI:
```bash
npm install -g wrangler
cd web
npm run build
wrangler pages deploy out --project-name=thirukkural
```

#### 3.3 Cloudflare Cache Rules (Critical for Zero Cost)

Create these in **CF Dashboard → Caching → Cache Rules** (free plan allows 10 rules):

**Rule 1 — Immutable API Data** (kurals, chapters, sections, stats):
```
When: hostname is api.thirukkural.com
AND URI path matches regex: ^/api/(kurals/\d+|chapters/\d+|chapters$|sections|stats)
Then:
  Edge TTL: Cache for 1 year (override origin)
  Browser TTL: Override to 1 year
  Cache everything: Enabled
```

**Rule 2 — Search (short TTL, query-based)**:
```
When: hostname is api.thirukkural.com
AND URI path starts with: /api/kurals
AND URI query string contains: q=
Then:
  Edge TTL: Cache for 5 minutes
  Cache everything: Enabled
```

**Rule 3 — Random (never cache)**:
```
When: hostname is api.thirukkural.com
AND URI path starts with: /api/random
Then:
  Bypass cache
```

#### 3.4 Cloudflare WAF — Security Rules

**Rule 1 — API Rate Limiting** (CF free plan: 1 rate limit rule):
```
When: hostname is api.thirukkural.com
Rate: More than 200 requests per 1 minute per IP
Then: Block (429)
```
Note: This is a coarse outer limit. The Hono middleware handles the inner 100/min limit.

**Bot Fight Mode**: Enable in CF Dashboard → Security → Bots → Bot Fight Mode (free).
Blocks known malicious bots automatically.

**Security Level**: Set to "Medium" — challenges suspicious IPs.

**SSL/TLS Mode**: Full (strict) — CF verifies Fly.io's certificate.
Fly.io provides valid TLS automatically.

#### 3.5 Security Headers via CF Transform Rules

Add via **CF Dashboard → Rules → Transform Rules → Modify Response Headers**:
```
When: hostname is thirukkural.com
Then add headers:
  Strict-Transport-Security: max-age=31536000; includeSubDomains; preload
  X-Content-Type-Options: nosniff
  X-Frame-Options: SAMEORIGIN
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: interest-cohort=()
  Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' https://api.thirukkural.com; frame-ancestors 'none'
```

---

## CI/CD Pipeline (GitHub Actions)

```yaml
# .github/workflows/deploy.yml
name: Deploy

on:
  push:
    branches: [main]

jobs:
  validate-data:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '22' }
      - run: npm ci
      - run: npx tsx data/scripts/build-database.ts --validate-only

  deploy-api:
    needs: validate-data
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '22' }
      - uses: superfly/flyctl-actions/setup-flyctl@master
      - run: cd api && npm ci
      - run: flyctl deploy --remote-only --app thirukkural-api
        env:
          FLY_API_TOKEN: ${{ secrets.FLY_API_TOKEN }}

  deploy-frontend:
    needs: validate-data
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '22' }
      - run: cd web && npm ci
      - run: cd web && npm run build
        env:
          NEXT_PUBLIC_API_URL: https://api.thirukkural.com
      - run: npx wrangler pages deploy web/out --project-name=thirukkural --branch=main
        env:
          CLOUDFLARE_API_TOKEN: ${{ secrets.CF_PAGES_TOKEN }}
          CLOUDFLARE_ACCOUNT_ID: ${{ secrets.CF_ACCOUNT_ID }}
```

**GitHub Secrets to configure:**
- `FLY_API_TOKEN` — from `flyctl auth token`
- `CF_PAGES_TOKEN` — CF API token with "Cloudflare Pages: Edit" permission
- `CF_ACCOUNT_ID` — from CF dashboard URL

---

## Security Checklist

### Secrets & Credentials
- [ ] `DATABASE_URL` stored only in Fly.io secrets — never in code, git, or fly.toml
- [ ] `FLY_API_TOKEN`, `CF_PAGES_TOKEN` in GitHub Actions secrets only
- [ ] `.env.local` in `.gitignore` — confirmed
- [ ] Neon uses read-only role (`thirukkural_readonly`) with SELECT-only grants
- [ ] No admin/write Neon credentials in any deployed service

### Transport Security
- [ ] CF SSL mode: Full (strict) for `thirukkural.com` and `api.thirukkural.com`
- [ ] `force_https = true` in fly.toml
- [ ] HSTS header with preload submitted to browser preload list
- [ ] All internal Neon connections use `sslmode=require`

### API Security
- [ ] CORS: Restrict `Access-Control-Allow-Origin` to `https://thirukkural.com` in production
  - Current implementation allows `*` — tighten this for the deployed API
- [ ] Rate limiting: CF WAF outer (200/min), Hono inner (100/min)
- [ ] All DB queries use parameterized statements — no string interpolation in SQL
- [ ] Input validation: Validate `:id` is integer 1–1330, `:paal` is enum
- [ ] No stack traces in error responses (`NODE_ENV=production` suppresses them)
- [ ] Security headers on all responses (via CF Transform Rules + Hono middleware)

### Infrastructure Security
- [ ] Fly.io private networking: Neon connection goes outbound (not via Fly private network)
- [ ] CF Bot Fight Mode enabled
- [ ] CF Security Level: Medium
- [ ] Fly.io machine only exposes port 3000 internally; no public port exposure

### Data Security
- [ ] Kural data is public domain — no PII, no sensitive data in DB
- [ ] No user accounts, sessions, or cookies — no GDPR surface
- [ ] No analytics that track individuals

---

## Scale Characteristics

### Traffic Tiers

**Tier 1 — Dormant (0–100 req/day)**
- Fly.io machine sleeps most of the time
- Neon compute suspended
- CF serves all cached responses
- **Monthly cost: $0**

**Tier 2 — Active (100–10K req/day)**
- CF serves 90%+ from cache
- Fly.io handles cache misses; auto-starts/stops as needed
- Neon wakes on DB queries, suspends after 5 min idle
- Fly.io free allowance: 160GB egress / month >> actual usage
- **Monthly cost: $0**

**Tier 3 — Viral (10K–1M req/day)**
- CF CDN absorbs all static + cached API (immutable kurals = still cached)
- Only `/api/random` and `/api/kurals?q=` bypass cache → hit Fly.io
- Fly.io may need 1–2 machines (still within 3 free VMs)
- Neon free tier may need upgrade (~$19/month for Launch plan)
- **Monthly cost: $0–$19**

**Tier 4 — Scale-out (1M+ req/day)**
- Add CF Workers for rate limiting at edge (100K req/day free; $5/month for 10M)
- Scale Fly.io to 3+ machines with `min_machines_running = 1`
- Upgrade Neon to Launch plan or add read replicas
- **Monthly cost: ~$5–$30**

### Scaling Knobs (when needed, in order of cost)

1. Increase `min_machines_running` to 1 in fly.toml — eliminates cold starts ($1.94/month)
2. Upgrade Neon to Launch plan for more compute hours ($19/month)
3. Add CF Workers rate limiter at edge ($5/month for 10M requests)
4. Scale Fly.io VM to `performance-1x` for faster responses ($~15/month)
5. Enable Neon read replicas for geographic distribution

---

## Cold Start Mitigation

The auto-stop machine has a ~2–3s cold start. Mitigate for free:

1. **Cache everything possible** — CF CDN means most users never hit a cold Fly.io machine
2. **Keepalive ping**: Add a CF Worker cron (free, 1 cron trigger) to ping
   `api.thirukkural.com/` every 5 minutes during daytime hours:
   ```javascript
   // CF Worker: thirukkural-keepalive
   export default {
     async scheduled(event, env, ctx) {
       await fetch('https://api.thirukkural.com/');
     }
   };
   ```
3. **Pre-warm via CF Pages build hook**: The deploy pipeline can hit the API after deploy

---

## Environment Variables Reference

### Fly.io (set via `flyctl secrets set`)
```
DATABASE_URL     postgresql://thirukkural_readonly:PWD@ep-xxx-pooler.region.aws.neon.tech/thirukkural?sslmode=require
NODE_ENV         production
PORT             3000 (set in fly.toml [env], not a secret)
```

### Cloudflare Pages (set in dashboard)
```
NEXT_PUBLIC_API_URL   https://api.thirukkural.com
```

### Local Development
```
# api/.env.local (git-ignored)
DATABASE_URL=postgresql://...@...neon.tech/thirukkural?sslmode=require
NODE_ENV=development
PORT=3000

# web/.env.local (already exists, git-ignored)
NEXT_PUBLIC_API_URL=http://localhost:3000
```

---

## Deployment Order

```
1. Create Neon project + schema + read-only role
2. Seed database from local:  npx tsx data/scripts/seed-neon.ts
3. Adapt api/src to use @hono/node-server + @neondatabase/serverless
4. Test locally:  cd api && npm run dev
5. flyctl launch  (creates fly.toml)
6. flyctl secrets set DATABASE_URL="..."
7. flyctl deploy
8. Test: curl https://thirukkural-api.fly.dev/api/kurals/1
9. Add domain to Cloudflare DNS
10. Point api.thirukkural.com CNAME → thirukkural-api.fly.dev (proxied)
11. Configure CF Cache Rules (3 rules above)
12. Configure CF WAF rate limit rule
13. Configure CF Transform Rules for security headers
14. Build + deploy frontend to CF Pages
15. Configure GitHub Actions secrets + push to main
16. Smoke test full flow: thirukkural.com → CF Pages → api.thirukkural.com → CF Cache → Fly.io → Neon
```

---

## Monitoring (Free)

| What | How |
|------|-----|
| API uptime | Fly.io built-in health checks (defined in fly.toml) |
| API logs | `flyctl logs --app thirukkural-api` |
| Request analytics | CF Dashboard → Analytics (requests, cache hit rate, threats) |
| DB health | Neon Dashboard → Monitoring tab |
| Frontend performance | CF Pages → Web Analytics (privacy-first, free) |
| Synthetic ping | UptimeRobot free plan (50 monitors, 5-min interval) |

**Key metric to watch**: CF cache hit rate for `api.thirukkural.com`.
Target: >95% hit rate (means Fly.io is barely loaded).

---

## Summary

| Component | Service | Plan | Monthly Cost |
|-----------|---------|------|-------------|
| Frontend hosting | Cloudflare Pages | Free | $0 |
| CDN / WAF / DDoS | Cloudflare | Free | $0 |
| API server | Fly.io (auto-stop) | Free allowance | $0 |
| Database | Neon (auto-suspend) | Free | $0 |
| TLS certificates | Fly.io + Cloudflare | Auto / Free | $0 |
| DNS | Cloudflare | Free | $0 |
| CI/CD | GitHub Actions | Free (2000 min/month) | $0 |
| **Total** | | | **$0/month** |
