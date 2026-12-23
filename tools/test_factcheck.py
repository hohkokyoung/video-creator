"""Tests for factcheck.py. Run: python3 -m unittest tools/test_factcheck.py"""

import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import factcheck as fc  # noqa: E402

SOURCE_A = "KUALA LUMPUR, Dec 19 — banks imposed a temporary limit of RM10,000 per transaction. Customers can use Interbank GIRO."
SOURCE_B = "The measure, which took effect on Saturday, Dec 19, caps each transfer at RM10,000 until further notice."


class Tokens(unittest.TestCase):
    def test_date_forms_are_the_same(self):
        want = {("date", 12, 19)}
        for text in ["19 December", "Dec 19", "December 19th", "19th of Dec", "Dec. 19"]:
            self.assertEqual(fc.tokens(text) & want, want, text)

    def test_date_with_year(self):
        self.assertEqual(fc.tokens("19 December 2026"), {("date", 12, 19), ("num", 2026)})

    def test_money_forms_are_the_same(self):
        want = {("money", "RM", 10000)}
        for text in ["RM10,000", "RM 10,000", "RM10k", "ten thousand ringgit", "10,000 ringgit", "MYR 10,000"]:
            self.assertEqual(fc.tokens(text), want, text)

    def test_big_spelled_numbers(self):
        self.assertIn(("money", "RM", 2_500_000), fc.tokens("RM2.5 million"))
        self.assertIn(("num", 1250), fc.tokens("one thousand two hundred and fifty"))

    def test_lone_one_is_not_a_number(self):
        self.assertEqual(fc.tokens("no one can send more"), set())

    def test_duitnow_is_not_a_stale_word(self):
        self.assertEqual(fc.stale_words("DuitNow Transfer, right now"), [])
        self.assertEqual(fc.stale_words("It started yesterday"), ["yesterday"])

    def test_model_names_differ(self):
        self.assertEqual(fc.tokens("the M5 chip"), {("model", "m5")})
        self.assertNotEqual(fc.tokens("M5"), fc.tokens("M6"))
        self.assertEqual(fc.tokens("GPT-5"), fc.tokens("GPT5"))

    def test_units_are_kept_and_spellings_agree(self):
        self.assertEqual(fc.tokens("16GB"), fc.tokens("16 gigabytes"))
        self.assertNotEqual(fc.tokens("16 GB"), fc.tokens("16 TB"))
        self.assertEqual(fc.tokens("575W"), {("qty", 575, "W")})
        self.assertEqual(fc.tokens("two hours"), {("qty", 2, "h")})

    def test_currencies_are_kept(self):
        self.assertEqual(fc.tokens("€1,199"), {("money", "EUR", 1199)})
        self.assertEqual(fc.tokens("999 euros"), {("money", "EUR", 999)})
        self.assertNotEqual(fc.tokens("€1,199"), fc.tokens("$1,199"))
        self.assertEqual(fc.tokens("S$99"), {("money", "SGD", 99)})
        self.assertEqual(fc.tokens("US$2,400"), {("money", "USD", 2400)})

    def test_times_forms_agree(self):
        self.assertEqual(fc.tokens("2x faster"), {("times", 2)})
        self.assertEqual(fc.tokens("2× faster"), fc.tokens("two times faster"))

    def test_weekday_and_percent(self):
        self.assertEqual(fc.tokens("Saturday, 5% more"), {("weekday", "saturday"), ("pct", 5)})


