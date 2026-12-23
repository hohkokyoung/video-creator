"""Saves a news page as plain text for the fact sheet, with a header (outlet, URL, HTTP status, time read, dates).

Usage: python3 tools/save_source.py <url> news/<date>-<slug>/sources/<name>.txt "<Outlet>"
A page that refuses (403, a sign-in or bot wall) is reported, not worked around: read it through web search instead.
"""

import datetime
import re
import subprocess
import sys
from html.parser import HTMLParser

UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36"
SKIP = ("script", "style", "noscript", "svg", "nav", "footer", "header", "form", "button")
DATES = ("article:published_time", "article:modified_time", "parsely-pub-date", "date", "og:title")


class Text(HTMLParser):
    def __init__(self):
        super().__init__()
        self.skip, self.parts, self.meta = 0, [], {}

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag in SKIP:
            self.skip += 1
        key = a.get("property") or a.get("name")
        if tag == "meta" and key in DATES:
            self.meta[key] = a.get("content")
        if tag in ("p", "h1", "h2", "h3", "h4", "li", "br", "blockquote", "tr"):
            self.parts.append("\n")

    def handle_endtag(self, tag):
        if tag in SKIP and self.skip:
            self.skip -= 1

    def handle_data(self, data):
        if not self.skip:
            self.parts.append(data)


def main():
    url, out, outlet = sys.argv[1:4]
    r = subprocess.run(["curl", "-s", "-L", "-m", "30", "-A", UA, "-w", "\n%{http_code}", url], capture_output=True, text=True)
    body, _, code = r.stdout.rpartition("\n")
    if code != "200":
        sys.exit(f"{outlet}: HTTP {code}. Not saved; read it through web search instead.")
    p = Text()
    p.feed(body)
    text = re.sub(r"[ \t]+", " ", "".join(p.parts))
    text = re.sub(r"\n\s*\n+", "\n\n", text).strip()
    meta = "; ".join(f"{k}: {v}" for k, v in p.meta.items())
    header = (f"Outlet: {outlet}\nURL: {url}\nRead: {datetime.datetime.now().astimezone():%Y-%m-%d %H:%M %z}\n"
              f"Page dates and title: {meta}\n\n")
    with open(out, "w") as f:
        f.write(header + text + "\n")
    print(f"Saved {out}: {len(text.split())} words. {meta}")


if __name__ == "__main__":
    main()
