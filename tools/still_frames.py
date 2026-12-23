"""Prints "<name> <frame>" lines for looking at a video: one frame near each scene's end, plus, for a calm news
scene, one just before each statement is replaced. Usage: python3 tools/still_frames.py build/<name>.json"""

import json
import re
import sys


def frames(recipe: dict, fps: int = 30) -> list:
    norm = lambda w: re.sub(r"[^a-z0-9]", "", w.lower())  # noqa: E731
    out, t = [], 0
    for i, s in enumerate(recipe["scenes"], start=1):
        n = round(s["seconds"] * fps)
        words, start = (s.get("audio") or {}).get("words", []), 0
        for k, st in enumerate(s.get("statements", [])[1:], start=1):
            j = next((j for j in range(start, len(words)) if norm(words[j]["text"]).startswith(norm(st.get("on", "")))), None)
            if j is not None:
                start = j + 1
                out.append((f"s{i:02d}-{k}", t + max(0, round(words[j]["start"] * fps) - 8)))
        out.append((f"s{i:02d}-end", t + max(0, n - 12)))
        t += n
    return out


if __name__ == "__main__":
    for name, frame in frames(json.load(open(sys.argv[1]))):
        print(name, frame)
