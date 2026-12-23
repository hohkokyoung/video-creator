"""Checks a news recipe against its fact sheet before anything is made.

Every piece of text the video says or shows must list the claims it rests on, and every amount, date,
number and weekday in that text must also appear in a saved quote of one of those claims. Forms don't
matter: "19 December" = "Dec 19", "RM10,000" = "RM 10k" = "ten thousand ringgit".

Usage: tools/.venv/bin/python tools/factcheck.py recipes/news-2026-12-20-duitnow-cap.json [--dump]
  --dump  also prints every piece of text with its claims (for the second reader and the owner).

A recipe is checked when it has "facts" (path to facts.json, from the project root). A recipe whose file name
starts with "news-" must have one. Other recipes are skipped, so old videos build as before.

What it can't do: tell whether a sentence twists a quote's meaning. It only matches numbers, dates and
weekdays, and checks that quotes are really in the saved sources. A person (or a second reader) does the rest.

Claims in facts.json:
  confirmed  backed by an official source ("official": true) or two separate outlets. A wire story printed
             by two papers is one source: give it "via": "Bernama" and it counts once.
  example    a made-up demo ("you try to send RM15,000"). Lists the exact "numbers" it may put on screen.
  conflict / single   recorded, but text can't use them.
A source marked "company": true is the company's own announcement. It confirms a claim only with
"attribute": "<company>", and then the video must say who claims it ("Apple says it's 2× faster").
Two pseudo-claims: "label" marks plain words with no facts in them ("You", "Your bank"); alone, it allows no
numbers or dates. "checked" allows the date in facts["checkedAt"], for an "as of 20 December" stamp.
"""

import calendar
import json
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# String fields that are settings, not words on screen. Every other string in the recipe counts as text.
NOT_TEXT = {
    "id", "type", "kind", "icon", "color", "board", "from", "to", "on", "show", "hide", "warn", "focus", "camera",
    "pin", "look", "of", "src", "style", "captions", "cutSound", "track", "name", "facts", "claims", "titleClaims",
    "sound", "accent", "pictureStyle",
    # News scenes: layout settings, picture files and the photo credit (checked against assets.json instead).
    "layout", "move", "mark", "logo", "card", "logos", "photo", "credit", "big", "half", "bg", "fit",
    # The channel the video is posted on (its badge and footer come from channels/<name>.json).
    "channel",
}
# A string ending like this names a picture file, wherever it is: not words on screen.
IMAGE_ENDINGS = (".jpg", ".jpeg", ".png", ".webp", ".svg")
# Licences whose pictures need no credit on screen (logos and screenshots name their owner in other ways).
NO_CREDIT = {"CC0", "public domain", "logo", "screenshot"}
# Whole branches that hold no words on screen (made by tools, or settings).
SKIP_BRANCHES = {"audio", "narrator", "music", "theme", "sfx", "pictureSettings", "character", "length",
                 # Hashtags carry no claims; keep facts out of them (the post's title and caption are checked).
                 "hashtags"}
# Number fields that are shown on screen (a stat counting up). Other numbers are positions and sizes.
SHOWN_NUMBERS = {"value", "amount"}

MONTHS = {
    "jan": 1, "january": 1, "feb": 2, "february": 2, "mar": 3, "march": 3, "apr": 4, "april": 4, "may": 5,
    "jun": 6, "june": 6, "jul": 7, "july": 7, "aug": 8, "august": 8, "sep": 9, "sept": 9, "september": 9,
    "oct": 10, "october": 10, "nov": 11, "november": 11, "dec": 12, "december": 12,
}
WEEKDAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]
STALE = [
    "yesterday", "today", "tonight", "tomorrow", "last night", "this morning", "this afternoon", "this evening",
    "this week", "last week", "next week", "this month", "last month", "next month", "this year", "last year",
    "next year", "this weekend", "last weekend", "next weekend",
]
SMALL = {
    "zero": 0, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10,
    "eleven": 11, "twelve": 12, "thirteen": 13, "fourteen": 14, "fifteen": 15, "sixteen": 16, "seventeen": 17,
    "eighteen": 18, "nineteen": 19, "twenty": 20, "thirty": 30, "forty": 40, "fifty": 50, "sixty": 60,
    "seventy": 70, "eighty": 80, "ninety": 90,
}
# "one" alone is skipped ("no one", "one of them"); it counts inside bigger numbers ("one hundred").
SCALES = {"hundred": 100, "thousand": 1_000, "million": 1_000_000, "billion": 1_000_000_000}
SUFFIX = {"k": 1_000, "thousand": 1_000, "mil": 1_000_000, "million": 1_000_000, "m": 1_000_000,
          "bil": 1_000_000_000, "billion": 1_000_000_000, "b": 1_000_000_000}


