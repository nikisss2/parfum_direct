import type { CatalogProduct } from './catalogStore.js';
import { resolveProductImage } from './imageResolver.js';
import { findExactNotesRule } from './notesData.js';

export type CollectionSlug =
  | 'winter'
  | 'evening'
  | 'gourmand'
  | 'cozy'
  | 'sillage'
  | 'office'
  | 'summer';

export interface CollectionMeta {
  slug: CollectionSlug;
  id: CollectionSlug;
  title: string;
  shortTitle: string;
  badge: string;
  description: string;
  notesPill: string[];
}

export interface CollectionSummary extends CollectionMeta {
  count: number;
  withPhotoCount: number;
  previewImages: string[];
}

interface CuratedRule {
  brands?: string[];
  models: string[];
  exclude?: string[];
  score?: number;
}

interface CollectionConfig extends CollectionMeta {
  signatureHeroes?: CuratedRule[];
  curated: CuratedRule[];
  analogTargets?: string[];
  authenticNotesStrong: string[];
  authenticNotesSupport: string[];
  nameKeywordsStrong: RegExp[];
  nameKeywordsSupport?: RegExp[];
  excludeNameRe: RegExp;
  excludeNotesRe?: RegExp;
  minAuthenticNoteMatches?: number;
  includeHitsWithNotes?: boolean;
}

const SLUG_ALIASES: Record<string, CollectionSlug> = {
  winter: 'winter',
  'winter-hits': 'winter',
  winter_hits: 'winter',
  winterhits: 'winter',
  evening: 'evening',
  gourmand: 'gourmand',
  cozy: 'cozy',
  sillage: 'sillage',
  office: 'office',
  summer: 'summer',
};

const NON_BOTTLE_RE =
  /(?:>|набор|discovery\s*set|\bset\b|дезодорант|спрей\s+(?:для|д\/)|дымка\s+(?:для|д\/)|вуаль\s+(?:для|д\/)|hair\s*mist|body\s*mist|body\s*spray|(?:^|\s)мист(?=\s|$)|лосьон|гель(?:[- ]|$)|мыло|(?:^|\s)крем(?:\s|$)|крем\s+(?:для|д\/)|масло\s+(?:для|д\/)|молочко|скраб|свеч[аиуе]?|диффузор|ароматизатор|шампун|кондиционер|бальзам|сыворотк|маск[аиу]\s+(?:для|д\/)|укладк|помад|тушь|пудр|румян|тени|футляр|атомайзер|(?:^|\s)пакет(?=\s|$)|sampler|карандаш|лак\s+(?:для|д\/)|после\s+бритья|after\s*shave|\basl\b|для\s+бороды|для\s+волос|д\/волос|для\s+тела|д\/тела|для\s+лица|д\/лица|для\s+рук|д\/рук|для\s+ног|д\/ног|для\s+душа|д\/душа|для\s+глаз|д\/глаз|для\s+губ|д\/губ|для\s+век|для\s+бровей|для\s+ресниц|термозащит|восстанавливающ|разглаживающ|питательн\w*\s+стик|тоник\s|пилинг|эмульс|флюид|пенк[аи]\s|мусс(?:\s|$)|праймер|консилер|бронзер|автозагар|\bspf\b|\d+\s*\+\s*$|\d+\s*\+\s*\d+|запаск|refill|рефил|миниатюр|shimmer|body\s*oil|hand\s*cream|shower\s*gel|soap)/i;

const JUNK_COLLECTION_BRAND_RE =
  /^(?:ограниченное|barbershop|распродажа|акция|уценка|пробник|специальные|расходные|другое)$/i;

const PERFUME_FORMAT_RE =
  /(?:парфюмерн|туалетн|духи|одеколон|parfum|extrait|\bedp\b|\bedt\b|\bedc\b|cologne|отливант|маслян|eau\s+de)/i;

const DECANT_RE = /(?:^|\s)(?:отливант|пробник|распив)(?=\s|$)/i;

const FRESH_EXCLUDE_RE =
  /\b(?:aqua|acqua|fresh|fraiche|fraîche|light\s+blue|cologne|summer|sport|ice|iced|water|marine|ocean|breeze|cool\s+water|splash|citron|lemon|lime|neroli|green\s+tea|white\s+tea|bamboo|eau\s+vive|eau\s+legere|eau\s+tendre|eau\s+fraiche|eau\s+forte|eau\s+givree|beach|surf|dive|sun\s+song|afternoon\s+swim|pacific\s+chill|imagination|megamare|wood\s+sage|silver\s+mountain|turquoise|azure|energy|l\s*eau\s+par|un\s+jardin|aqua\s+allegoria|soleil\s+blanc|mandarino\s+di|fico\s+di|bergamotto|arancia|mirto|nerolia|pamplelune|herba\s+fresca|pouring\s+rain|sailing\s+day|under\s+the\s+lemon|virgin\s+island|millesime\s+imperial|greenley|sedley|percival|perseus|vibrato|torino\s*21|wulong|cologne\s+352|lazy\s+sunday|bubble\s+bath)\b|свежест|цитрус|акватик|морск/i;

const HEAVY_EXCLUDE_FOR_FRESH_RE =
  /\b(?:oud|aoud|tobacco|tabac|leather|cuir|incense|encens|smoke|smoky|fireplace|interlude|black\s+afgano|red\s+tobacco|khamrah|angels?\s*share|lost\s+cherry|hypnotic\s+poison|black\s+opium|dark\s+vanilla|vanilla\s+cake|chocolate\s+greedy|arabians?\s+tonka|side\s+effect|grand\s+soir|baccarat\s+rouge|laudano\s+nero|terroni|boccanera|cuoium|althair|liquid\s+brun|royal\s+blend|sauvage\s+elixir|bottled\s+elixir|le\s+male\s+elixir|stronger\s+with\s+you|spicebomb|man\s+in\s+black|halfeti|babycat|tuxedo|carlisle|herod|oajan|naxos|italica|lira|bianco\s+latte|blanche\s+bete|eclaire|nebras|shaghaf\s+oud|chergui|ambre\s+sultan|musc\s+ravageur|portrait\s+of\s+a\s+lady|velvet\s+tonka|gris\s+charnel|patchouli\s+imperial|amber\s+oud\s+tobacco|myrrh|benzoin|praline|caramel|tiramisu|cinnamon|boozy|rum|cognac|bourbon|whisky|cacao|choco)\b|табак|кожа|ладан|дым|карамел|шоколад|коньяк|ром|вишн/i;

