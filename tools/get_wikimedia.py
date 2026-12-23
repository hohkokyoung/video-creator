"""Downloads approved Wikimedia Commons pictures into a story, with their licence record.

Usage: python3 tools/get_wikimedia.py news/<date>-<slug> <name>="<File title>" [<name>="<File title>" ...]
Only after the owner has OK'd each file. Saves assets/<name>.jpg (or .png for SVGs: Wikimedia's PNG copy), scaled so
it is about 1920–2200 px tall (an upright video is 1920 tall) when the original is big enough, and sources/wikimedia-<name>.txt (page, author, licence, date, description), then prints a line
per file to copy into assets.json (credit and changes are filled in by hand).
Wikimedia limits request rates: the script waits between requests and retries.
"""

import json
import re
import subprocess
import sys
import time
import urllib.parse
from datetime import date
from pathlib import Path

UA = "ShortVideoResearch/0.1 (personal research script)"


def get(url: str, want_json: bool):
    for k in range(4):
        time.sleep(4 + 10 * k)
        out = subprocess.run(["curl", "-s", "-L", "-A", UA, url], capture_output=True).stdout
        if want_json and out[:1] == b"{" and b'"error"' not in out[:200]:
            return json.loads(out)
        if not want_json and (out[:3] == b"\xff\xd8\xff" or out[:4] == b"\x89PNG"):
            return out
    sys.exit(f"Failed after retries: {url}")


def clean(s: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", s or "")).strip()


def main():
    story = Path(sys.argv[1])
    (story / "assets").mkdir(parents=True, exist_ok=True)
    (story / "sources").mkdir(parents=True, exist_ok=True)
    for arg in sys.argv[2:]:
        name, title = arg.split("=", 1)
        q = dict(action="query", format="json", titles="File:" + title, prop="imageinfo",
                 iiprop="url|size|extmetadata", iiurlwidth=1920)
        d = get("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(q), True)
        page = next(iter(d["query"]["pages"].values()))
        ii = page["imageinfo"][0]
        m = ii["extmetadata"]
        g = lambda k: clean(m.get(k, {}).get("value", ""))  # noqa: E731
        svg = title.lower().endswith(".svg")
        if not svg and ii["height"] > 2200:  # ask again for a copy about 2000 px tall
            wide = round(ii["width"] * 2000 / ii["height"])
            d = get("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({**q, "iiurlwidth": wide}), True)
            ii = next(iter(d["query"]["pages"].values()))["imageinfo"][0]
            url = ii["thumburl"]
        else:
            url = ii["thumburl"] if svg else ii["url"]
        img = get(url, False)
        ext = ".png" if img[:4] == b"\x89PNG" else ".jpg"
        (story / "assets" / f"{name}{ext}").write_bytes(img)
        (story / "sources" / f"wikimedia-{name}.txt").write_text(
            f"Saved {date.today()} from the Wikimedia Commons API (file page details).\n"
            f"File page: {ii['descriptionurl']}\nTitle: {page['title']}\nDescription: {g('ImageDescription')}\n"
            f"Author: {g('Artist')}\nCredit: {g('Credit')}\nLicence: {g('LicenseShortName')}\n"
            f"Licence URL: {g('LicenseUrl')}\nDate: {g('DateTimeOriginal')}\n"
            f"Original size: {ii['width']}x{ii['height']}, {ii['size']} bytes\nDownloaded: {url} ({len(img)} bytes)\n")
        print(json.dumps({"file": f"assets/{name}{ext}", "source": ii["descriptionurl"],
                          "page": f"sources/wikimedia-{name}.txt", "author": g("Artist"),
                          "licence": g("LicenseShortName"), "licenceUrl": g("LicenseUrl"),
                          "got": str(date.today()), "bytes": len(img)}, ensure_ascii=False))


if __name__ == "__main__":
    main()
