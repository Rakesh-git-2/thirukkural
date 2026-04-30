/**
 * fix-empty-kurals.ts
 *
 * Re-fetches blog posts with empty Tamil verse and re-applies extraction
 * with improved heading detection patterns.
 *
 * Run: npx tsx data/scripts/fix-empty-kurals.ts
 */

import { readFileSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import type { RawKuralPost } from './scrape-blog.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..', '..');
const RAW_PATH = join(ROOT, 'data/raw/blog-posts.json');

// ─── HTML Parsing (improved version) ─────────────────────────────────────────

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

function decodeHtmlEntities(html: string): string {
  return html
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(parseInt(code)))
    .replace(/&nbsp;/g, ' ');
}

/**
 * Extract Tamil verse lines with comprehensive heading detection.
 *
 * Handles all observed blog post patterns:
 *   1. h2-h5 plain:     <h3>குறள் N</h3>
 *   2. h1-h5 with span: <h1><span>குறள் N</span></h1>
 *   3. Bold (plain):    <b>குறள் N</b>
 *   4. Bold+attr:       <b style="...">குறள் N<br /></b>
 *   5. Bold+space:      <b>குறள் N </b>  (trailing space)
 *   6. Div body:        <div>குறள் N<br/>LINE1<br/>LINE2</div>
 *   7. Div+bold:        <div><b>குறள் N</b></div> + separate divs
 */
function extractTamilVerse(rawHtml: string): { line1: string; line2: string; classification: string } {
  // Decode HTML entities so Tamil Unicode chars are visible to regex
  const html = decodeHtmlEntities(rawHtml);

  let headingEnd = -1;

  // All patterns require \d after குறள் to avoid matching TOC/title headings
  // Use findLast approach: find the LAST match that looks like a kural heading
  // (some pages have TOC with "குறள் – Core Text" before actual "குறள் 0345")

  // 1. Heading with span inside: <h1-6><span>குறள் \d+...</span></h1-6>
  //    Use lastIndex: find all matches, pick the one with a number right after கு
  const hSpanMatches = [...html.matchAll(/குறள் \d{1,4}\s*<\/span>\s*<\/h[1-6]>/g)];
  if (hSpanMatches.length > 0) {
    const m = hSpanMatches[hSpanMatches.length - 1]; // last heading = actual kural
    headingEnd = m.index! + m[0].length;
  }

  // 2. Plain heading (no span): <h2>குறள் \d+</h2>
  if (headingEnd === -1) {
    const hMatch = html.match(/குறள் \d{1,4}\s*<\/h[1-6]>/);
    if (hMatch?.index !== undefined) {
      headingEnd = hMatch.index + hMatch[0].length;
    }
  }

  // 3. Bold with optional attributes, trailing space/br:
  //    <b>குறள் N</b>  or  <b style="">குறள் N <br/></b>
  if (headingEnd === -1) {
    const bMatch = html.match(/<b[^>]*>குறள் \d{1,4}\s*(?:<br\s*\/?>)?\s*<\/b>/);
    if (bMatch?.index !== undefined) {
      headingEnd = bMatch.index + bMatch[0].length;
      // Skip a trailing </div> if heading was inside its own div
      if (html.slice(headingEnd, headingEnd + 6) === '</div>') headingEnd += 6;
    }
  }

  // 4. Closing tag variants: குறள் N</div>  or  குறள் N</span>
  if (headingEnd === -1) {
    const bdMatch = html.match(/குறள் \d{1,4}\s*<\/(?:div|span)>/);
    if (bdMatch?.index !== undefined) {
      headingEnd = bdMatch.index + bdMatch[0].length;
    }
  }

  // 5. Plain text with <br>: குறள் N<br  (inside <p> or <div> body)
  if (headingEnd === -1) {
    const brHeadMatch = html.match(/குறள் \d{1,4}\s*<br/);
    if (brHeadMatch?.index !== undefined) {
      // headingEnd points to just before the <br so the br-split below captures lines
      headingEnd = brHeadMatch.index + brHeadMatch[0].length - 3; // before <br
    }
  }

  if (headingEnd === -1) return { line1: '', line2: '', classification: '' };

  const segment = html.slice(headingEnd, headingEnd + 2000);

  // Extract classification [section, iyal, chapter]
  const classifMatch = segment.match(/\[([^\]]+)\]/);
  const classification = classifMatch ? classifMatch[1].trim() : '';

  // Strategy A: span-in-div pattern — <div><span>LINE</span></div>
  const spanInDivMatches: string[] = [];
  const spanInDivRegex = /<(?:div|p)[^>]*>\s*<span[^>]*>([^<]+)<\/span>\s*<\/(?:div|p)>/g;
  let sdm: RegExpExecArray | null;
  while ((sdm = spanInDivRegex.exec(segment)) !== null && spanInDivMatches.length < 3) {
    const text = sdm[1].trim();
    if (text.length > 3 && !/குறள்/.test(text) && /[\u0B80-\u0BFF]/.test(text)) {
      spanInDivMatches.push(text);
    }
  }
  if (spanInDivMatches.length >= 2) {
    return { line1: spanInDivMatches[0], line2: spanInDivMatches[1], classification };
  }

  // Strategy B: bare div-enclosed lines — <div>LINE</div>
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
 * Extract content between two section markers.
 */
