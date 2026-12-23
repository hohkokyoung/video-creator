"""Tests for find_stories.py (no network). Run: python3 -m unittest tools/test_find_stories.py"""

import sys
import unittest
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import find_stories as fs  # noqa: E402

RSS = """<rss><channel>
<item><title>New chip</title><link>https://a.example/1</link><pubDate>Tue, 22 Dec 2026 08:00:00 GMT</pubDate></item>
<item><title>Old story</title><link>https://a.example/2</link><pubDate>Fri, 18 Dec 2026 08:00:00 GMT</pubDate></item>
<item><title>No date</title><link>https://a.example/3</link></item>
</channel></rss>"""
ATOM = """<feed xmlns="http://www.w3.org/2005/Atom">
<entry><title>Model launch</title><link rel="alternate" href="https://b.example/1"/><published>2026-12-21T20:00:00Z</published></entry>
</feed>"""
NOW = datetime(2026, 12, 22, 12, 0, tzinfo=timezone.utc)


class FindStories(unittest.TestCase):
    def test_rss_and_atom_are_read(self):
        self.assertEqual([i["title"] for i in fs.parse(RSS)], ["New chip", "Old story", "No date"])
        atom = fs.parse(ATOM)
        self.assertEqual((atom[0]["title"], atom[0]["link"]), ("Model launch", "https://b.example/1"))

    def test_only_last_48_hours_newest_first_and_undated_dropped(self):
        items = fs.recent(fs.parse(RSS) + fs.parse(ATOM), NOW, 48)
        self.assertEqual([i["title"] for i in items], ["New chip", "Model launch"])

    def test_bad_date_is_none(self):
        self.assertIsNone(fs.when("not a date"))


if __name__ == "__main__":
    unittest.main()