# Currency prefixes (longest first, so "US$" wins over "$") and words, to one code. € 1,199 ≠ $1,199.
CURRENCY = {"RM": "RM", "MYR": "RM", "US$": "USD", "USD": "USD", "$": "USD", "S$": "SGD", "SGD": "SGD",
            "A$": "AUD", "AUD": "AUD", "C$": "CAD", "CAD": "CAD", "HK$": "HKD", "HKD": "HKD", "€": "EUR",
            "EUR": "EUR", "£": "GBP", "GBP": "GBP", "¥": "JPY", "JPY": "JPY", "CNY": "CNY", "RMB": "CNY",
            "₹": "INR", "INR": "INR", "₩": "KRW", "KRW": "KRW"}
CURRENCY_PATTERN = "|".join(re.escape(c).replace("\\$", "\\s?\\$") if c.endswith("$") and len(c) > 1 else re.escape(c)
                            for c in sorted(CURRENCY, key=len, reverse=True))
CURRENCY_WORDS = {"euro": "EUR", "dollar": "USD", "pound": "GBP", "yen": "JPY", "yuan": "CNY", "rupee": "INR"}
# Units of tech amounts, to one spelling.
UNITS = {"gb": "GB", "gigabyte": "GB", "gigabytes": "GB", "tb": "TB", "terabyte": "TB", "terabytes": "TB",
         "mb": "MB", "megabyte": "MB", "megabytes": "MB", "kb": "KB", "ghz": "GHz", "mhz": "MHz", "hz": "Hz",
         "kw": "kW", "w": "W", "watt": "W", "watts": "W", "mah": "mAh", "nm": "nm", "nanometre": "nm",
         "nanometres": "nm", "nanometer": "nm", "nanometers": "nm", "ms": "ms", "millisecond": "ms",
         "milliseconds": "ms", "fps": "fps", "mp": "MP", "megapixel": "MP", "megapixels": "MP", "inch": "inch",
         "inches": "inch", "tops": "TOPS", "tflops": "TFLOPS", "gbps": "Gbps", "mbps": "Mbps",
         "second": "s", "seconds": "s", "minute": "min", "minutes": "min", "hour": "h", "hours": "h",
         "day": "day", "days": "day", "week": "week", "weeks": "week", "year": "year", "years": "year"}
UNIT_PATTERN = "|".join(sorted(UNITS, key=len, reverse=True))


def clean(s: str) -> str:
    """Same form for matching: no soft hyphens, straight quotes and dashes, single spaces."""
    s = unicodedata.normalize("NFKC", s).replace("\u00ad", "")
    s = re.sub(r"[\u2018\u2019\u2032]", "'", s)
    s = re.sub(r"[\u201c\u201d\u2033]", '"', s)
    s = re.sub(r"[\u2013\u2014]", "-", s)
    return re.sub(r"\s+", " ", s).strip()


def words_to_numbers(s: str) -> str:
    """Turns spelled-out numbers into digits: "ten thousand ringgit" -> "10000 ringgit"."""
    names = "|".join(list(SMALL) + list(SCALES) + ["one"])
    pattern = re.compile(rf"\b(?:{names})(?:[\s-]+(?:and[\s-]+)?(?:{names}))*\b", re.I)

    def value(m):
        parts = [p for p in re.split(r"[\s-]+", m.group(0).lower()) if p != "and"]
        if parts == ["one"]:
            return m.group(0)
        if all(p in SCALES for p in parts) and re.search(r"\d\s*$", m.string[: m.start()]):
            return m.group(0)  # "2.5 million": the digits read it, as an amount with a suffix
        total, current = 0, 0
        for p in parts:
            if p in SCALES:
                current = max(current, 1) * SCALES[p]
                if SCALES[p] >= 1000:
                    total, current = total + current, 0
            else:
                current += 1 if p == "one" else SMALL[p]
        return str(total + current)

    return pattern.sub(value, s)