function extractSection(html: string, startMarker: string, endMarker: string): string {
  const startIdx = html.indexOf(startMarker);
  if (startIdx === -1) return '';
  const afterStart = html.slice(startIdx + startMarker.length);
  const endIdx = afterStart.indexOf(endMarker);
  const raw = endIdx === -1 ? afterStart.slice(0, 2000) : afterStart.slice(0, endIdx);
  return stripHtml(raw).trim();
}

function extractAfterBold(html: string, boldText: string): string {
  const marker = `<b>${boldText}</b>`;
  const idx = html.indexOf(marker);
  if (idx === -1) {
    // Try h3 variant
    const h3marker = `<h3>${boldText}</h3>`;
    const h3idx = html.indexOf(h3marker);
    if (h3idx === -1) return '';
    const after = html.slice(h3idx + h3marker.length, h3idx + h3marker.length + 3000);
    return stripHtml(after.split('<b>')[0]).trim();
  }
  const after = html.slice(idx + marker.length, idx + marker.length + 3000);
  return stripHtml(after.split('<b>')[0].split('<h3>')[0]).trim();
}

async function fetchHtml(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

async function extractFromHtml(html: string, kuralNumber: number): Promise<Partial<RawKuralPost>> {
  const { line1, line2, classification } = extractTamilVerse(html);

  // Try to extract other fields too
  let transliteration = '';
  let english_translation = '';
  let mv_commentary = '';

  // Transliteration: look for common markers
  const transMarkers = ['Transliteration:', 'எழுத்தாக்கம்:', 'ஒலிப்பெயர்ப்பு:'];
  for (const m of transMarkers) {
    const val = extractAfterBold(html, m.replace(':', ''));
    if (val) { transliteration = val; break; }
  }

  // English translation: look for "Meaning in English" or similar
  const engMarkers = ['Meaning in English', 'English Translation', 'பொருள் (ஆங்கிலத்தில்)'];
  for (const m of engMarkers) {
    const idx = html.indexOf(m);
    if (idx !== -1) {
      const after = html.slice(idx + m.length, idx + m.length + 1000);
      const val = stripHtml(after.split('<b>')[0].split('<h3>')[0]).replace(/^[\s:]+/, '').trim();
      if (val.length > 5 && /[a-zA-Z]/.test(val)) {
        english_translation = val;
        break;
      }
    }
  }

  // MV commentary
  const mvMarkers = ['மு.வ', 'மு. வரதராசன்', 'முனைவர்.வரதராசன்'];
  for (const m of mvMarkers) {
    const idx = html.indexOf(m);
    if (idx !== -1) {
      const after = html.slice(idx, idx + 2000);
      const val = stripHtml(after.split('<b>')[0]).trim();
      if (val.length > 10) { mv_commentary = val; break; }
    }
  }

  return {
    tamil_line1: line1,
    tamil_line2: line2,
    classification,
    transliteration,
    english_translation,
    mv_commentary: mv_commentary || undefined as any,
  };
}

// Correct URLs for posts stored with wrong (collection page) URLs
const CORRECT_URLS: Record<number, string> = {
  33:   'https://dailyprojectthirukkural.blogspot.com/2019/11/Kural33.html',
  40:   'https://dailyprojectthirukkural.blogspot.com/2020/06/Kural40.html',
  1330: 'https://dailyprojectthirukkural.blogspot.com/2020/09/Kural1330.html',
};

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  const posts: RawKuralPost[] = JSON.parse(readFileSync(RAW_PATH, 'utf-8'));
  const emptyPosts = posts.filter(p => !p.tamil_line1);
  console.log(`\n🔧 Fixing ${emptyPosts.length} empty-Tamil kurals...\n`);

  let fixed = 0;
  let stillEmpty = 0;

  for (const post of emptyPosts) {
    const url = CORRECT_URLS[post.kural_number] ?? post.url;
    process.stdout.write(`  Kural ${post.kural_number} (${url.split('/').pop()})... `);
    const html = await fetchHtml(url);
    if (!html) {
      console.log('❌ fetch failed');
      stillEmpty++;
      continue;
    }

    const extracted = await extractFromHtml(html, post.kural_number);
    if (extracted.tamil_line1) {
      // Update the post in the array
      const idx = posts.findIndex(p => p.kural_number === post.kural_number);
      posts[idx] = {
        ...posts[idx],
        tamil_line1: extracted.tamil_line1,
        tamil_line2: extracted.tamil_line2 || '',
        classification: extracted.classification || posts[idx].classification,
        transliteration: extracted.transliteration || posts[idx].transliteration,
        english_translation: extracted.english_translation || posts[idx].english_translation,
        mv_commentary: extracted.mv_commentary || posts[idx].mv_commentary,
      };
      console.log(`✅ "${extracted.tamil_line1.slice(0, 30)}"`);
      fixed++;
    } else {
      console.log('⚠️  still empty');
      stillEmpty++;
    }

    // Polite delay
    await new Promise(r => setTimeout(r, 300));
  }

  console.log(`\n📊 Results: ${fixed} fixed, ${stillEmpty} still empty`);
  writeFileSync(RAW_PATH, JSON.stringify(posts, null, 2));
  console.log('💾 Updated blog-posts.json');
}

main().catch(console.error);
