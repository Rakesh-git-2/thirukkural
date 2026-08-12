/**
 * build-database.ts
 *
 * Normalizes the raw scraped blog posts into 3 canonical JSON files:
 *   data/kurals.json    — 1330 kural records
 *   data/chapters.json  — 133 chapter records
 *   data/sections.json  — 3 paal records
 *
 * Also validates data integrity and reports any issues.
 *
 * Run: npx tsx data/scripts/build-database.ts
 */

import { readFileSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import type { RawKuralPost } from './scrape-blog.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..', '..');
const DATA_DIR = join(ROOT, 'data');

// ─── Types (canonical schema) ─────────────────────────────────────────────────

interface Kural {
  id: number;
  tamil: string;              // Tamil couplet (line1 + \n + line2)
  transliteration: string;
  english: string;            // English translation
  explanation: string;        // English explanation / full meaning
  mv_explanation: string;     // Mu. Varadarajan's Tamil explanation
  chapter_id: number;
  section: 'aram' | 'porul' | 'inbam';
  kural_number: number;       // 1–10 within chapter
  keywords: string[];
}

interface Adhikaram {
  id: number;
  name_tamil: string;
  name_english: string;
  section: 'aram' | 'porul' | 'inbam';
  description: string;
  illustration_url: string;
  illustration_theme: string;
  kural_range: [number, number];
}

interface Paal {
  id: 'aram' | 'porul' | 'inbam';
  name_tamil: string;
  name_english: string;
  chapter_range: [number, number];
  chapter_count: number;
}

// ─── Chapter metadata ─────────────────────────────────────────────────────────
// Derived from illustration prompts + standard references

