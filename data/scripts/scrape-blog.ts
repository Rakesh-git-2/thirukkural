/**
 * scrape-blog.ts
 *
 * Fetches all kural posts from dailyprojectthirukkural.blogspot.com
 * via the Blogger JSON Feed API and saves raw structured data.
 *
 * Post formats:
 *   - "newer": <h3>Transliteration</h3>, <h3>English Translation</h3>, verse in <div> tags
 *   - "older": <b>குறள் N</b><br/> verse lines via <br/> tags, commentaries in <b> tags
 *
 * Run: npx tsx data/scripts/scrape-blog.ts
 */

import { writeFileSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..', '..');

// ─── Types ───────────────────────────────────────────────────────────────────

interface BloggerEntry {
  title: { $t: string };
  content?: { $t: string };
  published: { $t: string };
  category?: Array<{ term: string }>;
  link?: Array<{ rel: string; href: string }>;
}

interface BloggerFeed {
  feed: {
    'openSearch$totalResults': { $t: string };
    'openSearch$startIndex': { $t: string };
    entry?: BloggerEntry[];
    link?: Array<{ rel: string; href: string }>;
  };
}

export interface RawKuralPost {
  kural_number: number;
  title: string;
  published: string;
  url: string;
  categories: string[];
  section_raw: string;        // "01 அறத்துப்பால்"
  athikaram_raw: string;      // "Athikaaram_031"
  chapter_name_tamil: string; // "வெகுளாமை"
  tamil_line1: string;
  tamil_line2: string;
  classification: string;     // "[அறத்துப்பால், துறவறவியல், வெகுளாமை]"
  transliteration: string;
  english_translation: string;
  mv_commentary: string;
  parimelazhagar: string;
  salamon: string;
  full_meaning: string;
  post_format: 'newer' | 'older';
  raw_html_length: number;
}

// ─── HTML Parsing ─────────────────────────────────────────────────────────────

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function decodeHtmlEntities(rawHtml: string): string {
  return rawHtml
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(parseInt(code)))
    .replace(/&nbsp;/g, ' ');
}

/**
 * Extract Tamil verse lines. Handles all known blog post HTML formats:
 *   1. <h1-6><span>குறள் N</span></h1-6>  (span in heading)
 *   2. <h2>குறள் N</h2>                   (plain heading)
 *   3. <b[style]>குறள் N [<br/>]</b>       (bold, optional br, optional trailing space/&nbsp;)
 *   4. <div>குறள் N</div> then verse divs  (heading in own div)
 *   5. <p>குறள் N<br/>LINE1<br/>LINE2</p>  (plain text in p with br)
 */
