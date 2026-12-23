"""Makes the post pack: one folder per video with everything needed to post it (the manage-social skill).

Usage: python3 tools/postpack.py recipes/<name>.json      (make-video.sh runs it after the render)

Reads the recipe's "post" block, written by Claude with the recipe:
  "post": { "claims": [...],            # news: the facts the texts rest on (checked by factcheck.py)
            "title": "...",             # YouTube title, at most 100 characters
            "caption": "...",           # TikTok / Instagram / Facebook caption (hook line); hashtags are added after it
            "summary": "...",           # first lines of the YouTube description
            "hashtags": ["#..."],       # optional extras; the channel's own come first, 5 in all at most
            "coverAt": 0.5 }            # second of the video to save as cover.png (default 0.5)
and the channel's settings from channels/<channel>.json (badge, hashtags, footer, disclaimer, checklist).

Writes out/<name>/: video.mp4, cover.png, title.txt, caption.txt, description.txt, checklist.md.
Fails, writing nothing, if a text breaks a platform limit.
"""

import json
import shutil
import subprocess
import sys
from pathlib import Path

import news_assets

ROOT = Path(__file__).resolve().parent.parent
TITLE_MAX = 100  # YouTube
CAPTION_MAX = 2200  # Instagram (TikTok allows more)
DESCRIPTION_MAX = 5000  # YouTube
HASHTAGS_MAX = 5


def load_profile(recipe: dict) -> dict:
    name = recipe.get("channel")
    if not name:
        return {}
    return json.loads((ROOT / "channels" / f"{name}.json").read_text())


def hashtags(recipe: dict, profile: dict) -> list:
    tags = []
    for t in profile.get("hashtags", []) + recipe.get("post", {}).get("hashtags", []):
        if t.lower() not in (x.lower() for x in tags):
            tags.append(t)
    return tags[:HASHTAGS_MAX]


def texts(recipe: dict, profile: dict) -> dict:
    """The words of the pack, by file name."""
    post = recipe.get("post", {})
    news = bool(recipe.get("facts"))
    tags = hashtags(recipe, profile)
    caption = post.get("caption", "").strip()
    if tags:
        caption += "\n\n" + " ".join(tags)
    desc = [post.get("summary", "").strip()]
    sources = news_assets.description_lines(recipe)
    if sources:
        desc += [""] + sources
    disclaimer = profile.get("disclaimer", {}).get("news" if news else "explainer", "")
    if disclaimer:
        desc += ["", disclaimer]
    if profile.get("footer"):
        desc += ["", profile["footer"]]
    if tags:
        desc += ["", " ".join(tags)]
    return {
        "title.txt": post.get("title", "").strip() + "\n",
        "caption.txt": caption + "\n",
        "description.txt": "\n".join(desc).strip() + "\n",
    }


def problems(recipe: dict, words: dict) -> list:
    post = recipe.get("post")
    if not post:
        return ['the recipe has no "post" block (title, caption, summary)']
    out = []
    title = words["title.txt"].strip()
    if not title:
        out.append("post.title is empty")
    if len(title) > TITLE_MAX:
        out.append(f"post.title is {len(title)} characters; YouTube allows {TITLE_MAX}")
    if not post.get("caption", "").strip():
        out.append("post.caption is empty")
    if len(words["caption.txt"]) > CAPTION_MAX:
        out.append(f"the caption is {len(words['caption.txt'])} characters; Instagram allows {CAPTION_MAX}")
    if len(words["description.txt"]) > DESCRIPTION_MAX:
        out.append(f"the description is {len(words['description.txt'])} characters; YouTube allows {DESCRIPTION_MAX}")
    for name in ("title.txt", "description.txt"):
        if "<" in words[name] or ">" in words[name]:
            out.append(f"{name} has < or >, which YouTube refuses")
    for t in post.get("hashtags", []):
        if not t.startswith("#") or " " in t:
            out.append(f"hashtag {t!r} must start with # and have no spaces")
    return out


def checklist(recipe: dict, profile: dict, name: str) -> str:
    lines = [f"# Posting {name}", ""]
    if recipe.get("facts"):
        facts = json.loads((ROOT / recipe["facts"]).read_text())
        lines += [f"- [ ] **Before posting:** re-check the story is still true today. The facts were checked "
                  f"as of {facts.get('checkedAt', '')[:10]}; if it changed, don't post: remake the video.", ""]
    lines += [f"- [ ] {item}" for item in profile.get("checklist", [])]
    lines += ["- [ ] Cover: upload cover.png on every site; where a site refuses it, pick the closest frame. Never the first frame."]
    return "\n".join(lines) + "\n"


def grab_frame(video: Path, at: float, out: Path):
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-ss", f"{at:.3f}", "-i", str(video), "-frames:v", "1",
                    str(out)], check=True)


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__.strip().splitlines()[2])
    recipe_path = Path(sys.argv[1]).resolve()
    name = recipe_path.stem
    recipe = json.loads(recipe_path.read_text())
    video = ROOT / "out" / f"{name}.mp4"
    if not video.is_file():
        sys.exit(f"No video to pack: out/{name}.mp4. Render it first.")
    profile = load_profile(recipe)
    words = texts(recipe, profile)
    errors = problems(recipe, words)
    if errors:
        print(f"Post pack NOT made ({len(errors)} problems):", file=sys.stderr)
        for e in errors:
            print("  - " + e, file=sys.stderr)
        sys.exit(1)
    pack = ROOT / "out" / name
    pack.mkdir(parents=True, exist_ok=True)
    shutil.copy2(video, pack / "video.mp4")
    grab_frame(video, float(recipe["post"].get("coverAt", 0.5)), pack / "cover.png")
    for f, text in words.items():
        (pack / f).write_text(text)
    (pack / "checklist.md").write_text(checklist(recipe, profile, name))
    print(f"Post pack: out/{name}/ (video.mp4, cover.png, title.txt, caption.txt, description.txt, checklist.md)")


if __name__ == "__main__":
    main()
