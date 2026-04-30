/**
 * generate-illustrations.ts
 *
 * Generates 133 chapter illustrations using Cloudflare Workers AI.
 * Uses the same Cloudflare account you already have for the API deployment.
 *
 * Model: @cf/bytedance/stable-diffusion-xl-lightning (fast, ~320 neurons/image)
 * Free tier: 10,000 neurons/day → ~31 images/day for free
 * Full 133 images: across 5 days on free tier, or ~$0.002/image on paid
 *
 * Setup (2 minutes):
 *   1. Go to https://dash.cloudflare.com/profile/api-tokens
 *   2. Create Token → "Workers AI" template → copy token
 *   3. Get your Account ID from the right sidebar on dash.cloudflare.com
 *   4. Add to .env:
 *        CLOUDFLARE_ACCOUNT_ID=your_account_id
 *        CLOUDFLARE_API_TOKEN=your_api_token
 *
 * Run:
 *   npx tsx data/scripts/generate-illustrations.ts
 *   npx tsx data/scripts/generate-illustrations.ts --dry-run
 *   npx tsx data/scripts/generate-illustrations.ts --chapter=1
 *   npx tsx data/scripts/generate-illustrations.ts --start=50
 */

import { writeFileSync, existsSync, readFileSync, mkdirSync, statSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..', '..');
const OUTPUT_DIR = join(ROOT, 'web/public/images/chapters');

// ─── Load .env ────────────────────────────────────────────────────────────────

function loadEnv() {
  const envPath = join(ROOT, '.env');
  if (existsSync(envPath)) {
    readFileSync(envPath, 'utf-8')
      .split('\n')
      .filter(l => l.includes('=') && !l.startsWith('#'))
      .forEach(l => {
        const [k, ...v] = l.split('=');
        if (k && !process.env[k.trim()]) {
          process.env[k.trim()] = v.join('=').trim().replace(/^["']|["']$/g, '');
        }
      });
  }
}

// ─── Cloudflare Workers AI ────────────────────────────────────────────────────

// SDXL Lightning: faster, fewer neurons (~320/image), great quality
// SDXL Base:      slower, more neurons (~1650/image), highest quality
const MODELS = {
  lightning: '@cf/bytedance/stable-diffusion-xl-lightning',
  base:      '@cf/stabilityai/stable-diffusion-xl-base-1.0',
} as const;

type ModelKey = keyof typeof MODELS;

async function generateWithCloudflare(
  accountId: string,
  apiToken: string,
  prompt: string,
  model: ModelKey = 'lightning',
): Promise<Buffer> {
  const modelId = MODELS[model];
  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${modelId}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      prompt,
      negative_prompt:
        'text, watermark, signature, human faces, cartoon, anime, modern, digital art, blurry, low quality',
      num_inference_steps: model === 'lightning' ? 8 : 30,
      guidance_scale: model === 'lightning' ? 1.0 : 7.5,
      width: 1024,
      height: 576,  // 16:9
    }),
  });

  if (!res.ok) {
    const err = await res.text().catch(() => res.statusText);
    throw new Error(`Cloudflare AI error ${res.status}: ${err.slice(0, 200)}`);
  }

  const buffer = Buffer.from(await res.arrayBuffer());
  return buffer;
}

// ─── Style anchor ──────────────────────────────────────────────────────────────

const STYLE_SUFFIX =
  'South Indian watercolor painting style, Tanjore painting influence, ' +
  'warm rich color palette with deep reds and golds, soft painterly texture, ' +
  'no text, no human faces, 16:9 landscape, heritage art style, highly detailed';

// ─── Chapter prompts ──────────────────────────────────────────────────────────