function extractTamilVerse(rawHtml: string): { line1: string; line2: string; classification: string } {
  const html = decodeHtmlEntities(rawHtml);
  let headingEnd = -1;

  // 1. h1-h6 with span (require digit): <h2><span>குறள் N</span></h2>
  //    Use last match to skip any TOC headings that appear before the actual kural
  const hSpanMatches = [...html.matchAll(/குறள் \d{1,4}\s*<\/span>\s*<\/h[1-6]>/g)];
  if (hSpanMatches.length > 0) {
    const m = hSpanMatches[hSpanMatches.length - 1];
    headingEnd = m.index! + m[0].length;
  }

  // 2. Plain h1-h6: <h3>குறள் N</h3>
  if (headingEnd === -1) {
    const hMatch = html.match(/குறள் \d{1,4}\s*<\/h[1-6]>/);
    if (hMatch?.index !== undefined) {
      headingEnd = hMatch.index + hMatch[0].length;
    }
  }

  // 3. Bold with optional attrs/trailing space/br: <b[...>]குறள் N[ <br/>]</b>
  if (headingEnd === -1) {
    const bMatch = html.match(/<b[^>]*>குறள் \d{1,4}\s*(?:<br\s*\/?>)?\s*<\/b>/);
    if (bMatch?.index !== undefined) {
      headingEnd = bMatch.index + bMatch[0].length;
      if (html.slice(headingEnd, headingEnd + 6) === '</div>') headingEnd += 6;
    }
  }

  // 4. Closing tag variants: குறள் N</div>  or  குறள் N</span>
  if (headingEnd === -1) {
    const bdMatch = html.match(/குறள் \d{1,4}\s*<\/(?:div|span)>/);
    if (bdMatch?.index !== undefined) headingEnd = bdMatch.index + bdMatch[0].length;
  }

  // 5. Plain text with <br>: குறள் N<br (in <p> or <div> body)
  if (headingEnd === -1) {
    const brHeadMatch = html.match(/குறள் \d{1,4}\s*<br/);
    if (brHeadMatch?.index !== undefined) {
      headingEnd = brHeadMatch.index + brHeadMatch[0].length - 3;
    }
  }

  if (headingEnd === -1) return { line1: '', line2: '', classification: '' };

  const segment = html.slice(headingEnd, headingEnd + 2000);

  const classifMatch = segment.match(/\[([^\]]+)\]/);
  const classification = classifMatch ? classifMatch[1].trim() : '';

  // Strategy A: span-in-div — <div><span>LINE</span></div>
  const spanInDivMatches: string[] = [];
  const sidRegex = /<(?:div|p)[^>]*>\s*<span[^>]*>([^<]+)<\/span>\s*<\/(?:div|p)>/g;
  let sdm: RegExpExecArray | null;
  while ((sdm = sidRegex.exec(segment)) !== null && spanInDivMatches.length < 3) {
    const text = sdm[1].trim();
    if (text.length > 3 && !/குறள்/.test(text) && /[\u0B80-\u0BFF]/.test(text)) {
      spanInDivMatches.push(text);
    }
  }
  if (spanInDivMatches.length >= 2) {
    return { line1: spanInDivMatches[0], line2: spanInDivMatches[1], classification };
  }

  // Strategy B: bare div/p-enclosed Tamil lines — <div>LINE</div>
  const divMatches: string[] = [];
  const divRegex = /<(?:div|p)[^>]*>\s*([^<][^<]*?)\s*<\/(?:div|p)>/g;
  let dm: RegExpExecArray | null;
  while ((dm = divRegex.exec(segment)) !== null && divMatches.length < 3) {
    const text = dm[1].replace(/&nbsp;/g, ' ').trim();
    if (text.length > 3 && !text.startsWith('[') && !/குறள்/.test(text) && /[\u0B80-\u0BFF]/.test(text)) {
      divMatches.push(text);
    }
  }
  if (divMatches.length >= 2) {
    return { line1: divMatches[0], line2: divMatches[1], classification };
  }

  // Strategy C: <br /> separated lines
  const brLines = segment
    .split(/<br\s*\/?>/i)
    .map(l => stripHtml(l).trim())
    .filter(l => l.length > 3 && !l.startsWith('[') && !/குறள்/.test(l))
    .filter(l => /[\u0B80-\u0BFF]/.test(l));

  if (brLines.length >= 2) {
    return { line1: brLines[0], line2: brLines[1], classification };
  }

  return { line1: '', line2: '', classification };
}

/**
 * Extract content after a bold or heading marker until the next one.
 * Handles both <b>MARKER</b> and <h3>MARKER</h3>.
 */
function extractAfterMarker(html: string, marker: string): string {
  // Try bold tag first
  const patterns = [`<b>${marker}</b>`, `<b><b>${marker}</b></b>`];
  for (const tag of ['h2', 'h3', 'h4', 'h5']) {
    patterns.push(`<${tag}>${marker}</${tag}>`);
    patterns.push(`<${tag} style="text-align: left;">${marker}</${tag}>`);
    patterns.push(`<${tag} style="text-align: justify;">${marker}</${tag}>`);
  }

  let contentStart = -1;
  let markerLen = 0;
  for (const p of patterns) {
    const idx = html.indexOf(p);
    if (idx !== -1) {
      contentStart = idx + p.length;
      markerLen = p.length;
      break;
    }
  }

  // Fallback: check if marker exists anywhere in bold/heading context
  if (contentStart === -1) {
    const markerIdx = html.indexOf(marker);
    if (markerIdx === -1) return '';
    // Check it's preceded by <b> or a heading tag
    const before = html.slice(Math.max(0, markerIdx - 50), markerIdx);
    if (!before.includes('<b>') && !before.match(/<h[2-5]/)) return '';
    const closeTag = html.indexOf('>', markerIdx);
    if (closeTag === -1) return '';
    contentStart = closeTag + 1;
  }

  // Find the end: next commentary heading
  const endMarkers = [
    '<b>பரிமேலழகர்', '<b>மணக்குடவர்', '<b>மு.வரதராசனார்',
    '<b>சாலமன்', '<b>புலியூர்', '<b>முழுப்பொருள்',
    '<b>கலைஞர்', '<h2', '<h3',
  ];
  let endIdx = html.length;
  for (const em of endMarkers) {
    const idx = html.indexOf(em, contentStart);
    if (idx !== -1 && idx < endIdx) endIdx = idx;
  }

  return stripHtml(html.slice(contentStart, endIdx)).slice(0, 2000);
}