class Check(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        base = Path(self.dir.name)
        (base / "sources").mkdir()
        (base / "sources" / "a.txt").write_text(SOURCE_A)
        (base / "sources" / "b.txt").write_text(SOURCE_B)
        self.base = base
        self.facts = {"claims": [
            {"id": "cap", "status": "confirmed", "text": "RM10,000 cap from Dec 19", "sources": [
                {"outlet": "A", "file": "sources/a.txt", "quote": "KUALA LUMPUR, Dec 19 — banks imposed a temporary limit of RM10,000 per transaction."},
                {"outlet": "B", "file": "sources/b.txt", "quote": "took effect on Saturday, Dec 19, caps each transfer at RM10,000"}]},
            {"id": "giro", "status": "confirmed", "text": "IBG still works", "sources": [
                {"outlet": "A", "official": True, "file": "sources/a.txt", "quote": "Customers can use Interbank GIRO."}]},
            {"id": "ex", "status": "example", "text": "made-up demo", "numbers": ["RM15,000"]},
        ]}

    def tearDown(self):
        self.dir.cleanup()

    def run_check(self, recipe, facts=None):
        (self.base / "facts.json").write_text(json.dumps(facts or self.facts))
        recipe = {"facts": str(self.base / "facts.json"), **recipe}
        return fc.check(recipe, "news-test")

    def scene(self, say, claims):
        return {"scenes": [{"type": "board", "board": "b", "say": say, "claims": claims}]}

    def test_true_line_passes_in_another_date_form(self):
        errors, _ = self.run_check(self.scene("From 19 December, each transfer stops at ten thousand ringgit.", ["cap"]))
        self.assertEqual(errors, [])

    def test_wrong_number_fails(self):
        errors, _ = self.run_check(self.scene("Each transfer stops at RM20,000.", ["cap"]))
        self.assertTrue(any("RM20,000" in e for e in errors), errors)

    def test_wrong_date_fails(self):
        errors, _ = self.run_check(self.scene("It began on 18 December.", ["cap"]))
        self.assertTrue(any("18 December" in e for e in errors), errors)

    def test_number_from_an_unlisted_claim_fails(self):
        errors, _ = self.run_check(self.scene("Use IBG for RM10,000 and up.", ["giro"]))
        self.assertTrue(any("RM10,000" in e for e in errors), errors)

    def test_missing_claims_fails(self):
        errors, _ = self.run_check({"scenes": [{"type": "board", "board": "b", "say": "Banks are fine."}]})
        self.assertTrue(any("no claims" in e for e in errors), errors)

    def test_stale_word_fails(self):
        errors, _ = self.run_check(self.scene("Since yesterday, RM10,000 is the cap.", ["cap"]))
        self.assertTrue(any("yesterday" in e for e in errors), errors)

    def test_example_numbers_allowed_only_through_example(self):
        ok, _ = self.run_check(self.scene("You try to send RM15,000.", ["ex"]))
        self.assertEqual(ok, [])
        bad, _ = self.run_check(self.scene("You try to send RM16,000.", ["ex"]))
        self.assertTrue(bad)

    def test_on_screen_text_is_checked_too(self):
        recipe = {"boards": {"b": {"nodes": [], "pops": [
            {"id": "p", "x": 0, "y": 0, "claims": ["giro"], "items": [{"kind": "check", "text": "RM12,000 by IBG", "ok": True}]}]}},
            "scenes": [{"type": "board", "board": "b", "say": "Use Interbank GIRO.", "claims": ["giro"]}]}
        errors, pieces = self.run_check(recipe)
        self.assertTrue(any("RM12,000" in e for e in errors), errors)
        self.assertTrue(any("RM12,000 by IBG" == p[1] for p in pieces))

    def test_stat_value_number_is_checked(self):
        recipe = {"boards": {"b": {"nodes": [], "pops": [
            {"id": "p", "x": 0, "y": 0, "claims": ["cap"], "items": [{"kind": "stat", "label": "per transfer", "value": 25000, "prefix": "RM"}]}]}},
            "scenes": [{"type": "board", "board": "b", "say": "RM10,000 per transaction.", "claims": ["cap"]}]}
        errors, _ = self.run_check(recipe)
        self.assertTrue(any("RM25,000" in e for e in errors), errors)

    def test_label_cannot_hold_numbers(self):
        recipe = {"boards": {"b": {"nodes": [{"id": "n", "label": "RM10,000", "x": 0, "y": 0, "claims": ["label"]}]}},
                  "scenes": [{"type": "board", "board": "b", "say": "RM10,000 per transaction.", "claims": ["cap"]}]}
        errors, _ = self.run_check(recipe)
        self.assertTrue(any("label" in e for e in errors), errors)

    def test_settings_are_not_text(self):
        recipe = {"style": "board", "music": {"track": "beat"}, "boards": {"b": {"nodes": [
            {"id": "n1", "label": "You", "icon": "user", "x": 0, "y": 0, "claims": ["label"]}]}},
            "scenes": [{"type": "board", "board": "b", "seconds": 3, "say": "RM10,000 per transaction.", "claims": ["cap"],
                        "steps": [{"on": "per", "show": ["n1"], "camera": ["n1"]}]}]}
        errors, _ = self.run_check(recipe)
        self.assertEqual(errors, [])

    def test_checked_date_and_label_in_a_mix(self):
        facts = json.loads(json.dumps(self.facts))
        facts["checkedAt"] = "2026-12-20T21:00+08:00"
        ok, _ = self.run_check(self.scene("As of 20 December, RM10,000 per transaction. Follow for more.", ["checked", "cap", "label"]), facts)
        self.assertEqual(ok, [])
        bad, _ = self.run_check(self.scene("As of 21 December.", ["checked"]), facts)
        self.assertTrue(bad)

    def test_transfer_amount_is_checked(self):
        recipe = {"boards": {"b": {"nodes": [], "phones": [{"id": "ph", "x": 0, "y": 0, "claims": ["ex"], "screens": [
            {"kind": "transfer", "to": "Contractor", "amount": 18000}]}]}},
            "scenes": [{"type": "board", "board": "b", "say": "You try to send RM15,000.", "claims": ["ex"]}]}
        errors, _ = self.run_check(recipe)
        self.assertTrue(any("18,000" in e or "18000" in e for e in errors), errors)

    def test_title_needs_claims(self):
        errors, _ = self.run_check({"title": "RM10,000 cap", **self.scene("RM10,000 per transaction.", ["cap"])})
        self.assertTrue(any("title" in e for e in errors), errors)

    def test_made_up_quote_fails(self):
        facts = json.loads(json.dumps(self.facts))
        facts["claims"][0]["sources"][0]["quote"] = "banks imposed a limit of RM5,000"
        errors, _ = self.run_check(self.scene("RM10,000 per transaction.", ["cap"]), facts)
        self.assertTrue(any("quote not found" in e for e in errors), errors)

    def test_one_wire_story_in_two_papers_is_one_source(self):
        facts = json.loads(json.dumps(self.facts))
        for s in facts["claims"][0]["sources"]:
            s["via"] = "Bernama"
        errors, _ = self.run_check(self.scene("RM10,000 per transaction.", ["cap"]), facts)
        self.assertTrue(any("two separate outlets" in e for e in errors), errors)

    def test_old_recipes_are_skipped(self):
        self.assertEqual(fc.check({"scenes": [{"say": "Minute two. Twenty km/h."}]}, "run-bus-full"), ([], []))

    def test_news_recipe_without_facts_fails(self):
        errors, _ = fc.check({"scenes": []}, "news-something")
        self.assertTrue(errors)


class NewsLook(Check):
    """News scenes: picture files, credits, source lines and cue words."""

    def setUp(self):
        super().setUp()
        (self.base / "assets").mkdir()
        for f in ["photo.jpg", "card.png", "logo.png"]:
            (self.base / "assets" / f).write_bytes(b"x")
        self.facts["claims"][0]["sources"][0]["published"] = "2026-12-20"
        (self.base / "assets.json").write_text(json.dumps({"assets": [
            {"file": "assets/photo.jpg", "source": "https://commons.example/photo", "licence": "CC BY-SA 4.0",
             "credit": "Wee Hong / CC BY-SA 4.0"},
            {"file": "assets/card.png", "source": "https://paper.example/story", "licence": "screenshot", "outlet": "The Star"},
            {"file": "assets/logo.png", "source": "https://paper.example/", "licence": "logo"},
        ]}))

    def news(self, **scene):
        base = {"type": "news", "layout": "photo", "say": "Each transfer stops at RM10,000.", "claims": ["cap"],
                "photo": {"src": "news/2026-12-20-x/photo.jpg", "move": "zoom-in"},
                "credit": "File photo · Wee Hong / CC BY-SA 4.0"}
        return {"scenes": [{**base, **scene}]}

    def test_picture_paths_and_marks_are_not_facts(self):
        errors, _ = self.run_check(self.news(logos=["news/2026-12-20-x/logo.png"],
                                             items=[{"text": "DuitNow QR", "mark": "2"}]))
        self.assertEqual(errors, [])

    def test_source_line_may_give_the_publish_day(self):
        errors, _ = self.run_check(self.news(layout="proof", card="news/2026-12-20-x/card.png",
                                             source="Source: The Star, 20 Dec 2026"))
        self.assertEqual(errors, [])

    def test_source_line_with_another_day_fails(self):
        errors, _ = self.run_check(self.news(layout="proof", card="news/2026-12-20-x/card.png",
                                             source="Source: The Star, 21 Dec 2026"))
        self.assertTrue(any("21 December" in e for e in errors), errors)

    def test_publish_day_only_allowed_in_the_source_line(self):
        errors, _ = self.run_check(self.news(note="Out on 20 Dec"))
        self.assertTrue(any("20 December" in e for e in errors), errors)

    def test_unlisted_picture_fails(self):
        errors, _ = self.run_check(self.news(logos=["news/2026-12-20-x/other.png"]))
        self.assertTrue(any("isn't listed in assets.json" in e for e in errors), errors)

    def test_photo_without_its_credit_fails(self):
        errors, _ = self.run_check(self.news(credit="File photo"))
        self.assertTrue(any("credit line" in e for e in errors), errors)

    def test_blurred_photo_needs_credit_too(self):
        scene = self.news(layout="proof")
        scene["scenes"][0]["photo"]["look"] = "blur"
        del scene["scenes"][0]["credit"]
        errors, _ = self.run_check(scene)
        self.assertTrue(any("credit line" in e for e in errors), errors)

    def test_screenshot_needs_its_outlet_named(self):
        errors, _ = self.run_check(self.news(layout="proof", card="news/2026-12-20-x/card.png", source="Source: a paper"))
        self.assertTrue(any("outlet" in e for e in errors), errors)

    def test_frame_picture_must_be_listed(self):
        errors, _ = self.run_check(self.news(frame={"src": "news/2026-12-20-x/other.png", "fit": "contain"}))
        self.assertTrue(any("isn't listed in assets.json" in e for e in errors), errors)

    def test_frame_screenshot_needs_its_outlet_named(self):
        errors, _ = self.run_check(self.news(frame={"src": "news/2026-12-20-x/card.png", "fit": "contain"}, source="Source: a paper"))
        self.assertTrue(any("outlet" in e for e in errors), errors)

    def test_hero_text_is_checked_against_the_facts(self):
        errors, _ = self.run_check(self.news(hero={"text": "*RM50,000*", "mark": "x"}))
        self.assertTrue(any("50" in e for e in errors), errors)

    def test_cue_word_must_be_spoken(self):
        errors, _ = self.run_check(self.news(steps=[{"on": "transfer", "show": ["item0"]}, {"on": "limit", "show": []}]))
        self.assertEqual(len([e for e in errors if "cue word" in e]), 1, errors)
        self.assertTrue(any("'limit'" in e for e in errors), errors)

    def test_cue_word_inside_a_sound_override_counts(self):
        errors, _ = self.run_check(self.news(say="Use [RENTAS](/ɹˈɛntəs/) for RM10,000.", steps=[{"on": "RENTAS", "show": []}]))
        self.assertEqual(errors, [])

    def test_recipe_without_facts_is_still_skipped(self):
        self.assertEqual(fc.check({"scenes": self.news()["scenes"]}, "year-review-board"), ([], []))


class ChannelAndPost(Check):
    """The channel setting, and the post's title, caption and hashtags (tools/postpack.py)."""

    def recipe_with(self, **extra):
        return {**self.scene("Each transfer stops at RM10,000.", ["cap"]), **extra}

    def test_channel_is_a_setting_not_text(self):
        errors, _ = self.run_check(self.recipe_with(channel="tech"))
        self.assertEqual(errors, [])

    def test_post_texts_with_their_claims_pass(self):
        post = {"claims": ["cap"], "title": "Transfers capped at RM10,000", "caption": "Each transfer now stops at RM10k.",
                "summary": "Banks cap each transfer at RM10,000 from 19 December.", "cover": "RM10,000 CAP"}
        errors, _ = self.run_check(self.recipe_with(post=post))
        self.assertEqual(errors, [])

    def test_wrong_number_in_post_title_fails(self):
        errors, _ = self.run_check(self.recipe_with(post={"claims": ["cap"], "title": "Transfers capped at RM20,000"}))
        self.assertTrue(any("post.title" in e and "RM20,000" in e for e in errors), errors)

    def test_post_without_claims_fails(self):
        errors, _ = self.run_check(self.recipe_with(post={"title": "Transfers capped"}))
        self.assertTrue(any("post.title" in e and "no claims" in e for e in errors), errors)

    def test_hashtags_are_skipped(self):
        errors, _ = self.run_check(self.recipe_with(post={"claims": ["cap"], "title": "Capped", "hashtags": ["#RM20000", "#tech"]}))
        self.assertEqual(errors, [])


class TechClaims(Check):
    """Tech news: model names, units and currencies must match the quotes; a company's own word is attributed."""

    def setUp(self):
        super().setUp()
        (self.base / "sources" / "apple.txt").write_text("The M5 chip is up to 2x faster and ships with 16GB of memory for €1,199.")
        (self.base / "sources" / "verge.txt").write_text("Apple's new laptop uses the M5 chip.")
        (self.base / "sources" / "ars.txt").write_text("The laptop runs on Apple's M5 chip.")
        self.facts["claims"] += [
            {"id": "speed", "status": "confirmed", "attribute": "Apple", "sources": [
                {"outlet": "Apple", "company": True, "file": "sources/apple.txt",
                 "quote": "The M5 chip is up to 2x faster and ships with 16GB of memory for €1,199."}]},
            {"id": "chip", "status": "confirmed", "sources": [
                {"outlet": "The Verge", "file": "sources/verge.txt", "quote": "Apple's new laptop uses the M5 chip."},
                {"outlet": "Ars Technica", "file": "sources/ars.txt", "quote": "The laptop runs on Apple's M5 chip."}]},
        ]

    def test_right_model_passes_wrong_model_fails(self):
        self.assertEqual(self.run_check(self.scene("It runs on the M5 chip.", ["chip"]))[0], [])
        errors, _ = self.run_check(self.scene("It runs on the M6 chip.", ["chip"]))
        self.assertTrue(any("m6" in e for e in errors), errors)

    def test_wrong_unit_fails(self):
        errors, _ = self.run_check(self.scene("Apple says it has 16TB of memory.", ["speed"]))
        self.assertTrue(any("16 TB" in e for e in errors), errors)

    def test_wrong_currency_fails(self):
        errors, _ = self.run_check(self.scene("Apple says it costs $1,199.", ["speed"]))
        self.assertTrue(any("USD" in e for e in errors), errors)

    def test_company_claim_said_with_attribution_passes(self):
        errors, _ = self.run_check(self.scene("Apple says the M5 is up to 2x faster.", ["speed"]))
        self.assertEqual(errors, [])

    def test_company_claim_said_as_fact_fails(self):
        errors, _ = self.run_check(self.scene("The M5 is up to 2x faster.", ["speed"]))
        self.assertTrue(any("Apple's own word" in e for e in errors), errors)

    def test_on_screen_attribution_may_come_from_another_piece(self):
        scene = {"type": "news", "say": "Apple says the M5 is up to two times faster.", "claims": ["speed"],
                 "lead": "Apple says:", "items": [{"text": "Up to 2× faster", "mark": "tick"}]}
        self.assertEqual(self.run_check({"scenes": [scene]})[0], [])

    def test_header_lines_count_together(self):
        recipe = {"news": {"claims": ["speed"], "topline": "APPLE NEWS", "stack": ["NEW LAPTOP", "UP TO 2× FASTER"]},
                  "scenes": [{"type": "news", "say": "Apple says the M5 is up to 2x faster.", "claims": ["speed"]}]}
        self.assertEqual(self.run_check(recipe)[0], [])

    def test_post_title_must_name_the_company_itself(self):
        recipe = {**self.scene("Apple says the M5 is up to 2x faster.", ["speed"]),
                  "post": {"claims": ["speed"], "title": "The M5 is up to 2x faster", "caption": "Apple says so."}}
        errors, _ = self.run_check(recipe)
        self.assertTrue(any("post.title" in e and "Apple's own word" in e for e in errors), errors)

    def test_company_word_without_attribute_is_not_confirmed(self):
        del self.facts["claims"][-2]["attribute"]
        errors, _ = self.run_check(self.scene("Apple says the M5 is up to 2x faster.", ["speed"]))
        self.assertTrue(any("company's own word" in e for e in errors), errors)

    def calm(self, say, captions="phrases", **kw):
        return {"captions": captions, "news": {"style": "calm", "topline": "TECH NEWS", "tag": "APPLE'S POST", "claims": ["label"]},
                "scenes": [{"type": "news", "say": say, "claims": ["speed"], "statements": [{"text": "Up to *2×* faster"}], **kw}]}

    def test_calm_statement_may_rest_on_the_captioned_line(self):
        self.assertEqual(self.run_check(self.calm("Apple says the M5 is up to 2x faster."))[0], [])

    def test_calm_statement_fails_without_captions(self):
        errors, _ = self.run_check(self.calm("Apple says the M5 is up to 2x faster.", captions="line"))
        self.assertTrue(any("statements[0]" in e and "Apple's own word" in e for e in errors), errors)

    def test_calm_tag_is_not_attribution(self):
        errors, _ = self.run_check(self.calm("The M5 is up to 2x faster."))
        self.assertTrue(any("statements[0]" in e and "Apple's own word" in e for e in errors), errors)

    def test_calm_statement_numbers_are_checked(self):
        errors, _ = self.run_check(self.calm("Apple says it is faster.", statements=[{"text": "*3×* faster"}]))
        self.assertTrue(any("3×" in e for e in errors), errors)

    def test_calm_statement_cue_must_be_spoken(self):
        cues = lambda on: [{"text": "Faster"}, {"text": "Up to *2×* faster", "on": on}]  # noqa: E731
        say = "Apple says the M5 is up to 2x faster."
        self.assertEqual(self.run_check(self.calm(say, statements=cues("faster")))[0], [])
        errors, _ = self.run_check(self.calm(say, statements=cues("memory")))
        self.assertTrue(any("statements[1]" in e and "cue word" in e for e in errors), errors)


if __name__ == "__main__":
    unittest.main()