const CHAPTER_DATA: Record<number, { name_tamil: string; name_english: string; illustration_theme: string }> = {
  1: { name_tamil: 'கடவுள் வாழ்த்து', name_english: 'The Praise of God', illustration_theme: 'Ancient Tamil temple gopuram at golden sunrise, oil lamps glowing in foreground, lotus flowers floating in temple tank' },
  2: { name_tamil: 'வான்சிறப்பு', name_english: 'The Excellence of Rain', illustration_theme: 'Monsoon rain falling on lush Tamil Nadu paddy fields, dark dramatic clouds, peacock sheltering under banyan tree' },
  3: { name_tamil: 'நீத்தார் பெருமை', name_english: 'The Greatness of Ascetics', illustration_theme: 'Ancient banyan tree with massive aerial roots, simple meditation mat beneath, oil lamp and sacred texts, misty forest ashram' },
  4: { name_tamil: 'அறன்வலியுறுத்தல்', name_english: 'Assertion of Virtue', illustration_theme: 'Grand temple corridor with ornate pillars, light streaming through, kolam pattern on stone floor, brass oil lamp rows' },
  5: { name_tamil: 'இல்வாழ்க்கை', name_english: 'Domestic Life', illustration_theme: 'Traditional Tamil agraharam street, jasmine-draped courtyard, brass vessels, tulsi plant, warm sunlight through wooden doors' },
  6: { name_tamil: 'வாழ்க்கைத் துணைநலம்', name_english: "The Good Wife's Excellence", illustration_theme: 'Jasmine garlands and brass lamp arrangement, traditional kolam at doorstep, silk fabric draping, morning light' },
  7: { name_tamil: 'மக்கட்பேறு', name_english: 'The Blessing of Children', illustration_theme: 'Small footprints on kolam-decorated floor, traditional wooden cradle with silk cloth, toy elephant and peacock, scattered petals' },
  8: { name_tamil: 'அன்புடைமை', name_english: 'Possessing Love', illustration_theme: 'Two intertwined jasmine garlands, warm lamp light, lotus in bloom, golden light rays, tender morning atmosphere' },
  9: { name_tamil: 'விருந்தோம்பல்', name_english: 'Hospitality', illustration_theme: 'Elaborate banana leaf meal setup, brass vessels with payasam, traditional floor seating, flower rangoli welcome' },
  10: { name_tamil: 'இனியவைகூறல்', name_english: 'The Utterance of Pleasant Words', illustration_theme: 'Songbird on flowering branch, jasmine and lotus arrangement, gentle breeze through temple garden, musical veena in background' },
  11: { name_tamil: 'செய்ந்நன்றி அறிதல்', name_english: 'Gratitude', illustration_theme: 'Hands offering flowers to temple deity, brass plate with turmeric and kumkum, gratitude ritual items' },
  12: { name_tamil: 'நடுவு நிலைமை', name_english: 'Impartiality', illustration_theme: 'Traditional weighing balance in brass, perfectly balanced, temple justice hall setting, stone pillars, even light' },
  13: { name_tamil: 'அடக்கமுடைமை', name_english: 'The Possession of Self-Restraint', illustration_theme: 'Still temple pond with single lotus, reflection perfect and undisturbed, morning mist, ancient stone steps' },
  14: { name_tamil: 'ஒழுக்கமுடைமை', name_english: 'Possession of Decorum', illustration_theme: 'Ornate temple entrance with perfect symmetry, carved stone doorway, traditional threshold design, orderly flower arrangements' },
  15: { name_tamil: 'பிறனில் விழையாமை', name_english: "Not Coveting Another's Wife", illustration_theme: 'Locked temple garden gate with beautiful flowers beyond, brass lock and key, boundary wall with creeper vines' },
  16: { name_tamil: 'பொறையுடைமை', name_english: 'Forbearance', illustration_theme: 'Ancient rock standing firm against ocean waves, Tamil coastal temple in background, weathered but unbroken stone' },
  17: { name_tamil: 'அழுக்காறாமை', name_english: 'Not Being Envious', illustration_theme: 'Single lotus blooming beautifully in its own space in pond, other buds around, each at their own stage' },
  18: { name_tamil: 'வெஃகாமை', name_english: 'Not Coveting', illustration_theme: 'Simple brass lamp on stone floor, minimal possessions, clean space, contentment in simplicity, warm single flame' },
  19: { name_tamil: 'புறங்கூறாமை', name_english: 'Not Backbiting', illustration_theme: 'Sealed scroll on wooden desk, quill put away, closed book, silence of a library, dust motes in light' },
  20: { name_tamil: 'பயனில சொல்லாமை', name_english: 'Against Vain Speech', illustration_theme: 'Empty ornate frame on temple wall, silent corridor, echoing stone halls, the beauty of thoughtful silence' },
  21: { name_tamil: 'தீவினையச்சம்', name_english: 'Dread of Sin', illustration_theme: 'Dark storm clouds over temple, lightning in distance but temple stands protected, dramatic contrast of light and shadow' },
  22: { name_tamil: 'ஒப்புரவறிதல்', name_english: 'Social Duty', illustration_theme: 'Community temple tank with many steps, shared water, communal bathing ghats, social gathering space' },
  23: { name_tamil: 'ஈகை', name_english: 'Giving', illustration_theme: 'Hands pouring rice from brass vessel, golden grain flowing, generous abundance, warm light' },
  24: { name_tamil: 'புகழ்', name_english: 'Renown', illustration_theme: 'Grand temple tower seen from afar, standing tall above the landscape, sunset glow, birds circling, enduring legacy' },
  25: { name_tamil: 'அருளுடைமை', name_english: 'Compassion', illustration_theme: 'Mother cow with calf under banyan tree, gentle pastoral Tamil landscape, soft evening light, tender care' },
  26: { name_tamil: 'புலால் மறுத்தல்', name_english: 'Abstaining from Flesh', illustration_theme: 'Lush vegetable garden, Tamil kitchen garden with gourds and greens, butterflies, morning dew, abundance of plant life' },
  27: { name_tamil: 'தவம்', name_english: 'Penance', illustration_theme: 'Mountain cave with single oil lamp, simple cloth, sacred ash, Palani hills in background, austere beauty' },
  28: { name_tamil: 'கூடாவொழுக்கம்', name_english: 'Fraudulent Conduct', illustration_theme: 'Cracked mirror reflecting distorted temple image, broken pottery, withered garland, things that appear but are not' },
  29: { name_tamil: 'கள்ளாமை', name_english: 'Absence of Fraud', illustration_theme: 'Crystal clear temple tank water showing stones beneath perfectly, transparency, nothing hidden, morning clarity' },
  30: { name_tamil: 'வாய்மை', name_english: 'Truthfulness', illustration_theme: 'Single unflickering flame of brass lamp, steady and true, no wind, stone temple interior, unwavering light' },
  31: { name_tamil: 'வெகுளாமை', name_english: 'Not Being Angry', illustration_theme: 'Calm river flowing around rocks smoothly, evening temple reflected in still water, peace' },
  32: { name_tamil: 'இன்னா செய்யாமை', name_english: 'Not Injuring Others', illustration_theme: 'Protected temple garden with walls, flowers growing safely within, gentle butterflies, no thorns, sheltered beauty' },
  33: { name_tamil: 'கொல்லாமை', name_english: 'Not Killing', illustration_theme: 'Deer and birds coexisting in temple grove, Arunachala-style sacred hill, ahimsa in nature, harmonious wildlife' },
  34: { name_tamil: 'நிலையாமை', name_english: 'Impermanence', illustration_theme: 'Ancient temple ruins reclaimed by nature, vines growing through crumbling stone, beautiful decay, time passing' },
  35: { name_tamil: 'துறவு', name_english: 'Renunciation', illustration_theme: 'Single pair of wooden sandals outside temple door, everything else left behind, simple threshold, letting go' },
  36: { name_tamil: 'மெய்யுணர்தல்', name_english: 'Realization of Truth', illustration_theme: 'Sunrise breaking through temple doorway, light flooding dark interior, moment of illumination, dramatic light shaft' },
  37: { name_tamil: 'அவாவறுத்தல்', name_english: 'Curbing of Desire', illustration_theme: 'Empty but beautiful brass vessel, polished and reflecting light, contentment in emptiness, elegant simplicity' },
  38: { name_tamil: 'ஊழ்', name_english: 'Fate', illustration_theme: 'Ancient palm leaf manuscript with Tamil script, mysterious symbols, old wooden reading stand, destiny written' },
  39: { name_tamil: 'இறைமாட்சி', name_english: 'The Majesty of a King', illustration_theme: 'Grand Chola-era throne hall, ornate carved stone pillars, royal parasol and scepter, empty majestic throne' },
  40: { name_tamil: 'கல்வி', name_english: 'Learning', illustration_theme: 'Ancient Tamil palm leaf library, wooden shelves with manuscripts, stylus for writing, oil lamp for reading, scholarly atmosphere' },
  41: { name_tamil: 'கல்லாமை', name_english: 'Ignorance', illustration_theme: 'Dark unlit library with dusty closed books, cobwebs on shelves, unused reading desk, wasted potential' },
  42: { name_tamil: 'கேள்வி', name_english: 'Listening', illustration_theme: 'Ornate ear ornament on silk cloth, conch shell, acoustic temple mandapam, the art of hearing' },
  43: { name_tamil: 'அறிவுடைமை', name_english: 'Wisdom', illustration_theme: 'Ancient astrolabe and brass compass, Tamil astronomical instruments, star charts, mathematical precision' },
  44: { name_tamil: 'குற்றங்கடிதல்', name_english: 'Correction of Faults', illustration_theme: "Goldsmith's tools refining metal, crucible with impurities separating, pure gold emerging, craftsman's precision" },
  45: { name_tamil: 'பெரியாரைத் துணைக்கோடல்', name_english: 'Seeking Great Counsel', illustration_theme: 'Large banyan tree providing shade to many, council of stone seats beneath, village panchayat setting' },
  46: { name_tamil: 'சிற்றினஞ்சேராமை', name_english: 'Avoiding Mean Company', illustration_theme: 'Lotus rising above muddy water, clean and untouched, separation from the mire, elegant rise above' },
  47: { name_tamil: 'செயலாற்றுப்படுத்தல்', name_english: 'Acting with Deliberation', illustration_theme: 'Chess board with carved pieces, strategic positioning, thoughtful game in progress' },
  48: { name_tamil: 'வலியறிதல்', name_english: "Knowing One's Own Strength", illustration_theme: 'Elephant looking at its own reflection in temple tank, self-awareness, majestic self-assessment' },
  49: { name_tamil: 'காலமறிதல்', name_english: 'Knowing the Right Time', illustration_theme: 'Traditional Tamil calendar with brass pointer, astrological charts, sundial in temple courtyard' },
  50: { name_tamil: 'இடனறிதல்', name_english: 'Choosing the Right Place', illustration_theme: 'Hilltop fortress, strategic location, panoramic view, geographical advantage, tactical terrain' },
  51: { name_tamil: 'தெரிந்துசெயல்வகை', name_english: 'Selection and Execution', illustration_theme: "Architect's tools with temple blueprint, carved stone samples, planning instruments, measured precision" },
  52: { name_tamil: 'வலிமையறிதல்', name_english: 'Knowing Power', illustration_theme: 'War elephant with ceremonial armor, powerful and disciplined, royal stable setting, contained strength' },
  53: { name_tamil: 'புல்லறிவாண்மை', name_english: 'Foolishness', illustration_theme: 'Cracked pot trying to hold water, leaking vessel, wasted effort, poorly made pottery' },
  54: { name_tamil: 'பொச்சாவாமை', name_english: 'Vigilance', illustration_theme: 'Watchman tower of ancient fort, oil lamp burning through night, alert and awake, eternal flame of vigilance' },
  55: { name_tamil: 'செங்கோன்மை', name_english: 'Just Rule', illustration_theme: 'Perfectly straight royal scepter on silk cushion, scales of justice, dharma wheel, righteous governance' },
  56: { name_tamil: 'கொடுங்கோன்மை', name_english: 'Cruel Rule', illustration_theme: 'Withered tree in barren landscape, drought-cracked earth, abandoned village, scorched ground' },
  57: { name_tamil: 'வெருவந்த செய்யாமை', name_english: 'Absence of Terror', illustration_theme: 'Peaceful village under shade of royal umbrella, protected farming, happy crops, sheltered prosperity' },
  58: { name_tamil: 'கண்ணோட்டம்', name_english: 'Graciousness', illustration_theme: 'Gentle rain falling on flowering garden, nurturing shower, royal garden watering, benevolent care' },
  59: { name_tamil: 'ஒற்றாடல்', name_english: 'Espionage', illustration_theme: 'Hidden passage in palace wall, secret doorway, shadowed corridor, intelligence and observation' },
  60: { name_tamil: 'ஊக்கமுடைமை', name_english: 'Energy', illustration_theme: 'Sunrise over mountain range, first rays hitting peak, dynamic energy of dawn, unstoppable ascent' },
  61: { name_tamil: 'மடியின்மை', name_english: 'Absence of Laziness', illustration_theme: 'Busy traditional Tamil marketplace at dawn, fresh produce being set up, industrious morning, early start' },
  62: { name_tamil: 'ஆள்வினையுடைமை', name_english: 'Manly Effort', illustration_theme: 'Irrigation channel being carved through rock, agricultural engineering, persistent effort cutting through stone' },
  63: { name_tamil: 'இடுக்கணழியாமை', name_english: 'Not Yielding to Adversity', illustration_theme: 'Palm tree bending in cyclone but not breaking, coastal Tamil Nadu storm, resilience in tempest' },
  64: { name_tamil: 'அமைச்சு', name_english: 'The Minister', illustration_theme: 'Ornate ministerial seal on document, royal ring, advisory scrolls, wise counsel instruments' },
  65: { name_tamil: 'சொல்வன்மை', name_english: 'Power of Speech', illustration_theme: 'Ornate speaking podium in palace court, decorated with carvings, voice amplifying architecture' },
  66: { name_tamil: 'வினைத்தூய்மை', name_english: 'Purity of Action', illustration_theme: 'Clean flowing mountain stream over smooth stones, crystal water, pure source, untainted action' },
  67: { name_tamil: 'வினைத்திட்பம்', name_english: 'Firmness in Action', illustration_theme: 'Hammer striking heated iron on anvil, sparks flying, forging strength, decisive craft' },
  68: { name_tamil: 'வினைசெயல்வகை', name_english: 'Method of Action', illustration_theme: 'Detailed loom with half-woven Kanchipuram silk, intricate pattern emerging, systematic creation' },
  69: { name_tamil: 'தூது', name_english: 'The Envoy', illustration_theme: 'Messenger pigeon with scroll, ancient travel route map, diplomatic pouch, bridge between kingdoms' },
  70: { name_tamil: 'மன்னரைச் சேர்ந்தொழுகல்', name_english: "Conduct in the King's Presence", illustration_theme: 'Palace courtyard with proper protocol layout, marked positions, formal arrangement' },
  71: { name_tamil: 'குறிப்பறிதல்', name_english: 'Reading Signs', illustration_theme: "Peacock feather eye pattern close-up, reading nature's signals, observation of subtle details" },
  72: { name_tamil: 'அவையறிதல்', name_english: 'Knowing the Assembly', illustration_theme: 'Grand durbar hall with tiered seating, parliamentary arrangement, ancient democratic space' },
  73: { name_tamil: 'அவையஞ்சாமை', name_english: 'Fearlessness in Assembly', illustration_theme: 'Single lamp in vast dark hall, unwavering flame, courage in darkness, standing firm alone' },
  74: { name_tamil: 'நாடு', name_english: 'The Country', illustration_theme: 'Aerial view of fertile Tamil Nadu landscape, rivers, paddy fields, temples dotting the horizon, abundance' },
  75: { name_tamil: 'அரண்', name_english: 'The Fortress', illustration_theme: 'Massive stone fort walls, moat with lotus, impenetrable defense, strategic architecture' },
  76: { name_tamil: 'பொருள்செயல்வகை', name_english: 'Earning Wealth', illustration_theme: 'Overflowing brass granary, golden rice harvest, prosperous storehouse, agricultural wealth' },
  77: { name_tamil: 'படைமாட்சி', name_english: 'Excellence of Army', illustration_theme: 'Row of decorated shields and spears in armory, organized military equipment, disciplined arrangement' },
  78: { name_tamil: 'படைச்செருக்கு', name_english: 'Military Pride', illustration_theme: 'Battle drum and war horn arrangement, ceremonial military items, pride without arrogance' },
  79: { name_tamil: 'நட்பு', name_english: 'Friendship', illustration_theme: 'Two trees grown intertwined, roots merged underground, mutual support, natural bond' },
  80: { name_tamil: 'நட்பாராய்தல்', name_english: 'Testing Friendship', illustration_theme: 'Gold being tested by touchstone, testing purity, fire assay, proving genuine quality' },
  81: { name_tamil: 'பழைமை', name_english: 'Old Friendship', illustration_theme: 'Ancient temple walls with centuries-old carvings still visible, enduring marks, time-tested bond' },
  82: { name_tamil: 'தீ நட்பு', name_english: 'Evil Friendship', illustration_theme: 'Beautiful but poisonous oleander flower, attractive danger, deceptive beauty in nature' },
  83: { name_tamil: 'கூடாநட்பு', name_english: 'False Friendship', illustration_theme: 'Mirage on hot road, illusory water, deceptive appearance, Tamil countryside heat shimmer' },
  84: { name_tamil: 'பேதைமை', name_english: 'Folly', illustration_theme: 'Boat with no oar drifting in river, directionless, rudderless vessel, wasted journey' },
  85: { name_tamil: 'புல்லறிவாண்மை', name_english: 'Unwise Partnership', illustration_theme: 'Broken wheel on abandoned cart, partnership that fails, dysfunctional machinery' },
  86: { name_tamil: 'இகல்', name_english: 'Enmity', illustration_theme: 'Two fighting roosters separated by fence, contained aggression, territorial conflict' },
  87: { name_tamil: 'பகைமாட்சி', name_english: 'Nobility of Enmity', illustration_theme: 'Two majestic lions facing each other at distance, respectful opposition, dignified rivalry' },
  88: { name_tamil: 'பகைத்திறம் தெரிதல்', name_english: 'Knowing the Enemy', illustration_theme: 'Detailed map with strategic markings, intelligence gathering, fortress layout study' },
  89: { name_tamil: 'உட்பகை', name_english: 'Internal Enemies', illustration_theme: 'Termites in wooden pillar, hidden destruction from within, unseen internal decay' },
  90: { name_tamil: 'பெரியாரைப் பிழையாமை', name_english: 'Not Offending the Great', illustration_theme: 'Small plant growing in shadow of great banyan, respectful coexistence, knowing one place' },
  91: { name_tamil: 'பெண்வழிச்சேறல்', name_english: "Submitting to Wife's Counsel", illustration_theme: 'Royal garden with hidden thorns, beautiful but yielding path, governance theme' },
  92: { name_tamil: 'வரைவின் மகளிர்', name_english: 'Courtesans', illustration_theme: 'Ornate jewelry on velvet without a wearer, empty adornments, attraction without substance' },
  93: { name_tamil: 'கள்ளுண்ணாமை', name_english: 'Abstaining from Wine', illustration_theme: 'Overturned goblet on ground, spilled dark liquid, broken vessel, rejection of intoxication' },
  94: { name_tamil: 'சூது', name_english: 'Gambling', illustration_theme: 'Scattered cowrie shells and dice on stone floor, game abandoned, pieces scattered' },
  95: { name_tamil: 'மருந்து', name_english: 'Medicine', illustration_theme: 'Traditional Tamil herbal medicine layout, mortar and pestle, neem leaves, turmeric root, healing herbs' },
  96: { name_tamil: 'குடிமை', name_english: 'Nobility of Birth', illustration_theme: 'Ancient family tree carved in stone, genealogy pillar, heritage inscriptions, lineage' },
  97: { name_tamil: 'மானம்', name_english: 'Honor', illustration_theme: 'Raised royal flag on temple flagpole, pride, upright standard, dignity' },
  98: { name_tamil: 'பெருமை', name_english: 'Greatness', illustration_theme: 'Mountain peak above cloud line, Western Ghats summit, above all else, elevation' },
  99: { name_tamil: 'சான்றாண்மை', name_english: 'Perfectness', illustration_theme: 'Perfect kolam pattern completed at dawn, mathematical precision, artistic perfection, complete beauty' },
  100: { name_tamil: 'பண்புடைமை', name_english: 'Courtesy', illustration_theme: 'Traditional welcome arrangement at house entrance, turmeric water, flowers, kolam, gracious reception' },
  101: { name_tamil: 'நன்றியில் செல்வம்', name_english: 'Wealth Without Beneficence', illustration_theme: 'Locked treasure chest in empty room, hoarded gold, unused abundance, imprisoned wealth' },
  102: { name_tamil: 'நாணுடைமை', name_english: 'Modesty', illustration_theme: 'Partially unfurled lotus bud, not fully open, gentle restraint, modest beauty' },
  103: { name_tamil: 'குடிசெயல்வகை', name_english: 'Raising the Family', illustration_theme: 'Strong foundation stones of traditional Tamil house being laid, building upward, family construction' },
  104: { name_tamil: 'உழவு', name_english: 'Agriculture', illustration_theme: 'Beautiful Tamil paddy field with terraced irrigation, golden rice ready for harvest' },
  105: { name_tamil: 'நல்குரவு', name_english: 'Poverty', illustration_theme: 'Single cracked earthen pot on bare floor, minimal existence, dignified poverty, simple emptiness' },
  106: { name_tamil: 'இரவு', name_english: 'Begging', illustration_theme: 'Empty brass bowl on temple steps, seeking alms, humble request, morning light on metal' },
  107: { name_tamil: 'இரவச்சம்', name_english: 'Dread of Begging', illustration_theme: 'Closed hand near empty bowl but pulling back, pride preventing request, dignity conflict' },
  108: { name_tamil: 'கயமை', name_english: 'Meanness', illustration_theme: 'Thorny cactus in barren land, unwelcoming, prickly existence, harsh and giving nothing' },
  109: { name_tamil: 'தகையணங்குறுத்தல்', name_english: "Beauty's Enchantment", illustration_theme: 'Moonlit jasmine garden, flowers glowing white in moonlight, enchanting fragrance visible as soft mist' },
  110: { name_tamil: 'குறிப்பறிதல்', name_english: "Reading Love's Signs", illustration_theme: 'Two lotus flowers leaning toward each other in pond, almost touching, subtle attraction, gentle gravity' },
  111: { name_tamil: 'புணர்ச்சி மகிழ்தல்', name_english: 'Joy of Union', illustration_theme: 'Intertwined jasmine and rose garland, fresh flowers bound together, union of fragrances, wedding garland' },
  112: { name_tamil: 'நலம்புனைந்துரைத்தல்', name_english: 'Praising Her Beauty', illustration_theme: 'Full moon reflected perfectly in still temple tank, beauty mirrored, silvery perfection, wonder' },
  113: { name_tamil: 'காதற்சிறப்புரைத்தல்', name_english: 'Declaration of Love', illustration_theme: 'Single red lotus among white ones, standing out, unique and devoted, unmistakable presence' },
  114: { name_tamil: 'நாணுத்துறவுரைத்தல்', name_english: 'Abandoning Modesty', illustration_theme: 'Fully bloomed lotus with all petals open, no hiding, complete openness, vulnerable beauty' },
  115: { name_tamil: 'அலரறிவுறுத்தல்', name_english: 'Rumours of Love', illustration_theme: 'Wind carrying flower petals across village, gossip spreading, scattered petals, whispered news' },
  116: { name_tamil: 'பிரிவாற்றாமை', name_english: 'Pangs of Separation', illustration_theme: 'Single wilted jasmine on empty pillow, faded flower, absence felt, lonely fragrance remaining' },
  117: { name_tamil: 'படர்மெலிந்திரங்கல்', name_english: 'Wasting Away', illustration_theme: 'Waning crescent moon over dark sea, diminishing light, thinning beauty, slow fade' },
  118: { name_tamil: 'கண்விதுப்பழிதல்', name_english: 'Eyes That Ache', illustration_theme: 'Raindrop on window glass, blurred garden beyond, tears obscuring beauty, longing gaze through water' },
  119: { name_tamil: 'பசப்புறுபருவரல்', name_english: 'Pallor of Grief', illustration_theme: 'Faded rangoli on stone floor, colors washed by rain, beauty eroded by sorrow, muted palette' },
  120: { name_tamil: 'தனிப்படர் மிகுதி', name_english: 'Solitary Grief', illustration_theme: 'Single swan on vast still lake, alone in beauty, serene isolation, elegant loneliness at twilight' },
  121: { name_tamil: 'நினைந்தவர் புலம்பல்', name_english: 'Yearning Memories', illustration_theme: 'Empty swing in courtyard with faded flower garland, memories of joy, gentle swaying in wind' },
  122: { name_tamil: 'கனவுநிலையுரைத்தல்', name_english: 'Dream Visions', illustration_theme: 'Misty moonlit garden with ethereal quality, dreamlike atmosphere, blurred edges, soft focus landscape' },
  123: { name_tamil: 'பொழுதுகண்டிரங்கல்', name_english: 'Grieving at Evening', illustration_theme: 'Dramatic Tamil Nadu sunset over ocean, evening loneliness, beautiful but melancholy dusk' },
  124: { name_tamil: 'உறுப்புநலன் அழிதல்', name_english: 'Wasting of Beauty', illustration_theme: 'Dried flower garland that was once fresh, beauty in decay, preserved memory of bloom' },
  125: { name_tamil: 'நெஞ்சொடுகிளத்தல்', name_english: 'Speaking to the Heart', illustration_theme: 'Single oil lamp flame with its reflection, talking to oneself, inner dialogue, intimate light' },
  126: { name_tamil: 'நிறையழிதல்', name_english: 'Loss of Reserve', illustration_theme: 'Overflowing temple tank during monsoon, water breaching banks, emotion beyond containment' },
  127: { name_tamil: 'அவர்வயின் விதும்பல்', name_english: 'Eager Longing', illustration_theme: 'Bird on branch at dawn looking toward horizon, yearning for arrival, anticipation at sunrise' },
  128: { name_tamil: 'குறிப்பறிவுறுத்தல்', name_english: 'Signs of Love Revealed', illustration_theme: 'Anklet bells on silk cloth, intimate adornment, secret revealed through sound, delicate signal' },
  129: { name_tamil: 'புணர்ச்சிவிதும்பல்', name_english: 'Longing for Reunion', illustration_theme: 'Two rivers approaching confluence point, about to merge, inevitable union, flowing together' },
  130: { name_tamil: 'நெஞ்சொடு புலத்தல்', name_english: 'Quarreling with Heart', illustration_theme: 'Torn flower garland being re-strung, mending what broken, inner conflict, repair in progress' },
  131: { name_tamil: 'புலவி', name_english: "Lovers' Quarrel", illustration_theme: 'Two peacocks facing away from each other on same branch, proud sulking, beautiful stubbornness' },
  132: { name_tamil: 'புலவி நுணுக்கம்', name_english: 'Subtlety of Quarrel', illustration_theme: 'Single jasmine petal fallen from garland, tiny grievance, small but noticed, delicate displeasure' },
  133: { name_tamil: 'ஊடலுவகை', name_english: 'Joy of Reconciliation', illustration_theme: 'Fresh jasmine garland being placed on reunited flowers, making up, renewed fragrance, dawn after storm' },
};

