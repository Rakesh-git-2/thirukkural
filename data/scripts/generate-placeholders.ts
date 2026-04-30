/**
 * generate-placeholders.ts
 *
 * Generates beautiful SVG placeholder illustrations for all 133 chapters.
 * Each placeholder uses the section palette (maroon/teal/saffron) with
 * kolam-inspired geometric patterns and the chapter name in Tamil.
 *
 * These serve as fallbacks until real AI illustrations are generated.
 * Output: web/public/images/chapters/{001..133}.svg
 *
 * Run: npx tsx data/scripts/generate-placeholders.ts
 */

import { writeFileSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..', '..');
const OUTPUT_DIR = join(ROOT, 'web/public/images/chapters');

// ─── Types ────────────────────────────────────────────────────────────────────

interface ChapterInfo {
  id: number;
  name_tamil: string;
  name_english: string;
  section: 'aram' | 'porul' | 'inbam';
}

// ─── Section palettes ─────────────────────────────────────────────────────────

const SECTION_PALETTES = {
  aram: {
    bg1: '#3A0A12',    // maroon-900
    bg2: '#7A1428',    // maroon-700
    accent: '#D4A843', // gold-500
    light: '#F7EDCF',  // gold-100
    mid: '#5B0A1A',    // maroon-800
    motif: 'oil lamp',
  },
  porul: {
    bg1: '#04342C',    // teal-900
    bg2: '#0F6E56',    // teal-700
    accent: '#E8CC7A', // gold-300
    light: '#C5E4DC',  // teal-100
    mid: '#2A8B7A',    // teal-500
    motif: 'elephant',
  },
  inbam: {
    bg1: '#3D1A28',    // deep rose
    bg2: '#8B2E52',    // medium rose
    accent: '#F2A76A', // saffron-300
    light: '#FCDDC4',  // saffron-100
    mid: '#C4506A',    // soft rose
    motif: 'lotus',
  },
} as const;

// ─── SVG generators ───────────────────────────────────────────────────────────

/** Kolam-inspired geometric pattern for background */
function kolamPattern(accent: string, opacity = 0.15): string {
  return `
  <defs>
    <pattern id="kolam" x="0" y="0" width="60" height="60" patternUnits="userSpaceOnUse">
      <!-- Dots -->
      <circle cx="10" cy="10" r="1.5" fill="${accent}" opacity="${opacity * 2}"/>
      <circle cx="30" cy="10" r="1.5" fill="${accent}" opacity="${opacity * 2}"/>
      <circle cx="50" cy="10" r="1.5" fill="${accent}" opacity="${opacity * 2}"/>
      <circle cx="10" cy="30" r="1.5" fill="${accent}" opacity="${opacity * 2}"/>
      <circle cx="30" cy="30" r="2.5" fill="${accent}" opacity="${opacity * 3}"/>
      <circle cx="50" cy="30" r="1.5" fill="${accent}" opacity="${opacity * 2}"/>
      <circle cx="10" cy="50" r="1.5" fill="${accent}" opacity="${opacity * 2}"/>
      <circle cx="30" cy="50" r="1.5" fill="${accent}" opacity="${opacity * 2}"/>
      <circle cx="50" cy="50" r="1.5" fill="${accent}" opacity="${opacity * 2}"/>
      <!-- Connecting curves -->
      <path d="M 10 10 Q 30 5 50 10" stroke="${accent}" stroke-width="0.8" fill="none" opacity="${opacity}"/>
      <path d="M 10 50 Q 30 55 50 50" stroke="${accent}" stroke-width="0.8" fill="none" opacity="${opacity}"/>
      <path d="M 10 10 Q 5 30 10 50" stroke="${accent}" stroke-width="0.8" fill="none" opacity="${opacity}"/>
      <path d="M 50 10 Q 55 30 50 50" stroke="${accent}" stroke-width="0.8" fill="none" opacity="${opacity}"/>
      <!-- Inner diamond -->
      <path d="M 30 18 L 42 30 L 30 42 L 18 30 Z" stroke="${accent}" stroke-width="0.8" fill="none" opacity="${opacity * 1.5}"/>
    </pattern>
  </defs>`;
}

/** Oil lamp motif for Aram section */
function oilLampMotif(cx: number, cy: number, accent: string): string {
  return `
  <g transform="translate(${cx}, ${cy})" opacity="0.25">
    <!-- Flame -->
    <ellipse cx="0" cy="-28" rx="5" ry="8" fill="${accent}" opacity="0.9"/>
    <ellipse cx="0" cy="-24" rx="3" ry="5" fill="#FFF8E7" opacity="0.7"/>
    <!-- Wick holder -->
    <ellipse cx="0" cy="-16" rx="8" ry="4" fill="${accent}" opacity="0.6"/>
    <!-- Lamp body -->
    <path d="M -12 -12 Q -14 0 -10 8 L 10 8 Q 14 0 12 -12 Z" fill="${accent}" opacity="0.5"/>
    <!-- Stand -->
    <rect x="-3" y="8" width="6" height="10" fill="${accent}" opacity="0.4"/>
    <ellipse cx="0" cy="18" rx="10" ry="3" fill="${accent}" opacity="0.3"/>
    <!-- Glow -->
    <circle cx="0" cy="-24" r="16" fill="${accent}" opacity="0.08"/>
  </g>`;
}

/** Elephant motif for Porul section */
function elephantMotif(cx: number, cy: number, accent: string): string {
  return `
  <g transform="translate(${cx}, ${cy})" opacity="0.2">
    <!-- Body -->
    <ellipse cx="0" cy="5" rx="30" ry="22" fill="${accent}"/>
    <!-- Head -->
    <ellipse cx="-18" cy="-8" rx="18" ry="15" fill="${accent}"/>
    <!-- Trunk -->
    <path d="M -28 -4 Q -40 10 -35 22 Q -32 28 -28 22" stroke="${accent}" stroke-width="8" fill="none" stroke-linecap="round"/>
    <!-- Tusk -->
    <path d="M -30 -6 Q -44 -2 -40 8" stroke="#F7EDCF" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.6"/>
    <!-- Eye -->
    <circle cx="-24" cy="-12" r="3" fill="#FFF8E7" opacity="0.8"/>
    <!-- Ear decoration -->
    <ellipse cx="-10" cy="-4" rx="10" ry="12" fill="${accent}" opacity="0.5"/>
    <!-- Legs -->
    <rect x="-22" y="22" width="10" height="16" rx="4" fill="${accent}"/>
    <rect x="-8" y="22" width="10" height="16" rx="4" fill="${accent}"/>
    <rect x="6" y="22" width="10" height="16" rx="4" fill="${accent}"/>
    <rect x="20" y="22" width="10" height="16" rx="4" fill="${accent}"/>
    <!-- Decorative caparison -->
    <path d="M -10 -15 Q 5 -20 20 -12 Q 28 0 24 12 L -22 12 Q -28 0 -24 -8 Z"
          fill="${accent}" opacity="0.3" stroke="${accent}" stroke-width="1"/>
  </g>`;
}

/** Lotus motif for Inbam section */
function lotusMotif(cx: number, cy: number, accent: string): string {
  const petals = Array.from({ length: 8 }, (_, i) => {
    const angle = (i * 45 * Math.PI) / 180;
    const px = Math.cos(angle) * 24;
    const py = Math.sin(angle) * 24;
    return `<ellipse cx="${px}" cy="${py}" rx="9" ry="16" fill="${accent}"
               transform="rotate(${i * 45}, ${px}, ${py})" opacity="0.55"/>`;
  }).join('\n    ');

  return `
  <g transform="translate(${cx}, ${cy})" opacity="0.22">
    <!-- Outer petals -->
    ${petals}
    <!-- Inner petals -->
    ${Array.from({ length: 6 }, (_, i) => {
      const angle = (i * 60 * Math.PI) / 180;
      const px = Math.cos(angle) * 14;
      const py = Math.sin(angle) * 14;
      return `<ellipse cx="${px}" cy="${py}" rx="6" ry="11" fill="#FFF0F5"
                 transform="rotate(${i * 60}, ${px}, ${py})" opacity="0.7"/>`;
    }).join('\n    ')}
    <!-- Center -->
    <circle cx="0" cy="0" r="8" fill="${accent}" opacity="0.9"/>
    <circle cx="0" cy="0" r="5" fill="#FFF0F5" opacity="0.8"/>
    <!-- Water reflection -->
    <ellipse cx="0" cy="36" rx="28" ry="6" fill="${accent}" opacity="0.1"/>
  </g>`;
}

/** Gopuram silhouette for hero */
function gopuramSilhouette(palette: typeof SECTION_PALETTES['aram']): string {
  return `
  <!-- Gopuram silhouette -->
  <g opacity="0.12" fill="${palette.accent}">
    <!-- Base -->
    <rect x="240" y="220" width="120" height="120" rx="2"/>
    <!-- Tiers -->
    <rect x="255" y="190" width="90" height="36"/>
    <rect x="265" y="162" width="70" height="34"/>
    <rect x="273" y="138" width="54" height="30"/>
    <rect x="280" y="116" width="40" height="28"/>
    <rect x="285" y="98" width="30" height="22"/>
    <rect x="288" y="82" width="24" height="20"/>
    <!-- Finial -->
    <ellipse cx="300" cy="76" rx="10" ry="14"/>
    <circle cx="300" cy="62" r="6"/>
    <!-- Decorative bumps on tiers -->
    ${[220, 190, 162, 138, 116].map((y, i) => {
      const w = [120, 90, 70, 54, 40][i];
      const x = 300 - w / 2;
      const count = Math.floor(w / 15);
      return Array.from({ length: count }, (_, j) =>
        `<circle cx="${x + j * 15 + 7}" cy="${y}" r="4"/>`
      ).join('');
    }).join('')}
  </g>`;
}

/** Gold border frame */
function decorativeBorder(accent: string): string {
  return `
  <!-- Decorative border -->
  <rect x="12" y="12" width="576" height="316" rx="6"
        fill="none" stroke="${accent}" stroke-width="1.5" opacity="0.4"/>
  <rect x="20" y="20" width="560" height="300" rx="4"
        fill="none" stroke="${accent}" stroke-width="0.8" opacity="0.25"/>
  <!-- Corner ornaments -->
  ${['12,12', '588,12', '12,328', '588,328'].map((pos, i) => {
    const [x, y] = pos.split(',').map(Number);
    const rot = [0, 90, 270, 180][i];
    return `<g transform="rotate(${rot}, ${x}, ${y})">
      <path d="M ${x} ${y} L ${x + 20} ${y} M ${x} ${y} L ${x} ${y + 20}"
            stroke="${accent}" stroke-width="2" opacity="0.6"/>
      <circle cx="${x}" cy="${y}" r="3" fill="${accent}" opacity="0.5"/>
    </g>`;
  }).join('')}`;
}

// ─── Main SVG builder ─────────────────────────────────────────────────────────

function buildSvg(chapter: ChapterInfo, chapterNum: number): string {
  const p = SECTION_PALETTES[chapter.section];
  const { bg1, bg2, accent, light, mid } = p;

  // Position the main decorative motif
  const motifX = 400;
  const motifY = 170;
  let motif = '';
  if (chapter.section === 'aram') motif = oilLampMotif(motifX, motifY, accent);
  else if (chapter.section === 'porul') motif = elephantMotif(motifX, motifY, accent);
  else motif = lotusMotif(motifX, motifY, accent);

  const padded = String(chapterNum).padStart(3, '0');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 340" width="600" height="340">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:${bg1}"/>
      <stop offset="60%" style="stop-color:${mid}"/>
      <stop offset="100%" style="stop-color:${bg2}"/>
    </linearGradient>
    <linearGradient id="glow" x1="30%" y1="0%" x2="70%" y2="100%">
      <stop offset="0%" style="stop-color:${accent};stop-opacity:0.15"/>
      <stop offset="100%" style="stop-color:${bg1};stop-opacity:0"/>
    </linearGradient>
  </defs>

  <!-- Background -->
  <rect width="600" height="340" fill="url(#bg)"/>
  <rect width="600" height="340" fill="url(#glow)"/>

  ${kolamPattern(accent, 0.12)}
  <!-- Kolam pattern overlay -->
  <rect width="600" height="340" fill="url(#kolam)"/>

  ${gopuramSilhouette(SECTION_PALETTES[chapter.section])}
  ${motif}
  ${decorativeBorder(accent)}

  <!-- Gold horizontal rule -->
  <line x1="40" y1="230" x2="280" y2="230" stroke="${accent}" stroke-width="1" opacity="0.4"/>
  <circle cx="40" cy="230" r="2" fill="${accent}" opacity="0.5"/>
  <circle cx="280" cy="230" r="2" fill="${accent}" opacity="0.5"/>

  <!-- Chapter number -->
  <text x="48" y="100" font-family="Georgia, serif" font-size="11"
        fill="${accent}" opacity="0.7" letter-spacing="3" font-weight="400">
    CHAPTER ${padded}
  </text>

  <!-- Tamil chapter name -->
  <text x="48" y="158" font-family="'Noto Sans Tamil', sans-serif" font-size="32"
        fill="${light}" font-weight="600" opacity="0.95">
    ${chapter.name_tamil}
  </text>

  <!-- English chapter name -->
  <text x="48" y="192" font-family="Georgia, 'Times New Roman', serif" font-size="15"
        fill="${accent}" opacity="0.85" font-style="italic">
    ${chapter.name_english}
  </text>

  <!-- Section label -->
  <text x="48" y="260" font-family="'Noto Sans Tamil', sans-serif" font-size="12"
        fill="${light}" opacity="0.45" letter-spacing="1">
    ${chapter.section === 'aram' ? 'அறத்துப்பால் · Virtue' :
      chapter.section === 'porul' ? 'பொருட்பால் · Wealth' :
      'காமத்துப்பால் · Love'}
  </text>
</svg>`;
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log('\n🎨 Generating SVG placeholder illustrations...\n');

  mkdirSync(OUTPUT_DIR, { recursive: true });

  const chapters: ChapterInfo[] = JSON.parse(
    require('fs').readFileSync(
      join(ROOT, 'data/chapters.json'),
      'utf-8',
    ),
  );

  let generated = 0;
  for (const chapter of chapters) {
    const filename = `${String(chapter.id).padStart(3, '0')}.svg`;
    const filepath = join(OUTPUT_DIR, filename);
    const svg = buildSvg(chapter, chapter.id);
    writeFileSync(filepath, svg, 'utf-8');
    generated++;
    process.stdout.write(`\r  Generated ${generated}/${chapters.length}...`);
  }

  console.log(`\n\n✅ ${generated} SVG placeholders written to:\n   ${OUTPUT_DIR}`);
  console.log('\nNext: run generate-illustrations.ts to replace with AI-generated images.');
}

main().catch(console.error);
