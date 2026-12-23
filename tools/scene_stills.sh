#!/usr/bin/env bash
# One still near the end of each scene (all pieces in), plus one per earlier statement of a calm scene, and a
# contact sheet. A news scene that breaks a layout rule fails here and says why.
# Usage: tools/scene_stills.sh <build-json> <out-dir>
set -u
P="$(cd "$(dirname "$1")" && pwd)/$(basename "$1")"; mkdir -p "$2"; O="$(cd "$2" && pwd)"; rm -f "$O"/s*.png "$O"/err*.txt
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT/engine"
npx remotion bundle src/index.ts --out-dir="$O/bundle" --log=error >/dev/null 2>&1 || { echo bundle failed; exit 1; }
python3 "$ROOT/tools/still_frames.py" "$P" > "$O/frames.txt"
shot() { # name frame
  npx remotion still "$O/bundle" Video "$O/$1.png" --props="$P" --frame="$2" --gl=angle --log=error 2>"$O/err-$1.txt" >/dev/null ||
    { echo "FAIL $1"; grep -m2 "News scene\|Error" "$O/err-$1.txt"; }
}
export -f shot; export O P
xargs -P 4 -L 1 bash -c 'shot "$0" "$1"' < "$O/frames.txt"
ffmpeg -nostdin -y -loglevel error -pattern_type glob -i "$O/s*.png" -vf "scale=360:-1,tile=7x3:padding=6" -frames:v 1 "$O/sheet.png"
echo done
