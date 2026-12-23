#!/usr/bin/env bash
# Makes one video from one recipe.
# Usage: ./make-video.sh recipes/osi-test.json   →   out/osi-test.mp4
set -euo pipefail

recipe="${1:?Usage: ./make-video.sh recipes/<name>.json}"
root="$(cd "$(dirname "$0")" && pwd)"
name="$(basename "$recipe" .json)"
recipe_abs="$(cd "$(dirname "$recipe")" && pwd)/$(basename "$recipe")"

# 0. News recipes: every word must be backed by the fact sheet, or nothing is made (others are skipped).
python3 "$root/tools/factcheck.py" "$recipe"

# 1. Make the voice clips and fit each scene's length to them → build/<name>.json
export VIRTUAL_ENV="$root/tools/.venv"
"$root/tools/.venv/bin/python" "$root/tools/prepare.py" "$recipe"

# 2. Draw the video.
mkdir -p "$root/out"
cd "$root/engine"
npx remotion render src/index.ts Video "$root/out/$name.mp4" --props="$root/build/$name.json" --gl=angle
echo "Made out/$name.mp4"

# 3. The post pack (title, caption, description, cover) for uploading by hand, if the recipe has a "post" block.
if grep -q '"post"' "$recipe_abs"; then
  python3 "$root/tools/postpack.py" "$recipe_abs"
fi