const CHAPTER_PROMPTS: Record<number, string> = {
  // ARAM (1-38)
  1:  'Ancient Tamil temple gopuram at golden sunrise, oil lamps glowing in foreground, lotus flowers floating in temple tank, misty morning light',
  2:  'Monsoon rain falling on lush Tamil Nadu paddy fields, dark dramatic clouds, peacock sheltering under banyan tree, verdant landscape',
  3:  'Ancient banyan tree with massive aerial roots, simple meditation mat beneath, oil lamp and sacred texts, misty forest ashram',
  4:  'Grand temple corridor with ornate carved pillars, light streaming through, kolam pattern on stone floor, brass oil lamp rows',
  5:  'Traditional Tamil agraharam street, jasmine-draped courtyard, brass vessels, tulsi plant, warm sunlight through wooden doors',
  6:  'Jasmine garlands and brass lamp arrangement, traditional kolam at doorstep, silk fabric, mangalsutra on brass plate, morning light',
  7:  'Small footprints on kolam-decorated stone floor, traditional wooden cradle with silk cloth, toy elephant figurines, scattered petals',
  8:  'Two intertwined jasmine garlands on brass tray, warm lamp light, lotus in bloom, golden light rays, tender morning atmosphere',
  9:  'Elaborate banana leaf meal setup, brass vessels with payasam, floor seating, flower rangoli welcome, temple brass lamp',
  10: 'Songbird on flowering branch, jasmine and lotus arrangement, gentle breeze through temple garden, musical veena against pillar',
  11: 'Hands offering flowers at temple (hands only), brass plate with turmeric and kumkum, gratitude ritual items, golden light',
  12: 'Traditional brass weighing balance (thulam), perfectly balanced, temple justice hall with stone pillars, even light',
  13: 'Still temple pond with single lotus, perfect undisturbed reflection, morning mist, ancient stone steps, calm water',
  14: 'Ornate temple entrance with perfect symmetry, intricately carved stone doorway, traditional threshold, orderly flower arrangements',
  15: 'Locked temple garden gate, beautiful flowers beyond brass lock and key, boundary wall with creeper vines',
  16: 'Ancient weathered rock standing firm against ocean waves, Tamil coastal temple silhouette, eternal patience of stone',
  17: 'Single lotus blooming in vast pond, other buds at various stages, peaceful coexistence, morning light on water',
  18: 'Simple brass lamp on plain stone floor, minimal possessions, clean empty space, contentment in simplicity, single flame',
  19: 'Sealed ornate scroll on wooden desk, quill pen laid to rest, closed leather book, library corner with soft light',
  20: 'Empty ornate picture frame on ancient temple wall, silent stone corridor, dust motes in shaft of light',
  21: 'Storm clouds gathering over ancient temple, lightning in far distance, dramatic contrast of light and shadow',
  22: 'Community temple tank with many stone steps, shared water rippling, communal gathering space, social harmony',
  23: 'Hands pouring golden rice from brass vessel (hands only), grain flowing in arc, generous abundance, warm light',
  24: 'Grand temple gopuram seen from distant fields, standing tall at sunset, birds circling in silhouette, enduring legacy',
  25: 'Mother cow with calf resting under ancient banyan tree, gentle Tamil pastoral landscape, soft golden evening light',
  26: 'Lush Tamil kitchen garden with gourds and greens, butterflies hovering, morning dew drops on leaves, plant abundance',
  27: 'Mountain cave with single oil lamp casting warm glow, simple meditation cloth, sacred ash bowl, austere hills',
  28: 'Cracked ornate mirror reflecting distorted temple image, broken clay vessel, withered garland, things not as they seem',
  29: 'Crystal clear temple tank water showing stones on bottom perfectly, complete transparency, morning clarity and truth',
  30: 'Single unflickering brass oil lamp flame in stone temple, perfectly steady, absolute stillness, unwavering light',
  31: 'Calm river flowing smoothly around ancient rocks, evening temple reflected in still water, perfect peace',
  32: 'Protected temple garden with old stone walls, flowers growing safely within, gentle butterflies, sanctuary of calm',
  33: 'Deer and birds coexisting peacefully in sacred temple grove, Arunachala sacred hill in background, ahimsa in nature',
  34: 'Ancient temple ruins reclaimed by nature, vines growing through crumbling ornate stone, beautiful impermanence',
  35: 'Single pair of wooden sandals outside simple temple door, everything left behind, bare threshold, letting go',
  36: 'Sunrise beam piercing through ancient temple doorway, dramatic light flooding dark interior, moment of illumination',
  37: 'Empty perfectly polished brass vessel reflecting golden light, contentment in emptiness, elegant simplicity',
  38: 'Ancient palm leaf manuscript with Tamil script, carved wooden reading stand, oil lamp on destiny written in leaf',

  // PORUL (39-108)
  39: 'Grand Chola-era throne hall, ornate carved sandstone pillars, royal parasol and ceremonial scepter, empty majestic throne',
  40: 'Ancient Tamil palm leaf library, wooden shelves with manuscripts, brass stylus, oil lamp illuminating scrolls',
  41: 'Dark unlit library with dusty closed books, cobwebs on unused shelves, wasted potential in shadow',
  42: 'Ornate brass ear ornament on silk cloth, conch shell, open acoustic temple mandapam, the art of listening',
  43: 'Ancient brass astrolabe and compass on wooden table, Tamil astronomical instruments, star charts, precision',
  44: 'Goldsmith refining metal in clay crucible, impurities separating, pure gold emerging, craftsman precision',
  45: 'Large ancient banyan tree providing shade, council of worn stone seats arranged beneath, village panchayat',
  46: 'Single white lotus rising above murky water, clean untouched, separation from the mire below, elegant ascent',
  47: 'Ancient Indian chess board with intricately carved stone pieces, strategic game in progress, thoughtful positioning',
  48: 'Royal elephant examining its reflection in still temple tank, majestic self-awareness, mirror image in calm water',
  49: 'Traditional Tamil panchangam calendar with brass pointer, astrological charts, sundial in temple courtyard',
  50: 'Hilltop fortress like Gingee fort at sunset, strategic location, panoramic view, geographical advantage',
  51: 'Stone temple architect blueprint on palm leaf, carved stone samples, measuring instruments, planned precision',
  52: 'War elephant with ceremonial golden armor, powerful and disciplined, royal stable setting, contained strength',
  53: 'Cracked clay pot trying to hold water, liquid leaking from multiple cracks, wasted effort, poorly made vessel',
  54: 'Ancient fort watchtower at night, single oil lamp burning through darkness, alert and awake, eternal vigilance',
  55: 'Perfectly straight royal sengol scepter on red silk cushion, scales of justice, dharma wheel, righteous governance',
  56: 'Withered tree in drought-cracked barren earth, abandoned village, scorched ground, tyranny leaving wasteland',
  57: 'Peaceful farming village under shade of royal parasol, protected agriculture, flowering crops, sheltered prosperity',
  58: 'Gentle rain shower falling on flowering royal garden, nurturing water droplets, benevolent care from above',
  59: 'Hidden passage in ornate palace wall, secret doorway through carved stone, shadowed corridor, intelligence',
  60: 'Sunrise breaking dramatically over mountain range, first golden rays hitting peak, dynamic dawn energy, ascent',
  61: 'Busy traditional Tamil marketplace at dawn, fresh produce and flowers being arranged, industrious morning',
  62: 'Irrigation channel being carved through solid rock, agricultural engineering, persistent effort cutting stone',
  63: 'Palm tree bending dramatically in coastal cyclone but not breaking, Tamil Nadu storm, resilience in tempest',
  64: 'Ornate ministerial seal pressing into wax on document, royal advisory ring, wisdom scrolls, counsel',
  65: 'Ornate speaking platform in palace court, decorated with carvings, acoustic architecture, voice rising',
  66: 'Clean mountain spring flowing over smooth stones, crystal pure water from source, untainted stream',
  67: 'Blacksmith hammer striking heated iron on anvil, sparks flying, decisive forging, strength made real',
  68: 'Kanchipuram silk loom with half-woven intricate pattern emerging, systematic creation, methodical craft',
  69: 'Messenger pigeon with attached scroll taking flight, ancient route map, diplomatic mission, kingdoms connected',
  70: 'Palace courtyard with formal court protocol layout, marked stone positions, courtier arrangement, ceremonial',
  71: 'Peacock feather eye pattern close-up, reading nature signals, observation of subtle natural details',
  72: 'Grand durbar assembly hall with tiered stone seating, parliamentary arrangement, ancient democratic space',
  73: 'Single brass lamp burning in vast dark stone hall, unwavering flame alone, courage in darkness',
  74: 'Aerial view of fertile Tamil Nadu landscape, rivers winding through paddy fields, temples on green horizon',
  75: 'Massive stone fort walls in Vellore style, moat filled with lotus flowers, impenetrable defense, strength',
  76: 'Overflowing brass granary with golden rice, harvest abundance, prosperous grain storehouse, agricultural wealth',
  77: 'Row of decorated shields and ceremonial spears in royal armory, organized military equipment, disciplined',
  78: 'Battle drum and war horn arrangement, ceremonial military instruments, military pride and honor',
  79: 'Two trees grown with trunks intertwined naturally, roots merged underground, mutual support, friendship bond',
  80: 'Precious gold being tested on black touchstone, proving purity through friction, genuine quality test',
  81: 'Ancient temple walls with centuries-old Tamil carvings still sharp, enduring marks of time, lasting bond',
  82: 'Beautiful but poisonous oleander flowers in vibrant bloom, attractive danger, deceptive natural beauty',
  83: 'Heat mirage on hot Tamil countryside road, illusory water shimmering, deceptive appearance on dry land',
  84: 'Boat with no oar drifting in broad river, directionless vessel, rudderless journey, wasted passage',
  85: 'Broken wheel fallen from abandoned bullock cart on road, failed partnership, dysfunctional machinery',
  86: 'Two roosters facing each other aggressively through fence, contained territorial conflict',
  87: 'Two majestic lions facing each other at respectful distance, dignified opposition, noble rivalry',
  88: 'Detailed fort layout map with strategic markings, intelligence study, enemy fortress blueprint',
  89: 'Termite damage in cross-section of wooden pillar, hidden destruction within, unseen internal decay',
  90: 'Small plant growing in shadow of great banyan, respectful coexistence, knowing proper place in nature',
  91: 'Royal garden with beautiful rose path, thorns hidden beneath beauty, yielding path with hidden obstacles',
  92: 'Elaborate jewelry arrangement on velvet without a wearer, empty adornments on display, attraction without substance',
  93: 'Overturned brass goblet on stone floor, dark liquid spilled, broken vessel, rejection of intoxication',
  94: 'Scattered cowrie shells and ancient dice on stone floor, abandoned game, wasted chance',
  95: 'Traditional Tamil herbal medicine layout, brass mortar and pestle, neem leaves, turmeric root, healing herbs',
  96: 'Ancient family genealogy pillar carved in stone, heritage inscriptions in Tamil, lineage and noble birth',
  97: 'Royal dhvajasthambam flag pole at temple with flag raised high, pride and dignity, honored standard',
  98: 'Mountain peak rising dramatically above cloud line, Western Ghats summit, above all else, elevation',
  99: 'Perfect intricate kolam pattern completed at dawn on stone, mathematical precision, artistic perfection',
  100: 'Traditional welcome arrangement at agraharam entrance, turmeric water vessel, fresh flowers, morning kolam',
  101: 'Heavy locked treasure chest in empty stone room, hoarded gold bars, unused abundance, imprisoned wealth',
  102: 'Partially unfurled lotus bud at dawn, petals not fully open, gentle restraint, modest emerging beauty',
  103: 'Strong foundation stones of traditional Tamil home being laid, building base, family construction beginning',
  104: 'Terraced Tamil paddy fields with irrigation channels, golden rice ready for harvest, farmer paradise',
  105: 'Single cracked earthen pot on bare stone floor, minimal existence, dignified poverty, simple emptiness',
  106: 'Empty brass begging bowl on temple stone steps, seeking alms at dawn, humble request, morning light',
  107: 'Hand reaching toward empty brass bowl but pulling back with pride, dignity preventing request',
  108: 'Thorny cactus in barren rocky land, unwelcoming and prickly, harsh existence giving nothing, meanness',

  // INBAM (109-133)
  109: 'Moonlit jasmine garden at midnight, white flowers glowing softly, enchanting fragrance as silver mist',
  110: 'Two white lotus flowers leaning toward each other in still pond, almost touching, subtle gravity of attraction',
  111: 'Intertwined jasmine and rose garland fresh on brass tray, two fragrances bound together, wedding garland',
  112: 'Full moon reflected perfectly in absolutely still temple tank at night, beauty perfectly mirrored, silvery wonder',
  113: 'Single red lotus standing among pure white ones, uniquely devoted, unmistakable presence, love standing out',
  114: 'Fully bloomed lotus with all petals spread open in morning light, complete openness, vulnerable beauty',
  115: 'Wind carrying jasmine petals across sleeping village at dawn, rumors spreading, petals scattered on breeze',
  116: 'Single wilted jasmine flower on empty embroidered pillow, faded beauty, absence deeply felt, lonely fragrance',
  117: 'Waning crescent moon over dark reflective sea, diminishing silver light, thinning beauty, slow fade',
  118: 'Single raindrop on window glass, moonlit garden blurred beyond, tears obscuring beauty, longing gaze',
  119: 'Faded rangoli on stone floor, colors washed away by rain, beauty eroded by sorrow, muted palette',
  120: 'Single white swan on vast still lake at twilight, alone in serene beauty, elegant isolation',
  121: 'Empty wooden swing in courtyard with dried flower garland hanging, memories of joy, gentle swaying',
  122: 'Moonlit garden with ethereal dreamlike quality, soft focus, misty atmosphere, dream made visible',
  123: 'Dramatic Tamil Nadu coast at sunset, ocean meeting shore, lone ancient shore temple silhouette, melancholy dusk',
  124: 'Dried flower garland that was once vibrant and fresh, preserved memory of bloom, beauty in decay',
  125: 'Single brass oil lamp flame with its perfect reflection in polished metal, inner dialogue, intimate light',
  126: 'Temple tank overflowing its banks during monsoon, water breaching stone walls, emotion beyond containment',
  127: 'Bird perched on branch at dawn looking toward horizon, yearning for arrival, anticipation in morning light',
  128: 'Silver anklet bells on folded silk cloth, intimate adornment, secret revealed through delicate sound',
  129: 'Two rivers approaching their confluence point, waters about to merge, inevitable flowing union',
  130: 'Torn jasmine garland being carefully re-strung with fresh thread, mending what is broken, repair',
  131: 'Two peacocks facing away from each other on the same branch, proud sulking, beautiful stubbornness',
  132: 'Single jasmine petal fallen from garland on stone floor, tiny grievance noticed, delicate displeasure',
  133: 'Fresh jasmine garland placed lovingly, making up completely, renewed fragrance, dawn after storm, joy',
};

