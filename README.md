# Video Creator

Topic in. Video out. A pipeline that turns one JSON recipe into a narrated, animated, captioned short video (1080×1920).

[![Video Creator, 24-second overview](docs/poster.jpg)](https://hohkokyoung.github.io/#video-creator)

**[Watch the overview and a full 69-second video](https://hohkokyoung.github.io/#video-creator)**

## How it works

```
topic → recipe (JSON) → fact check → voice + word times → render → MP4 + post pack
         Claude          news only     Kokoro              Remotion
```

1. **Recipe.** Claude writes it and I approve the story. It lists each scene: what to say, what to show, and on which word.
2. **Fact check** (`tools/factcheck.py`). For news videos, every number, date and name on screen or in the voice must match a quote saved
   from a source. If one doesn't, the build stops before anything is drawn. Other videos skip this step.
3. **Voice** (`tools/prepare.py`). Kokoro runs locally, reads each line and gives a time for every word. Scene lengths come from those times.
4. **Render** (`engine/`). Remotion draws each frame with React and Three.js. A step marked `"on": "hundred"` appears as that word is
   spoken, so editing a line retimes its scene.
5. **Post pack** (`tools/postpack.py`). Title, caption, description and cover image, checked against YouTube's and Instagram's length limits.

A step in a recipe looks like this:

```json
{ "say": "You tap book. A hundred thousand cars are moving in this city.",
  "steps": [{ "on": "hundred", "show": ["cars"] }] }
```

## What it can draw

| Scene type | What it is | Example |
|---|---|---|
| `board` | One big diagram that builds up as the narrator talks | `recipes/ride-app-board.json`, `cnn-board.json`, `year-review-board.json` |
| `3d` | Low-poly 3D worlds: a street, a globe, a harbour, a pole station | `recipes/earth-stops.json`, `run-bus-full.json` |
| `diagram` | Two stacks of boxes with a packet moving through them | `recipes/osi-voice.json` |
| `news` | Photos, headlines and sources | Code only, see below |

New topics often need a new drawing or 3D set, which gets built in code first.

## Run it

Needs macOS, Node, [uv](https://docs.astral.sh/uv/), Homebrew and ffmpeg.

```bash
tools/setup.sh
./make-video.sh recipes/ride-app-board.json   # → out/ride-app-board.mp4
cd engine && npm run studio                   # preview in the browser
```

## Tests

```bash
python3 -m unittest discover -s tools -p 'test_*.py'
node --test tools/test_city.mjs
cd engine && npm run typecheck
```

## What's not here

This is a copy of a private working project. News stories are left out, because they hold other people's articles, photos and logos.
The overview video's code is here (`engine/src/promo/`), but remaking it needs one of those stories and the finished videos.

Remotion has [its own licence](https://www.remotion.dev/license): free for individuals and small teams, paid for larger companies.
