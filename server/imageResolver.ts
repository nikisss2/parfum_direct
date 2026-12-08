import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PUBLIC = path.join(ROOT, 'public');

export const PLACEHOLDER_IMAGE = '/assets/placeholder-product.svg';

export type ConcentrationTag = 'edt' | 'edp' | 'parfum' | 'extrait' | 'cologne';

export interface ImageResolvableProduct {
  name: string;
  brand: string;
  images?: string[];
  kind?: string;
  category?: string;
  categoryName?: string;
  gender?: string;
  concentration?: string;
  custom?: boolean;
}

interface ProductRule {
  must: string[];
  anyBrand?: string[];
  anyOf?: string[];
  exclude?: string[];
  conc?: ConcentrationTag;
  excludeConc?: string[];
  gender?: 'male' | 'female';
  file: string;
}

interface CompiledRule extends ProductRule {
  mustNorm: string[];
  anyBrandNorm?: string[];
  anyOfNorm?: string[];
  excludeNorm?: string[];
  excludeConcSet?: Set<string>;
}

function isGenericStock(url: string): boolean {
  return (
    !url ||
    url.includes('unsplash.com') ||
    url.includes('perfume-luxury-flacon') ||
    url.includes('placeholder-product')
  );
}

function cleanTitle(str: string): string {
  return str
    .replace(/\[[^\]]*(?:аналог|мотив)[^\]]*\]/gi, '')
    .replace(/\([^)]*(?:аналог|мотив)[^)]*\)/gi, '');
}