function parseNewerFormat(html: string): Partial<RawKuralPost> {
  const { line1, line2, classification } = extractTamilVerse(html);
  const verse = { tamil_line1: line1, tamil_line2: line2, classification };

  // Transliteration: find h3>Transliteration< and extract next 2 non-empty divs
  let transliteration = '';
  const transIdx = html.search(/>Transliteration</);
  if (transIdx !== -1) {
    const seg = html.slice(transIdx, transIdx + 1000);
    const lines: string[] = [];
    const dRegex = /<div[^>]*>(.*?)<\/div>/g;
    let m: RegExpExecArray | null;
    while ((m = dRegex.exec(seg)) !== null && lines.length < 2) {
      const t = stripHtml(m[1]);
      if (t.length > 3 && !t.includes('Transliteration')) lines.push(t);
    }
    transliteration = lines.join('\n');
  }

  // English translation
  let english_translation = '';
  const engIdx = html.search(/>English Translation</);
  if (engIdx !== -1) {
    const seg = html.slice(engIdx, engIdx + 800);
    const lines: string[] = [];
    const dRegex = /<div[^>]*>(.*?)<\/div>/g;
    let m: RegExpExecArray | null;
    while ((m = dRegex.exec(seg)) !== null && lines.length < 4) {
      const t = stripHtml(m[1]);
      if (t.length > 3) lines.push(t);
    }
    english_translation = lines.join('\n');
  }

  return {
    ...verse,
    transliteration,
    english_translation,
    mv_commentary: extractAfterMarker(html, 'மு.வரதராசனார் உரை'),
    parimelazhagar: extractAfterMarker(html, 'பரிமேலழகர் உரை'),
    salamon: extractAfterMarker(html, 'சாலமன் பாப்பையா உரை'),
    full_meaning: extractAfterMarker(html, 'முழுப்பொருள்'),
    post_format: 'newer',
  };
}

function parseOlderFormat(html: string): Partial<RawKuralPost> {
  const { line1, line2, classification } = extractTamilVerse(html);
  return {
    tamil_line1: line1,
    tamil_line2: line2,
    classification,
    transliteration: '',
    english_translation: '',
    mv_commentary: extractAfterMarker(html, 'மு.வரதராசனார் உரை'),
    parimelazhagar: extractAfterMarker(html, 'பரிமேலழகர் உரை'),
    salamon: extractAfterMarker(html, 'சாலமன் பாப்பையா உரை'),
    full_meaning: extractAfterMarker(html, 'முழுப்பொருள்'),
    post_format: 'older',
  };
}

function detectKuralNumber(title: string, html: string, categories: string[]): number | null {
  // Title: "Kural 1289", "குறள் 307", "Kural0001"
  const titlePatterns = [/[Kk]ural\s*0*(\d{1,4})/, /குறள்\s*(\d{1,4})/];
  for (const p of titlePatterns) {
    const m = title.match(p);
    if (m) { const n = parseInt(m[1]); if (n >= 1 && n <= 1330) return n; }
  }

  // Determine expected kural range from chapter label (e.g., "Athikaaram_048")
  const athikaramCat = categories.find(c => /^Athikaaram_\d+$/.test(c));
  let rangeMin = 1, rangeMax = 1330;
  if (athikaramCat) {
    const chNum = parseInt(athikaramCat.replace('Athikaaram_', ''));
    rangeMin = (chNum - 1) * 10 + 1;
    rangeMax = chNum * 10;
  }

  // Search full HTML for a kural number within expected range
  // Use multiple patterns, pick the one in range
  const allPatterns = [
    /குறள் (\d{1,4})<\/h[2-5]>/g,
    /குறள் (\d{1,4})<\/b>/g,
    /குறள் (\d{1,4})<\/div>/g,
    /குறள் 0*(\d{1,4})</g,
  ];

  for (const p of allPatterns) {
    const matches = Array.from(html.matchAll(p));
    for (const m of matches) {
      const n = parseInt(m[1]);
      if (n >= rangeMin && n <= rangeMax) return n;
    }
  }

  // Last resort: any kural number anywhere in range (no tag check)
  const anyPattern = /குறள் 0*(\d{1,4})/g;
  for (const m of html.matchAll(anyPattern)) {
    const n = parseInt(m[1]);
    if (n >= rangeMin && n <= rangeMax) return n;
  }

  return null;
}

