#!/usr/bin/env python3
"""
Deterministic, flanker- and concentration-accurate image catalog sync & rule builder
for Maison Arome (`data/catalog.json` -> `scripts/curated-image-rules.json` + `public/assets/products/`).

Only uses clean open HTTP requests (no CAPTCHA/Cloudflare bypass).
Validates every downloaded image for magic bytes (JPEG/PNG/WebP) and size > 2 KB.
"""

import argparse
import concurrent.futures
import json
import os
import re
import ssl
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import defaultdict

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
CATALOG_PATH = os.path.join(ROOT, "data", "catalog.json")
CACHE_PATH = os.path.join(ROOT, "scripts", "fragrantica_cache.json")
RULES_PATH = os.path.join(ROOT, "scripts", "curated-image-rules.json")
PROD_DIR = os.path.join(ROOT, "public", "assets", "products")

UA = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)
SSL_CTX = ssl.create_default_context()

# Missing / key designer pages on fragrantica.ru (fetched cleanly if absent in cache)
DESIGNERS_TO_FETCH = [
    ("Giorgio Armani", "https://www.fragrantica.ru/designers/Giorgio-Armani.html"),
    ("Hugo Boss", "https://www.fragrantica.ru/designers/Hugo-Boss.html"),
    ("Ex Nihilo", "https://www.fragrantica.ru/designers/Ex-Nihilo.html"),
    ("Al Haramain", "https://www.fragrantica.ru/designers/Al-Haramain-Perfumes.html"),
    ("Rasasi", "https://www.fragrantica.ru/designers/Rasasi.html"),
    ("Kenzo", "https://www.fragrantica.ru/designers/Kenzo.html"),
    ("Lancome", "https://www.fragrantica.ru/designers/Lancome.html"),
    ("Calvin Klein", "https://www.fragrantica.ru/designers/Calvin-Klein.html"),
    ("Cartier", "https://www.fragrantica.ru/designers/Cartier.html"),
    ("Chloe", "https://www.fragrantica.ru/designers/Chloe.html"),
    ("Burberry", "https://www.fragrantica.ru/designers/Burberry.html"),
    ("Paris Corner", "https://www.fragrantica.ru/designers/Paris-Corner.html"),
    ("Acqua di Parma", "https://www.fragrantica.ru/designers/Acqua-di-Parma.html"),
    ("Mugler", "https://www.fragrantica.ru/designers/Mugler.html"),
    ("Narciso Rodriguez", "https://www.fragrantica.ru/designers/Narciso-Rodriguez.html"),
    ("Azzaro", "https://www.fragrantica.ru/designers/Azzaro.html"),
    ("Moschino", "https://www.fragrantica.ru/designers/Moschino.html"),
    ("Montblanc", "https://www.fragrantica.ru/designers/Montblanc.html"),
    ("Lanvin", "https://www.fragrantica.ru/designers/Lanvin.html"),
    ("Louis Vuitton", "https://www.fragrantica.ru/designers/Louis-Vuitton.html"),
    ("Casamorati", "https://www.fragrantica.ru/designers/Xerjoff.html"),
    ("Victoria's Secret", "https://www.fragrantica.ru/designers/Victoria-s-Secret.html"),
    ("Swiss Arabian", "https://www.fragrantica.ru/designers/Swiss-Arabian.html"),
    ("Ard Al Zaafaran", "https://www.fragrantica.ru/designers/Ard-Al-Zaafaran.html"),
    ("Zimaya", "https://www.fragrantica.ru/designers/Zimaya.html"),
    ("Sospiro", "https://www.fragrantica.ru/designers/Sospiro-Perfumes.html"),
    ("BDK Parfums", "https://www.fragrantica.ru/designers/BDK-Parfums.html"),
    ("Maison Crivelli", "https://www.fragrantica.ru/designers/Maison-Crivelli.html"),
    ("Zarkoperfume", "https://www.fragrantica.ru/designers/Zarkoperfume.html"),
    ("Marc Jacobs", "https://www.fragrantica.ru/designers/Marc-Jacobs.html"),
    ("Viktor&Rolf", "https://www.fragrantica.ru/designers/Viktor-Rolf.html"),
    ("Jimmy Choo", "https://www.fragrantica.ru/designers/Jimmy-Choo.html"),
    ("Nina Ricci", "https://www.fragrantica.ru/designers/Nina-Ricci.html"),
    ("Davidoff", "https://www.fragrantica.ru/designers/Davidoff.html"),
    ("Rochas", "https://www.fragrantica.ru/designers/Rochas.html"),
    ("Issey Miyake", "https://www.fragrantica.ru/designers/Issey-Miyake.html"),
]