// ─── Parse CLI args ───────────────────────────────────────────────────────────

function parseArgs() {
  const args = process.argv.slice(2);
  return {
    dryRun:        args.includes('--dry-run'),
    chapterFilter: args.find(a => a.startsWith('--chapter='))
      ? parseInt(args.find(a => a.startsWith('--chapter='))!.split('=')[1], 10)
      : null,
    model:         args.includes('--model=base') ? 'base' : 'lightning' as ModelKey,
    startFrom:     args.find(a => a.startsWith('--start='))
      ? parseInt(args.find(a => a.startsWith('--start='))!.split('=')[1], 10)
      : 1,
  };
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  loadEnv();
  const opts = parseArgs();

  console.log('\n🎨 Thirukkural Illustration Generator — Cloudflare Workers AI');
  console.log(`   Model: ${MODELS[opts.model]}\n`);

  const chapters: Array<{ id: number; name_english: string; section: string }> = JSON.parse(
    readFileSync(join(ROOT, 'data/chapters.json'), 'utf-8'),
  );

  const toGenerate = chapters.filter(ch => {
    if (opts.chapterFilter) return ch.id === opts.chapterFilter;
    if (ch.id < opts.startFrom) return false;
    const webpPath = join(OUTPUT_DIR, `${String(ch.id).padStart(3, '0')}.webp`);
    return !existsSync(webpPath);
  });

  const neuronsPerImage = opts.model === 'lightning' ? 320 : 1650;
  console.log(`   To generate: ${toGenerate.length} images`);
  console.log(`   Neurons per image: ~${neuronsPerImage} (free tier: 10,000/day)`);
  console.log(`   Free tier capacity: ~${Math.floor(10000 / neuronsPerImage)} images/day`);

  if (opts.dryRun) {
    console.log('\n📋 DRY RUN — prompts that would be sent:\n');
    toGenerate.slice(0, 5).forEach(ch => {
      const prompt = CHAPTER_PROMPTS[ch.id] ?? ch.name_english;
      console.log(`  [${String(ch.id).padStart(3,'0')}] ${ch.name_english}`);
      console.log(`       ${prompt.slice(0, 80)}...`);
      console.log(`       + ${STYLE_SUFFIX.slice(0, 60)}...\n`);
    });
    if (toGenerate.length > 5) console.log(`  ... and ${toGenerate.length - 5} more`);
    return;
  }

  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const apiToken  = process.env.CLOUDFLARE_API_TOKEN;

  if (!accountId || !apiToken) {
    console.error('\n❌ Missing Cloudflare credentials.\n');
    console.error('   1. Go to https://dash.cloudflare.com/profile/api-tokens');
    console.error('   2. Create Token → "Workers AI" template');
    console.error('   3. Copy your Account ID from dash.cloudflare.com sidebar\n');
    console.error('   Add to .env:\n');
    console.error('   CLOUDFLARE_ACCOUNT_ID=your_account_id');
    console.error('   CLOUDFLARE_API_TOKEN=your_api_token\n');
    process.exit(1);
  }

  mkdirSync(OUTPUT_DIR, { recursive: true });

  // Install sharp if needed
  let sharp: any;
  try {
    sharp = (await import('sharp')).default;
  } catch {
    console.error('\n❌ sharp not installed. Run:\n   npm install sharp\n');
    process.exit(1);
  }

  let done = 0;
  let failed = 0;
  const failedIds: number[] = [];

  for (const chapter of toGenerate) {
    const padded   = String(chapter.id).padStart(3, '0');
    const outPath  = join(OUTPUT_DIR, `${padded}.webp`);
    const prompt   = `${CHAPTER_PROMPTS[chapter.id] ?? chapter.name_english}. ${STYLE_SUFFIX}`;

    process.stdout.write(`  [${padded}] ${chapter.name_english.padEnd(38)} `);

    try {
      const imageBuffer = await generateWithCloudflare(accountId, apiToken, prompt, opts.model);

      // Convert PNG → WebP, resize to 1200×675 (16:9), quality 85
      await sharp(imageBuffer)
        .resize(1200, 675, { fit: 'cover', position: 'centre' })
        .webp({ quality: 85 })
        .toFile(outPath);

      const sizeKB = Math.round(statSync(outPath).size / 1024);
      console.log(`✅ ${sizeKB} KB`);
      done++;
    } catch (err: any) {
      const msg = err.message ?? String(err);
      console.log(`❌ ${msg.slice(0, 60)}`);
      // Rate limit hit — stop and resume later
      if (msg.includes('rate') || msg.includes('429')) {
        console.log('\n⏸  Daily neuron limit reached. Resume tomorrow with:');
        console.log(`   npx tsx data/scripts/generate-illustrations.ts --start=${chapter.id}\n`);
        break;
      }
      failed++;
      failedIds.push(chapter.id);
    }

    // Small delay between requests
    if (done + failed < toGenerate.length) {
      await new Promise(r => setTimeout(r, 1500));
    }
  }

  console.log(`\n📊 Done: ${done} generated, ${failed} failed`);
  if (failedIds.length > 0) {
    console.log(`   Failed: chapters ${failedIds.join(', ')}`);
    console.log('   Retry with: --chapter=N or --start=N');
  }
  console.log(`\n   Images saved to: ${OUTPUT_DIR}`);
}

main().catch(console.error);
