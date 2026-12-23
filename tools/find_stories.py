"""Story list: reads a channel's news feeds and lists what came out in the last 48 hours.

Usage: python3 tools/find_stories.py tech [--hours 48]
Feeds are listed in channels/<channel>.json under "feeds" (name, url, kind: outlet | company | community).
Writes stories/<date>-<channel>.md: every item, newest first, with its source and link, plus how many feeds
failed. Claude reads the list, groups items about the same story, and suggests picks; the owner chooses.

Only plain feed reads (RSS / Atom). A feed that refuses or fails is reported and skipped: never worked around.
"""

import json
import subprocess
import sys
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ATOM = "{http://www.w3.org/2005/Atom}"


def when(text: str):
    """A feed date (RSS "Tue, 22 Dec 2026 08:00:00 GMT" or Atom ISO) as an aware datetime, or None."""
    text = (text or "").strip()
    if not text:
        return None
    try:
        d = parsedate_to_datetime(text)
    except (TypeError, ValueError):
        try:
            d = datetime.fromisoformat(text.replace("Z", "+00:00"))
        except ValueError:
            return None
    return d if d.tzinfo else d.replace(tzinfo=timezone.utc)


def parse(xml: str) -> list:
    """Items of an RSS or Atom feed as dicts: title, link, at (datetime or None)."""
    root = ET.fromstring(xml)
    items = []
    for it in root.iter("item"):
        items.append({"title": (it.findtext("title") or "").strip(), "link": (it.findtext("link") or "").strip(),
                      "at": when(it.findtext("pubDate") or it.findtext("{http://purl.org/dc/elements/1.1/}date"))})
    for e in root.iter(f"{ATOM}entry"):
        link = e.find(f"{ATOM}link[@rel='alternate']")
        if link is None:
            link = e.find(f"{ATOM}link")
        items.append({"title": (e.findtext(f"{ATOM}title") or "").strip(),
                      "link": link.get("href", "") if link is not None else "",
                      "at": when(e.findtext(f"{ATOM}published") or e.findtext(f"{ATOM}updated"))})
    return items


def recent(items: list, now: datetime, hours: float) -> list:
    """Items from the last `hours`, newest first. Items with no date are dropped (can't tell if fresh)."""
    since = now - timedelta(hours=hours)
    return sorted((i for i in items if i["at"] and since <= i["at"] <= now + timedelta(hours=1)),
                  key=lambda i: i["at"], reverse=True)


def fetch(url: str) -> str:
    r = subprocess.run(["curl", "-s", "-L", "-m", "20", "-A", "Mozilla/5.0 (compatible; feed reader)",
                        "-w", "\n%{http_code}", url], capture_output=True, text=True)
    body, _, code = r.stdout.rpartition("\n")
    if code != "200":
        raise RuntimeError(f"HTTP {code or 'error'}")
    return body


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if len(args) != 1:
        sys.exit(__doc__.strip().splitlines()[2])
    hours = float(sys.argv[sys.argv.index("--hours") + 1]) if "--hours" in sys.argv else 48
    channel = args[0]
    feeds = json.loads((ROOT / "channels" / f"{channel}.json").read_text()).get("feeds", [])
    now = datetime.now(timezone.utc)
    rows, failed = [], []
    for f in feeds:
        try:
            for i in recent(parse(fetch(f["url"])), now, hours):
                rows.append({**i, "source": f["name"], "kind": f.get("kind", "outlet")})
        except Exception as e:  # noqa: BLE001 — one bad feed must not stop the list
            failed.append(f"{f['name']}: {e}")
    rows.sort(key=lambda i: i["at"], reverse=True)
    out = ROOT / "stories" / f"{now.astimezone().date()}-{channel}.md"
    out.parent.mkdir(exist_ok=True)
    lines = [f"# {channel} stories, last {hours:g} h (read {now.astimezone():%Y-%m-%d %H:%M %Z})", "",
             f"{len(rows)} items from {len(feeds) - len(failed)} of {len(feeds)} feeds."]
    if failed:
        lines += ["", "Feeds that failed:"] + [f"- {x}" for x in failed]
    lines += [""]
    for i in rows:
        lines.append(f"- {i['at'].astimezone():%d %b %H:%M} · **{i['source']}** ({i['kind']}) · "
                     f"[{i['title']}]({i['link']})")
    out.write_text("\n".join(lines) + "\n")
    print(f"Story list: {out.relative_to(ROOT)} ({len(rows)} items, {len(failed)} feeds failed)")


if __name__ == "__main__":
    main()