# Canonical brand key (in fragrantica_cache.json) -> (file prefix, list of anyBrand aliases)
BRAND_ALIASES = {
    "Dior": ("dior", ["dior", "c dior", "c.dior", "christian dior"]),
    "Giorgio Armani": ("giorgio-armani", ["giorgio armani", "emporio armani", "armani"]),
    "Hugo Boss": ("hugo-boss", ["hugo boss", "boss"]),
    "Yves Saint Laurent": ("yves-saint-laurent", ["ysl", "yves saint laurent", "saint laurent"]),
    "Chanel": ("chanel", ["chanel"]),
    "Versace": ("versace", ["versace"]),
    "Rabanne": ("rabanne", ["rabanne", "paco rabanne"]),
    "Carolina Herrera": ("carolina-herrera", ["carolina herrera"]),
    "Jean Paul Gaultier": ("jean-paul-gaultier", ["jean paul gaultier", "gaultier"]),
    "Guerlain": ("guerlain", ["guerlain"]),
    "Dolce & Gabbana": ("dolce-gabbana", ["dolce gabbana", "dolce and gabbana", "dolce", "d&g", "d g"]),
    "Givenchy": ("givenchy", ["givenchy"]),
    "Bvlgari": ("bvlgari", ["bvlgari", "bulgari"]),
    "Prada": ("prada", ["prada"]),
    "Valentino": ("valentino", ["valentino"]),
    "Armaf": ("armaf", ["armaf"]),
    "Lattafa Perfumes": ("lattafa-perfumes", ["lattafa", "lattafa perfumes"]),
    "Afnan": ("afnan", ["afnan"]),
    "Al Haramain": ("al-haramain", ["al haramain", "haramain"]),
    "Rasasi": ("rasasi", ["rasasi"]),
    "French Avenue": ("french-avenue", ["french avenue"]),
    "Fragrance World": ("fragrance-world", ["fragrance world"]),
    "Maison Alhambra": ("maison-alhambra", ["maison alhambra", "alhambra"]),
    "Paris Corner": ("paris-corner", ["paris corner"]),
    "Swiss Arabian": ("swiss-arabian", ["swiss arabian"]),
    "Ard Al Zaafaran": ("ard-al-zaafaran", ["ard al zaafaran", "zaafaran"]),
    "Zimaya": ("zimaya", ["zimaya"]),
    "Ajmal": ("ajmal", ["ajmal"]),
    "Attar Collection": ("attar-collection", ["attar collection"]),
    "Kajal": ("kajal", ["kajal"]),
    "Mancera": ("mancera", ["mancera"]),
    "Montale": ("montale", ["montale"]),
    "Xerjoff": ("xerjoff", ["xerjoff", "casamorati"]),
    "Sospiro": ("sospiro", ["sospiro"]),
    "Initio Parfums Prives": ("initio", ["initio", "initio parfums", "initio parfums prives"]),
    "Parfums de Marly": ("parfums-de-marly", ["parfums de marly", "marly"]),
    "Amouage": ("amouage", ["amouage"]),
    "Byredo": ("byredo", ["byredo"]),
    "Diptyque": ("diptyque", ["diptyque"]),
    "Jo Malone": ("jo-malone", ["jo malone"]),
    "Maison Martin Margiela": ("maison-margiela", ["maison martin margiela", "maison margiela", "margiela", "replica"]),
    "Memo Paris": ("memo-paris", ["memo paris", "memo"]),
    "Nishane": ("nishane", ["nishane"]),
    "Tiziana Terenzi": ("tiziana-terenzi", ["tiziana terenzi", "terenzi"]),
    "Ex Nihilo": ("ex-nihilo", ["ex nihilo"]),
    "Le Labo": ("le-labo", ["le labo"]),
    "Tom Ford": ("tom-ford", ["tom ford"]),
    "Creed": ("creed", ["creed"]),
    "By Kilian": ("by-kilian", ["by kilian", "kilian"]),
    "Maison Francis Kurkdjian": ("maison-francis-kurkdjian", ["maison francis kurkdjian", "francis kurkdjian", "kurkdjian", "mfk"]),
    "Marc-Antoine Barrois": ("marc-antoine-barrois", ["marc antoine barrois", "marc-antoine barrois", "barrois"]),
    "Roja Dove": ("roja-dove", ["roja dove", "roja"]),
    "Clive Christian": ("clive-christian", ["clive christian"]),
    "Vilhelm Parfumerie": ("vilhelm-parfumerie", ["vilhelm parfumerie", "vilhelm"]),
    "Thomas Kosmala": ("thomas-kosmala", ["thomas kosmala", "kosmala"]),
    "Escentric Molecules": ("escentric-molecules", ["escentric molecules", "escentric", "molecules"]),
    "Juliette Has A Gun": ("juliette-has-a-gun", ["juliette has a gun", "juliette"]),
    "Haute Fragrance Company": ("haute-fragrance-company", ["haute fragrance company", "haute fragrance", "hfc"]),
    "Orto Parisi": ("orto-parisi", ["orto parisi"]),
    "Nasomatto": ("nasomatto", ["nasomatto"]),
    "Vertus": ("vertus", ["vertus"]),
    "Gucci": ("gucci", ["gucci"]),
    "Hermes": ("hermes", ["hermes"]),
    "Kenzo": ("kenzo", ["kenzo"]),
    "Lancome": ("lancome", ["lancome"]),
    "Calvin Klein": ("calvin-klein", ["calvin klein", "ck"]),
    "Cartier": ("cartier", ["cartier"]),
    "Chloe": ("chloe", ["chloe"]),
    "Burberry": ("burberry", ["burberry"]),
    "Acqua di Parma": ("acqua-di-parma", ["acqua di parma"]),
    "Mugler": ("mugler", ["mugler", "thierry mugler", "t mugler", "thierry"]),
    "Narciso Rodriguez": ("narciso-rodriguez", ["narciso rodriguez", "narciso"]),
    "Azzaro": ("azzaro", ["azzaro", "l azzaro"]),
    "Moschino": ("moschino", ["moschino"]),
    "Montblanc": ("montblanc", ["montblanc", "mont blanc"]),
    "Lanvin": ("lanvin", ["lanvin"]),
    "Louis Vuitton": ("louis-vuitton", ["louis vuitton", "louis vitton"]),
    "Victoria's Secret": ("victorias-secret", ["victoria s secret", "victorias secret", "victoria secret"]),
    "Ormonde Jayne": ("ormonde-jayne", ["ormonde jayne", "ormonde"]),
    "Les Liquides Imaginaires": ("les-liquides-imaginaires", ["les liquides imaginaires", "liquides imaginaires"]),
    "The House of Oud": ("the-house-of-oud", ["the house of oud", "house of oud", "thoo"]),
    "Franck Boclet": ("franck-boclet", ["franck boclet", "boclet"]),
    "M.Micallef": ("m-micallef", ["m micallef", "m.micallef", "micallef"]),
    "Boadicea the Victorious": ("boadicea-the-victorious", ["boadicea the victorious", "boadicea"]),
    "Loewe": ("loewe", ["loewe"]),
    "Pierre Guillaume Paris": ("pierre-guillaume-paris", ["pierre guillaume paris", "pierre guillaume"]),
    "Antonio Banderas": ("antonio-banderas", ["antonio banderas", "banderas"]),
    "Salvatore Ferragamo": ("salvatore-ferragamo", ["salvatore ferragamo", "ferragamo"]),
    "Laboratorio Olfattivo": ("laboratorio-olfattivo", ["laboratorio olfattivo"]),
    "Gritti": ("gritti", ["gritti", "dr gritti"]),
    "Lalique": ("lalique", ["lalique"]),
    "Geparlys": ("geparlys", ["geparlys"]),
    "Antonio Maretti": ("antonio-maretti", ["antonio maretti", "maretti"]),
    "Trussardi": ("trussardi", ["trussardi"]),
    "Estee Lauder": ("estee-lauder", ["estee lauder", "lauder"]),
    "Boucheron": ("boucheron", ["boucheron"]),
    "Van Cleef & Arpels": ("van-cleef-arpels", ["van cleef arpels", "van cleef", "arpels"]),
    "Carner Barcelona": ("carner-barcelona", ["carner barcelona", "carner"]),
    "Essential Parfums": ("essential-parfums", ["essential parfums"]),
    "State of Mind": ("state-of-mind", ["state of mind"]),
    "Frederic Malle": ("frederic-malle", ["frederic malle", "malle"]),
    "Serge Lutens": ("serge-lutens", ["serge lutens", "lutens"]),
    "Penhaligons": ("penhaligons", ["penhaligon s", "penhaligons", "penhaligon"]),
    "Lacoste": ("lacoste", ["lacoste"]),
    "Coach": ("coach", ["coach"]),
    "BDK Parfums": ("bdk-parfums", ["bdk parfums", "bdk"]),
    "Maison Crivelli": ("maison-crivelli", ["maison crivelli", "crivelli"]),
    "Zarkoperfume": ("zarkoperfume", ["zarkoperfume", "zarko"]),
    "Marc Jacobs": ("marc-jacobs", ["marc jacobs"]),
    "Viktor&Rolf": ("viktor-rolf", ["viktor rolf", "viktor and rolf"]),
    "Jimmy Choo": ("jimmy-choo", ["jimmy choo"]),
    "Nina Ricci": ("nina-ricci", ["nina ricci"]),
    "Davidoff": ("davidoff", ["davidoff"]),
    "Rochas": ("rochas", ["rochas"]),
    "Issey Miyake": ("issey-miyake", ["issey miyake"]),
    "Atelier Cologne": ("atelier-cologne", ["atelier cologne"]),
    "Bond No 9": ("bond-no-9", ["bond no 9", "bond no"]),
    "Bottega Veneta": ("bottega-veneta", ["bottega veneta"]),
    "Costume National": ("costume-national", ["costume national"]),
    "Etat Libre d'Orange": ("etat-libre-d-orange", ["etat libre d orange", "etat libre"]),
    "Jovoy Paris": ("jovoy-paris", ["jovoy paris", "jovoy"]),
    "L'Artisan Parfumeur": ("l-artisan-parfumeur", ["l artisan parfumeur", "artisan parfumeur"]),
    "Miller Harris": ("miller-harris", ["miller harris"]),
    "Mizensir": ("mizensir", ["mizensir"]),
    "Nicolai Parfumeur Createur": ("nicolai", ["parfums de nicolai", "de nicolai", "nicolai"]),
    "Perris Monte Carlo": ("perris-monte-carlo", ["perris monte carlo"]),
    "Profumum Roma": ("profumum-roma", ["profumum roma"]),
    "Stephane Humbert Lucas 777": ("stephane-humbert-lucas", ["stephane humbert lucas", "humbert lucas"]),
    "Tauer Perfumes": ("tauer-perfumes", ["tauer perfumes", "tauer"]),
    "The Different Company": ("the-different-company", ["the different company"]),
    "The Merchant of Venice": ("the-merchant-of-venice", ["the merchant of venice", "merchant of venice"]),
    "The Harmonist": ("the-harmonist", ["the harmonist"]),
    "Widian": ("widian", ["widian"]),
}

