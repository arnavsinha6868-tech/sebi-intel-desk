"""Sanity check for the separate newspaper edition; it reuses the published data."""
from pathlib import Path
import unittest
from html.parser import HTMLParser

ROOT = Path(__file__).resolve().parents[1]

class HeadParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = []
        self.sources = []
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if "id" in attrs:
            self.ids.append(attrs["id"])
        if tag == "script" and "src" in attrs:
            self.sources.append(attrs["src"])

class NewspaperTests(unittest.TestCase):
    def test_independent_edition(self):
        folder = ROOT / "site" / "newspaper"
        html = (folder / "index.html").read_text(encoding="utf-8")
        parser = HeadParser()
        parser.feed(html.split("window.__SEBI_DATA__ =", 1)[0])
        self.assertEqual(len(parser.ids), len(set(parser.ids)))
        for field in ("app", "desktop-nav", "mobile-nav", "btn-fetch-now", "btn-open-search", "paper-menu"):
            self.assertIn(field, parser.ids)
        self.assertIn("../data/study.js", parser.sources)
        self.assertIn("../quant.js", parser.sources)
        self.assertIn('fetch("../data/state.json"', html)
        self.assertIn('fetch("../monthly/index.json"', html)
        self.assertIn('./editorial.css', html)
        self.assertTrue((folder / "editorial.css").is_file())
        self.assertTrue((folder / "market-oversight.jpg").read_bytes().startswith(b"\xff\xd8"))
        self.assertTrue((ROOT / "site" / "index.html").is_file())
