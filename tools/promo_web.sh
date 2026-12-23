#!/usr/bin/env bash
# Renders the portfolio video and makes the files the resume site uses → out/promo/web/.
# Run tools/promo_clips.py first (it makes the clips). Usage: tools/promo_web.sh [--no-render]
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
p="$root/out/promo"; web="$p/web"; main="$p/video-creator.mp4"
mkdir -p "$web"

if [ "${1:-}" != "--no-render" ]; then
  (cd "$root/engine" && npx remotion render src/index.ts Promo "$main" --scale=1.3333333333333333 --crf=15 --gl=angle --log=error)
fi

encode() { # in, size, quality, out
  ffmpeg -v error -y -i "$1" -vf "scale=$2:flags=lanczos" -c:v libx264 -preset slow -crf "$3" -pix_fmt yuv420p \
    -c:a aac -b:a 128k -movflags +faststart "$web/$4"
}
encode "$main" 2560:1440 25 video-creator-promo-hd.mp4
encode "$main" 1600:900 25 video-creator-promo.mp4
encode "$p/ride-app-board.mp4" 720:1280 25 video-creator-ride-app.mp4
ffmpeg -v error -y -i "$main" -vf scale=1600:900:flags=lanczos -frames:v 1 -q:v 3 "$web/video-creator-poster.jpg"

still() { ffmpeg -v error -y -ss "$2" -i "$1" -vf scale=780:-2:flags=lanczos -frames:v 1 -q:v 3 "$web/video-creator-$3.jpg"; }
still "$p/ride-app-board.mp4" 40.5 cells
still "$p/ride-app-board.mp4" 61.5 eta
still "$p/cnn-board.mp4" 27.5 convolution
still "$root/out/year-review-board.mp4" 14 phone
still "$root/out/earth-stops.mp4" 2.5 globe
still "$root/out/earth-stops.mp4" 38 harbour