# Sets / non-bottle accessories regex (matches server/imageResolver.ts strictly!)
GIFT_SET_RE = re.compile(
    r"(?:^|[\s\(\[/,\-\+])("
    r"набор\w*|подарочн\w*\s+набор\w*|мини[\-\s]*набор\w*|тревел[\-\s]*набор\w*|дорожн\w*\s+набор\w*|"
    r"gift\s*set|discovery\s*set|travel\s*set|mini\s*set|sampler\s*set|coffret|"
    r"дуэт\w*|трио|квартет|квинтет|"
    r"\d+\s*[xх\*]\s*\d+|\d+\s+по\s+\d+|"
    r"2\s*в\s*1|3\s*в\s*1|"
    r"\+\s*(?:лосьон|гель|крем|бальзам|дезодорант|дезодарант|спрей|косметичк|мыло|миниатюр|масло|свеч|ручк|шампунь|футляр|атомайзер|рефил|запаск|п/в|т/в|д/д|п/б|молочк|мист)|"
    r"\([^)]*\+[^)]*\)"
    r")|(?<![a-zа-яё])(?:set|сет)(?![a-zа-яё])",
    re.I,
)

NON_BOTTLE_RE = re.compile(
    r"(?:^|[\s\(\[/,\-_])("
    r"крем|лосьон|дезодорант|дезодарант|гель|шампунь|кондиционер|мыло|"
    r"масло\s+для\s+тела|масло-крем|бальзам|молочк\w*\s+д|молочк\w*\s+для|"
    r"диффузор|свеч\w*|саше|спрей\s+для\s+(?:дома|тела|волос)|"
    r"дымк\w*\s+для\s+(?:тела|волос)|мист\s+для\s+(?:тела|волос)|"
    r"аромат\s+для\s+(?:волос|дома|белья|авто)|парфюм\w*\s+для\s+(?:дома|авто|белья|волос)|"
    r"автопарфюм|массажер|сыворотк\w*|пилинг|скраб|тоник|эмульси\w*|пенк\w*|пена\s+для\s+ванн\w*|"
    r"гоммаж|патчи|маска|помад\w*|блеск\s+для|тушь|"
    r"косметичк\w*|пакет|чехол|сумк\w*|футляр|атомайзер|кофр|шкатулк\w*|браслет|брелок|расческ\w*|зеркал\w*|"
    r"флюид|тинт|праймер|бронзер|румян\w*|хайлайтер|пудр\w*|"
    r"after\s*shave|body\s*(?:mist|spray|lotion|wash|cream|oil|milk)|"
    r"hair\s*(?:mist|perfume|spray)|shower\s*gel|deodorant|"
    r"bronzing\s+powder|highlighter|lip\s+(?:oil|blush|balm|gloss)|skin\s+illuminator|fresh\s+tint|complexion\s+touch"
    r")(?=$|[\s\)\]/,\-_])",
    re.I,
)

GENERIC_STOPWORDS = {
    "de", "d", "la", "le", "les", "du", "des", "l", "pour", "for", "the",
    "by", "a", "an", "and", "of", "in", "on", "at", "to", "with", "et", "au", "aux",
}

CONC_WORDS = {"edp", "edt", "edc", "parfum", "extrait", "cologne"}
GENDER_MALE_TOKENS = {"homme", "men", "man", "him", "masculine", "lui", "male", "мужской", "мужская", "муж"}
GENDER_FEMALE_TOKENS = {"femme", "women", "woman", "her", "elle", "feminine", "female", "lady", "женский", "женская", "жен"}


