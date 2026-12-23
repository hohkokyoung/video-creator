"""Tests for postpack.py. Run: python3 -m unittest tools/test_postpack.py"""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import postpack as pp  # noqa: E402

PROFILE = {"hashtags": ["#tech", "#technews", "#shorts"], "footer": "Follow for more.",
           "disclaimer": {"news": "Checked against the sources above.", "explainer": ""}}


def recipe(**post):
    base = {"title": "How a CNN sees a cat", "caption": "Your phone spots a cat in 12 ms.", "summary": "How it works."}
    return {"scenes": [], "post": {**base, **post}}


class PostPack(unittest.TestCase):
    def test_good_post_has_no_problems(self):
        r = recipe()
        self.assertEqual(pp.problems(r, pp.texts(r, PROFILE)), [])

    def test_title_over_100_characters_fails(self):
        r = recipe(title="x" * 101)
        self.assertTrue(any("YouTube allows 100" in p for p in pp.problems(r, pp.texts(r, PROFILE))))

    def test_angle_brackets_fail(self):
        r = recipe(title="Code <b> tags")
        self.assertTrue(any("< or >" in p for p in pp.problems(r, pp.texts(r, PROFILE))))

    def test_missing_post_fails(self):
        self.assertEqual(pp.problems({"scenes": []}, pp.texts({"scenes": []}, PROFILE)),
                         ['the recipe has no "post" block (title, caption, summary)'])

    def test_bad_hashtag_fails(self):
        r = recipe(hashtags=["no hash"])
        self.assertTrue(any("must start with #" in p for p in pp.problems(r, pp.texts(r, PROFILE))))

    def test_hashtags_channel_first_no_repeats_at_most_five(self):
        r = recipe(hashtags=["#TECH", "#ai", "#chips", "#gpu"])
        self.assertEqual(pp.hashtags(r, PROFILE), ["#tech", "#technews", "#shorts", "#ai", "#chips"])

    def test_caption_ends_with_hashtags(self):
        words = pp.texts(recipe(), PROFILE)
        self.assertTrue(words["caption.txt"].strip().endswith("#tech #technews #shorts"))

    def test_explainer_description_has_summary_and_footer_no_news_disclaimer(self):
        d = pp.texts(recipe(), PROFILE)["description.txt"]
        self.assertTrue(d.startswith("How it works."))
        self.assertIn("Follow for more.", d)
        self.assertNotIn("Checked against", d)


    def test_claim_ids_found_anywhere_in_the_recipe(self):
        r = {"news": {"claims": ["cap"]}, "scenes": [{"claims": ["scope", "cap"]}], "titleClaims": ["start"],
             "post": {"claims": ["label"]}}
        self.assertEqual(set(pp.news_assets.claim_ids(r)), {"cap", "scope", "start", "label"})


if __name__ == "__main__":
    unittest.main()
