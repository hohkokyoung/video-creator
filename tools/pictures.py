"""Makes the AI pictures for "picture" scenes by asking Draw Things on this Mac.

Draw Things must be open with its API Server on (HTTP, port 7860). It uses whatever model
and quality settings are picked in the app; we only send the description, size and seed.
Pictures are cached by their full description, so unchanged scenes are not redrawn.

Set PLACEHOLDER_PICTURES=1 to use stand-in pictures (for testing without Draw Things).
"""

import base64
import hashlib
import json
import os
import subprocess
import time
import urllib.error
import urllib.request
from pathlib import Path

DRAW_THINGS_URL = os.environ.get("DRAW_THINGS_URL", "http://127.0.0.1:7860")
WIDTH, HEIGHT = 832, 960  # fills the picture area (1080 × 1200) with little cropping
NEGATIVE = "text, letters, watermark, logo, signature, blurry, deformed hands, extra limbs"


def full_prompt(recipe: dict, scene: dict) -> str:
    parts = [
        recipe.get("pictureStyle", ""),
        recipe.get("character", {}).get("description", ""),
        scene["prompt"],
    ]
    return ", ".join(p.strip() for p in parts if p and p.strip())


def ask_draw_things(prompt: str, seed: int, extra: dict) -> bytes:
    body = {
        "prompt": prompt,
        "negative_prompt": NEGATIVE,
        "width": WIDTH,
        "height": HEIGHT,
        "seed": seed,
        **extra,
    }
    req = urllib.request.Request(
        f"{DRAW_THINGS_URL}/sdapi/v1/txt2img",
        data=json.dumps(body).encode(),
        headers={"Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=900) as resp:
            data = json.loads(resp.read())
    except urllib.error.HTTPError as e:  # must come first: HTTPError is a kind of URLError
        raise SystemExit(f"Draw Things refused the request: {e.code} {e.read().decode()[:300]}")
    except urllib.error.URLError as e:
        raise SystemExit(
            f"Couldn't reach Draw Things at {DRAW_THINGS_URL} ({e.reason}).\n"
            "Open Draw Things and turn on Settings → API Server (HTTP, port 7860)."
        )
    return base64.b64decode(data["images"][0])


def placeholder(path: Path, seed: int):
    subprocess.run(
        ["ffmpeg", "-loglevel", "error", "-y", "-f", "lavfi",
         "-i", f"gradients=s={WIDTH}x{HEIGHT}:seed={seed}:n=3",
         "-frames:v", "1", str(path)],
        check=True,
    )


def fresh_picture(prompt: str, seed: int, extra: dict, seen: set, label: str) -> bytes:
    """Asks for a picture and makes sure it's new. When Draw Things is busy or interrupted it can answer
    at once with a picture it already sent, so a repeat is treated as a failure and asked again."""
    for attempt in range(1, 4):
        data = ask_draw_things(prompt, seed, extra)
        digest = hashlib.md5(data).hexdigest()
        if digest not in seen:
            seen.add(digest)
            return data
        print(f"    {label}: Draw Things sent back a picture we already have (try {attempt} of 3). Waiting…")
        time.sleep(10)
    raise SystemExit(
        f"Draw Things keeps sending back an old picture for {label}.\n"
        "Make sure Draw Things is open, not busy with something else, and the Mac isn't asleep. Then run again."
    )


def make_pictures(recipe: dict, name: str, public: Path):
    seed = int(recipe.get("character", {}).get("seed", 1234))
    extra = recipe.get("pictureSettings", {})
    use_placeholder = os.environ.get("PLACEHOLDER_PICTURES") == "1"
    folder = public / "pictures" / name
    # Pictures already made for this video, so a repeat of any of them is caught.
    seen = {hashlib.md5(f.read_bytes()).hexdigest() for f in folder.glob("*.png") if "placeholder" not in f.name} if folder.exists() else set()
    for i, scene in enumerate(recipe["scenes"]):
        if scene.get("type") != "picture":
            continue
        prompt = full_prompt(recipe, scene)
        key = hashlib.sha1(f"{prompt}|{seed}|{WIDTH}x{HEIGHT}|{json.dumps(extra, sort_keys=True)}".encode()).hexdigest()[:10]
        suffix = "-placeholder" if use_placeholder else ""
        rel = f"pictures/{name}/scene-{i + 1}-{key}{suffix}.png"
        path = public / rel
        if not path.exists():
            path.parent.mkdir(parents=True, exist_ok=True)
            print(f"  picture: scene {i + 1}: {scene['prompt']}")
            if use_placeholder:
                placeholder(path, seed + i)
            else:
                path.write_bytes(fresh_picture(prompt, seed, extra, seen, f"scene {i + 1}"))
        scene["image"] = rel
