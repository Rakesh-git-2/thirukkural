#!/usr/bin/env tsx
/**
 * Seeds the Neon PostgreSQL database with all Thirukkural data.
 *
 * Run once (with admin/owner role):
 *   DATABASE_URL="postgresql://owner:pass@..." npx tsx data/scripts/seed-neon.ts
 *
 * Safe to re-run — all inserts use ON CONFLICT DO NOTHING.
 */
import { neon } from '@neondatabase/serverless';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dataDir = join(__dirname, '..');

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('ERROR: DATABASE_URL environment variable is not set');
  process.exit(1);
}

const sql = neon(url);

const sections = JSON.parse(readFileSync(join(dataDir, 'sections.json'), 'utf8'));
const chapters = JSON.parse(readFileSync(join(dataDir, 'chapters.json'), 'utf8'));
const kurals   = JSON.parse(readFileSync(join(dataDir, 'kurals.json'), 'utf8'));

async function createSchema() {
  console.log('Creating schema...');

  await sql`
    CREATE TABLE IF NOT EXISTS sections (
      id            TEXT PRIMARY KEY,
      name_tamil    TEXT NOT NULL,
      name_english  TEXT NOT NULL,
      chapter_range INT[] NOT NULL,
      chapter_count INT   NOT NULL
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS chapters (
      id                 INT  PRIMARY KEY,
      name_tamil         TEXT NOT NULL,
      name_english       TEXT NOT NULL,
      section            TEXT NOT NULL REFERENCES sections(id),
      description        TEXT NOT NULL DEFAULT '',
      illustration_url   TEXT NOT NULL DEFAULT '',
      illustration_theme TEXT NOT NULL DEFAULT '',
      kural_range        INT[] NOT NULL
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS kurals (
      id               INT  PRIMARY KEY,
      tamil            TEXT NOT NULL,
      transliteration  TEXT NOT NULL DEFAULT '',
      english          TEXT NOT NULL,
      explanation      TEXT NOT NULL DEFAULT '',
      mv_explanation   TEXT NOT NULL DEFAULT '',
      chapter_id       INT  NOT NULL REFERENCES chapters(id),
      section          TEXT NOT NULL REFERENCES sections(id),
      kural_number     INT  NOT NULL,
      keywords         TEXT[] NOT NULL DEFAULT '{}'
    )
  `;

  await sql`CREATE INDEX IF NOT EXISTS idx_kurals_chapter ON kurals(chapter_id)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_kurals_section ON kurals(section)`;

  // Create read-only role for the API (only needed once; safe to re-run)
  await sql`
    DO $$
    BEGIN
      IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'thirukkural_readonly') THEN
        CREATE ROLE thirukkural_readonly LOGIN PASSWORD 'CHANGE_ME_BEFORE_USE';
      END IF;
    END
    $$
  `;
  await sql`GRANT CONNECT ON DATABASE neondb TO thirukkural_readonly`;
  await sql`GRANT USAGE ON SCHEMA public TO thirukkural_readonly`;
  await sql`GRANT SELECT ON ALL TABLES IN SCHEMA public TO thirukkural_readonly`;
}

async function seedSections() {
  console.log(`Seeding ${sections.length} sections...`);
  for (const s of sections) {
    await sql`
      INSERT INTO sections (id, name_tamil, name_english, chapter_range, chapter_count)
      VALUES (${s.id}, ${s.name_tamil}, ${s.name_english}, ${s.chapter_range}, ${s.chapter_count})
      ON CONFLICT (id) DO NOTHING
    `;
  }
}

async function seedChapters() {
  console.log(`Seeding ${chapters.length} chapters...`);
  for (const ch of chapters) {
    await sql`
      INSERT INTO chapters (id, name_tamil, name_english, section, description, illustration_url, illustration_theme, kural_range)
      VALUES (
        ${ch.id}, ${ch.name_tamil}, ${ch.name_english}, ${ch.section},
        ${ch.description ?? ''}, ${ch.illustration_url ?? ''}, ${ch.illustration_theme ?? ''},
        ${ch.kural_range}
      )
      ON CONFLICT (id) DO NOTHING
    `;
  }
}

async function seedKurals() {
  console.log(`Seeding ${kurals.length} kurals...`);
  for (const k of kurals) {
    await sql`
      INSERT INTO kurals (id, tamil, transliteration, english, explanation, mv_explanation, chapter_id, section, kural_number, keywords)
      VALUES (
        ${k.id}, ${k.tamil}, ${k.transliteration ?? ''}, ${k.english},
        ${k.explanation ?? ''}, ${k.mv_explanation ?? ''},
        ${k.chapter_id}, ${k.section}, ${k.kural_number},
        ${k.keywords ?? []}
      )
      ON CONFLICT (id) DO NOTHING
    `;
  }
}

async function main() {
  await createSchema();
  await seedSections();
  await seedChapters();
  await seedKurals();

  const [row] = await sql`SELECT COUNT(*)::int AS count FROM kurals`;
  console.log(`Done. ${row.count} kurals in database.`);

  console.log('\nNext step: update thirukkural_readonly password in Neon console,');
  console.log('then set DATABASE_URL in Fly.io secrets:');
  console.log('  flyctl secrets set DATABASE_URL="postgresql://thirukkural_readonly:NEW_PASS@ep-xxx-pooler..."');
}

main().catch(err => {
  console.error('Seed failed:', err);
  process.exit(1);
});