function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[ïîìí]/g, 'i')
    .replace(/[éèêë]/g, 'e')
    .replace(/[áàâä]/g, 'a')
    .replace(/[óòôö]/g, 'o')
    .replace(/[úùûü]/g, 'u')
    .replace(/[ç]/g, 'c')
    .replace(/['’`]/g, '')
    .replace(/[^a-zа-я0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function canonicalBrandForDedupe(brand: string): string {
  const b = norm(brand);
  if (b.includes('armani')) return 'giorgio armani';
  if (b === 'marly' || b.includes('parfums de marly')) return 'parfums de marly';
  if (b.includes('margiela')) return 'maison martin margiela';
  if (b.includes('dior')) return 'dior';
  if (b.includes('kilian')) return 'kilian';
  if (b.includes('bdk')) return 'bdk parfums';
  if (b.includes('giardini')) return 'giardini di toscana';
  if (b.includes('liquides imaginaires')) return 'liquides imaginaires';
  if (b.includes('yves saint laurent') || b === 'ysl') return 'yves saint laurent';
  if (b.includes('dolce') || b === 'd g') return 'dolce gabbana';
  if (b.includes('rabanne')) return 'rabanne';
  if (b.includes('boss')) return 'hugo boss';
  if (b.includes('kurkdjian')) return 'maison francis kurkdjian';
  if (b.includes('initio')) return 'initio';
  if (b.includes('lattafa')) return 'lattafa';
  if (b.includes('barrois')) return 'marc antoine barrois';
  if (b.includes('xerjoff') || b.includes('casamorati')) return 'xerjoff';
  if (b.includes('bvlgari') || b.includes('bulgari')) return 'bvlgari';
  if (b.includes('gaultier')) return 'jean paul gaultier';
  if (b.includes('viktor')) return 'viktor rolf';
  if (b.includes('penhaligon')) return 'penhaligons';
  if (b.includes('roja')) return 'roja dove';
  if (b.includes('haramain')) return 'al haramain';
  if (b.includes('memo')) return 'memo paris';
  if (b.includes('vilhelm')) return 'vilhelm parfumerie';
  if (b.includes('zielinski')) return 'zielinski rozen';
  if (b.includes('haute fragrance') || b === 'hfc') return 'haute fragrance company';
  if (b.includes('stephane humbert')) return 'stephane humbert lucas';
  return b;
}

function canonicalModelKey(p: CatalogProduct): string {
  const b = canonicalBrandForDedupe(p.brand || '');
  let m = norm(p.name || '');
  // Strip leading brand words from model name
  for (const bw of b.split(' ')) {
    if (bw.length >= 2 && m.startsWith(bw + ' ')) {
      m = m.slice(bw.length + 1).trim();
    }
  }
  // Strip repeated brand tokens like "m f kurkdjian", "christian dior", "emporio armani", "marly", "parfums bdk"
  m = ` ${m} `
    .replace(
      /(?<= )(?:m f kurkdjian|maison francis kurkdjian|christian dior|giorgio armani|emporio armani|parfums de marly|marly|parfums bdk|bdk parfums|maison martin margiela|maison margiela|giardini di toscana|les liquides imaginaires|liquides imaginaires|lattafa perfumes|initio parfums prives|yves saint laurent|dolce and gabbana|dolce gabbana|jean paul gaultier|hugo boss|paco rabanne|tiziana terenzi|marc antoine barrois|haute fragrance company|essential parfums|escentric molecules|attar collection|french avenue|fragrance world|maison alhambra|al haramain|swiss arabian|vilhelm parfumerie|memo paris|van cleef arpels|frederic malle|roja dove|stephane humbert lucas|zielinski and rozen|zielinski rozen|tom ford|by kilian|kilian)(?= )/g,
      ' '
    )
    .replace(
      /(?<= )(?:парфюмерная вода|туалетная вода|туалетные духи|масляные духи|экстракт духов|мужской|женский|унисекс|духи|одеколон|отливант|тестер|пробник|распив|edp|edt|edc|men|women|man|woman|unisex|pour homme|pour femme|old design|new design|limited edition|limited|collector|edition|replica|paris|parfums|perfumes|eau de parfum|eau de toilette|extrait de parfum)(?= )/g,
      ' '
    )
    .replace(/(?<= )\d+\s*(?:мл|ml|г|g)(?= )/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return `${b}|||${m}`;
}

function containsPhrase(hayPadded: string, phraseNorm: string): boolean {
  return hayPadded.includes(` ${phraseNorm} `);
}

const WINTER_CURATED: CuratedRule[] = [
  // Tom Ford
  { brands: ['tom ford'], models: ['lost cherry', 'tobacco vanille', 'noir extreme', 'ombre leather', 'vanille fatale', 'bitter peach', 'cherry smoke', 'ebene fume', 'fucking fabulous', 'noir de noir', 'tuscan leather', 'oud wood', 'black orchid', 'velvet orchid', 'myrrhe mystere', 'cafe rose', 'electric cherry', 'amber intrigue', 'santal blush', 'tobacco oud'], score: 500 },
  // Kilian
  { brands: ['kilian'], models: ['angels share', 'angel share', 'black phantom', 'love dont be shy', 'love by kilian', 'smoking hot', 'apple brandy', 'intoxicated', 'princess', 'rolling in love', 'back to black', 'straight to heaven', 'old fashioned', 'sacred wood', 'good girl gone bad extreme', 'born to be unforgettable', 'dark lord', 'fiery', 'amber oud'], score: 500 },
  // Parfums de Marly
  { brands: ['marly'], models: ['althair', 'layton', 'herod', 'oajan', 'haltane', 'carlisle', 'pegasus', 'delina exclusif', 'oriana', 'kalan', 'habdan', 'godolphin', 'kuhuyan', 'safanad', 'cassili', 'athalia'], score: 495 },
  // MFK
  { brands: ['kurkdjian'], models: ['baccarat rouge 540', 'grand soir', 'oud satin mood', 'oud silk mood', 'oud cashmere mood', 'gentle fluidity gold', 'absolue pour le soir', 'amyris homme extrait'], score: 495 },
  // Initio
  { brands: ['initio'], models: ['side effect', 'oud for greatness', 'rehab', 'absolute aphrodisiac', 'narcotic delight', 'psychedelic love', 'blessed baraka', 'atomic rose', 'paragon', 'high frequency', 'oud for happiness', 'addictive vibration', 'magnetic blend'], score: 490 },
  // Xerjoff / Casamorati
  { brands: ['xerjoff', 'casamorati'], models: ['naxos', 'alexandria ii', 'alexandria 2', 'italica', 'lira', 'bouquet ideale', 'starlight', 'monkey special', 'erba gold', 'la capitale', 'dolce amalfi', 'golden dallah', 'ivory route', 'symphonium', 'richwood', 'dama bianca', 'gran ballo', 'more than words', 'fatal charme', '40 knots', 'don', 'commandante', 'zafar', 'al khat'], score: 490 },
  // Lattafa
  { brands: ['lattafa'], models: ['khamrah', 'asad', 'eclaire', 'nebras', 'yara', 'badee al oud', 'oud for glory', 'amethyst', 'honor glory', 'sublime', 'teriaq', 'raghba', 'ameer al oudh', 'her confession', 'his confession', 'vintage radio', 'maahir black', 'eternal oud', 'angham', 'mashrabya', 'kingdom', 'al nashama', 'ramz gold', 'ajayeb dubai', 'art of arabia iii', 'qaed al fursan', 'velvet oud', 'qaa ed', 'khamrah qahwa', 'khamrah dukhan', 'asad bourbon'], exclude: ['yara tous', 'zanzibar'], score: 485 },
  // French Avenue / Fragrance World / Maison Alhambra / Zimaya
  { brands: ['french avenue', 'fragrance world', 'alhambra', 'zimaya'], models: ['liquid brun', 'royal blend', 'spectre ghost', 'spectre wraith', 'after effect', 'caramel cascade', 'rifaaqat', 'blonde empire', 'amber empire', 'cocoa morado', 'fierte', 'veneno', 'zenith tobacco', 'zenith vanilla', 'zenith santal', 'eclair affair', 'luscious', 'cafe n cream', 'tabac n coke', 'creme of clouds', 'opus magnum', 'miraj absolu', 'glorious oud', 'azzure aoud', 'colosseum', 'varakh gold', 'kismet angel', 'kismet magic', 'tobacco touch', 'lovely cherie', 'fabulo intense', 'hercules', 'amber leather', 'baroque rouge', 'exclusif tabac', 'cocktail intense', 'sharaf blend', 'tiramisu caramel', 'tiramisu coco', 'choco musk', 'vanilla'], score: 480 },
  // Dior
  { brands: ['dior'], models: ['sauvage elixir', 'homme intense', 'homme parfum', 'hypnotic poison', 'poison girl', 'addict', 'tobacolor', 'ambre nuit', 'feve delicieuse', 'vanilla diorama', 'oud ispahan', 'patchouli imperial', 'gris dior', 'fahrenheit parfum', 'fahrenheit le parfum', 'pure poison', 'midnight poison', 'dior addict'], exclude: ['eau fraiche', 'cologne', 'sport', 'eau forte'], score: 485 },
  // YSL
  { brands: ['yves saint laurent', 'ysl'], models: ['libre intense', 'libre le parfum', 'libre vanille', 'black opium', 'babycat', 'tuxedo', 'la nuit de l homme', 'la nuit de lhomme', 'manifesto', 'cinema', 'opium', 'm7', 'y le parfum', 'y elixir', 'myslf le parfum', 'libre absolu'], exclude: ['eau fraiche', 'l eau'], score: 480 },
  // Armani
  { brands: ['armani'], models: ['stronger with you', 'code parfum', 'code profumo', 'code absolu', 'si intense', 'si passione', 'rouge malachite', 'myrrhe imperiale', 'ambre eccentrico', 'magenta tanzanite', 'indigo tanzanite', 'oud royal', 'cuir noir', 'vert malachite', 'noir kogane'], score: 480 },
  // Guerlain
  { brands: ['guerlain'], models: ['spiritueuse double vanille', 'tobacco honey', 'angelique noire', 'tonka imperiale', 'tonka sarrapia', 'cuir beluga', 'feve gourmande', 'gourmand coquin', 'shalimar', 'l homme ideal', 'lhomme ideal', 'mon guerlain intense', 'mon guerlain', 'la petite robe noire', 'habit rouge parfum', 'santal royal', 'bois d armenie', 'insolence', 'samsara', 'patchouli ardent', 'oud essentiel', 'cuir intense', 'epices exquises', 'neroli outrenoir'], exclude: ['cologne', 'sport', 'cool', 'aqua allegoria'], score: 480 },
  // Jean Paul Gaultier
  { brands: ['gaultier'], models: ['le male elixir', 'le male le parfum', 'ultra male', 'scandal', 'la belle', 'divine le parfum', 'le male essence'], exclude: ['eau fraiche', 'paradise garden', 'so scandal'], score: 475 },
  // Hugo Boss
  { brands: ['boss'], models: ['bottled elixir', 'bottled absolu', 'bottled parfum', 'bottled intense', 'bottled oud', 'bottled night', 'the scent magnetic', 'the scent le parfum', 'the scent elixir', 'the scent absolute', 'the scent private accord', 'the scent intense'], score: 470 },
  // Rabanne
  { brands: ['rabanne'], models: ['1 million elixir', '1 million royal', '1 million parfum', '1 million prive', '1 million lucky', '1 million golden oud', '1 million oud', 'one million elixir', 'one million parfum', 'phantom parfum', 'phantom intense', 'fame parfum', 'fame intense', 'fame', 'olympea intense', 'olympea legend', 'olympea elixir', 'pure xs', 'black xs', 'invictus victory', 'lady million royal', 'lady million empire'], score: 470 },
  // Mancera
  { brands: ['mancera'], models: ['red tobacco', 'instant crush', 'amore caffe', 'roses vanille', 'tonka cola', 'choco violet', 'black vanilla', 'velvet vanilla', 'aoud vanille', 'hindu kush', 'saharian wind', 'wild cherry', 'royal vanilla', 'aoud exclusif', 'gold intensitive', 'black gold', 'kumkat wood', 'aoud cafe', 'juicy flowers'], score: 475 },
  // Montale
  { brands: ['montale'], models: ['intense cafe', 'chocolate greedy', 'arabians tonka', 'honey aoud', 'vanilla cake', 'sweet vanilla', 'vanilla extasy', 'vanille absolu', 'dark vanilla', 'black aoud', 'oud tobacco', 'sensual instinct', 'mukhallat', 'crazy in love', 'starry nights', 'sweet oriental dream', 'red vetiver', 'rendez vous', 'bakhoor', 'oudmazing', 'amber musk', 'dark aoud', 'aoud leather', 'oud dream', 'vanilla'], score: 475 },
  // Amouage
  { brands: ['amouage'], models: ['guidance', 'interlude', 'jubilation', 'royal tobacco', 'material', 'crimson rocks', 'overture', 'epic', 'memoir', 'boundless', 'purpose', 'rose incense', 'king blue', 'sunshine', 'love tuberose', 'blossom love', 'imitation', 'lineage', 'portrayal', 'myths', 'lyric', 'opus', 'figment'], score: 480 },
  // Maison Margiela
  { brands: ['margiela'], models: ['by the fireplace', 'jazz club', 'coffee break', 'autumn vibes', 'whispers in the library', 'afternoon delight', 'soul of the forest', 'across sands'], score: 475 },
  // Nishane
  { brands: ['nishane'], models: ['ani', 'hundred silent ways', 'fan your flames', 'hacivat oud', 'nefs', 'shem', 'papilefiko', 'favonius', 'kredo', 'mana', 'sultan vetiver', 'suede et safran', 'tempfluo', 'tuberosa', 'zafferano'], score: 475 },
  // Carolina Herrera
  { brands: ['carolina herrera'], models: ['good girl', 'bad boy extreme', 'bad boy le parfum', 'bad boy cobalt elixir', 'ch men prive', 'burning rose', 'mystery tobacco', 'saffron lazuli', 'amber desire', 'gold myrrh', 'nightfall patchouli', 'sandal ruby', 'true oud'], exclude: ['eau fraiche', 'aqua'], score: 470 },
  // Givenchy
  { brands: ['givenchy'], models: ['gentleman reserve privee', 'gentleman boisee', 'gentleman eau de parfum', 'gentleman society extreme', 'gentleman society ambree', 'l interdit rouge', 'linterdit rouge', 'l interdit intense', 'linterdit intense', 'l interdit absolu', 'linterdit absolu', 'pi', 'ange ou demon', 'irresistible velvet', 'hot couture', 'organza', 'garcon manque', 'enfys'], score: 470 },
  // Versace
  { brands: ['versace'], models: ['eros flame', 'crystal noir', 'oud noir', 'eros parfum', 'eros najim'], score: 465 },
  // Dolce & Gabbana
  { brands: ['dolce', 'd g'], models: ['the one', 'devotion', 'the only one', 'velvet amber', 'velvet desert oud', 'velvet incense', 'velvet tender oud', 'q intense', 'k parfum', 'pour femme intense'], exclude: ['light blue', 'eau de toilette', 'sport'], score: 465 },
  // Prada
  { brands: ['prada'], models: ['paradoxe intense', 'luna rossa black', 'candy', 'amber pour homme intense', 'l homme intense', 'lhomme intense', 'mirages', 'babylon', 'olfactories'], exclude: ['florale', 'l eau'], score: 465 },
  // Valentino
  { brands: ['valentino'], models: ['born in roma intense', 'born in roma extradose', 'uomo intense', 'born in roma coral', 'voce viva intensa', 'noir absolu', 'donna born in roma intense', 'born in roma intense'], score: 465 },
  // BDK
  { brands: ['bdk'], models: ['gris charnel', 'rouge smoking', 'velvet tonka', 'tabac rose', 'pas ce soir', 'vanille leather', 'oud abramad', 'wood jasmin', 'creme de cuir', 'ambre safrano'], score: 475 },
  // Giardini di Toscana
  { brands: ['giardini'], models: ['bianco latte', 'borabora', 'blu indaco', 'celeste', 'scintilla', 'shabby chic', 'colonia nobile'], score: 485 },
  // Liquides Imaginaires
  { brands: ['liquides imaginaires', 'liquides'], models: ['blanche bete', 'bloody wood', 'dom rosa', 'bello rabelo', 'fortis', 'sancti', 'buveur de vent', 'liquide', 'peau de bete'], score: 475 },
  // Kayali
  { brands: ['kayali'], models: ['vanilla 28', 'vanilla royale', 'lovefest burning cherry', 'yum pistachio', 'yum boujee marshmallow', 'invite only amber', 'silk santal', 'sweet diamond', 'vanilla candy', 'oudgasm', 'eden juicy apple', 'deja vu white flower'], score: 475 },
  // Viktor & Rolf
  { brands: ['viktor'], models: ['spicebomb', 'flowerbomb', 'bonbon', 'good fortune elixir'], exclude: ['eau fraiche', 'dew', 'tiger lily'], score: 470 },
  // Azzaro
  { brands: ['azzaro'], models: ['most wanted', 'wanted by night', 'forever wanted', 'wanted elixir'], score: 470 },
  // Mugler
  { brands: ['mugler', 'thierry'], models: ['angel', 'alien', 'a men', 'amen', 'pure malt', 'pure havane', 'aura'], exclude: ['eau croisiere', 'iced', 'flora futura', 'eau extraordinaire'], score: 465 },
  // Bvlgari
  { brands: ['bvlgari', 'bulgari'], models: ['man in black', 'orom', 'falkar', 'onekh', 'gyan', 'baciami', 'dolce estasi', 'jasmin noir', 'splendida jasmin', 'le gemme'], exclude: ['tygar', 'aqva', 'omnia', 'pour homme'], score: 465 },
  // Byredo
  { brands: ['byredo'], models: ['bibliotheque', 'vanille antique', 'rouge chaotique', 'eyes closed', 'mixed emotions', 'slow dance', 'oud immortel', 'black saffron', 'sellier', 'animalique', 'casablanca lily', 'tobacco mandarin', 'reine de nuit', 'night veils', 'velvet haze', 'eleventh hour', 'accord oud', 'desert dawn'], score: 470 },
  // Tiziana Terenzi
  { brands: ['tiziana terenzi', 'terenzi'], models: ['kirke', 'spirito fiorentino', 'laudano nero', 'delox', 'ursa', 'chimaera', 'arrakis', 'orion', 'cassiopea', 'draco', 'rosso pompei', 'nero oudh', 'al contrario', 'halley', 'maremma', 'porpora', 'gold rose oudh', 'kaff', 'siren', 'siene'], score: 465 },
  // Memo Paris
  { brands: ['memo'], models: ['winter palace', 'african leather', 'italian leather', 'irish leather', 'french leather', 'russian leather', 'marfa', 'sintra', 'tigers nest', 'sherwood', 'madurai', 'lalibela', 'kedu', 'flam', 'ode to'], score: 470 },
  // Penhaligon's
  { brands: ['penhaligon'], models: ['halfeti', 'babylon', 'bewitching yasmine', 'changing constance', 'blazing mr sam', 'terrible teddy', 'lord george', 'cairo', 'legacy of petra', 'alula', 'sartorial', 'duchess rose', 'constance', 'clandestine clara', 'empressa'], score: 470 },
  // Roja Dove
  { brands: ['roja'], models: ['enigma', 'sweetie aoud', 'manhattan', 'creation e', 'amber aoud', 'fetish', 'reckless', 'lost in paris', 'musk aoud', 'aoud', 'oligarch', 'diaghilev', 'apex'], score: 475 },
  // Ex Nihilo
  { brands: ['ex nihilo'], models: ['outcast blue', 'santal calling', 'brompton immortals', 'amber sky', 'midnight special', 'spiky muse', 'cuir celeste', 'explain', 'my sweet', 'gold immortals', 'viper green'], score: 465 },
  // Afnan / Al Haramain / Rasasi / Swiss Arabian / Attar Collection
  { brands: ['afnan'], models: ['9 pm', 'supremacy not only intense', 'supremacy in oud', 'supremacy incense', 'supremacy noir', 'cherry bouquet', 'delicious bouquet', 'turathi brown', 'rare carbon', 'modest une', 'tribute blue', 'historic olmeda'], score: 465 },
  { brands: ['haramain'], models: ['amber oud tobacco', 'amber oud gold', 'amber oud exclusif', 'amber oud rouge', 'amber oud ruby', 'amber oud dubai night', 'amber oud private', 'detour noir', 'junoon noir', 'l aventure knight', 'manege rouge'], score: 465 },
  { brands: ['rasasi'], models: ['la yuqawam', 'hawas elixir', 'hawas black', 'hawas fire', 'shuhrah', 'daarej', 'sotoor waaw', 'qasamat', 'dhan al oudh'], score: 460 },
  { brands: ['swiss arabian'], models: ['shaghaf oud', 'casablanca', 'amaali', 'shaghaf vanilla', 'incense 01', 'oud 01', 'rose 01', 'tobacco 01'], score: 465 },
  { brands: ['attar'], models: ['khaltat night', 'crystal love', 'hayati', 'queen of sheba', 'persian gold', 'selective', 'rosa galore', 'al rouh', 'sierra', 'second skin'], score: 465 },
  // Additional iconic warm/winter niche & luxury houses
  { brands: ['burberry'], models: ['goddess', 'hero parfum', 'hero eau de parfum', 'london', 'her elixir', 'her intense', 'black', 'brit'], score: 460 },
  { brands: ['lancome'], models: ['la vie est belle', 'la nuit tresor', 'oud bouquet', 'idole nectar', 'idole intense', 'tresor midnight', 'poeme', 'hypnose', 'lavandes trianon', 'parfait de roses', 'jasmins marzipane', 'absolue'], exclude: ['eau de toilette', 'soleil cristal', 'en rose'], score: 460 },
  { brands: ['chopard'], models: ['oud malaki', 'black incense malaki', 'amber malaki', 'cedar malaki', 'musk malaki', 'rose malaki', 'casmir', 'wish'], score: 455 },
  { brands: ['narciso rodriguez'], models: ['musc noir rose', 'musc noir', 'for her intense', 'bleu noir parfum', 'ambree', 'rouge', 'oud musc', 'santal musc'], score: 455 },
  { brands: ['jo malone'], models: ['myrrh tonka', 'velvet rose oud', 'scarlet poppy', 'ginger biscuit', 'pomegranate noir', 'oud bergamot', 'dark amber ginger lily', 'cypress grapevine', 'hinoki cedarwood', 'amber lavender', 'vetiver golden vanilla'], score: 460 },
  { brands: ['diptyque'], models: ['eau duelle', 'benjoin boheme', 'volutes', 'oud palao', 'orpheon', 'eau capitale', 'tempo', '34 boulevard', 'fleur de peau', 'tam dao'], score: 460 },
  { brands: ['frederic malle'], models: ['portrait of a lady', 'musc ravageur', 'promise', 'the moon', 'the night', 'dawn', 'carnal flower', 'noir epices', 'monsieur', 'french lover', 'une rose', 'rose tonnerre'], score: 470 },
  { brands: ['serge lutens'], models: ['chergui', 'ambre sultan', 'un bois vanille', 'five o clock', 'bapteme du feu', 'feminite du bois', 'santal majuscule', 'la fille de berlin', 'arabie', 'fumerie turque', 'ecrins de fumee', 'borno', 'cuir mauresque', 'rahath loukoum', 'datura noir'], score: 465 },
  { brands: ['haute fragrance', 'hfc'], models: ['devils intrigue', 'wrap me in dreams', 'indian venus', 'wear love everywhere', 'sword dancer', 'noir by night', 'diamond in the sky', 'party on the moon', 'lover man', 'beautiful wild', 'private code', 'black princess', 'fly to miracle', 'nirvana'], score: 470 },
  { brands: ['vilhelm'], models: ['poets of berlin', 'mango skin', 'smoke show', 'faces of francis', 'chic shaik', 'purple fig', 'black citrus', '125th bloom'], score: 460 },
  { brands: ['maison crivelli'], models: ['hibiscus mahajad', 'oud maracuja', 'oud cadenza', 'patchouli magnetik', 'ambre chromatique', 'oud stallion', 'tubereuse astrale', 'santal volcanique', 'bois datchai', 'papyrus moleculaire', 'safran secret'], score: 475 },
  { brands: ['essential parfums'], models: ['divine vanille', 'bois imperial', 'patchouli mania', 'velvet iris'], score: 460 },
  { brands: ['clive christian'], models: ['blonde amber', 'town country', 'hedonistic', 'no 1', 'x masculine', 'x feminine', 'c woody leather', 'rock rose', 'crab apple', 'jump up and kiss me', 'matsukita', 'l red tea'], score: 475 },
  { brands: ['nasomatto'], models: ['black afgano', 'baraonda', 'pardon', 'duro', 'nudiflorum', 'narcotic v', 'fantomas', 'sadonaso'], score: 470 },
  { brands: ['orto parisi'], models: ['terroni', 'boccanera', 'seminalis', 'cuoium', 'brutus', 'stercus', 'risvelium'], score: 470 },
  { brands: ['stephane humbert'], models: ['god of fire', 'venom incarnat', 'sand dance', 'pink boa', 'black gemstone', 'mortal skin', 'khol de bahrein', 'o hira', 'taklamakan', 'soleil de jeddah', 'wish come true'], score: 470 },
  { brands: ['barrois'], models: ['ganymede extrait', 'encelade', 'b683'], score: 465 },
  { brands: ['franck boclet'], models: ['tobacco', 'vanille', 'cocaine', 'sugar', 'cashmere', 'tonka', 'velvet', 'amber', 'oud', 'incense', 'leather', 'patchouli', 'angie', 'just', 'rock riot', 'heroes'], score: 460 },
  { brands: ['zielinski'], models: ['black pepper amber', 'vanilla blend', 'tobacco vetiver', 'orange jasmine vanilla', 'cedarwood sandalwood', 'fiction', 'oakmoss amber', 'amberwood', 'cinnamon'], score: 460 },
  { brands: ['max philip'], models: ['cherry', 'caramel', 'tobacco', 'vanilla', 'mango', 'black', 'brown', 'red', 'gold', 'amber'], score: 455 },
  { brands: ['van cleef'], models: ['orchidee vanille', 'bois d amande', 'bois damande', 'ambre imperial', 'precious oud', 'bois dore', 'moonlight patchouli', 'patchouli blanc', 'santal blanc', 'oud blanc', 'rose rouge', 'feerie'], score: 465 },
  { brands: ['chabaud'], models: ['lait concentre', 'lait de biscuit', 'lait de vanille', 'lait et chocolat', 'ambre du nepal', 'caprice de julie', 'l eau de vanille'], score: 460 },
  { brands: ['akro'], models: ['bake', 'awake', 'dark', 'smoke', 'glow', 'night', 'malt', 'east'], score: 460 },
  { brands: ['jovoy'], models: ['remember me', 'psychedelique', 'fire at will', 'incident diplomatique', 'private label', 'pavillon rouge', 'rouge assassin', 'la liturgie'], score: 465 },
  { brands: ['kalotinis'], models: ['coffee addict', 'velvet chocolate', 'creme brulee', 'caramel oud', 'cinnamon rolls', 'vanilla', 'marzipan', 'pear gelato', 'tiramisu', 'pistachio'], score: 460 },
  { brands: ['gritti'], models: ['duchessa', 'gossip night', 'chantilly', 'mango aoud', 'hysterica', 'macrame', 'monica', 'tutu', 'kill the lights', 'super nova', 'because i am free'], score: 460 },
  { brands: ['electimuss'], models: ['trajan', 'black caviar', 'amber aquilaria', 'patchouli of the underworld', 'mercurial cashmere', 'summanus', 'puritas', 'spice d arno', 'gladiator oud', 'cupids kiss'], score: 460 },
  { brands: ['thomas kosmala'], models: ['no 4', 'apres l amour', 'no 10', 'desir du coeur', 'candy', 'star chaser', 'wild stride', 'bukhoor', 'oud'], score: 455 },
  { brands: ['sospiro'], models: ['erba pura magica', 'il padrino', 'maraschino', 'dolce melodia', 'opera', 'accento', 'laylati', 'ouvertura', 'wardasina', 'classica'], score: 460 },
  { brands: ['maison tahite'], models: ['vanexxt', 'vanillade', 'vanille', 'cacao', 'coffee', 'carnal cacao', 'velvet cacao', 'sel vanille', 'floranilla', 'arabican'], score: 455 },
  { brands: ['boadicea'], models: ['complex', 'ardent', 'blue sapphire', 'heroine', 'valiant', 'consort', 'glorious', 'bodacious', 'nemer', 'chariot', 'imperial', 'harmonious', 'dragon', 'hanuman'], score: 465 },
  { brands: ['bentley'], models: ['for men intense', 'intense', 'absolute', 'black edition'], score: 450 },
  { brands: ['mercedes'], models: ['club black', 'select night'], score: 450 },
  { brands: ['ferragamo'], models: ['uomo signature', 'uomo', 'tiramisu', 'signorina misteriosa', 'signorina ribelle'], score: 450 },
  { brands: ['rochas'], models: ['moustache'], score: 450 },
  { brands: ['lalique'], models: ['encre noire', 'ombre noire', 'le parfum', 'amethyst', 'satine', 'perles'], score: 450 },
  { brands: ['montblanc'], models: ['legend night', 'explorer extreme', 'signature absolue', 'individuel'], score: 445 },
  { brands: ['ariana grande'], models: ['cloud', 'mod vanilla', 'rem', 'thank u next', 'sweet like candy'], score: 445 },
  { brands: ['billie eilish', 'eilish'], models: ['eilish'], score: 450 },
  { brands: ['sabrina carpenter'], models: ['sweet tooth', 'caramel dream', 'cherry baby'], score: 450 },
  { brands: ['hermes'], models: ['ambre narguile', 'vetiver tonka', 'terre d hermes parfum', 'elixir des merveilles', 'l ambre des merveilles', 'twilly eau ginger', 'twilly eau poivree', 'agar ebene', 'myrrhe eglantine', 'oud alezan', 'barenia'], score: 460 },
  { brands: ['chanel'], models: ['coco noir', 'coco eau de parfum', 'coromandel', 'le lion', 'sycomore', 'bois des iles', 'egoiste', 'allure sensuelle', 'bleu de chanel parfum', 'no 5', 'cuir de russie', 'comete'], exclude: ['eau fraiche', 'eau tendre', 'sport', 'cologne', 'l eau'], score: 465 },
  { brands: ['gucci'], models: ['guilty elixir', 'guilty absolute', 'guilty intense', 'intense oud', 'voice of the snake', 'alchemist', 'flora gorgeous orchid', 'rush'], score: 455 },
  { brands: ['cartier'], models: ['la panthere parfum', 'la panthere elixir', 'pasha de cartier parfum', 'declaration parfum', 'oud', 'baiser vole'], score: 455 },
  { brands: ['atelier des ors'], models: ['lune feline', 'rouge saray', 'noir by night', 'iris fauve', 'aube rubis', 'blue madeleine', 'pink me up', 'kawa karda'], score: 465 },
  { brands: ['simone andreoli'], models: ['vicebomb', 'mandorla', 'sentiers', 'born from fire', 'don t ask me', 'silver marble', 'glaze ecstacy', 'sunsplosion'], exclude: ['malibu', 'pacific', 'leisure', 'ocean'], score: 455 },
  { brands: ['nobile 1942'], models: ['la danza delle libellule', 'cafe chantant', 'perdizione', 'sandalo nobile', 'casta diva', 'malia'], score: 460 },
  { brands: ['profumum roma'], models: ['dulcis in fundo', 'sorriso', 'vanitas', 'confetto', 'battito d ali', 'gioiosa', 'ambre aurea', 'fumidus', 'arso', 'patchouly'], score: 465 },
  { brands: ['bohemian', 'carner'], models: ['el born', 'palo santo', 'tardes', 'cuirs', 'd600', 'megalium', 'felino', 'botafumeiro', 'volcano'], score: 450 },
  { brands: ['kajal'], models: ['dahab', 'lamar', 'almasa', 'faris', 'warde', 'jihan', 'ruby', 'airos'], score: 455 },
  { brands: ['vertus'], models: ['narcos is', 'narcosis', 'vanilla oud', 'chaos', 'monarch', 'amber elixir', 'sole patchouli', 'oud noir', 'silhouette'], score: 460 },
  { brands: ['the house of oud', 'thoo'], models: ['dates delight', 'what about pop', 'keep glazed', 'bonbon pop', 'guilty crush', 'almond harmony', 'ruby red', 'sacred groove', 'golden powder', 'crop'], score: 460 },
  { brands: ['mizensir'], models: ['tres chere', 'for your love', 'sweet praline', 'perfect oud', 'golden oud', 'solar blossom', 'luxury', 'incense'], score: 460 },
  { brands: ['tauer'], models: ['l air du desert', 'au coeur du desert', 'phi une rose', 'sundowner', 'lonestar'], score: 460 },
  { brands: ['une nuit nomade'], models: ['sugar leather', 'ambr', 'chemins', 'jardins de misfah', 'suma oriental', 'click song', 'estrellas'], score: 455 },
  { brands: ['widi', 'widian'], models: ['london', 'black', 'liwa', 'new york', 'delma', 'sahara', 'hili', 'bano', 'aswan', 'ginger'], score: 460 },
  { brands: ['lorenzo pazzaglia'], models: ['van py rhum', 'sugar kisses', 'cherry ink', 'evil angel', 'carbonara', 'sweet xplosion', 'black sea', 'choco', 'van extasyx'], exclude: ['summer', 'sex sea'], score: 460 },
  { brands: ['sora dora'], models: ['jany', 'mandorle', 'gladiator', 'kamala', 'mallow', 'yuzu'], score: 455 },
  { brands: ['laboratorio olfattivo'], models: ['vanagloria', 'tonkade', 'nerotic', 'expLOud', 'patchouliful', 'sacrest', 'miss u', 'mandarino'], exclude: ['mandarino', 'limone', 'pompelmo', 'arancia'], score: 455 },
  { brands: ['histoires de parfums'], models: ['1740', '1899', '1969', '1804', '1725', 'ambre 114', 'noir patchouli', 'tubereuse'], score: 450 },
  { brands: ['m micallef', 'micallef'], models: ['desirtoxic', 'gn tonic', 'note vanillee', 'royal vintage', 'yvang', 'akowa', 'mon parfum', 'jewel', 'osaito'], exclude: ['gn tonic'], score: 450 },
  { brands: ['masque milano'], models: ['russian tea', 'tango', 'mandala', 'love kills', 'madeleine', 'kintsugi', 'hemingway'], score: 450 },
  { brands: ['nicolai'], models: ['new york intense', 'ambre cashmere', 'patchouli intense', 'cuir cuba', 'pavlova', 'saint honore', 'caravanserail', 'vanille tonka', 'incense oud', 'baikal leather'], score: 455 },
  { brands: ['ormonde jayne'], models: ['montabaco', 'nawab of oudh', 'ta if', 'arabesque', 'tolu', 'kashmir', 'black gold', 'vanille des afriques', 'babylonia'], score: 455 },
  { brands: ['d orsay', 'dorsay'], models: ['tonka hystera', 'incense crush', 'g a', 's p', 'j r'], score: 445 },
  { brands: ['elizabeth and james', 'elizabeth', 'le labo'], models: ['santal 33', 'the noir 29', 'tonka 25', 'vanille 44', 'benjoin 19', 'tabac 28', 'labdanum 18', 'oud 27', 'vetiver 46', 'patchouli 24', 'coriandre', 'myrrhe 55'], score: 465 },
  { brands: ['amouroud'], models: ['safran rare', 'dark orchid', 'oud du jour', 'santals', 'lunar vetiver', 'midnight rose', 'miel sauvage', 'silk route', 'sunset oud', 'bois d orient'], score: 450 },
  { brands: ['alexandre j', 'alexandre.j'], models: ['black muscs', 'morning muscs', 'zafeer oud vanille', 'iris violet', 'oscen', 'mandarine sultane', 'golden oud', 'rose oud', 'majestic vanilla', 'majestic amber', 'majestic oud', 'the collector', 'western leather'], score: 450 },
];

const WINTER_ANALOG_TARGETS = [
  'lost cherry', 'tobacco vanille', 'bitter peach', 'cherry smoke', 'electric cherry', 'noir extreme', 'noir de noir', 'ombre leather', 'oud wood', 'fucking fabulous',
  'angels share', 'black phantom', 'love dont be shy', 'smoking hot', 'apple brandy', 'old fashioned',
  'althair', 'layton', 'herod', 'oajan', 'haltane', 'carlisle', 'pegasus', 'delina exclusif', 'oriana',
  'baccarat rouge', 'grand soir', 'oud satin mood', 'gentle fluidity gold',
  'side effect', 'oud for greatness', 'rehab', 'absolute aphrodisiac', 'narcotic delight', 'paragon', 'atomic rose',
  'naxos', 'alexandria', 'italica', 'lira', 'erba pura', 'erba gold', 'bouquet ideale',
  'sauvage elixir', 'tobacolor', 'vanilla diorama', 'feve delicieuse', 'ambre nuit', 'hypnotic poison',
  'babycat', 'tuxedo', 'black opium', 'libre intense',
  'stronger with you', 'le male elixir', 'ultra male', 'scandal', 'la belle',
  'red tobacco', 'amore caffe', 'tonka cola', 'instant crush', 'intense cafe', 'arabians tonka', 'chocolate greedy',
  'guidance', 'interlude', 'royal tobacco', 'purpose',
  'ani', 'hundred silent ways', 'fan your flames',
  'bianco latte', 'blanche bete', 'gris charnel', 'rouge smoking', 'velvet tonka',
  'blonde amber', 'god of fire', 'venom incarnat', 'sand dance', 'hibiscus mahajad', 'oud maracuja', 'oud cadenza',
  'yum pistachio', 'vanilla 28', 'creme brulee', 'devotion', 'burberry goddess', 'the one luminous', 'boss bottled intense',
  '1 million', 'spicebomb', 'good girl', 'by the fireplace', 'jazz club', 'halfeti', 'enigma', 'black afgano', 'terroni', 'kirke', 'triumph of bacchus',
];

const COLLECTIONS_CONFIG: CollectionConfig[] = [
  {
    slug: 'winter',
    id: 'winter',
    title: 'Хиты зимы',
    shortTitle: 'Хиты зимы',
    badge: 'Зима · Тепло · Сладкие',
    description:
      'Сладкие, тёплые, обволакивающие и пряные ароматы, созданные для мороза и зимних вечеров. Бурбонская ваниль, ликёрная вишня, пряный табак, коньяк, карамель, бобы тонка, амбра и уд — максимальная стойкость и бархатный шлейф на холодном воздухе.',
    notesPill: ['Бурбонская ваниль', 'Ликёрная вишня', 'Табак', 'Коньяк', 'Амбра', 'Корица', 'Бобы тонка', 'Уд'],
    signatureHeroes: [
      { brands: ['tom ford'], models: ['lost cherry', 'tobacco vanille', 'noir extreme', 'ombre leather', 'bitter peach'], score: 660 },
      { brands: ['kilian'], models: ['angels share', 'black phantom', 'love dont be shy', 'smoking hot'], score: 660 },
      { brands: ['marly'], models: ['althair', 'layton', 'herod', 'oajan', 'haltane', 'carlisle'], score: 655 },
      { brands: ['kurkdjian'], models: ['baccarat rouge 540', 'grand soir', 'oud satin mood'], score: 655 },
      { brands: ['lattafa'], models: ['khamrah qahwa', 'khamrah', 'asad', 'eclaire', 'nebras'], exclude: ['zanzibar'], score: 650 },
      { brands: ['french avenue', 'fragrance world'], models: ['liquid brun', 'royal blend', 'after effect', 'blonde empire'], score: 650 },
      { brands: ['initio'], models: ['side effect', 'oud for greatness', 'rehab'], score: 645 },
      { brands: ['dior'], models: ['sauvage elixir', 'homme intense', 'hypnotic poison', 'tobacolor'], score: 645 },
      { brands: ['armani'], models: ['stronger with you'], score: 645 },
      { brands: ['gaultier'], models: ['le male elixir', 'le male le parfum'], score: 640 },
      { brands: ['mancera'], models: ['red tobacco', 'amore caffe', 'instant crush'], score: 640 },
      { brands: ['montale'], models: ['intense cafe', 'arabians tonka', 'chocolate greedy'], score: 640 },
      { brands: ['margiela'], models: ['by the fireplace', 'jazz club'], score: 645 },
      { brands: ['yves saint laurent', 'ysl'], models: ['libre intense', 'black opium', 'babycat'], score: 640 },
      { brands: ['amouage'], models: ['guidance', 'interlude', 'royal tobacco'], score: 640 },
      { brands: ['giardini'], models: ['bianco latte'], score: 645 },
      { brands: ['xerjoff'], models: ['naxos', 'alexandria ii', 'lira', 'italica'], score: 645 },
      { brands: ['boss'], models: ['bottled elixir', 'bottled absolu'], score: 635 },
      { brands: ['guerlain'], models: ['spiritueuse double vanille', 'tobacco honey'], score: 640 },
      { brands: ['bdk'], models: ['gris charnel', 'rouge smoking'], score: 635 },
    ],
    curated: WINTER_CURATED,
    analogTargets: WINTER_ANALOG_TARGETS,
    authenticNotesStrong: [
      'ваниль', 'табак', 'вишня', 'корица', 'карамель', 'пралине', 'бобы тонка', 'тонка', 'мед', 'мёд',
      'кофе', 'какао', 'шоколад', 'ром', 'коньяк', 'ликер', 'ликёр', 'уд', 'ладан', 'бензоин', 'шафран',
      'кожа', 'кардамон', 'миндаль', 'каштан', 'мирра', 'амбра', 'маршмеллоу', 'зефир', 'фисташк', 'сливки',
      'молоко', 'печенье', 'бисквит', 'сахар', 'вафл', 'гвоздика', 'мускатный орех', 'лабданум', 'смола',
      'бальзам', 'замша', 'пачули', 'сандал', 'виски', 'бурбон', 'финик', 'чернослив', 'слива', 'амаретто',
    ],
    authenticNotesSupport: [
      'роза', 'жасмин', 'тубероза', 'перец', 'кедр', 'мускус', 'ирис', 'орхидея', 'персик', 'груша', 'инжир', 'кашемир',
    ],
    nameKeywordsStrong: [
      /\b(?:vanill[ae]?|amber|ambre|tobacco|tabac|cherry|cerise|oud|aoud|tonka|praline|caramel|honey|miel|cinnamon|cannelle|coffee|caff[eè]|espresso|cacao|choco(?:late)?|rum|rhum|cognac|bourbon|whisky|boozy|leather|cuir|incense|encens|saffron|safran|myrrh|benzoin|cardamom|almond|amande|chestnut|cashmere|velvet|spiced?|epice|gourmand|sugar|sucre|biscuit|cookie|cake|tiramisu|brulee|latte|marshmallow|pistachio|amaretto|dates?|khamrah|qahwa|elixir)\b/i,
      /(?:ваниль|табак|вишн|кориц|карамел|пралине|тонка|шоколад|какао|кофе|амбр|ладан|шафран|кожа|кардамон|миндаль|каштан|кашемир|прян|м[её]д|коньяк|ром|эликсир)/i,
    ],
    nameKeywordsSupport: [
      /\b(?:noir|black|intense|absolu|extrait|parfum|night|nuit|rouge|gold|royal|imperial|orient|arabian|sultan|passion|poison|opium|scandal|smoke|fire|warm|sweet|cream|milk|lait|suede|sandal|patchouli|plum|peach|fig|dark)\b/i,
    ],
    excludeNameRe: FRESH_EXCLUDE_RE,
    minAuthenticNoteMatches: 2,
  },
  {
    slug: 'evening',
    id: 'evening',
    title: 'На вечер и свидание',
    shortTitle: 'На вечер',
    badge: 'Соблазн · Глубина',
    description:
      'Глубокие, притягательные и чувственные композиции для романтических вечеров, свиданий и светских выходов. Манящие ноты коньяка, ликёрной черешни, тёмной розы, туберозы, бурбонской ванили, шафрана, кожи и тягучей амбры.',
    notesPill: ['Коньяк', 'Ликёрная вишня', 'Тёмная роза', 'Бурбонская ваниль', 'Амбра', 'Бобы тонка', 'Шафран'],
    signatureHeroes: [
      { brands: ['kilian'], models: ['angels share', 'black phantom', 'good girl gone bad', 'smoking hot'], exclude: ['eau fraiche'], score: 660 },
      { brands: ['tom ford'], models: ['lost cherry', 'black orchid', 'noir extreme', 'cherry smoke'], score: 660 },
      { brands: ['kurkdjian'], models: ['grand soir', 'oud satin mood', 'baccarat rouge 540'], score: 655 },
      { brands: ['initio'], models: ['side effect', 'narcotic delight', 'atomic rose'], score: 655 },
      { brands: ['yves saint laurent', 'ysl'], models: ['black opium', 'babycat', 'tuxedo', 'libre intense', 'la nuit de l homme'], score: 650 },
      { brands: ['versace'], models: ['crystal noir', 'eros flame'], score: 650 },
      { brands: ['carolina herrera'], models: ['good girl', 'bad boy extreme'], score: 645 },
      { brands: ['dior'], models: ['hypnotic poison', 'homme intense', 'ambre nuit', 'sauvage elixir'], score: 645 },
      { brands: ['givenchy'], models: ['l interdit rouge', 'linterdit rouge', 'gentleman reserve privee'], score: 645 },
      { brands: ['frederic malle'], models: ['portrait of a lady', 'musc ravageur'], score: 650 },
      { brands: ['maison crivelli'], models: ['hibiscus mahajad', 'oud maracuja'], score: 650 },
      { brands: ['bdk'], models: ['rouge smoking', 'pas ce soir'], score: 645 },
      { brands: ['haute fragrance', 'hfc'], models: ['devils intrigue', 'wear love everywhere'], score: 645 },
      { brands: ['lattafa'], models: ['khamrah qahwa', 'badee al oud amethyst'], score: 640 },
      { brands: ['french avenue', 'fragrance world'], models: ['after effect', 'liquid brun', 'royal blend'], score: 640 },
      { brands: ['gaultier'], models: ['scandal', 'la belle', 'le male elixir'], score: 640 },
    ],
    curated: [
      { brands: ['tom ford'], models: ['lost cherry', 'cherry smoke', 'electric cherry', 'black orchid', 'velvet orchid', 'noir extreme', 'noir de noir', 'tobacco vanille', 'fucking fabulous', 'ombre leather', 'tuscan leather', 'bitter peach', 'oud wood', 'vanille fatale', 'cafe rose', 'rose prick'], score: 500 },
      { brands: ['kilian'], models: ['angels share', 'black phantom', 'love dont be shy', 'good girl gone bad', 'rolling in love', 'smoking hot', 'back to black', 'apple brandy', 'straight to heaven', 'intoxicated', 'woman in gold', 'playing with the devil', 'dark lord', 'liaisons dangereuses'], exclude: ['eau fraiche'], score: 500 },
      { brands: ['kurkdjian'], models: ['baccarat rouge 540', 'grand soir', 'oud satin mood', 'oud silk mood', 'gentle fluidity gold', 'absolue pour le soir', 'a la rose'], score: 495 },
      { brands: ['initio'], models: ['side effect', 'narcotic delight', 'psychedelic love', 'atomic rose', 'oud for greatness', 'absolute aphrodisiac', 'blessed baraka', 'high frequency', 'addictive vibration', 'carnal blends'], score: 495 },
      { brands: ['parfums de marly', 'marly'], models: ['layton', 'carlisle', 'herod', 'oajan', 'althair', 'haltane', 'delina exclusif', 'oriana', 'pegasus', 'kalan', 'habdan', 'palatine'], score: 490 },
      { brands: ['yves saint laurent', 'ysl'], models: ['black opium', 'libre intense', 'libre le parfum', 'babycat', 'tuxedo', 'la nuit de l homme', 'la nuit de lhomme', 'opium', 'manifesto', 'cinema', 'mon paris intensement'], score: 490 },
      { brands: ['dior'], models: ['hypnotic poison', 'poison girl', 'dior addict', 'sauvage elixir', 'homme intense', 'homme parfum', 'ambre nuit', 'tobacolor', 'oud ispahan', 'feve delicieuse', 'gris dior', 'j adore l or', 'miss dior parfum'], exclude: ['eau fraiche', 'cologne', 'sport'], score: 490 },
      { brands: ['carolina herrera'], models: ['good girl', 'bad boy extreme', 'bad boy le parfum', 'ch men prive', 'burning rose', 'mystery tobacco', '212 sexy', '212 vip black'], score: 485 },
      { brands: ['armani'], models: ['stronger with you', 'code parfum', 'code profumo', 'code absolu', 'si intense', 'si passione', 'rouge malachite', 'myrrhe imperiale', 'ambre eccentrico', 'my way intense', 'my way parfum'], score: 485 },
      { brands: ['givenchy'], models: ['l interdit rouge', 'linterdit rouge', 'l interdit intense', 'linterdit intense', 'l interdit absolu', 'gentleman reserve privee', 'gentleman eau de parfum', 'gentleman society extreme', 'ange ou demon', 'hot couture'], score: 480 },
      { brands: ['gaultier'], models: ['scandal', 'la belle', 'le male elixir', 'le male le parfum', 'ultra male', 'divine', 'so scandal'], score: 485 },
      { brands: ['versace'], models: ['crystal noir', 'eros flame', 'oud noir', 'eros parfum', 'eros najim', 'bright crystal absolu'], score: 480 },
      { brands: ['dolce', 'd g'], models: ['the one', 'the only one', 'devotion', 'velvet amber', 'velvet desert oud', 'pour femme intense'], exclude: ['light blue', 'sport'], score: 475 },
      { brands: ['valentino'], models: ['born in roma intense', 'born in roma extradose', 'uomo intense', 'voce viva intensa', 'noir absolu'], score: 480 },
      { brands: ['prada'], models: ['paradoxe intense', 'luna rossa black', 'candy night', 'l homme intense'], score: 475 },
      { brands: ['rabanne'], models: ['1 million elixir', '1 million prive', '1 million parfum', '1 million royal', 'pure xs', 'black xs', 'phantom parfum', 'fame intense', 'fame parfum', 'olympea intense', 'lady million', 'invictus victory'], score: 475 },
      { brands: ['azzaro'], models: ['most wanted', 'wanted by night', 'forever wanted'], score: 475 },
      { brands: ['viktor'], models: ['spicebomb', 'flowerbomb', 'good fortune elixir'], exclude: ['dew'], score: 475 },
      { brands: ['lattafa'], models: ['khamrah', 'asad', 'badee al oud', 'amethyst', 'teriaq', 'eclaire', 'nebras', 'her confession', 'his confession', 'maahir black', 'angham', 'vintage radio', 'eternal oud'], score: 480 },
      { brands: ['french avenue', 'fragrance world', 'alhambra', 'zimaya'], models: ['liquid brun', 'royal blend', 'after effect', 'blonde empire', 'amber empire', 'spectre wraith', 'spectre ghost', 'fierte', 'veneno', 'cocoa morado', 'lumiere garcon', 'azzure aoud', 'rose explosion', 'irida', 'colosseum', 'sharaf blend', 'kismet angel', 'lovely cherie', 'baroque rouge'], score: 480 },
      { brands: ['amouage'], models: ['guidance', 'interlude', 'jubilation', 'overture', 'crimson rocks', 'royal tobacco', 'epic', 'memoir', 'love tuberose', 'blossom love', 'imitation', 'lyric'], score: 485 },
      { brands: ['xerjoff', 'casamorati'], models: ['naxos', 'alexandria ii', 'la capitale', 'monkey special', 'lira', 'italica', 'more than words', 'starlight', 'erba gold', 'bouquet ideale'], score: 485 },
      { brands: ['bdk'], models: ['rouge smoking', 'gris charnel', 'pas ce soir', 'tabac rose', 'velvet tonka', 'vanille leather', 'oud abramad'], score: 480 },
      { brands: ['frederic malle'], models: ['portrait of a lady', 'musc ravageur', 'carnal flower', 'promise', 'the moon', 'the night', 'rose tonnerre'], score: 485 },
      { brands: ['maison crivelli'], models: ['hibiscus mahajad', 'oud maracuja', 'tubereuse astrale', 'oud cadenza', 'patchouli magnetik', 'oud stallion'], score: 485 },
      { brands: ['haute fragrance', 'hfc'], models: ['devils intrigue', 'wear love everywhere', 'wrap me in dreams', 'indian venus', 'noir by night', 'sword dancer', 'black princess', 'party on the moon', 'lover man'], score: 485 },
      { brands: ['guerlain'], models: ['shalimar', 'spiritueuse double vanille', 'angelique noire', 'tobacco honey', 'la petite robe noire', 'l homme ideal', 'mon guerlain intense', 'santal royal', 'cuir beluga', 'insolence', 'feve gourmande'], exclude: ['aqua allegoria', 'cologne'], score: 480 },
      { brands: ['chanel'], models: ['coco noir', 'coco mademoiselle intense', 'coco eau de parfum', 'coromandel', 'le lion', 'allure sensuelle', 'bleu de chanel parfum', 'no 5'], exclude: ['eau fraiche', 'eau tendre', 'sport', 'cologne'], score: 480 },
      { brands: ['mancera'], models: ['red tobacco', 'instant crush', 'roses vanille', 'amore caffe', 'black vanilla', 'velvet vanilla', 'wild cherry', 'aoud vanille', 'tonka cola'], score: 475 },
      { brands: ['montale'], models: ['arabians tonka', 'intense cafe', 'sensual instinct', 'starry nights', 'black aoud', 'crazy in love', 'roses musk', 'chocolate greedy', 'honey aoud', 'oud tobacco'], score: 475 },
      { brands: ['lancome'], models: ['la nuit tresor', 'la vie est belle', 'oud bouquet', 'idole intense', 'idole nectar', 'hypnose', 'tresor'], exclude: ['en rose'], score: 470 },
      { brands: ['mugler', 'thierry'], models: ['alien', 'angel', 'a men', 'womanity'], exclude: ['eau extraordinaire', 'flora futura'], score: 470 },
      { brands: ['narciso rodriguez'], models: ['musc noir rose', 'musc noir', 'for her intense', 'rouge', 'bleu noir parfum', 'ambree'], score: 470 },
      { brands: ['byredo'], models: ['rouge chaotique', 'bibliotheque', 'black saffron', 'slow dance', 'reine de nuit', 'vanille antique', 'sellier', 'casablanca lily', 'night veils'], score: 475 },
      { brands: ['tiziana terenzi', 'terenzi'], models: ['kirke', 'spirito fiorentino', 'laudano nero', 'delox', 'porpora', 'maremma', 'chimaera', 'ursa', 'nero oudh'], score: 475 },
      { brands: ['nasomatto'], models: ['black afgano', 'baraonda', 'narcotic v', 'pardon', 'duro', 'sadonaso'], score: 480 },
      { brands: ['stephane humbert'], models: ['venom incarnat', 'god of fire', 'pink boa', 'mortal skin', 'black gemstone', 'sand dance'], score: 480 },
      { brands: ['nishane'], models: ['hundred silent ways', 'ani', 'fan your flames', 'nefs', 'tuberosa', 'hacivat oud'], score: 480 },
      { brands: ['liquides imaginaires', 'liquides'], models: ['dom rosa', 'bloody wood', 'blanche bete', 'bello rabelo', 'fortis'], score: 475 },
      { brands: ['ex nihilo'], models: ['fleur narcotique', 'outcast blue', 'midnight special', 'spiky muse', 'brompton immortals', 'amber sky', 'lust in paradise'], score: 475 },
      { brands: ['memo'], models: ['marfa', 'african leather', 'sintra', 'lalibela', 'italian leather', 'tigers nest', 'madurai'], score: 475 },
      { brands: ['penhaligon'], models: ['halfeti', 'bewitching yasmine', 'blazing mr sam', 'babylon', 'cairo', 'duchess rose', 'clandestine clara'], score: 475 },
      { brands: ['roja'], models: ['enigma', 'reckless', 'fetish', 'amber aoud', 'manhattan', 'danger', 'scandal', 'sweetie aoud'], score: 480 },
      { brands: ['bvlgari', 'bulgari'], models: ['man in black', 'baciami', 'jasmin noir', 'orom', 'falkar', 'onekh'], score: 470 },
      { brands: ['boss'], models: ['the scent magnetic', 'the scent le parfum', 'the scent elixir', 'bottled elixir', 'bottled absolu', 'bottled night', 'bottled parfum'], score: 470 },
      { brands: ['margiela'], models: ['jazz club', 'by the fireplace', 'whispers in the library'], score: 470 },
      { brands: ['afnan'], models: ['9 pm', 'supremacy not only intense', 'supremacy in oud', 'cherry bouquet', 'turathi brown', 'rare carbon'], score: 465 },
      { brands: ['haramain'], models: ['amber oud rouge', 'amber oud ruby', 'amber oud tobacco', 'amber oud dubai night', 'detour noir', 'junoon noir'], score: 465 },
      { brands: ['attar'], models: ['khaltat night', 'queen of sheba', 'crystal love', 'rosa galore', 'persian gold'], score: 465 },
      { brands: ['swiss arabian'], models: ['shaghaf oud', 'casablanca'], score: 460 },
      { brands: ['franck boclet'], models: ['cocaine', 'tobacco', 'vanille', 'velvet', 'oud', 'leather', 'just', 'angie'], score: 465 },
      { brands: ['clive christian'], models: ['blonde amber', 'hedonistic', 'jump up and kiss me', 'no 1', 'x masculine', 'x feminine'], score: 480 },
      { brands: ['kayali'], models: ['lovefest burning cherry', 'invite only amber', 'vanilla royale', 'sweet diamond', 'oudgasm', 'vanilla 28'], score: 470 },
      { brands: ['gritti'], models: ['duchessa', 'gossip night', 'hysterica', 'kill the lights'], score: 465 },
      { brands: ['thomas kosmala'], models: ['no 4', 'apres l amour', 'no 10', 'desir du coeur'], score: 465 },
      { brands: ['burberry'], models: ['goddess', 'her elixir', 'hero parfum', 'black'], score: 460 },
      { brands: ['gucci'], models: ['guilty elixir', 'guilty intense', 'intense oud', 'rush'], score: 460 },
      { brands: ['rasasi'], models: ['la yuqawam', 'hawas elixir', 'hawas fire', 'shuhrah'], score: 460 },
    ],
    analogTargets: [
      'lost cherry', 'cherry smoke', 'electric cherry', 'noir de noir', 'noir extreme', 'angels share', 'black phantom',
      'smoking hot', 'good girl gone bad', 'baccarat rouge', 'grand soir', 'side effect', 'oud for greatness', 'atomic rose',
      'althair', 'layton', 'delina exclusif', 'naxos', 'babycat', 'tuxedo', 'sauvage elixir', 'stronger with you',
      'le male elixir', 'ultra male', 'scandal', 'blonde amber', 'venom incarnat', 'god of fire', 'oud maracuja',
      'hibiscus mahajad', 'interlude', 'the one luminous', 'fleur narcotique', 'triumph of bacchus',
    ],
    authenticNotesStrong: [
      'коньяк', 'ром', 'ликер', 'ликёр', 'вишня', 'черешня', 'шафран', 'уд', 'кожа', 'тубероза', 'табак',
      'ладан', 'амбра', 'бобы тонка', 'тонка', 'черная роза', 'дамасская роза', 'пачули', 'бурбонская ваниль',
      'ваниль', 'корица', 'мирра', 'лабданум', 'виски', 'черный перец', 'орхидея', 'пралине', 'слива', 'амаретто',
    ],
    authenticNotesSupport: ['роза', 'жасмин', 'мускус', 'сандал', 'кардамон', 'мед', 'кофе', 'шоколад', 'какао', 'малина', 'персик'],
    nameKeywordsStrong: [
      /\b(?:noir|night|nuit|midnight|elixir|rouge|velvet|seduction|sensual|passion|forbidden|fatal|opium|poison|scandal|intoxicated|narcotic|aphrodisiac|hypnotic|extrait|mystere|mystery|cherry|rum|cognac|boozy|oud|aoud|leather|cuir|black\s+orchid|smoking|after\s+dark|soiree|evening)\b/i,
      /(?:ночн|вечер|соблазн|страст|вишн|коньяк|эликсир|бархат|уд|кожа|шафран|нуар|руж)/i,
    ],
    nameKeywordsSupport: [
      /\b(?:intense|absolu|parfum|dark|black|red|amber|tobacco|rose|tuberose|incense|saffron|vanilla|tonka|praline|gold|royal|secret|desire|crush|love|devil|intrigue|wicked|sin|temptation)\b/i,
    ],
    excludeNameRe: FRESH_EXCLUDE_RE,
    minAuthenticNoteMatches: 2,
  },
  {
    slug: 'gourmand',
    id: 'gourmand',
    title: 'Гурманский рай и десертные ноты',
    shortTitle: 'Гурманские десерты',
    badge: 'Шоколад · Ваниль · Карамель',
    description:
      'Сладкие кондитерские искушения для истинных ценителей гурманики: ноты горячего шоколада, солёной карамели, пралине, запечённого печенья, фисташкового мороженого, зефира маршмеллоу, кофе и густой мадагаскарской ванили.',
    notesPill: ['Горячий шоколад', 'Карамель', 'Зефир маршмеллоу', 'Пралине', 'Кофе', 'Фисташка', 'Ваниль'],
    signatureHeroes: [
      { brands: ['giardini'], models: ['bianco latte'], score: 670 },
      { brands: ['montale'], models: ['chocolate greedy', 'vanilla cake', 'intense cafe', 'sweet vanilla'], score: 665 },
      { brands: ['xerjoff', 'casamorati'], models: ['lira', 'italica', 'dama bianca'], score: 665 },
      { brands: ['lattafa'], models: ['eclaire', 'yara', 'nebras', 'khamrah', 'teriaq'], score: 660 },
      { brands: ['kilian'], models: ['love dont be shy', 'black phantom', 'princess', 'rolling in love'], score: 660 },
      { brands: ['liquides imaginaires', 'liquides'], models: ['blanche bete'], score: 660 },
      { brands: ['kayali'], models: ['vanilla 28', 'yum pistachio', 'yum boujee marshmallow', 'vanilla candy'], score: 655 },
      { brands: ['mancera'], models: ['amore caffe', 'choco violet', 'roses vanille', 'black vanilla'], score: 655 },
      { brands: ['french avenue', 'fragrance world', 'zimaya'], models: ['caramel cascade', 'eclair affair', 'luscious', 'cafe n cream', 'tiramisu caramel', 'creme of clouds'], score: 655 },
      { brands: ['dolce', 'd g'], models: ['devotion', 'the only one'], score: 650 },
      { brands: ['akro'], models: ['bake', 'awake', 'dark'], score: 650 },
      { brands: ['chabaud'], models: ['lait concentre', 'lait de biscuit', 'lait de vanille'], score: 650 },
      { brands: ['kalotinis'], models: ['coffee addict', 'velvet chocolate', 'creme brulee'], score: 650 },
      { brands: ['guerlain'], models: ['spiritueuse double vanille', 'feve gourmande', 'gourmand coquin'], score: 650 },
      { brands: ['burberry'], models: ['goddess', 'her elixir'], score: 645 },
      { brands: ['prada'], models: ['candy'], score: 645 },
      { brands: ['attar'], models: ['hayati', 'crystal love'], score: 645 },
      { brands: ['parfums de marly', 'marly'], models: ['oriana', 'oajan', 'althair'], score: 645 },
    ],
    curated: [
      { brands: ['montale'], models: ['chocolate greedy', 'vanilla cake', 'intense cafe', 'ristretto intense cafe', 'sweet vanilla', 'vanilla extasy', 'vanille absolu', 'dark vanilla', 'mukhallat', 'sweet oriental dream', 'arabians tonka', 'honey aoud'], score: 500 },
      { brands: ['xerjoff', 'casamorati'], models: ['lira', 'italica', 'bouquet ideale', 'dama bianca', 'symphonium', 'dolce amalfi', 'la capitale', 'gran ballo', 'naxos', 'golden dallah'], score: 500 },
      { brands: ['giardini'], models: ['bianco latte', 'celeste', 'borabora', 'scintilla'], score: 500 },
      { brands: ['liquides imaginaires', 'liquides'], models: ['blanche bete'], score: 500 },
      { brands: ['lattafa'], models: ['eclaire', 'nebras', 'yara', 'khamrah', 'teriaq', 'her confession', 'raghba', 'angham', 'badee al oud honor', 'honor glory', 'ajayeb dubai', 'qaed al fursan unlimited', 'mashrabya', 'khamrah qahwa', 'victoria', 'musamam white'], score: 495 },
      { brands: ['french avenue', 'fragrance world', 'alhambra', 'zimaya'], models: ['liquid brun', 'caramel cascade', 'eclair affair', 'luscious', 'cafe n cream', 'creme of clouds', 'royal blend', 'spectre wraith', 'cocoa morado', 'tabac n coke', 'tiramisu caramel', 'tiramisu coco', 'sharaf blend', 'kismet angel', 'choco musk', 'vanilla', 'sweet'], score: 495 },
      { brands: ['kilian'], models: ['love dont be shy', 'black phantom', 'angels share', 'princess', 'rolling in love', 'smoking hot', 'apple brandy', 'intoxicated', 'born to be unforgettable'], score: 495 },
      { brands: ['kayali'], models: ['vanilla 28', 'yum pistachio', 'yum boujee marshmallow', 'vanilla candy', 'vanilla royale', 'lovefest burning cherry', 'eden juicy apple', 'silk santal', 'sweet diamond', 'capri in a bottle'], score: 495 },
      { brands: ['parfums de marly', 'marly'], models: ['althair', 'oajan', 'oriana', 'cassili', 'delina exclusif', 'layton'], score: 490 },
      { brands: ['mancera'], models: ['amore caffe', 'choco violet', 'roses vanille', 'black vanilla', 'velvet vanilla', 'tonka cola', 'instant crush', 'royal vanilla', 'aoud vanille', 'aoud cafe', 'wild cherry', 'holidays', 'juicy flowers'], score: 490 },
      { brands: ['guerlain'], models: ['spiritueuse double vanille', 'feve gourmande', 'gourmand coquin', 'tobacco honey', 'angelique noire', 'tonka imperiale', 'tonka sarrapia', 'l homme ideal', 'mon guerlain', 'la petite robe noire', 'shalimar'], exclude: ['cologne', 'sport', 'aqua allegoria'], score: 490 },
      { brands: ['dior'], models: ['feve delicieuse', 'hypnotic poison', 'poison girl', 'vanilla diorama', 'dior addict'], exclude: ['eau fraiche'], score: 485 },
      { brands: ['dolce', 'd g'], models: ['devotion', 'the only one', 'pour femme intense'], score: 485 },
      { brands: ['prada'], models: ['candy', 'paradoxe intense'], exclude: ['florale'], score: 480 },
      { brands: ['gaultier'], models: ['scandal', 'la belle', 'le male elixir', 'ultra male', 'divine'], score: 485 },
      { brands: ['yves saint laurent', 'ysl'], models: ['black opium', 'babycat', 'libre vanille', 'libre le parfum', 'manifesto'], score: 485 },
      { brands: ['armani'], models: ['stronger with you', 'si intense', 'code absolu', 'code profumo'], score: 480 },
      { brands: ['mugler', 'thierry'], models: ['angel', 'a men', 'pure malt', 'pure havane', 'alien goddess intense'], exclude: ['iced', 'eau croisiere'], score: 480 },
      { brands: ['burberry'], models: ['goddess', 'her elixir', 'her eau de parfum', 'brit'], score: 480 },
      { brands: ['lancome'], models: ['la vie est belle', 'la nuit tresor', 'idole nectar', 'oud bouquet', 'jasmins marzipane', 'lavandes trianon'], score: 480 },
      { brands: ['akro'], models: ['bake', 'awake', 'dark', 'glow', 'crush'], score: 490 },
      { brands: ['chabaud'], models: ['lait concentre', 'lait de biscuit', 'lait de vanille', 'lait et chocolat', 'l eau de vanille'], score: 490 },
      { brands: ['kalotinis'], models: ['coffee addict', 'velvet chocolate', 'creme brulee', 'caramel oud', 'cinnamon rolls', 'vanilla', 'marzipan', 'pear gelato', 'tiramisu', 'pistachio', 'lemon tart', 'alluring fig', 'bubble gum'], score: 495 },
      { brands: ['jovoy'], models: ['remember me', 'fire at will'], score: 485 },
      { brands: ['gritti'], models: ['chantilly', 'gossip night', 'duchessa', 'tutu', 'mango aoud', 'hysterica'], score: 480 },
      { brands: ['vilhelm'], models: ['poets of berlin', 'mango skin'], score: 475 },
      { brands: ['attar'], models: ['hayati', 'khaltat night', 'crystal love', 'al rayhan', 'persian gold'], score: 480 },
      { brands: ['margiela'], models: ['coffee break', 'by the fireplace', 'afternoon delight', 'whispers in the library'], score: 480 },
      { brands: ['tom ford'], models: ['lost cherry', 'bitter peach', 'vanille fatale', 'tobacco vanille', 'electric cherry', 'cherry smoke'], score: 485 },
      { brands: ['nishane'], models: ['ani', 'hundred silent ways', 'fan your flames'], score: 480 },
      { brands: ['van cleef'], models: ['orchidee vanille', 'bois d amande', 'bois damande', 'bois dore'], score: 480 },
      { brands: ['diptyque'], models: ['eau duelle'], score: 475 },
      { brands: ['serge lutens'], models: ['un bois vanille', 'rahath loukoum', 'chergui', 'jeux de peau', 'datura noir'], score: 480 },
      { brands: ['sabrina carpenter'], models: ['sweet tooth', 'caramel dream', 'cherry baby'], score: 480 },
      { brands: ['billie eilish', 'eilish'], models: ['eilish'], score: 480 },
      { brands: ['ariana grande'], models: ['cloud', 'mod vanilla', 'sweet like candy', 'thank u next', 'ari'], score: 475 },
      { brands: ['boss'], models: ['the scent magnetic', 'the scent le parfum', 'the scent private accord', 'the scent elixir'], score: 470 },
      { brands: ['rabanne'], models: ['1 million lucky', '1 million elixir', 'fame', 'pure xs', 'olympea legend', 'olympea intense', 'black xs'], score: 470 },
      { brands: ['carolina herrera'], models: ['good girl', 'very good girl', 'good girl supreme', 'good girl blush elixir'], score: 475 },
      { brands: ['viktor'], models: ['bonbon', 'flowerbomb nectar', 'flowerbomb extreme', 'spicebomb extreme'], score: 475 },
      { brands: ['bdk'], models: ['velvet tonka', 'pas ce soir', 'rouge smoking', 'gris charnel'], score: 475 },
      { brands: ['franck boclet'], models: ['sugar', 'vanille', 'tonka', 'cocaine', 'caramel'], score: 475 },
      { brands: ['max philip'], models: ['caramel', 'cherry', 'vanilla', 'mango', 'berry'], score: 470 },
      { brands: ['swiss arabian'], models: ['casablanca', 'shaghaf vanilla', 'shaghaf oud tonka', 'amaali'], score: 475 },
      { brands: ['haramain'], models: ['amber oud gold', 'junoon noir', 'detour noir'], score: 465 },
      { brands: ['initio'], models: ['absolute aphrodisiac', 'narcotic delight', 'side effect', 'psychedelic love'], score: 475 },
      { brands: ['ex nihilo'], models: ['santal calling', 'gold immortals', 'spiky muse'], score: 465 },
      { brands: ['byredo'], models: ['vanille antique', 'bibliotheque', 'velvet haze', 'sundazed'], score: 470 },
      { brands: ['penhaligon'], models: ['changing constance', 'clandestine clara', 'babylon'], score: 470 },
      { brands: ['jo malone'], models: ['ginger biscuit', 'myrrh tonka', 'scarlet poppy'], score: 470 },
      { brands: ['profumum roma'], models: ['dulcis in fundo', 'sorriso', 'vanitas', 'confetto', 'gioiosa', 'battito d ali'], score: 485 },
      { brands: ['nobile 1942'], models: ['la danza delle libellule', 'cafe chantant', 'perdizione'], score: 480 },
      { brands: ['the house of oud', 'thoo'], models: ['dates delight', 'what about pop', 'keep glazed', 'bonbon pop', 'almond harmony', 'guilty crush'], score: 485 },
      { brands: ['maison tahite'], models: ['vanexxt', 'vanillade', 'vanille', 'cacao', 'coffee', 'carnal cacao', 'velvet cacao', 'sel vanille', 'floranilla', 'arabican', 'vicious cacao'], score: 485 },
      { brands: ['lorenzo pazzaglia'], models: ['van py rhum', 'sugar kisses', 'cherry ink', 'sweet xplosion', 'van extasyx', 'evil angel', 'choco'], score: 480 },
      { brands: ['simone andreoli'], models: ['vicebomb', 'mandorla', 'glaze ecstacy', 'don t ask me'], score: 480 },
      { brands: ['sora dora'], models: ['jany', 'mandorle', 'mallow'], score: 480 },
      { brands: ['mizensir'], models: ['sweet praline', 'tres chere', 'for your love'], score: 475 },
      { brands: ['atelier des ors'], models: ['lune feline', 'blue madeleine', 'pink me up', 'kawa karda', 'rouge saray'], score: 475 },
      { brands: ['haute fragrance', 'hfc'], models: ['wrap me in dreams', 'devils intrigue', 'wear love everywhere', 'indian venus', 'diamond in the sky'], score: 475 },
      { brands: ['ferragamo'], models: ['uomo', 'uomo signature', 'tiramisu', 'signorina misteriosa'], score: 465 },
      { brands: ['azzaro'], models: ['most wanted', 'wanted by night'], score: 465 },
      { brands: ['afnan'], models: ['9 pm', 'delicious bouquet', 'cherry bouquet'], score: 465 },
      { brands: ['roja'], models: ['sweetie aoud', 'enigma', 'lost in paris'], score: 475 },
      { brands: ['stephane humbert'], models: ['sand dance', 'venom incarnat', 'god of fire', 'pink boa', 'wish come true'], score: 470 },
      { brands: ['une nuit nomade'], models: ['sugar leather', 'jardins de misfah', 'suma oriental'], score: 465 },
      { brands: ['laboratorio olfattivo'], models: ['vanagloria', 'tonkade', 'miss u'], score: 465 },
      { brands: ['al rehab', 'al-rehab'], models: ['choco musk', 'soft', 'french coffee', 'golden sand', 'caramel'], score: 465 },
      { brands: ['aquolina'], models: ['pink sugar'], score: 465 },
      { brands: ['sol de janeiro'], models: ['62', '71', 'cheirosa'], score: 455 },
      { brands: ['zielinski'], models: ['vanilla blend', 'orange jasmine vanilla'], score: 465 },
      { brands: ['essential parfums'], models: ['divine vanille'], score: 470 },
      { brands: ['thomas kosmala'], models: ['candy', 'no 4', 'apres l amour'], score: 460 },
      { brands: ['tiziana terenzi', 'terenzi'], models: ['delox', 'kirke', 'al contrario', 'cassiopea', 'halley'], score: 465 },
      { brands: ['hermes'], models: ['ambre narguile', 'vetiver tonka'], score: 470 },
      { brands: ['nicolai'], models: ['pavlova', 'saint honore', 'vanille tonka', 'caravanserail'], score: 470 },
    ],
    analogTargets: [
      'bianco latte', 'blanche bete', 'althair', 'angels share', 'black phantom', 'love dont be shy', 'lost cherry',
      'bitter peach', 'yum pistachio', 'amore caffe', 'tonka cola', 'creme brulee', 'devotion', 'burberry goddess',
      'vanilla diorama', 'feve delicieuse', 'ani', 'lira', 'italica', 'naxos', 'ultra male', 'le male elixir',
      'scandal', 'stronger with you', 'babycat', 'tobacco vanille', 'sand dance', 'venom incarnat', 'chocolate greedy',
    ],
    authenticNotesStrong: [
      'шоколад', 'какао', 'карамель', 'пралине', 'зефир', 'маршмеллоу', 'кофе', 'эспрессо', 'капучино', 'латте',
      'печенье', 'бисквит', 'торт', 'пирог', 'вафл', 'сливки', 'взбитые сливки', 'молоко', 'сгущенк', 'сгущёнк',
      'фисташк', 'миндаль', 'марципан', 'фундук', 'нуга', 'ириск', 'сахар', 'сахарная вата', 'жженый сахар',
      'мед', 'мёд', 'кленовый сироп', 'ваниль', 'бурбонская ваниль', 'мадагаскарская ваниль', 'бобы тонка',
      'вишня', 'черешня', 'амаретто', 'мороженое', 'пломбир', 'тирамису', 'крем брюле', 'попкорн', 'пастила',
      'кокос', 'малина', 'клубника', 'карамелизирован', 'ликер', 'ром', 'коньяк', 'корица', 'яблочный пирог',
    ],
    authenticNotesSupport: ['персик', 'груша', 'финик', 'слива', 'инжир', 'каштан', 'имбирь', 'апельсин', 'мандарин', 'жасмин', 'роза'],
    nameKeywordsStrong: [
      /\b(?:vanill[ae]?|choco(?:late)?|cacao|caramel|praline|coffee|caff[eè]|espresso|latte|cappuccino|sugar|sucre|honey|miel|biscuit|cookie|cake|tiramisu|brulee|creme|cream|milk|lait|lacton|marshmallow|pistachio|almond|amande|tonka|sweet|gourmand|candy|bonbon|dessert|delice|eclaire?|tarte?|pie|waffle|toffee|fudge|marzipan|nougat|gelato|sorbet|popcorn|macaron|madeleine|pavlova|chantilly|amaretto|pastry|bake|glazed|cherry|peach|berry|strawberry|raspberry|butter|hazelnut|dulcis|confetto)\b/i,
      /(?:шоколад|какао|карамел|пралине|ваниль|кофе|сахар|м[её]д|печень|бисквит|зефир|маршмеллоу|фисташ|миндаль|сливк|молок|тирамису|десерт|гурман|конфет|сладк|морожен|вишн)/i,
    ],
    nameKeywordsSupport: [
      /\b(?:khamrah|qahwa|yara|nebras|lira|italica|althair|oajan|oriana|devotion|scandal|la\s+belle|opium|hypnotic|poison|angel|goddess|cloud|eilish|bakery|jam|syrup|rum|cognac|boozy|cinnamon|gingerbread|nut|chestnut|date|plum)\b/i,
    ],
    excludeNameRe: FRESH_EXCLUDE_RE,
    minAuthenticNoteMatches: 2,
  },
  {
    slug: 'cozy',
    id: 'cozy',
    title: 'Уютный кашемир и согревающие пряности',
    shortTitle: 'Уютный кашемир',
    badge: 'Тепло · Дерево · Пряности',
    description:
      'Согревающие осенне-зимние ароматы для прохладных дней, шерстяных свитеров и тёплых шарфов. Уютные полутона дорогого табачного листа, жареных каштанов, дыма, кардамона, чёрного чая, ириса, замши, пачули и сливочного сандала.',
    notesPill: ['Табачный лист', 'Каштан', 'Кардамон', 'Сандал', 'Ладан', 'Замша', 'Кашемир', 'Чёрный чай'],
    signatureHeroes: [
      { brands: ['margiela'], models: ['by the fireplace', 'jazz club', 'coffee break', 'autumn vibes'], score: 670 },
      { brands: ['le labo'], models: ['santal 33', 'the noir 29', 'tonka 25'], score: 670 },
      { brands: ['bdk'], models: ['gris charnel', 'velvet tonka'], score: 665 },
      { brands: ['tom ford'], models: ['tobacco vanille', 'ebene fume', 'santal blush', 'oud wood'], score: 665 },
      { brands: ['boss'], models: ['bottled elixir', 'bottled absolu'], score: 655 },
      { brands: ['lattafa'], models: ['asad', 'vintage radio', 'ameer al oudh', 'liam grey'], exclude: ['zanzibar'], score: 655 },
      { brands: ['french avenue', 'fragrance world'], models: ['amber empire', 'spectre ghost', 'zenith santal', 'zenith tobacco'], score: 655 },
      { brands: ['diptyque'], models: ['tam dao', 'eau duelle', 'orpheon', 'benjoin boheme'], score: 660 },
      { brands: ['serge lutens'], models: ['chergui', 'ambre sultan', 'feminite du bois'], score: 660 },
      { brands: ['essential parfums'], models: ['bois imperial', 'divine vanille'], score: 655 },
      { brands: ['initio'], models: ['rehab', 'paragon'], score: 655 },
      { brands: ['parfums de marly', 'marly'], models: ['herod', 'haltane', 'oajan'], score: 655 },
      { brands: ['byredo'], models: ['bibliotheque', 'eyes closed', 'super cedar'], score: 650 },
      { brands: ['memo'], models: ['winter palace', 'sherwood', 'african leather'], score: 650 },
      { brands: ['penhaligon'], models: ['halfeti', 'babylon', 'changing constance'], score: 650 },
      { brands: ['zielinski'], models: ['black pepper amber', 'cedarwood sandalwood'], score: 650 },
      { brands: ['kilian'], models: ['intoxicated', 'sacred wood', 'straight to heaven'], score: 650 },
      { brands: ['attar'], models: ['musk kashmir'], score: 650 },
    ],
    curated: [
      { brands: ['tom ford'], models: ['tobacco vanille', 'santal blush', 'ebene fume', 'oud wood', 'ombre leather', 'myrrhe mystere', 'cafe rose', 'tuscan leather', 'white suede', 'noir extreme', 'tobacco oud'], score: 500 },
      { brands: ['margiela'], models: ['by the fireplace', 'jazz club', 'coffee break', 'autumn vibes', 'whispers in the library', 'soul of the forest', 'matcha meditation'], score: 500 },
      { brands: ['le labo'], models: ['santal 33', 'the noir 29', 'another 13', 'tonka 25', 'gaiac 10', 'the matcha 26', 'vanille 44', 'benjoin 19', 'tabac 28', 'vetiver 46', 'patchouli 24', 'labdanum 18', 'rose 31'], score: 500 },
      { brands: ['bdk'], models: ['gris charnel', 'velvet tonka', 'tabac rose', 'creme de cuir', 'wood jasmin', 'ambre safrano', 'vanille leather'], score: 495 },
      { brands: ['initio'], models: ['rehab', 'paragon', 'musk therapy', 'side effect', 'blessed baraka', 'oud for greatness', 'absolute aphrodisiac'], score: 495 },
      { brands: ['parfums de marly', 'marly'], models: ['herod', 'layton', 'haltane', 'althair', 'oajan', 'pegasus', 'carlisle', 'habdan', 'godolphin'], score: 490 },
      { brands: ['diptyque'], models: ['tam dao', 'eau duelle', 'orpheon', 'volutes', 'benjoin boheme', 'fleur de peau', 'tempo', '34 boulevard', 'oud palao', 'l eau papier', 'philosykos'], score: 495 },
      { brands: ['byredo'], models: ['bibliotheque', 'eyes closed', 'super cedar', 'mojave ghost', 'slow dance', 'gypsy water', 'bal d afrique', 'mixed emotions', 'sellier', 'animalique', 'eleventh hour', 'desert dawn', 'de los santos'], score: 490 },
      { brands: ['essential parfums'], models: ['bois imperial', 'divine vanille', 'the musc', 'fig infusion', 'patchouli mania', 'velvet iris', 'mon vetiver'], score: 490 },
      { brands: ['kilian'], models: ['intoxicated', 'sacred wood', 'straight to heaven', 'back to black', 'old fashioned', 'angels share', 'smoking hot', 'apple brandy', 'rolling in love'], score: 490 },
      { brands: ['amouage'], models: ['material', 'royal tobacco', 'purpose', 'memoir', 'boundless', 'interlude', 'guidance', 'jubilation', 'epic', 'overture', 'lineage', 'reflection'], score: 490 },
      { brands: ['boss'], models: ['bottled elixir', 'bottled absolu', 'bottled parfum', 'bottled intense', 'bottled oud', 'the scent le parfum', 'the scent absolute'], score: 485 },
      { brands: ['lattafa'], models: ['asad', 'vintage radio', 'ameer al oudh', 'khamrah qahwa', 'his confession', 'eternal oud', 'al nashama', 'liam grey', 'maahir black', 'khamrah dukhan', 'velvet oud', 'raghba wood', 'asad bourbon'], exclude: ['zanzibar'], score: 485 },
      { brands: ['french avenue', 'fragrance world', 'alhambra', 'zimaya'], models: ['amber empire', 'blonde empire', 'spectre ghost', 'liquid brun', 'zenith santal', 'zenith tobacco', 'fierte', 'opus magnum', 'royal blend', 'after effect', 'rifaaqat', 'intro paramount', 'exclusif tabac', 'tobacco touch', 'hercules', 'tux', 'spectre', 'marmara'], score: 485 },
      { brands: ['guerlain'], models: ['santal royal', 'cuir beluga', 'bois d armenie', 'l homme ideal', 'habit rouge', 'tobacco honey', 'spiritueuse double vanille', 'epices exquises', 'patchouli ardent', 'neroli outrenoir', 'angelique noire', 'tonka imperiale'], exclude: ['cologne', 'sport', 'aqua allegoria'], score: 485 },
      { brands: ['serge lutens'], models: ['chergui', 'feminite du bois', 'ambre sultan', 'five o clock', 'santal majuscule', 'un bois vanille', 'bapteme du feu', 'ecrins de fumee', 'arabie', 'fumerie turque', 'jeux de peau'], score: 490 },
      { brands: ['penhaligon'], models: ['halfeti', 'babylon', 'cairo', 'changing constance', 'sartorial', 'lord george', 'legacy of petra', 'alula', 'terrible teddy', 'blazing mr sam', 'endymion'], score: 485 },
      { brands: ['memo'], models: ['winter palace', 'sherwood', 'african leather', 'irish leather', 'italian leather', 'russian leather', 'french leather', 'tigers nest', 'kedu'], score: 485 },
      { brands: ['ex nihilo'], models: ['santal calling', 'outcast blue', 'amber sky', 'cuir celeste', 'brompton immortals', 'the hedonist'], score: 480 },
      { brands: ['kurkdjian'], models: ['grand soir', 'gentle fluidity gold', 'oud cashmere mood', 'oud silk mood', 'amyris homme'], score: 485 },
      { brands: ['dior'], models: ['homme intense', 'homme parfum', 'ambre nuit', 'gris dior', 'tobacolor', 'fahrenheit parfum', 'bois d argent', 'patchouli imperial', 'sauvage elixir', 'vanilla diorama'], exclude: ['cologne', 'sport', 'eau fraiche'], score: 485 },
      { brands: ['yves saint laurent', 'ysl'], models: ['la nuit de l homme', 'la nuit de lhomme', 'tuxedo', 'babycat', 'libre intense', 'm7', 'l homme le parfum'], score: 480 },
      { brands: ['givenchy'], models: ['gentleman reserve privee', 'gentleman boisee', 'gentleman eau de parfum', 'gentleman society', 'pi'], score: 480 },
      { brands: ['prada'], models: ['luna rossa black', 'l homme intense', 'amber pour homme'], score: 475 },
      { brands: ['narciso rodriguez'], models: ['pure musc', 'for her', 'bleu noir', 'musc noir', 'santal musc', 'poudree'], score: 475 },
      { brands: ['jo malone'], models: ['myrrh tonka', 'oud bergamot', 'pomegranate noir', 'cypress grapevine', 'hinoki cedarwood', 'dark amber ginger lily', 'scarlet poppy', 'velvet rose oud', 'vetiver golden vanilla', 'wood sage'], score: 480 },
      { brands: ['zielinski'], models: ['black pepper amber', 'cedarwood sandalwood', 'tobacco vetiver', 'fiction', 'oakmoss amber', 'vanilla blend', 'amberwood', 'vetiver'], score: 485 },
      { brands: ['lalique'], models: ['encre noire', 'ombre noire', 'satine', 'le parfum', 'equus'], score: 480 },
      { brands: ['nishane'], models: ['ani', 'fan your flames', 'wulong cha', 'papilefiko', 'sultan vetiver', 'suede et safran', 'shem', 'kredo'], score: 480 },
      { brands: ['xerjoff', 'casamorati'], models: ['naxos', 'ivory route', 'richwood', 'starlight', 'bouquet ideale', 'alexandria ii', 'golden dallah', 'monkey special', '40 knots'], score: 480 },
      { brands: ['mancera'], models: ['hindu kush', 'saharian wind', 'red tobacco', 'instant crush', 'kumkat wood', 'aoud vanille', 'black gold', 'tonka cola'], score: 475 },
      { brands: ['montale'], models: ['sandal sliver', 'honey aoud', 'arabians tonka', 'oud tobacco', 'red vetiver', 'intense pepper', 'wood spices', 'aoud leather', 'bakhoor'], score: 475 },
      { brands: ['viktor'], models: ['spicebomb', 'dark leather'], exclude: ['eau fraiche'], score: 475 },
      { brands: ['bvlgari', 'bulgari'], models: ['man in black', 'man wood essence', 'man wood neroli', 'orom', 'gyan', 'falkar'], score: 470 },
      { brands: ['cartier'], models: ['declaration', 'pasha de cartier', 'l envol', 'oud santal', 'la panthere'], score: 470 },
      { brands: ['hermes'], models: ['terre d hermes parfum', 'terre d hermes', 'ambre narguile', 'vetiver tonka', 'agar ebene', 'elixir des merveilles', 'l ambre des merveilles', 'bel ami', 'barenia', 'poivre samarcande'], exclude: ['eau givree', 'eau tres fraiche'], score: 480 },
      { brands: ['chanel'], models: ['egoiste', 'coromandel', 'sycomore', 'bois des iles', 'le lion', 'cuir de russie', 'bleu de chanel parfum', 'allure homme'], exclude: ['sport', 'cologne', 'eau fraiche'], score: 480 },
      { brands: ['liquides imaginaires', 'liquides'], models: ['blanche bete', 'bloody wood', 'sancti', 'fortis', 'buveur de vent', 'bello rabelo'], score: 475 },
      { brands: ['franck boclet'], models: ['cashmere', 'tobacco', 'cedar', 'patchouli', 'incense', 'amber', 'leather', 'velvet', 'tonka', 'vanille'], score: 480 },
      { brands: ['van cleef'], models: ['bois dore', 'santal blanc', 'bois d amande', 'bois damande', 'ambre imperial', 'moonlight patchouli', 'patchouli blanc', 'orchidee vanille'], score: 480 },
      { brands: ['armani'], models: ['stronger with you', 'code parfum', 'sandalwood', 'cedre', 'myrrhe imperiale', 'cuir noir', 'bois d encens'], score: 475 },
      { brands: ['burberry'], models: ['hero', 'london', 'goddess', 'touch', 'brit'], score: 470 },
      { brands: ['chopard'], models: ['oud malaki', 'cedar malaki', 'black incense malaki', 'amber malaki'], score: 470 },
      { brands: ['dolce', 'd g'], models: ['the one', 'velvet incense', 'velvet amber'], exclude: ['light blue'], score: 470 },
      { brands: ['jovoy'], models: ['remember me', 'psychedelique', 'incident diplomatique', 'private label', 'la liturgie'], score: 475 },
      { brands: ['ormonde jayne'], models: ['montabaco', 'kashmir', 'tolu', 'arabesque', 'ormonde man', 'ormonde woman', 'nawab of oudh'], score: 475 },
      { brands: ['nicolai'], models: ['ambre cashmere', 'new york intense', 'patchouli intense', 'cuir cuba', 'baikal leather', 'caravanserail'], score: 475 },
      { brands: ['vilhelm'], models: ['dear polly', 'smoke show', 'faces of francis', 'poets of berlin', 'morning chess'], score: 475 },
      { brands: ['attar'], models: ['musk kashmir', 'khaltat night', 'second skin', 'selective'], score: 475 },
      { brands: ['clive christian'], models: ['blonde amber', 'town country', 'matsukita', 'l red tea', 'c woody leather', 'rock rose'], score: 475 },
      { brands: ['masque milano'], models: ['russian tea', 'mandala', 'tango', 'hemingway'], score: 470 },
      { brands: ['maison crivelli'], models: ['santal volcanique', 'bois datchai', 'papyrus moleculaire', 'ambre chromatique', 'patchouli magnetik', 'safran secret', 'oud cadenza'], score: 475 },
      { brands: ['carner'], models: ['palo santo', 'el born', 'cuirs', 'd600', 'botafumeiro', 'tardes'], score: 470 },
      { brands: ['nasomatto'], models: ['baraonda', 'pardon', 'duro', 'black afgano'], score: 475 },
      { brands: ['orto parisi'], models: ['terroni', 'cuoium', 'brutus', 'boccanera'], score: 475 },
      { brands: ['afnan'], models: ['supremacy incense', 'supremacy noir', 'supremacy not only intense', 'turathi brown', 'rare carbon'], score: 465 },
      { brands: ['haramain'], models: ['amber oud tobacco', 'detour noir'], score: 465 },
      { brands: ['rasasi'], models: ['la yuqawam', 'daarej', 'sotoor waaw'], score: 465 },
      { brands: ['bentley'], models: ['for men intense', 'absolute'], score: 465 },
      { brands: ['rochas'], models: ['moustache'], score: 465 },
      { brands: ['tauer'], models: ['l air du desert', 'au coeur du desert', 'sundowner'], score: 475 },
      { brands: ['barrois'], models: ['b683', 'encelade', 'ganymede extrait'], score: 470 },
      { brands: ['tiziana terenzi', 'terenzi'], models: ['laudano nero', 'ursa', 'arrakis', 'al contrario', 'orion', 'chimaera'], score: 470 },
      { brands: ['electimuss'], models: ['mercurial cashmere', 'spice d arno', 'amber aquilaria', 'patchouli of the underworld'], score: 470 },
      { brands: ['frederic malle'], models: ['musc ravageur', 'noir epices', 'french lover', 'monsieur', 'dries van noten'], score: 475 },
      { brands: ['d orsay', 'dorsay'], models: ['tonka hystera', 'incense crush'], score: 465 },
      { brands: ['juliette has a gun'], models: ['ode to dullness', 'sunny side up', 'mmm', 'vanilla vibes'], score: 460 },
    ],
    analogTargets: [
      'althair', 'tobacco vanille', 'by the fireplace', 'jazz club', 'gris charnel', 'blonde amber', 'paragon',
      'side effect', 'rehab', 'royal tobacco', 'purpose', 'babycat', 'tuxedo', 'herod', 'layton', 'oajan',
      'naxos', 'sauvage elixir', 'stronger with you', 'ani', 'interlude', 'tobacolor', 'vanilla diorama',
      'falcon leather', 'boss bottled intense', 'bois imperial', 'santal', 'blanche bete',
    ],
    authenticNotesStrong: [
      'кашемир', 'кашемировое дерево', 'кашмеран', 'сандал', 'табак', 'табачный лист', 'каштан', 'кардамон',
      'ладан', 'дым', 'костер', 'замша', 'кожа', 'гваяк', 'пало санто', 'чай', 'черный чай', 'красный чай',
      'ройбуш', 'корица', 'мускатный орех', 'гвоздика', 'имбирь', 'черный перец', 'розовый перец', 'бензоин',
      'мирра', 'лабданум', 'смола', 'кедр', 'ветивер', 'пачули', 'дубовый мох', 'ирис', 'корень ириса',
      'амбра', 'бобы тонка', 'шалфей', 'кипарис', 'хвоя', 'сосна', 'кофе', 'какао', 'олибанум', 'элеми',
    ],
    authenticNotesSupport: ['ваниль', 'уд', 'мускус', 'шафран', 'инжир', 'слива', 'мед', 'миндаль', 'роза', 'бергамот', 'лаванда'],
    nameKeywordsStrong: [
      /\b(?:cashmere|kashmir|sandal(?:wood)?|santal|tobacco|tabac|cardamom|chestnut|incense|encens|suede|bois|wood|cedar|cedre|spice[ds]?|epice|tea|chai|fireplace|smoke|smoky|fume|myrrh|benzoin|patchouli|vetiver|leather|cuir|cinnamon|pepper|poivre|guaiac|gaiac|palo\s+santo|autumn|winter|amber|ambre|gris\s+charnel|library|wool|flannel|warm|velvet|cozy|oud\s+wood|ebene|hinoki|cypress)\b/i,
      /(?:кашемир|сандал|табак|кардамон|каштан|ладан|замш|дерев|кедр|прян|чай|дым|мирра|пачули|ветивер|кожа|кориц|перец|амбр|уют|осен|зим)/i,
    ],
    nameKeywordsSupport: [
      /\b(?:elixir|intense|parfum|absolu|boisee?|reserve|privee?|noir|brun|dark|brown|gold|royal|imperial|noble|sultan|desert|orient|tonka|vanilla|fig|iris|musc|musk)\b/i,
    ],
    excludeNameRe: FRESH_EXCLUDE_RE,
    minAuthenticNoteMatches: 2,
  },
  {
    slug: 'sillage',
    id: 'sillage',
    title: 'Шлейфовые комплиментарные хиты',
    shortTitle: 'Шлейфовые хиты',
    badge: 'Шлейф · Комплименты',
    description:
      'Легендарные нишевые и люксовые хиты с максимальной диффузией и невероятной стойкостью, за которыми оборачиваются на улицах и постоянно спрашивают название. Магнетический шлейф, заполняющий пространство вокруг вас.',
    notesPill: ['Минералы', 'Акигалавуд', 'Шафран', 'Серая амбра', 'Личи', 'Турецкая роза', 'Амброксан'],
    signatureHeroes: [
      { brands: ['barrois'], models: ['ganymede', 'tilia', 'encelade'], score: 675 },
      { brands: ['kurkdjian'], models: ['baccarat rouge 540', 'oud satin mood'], score: 675 },
      { brands: ['ex nihilo'], models: ['fleur narcotique', 'blue talisman', 'lust in paradise'], score: 670 },
      { brands: ['parfums de marly', 'marly'], models: ['delina', 'valaya', 'layton'], score: 665 },
      { brands: ['byredo'], models: ['bal d afrique', 'mojave ghost'], score: 665 },
      { brands: ['mancera'], models: ['instant crush', 'cedrat boise', 'red tobacco'], score: 660 },
      { brands: ['tiziana terenzi', 'terenzi'], models: ['kirke', 'cassiopea', 'andromeda'], score: 660 },
      { brands: ['xerjoff'], models: ['erba pura', 'naxos', 'alexandria ii'], score: 665 },
      { brands: ['amouage'], models: ['guidance', 'reflection', 'interlude'], score: 665 },
      { brands: ['orto parisi'], models: ['megamare', 'terroni'], score: 660 },
      { brands: ['thomas kosmala'], models: ['no 4', 'apres l amour'], score: 660 },
      { brands: ['essential parfums'], models: ['bois imperial'], score: 660 },
      { brands: ['louis vuitton'], models: ['imagination', 'ombre nomade', 'afternoon swim'], score: 665 },
      { brands: ['initio'], models: ['oud for greatness', 'side effect', 'musk therapy'], score: 660 },
      { brands: ['montale'], models: ['arabians tonka', 'roses musk', 'intense cafe'], score: 655 },
      { brands: ['maison crivelli'], models: ['hibiscus mahajad', 'oud maracuja'], score: 660 },
      { brands: ['armaf'], models: ['club de nuit untold', 'club de nuit intense', 'club de nuit white imperiale'], score: 650 },
      { brands: ['french avenue', 'fragrance world'], models: ['blonde empire', 'vulcan feu', 'grandeur', 'aqua pura'], score: 650 },
    ],
    curated: [
      { brands: ['barrois'], models: ['ganymede', 'tilia', 'encelade', 'b683'], score: 520 },
      { brands: ['kurkdjian'], models: ['baccarat rouge 540', 'oud satin mood', 'grand soir', 'gentle fluidity gold', 'gentle fluidity silver', 'amyris', '724'], score: 520 },
      { brands: ['ex nihilo'], models: ['fleur narcotique', 'blue talisman', 'lust in paradise', 'outcast blue', 'brompton immortals', 'speed legends', 'the hedonist', 'spiky muse'], score: 515 },
      { brands: ['parfums de marly', 'marly'], models: ['delina', 'valaya', 'layton', 'althair', 'haltane', 'oriana', 'carlisle', 'pegasus', 'herod', 'oajan', 'sedley', 'percival'], score: 515 },
      { brands: ['byredo'], models: ['bal d afrique', 'mojave ghost', 'blanche', 'gypsy water', 'rouge chaotique', 'bibliotheque', 'black saffron', 'vanille antique'], score: 510 },
      { brands: ['tiziana terenzi', 'terenzi'], models: ['kirke', 'cassiopea', 'andromeda', 'spirito fiorentino', 'draco', 'orion', 'gumin', 'laudano nero', 'delox', 'ursa'], score: 510 },
      { brands: ['xerjoff', 'casamorati'], models: ['erba pura', 'erba gold', 'naxos', 'alexandria ii', 'accento', 'lira', 'la capitale', 'more than words', 'torino21', 'torino 21', 'italica', 'dama bianca', 'renaissance'], score: 510 },
      { brands: ['sospiro'], models: ['erba pura magica', 'vibrato', 'accento overdose', 'basso', 'opera', 'dolce melodia', 'il padrino'], score: 505 },
      { brands: ['amouage'], models: ['guidance', 'reflection', 'interlude', 'jubilation', 'purpose', 'sunshine', 'honour', 'royal tobacco', 'epic', 'overture', 'crimson rocks', 'search'], score: 510 },
      { brands: ['essential parfums'], models: ['bois imperial', 'rose magnetic', 'divine vanille', 'fig infusion', 'nice bergamote'], score: 505 },
      { brands: ['initio'], models: ['oud for greatness', 'side effect', 'musk therapy', 'atomic rose', 'rehab', 'paragon', 'narcotic delight', 'high frequency', 'psychedelic love', 'absolute aphrodisiac'], score: 510 },
      { brands: ['thomas kosmala'], models: ['no 4', 'apres l amour', 'no 10', 'desir du coeur', 'candy'], score: 505 },
      { brands: ['mancera'], models: ['instant crush', 'cedrat boise', 'red tobacco', 'roses vanille', 'amore caffe', 'tonka cola', 'sicily', 'jardin exclusif', 'hindu kush', 'black vanilla', 'french riviera'], score: 505 },
      { brands: ['montale'], models: ['arabians tonka', 'intense cafe', 'roses musk', 'mukhallat', 'starry nights', 'chocolate greedy', 'sensual instinct', 'honey aoud', 'black aoud', 'vanilla cake', 'crazy in love'], score: 505 },
      { brands: ['kilian'], models: ['good girl gone bad', 'angels share', 'love dont be shy', 'rolling in love', 'black phantom', 'playing with the devil', 'moonlight in heaven', 'woman in gold', 'smoking hot', 'intoxicated', 'straight to heaven'], score: 510 },
      { brands: ['tom ford'], models: ['lost cherry', 'bitter peach', 'tobacco vanille', 'soleil blanc', 'oud wood', 'ombre leather', 'black orchid', 'rose prick', 'electric cherry', 'noir extreme', 'fucking fabulous', 'cherry smoke', 'neroli portofino'], score: 510 },
      { brands: ['creed'], models: ['aventus', 'silver mountain water', 'green irish tweed', 'millesime imperial', 'virgin island water', 'carmina', 'queen of silk', 'delphinus', 'centaurus'], score: 510 },
      { brands: ['louis vuitton'], models: ['imagination', 'afternoon swim', 'pacific chill', 'ombre nomade', 'l immensite', 'limmensite', 'meteore', 'attrape reves', 'spell on you', 'symphony', 'les sables roses', 'california dream', 'pacific chill'], score: 515 },
      { brands: ['orto parisi'], models: ['megamare', 'terroni', 'bergamask', 'brutus', 'boccanera', 'seminalis', 'cuoium'], score: 510 },
      { brands: ['nasomatto'], models: ['black afgano', 'narcotic v', 'baraonda', 'pardon', 'duro', 'nudiflorum'], score: 505 },
      { brands: ['maison crivelli'], models: ['hibiscus mahajad', 'oud maracuja', 'tubereuse astrale', 'oud cadenza', 'oud stallion', 'patchouli magnetik', 'ambre chromatique'], score: 510 },
      { brands: ['stephane humbert'], models: ['god of fire', 'pink boa', 'venom incarnat', 'mortal skin', 'sand dance', 'soleil de jeddah'], score: 505 },
      { brands: ['nishane'], models: ['hacivat', 'ani', 'hundred silent ways', 'fan your flames', 'wulong cha', 'nefs'], score: 505 },
      { brands: ['clive christian'], models: ['blonde amber', 'no 1', 'town country', 'jump up and kiss me', 'hedonistic', 'x masculine', 'x feminine'], score: 510 },
      { brands: ['french avenue', 'fragrance world'], models: ['blonde empire', 'amber empire', 'liquid brun', 'royal blend', 'vulcan feu', 'essence de blanc', 'after effect', 'spectre ghost', 'grandeur', 'aqua pura', 'aether', 'glorious oud', 'azzure aoud', 'eclair affair', 'fierte', 'veneno', 'pinnace'], score: 505 },
      { brands: ['armaf'], models: ['club de nuit intense', 'club de nuit untold', 'club de nuit white imperiale', 'club de nuit imperiale', 'club de nuit precieux', 'club de nuit sillage', 'club de nuit milestone', 'club de nuit iconic', 'club de nuit lionheart', 'odyssey mandarin'], score: 500 },
      { brands: ['lattafa'], models: ['khamrah', 'asad', 'yara', 'eclaire', 'badee al oud', 'vintage radio', 'nebras', 'fakhar', 'maahir legacy', 'teriaq', 'her confession', 'angham', 'atlas', 'his confession'], score: 500 },
      { brands: ['afnan'], models: ['9 pm', 'turathi blue', 'supremacy not only intense', 'supremacy collector', 'mystique bouquet', 'supremacy in oud', 'turathi electric'], score: 495 },
      { brands: ['haramain'], models: ['amber oud gold', 'amber oud rouge', 'amber oud tobacco', 'amber oud aqua dubai', 'amber oud ruby', 'detour noir'], score: 495 },
      { brands: ['attar'], models: ['musk kashmir', 'azora', 'hayati', 'khaltat night', 'crystal love', 'queen of sheba', 'floral musk'], score: 500 },
      { brands: ['escentric molecules'], models: ['molecule 01', 'molecule 02', 'escentric 02', 'escentric 01', 'molecule 04', 'molecule 05'], score: 495 },
      { brands: ['juliette has a gun'], models: ['not a perfume', 'superdose', 'pear inc', 'lust for sun', 'ode to dullness', 'miami shake'], score: 490 },
      { brands: ['vilhelm'], models: ['mango skin', 'dear polly', 'poets of berlin', 'room service', 'morning chess', 'sparkling jo'], score: 495 },
      { brands: ['haute fragrance', 'hfc'], models: ['devils intrigue', 'wear love everywhere', 'wrap me in dreams', 'indian venus', 'diamond in the sky', 'party on the moon'], score: 500 },
      { brands: ['dior'], models: ['sauvage', 'miss dior', 'j adore', 'jadore', 'hypnotic poison', 'bois d argent', 'gris dior', 'homme intense', 'homme parfum', 'tobacolor', 'ambre nuit', 'oud ispahan'], score: 495 },
      { brands: ['chanel'], models: ['bleu de chanel', 'coco mademoiselle', 'chance eau tendre', 'chance eau fraiche', 'allure homme sport', 'coco noir', 'coromandel', 'gabrielle'], score: 495 },
      { brands: ['yves saint laurent', 'ysl'], models: ['libre', 'black opium', 'y eau de parfum', 'myslf', 'babycat', 'tuxedo', 'la nuit de l homme'], score: 495 },
      { brands: ['armani'], models: ['stronger with you', 'si', 'acqua di gio parfum', 'my way', 'code parfum', 'rouge malachite'], score: 490 },
      { brands: ['versace'], models: ['eros', 'bright crystal', 'crystal noir', 'dylan blue', 'dylan purple', 'oud noir'], score: 485 },
      { brands: ['carolina herrera'], models: ['good girl', 'bad boy', '212 vip'], score: 485 },
      { brands: ['lancome'], models: ['la vie est belle', 'idole', 'la nuit tresor', 'oud bouquet'], score: 485 },
      { brands: ['gaultier'], models: ['le male elixir', 'le male le parfum', 'le beau', 'scandal', 'la belle', 'ultra male', 'divine'], score: 490 },
      { brands: ['rabanne'], models: ['1 million', 'invictus', 'olympea', 'fame', 'phantom'], score: 485 },
      { brands: ['valentino'], models: ['born in roma', 'uomo intense', 'voce viva'], score: 485 },
      { brands: ['prada'], models: ['paradoxe', 'luna rossa black', 'l homme'], score: 485 },
      { brands: ['givenchy'], models: ['l interdit', 'linterdit', 'gentleman', 'irresistible'], score: 485 },
      { brands: ['bvlgari', 'bulgari'], models: ['tygar', 'man in black', 'orom', 'baciami'], score: 490 },
      { brands: ['roja'], models: ['elysium', 'enigma', 'amber aoud', 'sweetie aoud', 'burlington 1819', 'isola blu', 'oceania'], score: 500 },
      { brands: ['frederic malle'], models: ['portrait of a lady', 'carnal flower', 'musc ravageur', 'promise', 'the moon'], score: 500 },
      { brands: ['memo'], models: ['african leather', 'marfa', 'sintra', 'inle', 'winter palace', 'italian leather', 'irish leather'], score: 495 },
      { brands: ['giardini'], models: ['bianco latte', 'borabora', 'celeste'], score: 500 },
      { brands: ['liquides imaginaires', 'liquides'], models: ['blanche bete', 'dom rosa', 'bloody wood', 'fortis'], score: 495 },
      { brands: ['zarkoperfume'], models: ['pink molecule', 'purple molecule', 'the muse', 'molécule 234', 'cloud collection', 'sending love'], score: 490 },
      { brands: ['bdk'], models: ['gris charnel', 'rouge smoking', 'pas ce soir', 'velvet tonka', 'impadia'], score: 495 },
      { brands: ['penhaligon'], models: ['halfeti', 'babylon', 'blazing mr sam', 'bewitching yasmine', 'lord george', 'cairo'], score: 495 },
      { brands: ['swiss arabian'], models: ['shaghaf oud', 'casablanca'], score: 485 },
      { brands: ['rasasi'], models: ['hawas', 'la yuqawam', 'shuhrah'], score: 485 },
      { brands: ['le labo'], models: ['santal 33', 'another 13', 'the noir 29', 'bergamote 22', 'rose 31'], score: 495 },
      { brands: ['diptyque'], models: ['orpheon', 'fleur de peau', 'eau duelle', 'do son', 'tam dao'], score: 490 },
      { brands: ['kayali'], models: ['vanilla 28', 'yum pistachio', 'yum boujee marshmallow', 'lovefest burning cherry', 'eden juicy apple'], score: 490 },
      { brands: ['vertus'], models: ['narcos is', 'narcosis', 'vanilla oud', 'amber elixir'], score: 490 },
      { brands: ['gritti'], models: ['duchessa', 'gossip night', 'chantilly', 'mango aoud', 'tutu'], score: 485 },
      { brands: ['boadicea'], models: ['blue sapphire', 'complex', 'valiant', 'ardent', 'heroine', 'bodacious'], score: 495 },
      { brands: ['electimuss'], models: ['imperium', 'trajan', 'black caviar', 'amber aquilaria'], score: 490 },
      { brands: ['kajal'], models: ['dahab', 'lamar', 'almasa', 'faris'], score: 485 },
      { brands: ['lorenzo pazzaglia'], models: ['summer hammer', 'sex sea', 'van py rhum', 'cherry ink', 'black sea'], score: 490 },
      { brands: ['franck boclet'], models: ['cocaine', 'tobacco', 'vanille', 'sugar', 'angie'], score: 485 },
      { brands: ['guerlain'], models: ['spiritueuse double vanille', 'tobacco honey', 'shalimar', 'mon guerlain', 'l homme ideal', 'angelique noire', 'santal royal'], score: 490 },
      { brands: ['mugler', 'thierry'], models: ['angel', 'alien'], score: 485 },
      { brands: ['azzaro'], models: ['most wanted', 'wanted by night'], score: 480 },
      { brands: ['viktor'], models: ['spicebomb', 'flowerbomb'], score: 480 },
      { brands: ['boss'], models: ['bottled elixir', 'bottled absolu', 'the scent magnetic'], score: 480 },
      { brands: ['burberry'], models: ['goddess', 'her elixir', 'her eau de parfum'], score: 480 },
    ],
    analogTargets: [
      'baccarat rouge', 'ganymede', 'fleur narcotique', 'delina', 'valaya', 'erba pura', 'angels share',
      'althair', 'aventus', 'imagination', 'god of fire', 'blonde amber', 'side effect', 'oud for greatness',
      'lost cherry', 'bianco latte', 'guidance', 'sauvage elixir', 'tygar', 'megamare', 'blue talisman',
      'oud maracuja', 'hibiscus mahajad', 'naxos', 'le male elixir', 'layton', 'good girl gone bad', 'paragon',
    ],
    authenticNotesStrong: [
      'акигалавуд', 'шафран', 'серая амбра', 'амброксан', 'амброкс', 'минерал', 'уд', 'личи', 'турецкая роза',
      'малина', 'манго', 'маракуйя', 'груша', 'жареный сахар', 'жженый сахар', 'карамель', 'мускус', 'амбра',
      'кожа', 'ладан', 'тубероза', 'османтус', 'бобы тонка', 'ваниль', 'розовый перец', 'пачули', 'iso e',
    ],
    authenticNotesSupport: ['роза', 'жасмин', 'бергамот', 'мандарин', 'персик', 'вишня', 'коньяк', 'табак', 'кедр', 'сандал'],
    nameKeywordsStrong: [
      /\b(?:extrait\s+de\s+parfum|extrait|elixir|absolu|sillage|intense|superdose|overdose|narcotique|narcotic|molecule|molecular|imperial|imperiale|precieux|untold|beast|extreme|parfum\s+extrait)\b/i,
      /(?:шлейф|экстракт|эликсир|абсолю|интенс)/i,
    ],
    excludeNameRe: /\b(?:eau\s+fraiche|cologne\s+splash|body\s+splash)\b/i,
    minAuthenticNoteMatches: 3,
    includeHitsWithNotes: true,
  },
  {
    slug: 'office',
    id: 'office',
    title: 'В офис и на учёбу',
    shortTitle: 'В офис / учёбу',
    badge: 'Свежесть · Чистота',
    description:
      'Элегантные, политкорректные и чистые ароматы с деликатным шлейфом. Звучат благородно и сдержанно, не перегружают пространство в офисе, аудитории и на деловых встречах. Ноты белой рубашки, минеральной свежести, зелёного чая, ириса и мягкого мускуса.',
    notesPill: ['Бергамот', 'Амброксан', 'Белый мускус', 'Ирис', 'Зелёный чай', 'Морская соль', 'Ветивер'],
    signatureHeroes: [
      { brands: ['creed'], models: ['aventus', 'silver mountain water', 'green irish tweed'], score: 665 },
      { brands: ['byredo'], models: ['blanche', 'gypsy water', 'mojave ghost'], score: 665 },
      { brands: ['escentric molecules'], models: ['molecule 02', 'molecule 01', 'escentric 02'], score: 665 },
      { brands: ['lacoste'], models: ['pour femme', 'l 12 12 blanc', 'blanc', 'essential'], score: 660 },
      { brands: ['jo malone'], models: ['wood sage', 'english pear', 'peony blush suede'], score: 660 },
      { brands: ['versace'], models: ['pour homme', 'bright crystal', 'versense'], score: 655 },
      { brands: ['mancera'], models: ['cedrat boise'], score: 655 },
      { brands: ['chanel'], models: ['bleu de chanel', 'chance eau tendre', 'coco mademoiselle'], score: 660 },
      { brands: ['prada'], models: ['l homme', 'lhomme', 'infusion d iris'], score: 660 },
      { brands: ['le labo'], models: ['another 13', 'bergamote 22', 'the matcha 26'], score: 660 },
      { brands: ['diptyque'], models: ['fleur de peau', 'l eau papier', 'philosykos'], score: 655 },
      { brands: ['juliette has a gun'], models: ['not a perfume', 'pear inc'], score: 655 },
      { brands: ['attar'], models: ['musk kashmir', 'azora'], score: 655 },
      { brands: ['coach'], models: ['blue', 'for men', 'floral'], score: 650 },
      { brands: ['louis vuitton'], models: ['imagination', 'meteore', 'l immensite'], score: 660 },
      { brands: ['hermes'], models: ['terre d hermes', 'un jardin', 'h24'], score: 655 },
      { brands: ['narciso rodriguez'], models: ['pure musc'], score: 655 },
      { brands: ['kurkdjian'], models: ['724', 'aqua universalis', 'gentle fluidity silver'], score: 655 },
    ],
    curated: [
      { brands: ['creed'], models: ['aventus', 'aventus cologne', 'silver mountain water', 'green irish tweed', 'original vetiver', 'millesime imperial', 'spring flower', 'wind flowers', 'himalaya', 'royal water', 'royal oud'], score: 500 },
      { brands: ['lacoste'], models: ['pour femme', 'l 12 12 blanc', 'l1212 blanc', 'blanc', 'white', 'essential', 'touch of pink', 'eau de lacoste', 'pour homme', 'match point'], score: 500 },
      { brands: ['escentric molecules'], models: ['molecule 01', 'molecule 02', 'escentric 01', 'escentric 02', 'molecule 04', 'molecule 05', 'escentric 04', 'escentric 05'], score: 500 },
      { brands: ['byredo'], models: ['blanche', 'gypsy water', 'mojave ghost', 'bal d afrique', 'inflorescence', 'la tulipe', 'super cedar', 'de los santos', 'young rose', 'rose of no mans land', 'flowerhead'], score: 500 },
      { brands: ['versace'], models: ['pour homme', 'bright crystal', 'man eau fraiche', 'versense', 'dylan purple', 'dylan blue', 'dylan turquoise', 'yellow diamond'], score: 495 },
      { brands: ['jo malone'], models: ['wood sage', 'english pear', 'peony blush suede', 'blackberry bay', 'wild bluebell', 'lime basil mandarin', 'nectarine blossom', 'earl grey cucumber', 'silver birch', 'poppy barley', 'mimosa cardamom', 'fig lotus'], score: 495 },
      { brands: ['mancera'], models: ['cedrat boise', 'aoud lemon mint', 'french riviera', 'soleil d italie', 'melody of the sun', 'wind wood', 'vetiver sensuel', 'wave musk'], score: 490 },
      { brands: ['coach'], models: ['blue', 'for men', 'floral', 'dreams', 'green', 'open road', 'platinum', 'love', 'wild rose'], score: 490 },
      { brands: ['chanel'], models: ['bleu de chanel', 'chance eau tendre', 'chance eau fraiche', 'coco mademoiselle l eau', 'coco mademoiselle', 'allure homme sport', 'gabrielle', 'no 5 l eau', 'paris biarritz', 'paris venise', 'paris riviera', 'cristalle', 'platinum egoiste', 'chance eau vive', 'jersey', '1957', 'boy'], exclude: ['coco noir', 'le lion', 'coromandel'], score: 500 },
      { brands: ['dior'], models: ['sauvage eau de toilette', 'sauvage eau de parfum', 'homme 2020', 'homme sport', 'homme cologne', 'homme eau de toilette', 'miss dior blooming bouquet', 'miss dior eau de toilette', 'j adore parfum d eau', 'j adore eau de parfum', 'gris dior', 'diorissimo', 'higher', 'eau sauvage', 'lucky', 'sakura', 'the cachemire'], exclude: ['elixir', 'hypnotic', 'poison', 'addict', 'tobacolor', 'oud ispahan', 'homme parfum'], score: 495 },
      { brands: ['armani'], models: ['acqua di gio', 'acqua di gioia', 'ocean di gioia', 'the yulong', 'code eau de toilette', 'eau pour homme', 'vetiver d hiver', 'jasmin kusamono', 'pivoine suzhou', 'my way'], exclude: ['stronger with you', 'profumo', 'absolu', 'oud', 'myrrhe'], score: 490 },
      { brands: ['prada'], models: ['l homme', 'lhomme', 'infusion d iris', 'infusion de cedre', 'infusion d amande', 'luna rossa carbon', 'luna rossa ocean', 'luna rossa sport', 'luna rossa eau de toilette', 'paradoxe', 'la femme'], exclude: ['black', 'intense', 'candy'], score: 495 },
      { brands: ['yves saint laurent', 'ysl'], models: ['y eau de parfum', 'y eau de toilette', 'y eau fraiche', 'myslf', 'libre eau de toilette', 'l homme', 'lhomme'], exclude: ['la nuit', 'black opium', 'babycat', 'tuxedo', 'le parfum', 'elixir'], score: 490 },
      { brands: ['hermes'], models: ['terre d hermes', 'un jardin', 'h24', 'voyage d hermes', 'eau des merveilles', 'kelly caleche', 'jour d hermes', 'twilly', 'eau de pamplemousse', 'eau de narcisse', 'osmose', 'rhubarbe'], exclude: ['ambre narguile', 'agar ebene', 'oud'], score: 495 },
      { brands: ['le labo'], models: ['another 13', 'bergamote 22', 'the matcha 26', 'gaiac 10', 'rose 31', 'lavande 31', 'amarette', 'neroli 36', 'lys 41', 'baie 19', 'fleur d oranger'], score: 495 },
      { brands: ['diptyque'], models: ['fleur de peau', 'l eau papier', 'philosykos', 'do son', 'eau rose', 'eau des sens', 'orpheon', 'tam dao', 'eau de minthe', 'il io', 'olio'], score: 495 },
      { brands: ['margiela'], models: ['lazy sunday morning', 'bubble bath', 'when the rain stops', 'sailing day', 'matcha meditation', 'springtime in a park', 'under the lemon trees', 'flower market'], score: 490 },
      { brands: ['juliette has a gun'], models: ['not a perfume', 'pear inc', 'ode to dullness', 'musc invisible', 'moscow mule', 'anyway', 'sunny side up'], score: 490 },
      { brands: ['essential parfums'], models: ['nice bergamote', 'the musc', 'fig infusion', 'mon vetiver', 'bois imperial', 'orange x santal', 'rose magnetic'], score: 495 },
      { brands: ['attar'], models: ['musk kashmir', 'azora', 'floral musk', 'second skin'], score: 490 },
      { brands: ['parfums de marly', 'marly'], models: ['percival', 'sedley', 'greenley', 'galloway', 'valaya', 'delina la rosee', 'perseus', 'castley'], score: 490 },
      { brands: ['louis vuitton'], models: ['imagination', 'meteore', 'l immensite', 'limmensite', 'spell on you', 'heures d absence', 'california dream', 'afternoon swim', 'pacific chill', 'apogee', 'rose des vents', 'sur la route', 'orages'], score: 495 },
      { brands: ['nishane'], models: ['wulong cha', 'hacivat', 'ege', 'colognise', 'ambe', 'boz'], exclude: ['oud'], score: 490 },
      { brands: ['acqua di parma'], models: ['colonia', 'fico di amalfi', 'arancia di capri', 'bergamotto di calabria', 'mirto di panarea', 'cipresso di toscana', 'yuzu', 'osmanthus', 'magnolia', 'peonia', 'rosa nobile'], exclude: ['oud', 'leather', 'ambre'], score: 490 },
      { brands: ['bvlgari', 'bulgari'], models: ['omnia crystalline', 'omnia amethyste', 'omnia coral', 'pour homme', 'au the blanc', 'au the vert', 'au the bleu', 'aqva', 'wood neroli', 'glacial essence', 'rain essence', 'tygar'], exclude: ['man in black', 'jasmin noir', 'orom'], score: 490 },
      { brands: ['chloe'], models: ['eau de parfum', 'nomade', 'roses de chloe', 'love story', 'atelier des fleurs', 'cedrus', 'magnolia alba', 'l eau', 'naturelle', 'lumineuse'], score: 485 },
      { brands: ['narciso rodriguez'], models: ['pure musc', 'for her eau de toilette', 'bleu noir eau de toilette', 'all of me', 'cristal', 'poudree', 'fleur musc'], exclude: ['noir rose', 'oud'], score: 485 },
      { brands: ['lanvin'], models: ['eclat d arpege', 'eclat darpege', 'modern princess', 'marry me', 'rumeur 2 rose', 'jeanne', 'a girl in capri', 'eclat de fleurs'], score: 485 },
      { brands: ['moschino'], models: ['toy 2', 'i love love', 'funny', 'fresh couture', 'toy 2 pearl'], exclude: ['toy boy'], score: 480 },
      { brands: ['dolce', 'd g'], models: ['light blue', 'l imperatrice', 'limperatrice', 'k eau de toilette', 'k eau de parfum', 'q eau de parfum', 'dolce'], exclude: ['the one', 'devotion', 'intense', 'velvet'], score: 485 },
      { brands: ['gucci'], models: ['bloom', 'flora gorgeous gardenia', 'flora gorgeous jasmine', 'guilty pour homme', 'memoire d une odeur', 'bamboo', 'envy'], exclude: ['elixir', 'oud', 'absolute'], score: 480 },
      { brands: ['boss'], models: ['bottled eau de toilette', 'bottled infinite', 'bottled tonic', 'boss alive', 'hugo man', 'ma vie', 'jour', 'bottled night', 'boss orange'], exclude: ['elixir', 'absolu', 'oud'], score: 480 },
      { brands: ['montblanc'], models: ['explorer', 'legend', 'signature', 'individuel', 'starwalker', 'presence'], exclude: ['night', 'extreme'], score: 485 },
      { brands: ['calvin klein'], models: ['ck one', 'eternity', 'truth', 'sheer beauty', 'ck be', 'ck everyone', 'defy', 'in2u'], score: 480 },
      { brands: ['elizabeth arden'], models: ['green tea', 'white tea', '5th avenue', 'pretty'], score: 480 },
      { brands: ['marc jacobs'], models: ['daisy', 'perfect', 'eau so fresh'], score: 480 },
      { brands: ['ex nihilo'], models: ['blue talisman', 'the hedonist', 'lust in paradise', 'fleur narcotique', 'cologne 352', 'iris porcelana', 'vetiver moloko', 'viper green', 'speed legends'], score: 490 },
      { brands: ['vilhelm'], models: ['dear polly', 'room service', 'opus kore', 'basilico fellini', 'morning chess', 'sparkling jo', 'don t tell jasmin'], score: 485 },
      { brands: ['clean'], models: ['skin', 'warm cotton', 'rain', 'fresh laundry', 'radiant nectar', 'sparkling sugar', 'pure soap', 'acqua neroli'], score: 485 },
      { brands: ['zarkoperfume'], models: ['the muse', 'pink molecule', 'molecule 234', '234 38', 'purple molecule', 'e l', 'cloud collection'], score: 485 },
      { brands: ['penhaligon'], models: ['juniper sling', 'luna', 'quercus', 'blenheim bouquet', 'endymion', 'artemisia', 'elisabethan rose', 'empressa', 'castile', 'savoy steam'], score: 485 },
      { brands: ['tom ford'], models: ['grey vetiver', 'neroli portofino', 'white suede', 'soleil neige', 'costa azzurra', 'eau de soleil blanc', 'beau de jour', 'oud minerale', 'soleil blanc'], score: 490 },
      { brands: ['kurkdjian'], models: ['aqua universalis', 'aqua vitae', 'aqua celestia', '724', 'gentle fluidity silver', 'amyris femme', 'amyris homme', 'petit matin', 'aqua media'], score: 495 },
      { brands: ['initio'], models: ['musk therapy', 'rehab', 'paragon'], score: 485 },
      { brands: ['frederic malle'], models: ['l eau d hiver', 'en passant', 'vetiver extraordinaire', 'cologne indelebile', 'bigarade concentree', 'geranium pour monsieur', 'iris poudre'], score: 485 },
      { brands: ['atelier cologne'], models: ['orange sanguine', 'clementine california', 'oolang infini', 'pomelo paradis', 'cedrat enivrant', 'pacific lime', 'bergamote soleil', 'musc imperial'], score: 485 },
      { brands: ['kenzo'], models: ['l eau par kenzo', 'l eau kenzo', 'flower', 'homme eau de toilette', 'world'], score: 480 },
      { brands: ['issey miyake'], models: ['l eau d issey', 'leau dissey', 'a drop d issey', 'fusion d issey'], score: 480 },
      { brands: ['davidoff'], models: ['cool water', 'zino', 'adventure'], score: 475 },
      { brands: ['bdk'], models: ['bouquet de hongrie', 'citrus riviera', 'sel d argent', '312 saint honore', 'villa neroli'], score: 485 },
      { brands: ['afnan'], models: ['turathi blue', 'mystique bouquet', '9 am dive', 'supremacy silver', 'supremacy in heaven', 'turathi electric', 'modest pour homme'], score: 480 },
      { brands: ['french avenue', 'fragrance world'], models: ['essence de blanc', 'royal blanc', 'aether', 'one self', 'varakh silver', 'night club', 'pinnace', 'divin asylum', 'imperium'], exclude: ['noir'], score: 480 },
      { brands: ['armaf'], models: ['club de nuit intense', 'club de nuit sillage', 'club de nuit iconic', 'club de nuit milestone', 'club de nuit woman', 'odyssey mega', 'odyssey aqua', 'odyssey tyrant', 'hunter'], exclude: ['untold', 'lionheart'], score: 480 },
      { brands: ['lattafa'], models: ['fakhar', 'maahir legacy', 'liam grey', 'suqraat', 'sheikh al shuyukh final', 'qaed', 'art of arabia i', 'pisa'], exclude: ['khamrah', 'asad', 'oud', 'badee', 'yara', 'eclaire'], score: 475 },
      { brands: ['trussardi'], models: ['donna', 'my name', 'uomo', 'riflesso', 'pure jasmine', 'sound of donna'], score: 475 },
      { brands: ['guerl', 'guerlain'], models: ['vetiver', 'l instant', 'champs elysees', 'idylle', 'aqua allegoria', 'homme eau de parfum', 'habit rouge eau de toilette'], exclude: ['shalimar', 'double vanille', 'tobacco', 'santal royal'], score: 480 },
      { brands: ['lancome'], models: ['idole', 'miracle', 'o de lancome'], exclude: ['nectar', 'intense'], score: 475 },
      { brands: ['givenchy'], models: ['pour homme', 'blue label', 'irresistible', 'gentleman cologne', 'very irresistible', 'ange ou demon le secret', 'live irresistible'], exclude: ['rouge', 'intense', 'reserve'], score: 480 },
      { brands: ['cartier'], models: ['declaration', 'baiser vole', 'eau de cartier', 'carats', 'rivieres'], score: 480 },
      { brands: ['xerjoff'], models: ['nio', 'renaissance', 'torino21', 'torino 21', 'kobe', 'uden', 'mefisto', 'fiero', '40 knots'], score: 485 },
      { brands: ['sospiro'], models: ['vibrato', 'basso'], score: 485 },
      { brands: ['amouage'], models: ['reflection', 'honour', 'dia', 'ciel', 'beach hut', 'lyric', 'search', 'meander'], score: 485 },
      { brands: ['roja'], models: ['elysium', 'burlington 1819', 'oceania', 'isola blu', 'scandal pour homme'], score: 485 },
      { brands: ['jimmy choo'], models: ['man ice', 'man blue', 'man aqua', 'floral', 'l eau'], score: 475 },
      { brands: ['carolina herrera'], models: ['212 men', '212 nyc', '212 heroes', 'ch men', 'bad boy cobalt'], exclude: ['good girl', 'extreme', 'prive', 'elixir'], score: 475 },
      { brands: ['valentino'], models: ['born in roma yellow', 'born in roma green', 'uomo eau de toilette', 'voce viva'], exclude: ['intense', 'extradose', 'noir'], score: 475 },
      { brands: ['tiffany'], models: ['tiffany co', 'love for her', 'love for him', 'rose gold', 'sheer'], score: 475 },
      { brands: ['salvatore ferragamo', 'ferragamo'], models: ['incanto', 'signorina', 'acqua essenziale', 'f by ferragamo', 'bright leather'], exclude: ['misteriosa', 'signature', 'tiramisu'], score: 470 },
      { brands: ['clinique'], models: ['happy'], score: 470 },
      { brands: ['goldfield'], models: ['pacific rock moss', 'bohemian lime', 'ingenious ginger'], score: 480 },
      { brands: ['ormonde jayne'], models: ['osmanthus', 'champaca', 'qi', 'levant', 'verbena'], score: 475 },
      { brands: ['miller harris'], models: ['tea tonique', 'lumiere doree', 'scherzo', 'secret gardenia'], score: 475 },
      { brands: ['l artisan', 'lartisan'], models: ['mure et musc', 'passage d enfer', 'premier figuier', 'la chasse aux papillons'], score: 475 },
    ],
    analogTargets: [
      'aventus', 'imagination', 'silver mountain water', 'green irish tweed', 'millesime imperial', 'bleu de chanel',
      'valaya', 'musk therapy', 'tygar', 'blue talisman', 'greenley', 'elysium', 'y eau de parfum', 'myslf',
      'coco mademoiselle', 'delina', 'fleur narcotique', 'gentle fluidity silver', 'pacific chill', 'afternoon swim',
      'invictus platinum', 'sauvage', 'bois imperial',
    ],
    authenticNotesStrong: [
      'белый мускус', 'альдегид', 'амброксан', 'бергамот', 'зеленый чай', 'зелёный чай', 'белый чай', 'чай улун',
      'матча', 'ирис', 'корень ириса', 'пион', 'ландыш', 'фрезия', 'белая замша', 'хлопок', 'чистое белье',
      'морская соль', 'ветивер', 'нероли', 'петитгрейн', 'белый кедр', 'виргинский кедр', 'бамбук', 'лотос',
      'фиалка', 'лист фиалки', 'груша', 'белый персик', 'грейпфрут', 'лимон', 'лаванда', 'шалфей', 'розмарин',
      'можжевельник', 'кипарис', 'ангелика', 'амбретта', 'iso e', 'магнолия', 'инжир', 'лист инжира',
    ],
    authenticNotesSupport: ['мандарин', 'жасмин', 'роза', 'мускус', 'кедр', 'яблоко', 'огурец', 'мята', 'базилик', 'сандал'],
    nameKeywordsStrong: [
      /\b(?:blanche|blanc|white|clean|cotton|pure\s+mus[ck]|skin|papier|linen|soap|silk|sheer|light|l\s*eau|pour\s+homme|pour\s+femme|green\s+tea|white\s+tea|matcha|oolong|bergamot|vetiver|iris|peony|neroli|cedar|silver|molecule|infusion|crystalline|blooming|tendre|fresh|cologne|homme\s+sport|eau\s+fraiche|blue\s+label|office|business|classic|signature)\b/i,
      /(?:белый\s+мускус|чистот|хлопок|зелен\w*\s+чай|белый\s+чай|ирис|пион|ветивер|бергамот|свеж|нероли|офис)/i,
    ],
    nameKeywordsSupport: [
      /\b(?:blue|bleu|aqua|acqua|sport|eau\s+de\s+toilette|gardenia|magnolia|freesia|lotus|bamboo|pear|sage|lavender|mint|citrus|lime|lemon|orange|grapefruit|floral|rose|jasmine)\b/i,
    ],
    excludeNameRe: HEAVY_EXCLUDE_FOR_FRESH_RE,
    minAuthenticNoteMatches: 2,
  },
  {
    slug: 'summer',
    id: 'summer',
    title: 'Летняя свежесть и цитрусовый бриз',
    shortTitle: 'Летняя свежесть',
    badge: 'Цитрусы · Акватика · Море',
    description:
      'Освежающие цитрусовые фреши, средиземноморский морской бриз, морозная мята, сочное манго, инжир и терпкий зелёный чай. Дарят лёгкую прохладу в жару, идеально подходят для отпуска, спорта и солнечных дней.',
    notesPill: ['Морской бриз', 'Мята', 'Красный апельсин', 'Грейпфрут', 'Манго', 'Морская соль', 'Лимон'],
    signatureHeroes: [
      { brands: ['louis vuitton'], models: ['afternoon swim', 'pacific chill', 'imagination', 'california dream', 'on the beach'], score: 675 },
      { brands: ['dolce', 'd g'], models: ['light blue', 'l imperatrice', 'limperatrice'], score: 670 },
      { brands: ['versace'], models: ['man eau fraiche', 'eros', 'dylan turquoise', 'bright crystal'], exclude: ['flame', 'najim', 'parfum'], score: 665 },
      { brands: ['creed'], models: ['silver mountain water', 'virgin island water', 'millesime imperial', 'aventus cologne'], score: 670 },
      { brands: ['tom ford'], models: ['neroli portofino', 'soleil blanc', 'mandarino di amalfi', 'costa azzurra'], score: 665 },
      { brands: ['xerjoff'], models: ['torino21', 'torino 21', 'renaissance', 'nio', 'erba pura'], score: 665 },
      { brands: ['acqua di parma'], models: ['fico di amalfi', 'arancia di capri', 'bergamotto di calabria', 'mandarino di sicilia'], score: 665 },
      { brands: ['hermes'], models: ['un jardin', 'terre d hermes eau givree', 'eau d orange verte'], score: 660 },
      { brands: ['guerlain'], models: ['aqua allegoria', 'mandarine basilic', 'bergamote calabria', 'herba fresca'], score: 660 },
      { brands: ['parfums de marly', 'marly'], models: ['sedley', 'greenley', 'perseus'], score: 660 },
      { brands: ['sospiro'], models: ['vibrato'], score: 665 },
      { brands: ['armani'], models: ['acqua di gio', 'acqua di gioia', 'ocean di gioia'], score: 660 },
      { brands: ['chanel'], models: ['chance eau fraiche', 'allure homme sport', 'paris riviera'], score: 660 },
      { brands: ['bvlgari', 'bulgari'], models: ['tygar', 'aqva'], score: 660 },
      { brands: ['orto parisi'], models: ['megamare'], score: 660 },
      { brands: ['stephane humbert'], models: ['god of fire', 'mango kiss'], score: 660 },
      { brands: ['vilhelm'], models: ['mango skin'], score: 660 },
      { brands: ['margiela'], models: ['beach walk', 'sailing day', 'under the lemon trees'], score: 655 },
      { brands: ['nishane'], models: ['wulong cha', 'ege'], score: 655 },
      { brands: ['goldfield'], models: ['pacific rock moss', 'bohemian lime'], score: 655 },
    ],
    curated: [
      { brands: ['versace'], models: ['eros', 'man eau fraiche', 'bright crystal', 'pour homme', 'dylan turquoise', 'versense', 'eros energy', 'yellow diamond'], exclude: ['flame', 'najim', 'crystal noir', 'oud noir', 'eros parfum'], score: 500 },
      { brands: ['dolce', 'd g'], models: ['light blue', 'l imperatrice', 'limperatrice', 'summer vibes', 'capri in love', 'k eau de toilette', 'dolce lily', 'dolce blue jasmine'], exclude: ['the one', 'devotion', 'velvet'], score: 500 },
      { brands: ['creed'], models: ['silver mountain water', 'virgin island water', 'millesime imperial', 'aventus cologne', 'neroli sauvage', 'jardin d amalfi', 'erolfa', 'green irish tweed', 'original vetiver'], score: 500 },
      { brands: ['louis vuitton'], models: ['afternoon swim', 'pacific chill', 'imagination', 'california dream', 'on the beach', 'sun song', 'city of stars', 'cactus garden', 'l immensite', 'limmensite', 'meteore', 'symphony'], score: 510 },
      { brands: ['coach'], models: ['blue', 'green', 'dreams', 'open road', 'for men', 'floral'], score: 490 },
      { brands: ['armani'], models: ['acqua di gio', 'acqua di gioia', 'ocean di gioia', 'sky di gioia', 'the yulong', 'cypress pantelleria', 'vetiver d hiver', 'sun di gioia', 'terra di gioia'], exclude: ['stronger with you', 'code', 'oud', 'myrrhe'], score: 495 },
      { brands: ['acqua di parma'], models: ['arancia di capri', 'fico di amalfi', 'bergamotto di calabria', 'mirto di panarea', 'cipresso di toscana', 'chinotto di liguria', 'mandarino di sicilia', 'colonia', 'yuzu', 'buongiorno'], exclude: ['oud', 'leather', 'ambre'], score: 500 },
      { brands: ['tom ford'], models: ['neroli portofino', 'soleil blanc', 'eau de soleil blanc', 'mandarino di amalfi', 'costa azzurra', 'azure lime', 'sole di positano', 'fleur de portofino', 'oud minerale', 'soleil brulant'], score: 500 },
      { brands: ['xerjoff', 'casamorati'], models: ['torino21', 'torino 21', 'renaissance', 'nio', 'kobe', 'uden', '40 knots', 'erba pura', 'cruz del sur ii', 'fiero', 'mefisto', 'accento', 'torino 22'], score: 500 },
      { brands: ['sospiro'], models: ['vibrato', 'basso', 'erba pura magica', 'marimba'], score: 500 },
      { brands: ['parfums de marly', 'marly'], models: ['sedley', 'greenley', 'percival', 'perseus', 'delina la rosee', 'galloway', 'valaya'], score: 495 },
      { brands: ['orto parisi'], models: ['megamare', 'bergamask'], score: 500 },
      { brands: ['profumum roma'], models: ['acqua di sale', 'acqua viva', 'ichnusa', 'dambrosia'], score: 495 },
      { brands: ['jo malone'], models: ['wood sage', 'lime basil mandarin', 'grapefruit', 'nectarine blossom', 'blackberry bay', 'orange blossom', 'sea daffodil', 'frangipani', 'beach blossom', 'english pear', 'wild bluebell', 'yuja', 'star magnolia'], score: 495 },
      { brands: ['hermes'], models: ['un jardin', 'eau d orange verte', 'eau de rhubarbe', 'eau de citron noir', 'eau de pamplemousse', 'eau de mandarine', 'terre d hermes eau givree', 'eau tres fraiche', 'h24', 'eau des merveilles bleue', 'voyage'], exclude: ['ambre narguile', 'agar ebene'], score: 495 },
      { brands: ['chanel'], models: ['chance eau fraiche', 'chance eau tendre', 'chance eau vive', 'allure homme sport', 'paris riviera', 'paris biarritz', 'paris deauville', 'bleu de chanel eau de toilette', 'cristalle eau verte', 'eau de cologne'], exclude: ['coco noir', 'le lion', 'coromandel'], score: 495 },
      { brands: ['dior'], models: ['homme cologne', 'homme sport', 'sauvage eau forte', 'sauvage eau de toilette', 'dioriviera', 'eden roc', 'escale a portofino', 'miss dior blooming bouquet', 'addict eau fraiche', 'eau sauvage', 'j adore in joy', 'lucky'], exclude: ['elixir', 'hypnotic', 'poison', 'tobacolor', 'homme parfum'], score: 495 },
      { brands: ['guerlain'], models: ['aqua allegoria', 'mandarine basilic', 'bergamote calabria', 'herba fresca', 'pamplelune', 'nerolia vetiver', 'orange soleia', 'pera granita', 'granada salvia', 'rosa rossa', 'coconut fizz', 'flora salvaggia', 'florabloom', 'nettare di sole', 'l homme ideal cologne', 'l homme ideal cool', 'vetiver'], exclude: ['shalimar', 'double vanille', 'tobacco'], score: 500 },
      { brands: ['margiela'], models: ['beach walk', 'sailing day', 'under the lemon trees', 'never ending summer', 'from the garden', 'bubble bath', 'when the rain stops', 'lazy sunday morning'], score: 495 },
      { brands: ['byredo'], models: ['sundazed', 'pulp', 'bal d afrique', 'blanche', 'gypsy water', 'mojave ghost', 'young rose', 'inflorescence', 'la tulipe', 'de los santos'], score: 490 },
      { brands: ['goldfield'], models: ['pacific rock moss', 'bohemian lime', 'sunset hour', 'ingenious ginger', 'southern bloom', 'island lush'], score: 495 },
      { brands: ['nishane'], models: ['wulong cha', 'ege', 'hacivat', 'colognise', 'ambe', 'ambras'], exclude: ['oud'], score: 495 },
      { brands: ['ex nihilo'], models: ['blue talisman', 'lust in paradise', 'cologne 352', 'speed legends', 'the hedonist', 'fleur narcotique', 'viper green', 'venenum kiss'], score: 495 },
      { brands: ['kurkdjian'], models: ['aqua universalis', 'aqua celestia', 'aqua vitae', 'aqua media', 'gentle fluidity silver', 'petit matin', '724', 'amyris femme'], score: 495 },
      { brands: ['atelier cologne'], models: ['orange sanguine', 'clementine california', 'pomelo paradis', 'pacific lime', 'cedrat enivrant', 'bergamote soleil', 'oolang infini', 'clémentine', 'lemon island'], score: 495 },
      { brands: ['mancera'], models: ['cedrat boise', 'french riviera', 'sicily', 'soleil d italie', 'aoud lemon mint', 'wave musk', 'melody of the sun', 'holidays', 'coco vanille', 'fig extasy', 'jardin exclusif'], score: 490 },
      { brands: ['montale'], models: ['soleil de capri', 'herbal aquatica', 'intense tiare', 'mango manga', 'day dreams', 'pure gold', 'aqua gold', 'infinity', 'lucky candy', 'sandflowers'], score: 485 },
      { brands: ['bvlgari', 'bulgari'], models: ['aqva', 'tygar', 'omnia coral', 'omnia crystalline', 'omnia paraiba', 'au the vert', 'au the blanc', 'au the bleu', 'man glacial essence', 'man rain essence', 'wood neroli', 'allegra riva solare'], exclude: ['man in black', 'orom'], score: 490 },
      { brands: ['davidoff'], models: ['cool water', 'sea rose', 'wave'], score: 485 },
      { brands: ['kenzo'], models: ['l eau par kenzo', 'l eau kenzo', 'homme marine', 'homme eau de toilette', 'homme indigo', 'aqua kenzo'], score: 485 },
      { brands: ['issey miyake'], models: ['l eau d issey', 'leau dissey', 'sport', 'solar', 'pour homme', 'sel d issey'], score: 485 },
      { brands: ['moschino'], models: ['funny', 'i love love', 'toy 2', 'toy 2 bubble gum', 'toy 2 pearl', 'fresh couture', 'pink fresh'], exclude: ['toy boy'], score: 485 },
      { brands: ['escada'], models: ['sorbetto rosso', 'taj sunset', 'santorini sunrise', 'bali paradise', 'miami blossom', 'brisa cubana', 'cherries in japan', 'fairy love', 'flor del sol', 'summer festival', 'fiesta carioca', 'nectar love', 'island kiss', 'rockin rio', 'tropical punch', 'born in paradise', 'party love', 'chiffin', 'agua del sol'], score: 490 },
      { brands: ['clinique'], models: ['happy'], score: 480 },
      { brands: ['calvin klein'], models: ['ck one', 'ck one summer', 'escape', 'eternity aqua', 'eternity air', 'ck everyone', 'ck be'], score: 480 },
      { brands: ['boss'], models: ['bottled tonic', 'bottled unlimited', 'bottled pacific', 'bottled marine', 'hugo reversed', 'hugo iced', 'hugo man', 'boss alive', 'ma vie'], exclude: ['elixir', 'absolu', 'oud'], score: 480 },
      { brands: ['lacoste'], models: ['l 12 12 blanc', 'blanc', 'eau fraiche', 'vert', 'jaune', 'essential', 'pour femme', 'bleu', 'silver grey'], score: 485 },
      { brands: ['rabanne'], models: ['invictus aqua', 'invictus platinum', 'invictus eau de toilette', 'invictus legend', 'olympea aqua', 'olympea solar', 'olympea flora', 'phantom', 'fame'], exclude: ['1 million', 'victory elixir'], score: 480 },
      { brands: ['gaultier'], models: ['le beau', 'paradise garden', 'le male eau fraiche', 'divine', 'la belle paradise'], exclude: ['elixir', 'ultra male', 'le parfum'], score: 485 },
      { brands: ['valentino'], models: ['born in roma green', 'born in roma coral', 'born in roma yellow', 'donna born in roma green', 'donna born in roma coral'], exclude: ['intense', 'extradose'], score: 480 },
      { brands: ['carolina herrera'], models: ['212', 'bad boy cobalt', 'ch men sport'], exclude: ['good girl', 'extreme', 'prive', 'elixir', 'vip black'], score: 480 },
      { brands: ['vilhelm'], models: ['mango skin', 'basilico fellini', 'sparkling jo', 'morning chess', 'dear polly', 'opus kore'], score: 490 },
      { brands: ['stephane humbert'], models: ['god of fire', 'soleil de jeddah', 'mango kiss', 'pink boa', 'sea my love'], score: 495 },
      { brands: ['essential parfums'], models: ['nice bergamote', 'fig infusion', 'orange x santal', 'mon vetiver', 'bois imperial'], score: 490 },
      { brands: ['bdk'], models: ['citrus riviera', 'sel d argent', 'bouquet de hongrie', 'villa neroli'], score: 490 },
      { brands: ['roja'], models: ['elysium', 'burlington 1819', 'oceania', 'isola blu', 'apex'], score: 495 },
      { brands: ['juliette has a gun'], models: ['pear inc', 'lust for sun', 'vanilla vibes', 'miami shake', 'moscow mule', 'not a perfume', 'ex vetiver'], score: 485 },
      { brands: ['zarkoperfume'], models: ['pink molecule', 'cloud collection', 'sending love', 'youth', 'beach', 'quantum'], score: 485 },
      { brands: ['elizabeth arden'], models: ['green tea', 'white tea', 'sunflowers'], score: 485 },
      { brands: ['simone andreoli'], models: ['malibu', 'leisure in paradise', 'sunplosion', 'pacific park', 'ocean of a midnight', 'fichi', 'tulum', 'mojito'], score: 495 },
      { brands: ['lorenzo pazzaglia'], models: ['summer hammer', 'sex sea', 'esco pazzo', 'black sea', 'dream sea', 'sun gria', 'adam eve'], score: 495 },
      { brands: ['french avenue', 'fragrance world'], models: ['pinnace', 'vulcan feu', 'essence de blanc', 'aether', 'aqua pura', 'divin asylum', 'atlantis', 'tropical kiss', 'night club silver', 'imperium', 'vulcan baie', 'veneno bianco'], exclude: ['noir'], score: 490 },
      { brands: ['armaf'], models: ['club de nuit sillage', 'club de nuit milestone', 'club de nuit iconic', 'odyssey aqua', 'odyssey limoni', 'odyssey mega', 'odyssey tyrant', 'hunter'], exclude: ['untold', 'lionheart', 'intense woman'], score: 485 },
      { brands: ['afnan'], models: ['turathi blue', 'turathi electric', '9 am dive', 'supremacy in heaven', 'rare reef', 'mystique bouquet'], score: 485 },
      { brands: ['rasasi'], models: ['hawas', 'hawas ice', 'hawas tropical', 'fattan'], exclude: ['elixir', 'fire', 'black'], score: 485 },
      { brands: ['haramain'], models: ['amber oud aqua dubai', 'amber oud gold', 'l aventure', 'neroli canvas'], exclude: ['tobacco', 'rouge', 'ruby', 'dubai night'], score: 485 },
      { brands: ['lattafa'], models: ['maahir legacy', 'fakhar', 'suqraat', 'qaed al fursan unlimited', 'yara tous', 'najdia', 'atlas', 'art of arabia i', 'pisa', 'opulent dubai', 'wazeer', 'badee al oud sublime', 'mayar', 'ramz silver', 'hayaati'], exclude: ['khamrah', 'asad', 'maahir black'], score: 485 },
      { brands: ['laboratorio olfattivo'], models: ['mandarino', 'limone', 'pompelmo', 'arancia rossa', 'bergamotto', 'salina', 'need u', 'decou vert', 'nun'], score: 490 },
      { brands: ['diptyque'], models: ['philosykos', 'eau des sens', 'il io', 'do son', 'eau de minthe', 'oyedo', 'l eau de neroli', 'eau moheli'], score: 485 },
      { brands: ['tiziana terenzi', 'terenzi'], models: ['kirke', 'andromeda', 'cassiopea', 'telea', 'cubia', 'atlantide', 'caput mundi', 'foconero', 'aretha', 'gumin'], score: 480 },
      { brands: ['lanvin'], models: ['eclat d arpege', 'a girl in capri', 'modern princess', 'jeanne'], score: 480 },
      { brands: ['trussardi'], models: ['donna', 'delicate rose', 'fresh', 'passeggiata'], score: 475 },
      { brands: ['yves saint laurent', 'ysl'], models: ['y eau fraiche', 'y eau de toilette', 'y eau de parfum', 'myslf', 'libre eau de toilette'], exclude: ['black opium', 'babycat', 'tuxedo', 'le parfum', 'elixir'], score: 480 },
      { brands: ['prada'], models: ['luna rossa ocean', 'luna rossa sport', 'luna rossa eau de toilette', 'infusion de mandarine', 'infusion de fleur'], exclude: ['black', 'candy', 'intense'], score: 480 },
      { brands: ['attar'], models: ['azora', 'al rayhan', 'hayati', 'crystal love'], score: 480 },
      { brands: ['kajal'], models: ['dahab', 'lamar', 'masa', 'kolada', 'airos'], score: 485 },
      { brands: ['gritti'], models: ['pomelo sorrento', 'gossip night', 'mango aoud', 'tutu blanc', 'chantilly', 'marina'], score: 480 },
      { brands: ['room 1015'], models: ['wavechild', 'sonic flower'], score: 485 },
      { brands: ['le labo'], models: ['bergamote 22', 'neroli 36', 'the matcha 26', 'fleur d oranger', 'citron 28', 'limette 37'], score: 485 },
      { brands: ['carner'], models: ['bo bo', 'salado', 'rock star', 'marbella', 'super moon'], score: 480 },
      { brands: ['memo'], models: ['inle', 'il ha do mel', 'tamarindo', 'corfu', 'flam', 'kedu', 'sint'], exclude: ['winter palace', 'leather'], score: 480 },
      { brands: ['maison crivelli'], models: ['citrus batikanga', 'fleur diamantine', 'neroli nasimba', 'absinthe boreale', 'iris malikhan'], score: 480 },
      { brands: ['miller harris'], models: ['tea tonique', 'tangerine vert', 'citron citron', 'lumiere doree'], score: 480 },
      { brands: ['amouage'], models: ['beach hut', 'search', 'reflection', 'sunshine', 'lineage'], score: 485 },
      { brands: ['boadicea'], models: ['green sapphire', 'energizer', 'aqua sapphire'], score: 480 },
      { brands: ['pierre guillaume'], models: ['entre ciel et mer', 'mojito', 'yuzu', 'aqaysos'], score: 480 },
      { brands: ['jimmy choo'], models: ['man ice', 'man aqua', 'man blue', 'floral', 'rose passion'], score: 475 },
      { brands: ['salvatore ferragamo', 'ferragamo'], models: ['incanto shine', 'incanto charms', 'acqua essenziale', 'amo'], exclude: ['misteriosa', 'signature'], score: 475 },
    ],
    analogTargets: [
      'imagination', 'afternoon swim', 'pacific chill', 'silver mountain water', 'millesime imperial', 'greenley',
      'megamare', 'tygar', 'blue talisman', 'god of fire', 'mango kiss', 'elysium', 'wavechild', 'invictus platinum',
      'erba pura', 'bleu de chanel', 'sunkissed goddess', 'y eau de parfum', 'valaya', 'delina', 'fleur narcotique',
    ],
    authenticNotesStrong: [
      'морской бриз', 'морские ноты', 'морская соль', 'морская вода', 'океан', 'акватические ноты', 'вода', 'лед', 'лёд',
      'мята', 'перечная мята', 'лимон', 'сицилийский лимон', 'лайм', 'грейпфрут', 'красный апельсин', 'апельсин',
      'мандарин', 'калабрийский бергамот', 'бергамот', 'цитрон', 'юдзу', 'помело', 'петитгрейн', 'нероли', 'вербена',
      'арбуз', 'дыня', 'манго', 'ананас', 'маракуйя', 'кокос', 'кокосовая вода', 'киви', 'карамбола', 'личи', 'гуава',
      'инжир', 'зеленое яблоко', 'огурец', 'базилик', 'зеленый чай', 'бамбук', 'ревень', 'смородина', 'тиаре', 'франжипани',
    ],
    authenticNotesSupport: ['белый кедр', 'мускус', 'амброксан', 'груша', 'персик', 'пион', 'ландыш', 'фрезия', 'жасмин', 'розмарин', 'имбирь'],
    nameKeywordsStrong: [
      /\b(?:aqua|acqua|fraiche|fraîche|fresh|summer|sun|soleil|beach|ocean|marine|sea|sail(?:ing)?|surf|swim|pool|ice|iced|cool|breeze|splash|citron|lemon|lime|orange|mandarin[eo]?|bergamot(?:to)?|neroli|grapefruit|pamplemousse|yuzu|pomelo|mint|menthe|tropical|mango|coconut|coco|fig|fico|water|sport|cologne|riviera|amalfi|capri|mediterran|island|paradise|lagoon|chill|turquoise|azure|sorbet|mojito|limoni|salina|sale|malibu|miami|santorini|bali|cubana|portofino|positano|sicily|verbena|green\s+tea|rhubarb|watermelon|melon|pineapple|hibiscus|tiare|solar|givree)\b/i,
      /(?:летн|свеж|цитрус|лимон|лайм|грейпфрут|мандарин|апельсин|бергамот|мят|морск|океан|акват|бриз|арбуз|дын|манго|ананас|кокос|пляж|солнц|лёд|лед|тропич)/i,
    ],
    nameKeywordsSupport: [
      /\b(?:blue|bleu|green|vert|light|pure|air|rain|mist|wind|sky|star|crystal|bright|sparkling|energi?y|happy|funny|love|bloom|blossom|garden|jardin|park|spring|day|morning|voyage|escape|dream|wave|coast)\b/i,
    ],
    excludeNameRe: HEAVY_EXCLUDE_FOR_FRESH_RE,
    minAuthenticNoteMatches: 2,
  },
];

const CONFIG_BY_SLUG = new Map<CollectionSlug, CollectionConfig>(
  COLLECTIONS_CONFIG.map(c => [c.slug, c])
);

const collectionCache = new Map<CollectionSlug, CatalogProduct[]>();
let summaryCache: CollectionSummary[] | null = null;

export function clearCollectionsCache() {
  collectionCache.clear();
  summaryCache = null;
}

export function normalizeCollectionSlug(raw?: string | null): CollectionSlug | null {
  if (!raw) return null;
  const key = raw.trim().toLowerCase();
  return SLUG_ALIASES[key] ?? null;
}

export function getCollectionDefinition(rawSlug: string): CollectionMeta | null {
  const slug = normalizeCollectionSlug(rawSlug);
  if (!slug) return null;
  const cfg = CONFIG_BY_SLUG.get(slug);
  if (!cfg) return null;
  return {
    slug: cfg.slug,
    id: cfg.id,
    title: cfg.title,
    shortTitle: cfg.shortTitle,
    badge: cfg.badge,
    description: cfg.description,
    notesPill: cfg.notesPill,
  };
}

interface PreparedProduct {
  eligible: boolean;
  brandNorm: string;
  nameNorm: string;
  hayPadded: string;
  analogPadded: string;
  dedupeKey: string;
  isDecant: boolean;
  authNotes: string[] | null;
}

const PREPARED_CACHE = new WeakMap<CatalogProduct, PreparedProduct>();

function getPrepared(p: CatalogProduct): PreparedProduct {
  let prep = PREPARED_CACHE.get(p);
  if (prep) return prep;

  const eligible =
    p.kind === 'perfume' &&
    p.minPrice > 0 &&
    !JUNK_COLLECTION_BRAND_RE.test((p.brand || '').trim()) &&
    !NON_BOTTLE_RE.test(p.name || '') &&
    (PERFUME_FORMAT_RE.test(p.name || '') || Boolean(p.custom));

  if (!eligible) {
    prep = {
      eligible: false,
      brandNorm: '',
      nameNorm: '',
      hayPadded: '',
      analogPadded: '',
      dedupeKey: '',
      isDecant: false,
      authNotes: null,
    };
    PREPARED_CACHE.set(p, prep);
    return prep;
  }

  const brandNorm = norm(p.brand || '');
  const nameNorm = norm(p.name || '');
  const hayPadded = ` ${brandNorm} ${nameNorm} `;
  const analogPadded = p.analogOf ? ` ${norm(p.analogOf)} ` : '';

  let authNotes: string[] | null = null;
  const own = findExactNotesRule(p.brand, p.name);
  if (own) {
    authNotes = own.all.map(n => n.toLowerCase());
  } else if (p.analogOf) {
    const analog = findExactNotesRule(p.analogOf, p.analogOf);
    if (analog) authNotes = analog.all.map(n => n.toLowerCase());
  }

  prep = {
    eligible: true,
    brandNorm,
    nameNorm,
    hayPadded,
    analogPadded,
    dedupeKey: canonicalModelKey(p),
    isDecant: DECANT_RE.test(p.name || ''),
    authNotes,
  };
  PREPARED_CACHE.set(p, prep);
  return prep;
}

function matchCuratedList(
  rules: CuratedRule[],
  brandNorm: string,
  hayPadded: string
): number {
  let best = 0;
  for (const rule of rules) {
    if (rule.brands && rule.brands.length > 0) {
      const brandOk = rule.brands.some(
        b => brandNorm.includes(b) || hayPadded.includes(` ${b} `)
      );
      if (!brandOk) continue;
    }
    if (rule.exclude && rule.exclude.some(ex => containsPhrase(hayPadded, ex))) {
      continue;
    }
    for (const model of rule.models) {
      if (containsPhrase(hayPadded, model)) {
        const s = rule.score ?? 450;
        if (s > best) best = s;
        break;
      }
    }
  }
  return best;
}

function scoreProductForCollection(
  cfg: CollectionConfig,
  p: CatalogProduct
): { score: number; prep: PreparedProduct } {
  const prep = getPrepared(p);
  if (!prep.eligible) return { score: 0, prep };

  // 1. Signature collection heroes (distinctive Page 1 per collection)
  if (cfg.signatureHeroes && cfg.signatureHeroes.length > 0) {
    const heroScore = matchCuratedList(cfg.signatureHeroes, prep.brandNorm, prep.hayPadded);
    if (heroScore > 0) {
      return { score: heroScore, prep };
    }
  }

  // 2. Curated flagship models (highest accuracy — bypasses generic exclusion unless rule excludes it)
  const curatedScore = matchCuratedList(cfg.curated, prep.brandNorm, prep.hayPadded);
  if (curatedScore > 0) {
    return { score: curatedScore, prep };
  }

  // 2. Verified analogs pointing to a target perfume of this collection
  if (prep.analogPadded && cfg.analogTargets && cfg.analogTargets.length > 0) {
    if (cfg.analogTargets.some(t => containsPhrase(prep.analogPadded, t))) {
      return { score: 340, prep };
    }
  }

  // 3. Reject off-theme perfumes before broader note/keyword matching
  if (cfg.excludeNameRe.test(p.name) || cfg.excludeNameRe.test(prep.hayPadded)) {
    return { score: 0, prep };
  }

  let score = 0;

  // 4. Authentic (non-synthesized) notes pyramid match
  if (prep.authNotes && prep.authNotes.length > 0) {
    let strongHits = 0;
    let supportHits = 0;
    for (const note of prep.authNotes) {
      if (cfg.authenticNotesStrong.some(k => note.includes(k))) strongHits++;
      else if (cfg.authenticNotesSupport.some(k => note.includes(k))) supportHits++;
    }
    const minNeeded = cfg.minAuthenticNoteMatches ?? 2;
    if (strongHits >= minNeeded || (strongHits >= 1 && strongHits + supportHits >= minNeeded + 1)) {
      score = Math.max(score, 220 + strongHits * 25 + supportHits * 8);
    }
  }

  // 5. Explicit thematic keywords in product title
  let nameStrongMatches = 0;
  for (const re of cfg.nameKeywordsStrong) {
    if (re.test(p.name)) nameStrongMatches++;
  }
  let nameSupportMatches = 0;
  if (cfg.nameKeywordsSupport) {
    for (const re of cfg.nameKeywordsSupport) {
      if (re.test(p.name)) nameSupportMatches++;
    }
  }

  if (nameStrongMatches >= 1) {
    const kwScore = 150 + nameStrongMatches * 30 + nameSupportMatches * 15;
    score = Math.max(score, kwScore);
  } else if (cfg.includeHitsWithNotes && p.isHit && (p._hitPriority || 0) >= 500) {
    score = Math.max(score, 240);
  }

  return { score, prep };
}

function buildCollection(slug: CollectionSlug, products: CatalogProduct[]): CatalogProduct[] {
  const cached = collectionCache.get(slug);
  if (cached) return cached;

  const cfg = CONFIG_BY_SLUG.get(slug);
  if (!cfg) return [];

  const candidates: Array<{ product: CatalogProduct; baseScore: number; prep: PreparedProduct }> = [];
  for (let i = 0; i < products.length; i++) {
    const p = products[i];
    const { score: baseScore, prep } = scoreProductForCollection(cfg, p);
    if (baseScore > 0) {
      candidates.push({ product: p, baseScore, prep });
    }
  }

  // Deduplicate by canonical (brand, model) keeping the highest-quality representative
  // (preferring real bottle photo > full bottle over standalone decant > multi-volume > curated score)
  const bestByModel = new Map<string, { product: CatalogProduct; finalScore: number; hasPhoto: boolean }>();

  for (let i = 0; i < candidates.length; i++) {
    const { product: p, baseScore, prep } = candidates[i];
    const img = resolveProductImage(p);
    const hasPhoto = Boolean(img && !img.includes('placeholder'));
    const volCount = p.volumes?.length || 0;

    let finalScore = baseScore;
    if (hasPhoto) finalScore += 1000;
    if (!prep.isDecant) finalScore += 90;
    if (volCount >= 3) finalScore += 30;
    else if (volCount >= 2) finalScore += 15;
    if (p.isHit) finalScore += 35;
    if (p._hitPriority) finalScore += Math.min(80, Math.round(p._hitPriority / 30));

    const prev = bestByModel.get(prep.dedupeKey);
    if (
      !prev ||
      finalScore > prev.finalScore ||
      (finalScore === prev.finalScore && (p.volumes?.length || 0) > (prev.product.volumes?.length || 0))
    ) {
      bestByModel.set(prep.dedupeKey, { product: p, finalScore, hasPhoto });
    }
  }

  const sorted = Array.from(bestByModel.values()).sort((a, b) => {
    if (b.finalScore !== a.finalScore) return b.finalScore - a.finalScore;
    return b.product.reviewsCount * b.product.rating - a.product.reviewsCount * a.product.rating;
  });

  // Ensure rich brand diversity on the first 36 cards (Page 1 & top of Page 2):
  // max 2 perfumes per brand on Page 1, keeping remaining flankers right behind in exact score order
  const pageOneLimit = 36;
  const maxPerBrandTop = 2;
  const topDiverse: CatalogProduct[] = [];
  const deferred: CatalogProduct[] = [];
  const brandCount = new Map<string, number>();

  for (const entry of sorted) {
    if (topDiverse.length < pageOneLimit && entry.hasPhoto) {
      const bKey = canonicalBrandForDedupe(entry.product.brand || '');
      const used = brandCount.get(bKey) || 0;
      if (used < maxPerBrandTop) {
        brandCount.set(bKey, used + 1);
        topDiverse.push(entry.product);
        continue;
      }
    }
    deferred.push(entry.product);
  }

  const ranked = [...topDiverse, ...deferred];
  collectionCache.set(slug, ranked);
  return ranked;
}

export function getCollectionProducts(rawSlug: string, products: CatalogProduct[]): CatalogProduct[] {
  const slug = normalizeCollectionSlug(rawSlug);
  if (!slug) return [];
  return buildCollection(slug, products);
}

export function getAllCollectionsSummary(products: CatalogProduct[]): CollectionSummary[] {
  if (summaryCache) return summaryCache;

  summaryCache = COLLECTIONS_CONFIG.map(cfg => {
    const items = buildCollection(cfg.slug, products);
    let withPhotoCount = 0;
    const previewImages: string[] = [];
    for (const p of items) {
      const img = resolveProductImage(p);
      if (img && !img.includes('placeholder')) {
        withPhotoCount++;
        if (previewImages.length < 4 && !previewImages.includes(img)) {
          previewImages.push(img);
        }
      }
    }
    return {
      slug: cfg.slug,
      id: cfg.id,
      title: cfg.title,
      shortTitle: cfg.shortTitle,
      badge: cfg.badge,
      description: cfg.description,
      notesPill: cfg.notesPill,
      count: items.length,
      withPhotoCount,
      previewImages,
    };
  });

  return summaryCache;
}
