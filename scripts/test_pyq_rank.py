import unittest
import pyq_rank
import study

SAMPLE=[
    {"subject":"General Awareness","topic":"SEBI and capital markets","subtopic":"REITs Regulator","notification_year":2024,"question_number":42},
    {"subject":"General Awareness","topic":"General current affairs and Static GK","subtopic":"Sports","notification_year":2025,"question_number":53},
    {"subject":"Legal Paper II","topic":"SEBI and capital markets","subtopic":"REITs Regulator","notification_year":2025,"question_number":99},
]
class PYQOrderTests(unittest.TestCase):
    def test_related_pyq_bonus_and_legal_exclusion(self):
        a=study.annotate({"h":"SEBI issues revised REIT regulations","s":"SEBI Official"},[],SAMPLE)
        self.assertEqual(a["pyqRank"]["sampleSize"],2)
        self.assertEqual(a["pyqRank"]["categoryCount"],1)
        self.assertEqual(a["pyqRank"]["matches"],[{"theme":"REITs Regulator","cycle":2024,"question":42}])
        b=pyq_rank.rank({},{"headline":"Regulatory framework","category":"cat-sebi","priority":a["priority"],"notes":[]},SAMPLE)
        self.assertGreater(a["pyqRank"]["score"],b["score"])
    def test_routine_and_low_capped(self):
        rec={"headline":"SEBI recovery certificate relating to REITs","category":"cat-sebi","priority":"VERY_HIGH","notes":[]}
        self.assertLessEqual(pyq_rank.rank({},rec,SAMPLE)["score"],25)
        rec["headline"]="Share price rises after REIT listing";rec["priority"]="LOW"
        self.assertLessEqual(pyq_rank.rank({},rec,SAMPLE)["score"],12)
    def test_daily_money_market_and_listing(self):
        c=study.annotate({"h":"Money Market Operations as on December 28, 2026","s":"RBI Official"},[],SAMPLE)
        self.assertEqual(c["notes"][0]["id"],"rbi-money-market")
        self.assertTrue(c["pyqRank"]["routine"])
        c=study.annotate({"h":"Example makes stellar debut, lists at 50% premium over IPO price","s":"Business Standard","p":"VERY_HIGH"},[],SAMPLE)
        self.assertEqual(c["priority"],"LOW")
        self.assertLessEqual(c["pyqRank"]["score"],12)
    def test_counts_from_sample(self):
        counts=[{"subject":"General Awareness","topic":"General current affairs and Static GK","subtopic":"National Affairs"} for _ in range(3)]+SAMPLE
        r=pyq_rank.rank({},{"headline":"Policy update","category":"cat-general","priority":"HIGH","notes":[]},counts)
        self.assertEqual(r["categoryCount"],4)
        self.assertEqual(r["sampleSize"],5)
if __name__=="__main__":unittest.main()
