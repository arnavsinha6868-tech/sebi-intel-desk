import unittest
import study

class StudyTests(unittest.TestCase):
    def test_cooperative_bank_provisions_and_category(self):
        article={"h":"Directions under Section 35A read with Section 56 of the Banking Regulation Act, 1949 - Innovative Co-operative Urban Bank Limited, New Delhi - Extension of Period","s":"RBI Official","u":"https://rbi.org.in/scripts/BS_PressReleaseDisplay.aspx?prid=64262","d":"2026-12-28","c":"cat-general","p":"VERY_HIGH","sgk":"UNESCO sites"}
        card=study.annotate(article,[])
        self.assertEqual(card["category"],"cat-rbi-banking")
        self.assertEqual(card["questionType"],"Legal provision")
        self.assertIn("4 April 2027",card["brief"])
        self.assertEqual({n["id"] for n in card["notes"]},{"br35a","br56"})
        self.assertTrue(all(len(n["meaning"].split())>8 and len(n["exam"].split())>8 for n in card["notes"]))
        self.assertNotIn("UNESCO",str(card["notes"]))
    def test_multiletter_section(self):
        card=study.annotate({"h":"Minutes of the Monetary Policy Committee meeting under Section 45ZL of the RBI Act, 1934","s":"RBI Official"},[])
        self.assertIn("rbi-45zl",[n["id"] for n in card["notes"]])
        self.assertNotIn("unmapped-provision",[n["id"] for n in card["notes"]])
    def test_future_extension(self):
        article={"h":"Directions under Section 35 A read with Section 56 of the Banking Regulation Act, 1949 — Test bank — Extension of Period","s":"RBI notifications","u":"https://rbi.org.in/example"}
        body="In exercise of powers the Reserve Bank hereby extends the Directive for a further period of 03 months from close of business on January 04, 2027, to close of business on April 04, 2027, subject to review."
        evidence=study.extract_news(article,body)
        self.assertIn("3 months",evidence)
        self.assertIn("April 04, 2027",evidence)
        card=study.annotate({**article,"study_evidence":evidence},[])
        self.assertIn("br56",[n["id"] for n in card["notes"]])
    def test_same_section_different_law(self):
        card=study.annotate({"h":"Section 56 of the Companies Act relating to share transfers","s":"PIB","u":"https://pib.gov.in/example"},[])
        self.assertNotIn("br56",[n["id"] for n in card["notes"]])
        self.assertIn("unmapped-provision",[n["id"] for n in card["notes"]])
    def test_sebi_recovery_and_low_value_market_noise(self):
        card=study.annotate({"h":"SEBI Notice of Attachment of Bank Accounts under Recovery Certificate No. 12","s":"SEBI Official","p":"VERY_HIGH"},[])
        self.assertEqual(card["priority"],"MODERATE")
        self.assertIn("sebi-28a",[n["id"] for n in card["notes"]])
        card=study.annotate({"h":"Share price jumps 10%: stock picks to buy","s":"Business Standard","p":"VERY_HIGH"},[])
        self.assertEqual(card["priority"],"LOW")
    def test_scheme_keeps_topic(self):
        card=study.annotate({"h":"Funds allocation and utilisation under KSVY","s":"PIB English RSS"},[])
        self.assertEqual(card["category"],"cat-schemes")
        self.assertIn("gov-ksvy",[n["id"] for n in card["notes"]])

if __name__=="__main__":unittest.main()