function parseEntry(entry: BloggerEntry): RawKuralPost | null {
  const title = entry.title.$t;
  const html = entry.content?.$t ?? '';
  const published = entry.published.$t;
  const url = entry.link?.find(l => l.rel === 'alternate')?.href ?? '';
  const categories = entry.category?.map(c => c.term) ?? [];

  const kuralNumber = detectKuralNumber(title, html, categories);
  if (!kuralNumber) return null;

  const sectionCat = categories.find(c => /^0[123] /.test(c)) ?? '';
  const athikaramCat = categories.find(c => /^Athikaaram_\d+$/.test(c)) ?? '';
  const chapterNameCat = categories.find(c =>
    !c.startsWith('W -') && !c.startsWith('0') &&
    !c.startsWith('Athikaaram') && !c.match(/^\d+ /) && c.length > 1
  ) ?? '';

  const isNewer = html.includes('>Transliteration<') || html.includes('>English Translation<');
  const parsed = isNewer ? parseNewerFormat(html) : parseOlderFormat(html);

  return {
    kural_number: kuralNumber,
    title,
    published,
    url,
    categories,
    section_raw: sectionCat,
    athikaram_raw: athikaramCat,
    chapter_name_tamil: chapterNameCat,
    tamil_line1: parsed.tamil_line1 ?? '',
    tamil_line2: parsed.tamil_line2 ?? '',
    classification: parsed.classification ?? '',
    transliteration: parsed.transliteration ?? '',
    english_translation: parsed.english_translation ?? '',
    mv_commentary: parsed.mv_commentary ?? '',
    parimelazhagar: parsed.parimelazhagar ?? '',
    salamon: parsed.salamon ?? '',
    full_meaning: parsed.full_meaning ?? '',
    post_format: parsed.post_format ?? 'older',
    raw_html_length: html.length,
  };
}

// ─── Fetching ─────────────────────────────────────────────────────────────────

const BLOG_ID = '1158688811633439843';
const BASE_URL = `https://www.blogger.com/feeds/${BLOG_ID}/posts/default`;
const BATCH_SIZE = 150;
const DELAY_MS = 800;

function sleep(ms: number): Promise<void> {
  return new Promise(r => setTimeout(r, ms));
}

async function fetchPage(url: string): Promise<{ entries: BloggerEntry[]; nextUrl: string | null }> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const data = (await res.json()) as BloggerFeed;
  const entries = data.feed.entry ?? [];
  const nextLink = data.feed.link?.find(l => l.rel === 'next');
  return { entries, nextUrl: nextLink?.href ?? null };
}

