"""Every word of a news video plus its pictures, for the blind fact reader.

Usage: python3 tools/video_text.py recipes/news-<date>-<slug>.json  →  news/<date>-<slug>/video-text.txt
"""

import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def main():
    recipe_path = Path(sys.argv[1]).resolve()
    r = json.loads(recipe_path.read_text())
    story = (ROOT / r["facts"]).parent
    dump = subprocess.run([sys.executable, str(ROOT / "tools" / "factcheck.py"), str(recipe_path), "--dump"],
                          capture_output=True, text=True).stdout
    dump = "\n".join(line for line in dump.splitlines() if not line.startswith("Fact check"))
    assets_file = story / "assets.json"
    assets = {Path(a["file"]).name: a for a in json.loads(assets_file.read_text())["assets"]} if assets_file.exists() else {}
    header = r.get("news", {})
    figure = header.get("figure", "")
    calm = header.get("style") == "calm"
    head = ("On screen all video: a thin top bar with the brand and, in scene 1, the topline; in the later scenes, the tag. "
            "A scene's statements are huge text shown one at a time: each replaces the one before. The narrator's words "
            "also show as captions." if calm else
            "On screen all video: the topline, brand and stack. The narrator's words also show as captions.")
    out = [head, "", dump.rstrip(), "", "=== Pictures shown, per scene (from assets.json), with the scene's photo credit ===",
           (f"(Colour backdrops show {figure!r} as huge faint outlined text drifting across the middle.)" if figure else "")]
    for i, s in enumerate(r["scenes"]):
        pics = [("backdrop, " + s["photo"].get("look", "clear"), s["photo"]["src"])] if s.get("photo") else \
            [("backdrop", f"(no photo: plain dark {s.get('bg', 'navy')} colour with a dot pattern)")]
        if s.get("frame"):
            pics.append(("picture card in the middle of the screen", s["frame"]["src"]))
        if s.get("logo"):
            pics.append(("'REPORTED BY' logo", s["logo"]))
        pics += [("logo", lg) for lg in s.get("logos", [])]
        out.append(f"Scene {i + 1}:")
        for role, src in pics:
            a = assets.get(Path(src).name)
            out.append(f"  {role}: {a['what']} ({a['licence']})" if a else f"  {role}: {src}")
        if s.get("credit"):
            out.append(f"  credit line: {s['credit']}")
    (story / "video-text.txt").write_text("\n".join(out) + "\n")
    print(f"Video text: {(story / 'video-text.txt').relative_to(ROOT)}")


if __name__ == "__main__":
    main()