// ─── Section data ─────────────────────────────────────────────────────────────

const SECTIONS_DATA: Paal[] = [
  { id: 'aram', name_tamil: 'அறத்துப்பால்', name_english: 'Virtue', chapter_range: [1, 38], chapter_count: 38 },
  { id: 'porul', name_tamil: 'பொருட்பால்', name_english: 'Wealth', chapter_range: [39, 108], chapter_count: 70 },
  { id: 'inbam', name_tamil: 'காமத்துப்பால்', name_english: 'Love', chapter_range: [109, 133], chapter_count: 25 },
];

function chapterToSection(chapterId: number): 'aram' | 'porul' | 'inbam' {
  if (chapterId <= 38) return 'aram';
  if (chapterId <= 108) return 'porul';
  return 'inbam';
}

function chapterToKuralRange(chapterId: number): [number, number] {
  const start = (chapterId - 1) * 10 + 1;
  return [start, start + 9];
}

/** Extract English explanation from the full_meaning or MV commentary */
function buildExplanation(post: RawKuralPost): string {
  if (post.english_translation.length > 5) return post.english_translation;
  // For older posts, derive from MV commentary (already in Tamil - use as-is)
  if (post.full_meaning.length > 5) return post.full_meaning;
  return '';
}

/** Extract keywords from English content */
function extractKeywords(english: string, explanation: string): string[] {
  const text = `${english} ${explanation}`.toLowerCase();
  const stopWords = new Set([
    'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
    'of', 'with', 'by', 'from', 'is', 'are', 'was', 'were', 'be', 'been',
    'has', 'have', 'had', 'do', 'does', 'did', 'will', 'would', 'could',
    'should', 'may', 'might', 'shall', 'that', 'this', 'it', 'its', 'as',
    'he', 'she', 'they', 'we', 'who', 'what', 'which', 'all', 'not', 'no',
  ]);
  return [...new Set(
    text.split(/[^a-z]+/)
      .filter(w => w.length >= 4 && !stopWords.has(w))
      .slice(0, 15)
  )];
}