export function normalizeText(str: string): string {
  return str
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/\bextrait\s+de\s+parfum\b/g, ' extrait ')
    .replace(/\beau\s+de\s+parfum\b/g, ' edp ')
    .replace(/\beau\s+de\s+toilette\b/g, ' edt ')
    .replace(/\beau\s+de\s+cologne\b/g, ' edc ')
    .replace(/\bparfum\s+d\s*['`’]?\s*eau\b/g, ' parfumdeau ')
    .replace(/\bl\s*['`’\s]\s*eau\b/g, ' leau ')
    .replace(/\bj\s*['`’\s]\s*adore\b/g, ' jadore ')
    .replace(/\bl\s*['`’\s]\s*interdit\b/g, ' linterdit ')
    .replace(/\bl\s*['`’\s]\s*homme\b/g, ' lhomme ')
    .replace(/\bl\s*['`’\s]\s*instant\b/g, ' linstant ')
    .replace(/\bl\s*['`’\s]\s*aventure\b/g, ' laventure ')
    .replace(/\bd\s*['`’\s]\s*afrique\b/g, ' dafrique ')
    .replace(/\bd\s*['`’\s]\s*hermes\b/g, ' dhermes ')
    .replace(/\bbade\s*['`’\s]?\s*e\b/g, ' badee ')
    .replace(/\bra\s*['`’\s]\s*ed\b/g, ' raed ')
    .replace(/\bn\s*[°º.]?\s*(\d+)\b/g, ' no $1 ')
    .replace(/\bno\s*[°º.]?\s*(\d+)\b/g, ' no $1 ')
    .replace(/\b9\s*pm\b/g, ' 9pm ')
    .replace(/\b9\s*am\b/g, ' 9am ')
    .replace(/[^a-zа-я0-9\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractConcFromText(txt: string): ConcentrationTag | null {
  const low = txt.toLowerCase();
  if (/(?<![a-z])extrait(?![a-z])|экстракт/.test(low)) return 'extrait';
  if (/(?<![a-z])le\s+parfum(?![a-z])/.test(low)) return 'parfum';
  if (/(?<![a-z])(?:eau\s+de\s+cologne|edc|cologne)(?![a-z])|одеколон|колонь/.test(low)) return 'cologne';
  if (/(?<!de\s)(?<![a-z])parfum(?![a-z])/.test(low) && !low.includes('parfum d')) return 'parfum';
  if (/(?<![a-z])(?:eau\s+de\s+parfum|edp)(?![a-z])/.test(low)) return 'edp';
  if (/(?<![a-z])(?:eau\s+de\s+toilette|edt)(?![a-z])/.test(low)) return 'edt';
  if (/парфюмерн\S*\s+вод/.test(low)) return 'edp';
  if (/туалетн\S*\s+вод/.test(low)) return 'edt';
  if (/(?<![а-яё])духи(?![а-яё])/.test(low)) return 'parfum';
  return null;
}

function extractConc(name: string, concentration?: string): ConcentrationTag | null {
  return extractConcFromText(name) ?? (concentration ? extractConcFromText(concentration) : null);
}

function extractGender(name: string, gender?: string): 'male' | 'female' | null {
  const low = name.toLowerCase();
  if (/\b(pour\s+femme|for\s+her|for\s+women|for\s+woman|woman|women|feminine|pour\s+elle)\b|женск/.test(low)) {
    return 'female';
  }
  if (/\b(pour\s+homme|for\s+him|for\s+men|for\s+man|man|men|masculine|pour\s+lui)\b|мужск/.test(low)) {
    return 'male';
  }
  if (gender === 'male' || gender === 'female') return gender;
  return null;
}

function matchesPhrase(hayPadded: string, hayTokens: Set<string>, normPhrase: string): boolean {
  if (!normPhrase) return false;
  if (!normPhrase.includes(' ')) {
    return hayTokens.has(normPhrase);
  }
  return hayPadded.includes(` ${normPhrase} `);
}

const GIFT_SET_RE = new RegExp(
  '(?:^|[\\s(\\[/,\\-+])(?:' +
    'набор\\S*|подарочн\\S*\\s+набор\\S*|мини[-\\s]*набор\\S*|тревел[-\\s]*набор\\S*|дорожн\\S*\\s+набор\\S*|' +
    'gift\\s*set|discovery\\s*set|travel\\s*set|mini\\s*set|sampler\\s*set|coffret|' +
    'дуэт\\S*|трио|квартет|квинтет|' +
    '\\d+\\s*[xх*]\\s*\\d+|\\d+\\s+по\\s+\\d+|' +
    '2\\s*в\\s*1|3\\s*в\\s*1|' +
    '\\+\\s*(?:лосьон|гель|крем|бальзам|дезодорант|дезодарант|спрей|косметичк|мыло|миниатюр|масло|свеч|ручк|шампунь|футляр|атомайзер|рефил|запаск|п/в|т/в|д/д|п/б|молочк|мист)|' +
    '\\([^)]*\\+[^)]*\\)' +
    ')|(?<![a-zа-яё])(?:set|сет)(?![a-zа-яё])',
  'i'
);

const NON_BOTTLE_RE = new RegExp(
  '(?:^|[\\s(\\[/,\\-_])(?:' +
    'крем|лосьон|дезодорант|дезодарант|гель|шампунь|кондиционер|мыло|' +
    'масло\\s+для\\s+тела|масло-крем|бальзам|молочк\\S*\\s+д\\S*|' +
    'диффузор|свеч\\S*|саше|спрей\\s+для\\s+(?:дома|тела|волос)|' +
    'дымк\\S*\\s+для\\s+(?:тела|волос)|мист\\s+для\\s+(?:тела|волос)|' +
    'аромат\\s+для\\s+(?:волос|дома|белья|авто)|парфюм\\S*\\s+для\\s+(?:дома|авто|белья|волос)|' +
    'автопарфюм|массажер|сыворотк\\S*|пилинг|скраб|тоник|эмульси\\S*|пенк\\S*|пена\\s+для\\s+ванн\\S*|' +
    'гоммаж|патчи|маска|помад\\S*|блеск\\s+для|тушь|' +
    'косметичк\\S*|пакет|чехол|сумк\\S*|футляр|атомайзер|кофр|шкатулк\\S*|браслет|брелок|расческ\\S*|зеркал\\S*|' +
    'флюид|тинт|праймер|бронзер|румян\\S*|хайлайтер|пудр\\S*|' +
    'after\\s*shave|body\\s*(?:mist|spray|lotion|wash|cream|oil|milk)|' +
    'hair\\s*(?:mist|perfume|spray)|shower\\s*gel|deodorant|' +
    'bronzing\\s+powder|highlighter|lip\\s+(?:oil|blush|balm|gloss)|skin\\s+illuminator|fresh\\s+tint|complexion\\s+touch' +
    ')(?=$|[\\s)\\]/,\\-_])',
  'i'
);

export function isGiftSetOrNonBottle(p: ImageResolvableProduct): boolean {
  if (p.kind && p.kind !== 'perfume') return true;
  const nameLower = (p.name || '').toLowerCase();
  const brandLower = (p.brand || '').toLowerCase().trim();
  const setText = `${p.name || ''} ${p.categoryName || ''} ${p.category || ''}`;

  if (GIFT_SET_RE.test(setText)) return true;
  if (NON_BOTTLE_RE.test(nameLower)) return true;

  if (brandLower.includes('gehwol') || /(фусскрафт|fusskraft|крем для ног|бальзам для ног)/i.test(nameLower)) {
    return true;
  }
  if (
    brandLower.includes('kydra') ||
    brandLower.includes('indola') ||
    brandLower.includes('revlonissimo') ||
    (brandLower.includes('revlon') && !nameLower.includes('charlie')) ||
    /(краска для волос|окрашиван|тонирующ|оттеночн)/i.test(nameLower)
  ) {
    return true;
  }
  if (brandLower.includes('paula') || brandLower.includes('aravia') || /(dr\.\s*jart|cicapair|ceramidin)/i.test(nameLower)) {
    return true;
  }
  return false;
}

const LOCAL_EXISTS_CACHE = new Map<string, string | null>();
const RESOLVED_IMAGE_CACHE = new Map<string, string>();

function localIfExists(relative: string): string | null {
  const clean = relative.startsWith('/') ? relative.slice(1) : relative;
  if (LOCAL_EXISTS_CACHE.has(clean)) {
    return LOCAL_EXISTS_CACHE.get(clean) ?? null;
  }
  const fullPublic = path.join(PUBLIC, clean);
  if (fs.existsSync(fullPublic)) {
    const res = `/${clean}`;
    LOCAL_EXISTS_CACHE.set(clean, res);
    return res;
  }
  const fullDist = path.join(ROOT, 'dist', clean);
  if (fs.existsSync(fullDist)) {
    const res = `/${clean}`;
    LOCAL_EXISTS_CACHE.set(clean, res);
    return res;
  }
  LOCAL_EXISTS_CACHE.set(clean, null);
  return null;
}

/**
 * Точные ручные алиасы (строго с exclude для фланкеров и концентраций).
 * Основной массив правил загружается из scripts/curated-image-rules.json.
 */
const PRODUCT_RULES: ProductRule[] = [
  // === ARMAF CLUB DE NUIT (точные фланкеры) ===
  { must: ['club', 'nuit', 'urban', 'elixir'], anyBrand: ['armaf'], file: 'armaf-club-de-nuit-urban-elixir.jpg' },
  { must: ['club', 'nuit', 'urban', 'man'], anyBrand: ['armaf'], exclude: ['elixir'], file: 'armaf-club-de-nuit-urban-man.jpg' },
  { must: ['club', 'nuit', 'white', 'imperiale'], anyBrand: ['armaf'], file: 'armaf-club-de-nuit-white-imperiale.jpg' },
  { must: ['club', 'nuit', 'imperial'], anyBrand: ['armaf'], file: 'armaf-club-de-nuit-white-imperiale.jpg' },
  { must: ['club', 'nuit', 'precieux', 'iv'], anyBrand: ['armaf'], file: 'armaf-club-de-nuit-precieux-iv.jpg' },
  { must: ['club', 'nuit', 'precieux', 'i'], anyBrand: ['armaf'], exclude: ['iv'], file: 'armaf-club-de-nuit-precieux-i.jpg' },
  { must: ['club', 'nuit', 'milestone'], anyBrand: ['armaf'], file: 'armaf-club-de-nuit-milestone.jpg' },
  { must: ['club', 'nuit', 'sillage'], anyBrand: ['armaf'], file: 'armaf-club-de-nuit-sillage.jpg' },
  { must: ['club', 'nuit', 'untold'], anyBrand: ['armaf'], file: 'armaf-club-de-nuit-untold.jpg' },
  { must: ['club', 'nuit', 'iconic'], anyBrand: ['armaf'], file: 'armaf-club-de-nuit-blue-iconic.jpg' },
  { must: ['club', 'nuit', 'intense', 'man'], anyBrand: ['armaf'], exclude: ['limited', 'collector', 'overdose', 'oil'], file: 'armaf-club-de-nuit-intense-man.jpg' },
  { must: ['club', 'nuit'], anyBrand: ['armaf'], gender: 'female', exclude: ['intense', 'white', 'imperiale', 'imperial', 'milestone', 'sillage', 'untold', 'iconic', 'urban', 'precieux', 'bling', 'maleka', 'lionheart', 'overdose', 'limited'], file: 'armaf-club-de-nuit-woman.jpg' },

  // === DIOR (точные фланкеры) ===
  { must: ['sauvage', 'elixir'], anyBrand: ['dior', 'c dior', 'christian dior'], file: 'dior-sauvage-elixir.jpg' },
  { must: ['sauvage'], anyBrand: ['dior', 'c dior', 'christian dior'], exclude: ['elixir', 'eau', 'forte', 'very', 'cool'], excludeConc: ['edp', 'parfum', 'extrait'], file: 'dior-sauvage.jpg' },

  // === CREED ===
  { must: ['absolu', 'aventus'], anyBrand: ['creed'], file: 'creed-absolu-aventus.jpg' },
  { must: ['aventus', 'cologne'], anyBrand: ['creed'], file: 'creed-aventus-cologne.jpg' },
  { must: ['aventus'], anyBrand: ['creed'], gender: 'female', exclude: ['absolu', 'cologne'], file: 'creed-aventus-for-her.jpg' },
  { must: ['aventus'], anyBrand: ['creed'], exclude: ['absolu', 'cologne', 'her', 'femme', 'woman'], file: 'creed-aventus.jpg' },

  // === MAISON FRANCIS KURKDJIAN ===
  { must: ['baccarat', '540'], anyBrand: ['kurkdjian', 'mfk', 'francis kurkdjian'], conc: 'extrait', file: 'maison-francis-kurkdjian-baccarat-rouge-540-extrait-de-parfum.jpg' },
  { must: ['baccarat', '540'], anyBrand: ['kurkdjian', 'mfk', 'francis kurkdjian'], exclude: ['extrait'], excludeConc: ['extrait'], file: 'mfk-baccarat-540.jpg' },

  // === MARC-ANTOINE BARROIS ===
  { must: ['ganymede'], anyBrand: ['barrois', 'marc antoine barrois'], conc: 'extrait', file: 'barrois-ganymede-extrait.jpg' },
  { must: ['ganymede'], anyBrand: ['barrois', 'marc antoine barrois'], exclude: ['extrait'], excludeConc: ['extrait'], file: 'barrois-ganymede.jpg' },
  { must: ['b683'], anyBrand: ['barrois', 'marc antoine barrois'], conc: 'extrait', file: 'barrois-b683-extrait.jpg' },
  { must: ['b683'], anyBrand: ['barrois', 'marc antoine barrois'], exclude: ['extrait'], excludeConc: ['extrait'], file: 'barrois-b683.jpg' },

  // === AMOUAGE ===
  { must: ['guidance', '46'], anyBrand: ['amouage'], file: 'amouage-guidance-46.jpg' },
  { must: ['guidance'], anyBrand: ['amouage'], exclude: ['46'], file: 'amouage-guidance.jpg' },
  { must: ['interlude', '53'], anyBrand: ['amouage'], file: 'amouage-interlude-53-man.jpg' },
  { must: ['interlude', 'black', 'iris'], anyBrand: ['amouage'], file: 'amouage-interlude-black-iris.jpg' },
  { must: ['interlude'], anyBrand: ['amouage'], gender: 'female', exclude: ['black', 'iris', '53'], file: 'amouage-interlude-woman.jpg' },
  { must: ['interlude'], anyBrand: ['amouage'], exclude: ['black', 'iris', '53', 'woman', 'femme'], file: 'amouage-interlude-man.jpg' },
  { must: ['reflection', '45'], anyBrand: ['amouage'], file: 'amouage-reflection-45-man.jpg' },
  { must: ['reflection'], anyBrand: ['amouage'], gender: 'female', exclude: ['45'], file: 'amouage-reflection-woman.jpg' },
  { must: ['reflection'], anyBrand: ['amouage'], exclude: ['45', 'woman', 'femme'], file: 'amouage-reflection-man.jpg' },

  // === FRENCH AVENUE ===
  { must: ['royal', 'blend'], anyBrand: ['french avenue', 'fragrance world'], exclude: ['nero', 'bourbon', 'sequoia', 'vintage', 'extrait'], file: 'french-avenue-royal-blend.jpg' },
  { must: ['after', 'effect'], anyBrand: ['french avenue', 'fragrance world'], file: 'french-avenue-after-effect.jpg' },
];

function compileRule(r: ProductRule): CompiledRule | null {
  const mustNorm = (r.must || []).map(normalizeText).filter(Boolean);
  if (mustNorm.length === 0) return null;

  const anyBrandNorm = r.anyBrand?.map(normalizeText).filter(Boolean);
  const anyOfNorm = r.anyOf?.map(normalizeText).filter(Boolean);
  const excludeNorm = r.exclude?.map(normalizeText).filter(Boolean);

  return {
    ...r,
    mustNorm,
    anyBrandNorm: anyBrandNorm && anyBrandNorm.length > 0 ? anyBrandNorm : undefined,
    anyOfNorm: anyOfNorm && anyOfNorm.length > 0 ? anyOfNorm : undefined,
    excludeNorm: excludeNorm && excludeNorm.length > 0 ? excludeNorm : undefined,
    excludeConcSet: r.excludeConc && r.excludeConc.length > 0 ? new Set(r.excludeConc) : undefined,
  };
}

function loadAllRules(): CompiledRule[] {
  const jsonPath = path.join(ROOT, 'scripts', 'curated-image-rules.json');
  let curated: ProductRule[] = [];
  if (fs.existsSync(jsonPath)) {
    try {
      curated = JSON.parse(fs.readFileSync(jsonPath, 'utf-8')) as ProductRule[];
    } catch {
      curated = [];
    }
  }

  const compiled: CompiledRule[] = [];
  for (const item of curated) {
    const c = compileRule(item);
    if (c) compiled.push(c);
  }
  for (const item of PRODUCT_RULES) {
    const c = compileRule(item);
    if (c) compiled.push(c);
  }

  compiled.sort((a, b) => {
    if (b.mustNorm.length !== a.mustNorm.length) return b.mustNorm.length - a.mustNorm.length;
    const aSpec = (a.conc ? 2 : 0) + (a.gender ? 1 : 0);
    const bSpec = (b.conc ? 2 : 0) + (b.gender ? 1 : 0);
    if (bSpec !== aSpec) return bSpec - aSpec;
    const aExConc = a.excludeConcSet ? 1 : 0;
    const bExConc = b.excludeConcSet ? 1 : 0;
    if (aExConc !== bExConc) return aExConc - bExConc;
    const aLen = a.mustNorm.join('').length;
    const bLen = b.mustNorm.join('').length;
    return bLen - aLen;
  });

  return compiled;
}

const ALL_PRODUCT_RULES = loadAllRules();
const BRAND_RULES_CACHE = new Map<string, CompiledRule[]>();

export function fileBelongsToBrand(fileName: string, brandLower: string, _hay?: string): boolean {
  if (!fileName || !brandLower) return false;
  const b = brandLower.toLowerCase().trim();
  const f = fileName.toLowerCase().replace(/\.(jpg|jpeg|png|webp)$/i, '');
  const cleanF = f.startsWith('arab-') ? f.slice(5) : f;

  if (b.includes('zielinski') || b.includes('зелински') || b.includes('rozen')) return cleanF.startsWith('zielinski');
  if (b === 'parfums de marly' || b === 'marly') return cleanF.startsWith('pdm-') || cleanF.startsWith('parfums-de-marly-') || cleanF.startsWith('marly-');
  if (b === 'essential parfums' || b === 'essential') return cleanF.startsWith('essential-parfums-') || cleanF.startsWith('essential-');
  if (b.includes('kilian')) return cleanF.startsWith('by-kilian-') || cleanF.startsWith('kilian-');
  if (b.includes('kurkdjian') || b === 'mfk') return cleanF.startsWith('mfk-') || cleanF.startsWith('maison-francis-kurkdjian-');
  if (b.includes('margiela') || b.includes('replica')) return cleanF.startsWith('replica-') || cleanF.startsWith('maison-margiela-');
  if (b.includes('barrois')) return cleanF.startsWith('barrois-') || cleanF.startsWith('marc-antoine-barrois-');
  if (b.includes('micallef')) return cleanF.startsWith('m-micallef-') || cleanF.startsWith('micallef-');
  if (b.includes('boclet')) return cleanF.startsWith('franck-boclet-') || cleanF.startsWith('boclet-');
  if (b.includes('banderas')) return cleanF.startsWith('antonio-banderas-') || cleanF.startsWith('banderas-');
  if (b.includes('maretti')) return cleanF.startsWith('antonio-maretti-') || cleanF.startsWith('maretti-');
  if (b.includes('dolce') || b === 'd&g') return cleanF.startsWith('dolce-') || cleanF.startsWith('d-and-g-');
  if (b.includes('saint laurent') || b === 'ysl' || b.includes('yves saint')) return cleanF.startsWith('ysl-') || cleanF.startsWith('yves-saint-laurent-');
  if (b.includes('armani')) return cleanF.startsWith('armani-') || cleanF.startsWith('giorgio-armani-') || cleanF.startsWith('emporio-armani-');
  if (b.includes('dior')) return cleanF.startsWith('dior-');
  if (b.includes('house of oud') || b === 'thoo') return cleanF.startsWith('the-house-of-oud-') || cleanF.startsWith('house-of-oud-') || cleanF.startsWith('thoo-');
  if (b.includes('liquides imaginaires') || b.includes('liquides')) return cleanF.startsWith('les-liquides-imaginaires-') || cleanF.startsWith('liquides-imaginaires-');
  if (b.includes('boss')) return cleanF.startsWith('boss-') || cleanF.startsWith('hugo-boss-');
  if (b.includes('alhambra')) return cleanF.startsWith('maison-alhambra-') || cleanF.startsWith('alhambra-');
  if (b.includes('casamorati') || b.includes('xerjoff')) return cleanF.startsWith('xerjoff-') || cleanF.startsWith('casamorati-');
  if (b.includes('sospiro')) return cleanF.startsWith('sospiro-') || cleanF.startsWith('xerjoff-');
  if (b.includes('rabanne')) return cleanF.startsWith('rabanne-') || cleanF.startsWith('paco-rabanne-');
  if (b.includes('lattafa')) return cleanF.startsWith('lattafa-');
  if (b.includes('haramain')) return cleanF.startsWith('al-haramain-') || cleanF.startsWith('haramain-');
  if (b.includes('mugler') || b === 'thierry') return cleanF.startsWith('mugler-') || cleanF.startsWith('thierry-mugler-');
  if (b.includes('calvin') || b === 'ck') return cleanF.startsWith('calvin-klein-') || cleanF.startsWith('ck-');
  if (b.includes('victoria')) return cleanF.startsWith('victorias-secret-') || cleanF.startsWith('victoria-');
  if (b.includes('estee')) return cleanF.startsWith('estee-lauder-');
  if (b.includes('van cleef')) return cleanF.startsWith('van-cleef-');
  if (b.includes('louis vuitton') || b.includes('louis vitton')) return cleanF.startsWith('louis-vuitton-');
  if (b.includes('bulgari') || b.includes('bvlgari')) return cleanF.startsWith('bvlgari-') || cleanF.startsWith('bulgari-');
  if (b.includes('azzaro')) return cleanF.startsWith('azzaro-');
  if (b.includes('narciso')) return cleanF.startsWith('narciso-rodriguez-');
  if (b.includes('penhaligon')) return cleanF.startsWith('penhaligons-') || cleanF.startsWith('penhaligon-');
  if (b.includes('roja')) return cleanF.startsWith('roja-');
  if (b.includes('initio')) return cleanF.startsWith('initio-');
  if (b.includes('viktor')) return cleanF.startsWith('viktor-');
  if (b.includes('montblanc') || b.includes('mont blanc')) return cleanF.startsWith('montblanc-');
  if (b.includes('nicolai')) return cleanF.startsWith('nicolai-') || cleanF.startsWith('parfums-de-nicolai-');
  if (b.includes('gaultier')) return cleanF.startsWith('jean-paul-gaultier-') || cleanF.startsWith('gaultier-');
  if (b.includes('carolina herrera')) return cleanF.startsWith('carolina-herrera-');

  const slug = b
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  if (slug.length >= 3) {
    if (cleanF.startsWith(slug + '-') || cleanF === slug) return true;
    const firstWord = slug.split('-')[0];
    if (firstWord && firstWord.length >= 4 && (cleanF.startsWith(firstWord + '-') || cleanF === firstWord)) {
      const generic = ['parfums', 'maison', 'collection', 'atelier', 'paris', 'laboratorio', 'royal', 'house', 'acqua'];
      if (!generic.includes(firstWord)) {
        return true;
      }
    }
  }

  return false;
}

function getRulesForBrand(brandLower: string): CompiledRule[] {
  const cached = BRAND_RULES_CACHE.get(brandLower);
  if (cached) return cached;
  const matched = ALL_PRODUCT_RULES.filter(r => fileBelongsToBrand(r.file, brandLower));
  BRAND_RULES_CACHE.set(brandLower, matched);
  return matched;
}

export function resolveProductImage(p: ImageResolvableProduct): string {
  const cacheKey = `${p.custom ? '1' : '0'}|${p.kind || ''}|${p.gender || ''}|${p.concentration || ''}|${p.categoryName || ''}|${p.brand || ''}|${p.name || ''}|${p.images?.[0] || ''}`;
  const cached = RESOLVED_IMAGE_CACHE.get(cacheKey);
  if (cached !== undefined) return cached;

  const result = resolveProductImageUncached(p);
  if (RESOLVED_IMAGE_CACHE.size > 60000) {
    RESOLVED_IMAGE_CACHE.clear();
  }
  RESOLVED_IMAGE_CACHE.set(cacheKey, result);
  return result;
}

function resolveProductImageUncached(p: ImageResolvableProduct): string {
  const stored = p.images?.[0];

  // 1. Пользовательские / админские фото из catalog.custom.json имеют высший приоритет
  if (stored && p.custom && !isGenericStock(stored)) {
    return stored;
  }

  // 2. Жёсткая отсечка наборов, косметики, спреев для тела/волос, аксессуаров -> заглушка
  if (isGiftSetOrNonBottle(p)) {
    return PLACEHOLDER_IMAGE;
  }

  // 3. Уже сохранённая локальная или валидная внешняя ссылка (не сток и не заглушка)
  if (stored && (stored.startsWith('/assets/products/') || stored.startsWith('/assets/categories/'))) {
    const loc = localIfExists(stored);
    if (loc) return loc;
  }
  if (stored && !isGenericStock(stored) && !stored.startsWith('/assets/brands/')) {
    return stored;
  }

  const brandLower = (p.brand || '').toLowerCase().trim();
  if (!brandLower) return PLACEHOLDER_IMAGE;

  const hay = normalizeText(`${p.brand} ${cleanTitle(p.name || '')}`);
  const hayPadded = ` ${hay} `;
  const hayTokens = new Set(hay.split(' ').filter(Boolean));
  const brandNorm = normalizeText(brandLower);
  const brandPadded = ` ${brandNorm} `;
  const brandTokens = new Set(brandNorm.split(' ').filter(Boolean));

  const prodConc = extractConc(p.name || '', p.concentration);
  const prodGender = extractGender(p.name || '', p.gender);

  // 4. Точный целословный поиск среди правил данного бренда (с учётом фланкеров, концентрации и пола)
  const rules = getRulesForBrand(brandLower);
  for (const rule of rules) {
    if (rule.anyBrandNorm) {
      const brandOk = rule.anyBrandNorm.some(
        b => matchesPhrase(brandPadded, brandTokens, b) || matchesPhrase(hayPadded, hayTokens, b)
      );
      if (!brandOk) continue;
    }
    if (rule.conc) {
      if (prodConc !== rule.conc) continue;
    }
    if (rule.excludeConcSet && prodConc && rule.excludeConcSet.has(prodConc)) {
      continue;
    }
    if (rule.gender && prodGender && rule.gender !== prodGender) {
      continue;
    }
    if (rule.anyOfNorm && !rule.anyOfNorm.some(k => matchesPhrase(hayPadded, hayTokens, k))) {
      continue;
    }
    if (rule.excludeNorm && rule.excludeNorm.some(ex => matchesPhrase(hayPadded, hayTokens, ex))) {
      continue;
    }
    if (rule.mustNorm.every(k => matchesPhrase(hayPadded, hayTokens, k))) {
      const loc = localIfExists(`/assets/products/${rule.file}`);
      if (loc) return loc;
    }
  }

  // 5. Без нечёткого fuzzy-подбора и без подстановки "хита бренда" -> честная заглушка
  return PLACEHOLDER_IMAGE;
}

export function withResolvedImage<T extends ImageResolvableProduct>(
  p: T
): T & { image: string; images: string[] } {
  const image = resolveProductImage(p);
  return { ...p, image, images: [image] };
}
