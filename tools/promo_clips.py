"""Gets everything the portfolio video (engine/src/promo/) needs, from the project's own finished work.

Usage: tools/.venv/bin/python tools/promo_clips.py [--clips-only]

1. Renders the two explainers again without their channel badge → out/promo/<name>.mp4 (skipped with --clips-only).
2. Cuts short silent clips → engine/public/promo/*.mp4 (git-ignored).
3. Copies the voice line of scene 1 → engine/public/promo/voice.wav.
4. Writes engine/src/promo/data.json (tracked): the recipe's cue, the word times, the voice's loudness, and the
   fact checker's real answers to one wrong number and to the untouched recipe.
"""

import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf

import factcheck

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "out" / "promo"
PUBLIC = ROOT / "engine" / "public" / "promo"
NO_BADGE = ["ride-app-board", "cnn-board"]
NEWS = "news-2026-12-20-duitnow-cap"
RIGHT = "Pay up to *RM10,000* each time"
WRONG = "Pay up to *RM50,000* each time"
QUOTE = "everyday transactions within the RM10,000 limit"
BARS = 90
# clip name: (video, start second, seconds)
RIDE, CNN = OUT / "ride-app-board.mp4", OUT / "cnn-board.mp4"
YEAR, EARTH, RUN = (ROOT / "out" / f"{n}.mp4" for n in ("year-review-board", "earth-stops", "run-bus-full"))
CLIPS = {
    "ride-start": (RIDE, 0.0, 5.2),
    "ride-lines": (RIDE, 7.6, 3.0),
    "ride-cells": (RIDE, 36.0, 5.0),
    "ride-route": (RIDE, 57.0, 5.0),
    "cat": (CNN, 0.3, 5.0),
    "dense": (CNN, 12.0, 5.0),
    "feature": (CNN, 36.0, 5.0),
    "songs": (YEAR, 9.5, 5.0),
    "player": (YEAR, 18.5, 4.5),
    "globe": (EARTH, 0.3, 5.0),
    "street": (EARTH, 5.0, 2.4),
    "pole": (EARTH, 14.5, 5.0),
    "harbour": (EARTH, 36.5, 3.4),
    "tower": (EARTH, 47.0, 5.0),
    "run": (RUN, 14.0, 5.0),
}


def render_without_badge(name: str):
    recipe = json.loads((ROOT / "build" / f"{name}.json").read_text())
    recipe.pop("badge", None)
    with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as f:
        json.dump(recipe, f)
    subprocess.run(["npx", "remotion", "render", "src/index.ts", "Video", str(OUT / f"{name}.mp4"),
                    f"--props={f.name}", "--gl=angle", "--log=error"], cwd=ROOT / "engine", check=True)
    Path(f.name).unlink()


def cut(name: str, video: Path, start: float, seconds: float):
    # A keyframe every half second, so the renderer can jump around in the clip quickly.
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(start), "-i", str(video), "-t", str(seconds), "-an",
                    "-c:v", "libx264", "-crf", "14", "-pix_fmt", "yuv420p", "-g", "15", str(PUBLIC / f"{name}.mp4")],
                   check=True)


def checker_answers() -> dict:
    """Runs the real fact checker on the untouched news recipe, and on a copy in memory with one number changed."""
    recipe = json.loads((ROOT / "recipes" / f"{NEWS}.json").read_text())
    good, pieces = factcheck.check(recipe, NEWS)
    text = json.dumps(recipe, ensure_ascii=False)
    assert text.count(RIGHT) == 1, "the news recipe's line changed"
    bad, _ = factcheck.check(json.loads(text.replace(RIGHT, WRONG)), NEWS)
    assert not good and len(bad) == 1, (good, bad)
    facts = (ROOT / "news" / NEWS.removeprefix("news-") / "facts.json").read_text()
    assert QUOTE in facts, "the saved quote changed"
    return {"right": RIGHT, "wrong": WRONG, "quote": QUOTE, "error": bad[0], "pieces": len(pieces)}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    PUBLIC.mkdir(parents=True, exist_ok=True)
    if "--clips-only" not in sys.argv:
        for name in NO_BADGE:
            render_without_badge(name)
    for name, (video, start, seconds) in CLIPS.items():
        cut(name, video, start, seconds)

    scene = json.loads((ROOT / "build" / "ride-app-board.json").read_text())["scenes"][0]
    wav = ROOT / "engine" / "public" / scene["audio"]["src"]
    shutil.copy2(wav, PUBLIC / "voice.wav")
    audio, rate = sf.read(wav)
    audio = audio[: int(scene["seconds"] * rate)]
    loud = np.array([np.sqrt(np.mean(part**2)) for part in np.array_split(audio, BARS)])
    cue = next(s for s in scene["steps"] if s.get("on"))
    data = {
        "file": "ride-app-board.json",
        "say": scene["say"],
        "cue": {"on": cue["on"], "show": cue["show"][0]},
        "seconds": scene["seconds"],
        "words": scene["audio"]["words"],
        "loudness": [round(float(x), 3) for x in loud / loud.max()],
        "check": checker_answers(),
    }
    (ROOT / "engine" / "src" / "promo" / "data.json").write_text(json.dumps(data, indent=1, ensure_ascii=False) + "\n")
    print("Ready: engine/public/promo/ and engine/src/promo/data.json")


if __name__ == "__main__":
    main()
