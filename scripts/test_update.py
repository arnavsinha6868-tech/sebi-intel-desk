import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import update

RSS=b'''<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>Fixture</title>
<item><title>TEST FIXTURE: SEBI Investment Funds Circular</title>
<link>https://www.sebi.gov.in/legal/circulars/test-fixture.html</link>
<pubDate>Mon, 28 Dec 2026 12:00:00 GMT</pubDate>
<description>Synthetic sample. This is not an announcement.</description></item>
<item><title>External link must be ignored</title><link>https://example.com/notice</link></item>
</channel></rss>'''
CAREERS=b'''<table><tr><td>28-Dec-2026</td><td><a href="/sebiweb/other/careerdetail.jsp?careerId=999999">TEST FIXTURE: Recruitment of Officer Grade A (Assistant Manager) 2027</a></td></tr>
<tr><td>27-Dec-2026</td><td><a href="/sebiweb/other/careerdetail.jsp?careerId=888888">Executive Director Recruitment</a></td></tr></table>'''
LISTING=b'''<table><tr><td>Dec 28, 2026</td><td><a href="/media/press-releases/dec-2026/test-fixture_99999.html">TEST FIXTURE: SEBI press release</a></td></tr></table>'''
RBI_LISTING=b'''<table><tr><td>28.12.2026</td><td><a href="/Scripts/BS_PressReleaseDisplay.aspx?prid=999999">TEST FIXTURE: RBI consultation paper</a></td></tr></table>'''

def source(id):
    return next(s for s in update.CONFIG if s["id"]==id)

class Tests(unittest.TestCase):
    def test_rss(self):
        kind,records,examined=update.parse_feed(RSS,source("sebi"),source("sebi")["url"])
        self.assertEqual((kind,len(records),examined),("articles",1,2))
        self.assertEqual(records[0]["published"],"2026-12-28")
        self.assertEqual(records[0]["c"],"cat-sebi")
    def test_careers(self):
        kind,records,examined=update.parse_rows(CAREERS,source("careers"),source("careers")["url"],True)
        self.assertEqual((kind,len(records),examined),("recruitment",1,2))
        self.assertIsNone(records[0]["total_vacancies"])
        self.assertIsNone(records[0]["application_start"])
    def test_listings(self):
        for raw,id in ((LISTING,"sebi_press"),(RBI_LISTING,"rbi_press")):
            kind,records,examined=update.parse_rows(raw,source(id),source(id)["url"])
            self.assertEqual((kind,len(records),examined),("articles",1,1))
            self.assertEqual(records[0]["published"],"2026-12-28")
    def test_fallback(self):
        with patch.object(update,"download",side_effect=[OSError("RSS unavailable"),(RBI_LISTING,source("rbi_press")["alternates"][0]["url"])]):
            r=update.collect(source("rbi_press"))
            self.assertTrue(r["ok"]);self.assertEqual(r["method"],"listing")
    def test_failure(self):
        with patch.object(update,"download",side_effect=OSError("network unavailable")):
            r=update.collect(source("sebi"))
            self.assertFalse(r["ok"]);self.assertIn("network unavailable",r["error"])
    def test_dedup_and_storage(self):
        kind,records,_=update.parse_feed(RSS,source("sebi"),source("sebi")["url"])
        with tempfile.TemporaryDirectory() as tmp:
            path=Path(tmp)/"state.json"
            state=update.load_state(path)
            seed={"articles":[],"recruitment":[]}
            self.assertEqual(update.merge(state,seed,kind,records),1)
            self.assertEqual(update.merge(state,seed,kind,records),0)
            update.write_state(state,path)
            self.assertEqual(update.load_state(path)["articles"],records)
            path.write_text("bad JSON")
            with self.assertRaises(ValueError):update.load_state(path)
    def test_official_allowlist(self):
        self.assertTrue(update.official("https://www.sebi.gov.in/index.html"))
        for u in ("https://sebi.gov.in.evil.com","http://www.sebi.gov.in","https://user@www.sebi.gov.in","https://www.sebi.gov.in:8000"):
            self.assertFalse(update.official(u))
    def test_bad_feed(self):
        with self.assertRaises(ValueError):update.parse_feed(b'<html>Denied</html>',source("sebi"),source("sebi")["url"])

if __name__=="__main__":unittest.main()