// ─── Fallback data for 3 missing kurals ───────────────────────────────────────
// Sourced from standard public-domain Thirukkural translations

const MISSING_KURALS: Record<number, Partial<RawKuralPost>> = {
  346: {
    kural_number: 346,
    tamil_line1: 'பற்றுக பற்றற்றான் பற்றினை அப்பற்றைப்',
    tamil_line2: 'பற்றுக பற்று விடற்கு.',
    transliteration: 'Patruka patratran patrinai appatrai\nPatruka patru vitarku.',
    english_translation: 'Cling to the one who clings to nothing; cling to that clinging in order to give up clinging.',
    mv_commentary: 'பற்றில்லாதவனை பற்றுக. அவனை பற்றுவதால் மற்ற பற்றுகளை விடுவது இயலும்.',
    classification: 'அறத்துப்பால், துறவறவியல், துறவு',
    chapter_name_tamil: 'துறவு',
    section_raw: '01 அறத்துப்பால்',
    athikaram_raw: 'Athikaaram_035',
  },
  477: {
    kural_number: 477,
    tamil_line1: 'தொடங்கற்க எவ்வினையும் எள்ளற்க முற்றும்',
    tamil_line2: 'இடங்கண்டு மேற்செயல் பாற்று.',
    transliteration: 'Todangarka evviniyum ellarrka muttrum\nIdanghandu merseyal parru.',
    english_translation: 'Undertake no work rashly; having begun, complete it well after finding the right place and opportunity.',
    mv_commentary: 'எந்த செயலையும் அலட்சியமாக ஆரம்பிக்காதே. ஆரம்பித்தால் முற்றும் இடம் அறிந்து முடி.',
    classification: 'பொருட்பால், அரசியல், வலியறிதல்',
    chapter_name_tamil: 'வலியறிதல்',
    section_raw: '02 பொருட்பால்',
    athikaram_raw: 'Athikaaram_048',
  },
  1164: {
    kural_number: 1164,
    tamil_line1: 'காமம் விடுஒன்றோ நாண்விடு நன்னெஞ்சே',
    tamil_line2: 'யானோ பொறேன்இவ் விரண்டு.',
    transliteration: 'Kaamam vidu ondro nan vidu nanneche\nYaano poren iv virandu.',
    english_translation: 'O good heart, give up either love or shame; I cannot bear both of these together.',
    mv_commentary: 'நல்ல மனமே, காமத்தை விடு, அல்லது நாணத்தை விடு. இந்த இரண்டையும் பொறுக்க என்னால் முடியவில்லை.',
    classification: 'காமத்துப்பால், கற்பியல், நிறையழிதல்',
    chapter_name_tamil: 'நிறையழிதல்',
    section_raw: '03 காமத்துப்பால்',
    athikaram_raw: 'Athikaaram_117',
  },
};

