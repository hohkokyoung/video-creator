"""Gets a recipe ready to render.

For every "picture" scene, it asks Draw Things for the picture (see pictures.py).
For every scene with a "say" line, it makes a voice clip with Kokoro and records when each
word is spoken. It then sets the scene's length to fit the voice, and writes the finished
recipe to build/<name>.json for the engine.

Usage: tools/.venv/bin/python tools/prepare.py recipes/osi-voice.json
Clips are cached by their text, so changing one line only remakes that one clip.
"""

import hashlib
import json
import sys
import warnings
from pathlib import Path

from pictures import make_pictures
import news_assets
import sound

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "engine" / "public"
BUILD = ROOT / "build"
SAMPLE_RATE = 24000
PAUSE_AFTER = 0.2  # seconds of quiet after the last word, before the next scene starts
PUNCTUATION = set(".,!?;:…—-\"'()")

_pipeline = None


def pipeline():
    global _pipeline
    if _pipeline is None:
        warnings.filterwarnings("ignore")
        from kokoro import KPipeline

        _pipeline = KPipeline(lang_code="a", repo_id="hexgrad/Kokoro-82M")
    return _pipeline


def speak(text: str, voice: str, speed: float, wav_path: Path):
    """Makes the clip and returns (length in seconds, words with start/end times)."""
    import numpy as np
    import soundfile as sf

    chunks, words, offset = [], [], 0.0
    for r in pipeline()(text, voice=voice, speed=speed):
        audio = r.audio.numpy()
        for t in r.tokens or []:
            if all(ch in PUNCTUATION for ch in t.text):
                # Keep punctuation on the word before it, so captions read naturally.
                # (Checked before timings: Kokoro sometimes gives punctuation no timing.)
                if words:
                    words[-1]["text"] += t.text
                continue
            if t.start_ts is None or t.end_ts is None:
                continue
            words.append(
                {"text": t.text, "start": round(offset + t.start_ts, 3), "end": round(offset + t.end_ts, 3)}
            )
        chunks.append(audio)
        offset += len(audio) / SAMPLE_RATE
    wav_path.parent.mkdir(parents=True, exist_ok=True)
    sf.write(wav_path, np.concatenate(chunks), SAMPLE_RATE)
    return offset, words


def load_channel(name: str) -> dict:
    path = ROOT / "channels" / f"{name}.json"
    if not path.is_file():
        sys.exit(f"Channel {name!r} has no settings file: channels/{name}.json")
    return json.loads(path.read_text())


def apply_channel(recipe: dict):
    """A recipe with "channel": its badge goes on the news header and on every other scene."""
    if not recipe.get("channel"):
        return
    profile = load_channel(recipe["channel"])
    if recipe.get("news"):
        recipe["news"]["brand"] = profile["badge"]
    if any(s.get("type") != "news" for s in recipe["scenes"]):
        recipe["badge"] = profile["badge"]


def main():
    recipe_path = Path(sys.argv[1]).resolve()
    name = recipe_path.stem
    recipe = json.loads(recipe_path.read_text())
    narrator = recipe.get("narrator", {})
    voice = narrator.get("name", "af_heart")
    speed = narrator.get("speed", 1.0)

    apply_channel(recipe)
    sound.main()  # makes the music and sound effects once, if missing
    make_pictures(recipe, name, PUBLIC)
    news_assets.copy_assets(recipe, PUBLIC)  # news only: the story's pictures

    for i, scene in enumerate(recipe["scenes"]):
        say = scene.get("say")
        if not say or not recipe.get("voice"):
            continue
        key = hashlib.sha1(f"{voice}|{speed}|{say}".encode()).hexdigest()[:10]
        rel = f"voice/{name}/scene-{i + 1}-{key}"
        wav, meta = PUBLIC / f"{rel}.wav", PUBLIC / f"{rel}.json"
        if wav.exists() and meta.exists():
            info = json.loads(meta.read_text())
        else:
            print(f"  voice: scene {i + 1}: {say}")
            seconds, words = speak(say, voice, speed, wav)
            info = {"seconds": round(seconds, 3), "words": words}
            meta.write_text(json.dumps(info))
        scene["audio"] = {"src": f"{rel}.wav", "words": info["words"]}
        # End the scene just after the last word, not at the end of the clip: Kokoro leaves
        # some quiet at the end of each clip, which made the gaps between lines drag.
        speech_end = info["words"][-1]["end"] if info["words"] else info["seconds"]
        scene["seconds"] = round(max(scene.get("seconds", 0), speech_end + PAUSE_AFTER), 3)

    missing = [i + 1 for i, s in enumerate(recipe["scenes"]) if "seconds" not in s]
    if missing:
        sys.exit(f"Scenes {missing} have no 'seconds' and no voice line to measure. Add one of them.")

    BUILD.mkdir(exist_ok=True)
    out = BUILD / f"{name}.json"
    out.write_text(json.dumps(recipe, indent=2))
    total = sum(s["seconds"] for s in recipe["scenes"])
    if "length" in recipe:
        lo, hi = recipe["length"]
        if not lo <= total <= hi:
            sys.exit(f"  The video is {total:.1f} s, outside the allowed {lo}–{hi} s. "
                     f"{'Add or lengthen lines.' if total < lo else 'Cut or shorten lines.'}")
    print(f"  ready: build/{name}.json ({total:.1f} seconds)")


if __name__ == "__main__":
    main()
