#!/usr/bin/env bash
# Frames for the blind consistency checker: middle + end of every scene (and of a calm scene's first statement), 3-frame strips across each cut, a contact sheet.
# Usage: tools/checker_frames.sh <name> <out-dir>   (reads build/<name>.json and out/<name>.mp4)
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
name="$1"; out="$2"; rm -rf "$out"; mkdir -p "$out"
python3 - "$root/build/$name.json" "$root/out/$name.mp4" "$out" "$root/tools" <<'PY'
import json, subprocess, sys
build, video, out, tools = sys.argv[1:]
sys.path.insert(0, tools)
from still_frames import frames
r = json.load(open(build)); t = 0; starts = []
for s in r["scenes"]:
    n = round(s["seconds"] * 30); starts.append((t, n)); t += n
def grab(frame, path, scale="540:-1"):
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-ss", f"{frame/30:.4f}", "-i", video, "-frames:v", "1",
                    "-vf", f"scale={scale}", path], check=True)
for i, (a, n) in enumerate(starts):
    grab(a + n // 2, f"{out}/scene{i+1:02d}-mid.png"); grab(a + n - 6, f"{out}/scene{i+1:02d}-end.png")
for name, f in frames(r):
    if not name.endswith("-end"): grab(f, f"{out}/scene{name[1:3]}-first-statement.png")
for i, (a, n) in enumerate(starts[1:], start=1):
    parts = [f"{out}/_c{k}.png" for k in range(3)]
    for k, f in enumerate([a - 2, a + 3, a + 10]): grab(f, parts[k], "360:-1")
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", *sum([["-i", p] for p in parts], []), "-filter_complex",
                    "hstack=3", f"{out}/cut{i:02d}-scene{i}-to-{i+1}.png"], check=True)
subprocess.run(f"rm {out}/_c*.png", shell=True)
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-pattern_type", "glob", "-i", f"{out}/scene*-end.png", "-vf",
                "scale=300:-1,tile=7x2:padding=6", f"{out}/contact-sheet.png"], check=True)
PY
echo "Frames: $out"