// ─── Main ─────────────────────────────────────────────────────────────────────

// ─── Validation ──────────────────────────────────────────────────────────────

/**
 * Validate the committed data files without rebuilding them.
 *
 * `main()` rebuilds from `data/raw/blog-posts.json`, which is not committed, so
 * it can never run in CI — which is why the workflow step that called it needed
 * `continue-on-error`. This mode checks what is actually in the repository,
 * which is the thing that ships.
 *
 * Structural problems fail the build: wrong counts, missing ids, dangling
 * references, absent Tamil. Content gaps are reported but do not fail unless
 * `--strict` is passed, because the corpus is still being filled in and a gate
 * that is red on day one gets switched off rather than fixed.
 */
export function validateOnly(strict = false): void {
  console.log('🔍 Validating committed data files...\n');

  const kurals: Kural[] = JSON.parse(readFileSync(join(DATA_DIR, 'kurals.json'), 'utf-8'));
  const chapters: Adhikaram[] = JSON.parse(readFileSync(join(DATA_DIR, 'chapters.json'), 'utf-8'));
  const sections: Paal[] = JSON.parse(readFileSync(join(DATA_DIR, 'sections.json'), 'utf-8'));

  const errors: string[] = [];
  const warnings: string[] = [];

  // ─── Counts ────────────────────────────────────────────────────────────────
  if (kurals.length !== 1330) errors.push(`expected 1330 kurals, found ${kurals.length}`);
  if (chapters.length !== 133) errors.push(`expected 133 chapters, found ${chapters.length}`);
  if (sections.length !== 3) errors.push(`expected 3 sections, found ${sections.length}`);

  // ─── Ids are 1..1330, contiguous, no duplicates ────────────────────────────
  const ids = new Set(kurals.map(k => k.id));
  if (ids.size !== kurals.length) errors.push('duplicate kural ids');
  const missing: number[] = [];
  for (let i = 1; i <= 1330; i++) if (!ids.has(i)) missing.push(i);
  if (missing.length) {
    const shown = missing.slice(0, 10).join(', ');
    errors.push(`missing kural ids: ${shown}${missing.length > 10 ? ` (+${missing.length - 10} more)` : ''}`);
  }

  // ─── Every adhikaram holds exactly ten kurals, inside its declared range ───
  const byChapter = new Map<number, Kural[]>();
  for (const k of kurals) {
    if (!byChapter.has(k.chapter_id)) byChapter.set(k.chapter_id, []);
    byChapter.get(k.chapter_id)!.push(k);
  }
  for (const chapter of chapters) {
    const members = byChapter.get(chapter.id) ?? [];
    if (members.length !== 10) {
      errors.push(`chapter ${chapter.id} (${chapter.name_english}) has ${members.length} kurals, expected 10`);
      continue;
    }
    const [from, to] = chapter.kural_range;
    const outside = members.filter(k => k.id < from || k.id > to);
    if (outside.length) {
      errors.push(`chapter ${chapter.id} declares ${from}-${to} but contains ${outside.map(k => k.id).join(', ')}`);
    }
  }

  // ─── Referential integrity ─────────────────────────────────────────────────
  const chapterIds = new Set(chapters.map(c => c.id));
  const sectionIds = new Set(sections.map(s => s.id));
  for (const k of kurals) {
    if (!chapterIds.has(k.chapter_id)) errors.push(`kural ${k.id} references unknown chapter ${k.chapter_id}`);
    if (!sectionIds.has(k.section)) errors.push(`kural ${k.id} has unknown section '${k.section}'`);
    if (k.kural_number < 1 || k.kural_number > 10) {
      errors.push(`kural ${k.id} has kural_number ${k.kural_number}, expected 1-10`);
    }
    if (!k.tamil?.trim()) errors.push(`kural ${k.id} has no Tamil text`);
  }

  // ─── The Tamil must actually be Tamil ──────────────────────────────────────
  // Mojibake or a latin-1 round trip leaves the field non-empty and the counts
  // correct, so every check above would pass while the text was ruined.
  const tamilBlock = /[\u0B80-\u0BFF]/;
  const notTamil = kurals.filter(k => !tamilBlock.test(k.tamil ?? ''));
  if (notTamil.length) {
    errors.push(`${notTamil.length} kurals contain no Tamil characters (ids: ${notTamil.slice(0, 5).map(k => k.id).join(', ')})`);
  }

  // ─── Content coverage ──────────────────────────────────────────────────────
  const coverage = (field: keyof Kural) =>
    kurals.filter(k => String(k[field] ?? '').trim()).length;

  const fields: Array<[keyof Kural, string]> = [
    ['tamil', 'Tamil'],
    ['english', 'English translation'],
    ['transliteration', 'transliteration'],
    ['explanation', 'explanation'],
    ['mv_explanation', 'MV commentary'],
  ];

  console.log('   coverage');
  for (const [field, label] of fields) {
    const have = coverage(field);
    const pct = Math.round((have / kurals.length) * 100);
    console.log(`     ${label.padEnd(22)} ${String(have).padStart(4)}/${kurals.length}  ${String(pct).padStart(3)}%`);
    if (pct < 100) warnings.push(`${label}: ${kurals.length - have} missing (${100 - pct}%)`);
  }
  console.log('');

  // ─── Report ────────────────────────────────────────────────────────────────
  if (warnings.length) {
    console.warn(`⚠️  ${warnings.length} content gap${warnings.length === 1 ? '' : 's'}:`);
    for (const w of warnings) console.warn(`   • ${w}`);
    console.warn('');
  }

  if (errors.length) {
    console.error(`❌ ${errors.length} structural problem${errors.length === 1 ? '' : 's'}:\n`);
    for (const e of errors.slice(0, 25)) console.error(`   • ${e}`);
    if (errors.length > 25) console.error(`   … and ${errors.length - 25} more`);
    process.exit(1);
  }

  console.log(`✅ ${kurals.length} kurals, ${chapters.length} chapters, ${sections.length} sections`);
  console.log('✅ ids contiguous, every chapter holds ten, all references resolve');
  console.log('✅ Tamil present and inside the Tamil Unicode block');

  if (strict && warnings.length) {
    console.error('\n❌ --strict: content gaps treated as failures');
    process.exit(1);
  }
}