def tokens(text: str) -> set:
    """The checkable facts in a piece of text: amounts, dates, weekdays and plain numbers."""
    s = words_to_numbers(clean(text))
    found = set()
    month = "|".join(sorted(MONTHS, key=len, reverse=True))

    def take(m):  # blank out what's been read so its digits aren't counted again
        return " " * (m.end() - m.start())

    def num(digits, suffix=None):
        v = float(digits.replace(",", ""))
        if suffix:
            v *= SUFFIX[suffix.lower()]
        return int(v) if v == int(v) else v

    # Money: RM10,000 / RM 10k / MYR 2.5 million / US$2,400 / €1,199 / S$99 / 10,000 ringgit / 999 euros
    def money(m):
        found.add(("money", CURRENCY[m.group(1).upper().replace(" ", "")], num(m.group(2), m.group(3))))
        return take(m)

    s = re.sub(rf"(?<![A-Za-z])({CURRENCY_PATTERN})\s?(\d[\d,]*(?:\.\d+)?)(?:\s?(k|mil|million|bil|billion|m|b)\b)?",
               money, s, flags=re.I)

    def money_word(m):
        found.add(("money", CURRENCY_WORDS[m.group(3).lower().rstrip("s")], num(m.group(1), m.group(2))))
        return take(m)

    s = re.sub(r"\b(\d[\d,]*(?:\.\d+)?)(?:\s?(k|mil|million|bil|billion)\b)?\s+(euros?|dollars?|pounds?|yen|yuan|rupees?)\b",
               money_word, s, flags=re.I)

    def ringgit(m):
        found.add(("money", "RM", num(m.group(1), m.group(2))))
        return take(m)

    s = re.sub(r"\b(\d[\d,]*(?:\.\d+)?)(?:\s?(k|mil|million|bil|billion)\b)?\s+ringgit\b", ringgit, s, flags=re.I)

    # Dates: 19 December (2026) / Dec 19(, 2026) / December 19th
    def date(m, day, mon, year):
        found.add(("date", MONTHS[mon.lower().rstrip(".")], int(day)))
        if year:
            found.add(("num", int(year)))
        return take(m)

    s = re.sub(rf"\b(\d{{1,2}})(?:st|nd|rd|th)?\s+(?:of\s+)?({month})\.?(?:,?\s+(\d{{4}}))?\b",
               lambda m: date(m, m.group(1), m.group(2), m.group(3)), s, flags=re.I)
    s = re.sub(rf"\b({month})\.?\s+(\d{{1,2}})(?:st|nd|rd|th)?\b(?:,?\s+(\d{{4}}))?",
               lambda m: date(m, m.group(2), m.group(1), m.group(3)), s, flags=re.I)

    # Percentages
    def pct(m):
        found.add(("pct", num(m.group(1))))
        return take(m)

    s = re.sub(r"\b(\d+(?:\.\d+)?)\s?(?:%|percent\b|per cent\b)", pct, s, flags=re.I)

    # Amounts with a unit: 16GB / 16 GB / 16-gigabyte / 575W / 5,000 mAh / 3 nm / 2 hours. 16 GB ≠ 16 TB.
    def qty(m):
        found.add(("qty", num(m.group(1)), UNITS[m.group(2).lower()]))
        return take(m)

    s = re.sub(rf"(?<![\w.])(\d[\d,]*(?:\.\d+)?)[\s-]?({UNIT_PATTERN})\b", qty, s, flags=re.I)

    # "2x faster" / "2× faster" / "three times faster"
    def times(m):
        found.add(("times", num(m.group(1))))
        return take(m)

    s = re.sub(r"(?<![\w.])(\d+(?:\.\d+)?)\s?(?:x\b|×|times\b)", times, s, flags=re.I)

    # Model names: letters joined to a number, with a capital in them: M5, A19, H100, GPT-5, RTX5090. M5 ≠ M6.
    def model(m):
        found.add(("model", (m.group(1) + m.group(2)).lower()))
        return take(m)

    s = re.sub(r"\b([A-Za-z]{0,5}[A-Z][A-Za-z]{0,5})-?(\d{1,5}[A-Za-z]{0,3})\b", model, s)

    for d in WEEKDAYS:
        if re.search(rf"\b{d}\b", s, re.I):
            found.add(("weekday", d))

    for m in re.finditer(r"(?<![\w.])(\d[\d,]*(?:\.\d+)?)(?:\s?(k|mil|million|bil|billion)\b)?", s, flags=re.I):
        found.add(("num", num(m.group(1).rstrip(","), m.group(2))))
    return found