/** Fetch all posts tagged with a specific chapter label */
async function fetchByLabel(chapterNum: number): Promise<BloggerEntry[]> {
  const label = `Athikaaram_${String(chapterNum).padStart(3, '0')}`;
  const url = `${BASE_URL}/-/${encodeURIComponent(label)}?alt=json&max-results=20`;
  try {
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = (await res.json()) as BloggerFeed;
    return data.feed.entry ?? [];
  } catch {
    return [];
  }
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log('🔍 Starting blog scrape...');

  // Phase 1: Main feed (gets most posts, richer data for newer posts)
  const allEntries: BloggerEntry[] = [];
  let nextUrl: string | null = `${BASE_URL}?alt=json&max-results=${BATCH_SIZE}&start-index=1`;
  let batchNum = 0;

  while (nextUrl) {
    batchNum++;
    console.log(`📥 Batch ${batchNum}: ${nextUrl.split('start-index=')[1]?.split('&')[0] ?? '1'}...`);

    const { entries, nextUrl: next } = await fetchPage(nextUrl);
    allEntries.push(...entries);
    console.log(`   +${entries.length} entries (total: ${allEntries.length})`);

    nextUrl = next;
    if (nextUrl) await sleep(DELAY_MS);
  }

  console.log(`\n🔬 Phase 1 parse: ${allEntries.length} entries...`);
  const kuralPosts: RawKuralPost[] = [];
  const skipped: string[] = [];

  for (const entry of allEntries) {
    const parsed = parseEntry(entry);
    if (parsed) kuralPosts.push(parsed);
    else skipped.push(entry.title.$t);
  }

  // Build initial dedup map
  const kuralMap = new Map<number, RawKuralPost>();
  for (const post of kuralPosts) {
    const existing = kuralMap.get(post.kural_number);
    if (!existing || post.raw_html_length > existing.raw_html_length) {
      kuralMap.set(post.kural_number, post);
    }
  }

  // Phase 2: Fetch missing kurals via chapter label feeds
  const foundNums1 = new Set(kuralMap.keys());
  const missingChapters = new Set<number>();
  for (let i = 1; i <= 1330; i++) {
    if (!foundNums1.has(i)) missingChapters.add(Math.ceil(i / 10));
  }

  if (missingChapters.size > 0) {
    console.log(`\n🔍 Phase 2: Fetching ${missingChapters.size} chapters with missing kurals...`);
    let labelFetched = 0;
    for (const chNum of Array.from(missingChapters).sort((a, b) => a - b)) {
      const entries = await fetchByLabel(chNum);
      for (const entry of entries) {
        const parsed = parseEntry(entry);
        if (parsed) {
          const existing = kuralMap.get(parsed.kural_number);
          if (!existing || parsed.raw_html_length > existing.raw_html_length) {
            kuralMap.set(parsed.kural_number, parsed);
            labelFetched++;
          }
        }
      }
      await sleep(DELAY_MS);
    }
    console.log(`   Added/updated ${labelFetched} kurals from label feeds`);
  }

  const dedupedPosts = Array.from(kuralMap.values())
    .sort((a, b) => a.kural_number - b.kural_number);

  // ─── Stats ───────────────────────────────────────────────────────────────
  console.log('\n📊 Parse Results:');
  console.log(`   Total entries fetched:    ${allEntries.length}`);
  console.log(`   Kural posts found:        ${kuralPosts.length}`);
  console.log(`   After deduplication:      ${dedupedPosts.length}`);
  console.log(`   Skipped (non-kural):      ${skipped.length}`);

  const newerCount = dedupedPosts.filter(p => p.post_format === 'newer').length;
  const olderCount = dedupedPosts.filter(p => p.post_format === 'older').length;
  console.log(`\n   Newer format (has EN+TR): ${newerCount}`);
  console.log(`   Older format (Tamil only):${olderCount}`);

  const withTamil  = dedupedPosts.filter(p => p.tamil_line1.length > 2).length;
  const withTransl = dedupedPosts.filter(p => p.transliteration.length > 5).length;
  const withEngl   = dedupedPosts.filter(p => p.english_translation.length > 5).length;
  const withMV     = dedupedPosts.filter(p => p.mv_commentary.length > 5).length;
  console.log(`\n   Tamil verse present:      ${withTamil}/${dedupedPosts.length}`);
  console.log(`   Transliteration:          ${withTransl}/${dedupedPosts.length}`);
  console.log(`   English translation:      ${withEngl}/${dedupedPosts.length}`);
  console.log(`   MV commentary:            ${withMV}/${dedupedPosts.length}`);

  const missing: number[] = [];
  const foundNumsFinal = new Set(dedupedPosts.map(p => p.kural_number));
  for (let i = 1; i <= 1330; i++) {
    if (!foundNumsFinal.has(i)) missing.push(i);
  }
  if (missing.length > 0) {
    console.log(`\n⚠️  Missing kurals (${missing.length}): ${missing.slice(0, 30).join(', ')}${missing.length > 30 ? '...' : ''}`);
  } else {
    console.log('\n✅ All 1330 kurals found!');
  }

  // ─── Sample output ───────────────────────────────────────────────────────
  const sample = dedupedPosts.find(p => p.tamil_line1.length > 2);
  if (sample) {
    console.log(`\n🔎 Sample kural #${sample.kural_number}:`);
    console.log(`   Line 1: ${sample.tamil_line1}`);
    console.log(`   Line 2: ${sample.tamil_line2}`);
    console.log(`   Class.: ${sample.classification}`);
    console.log(`   MV:     ${sample.mv_commentary.slice(0, 80)}...`);
  }

  // ─── Save ────────────────────────────────────────────────────────────────
  const outputDir = join(ROOT, 'data', 'raw');
  mkdirSync(outputDir, { recursive: true });

  const postsPath = join(outputDir, 'blog-posts.json');
  writeFileSync(postsPath, JSON.stringify(dedupedPosts, null, 2), 'utf-8');
  console.log(`\n💾 Saved ${dedupedPosts.length} posts → ${postsPath}`);

  const skippedPath = join(outputDir, 'skipped-posts.json');
  writeFileSync(skippedPath, JSON.stringify(skipped, null, 2), 'utf-8');
  console.log(`💾 Saved ${skipped.length} skipped titles → ${skippedPath}`);
}

main().catch(err => {
  console.error('❌ Scrape failed:', err);
  process.exit(1);
});
