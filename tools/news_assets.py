"""Pictures for news videos: copies a story's pictures into the engine, and writes the video description.

A news recipe has "facts": "news/<slug>/facts.json". Its pictures live in news/<slug>/assets/ and are listed,
with their source and licence, in news/<slug>/assets.json. The engine reads them from
engine/public/news/<slug>/ (not tracked by git; this copies them there).

description_lines() gives what the screen has no room for: the news sources, and every picture's title, author,
source, licence link and the changes made, as CC BY-SA asks. tools/postpack.py puts it in the description.
"""

import json
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def story_dir(recipe: dict):
    facts = recipe.get("facts")
    return (ROOT / facts).parent if facts else None


def copy_assets(recipe: dict, public: Path):
    story = story_dir(recipe)
    if not story or not (story / "assets").is_dir():
        return
    dest = public / "news" / story.name
    dest.mkdir(parents=True, exist_ok=True)
    for f in (story / "assets").iterdir():
        target = dest / f.name
        if f.is_file() and (not target.exists() or target.stat().st_mtime < f.stat().st_mtime):
            shutil.copy2(f, target)


def description_lines(recipe: dict) -> list:
    """What the screen has no room for: the story, the checked-as-of date, the sources and every picture's
    credit and licence (as CC BY-SA asks). Empty for a recipe with no fact sheet."""
    story = story_dir(recipe)
    if not story:
        return []
    facts = json.loads((story / "facts.json").read_text())
    assets_file = story / "assets.json"
    assets = json.loads(assets_file.read_text())["assets"] if assets_file.exists() else []

    lines = [f"Facts checked as of {facts.get('checkedAt', '')[:10]}.", "", "Sources:"]
    seen, used_claims = set(), set(claim_ids(recipe))
    for claim in facts["claims"]:
        if claim.get("status") != "confirmed" or claim.get("id") not in used_claims:
            continue
        for s in claim.get("sources", []):
            if s.get("url") and s["url"] not in seen:
                seen.add(s["url"])
                lines.append(f"- {s.get('outlet', '')}, {s.get('published', '')}: {s['url']}")
    used = {Path(p).name for p in image_paths(recipe)}
    shown = [a for a in assets if Path(a["file"]).name in used]
    if shown:
        lines += ["", "Pictures:"]
        for a in shown:
            bits = [a["what"], f"by {a['author']}", a["source"]]
            if a["licence"] not in ("logo", "screenshot"):
                bits.append(f"{a['licence']} ({a.get('licenceUrl', '')})")
            elif a["licence"] == "logo":
                bits.append("trademark of its owner, shown to name the source")
                if a.get("licenceUrl"):
                    bits.append(f"Wikimedia file licence: {a['licenceUrl']}")
            else:
                bits.append("screenshot shown as news reporting, with the outlet named")
            if a.get("changes"):
                bits.append(f"changes: {a['changes']}")
            lines.append("- " + "; ".join(bits))
    return lines


def claim_ids(node):
    """Every claim id the recipe uses ("claims" and "titleClaims" lists, anywhere in it)."""
    if isinstance(node, dict):
        for k, v in node.items():
            if k in ("claims", "titleClaims") and isinstance(v, list):
                yield from v
            else:
                yield from claim_ids(v)
    elif isinstance(node, list):
        for v in node:
            yield from claim_ids(v)


IMAGE_ENDINGS = (".jpg", ".jpeg", ".png", ".webp", ".svg")


def image_paths(node):
    """Every string in the recipe that names a picture file."""
    if isinstance(node, dict):
        for v in node.values():
            yield from image_paths(v)
    elif isinstance(node, list):
        for v in node:
            yield from image_paths(v)
    elif isinstance(node, str) and node.lower().endswith(IMAGE_ENDINGS):
        yield node