function main() {
  console.log('🏗️  Building database from scraped posts...\n');

  // Load raw scraped data
  const rawPath = join(DATA_DIR, 'raw', 'blog-posts.json');
  const rawPosts: RawKuralPost[] = JSON.parse(readFileSync(rawPath, 'utf-8'));
  console.log(`📂 Loaded ${rawPosts.length} raw posts`);

  // Build lookup map
  const postByKural = new Map<number, RawKuralPost>();
  for (const post of rawPosts) {
    postByKural.set(post.kural_number, post);
  }

  // Fill in the 3 missing kurals
  for (const [kuralNum, data] of Object.entries(MISSING_KURALS)) {
    const n = parseInt(kuralNum);
    if (!postByKural.has(n)) {
      console.log(`   📝 Using fallback data for kural ${n}`);
      postByKural.set(n, {
        kural_number: n,
        title: `Kural ${n}`,
        published: '',
        url: '',
        categories: [],
        section_raw: data.section_raw ?? '',
        athikaram_raw: data.athikaram_raw ?? '',
        chapter_name_tamil: data.chapter_name_tamil ?? '',
        tamil_line1: data.tamil_line1 ?? '',
        tamil_line2: data.tamil_line2 ?? '',
        classification: data.classification ?? '',
        transliteration: data.transliteration ?? '',
        english_translation: data.english_translation ?? '',
        mv_commentary: data.mv_commentary ?? '',
        parimelazhagar: '',
        salamon: '',
        full_meaning: '',
        post_format: 'older',
        raw_html_length: 0,
      });
    }
  }

  // ─── Build kurals.json ─────────────────────────────────────────────────────
  console.log('\n📝 Building kurals.json...');
  const kurals: Kural[] = [];
  const issues: string[] = [];

  for (let id = 1; id <= 1330; id++) {
    const post = postByKural.get(id);
    if (!post) {
      issues.push(`Missing kural ${id}`);
      continue;
    }

    const chapterId = Math.ceil(id / 10);
    const kuralNumInChapter = ((id - 1) % 10) + 1;
    const section = chapterToSection(chapterId);

    // Build Tamil text — normalize Unicode to NFC
    const line1 = post.tamil_line1.normalize('NFC').trim();
    const line2 = post.tamil_line2.normalize('NFC').trim();
    const tamil = line1 && line2 ? `${line1}\n${line2}` : line1 || line2;

    if (!tamil) issues.push(`Kural ${id}: empty Tamil text`);

    const english = post.english_translation.normalize('NFC').trim();
    const explanation = buildExplanation(post);
    const mvExplanation = post.mv_commentary.normalize('NFC').trim();
    const transliteration = post.transliteration.trim();

    kurals.push({
      id,
      tamil,
      transliteration,
      english,
      explanation,
      mv_explanation: mvExplanation,
      chapter_id: chapterId,
      section,
      kural_number: kuralNumInChapter,
      keywords: extractKeywords(english, explanation),
    });
  }

  // ─── Build chapters.json ───────────────────────────────────────────────────
  console.log('📝 Building chapters.json...');
  const chapters: Adhikaram[] = [];

  for (let id = 1; id <= 133; id++) {
    const meta = CHAPTER_DATA[id];
    if (!meta) {
      issues.push(`Missing chapter metadata for chapter ${id}`);
      continue;
    }
    const section = chapterToSection(id);
    const [start, end] = chapterToKuralRange(id);
    const paddedId = String(id).padStart(3, '0');
    const slug = meta.name_english.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '');

    chapters.push({
      id,
      name_tamil: meta.name_tamil.normalize('NFC'),
      name_english: meta.name_english,
      section,
      description: `${meta.name_english}: Kurals ${start}–${end} from the ${section} (${SECTIONS_DATA.find(s => s.id === section)?.name_english}) section.`,
      illustration_url: `/images/chapters/${paddedId}.webp`,
      illustration_theme: meta.illustration_theme,
      kural_range: [start, end],
    });
  }

  // ─── Validation ────────────────────────────────────────────────────────────
  console.log('\n🔍 Validating...');

  // Check counts
  if (kurals.length !== 1330) issues.push(`Expected 1330 kurals, got ${kurals.length}`);
  if (chapters.length !== 133) issues.push(`Expected 133 chapters, got ${chapters.length}`);

  // Check all IDs 1–1330 present
  const kuralIds = new Set(kurals.map(k => k.id));
  for (let i = 1; i <= 1330; i++) {
    if (!kuralIds.has(i)) issues.push(`Missing kural ID: ${i}`);
  }

  // Check chapter-kural counts and ranges
  for (const ch of chapters) {
    const chKurals = kurals.filter(k => k.chapter_id === ch.id);
    if (chKurals.length !== 10) {
      issues.push(`Chapter ${ch.id} has ${chKurals.length} kurals (expected 10)`);
    }
    const expectedStart = (ch.id - 1) * 10 + 1;
    if (ch.kural_range[0] !== expectedStart) {
      issues.push(`Chapter ${ch.id} kural_range start: got ${ch.kural_range[0]}, expected ${expectedStart}`);
    }
  }

  // Check kural positions within chapters
  for (const k of kurals) {
    const expectedNum = ((k.id - 1) % 10) + 1;
    if (k.kural_number !== expectedNum) {
      issues.push(`Kural ${k.id}: kural_number ${k.kural_number}, expected ${expectedNum}`);
    }
  }

  // Stats
  const withTamil = kurals.filter(k => k.tamil.length > 5).length;
  const withEng = kurals.filter(k => k.english.length > 5).length;
  const withTrans = kurals.filter(k => k.transliteration.length > 5).length;
  const withMV = kurals.filter(k => k.mv_explanation.length > 5).length;

  console.log(`   Kurals with Tamil verse:      ${withTamil}/1330`);
  console.log(`   Kurals with English:          ${withEng}/1330`);
  console.log(`   Kurals with transliteration:  ${withTrans}/1330`);
  console.log(`   Kurals with MV commentary:    ${withMV}/1330`);

  if (issues.length > 0) {
    console.log(`\n⚠️  Issues found (${issues.length}):`);
    issues.slice(0, 20).forEach(i => console.log(`   - ${i}`));
    if (issues.length > 20) console.log(`   ... and ${issues.length - 20} more`);
  } else {
    console.log('\n✅ All validations passed!');
  }

  // ─── Write output ──────────────────────────────────────────────────────────
  const kuralsPath = join(DATA_DIR, 'kurals.json');
  const chaptersPath = join(DATA_DIR, 'chapters.json');
  const sectionsPath = join(DATA_DIR, 'sections.json');

  writeFileSync(kuralsPath, JSON.stringify(kurals, null, 2), 'utf-8');
  writeFileSync(chaptersPath, JSON.stringify(chapters, null, 2), 'utf-8');
  writeFileSync(sectionsPath, JSON.stringify(SECTIONS_DATA, null, 2), 'utf-8');

  console.log(`\n💾 Wrote:`);
  console.log(`   ${kuralsPath} (${kurals.length} kurals)`);
  console.log(`   ${chaptersPath} (${chapters.length} chapters)`);
  console.log(`   ${sectionsPath} (${SECTIONS_DATA.length} sections)`);

  // Show sample kural
  const sample = kurals[0];
  console.log(`\n🔎 Sample kural #1:`);
  console.log(`   Tamil:     ${sample.tamil.split('\n')[0]}`);
  console.log(`   English:   ${sample.english.slice(0, 80)}`);
  console.log(`   Chapter:   ${sample.chapter_id} (${chapters.find(c => c.id === 1)?.name_english})`);
  console.log(`   Section:   ${sample.section}`);
}

if (process.argv.includes('--validate-only')) {
  validateOnly(process.argv.includes('--strict'));
} else {
  main();
}