def norm_text(s: str) -> str:
    s = s.lower().replace("ё", "е")
    # Collapse multi-word concentrations BEFORE splitting so "eau de parfum" != standalone "parfum"
    s = re.sub(r"\bextrait\s+de\s+parfum\b", " extrait ", s)
    s = re.sub(r"\beau\s+de\s+parfum\b", " edp ", s)
    s = re.sub(r"\beau\s+de\s+toilette\b", " edt ", s)
    s = re.sub(r"\beau\s+de\s+cologne\b", " edc ", s)
    s = re.sub(r"\bparfum\s+d\s*['`’]?\s*eau\b", " parfumdeau ", s)
    s = re.sub(r"\bl\s*['`’\s]\s*eau\b", " leau ", s)
    s = re.sub(r"\bj\s*['`’\s]\s*adore\b", " jadore ", s)
    s = re.sub(r"\bl\s*['`’\s]\s*interdit\b", " linterdit ", s)
    s = re.sub(r"\bl\s*['`’\s]\s*homme\b", " lhomme ", s)
    s = re.sub(r"\bl\s*['`’\s]\s*instant\b", " linstant ", s)
    s = re.sub(r"\bl\s*['`’\s]\s*aventure\b", " laventure ", s)
    s = re.sub(r"\bd\s*['`’\s]\s*afrique\b", " dafrique ", s)
    s = re.sub(r"\bd\s*['`’\s]\s*hermes\b", " dhermes ", s)
    s = re.sub(r"\bbade\s*['`’\s]?\s*e\b", " badee ", s)
    s = re.sub(r"\bra\s*['`’\s]\s*ed\b", " raed ", s)
    s = re.sub(r"\bn\s*[°º.]?\s*(\d+)\b", r" no \1 ", s)
    s = re.sub(r"\bno\s*[°º.]?\s*(\d+)\b", r" no \1 ", s)
    s = re.sub(r"\b9\s*pm\b", " 9pm ", s)
    s = re.sub(r"\b9\s*am\b", " 9am ", s)
    s = re.sub(r"[^a-zа-я0-9\s]", " ", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s


def extract_conc(raw_name: str, is_fragrantica: bool = False):
    low = raw_name.lower()
    if re.search(r"\bextrait\b|экстракт", low):
        return "extrait"
    if re.search(r"\ble\s+parfum\b", low):
        return "parfum"
    if re.search(r"\beau\s+de\s+cologne\b|\bedc\b|\bcologne\b|одеколон|колонь", low):
        return "cologne"
    if re.search(r"(?<!de\s)\bparfum\b", low) and "parfum d" not in low:
        return "parfum"
    if re.search(r"\beau\s+de\s+parfum\b|\bedp\b", low):
        return "edp"
    if re.search(r"\beau\s+de\s+toilette\b|\bedt\b", low):
        return "edt"
    if re.search(r"парфюмерн\w*\s+вод", low):
        return "edp"
    if re.search(r"туалетн\w*\s+вод", low):
        return "edt"
    if re.search(r"(?<![а-яё])духи(?![а-яё])", low):
        return "parfum"
    return None


def extract_gender(raw_name: str, catalog_gender: str = None):
    low = raw_name.lower()
    if re.search(r"\b(pour\s+femme|for\s+her|for\s+women|for\s+woman|woman|women|feminine|pour\s+elle|женск\w*)\b", low):
        return "female"
    if re.search(r"\b(pour\s+homme|for\s+him|for\s+men|for\s+man|man|men|masculine|pour\s+lui|мужск\w*)\b", low):
        return "male"
    if catalog_gender in ("male", "female"):
        return catalog_gender
    return None


def fetch_missing_brands(cache: dict) -> dict:
    print("=== STEP B.1: Fetching missing designer pages from fragrantica.ru (polite urllib) ===")
    fetched = 0
    for brand_name, url in DESIGNERS_TO_FETCH:
        if brand_name in cache and len(cache[brand_name]) >= 10:
            print(f"  [SKIP] {brand_name}: already cached ({len(cache[brand_name])} perfumes)")
            continue
        print(f"  [FETCH] {brand_name} <- {url} ...", end=" ", flush=True)
        req = urllib.request.Request(
            url,
            headers={
                "User-Agent": UA,
                "Accept": "text/html,application/xhtml+xml,*/*;q=0.8",
                "Accept-Language": "ru-RU,ru;q=0.9,en-US;q=0.8,en;q=0.7",
            },
        )
        try:
            with urllib.request.urlopen(req, timeout=18, context=SSL_CTX) as resp:
                html = resp.read().decode("utf-8", errors="ignore")
                low = html.lower()
                if "just a moment" in low or "cf-browser-verification" in low or "turnstile" in low:
                    print("BLOCKED (Cloudflare/CAPTCHA) - skipping cleanly!")
                    continue
                matches = re.findall(r'/perfume/[^/]+/([^/"\']+)-(\d+)\.html', html)
                seen = set()
                items = []
                for slug, pid in matches:
                    if pid in seen:
                        continue
                    seen.add(pid)
                    items.append({
                        "id": pid,
                        "slug": slug,
                        "name": slug.replace("-", " "),
                        "image": f"https://fimgs.net/mdimg/perfume/375x500.{pid}.jpg",
                    })
                if items:
                    cache[brand_name] = items
                    fetched += 1
                    print(f"OK ({len(items)} perfumes)")
                else:
                    print("0 perfumes found")
        except urllib.error.HTTPError as e:
            print(f"HTTP {e.code} ({e.reason}) - skipping")
            if e.code in (403, 429):
                time.sleep(3.0)
        except Exception as e:
            print(f"ERROR: {e}")
        time.sleep(1.5)

    if fetched > 0:
        with open(CACHE_PATH, "w", encoding="utf-8") as f:
            json.dump(cache, f, ensure_ascii=False, indent=2)
        print(f"Saved updated fragrantica_cache.json (+{fetched} brands, total {len(cache)} brands, {sum(len(v) for v in cache.values())} perfumes)")
    return cache


def brand_word_set(brand_key: str, aliases: list[str]) -> set[str]:
    ws = set()
    for s in [brand_key] + aliases:
        ws.update(norm_text(s).split())
    ws.update(["perfumes", "parfums", "paris", "london", "milano", "collection", "prives"])
    return ws


def parse_fragrantica_entry(fp: dict, brand_key: str, b_words: set[str]):
    raw_name = fp.get("name") or ""
    conc = extract_conc(raw_name, is_fragrantica=True)
    gender = extract_gender(raw_name)
    norm = norm_text(raw_name)
    tokens = norm.split()

    # Strip leading brand words ONLY if non-brand tokens remain!
    # Keep words like "dior" in "Miss Dior", "Gris Dior", "Dior Homme" when followed by model words,
    # or strip pure repeated brand prefix like "Giorgio Armani ..." -> "...".
    brand_prefix_tokens = norm_text(brand_key).split()
    stripped = list(tokens)
    # Remove trailing year like 2011/2020 from matching core (kept in year_tok for tie-breaking)
    year_tok = None
    if len(stripped) >= 2 and re.fullmatch(r"(19|20)\d{2}", stripped[-1]):
        year_tok = stripped.pop()

    # Strip all leading brand words when non-brand tokens remain (e.g. "Emporio Armani Stronger With You" -> "Stronger With You", "Boss Bottled" -> "Bottled")
    while len(stripped) > 1 and stripped[0] in b_words:
        stripped.pop(0)

    # Remove concentration tokens & generic articles from core model tokens
    core = [t for t in stripped if t not in CONC_WORDS and t not in GENERIC_STOPWORDS]
    # Remove gender filler words when other model tokens exist
    gender_stripped = [t for t in core if t not in ("men", "man", "women", "woman", "him", "her", "elle", "lui")]
    if gender_stripped:
        core_no_gender = gender_stripped
    else:
        core_no_gender = core

    # Check if core consists ONLY of brand words (toxic self-named perfume like "Dior Dior", "Dolce & Gabbana", "Byredo", "Prada", "Le De Givenchy")
    distinctive = [t for t in core if t not in b_words]
    is_brand_only = len(distinctive) == 0

    return {
        "fp": fp,
        "raw_name": raw_name,
        "norm": norm,
        "tokens": tokens,
        "core": core,                  # keeps homme/femme/woman/man if present in model name
        "core_no_gender": core_no_gender,
        "distinctive": distinctive,
        "conc": conc,
        "gender": gender,
        "year": year_tok,
        "is_brand_only": is_brand_only,
    }


def parse_catalog_product(p: dict, brand_key: str, b_words: set[str]):
    raw_name = p.get("name") or ""
    # Strip [аналог ...] and (...) parentheticals like (тестер), (отливант)
    cleaned = re.sub(r"\[[^\]]*\]", " ", raw_name)
    cleaned = re.sub(r"\([^)]*\)", " ", cleaned)
    cleaned = re.sub(r"\b\d+(?:[.,]\d+)?\s*(?:мл|ml|г|g|л|l)\b", " ", cleaned, flags=re.I)
    cleaned = re.sub(r"\b(отливант|тестер|пробник|драмминг|dramming|запаска|декодированный|рефил|refill|без\s+крышки|без\s+коробки|old\s+design|new\s+design)\b", " ", cleaned, flags=re.I)

    conc = extract_conc(raw_name, is_fragrantica=False)
    gender = extract_gender(raw_name, p.get("gender"))

    # Strip Russian product-form & gender words before extracting English model tokens
    cleaned_en = re.sub(
        r"\b(парфюмерная\s+вода|туалетная\s+вода|одеколон|масляные\s+духи|концентрированные\s+духи|духи|мужской|женский|унисекс|мужская|женская)\b",
        " ",
        cleaned,
        flags=re.I,
    )
    norm = norm_text(cleaned_en)
    tokens = norm.split()
    # Strip repeated leading brand words
    while tokens and tokens[0] in b_words:
        tokens.pop(0)
    # Also handle "c dior", "paco rabanne", "jean paul gaultier"
    core = [t for t in tokens if t not in CONC_WORDS and t not in GENERIC_STOPWORDS]
    core_set = set(core)
    # Full haystack token set (mirrors server/imageResolver.ts!)
    full_hay = norm_text(f"{p.get('brand', '')} {raw_name}")
    full_tokens = set(full_hay.split())
    return {
        "p": p,
        "raw_name": raw_name,
        "conc": conc,
        "gender": gender,
        "core": core,
        "core_set": core_set,
        "full_tokens": full_tokens,
        "full_hay": full_hay,
    }


def match_catalog_to_fragrantica(cat_item: dict, parsed_fps: list[dict], b_words: set[str]):
    """
    Strict exact/flanker-safe matcher:
    1. Every non-brand token of fp.core must appear in catalog item's tokens.
    2. Never match a brand-only Fragrantica perfume (Dior Dior, Prada, Byredo, etc.).
    3. Reject if catalog item has strong extra flanker words that fp lacks, UNLESS it's just gender/year noise.
    4. Prefer exact concentration match and exact gender match.
    """
    cat_tokens = cat_item["full_tokens"]
    cat_core_set = cat_item["core_set"]
    cat_conc = cat_item["conc"]
    cat_gender = cat_item["gender"]

    if not cat_core_set:
        return None

    # Tokens that are NEVER ignorable if present in catalog model name but absent in Fragrantica entry
    STRONG_MODIFIERS = {
        "elixir", "intense", "intensely", "extreme", "absolu", "absolute", "sport",
        "noir", "noire", "black", "white", "gold", "golden", "silver", "rose", "rouge",
        "bleu", "blue", "red", "green", "pink", "purple", "violet", "yellow", "orange",
        "oud", "aoud", "amber", "ambre", "musk", "musc", "vanille", "vanilla", "leather",
        "tobacco", "cherry", "peach", "iris", "vetiver", "santal", "cedar", "fig",
        "fraiche", "tendre", "vive", "sensuelle", "blooming", "bouquet", "cherie",
        "hypnotic", "pure", "midnight", "girl", "boy", "lady", "privé", "prive", "privee",
        "boisee", "society", "reserve", "royal", "lucky", "phantom", "fame", "invictus",
        "olympea", "victory", "paradis", "rocks", "flame", "energy", "najim", "dylan",
        "turquoise", "qahwa", "dukhan", "zanzibar", "bourbon", "candy", "tous", "moi",
        "amethyst", "sublime", "honor", "glory", "noble", "blush", "precieux", "urban",
        "milestone", "sillage", "untold", "iconic", "imperiale", "imperial", "bling",
        "maleka", "lionheart", "overdose", "limited", "collector", "exclusif", "exclusive",
        "profondo", "profumo", "essenza", "instinct", "code", "stronger", "because",
        "in", "motion", "bottled", "scent", "alive", "night", "infinite", "tonic",
        "triumph", "beyond", "magnetic", "rebel", "dive", "highness", "supremacy",
        "turathi", "rare", "carbon", "lhomme", "ideal", "platine", "flames", "flowers",
        "glitter", "over", "illicit", "le", "forte", "acqua", "aqua", "velvet",
        "vip", "212", "ch", "good", "bad", "supreme", "blush", "very", "sexy", "heroes",
        "540", "46", "53", "45", "40", "21", "22", "23", "24", "25", "19", "5", "68",
        "i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x", "xi", "xii", "xvi",
        "1", "2", "3", "4", "7", "9", "10", "11", "12", "1872", "1888", "1861",
        "9pm", "9am", "b683", "m7", "k", "q", "y",
    }

    # Also check Dior Homme / Miss Dior / Bleu de Chanel / Eau Sauvage -> preserve 'eau' in extra_strong!
    STRONG_MODIFIERS.add("eau")
    best = None
    best_score = -1.0

    for fp in parsed_fps:
        if fp["is_brand_only"]:
            continue
        fp_core = fp["core"]
        if not fp_core:
            continue

        # Check all non-gender tokens of fp are present in cat_tokens
        fp_req = [t for t in fp_core if t not in ("men", "man", "women", "woman", "him", "her", "elle", "lui")]
        if not fp_req:
            fp_req = fp_core
        # Every required token of fp MUST exist in cat_tokens (exact word match!)
        if not all(t in cat_tokens for t in fp_req):
            continue

        # Check gender compatibility: if fp explicitly mentions gender, catalog must not contradict!
        if fp["gender"] and cat_gender and fp["gender"] != cat_gender:
            continue
        # If fp has explicit 'woman'/'women'/'femme'/'her'/'lady' in core and cat has none & isn't female
        if any(t in ("woman", "women", "femme", "lady", "her", "elle") for t in fp_core) and cat_gender == "male":
            continue
        if any(t in ("man", "men", "homme", "him", "lui") for t in fp_core) and cat_gender == "female":
            continue

        # Extra tokens in catalog model name that are NOT in fp's full tokens
        fp_tok_set = set(fp["tokens"])
        extra_in_cat = [t for t in cat_core_set if t not in fp_tok_set and t not in b_words]
        # Ignore benign noise tokens like gender words if fp gender matches
        extra_strong = [
            t for t in extra_in_cat
            if t in STRONG_MODIFIERS or (len(t) >= 3 and t not in ("men", "man", "women", "woman", "homme", "femme", "him", "her", "for", "pour", "new", "old", "original", "classic", "edition", "spray", "natural", "vaporisateur", "parfums", "perfumes"))
        ]
        # STRICT: if catalog has ANY strong differentiating word missing from fp, REJECT!
        # (Prevents Dior Homme from matching Dior Homme Intense, Sauvage from matching Sauvage Eau Forte,
        #  Armaf Odyssey from matching Odyssey Mega, Xerjoff Torino 21 from matching Torino 22!)
        if extra_strong:
            continue

        # Concentration scoring & conflict check
        conc_bonus = 0.0
        if fp["conc"] and cat_conc:
            if fp["conc"] == cat_conc:
                conc_bonus = 5.0
            elif {fp["conc"], cat_conc} == {"parfum", "extrait"}:
                conc_bonus = 2.0
            else:
                # Concentration mismatch (e.g. Sauvage EDT vs Sauvage Parfum or Sauvage EDP) -> heavy penalty
                conc_bonus = -8.0
        elif fp["conc"] is None and cat_conc == "edt":
            # Base Fragrantica release without concentration suffix is usually EDT
            conc_bonus = 1.5
        elif fp["conc"] is None and cat_conc in ("parfum", "extrait"):
            # Slight penalty so dedicated Parfum/Extrait entry wins over base entry
            conc_bonus = -1.0

        gender_bonus = 2.0 if (fp["gender"] and fp["gender"] == cat_gender) else 0.0
        # Penalize year-editions unless catalog explicitly mentions that year;
        # among identical slugs/scores without year, prefer lower classic Fragrantica ID (e.g. Acqua di Gio #410)
        year_penalty = 0.0
        if fp["year"] and fp["year"] not in cat_tokens:
            year_penalty = -0.8
        elif fp["year"] and fp["year"] in cat_tokens:
            year_penalty = 4.0

        pid_int = int(fp["fp"]["id"]) if str(fp["fp"].get("id", "")).isdigit() else 999999
        # Small tiebreaker favoring established mainline releases over random 6-digit flankers
        id_tiebreak = max(0.0, 0.25 - (pid_int / 1_000_000.0))

        # Specificity: more matched core tokens = better!
        score = len(fp_req) * 4.0 + len(fp["distinctive"]) * 2.0 + conc_bonus + gender_bonus + year_penalty + id_tiebreak
        if score > best_score:
            best_score = score
            best = fp

    # Reject if best match had a severe concentration mismatch and we shouldn't cross-contaminate
    if best is not None and best_score < 0:
        return None
    return best


def is_valid_image_bytes(data: bytes) -> bool:
    if len(data) < 2048:
        return False
    # JPEG, PNG, WebP magic headers
    if data[:3] == b"\xff\xd8\xff":
        return True
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return True
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return True
    return False


def download_and_validate_image(url: str, dest_path: str) -> tuple[bool, str]:
    if os.path.exists(dest_path) and os.path.getsize(dest_path) > 2048:
        with open(dest_path, "rb") as f:
            hdr = f.read(16)
        if hdr[:3] == b"\xff\xd8\xff" or hdr[:8] == b"\x89PNG\r\n\x1a\n":
            return True, "cached"

    tmp_path = dest_path + ".tmp"
    for attempt in range(2):
        try:
            req = urllib.request.Request(
                url,
                headers={"User-Agent": UA, "Accept": "image/avif,image/webp,image/jpeg,image/png,*/*"},
            )
            with urllib.request.urlopen(req, timeout=14, context=SSL_CTX) as resp:
                if resp.status != 200:
                    return False, f"http_{resp.status}"
                data = resp.read()
            if not is_valid_image_bytes(data):
                return False, "invalid_magic_or_small"
            with open(tmp_path, "wb") as f:
                f.write(data)
            sub = subprocess.run(
                ["sips", "-Z", "800", "-s", "format", "jpeg", "-s", "formatOptions", "86", tmp_path, "--out", dest_path],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
            if os.path.exists(tmp_path):
                os.remove(tmp_path)
            if sub.returncode == 0 and os.path.exists(dest_path) and os.path.getsize(dest_path) > 2048:
                return True, "downloaded"
            return False, "sips_failed"
        except urllib.error.HTTPError as e:
            if e.code == 429 and attempt == 0:
                time.sleep(2.5)
                continue
            return False, f"http_{e.code}"
        except Exception as e:
            if os.path.exists(tmp_path):
                try:
                    os.remove(tmp_path)
                except OSError:
                    pass
            return False, f"err_{type(e).__name__}"
    return False, "failed"


def build_catalog_brand_map(products: list[dict], cache: dict):
    """Map every catalog perfume bottle product to its canonical cache brand key."""
    # Reverse lookup alias -> brand_key (longest alias first)
    alias_pairs = []
    for bk, (_, aliases) in BRAND_ALIASES.items():
        if bk not in cache and bk != "Casamorati":
            continue
        for a in aliases:
            alias_pairs.append((a.lower(), bk))
    # Also include any brand in cache not explicitly in BRAND_ALIASES
    for bk in cache:
        if bk not in BRAND_ALIASES:
            alias_pairs.append((bk.lower(), bk))
    alias_pairs.sort(key=lambda x: -len(x[0]))

    by_brand = defaultdict(list)
    skipped_sets = 0
    skipped_analogs = 0

    for p in products:
        if p.get("kind") != "perfume":
            continue
        name = p.get("name") or ""
        cat_name = p.get("categoryName") or ""
        nl = name.lower()
        if "аналог" in nl or "мотив" in nl:
            skipped_analogs += 1
            continue
        if GIFT_SET_RE.search(f"{name} {cat_name}") or NON_BOTTLE_RE.search(name):
            skipped_sets += 1
            continue

        pb = (p.get("brand") or "").lower().strip()
        pb_norm = norm_text(pb)
        matched_bk = None
        for alias, bk in alias_pairs:
            if pb == alias or pb_norm == alias:
                matched_bk = bk
                break
        if not matched_bk:
            for alias, bk in alias_pairs:
                if len(alias) >= 4 and (pb.startswith(alias + " ") or pb_norm.startswith(alias + " ")):
                    matched_bk = bk
                    break
        if matched_bk == "Casamorati":
            matched_bk = "Xerjoff"
        if matched_bk and matched_bk in cache:
            by_brand[matched_bk].append(p)

    print(f"Mapped bottle SKUs into {len(by_brand)} cached brands (skipped {skipped_sets} sets/accessories, {skipped_analogs} analogs)")
    return by_brand


def make_rule_filename(brand_key: str, fp: dict) -> str:
    prefix = BRAND_ALIASES.get(brand_key, (re.sub(r"[^a-z0-9]+", "-", brand_key.lower()).strip("-"), []))[0]
    slug = re.sub(r"[^a-z0-9]+", "-", (fp.get("slug") or fp.get("name") or "").lower()).strip("-")
    # Avoid double brand prefix (e.g. dior-dior-homme -> dior-homme, boss-boss-bottled -> boss-bottled)
    if slug.startswith(prefix + "-"):
        return f"{slug}.jpg"
    cand1 = f"{prefix}-{slug}.jpg"
    return cand1


def generate_rules_and_sync(cache: dict, download_missing: bool = True):
    with open(CATALOG_PATH, "r", encoding="utf-8") as f:
        catalog = json.load(f)
    products = catalog["products"]

    by_brand = build_catalog_brand_map(products, cache)

    matched_entries = {}  # (brand_key, fp_id) -> (parsed_fp, filename, list_of_cat_items)
    brand_all_catalog_tokens = defaultdict(list)

    print("=== STEP B.2: Matching catalog models strictly to Fragrantica entries ===")
    total_matched_skus = 0
    for brand_key, prods in sorted(by_brand.items(), key=lambda x: -len(x[1])):
        aliases = BRAND_ALIASES.get(brand_key, (None, [brand_key.lower()]))[1]
        b_words = brand_word_set(brand_key, aliases)
        parsed_fps = [parse_fragrantica_entry(fp, brand_key, b_words) for fp in cache.get(brand_key, [])]

        for p in prods:
            ci = parse_catalog_product(p, brand_key, b_words)
            if ci["core"]:
                brand_all_catalog_tokens[brand_key].append(ci)
            best = match_catalog_to_fragrantica(ci, parsed_fps, b_words)
            if best:
                total_matched_skus += 1
                fname = make_rule_filename(brand_key, best["fp"])
                key = (brand_key, best["fp"]["id"])
                if key not in matched_entries:
                    matched_entries[key] = {
                        "brand_key": brand_key,
                        "parsed": best,
                        "file": fname,
                        "url": best["fp"]["image"],
                        "skus": [],
                    }
                matched_entries[key]["skus"].append(ci)

    print(f"Matched {total_matched_skus} bottle SKUs across {len(matched_entries)} unique exact Fragrantica models!")

    # Download missing images from fimgs.net (polite thread pool of 4 workers + validation!)
    to_download = [
        item for item in matched_entries.values()
        if item["url"] and not (
            os.path.exists(os.path.join(PROD_DIR, item["file"]))
            and os.path.getsize(os.path.join(PROD_DIR, item["file"])) > 2048
        )
    ]
    print(f"Images already on disk: {len(matched_entries) - len(to_download)}, need download: {len(to_download)}")

    dl_ok = 0
    dl_fail = 0
    if download_missing and to_download:
        print(f"=== STEP B.3: Downloading {len(to_download)} missing studio bottle images from fimgs.net ===")
        # Prioritize models with most SKUs first
        to_download.sort(key=lambda x: -len(x["skus"]))

        def _worker(item):
            dest = os.path.join(PROD_DIR, item["file"])
            ok, reason = download_and_validate_image(item["url"], dest)
            time.sleep(0.12)
            return item["file"], ok, reason

        with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:
            for idx, (fname, ok, reason) in enumerate(ex.map(_worker, to_download), 1):
                if ok:
                    dl_ok += 1
                else:
                    dl_fail += 1
                if idx % 150 == 0 or idx == len(to_download):
                    print(f"  Progress: {idx}/{len(to_download)} (ok={dl_ok}, fail={dl_fail})", flush=True)

    # Now build clean, zero-collision curated-image-rules.json!
    print("=== STEP B.4: Building zero-collision scripts/curated-image-rules.json ===")
    # Group verified entries by brand to compute automatic sibling exclude lists + conc/gender discriminators!
    rules_by_brand = defaultdict(list)

    for item in matched_entries.values():
        dest = os.path.join(PROD_DIR, item["file"])
        if not (os.path.exists(dest) and os.path.getsize(dest) > 2048):
            continue
        rules_by_brand[item["brand_key"]].append(item)

    # Also preserve valid existing exact rules for brands NOT in our cache (e.g. Zielinski, rare niche)
    # ONLY if their file exists, must is non-empty, not brand-only, and anyBrand is non-empty!
    existing_rules = []
    backup_rules_path = "/tmp/maison_backup_catalog/curated-image-rules.json"
    src_legacy = backup_rules_path if os.path.exists(backup_rules_path) else RULES_PATH
    if os.path.exists(src_legacy):
        try:
            with open(src_legacy, "r", encoding="utf-8") as f:
                existing_rules = json.load(f)
        except Exception:
            existing_rules = []

    final_rules = []
    seen_files = set()

    for brand_key, items in sorted(rules_by_brand.items()):
        aliases = BRAND_ALIASES.get(brand_key, (None, [brand_key.lower()]))[1]
        b_words = brand_word_set(brand_key, aliases)

        # Collect ALL known model token-sets for this brand (from full fragrantica_cache + full catalog)
        # so base rules exclude EVERY known flanker even if that flanker wasn't downloaded!
        all_brand_model_sets = []
        for fp in cache.get(brand_key, []):
            pfp = parse_fragrantica_entry(fp, brand_key, b_words)
            if not pfp["is_brand_only"] and pfp["core"]:
                all_brand_model_sets.append(set(pfp["core"]))
        for ci in brand_all_catalog_tokens.get(brand_key, []):
            if ci["core_set"]:
                all_brand_model_sets.append(ci["core_set"])

        # Group items with identical core_no_gender to see if they differ by conc or gender!
        core_groups = defaultdict(list)
        for it in items:
            p = it["parsed"]
            sig = tuple(sorted(set(p["core_no_gender"])))
            core_groups[sig].append(it)

        for sig, group in core_groups.items():
            # Sort flagship/most-matched entries first
            group.sort(key=lambda it: (-len(it["skus"]), 1 if it["parsed"]["year"] else 0, int(it["parsed"]["fp"]["id"]) if str(it["parsed"]["fp"].get("id", "")).isdigit() else 999999))
            has_conc_variants = len({it["parsed"]["conc"] for it in group if it["parsed"]["conc"]}) >= 1 and len(group) > 1
            concs_in_group = {it["parsed"]["conc"] for it in group if it["parsed"]["conc"]}
            genders_in_group = {it["parsed"]["gender"] for it in group if it["parsed"]["gender"]}
            has_gender_variants = len(genders_in_group) >= 2
            seen_variant_keys = set()

            for it in group:
                p = it["parsed"]
                fname = it["file"]
                if fname in seen_files:
                    continue

                # Build `must` tokens: ALL tokens from core (except pure gender words when we use `gender` field)
                must = list(dict.fromkeys(p["core_no_gender"]))
                # Ensure at least 1 non-brand token in `must`
                if not must or all(t in b_words for t in must):
                    continue

                vkey = (p["conc"], p["gender"])
                if vkey in seen_variant_keys:
                    # Only emit a second rule for the exact same (core, conc, gender) if it's a specific year explicitly present in catalog
                    if p["year"] and any(p["year"] in ci["full_tokens"] for ci in it["skus"]):
                        must.append(p["year"])
                    else:
                        continue
                else:
                    seen_variant_keys.add(vkey)

                must_set = set(must)

                # Automatic sibling exclude: for every OTHER model in this brand whose token set is a strict superset of must_set,
                # exclude its extra differentiating words!
                excl = set()
                for other_set in all_brand_model_sets:
                    if must_set < other_set:
                        diff = other_set - must_set
                        # Only add meaningful flanker differentiators (not brand words, not tiny articles)
                        for tok in diff:
                            if tok not in b_words and tok not in GENERIC_STOPWORDS and tok not in CONC_WORDS:
                                # Don't exclude gender words if this rule itself has no gender restriction & matches that gender
                                if tok in ("men", "man", "women", "woman", "homme", "femme", "him", "her", "elle", "lui"):
                                    if p["gender"] == "male" and tok in ("women", "woman", "femme", "her", "elle"):
                                        excl.add(tok)
                                    elif p["gender"] == "female" and tok in ("men", "man", "homme", "him", "lui"):
                                        excl.add(tok)
                                    continue
                                # Don't exclude years unless this is a non-year model? Actually excluding year isn't needed if year-specific rules sort first
                                if re.fullmatch(r"(19|20)\d{2}", tok):
                                    continue
                                excl.add(tok)

                # Keep exclude clean & bounded (never exclude a token that's in `must`!)
                excl -= must_set

                rule = {
                    "name": f"{brand_key} {p['raw_name']}",
                    "file": fname,
                    "anyBrand": aliases,
                    "must": must,
                }
                if excl:
                    rule["exclude"] = sorted(excl)

                # Concentration disambiguation when siblings share the same model name
                if has_conc_variants:
                    if p["conc"]:
                        rule["conc"] = p["conc"]
                    elif concs_in_group:
                        # Base model (e.g. Sauvage EDT) excludes the concentrations that have dedicated bottles!
                        rule["excludeConc"] = sorted(concs_in_group)
                elif p["conc"] in ("extrait", "cologne") and len(must) <= 2:
                    # Preserve explicit extrait/cologne requirement for concise names (e.g. "Aventus Cologne", "Baccarat Rouge 540 Extrait")
                    rule["conc"] = p["conc"]

                # Gender disambiguation when male & female bottles exist for the same model name
                if has_gender_variants and p["gender"]:
                    rule["gender"] = p["gender"]
                elif p["gender"] and any(t in ("woman", "women", "femme", "her", "elle", "man", "men", "homme", "him", "lui") for t in p["core"]):
                    rule["gender"] = p["gender"]
                elif not p["gender"] and genders_in_group == {"male"} and len(group) > 1:
                    # e.g. Club de Nuit Intense (women) vs Club de Nuit Intense Man (men)
                    rule["gender"] = "female"
                elif not p["gender"] and genders_in_group == {"female"} and len(group) > 1:
                    rule["gender"] = "male"

                final_rules.append(rule)
                seen_files.add(fname)

    # Carry over clean, non-toxic legacy rules for brands NOT covered by cache (e.g. rare niche / arabian already verified)
    covered_prefixes = {BRAND_ALIASES[bk][0] for bk in rules_by_brand if bk in BRAND_ALIASES}
    carried = 0
    for r in existing_rules:
        fname = r.get("file") or ""
        if not fname or fname in seen_files:
            continue
        if not os.path.exists(os.path.join(PROD_DIR, fname)):
            continue
        # Skip if brand is already cleanly rebuilt from Fragrantica cache
        clean_f = fname[5:] if fname.startswith("arab-") else fname
        if any(clean_f.startswith(pref + "-") for pref in covered_prefixes):
            continue
        must = [norm_text(m) for m in (r.get("must") or []) if norm_text(m)]
        # Flatten multi-word must tokens
        flat_must = []
        for m in must:
            flat_must.extend(m.split())
        flat_must = list(dict.fromkeys(flat_must))
        ab = [norm_text(b) for b in (r.get("anyBrand") or []) if norm_text(b)]
        if not flat_must or not ab:
            continue
        # Reject brand-only toxic legacy rules
        ab_words = set()
        for b in ab:
            ab_words.update(b.split())
        if all(t in ab_words or t in GENERIC_STOPWORDS or t in CONC_WORDS for t in flat_must):
            continue
        new_r = {
            "name": r.get("name") or fname,
            "file": fname,
            "anyBrand": ab,
            "must": flat_must,
        }
        if r.get("exclude"):
            new_r["exclude"] = r["exclude"]
        final_rules.append(new_r)
        seen_files.add(fname)
        carried += 1

    # Deterministic sort:
    # 1. More `must` tokens first
    # 2. Rules with explicit `conc` or `gender` first
    # 3. Fewer `exclude` rules? No: specific rules (with conc/gender) before generic fallback, then longer total token length
    final_rules.sort(
        key=lambda r: (
            -len(r["must"]),
            -(1 if r.get("conc") else 0),
            -(1 if r.get("gender") else 0),
            1 if r.get("excludeConc") else 0,
            -sum(len(t) for t in r["must"]),
            r["file"],
        )
    )

    with open(RULES_PATH, "w", encoding="utf-8") as f:
        json.dump(final_rules, f, ensure_ascii=False, indent=2)

    print(
        f"Wrote {len(final_rules)} clean rules to scripts/curated-image-rules.json "
        f"(rebuilt={len(final_rules) - carried}, carried_clean={carried}, downloaded={dl_ok}, dl_failed={dl_fail})"
    )


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--fetch-brands", action="store_true", help="Fetch missing brands from fragrantica.ru")
    ap.add_argument("--no-download", action="store_true", help="Skip downloading missing images from fimgs.net")
    args = ap.parse_args()

    cache = {}
    if os.path.exists(CACHE_PATH):
        with open(CACHE_PATH, "r", encoding="utf-8") as f:
            cache = json.load(f)

    if args.fetch_brands:
        cache = fetch_missing_brands(cache)

    generate_rules_and_sync(cache, download_missing=not args.no_download)


if __name__ == "__main__":
    main()
