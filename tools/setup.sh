#!/usr/bin/env bash
# One-time setup of the free tools the program uses. Safe to run again.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"

# espeak-ng: helps Kokoro pronounce words it doesn't know.
command -v espeak-ng >/dev/null || brew install espeak-ng

# Kokoro (the voice) in its own Python 3.12 environment.
[ -d tools/.venv ] || uv venv tools/.venv --python 3.12
export VIRTUAL_ENV="$root/tools/.venv"
uv pip install "kokoro>=0.9.4" soundfile \
  "en-core-web-sm @ https://github.com/explosion/spacy-models/releases/download/en_core_web_sm-3.8.0/en_core_web_sm-3.8.0-py3-none-any.whl"

# Remotion (the video engine).
(cd engine && npm install)

echo "Setup done."
