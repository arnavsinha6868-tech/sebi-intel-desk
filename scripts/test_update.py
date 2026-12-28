import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import update
import enrich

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

class EnrichmentTests(unittest.TestCase):
    def test_document_with_aspx_form_and_date(self):
        raw=b"""<html><body><form><h2>Sample official release</h2><h5>Dec 28, 2026</h5><div id="lblContent"><p>The Reserve Bank of India announced a new synthetic test measure applicable to sample regulated entities for fixture purposes only.</p></div></form></body></html>"""
        body,date,pdf=enrich.html_detail(raw,"https://www.rbi.org.in/fixture.aspx","Sample official release",update.parse_date,update.link)
        self.assertIn("synthetic test measure",body)
        self.assertEqual(date,"2026-12-28")
        self.assertIsNone(pdf)
    def test_pdf_link_and_sebi_listing(self):
        raw=b"""<h1>TEST FIXTURE: Official SEBI circular</h1><h5>Dec 28, 2026</h5><iframe src="/sebi_data/attachdocs/dec-2026/fixture.pdf"></iframe>"""
        _,date,pdf=enrich.html_detail(raw,"https://www.sebi.gov.in/fixture.html","TEST FIXTURE: Official SEBI circular",update.parse_date,update.link)
        self.assertEqual(date,"2026-12-28")
        self.assertEqual(pdf,"https://www.sebi.gov.in/sebi_data/attachdocs/dec-2026/fixture.pdf")
        kind,records,n=update.parse_rows(LISTING.replace(b"/media/",b"/media-and-notifications/"),source("sebi_press"),source("sebi_press")["url"])
        self.assertEqual(n,1);self.assertEqual(kind,"articles")
    def test_sebi_embedded_pdf_viewer(self):
        raw=b'<h1>Sample</h1><h5>Dec 28, 2026</h5><a href="/web/?file=https%3A%2F%2Fwww.sebi.gov.in%2Fsebi_data%2Fattachdocs%2Fdec-2026%2Ffixture.pdf">Sample</a>'
        _,pub,pdf=enrich.html_detail(raw,"https://www.sebi.gov.in/fixture.html","Sample",update.parse_date,update.link)
        self.assertEqual(pdf,"https://www.sebi.gov.in/sebi_data/attachdocs/dec-2026/fixture.pdf")
        raw=raw.replace(b'www.sebi.gov.in%2F',b'example.org%2F')
        _,_,pdf=enrich.html_detail(raw,"https://www.sebi.gov.in/fixture.html","Sample",update.parse_date,update.link)
        self.assertIsNone(pdf)
    def test_currency_boundaries(self):
        r=update.article("TEST FIXTURE: RBI directions","https://rbi.org.in/fixture",None,"",source("rbi_press"))
        a=enrich.extract_facts(r,"The RBI directions refer to paragraphs. 3.5 and 3.9. The minimum amount referred to in the sample instructions is Rs. 10 lakh for each regulated entity.")
        self.assertEqual(a["kf"],["Rs. 10 lakh"])
    def test_english_pib_only(self):
        self.assertFalse(any(s["id"]=="pib_hi" for s in update.CONFIG))
        self.assertTrue(update.hindi_pib({"s":"PIB Hindi RSS","h":"English title","l":"hi"}))
        self.assertTrue(update.hindi_pib({"s":"PIB","h":"हिन्दी समाचार","l":"en"}))
        self.assertFalse(update.hindi_pib({"s":"PIB English RSS","h":"English release","l":"en"}))
        old="https://www.pib.gov.in/PressReleseDetail.aspx?PRID=123"
        new=enrich.pib_english_url(old)
        self.assertEqual(new,"https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=123&lang=1&reg=3")
        self.assertEqual(update.canon(old),update.canon(new))
    def test_pib_listing(self):
        raw=f'<ul><li><a href="/PressReleaseDetail.aspx?PRID=999999">TEST FIXTURE: Official economic release</a> Posted on: {update.now().strftime("%d %b %Y")}</li></ul>'.encode()
        kind,items,count=update.parse_pib_listing(raw,source("pib"),source("pib")["url"])
        self.assertEqual((kind,count),("articles",1))
        self.assertEqual(items[0]["published"],update.day())
    def test_grounded_brief(self):
        r=update.article("TEST FIXTURE: RBI monetary penalty", "https://rbi.org.in/fixture",None,"",source("rbi_press"))
        b="The Reserve Bank of India (RBI) imposed a monetary penalty of Rs. 15 lakh on a sample bank for non-compliance with Section 35A of the Banking Regulation Act, 1949. The test direction provides a time period within 30 days and mentions 12.5 per cent."
        a=enrich.extract_facts(r,b,"2026-12-28",r["u"],"HTML")
        self.assertEqual(a["id"],r["id"])
        self.assertEqual(a["published"],"2026-12-28")
        self.assertEqual(a["detail_status"],"enriched")
        self.assertIn("Rs. 15 lakh",a["sum"])
        self.assertIn("30 days",a["kf"])
        self.assertIn("12.5 per cent",a["kf"])
        self.assertIn("Banking Regulation Act",a["sgk"])
        self.assertEqual(a["p"],"MODERATE")
    def test_empty_document_stays_honestly_headline_only(self):
        r=update.article("TEST FIXTURE: SEBI market update","https://www.sebi.gov.in/fixture",None,"Official feed excerpt: Synthetic sample.",source("sebi"))
        a=enrich.extract_facts(r,"")
        self.assertEqual(a["detail_status"],"headline_only")
        self.assertIsNone(a["published"])
        self.assertTrue(any("Synthetic sample" in x for x in a["rf"]))
        self.assertTrue(a["sgk"])
    def test_existing_id_preserved_on_detail_backfill(self):
        r=update.article("TEST FIXTURE: SEBI update","https://www.sebi.gov.in/fixture",None,"",source("sebi"))
        state={"articles":[r]}
        with patch.object(update,"enrich_record",side_effect=lambda x:dict(x,detail_status="enriched",sum="TEST brief")):
            update.enrich_articles(state)
        self.assertEqual(state["articles"][0]["id"],r["id"])
        self.assertEqual(state["articles"][0]["sum"],"TEST brief")
    def test_later_listing_adds_missing_publication_date(self):
        r=update.article("TEST FIXTURE: SEBI update","https://www.sebi.gov.in/fixture",None,"",source("sebi"))
        state={"articles":[r]}
        same=dict(r,published="2026-12-28",d="2026-12-28")
        self.assertEqual(update.merge(state,{"articles":[]},"articles",[same]),0)
        self.assertEqual(state["articles"][0]["published"],"2026-12-28")

if __name__=="__main__":unittest.main()