def matches(t, pool: set) -> bool:
    """A fact from the video is backed if the same fact is in the quotes. A plain number may match an amount."""
    if t in pool:
        return True
    if t[0] == "num":
        return any((p[0] == "money" and p[2] == t[1]) or (p[0] in ("qty", "times") and p[1] == t[1]) for p in pool)
    if t[0] == "money":
        return ("num", t[2]) in pool
    return False


def stale_words(text: str) -> list:
    low = clean(text).lower()
    return [w for w in STALE if re.search(rf"\b{w}\b", low)]


def is_path(v: str) -> bool:
    return v.strip().lower().endswith(IMAGE_ENDINGS)


def image_paths(node):
    """Every string in this part of the recipe that names a picture file."""
    if isinstance(node, dict):
        for v in node.values():
            yield from image_paths(v)
    elif isinstance(node, list):
        for v in node:
            yield from image_paths(v)
    elif isinstance(node, str) and is_path(node):
        yield node


def spoken_words(say: str) -> list:
    """The words of a spoken line, with Kokoro sound overrides "[RENTAS](/…/)" turned back into the word."""
    return [norm_word(w) for w in re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", say).split()]


def norm_word(w: str) -> str:
    return re.sub(r"[^a-z0-9]", "", w.lower())


def check_cues(recipe: dict) -> list:
    """A step's "on" word must be in its scene's spoken line, found the way the engine finds it (the first word
    starting with it, after the last cue). Otherwise the engine quietly spreads the pieces out evenly."""
    errors = []
    for i, scene in enumerate(recipe.get("scenes", [])):
        words, start = spoken_words(scene.get("say", "")), 0
        for k, st in enumerate(scene.get("steps", [])):
            if "on" not in st:
                continue
            key = norm_word(st["on"])
            idx = next((j for j in range(start, len(words)) if words[j].startswith(key)), -1)
            if idx < 0:
                errors.append(f"recipe.scenes[{i}].steps[{k}]: cue word {st['on']!r} isn't in the spoken line "
                              f"(after the earlier cues): {scene.get('say', '')!r}")
            else:
                start = idx + 1
        start = 0
        for k, st in enumerate(scene.get("statements", [])):  # the calm look: the first is up at the cut
            if "on" not in st:
                continue
            key = norm_word(st["on"])
            idx = next((j for j in range(start, len(words)) if words[j].startswith(key)), -1)
            if idx < 0:
                errors.append(f"recipe.scenes[{i}].statements[{k}]: cue word {st['on']!r} isn't in the spoken line "
                              f"(after the earlier cues): {scene.get('say', '')!r}")
            else:
                start = idx + 1
    return errors


def check_assets(recipe: dict, base: Path) -> list:
    """Every picture must be listed in assets.json with a licence. A picture whose licence asks for credit
    needs its credit in the scene's "credit" line; a headline screenshot needs its outlet in the "source" line."""
    used = list(image_paths(recipe))
    if not used:
        return []
    path = base / "assets.json"
    if not path.is_file():
        return [f"pictures are used but there is no {path.name} next to the fact sheet"]
    by_name = {Path(a.get("file", "")).name: a for a in json.loads(path.read_text()).get("assets", [])}
    errors = []
    for i, scene in enumerate(recipe.get("scenes", [])):
        for img in dict.fromkeys(image_paths(scene)):
            a = by_name.get(Path(img).name)
            where = f"recipe.scenes[{i}]"
            if a is None:
                errors.append(f"{where}: picture {img} isn't listed in assets.json")
                continue
            if not a.get("licence") or not a.get("source"):
                errors.append(f"{where}: picture {img} has no licence or source in assets.json")
            if not (base / a.get("file", "")).is_file():
                errors.append(f"{where}: picture {img}: its file {a.get('file')} is missing from the story folder")
            if a.get("licence") not in NO_CREDIT and a.get("credit", "\0") not in scene.get("credit", ""):
                errors.append(f"{where}: picture {img} ({a.get('licence')}) needs {a.get('credit')!r} "
                              f"in the scene's credit line")
            if a.get("licence") == "screenshot" and (a.get("outlet") or "\0") not in scene.get("source", ""):
                errors.append(f"{where}: screenshot {img} needs its outlet {a.get('outlet')!r} named in the "
                              f"scene's source line")
    for img in image_paths({k: v for k, v in recipe.items() if k != "scenes"}):
        if Path(img).name not in by_name:
            errors.append(f"recipe: picture {img} isn't listed in assets.json")
    return errors


def shown_text(node, claims=None, where="recipe", root=True):
    """Yields (where, text, claims) for every piece of text in the recipe, with its nearest claims."""
    if isinstance(node, dict):
        if not root and "claims" in node:
            claims = node["claims"]
        for k, v in node.items():
            if k in SKIP_BRANCHES:
                continue
            here = f"{where}.{k}"
            if root and k == "title" and isinstance(v, str):
                yield here, v, node.get("titleClaims")
            elif isinstance(v, str):
                if k not in NOT_TEXT and not is_path(v) and re.search(r"[A-Za-z0-9]", v):
                    yield here, v, claims
            elif isinstance(v, (int, float)) and not isinstance(v, bool):
                if k in SHOWN_NUMBERS:
                    text = f"{node.get('prefix', '')}{v:,}{node.get('suffix', '')}"
                    yield here, text, claims
            elif k not in NOT_TEXT:
                yield from shown_text(v, claims, here, root=False)
    elif isinstance(node, list):
        for i, v in enumerate(node):
            if isinstance(v, str):
                if not is_path(v) and re.search(r"[A-Za-z0-9]", v):
                    yield f"{where}[{i}]", v, claims
            else:
                yield from shown_text(v, claims, f"{where}[{i}]", root=False)


def check_facts(facts: dict, base: Path) -> tuple:
    """Checks the fact sheet itself. Returns (errors, {claim id: claim})."""
    errors, by_id = [], {}
    for c in facts.get("claims", []):
        cid = c.get("id")
        if not cid or cid in by_id or cid in ("label", "checked"):
            errors.append(f"fact sheet: claim id {cid!r} is missing, repeated or reserved")
            continue
        by_id[cid] = c
        status = c.get("status")
        if status == "example":
            if not c.get("numbers"):
                errors.append(f"fact sheet: example claim {cid!r} must list the 'numbers' it may use")
            continue
        if status not in ("confirmed", "conflict", "single"):
            errors.append(f"fact sheet: claim {cid!r} has unknown status {status!r}")
        sources = c.get("sources", [])
        for s in sources:
            q, f = s.get("quote", ""), s.get("file", "")
            path = base / f
            if not q or not f:
                errors.append(f"fact sheet: claim {cid!r} has a source with no quote or file")
            elif not path.is_file():
                errors.append(f"fact sheet: claim {cid!r} points at a missing file {f}")
            elif clean(q).lower() not in clean(path.read_text()).lower():
                errors.append(f"fact sheet: claim {cid!r}: quote not found in {f}: {q[:70]!r}")
        if status == "confirmed":
            separate = {(s.get("via") or s.get("outlet") or "").lower() for s in sources if not s.get("company")}
            official = any(s.get("official") and not s.get("company") for s in sources)
            company = any(s.get("company") for s in sources)
            if not official and len(separate - {""}) < 2:
                if company and not c.get("attribute"):
                    errors.append(f"fact sheet: claim {cid!r} rests on the company's own word: add \"attribute\": "
                                  f"\"<company>\" so the video says who claims it, or back it with two outlets")
                elif not company:
                    errors.append(f"fact sheet: claim {cid!r} is 'confirmed' but has neither an official source "
                                  f"nor two separate outlets")
    return errors, by_id


def check(recipe: dict, recipe_name: str) -> tuple:
    """Returns (errors, pieces) where pieces is the list of (where, text, claims)."""
    facts_path = recipe.get("facts")
    if not facts_path:
        if recipe_name.startswith("news-"):
            return [f"{recipe_name}: news recipes must point at a fact sheet with \"facts\""], []
        return [], []
    path = ROOT / facts_path
    if not path.is_file():
        return [f"fact sheet not found: {facts_path}"], []
    facts = json.loads(path.read_text())
    errors, by_id = check_facts(facts, path.parent)
    errors += check_assets(recipe, path.parent) + check_cues(recipe)

    pieces = list(shown_text(recipe))
    for where, text, claims in pieces:
        if not claims:
            errors.append(f"{where}: no claims listed for {text!r}")
            continue
        for w in stale_words(text):
            errors.append(f"{where}: {w!r} goes out of date once posted; say the date instead: {text!r}")
        found = tokens(text)
        if claims == ["label"]:
            if found:
                errors.append(f"{where}: marked 'label' but holds facts {sorted(map(str, found))}: {text!r}")
            continue
        pool = set()
        for cid in claims:
            if cid == "label":
                continue
            if cid == "checked":  # "as of <date>": the day the fact sheet was checked
                pool |= tokens(checked_day(facts))
                continue
            c = by_id.get(cid)
            if c is None:
                errors.append(f"{where}: unknown claim {cid!r}")
                continue
            if c.get("status") == "example":
                for n in c.get("numbers", []):
                    pool |= tokens(n)
            elif c.get("status") == "confirmed":
                for s in c.get("sources", []):
                    pool |= tokens(s.get("quote", ""))
                    # A "Source: The Star, 20 Dec 2026" line may give the day a source of this claim came out.
                    if where.endswith(".source") and s.get("published"):
                        pool |= tokens(iso_day(s["published"]))
            else:
                errors.append(f"{where}: claim {cid!r} is {c.get('status')!r}, not usable yet")
        for t in sorted(found, key=str):
            if not matches(t, pool):
                errors.append(f"{where}: {describe(t)} isn't in the quotes of {claims}: {text!r}")
    errors += check_attribution(pieces, by_id, captions=recipe.get("captions") == "phrases")
    return errors, pieces


def check_attribution(pieces: list, by_id: dict, captions: bool = False) -> list:
    """A claim with "attribute": "Apple" is Apple's own word: a spoken line using it must name Apple, and an
    on-screen piece must name it itself or have it named by another on-screen piece of the same scene, or of the
    header (e.g. a lead "Apple says:" above a pill "2× faster"). Post texts (title, caption) must each name it.
    A calm scene's statement may also rest on its scene's spoken line naming the company, when captions show every
    spoken word on screen. The small tag at the top doesn't count."""
    def scene_of(where):  # on-screen pieces seen together: one scene, or the header (shown all video long)
        if where.startswith("recipe.news."):
            return "header"
        m = re.match(r"recipe\.scenes\[(\d+)\]", where)
        return int(m.group(1)) if m else None

    errors = []
    for where, text, claims in pieces:
        for cid in claims or []:
            name = (by_id.get(cid) or {}).get("attribute")
            if not name or name.lower() in text.lower():
                continue
            spoken = where.endswith(".say")
            i = scene_of(where)
            if not spoken and i is not None and any(
                scene_of(w) == i and not w.endswith(".say") and name.lower() in t.lower() for w, t, _ in pieces
            ):
                continue
            if captions and re.search(r"\.statements\[\d+\]\.text$", where) and any(
                scene_of(w) == i and w.endswith(".say") and name.lower() in t.lower() for w, t, _ in pieces
            ):
                continue
            place = "this spoken line" if spoken else "this text or another on-screen piece of the scene"
            errors.append(f"{where}: claim {cid!r} is {name}'s own word: name {name} in {place} "
                          f"(\"{name} says …\"): {text!r}")
    return errors


def checked_day(facts: dict) -> str:
    """facts["checkedAt"] ("2026-12-20T21:15+08:00") as "20 December 2026"."""
    return iso_day(facts.get("checkedAt", ""))


def iso_day(stamp: str) -> str:
    """ "2026-12-20" (or a full timestamp) as "20 December 2026"."""
    m = re.match(r"(\d{4})-(\d{2})-(\d{2})", stamp)
    return f"{int(m.group(3))} {calendar.month_name[int(m.group(2))]} {m.group(1)}" if m else ""


def describe(t) -> str:
    if t[0] == "money":
        return f"{t[1]}{t[2]:,}"
    if t[0] == "date":
        return f"date {t[2]} {calendar.month_name[t[1]]}"
    if t[0] == "pct":
        return f"{t[1]}%"
    if t[0] == "qty":
        return f"{t[1]:,} {t[2]}"
    if t[0] == "times":
        return f"{t[1]}×"
    if t[0] == "model":
        return f"model name {t[1]!r}"
    return f"{t[0]} {t[1]}"


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if len(args) != 1:
        sys.exit(__doc__.strip().splitlines()[2])
    recipe_path = Path(args[0])
    recipe = json.loads(recipe_path.read_text())
    errors, pieces = check(recipe, recipe_path.stem)
    if "--dump" in sys.argv:
        for where, text, claims in pieces:
            print(f"{where}\n  {text}\n  claims: {claims}")
    if not recipe.get("facts") and not errors:
        return  # not a news recipe
    if errors:
        print(f"Fact check FAILED ({len(errors)} problems):", file=sys.stderr)
        for e in errors:
            print("  - " + e, file=sys.stderr)
        sys.exit(1)
    print(f"Fact check passed: {len(pieces)} pieces of text, each backed by its quotes.")


if __name__ == "__main__":
    main()
