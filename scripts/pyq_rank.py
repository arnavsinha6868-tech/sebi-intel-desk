"""Rank current affairs using the desk's existing memory-based GA PYQ sample.
Scores are study-order heuristics, never predicted marks or probabilities.
"""
import re
from collections import Counter

CATEGORY_NAMES = {
    "General current affairs and Static GK":"cat-general",
    "SEBI and capital markets":"cat-sebi",
    "Economy, taxation and economic institutions":"cat-economy",
    "RBI, banking and financial products":"cat-rbi-banking",
    "Government schemes":"cat-schemes",
    "Reports and indices":"cat-reports",
}
DEFAULT_COUNTS = {"cat-general":24,"cat-sebi":11,"cat-economy":10,"cat-rbi-banking":7,"cat-schemes":5,"cat-reports":3}
# Specific, conservative topic matches from the 60 supplied questions, no speculative matches.
THEMES = [
    (r"\b(?:invit|invits|infrastructure investment trust|raajmarg)\b", ["NHAI InvIT (RIIMPL)"]),
    (r"\b(?:reit|reits|real estate investment trust)\b", ["REITs Regulator"]),
    (r"\b(?:nse|national stock exchange)\b", ["NSE Incorporation"]),
    (r"\b(?:bse|bombay stock exchange)\b", ["BSE Chairperson","CDSL Promoter"]),
    (r"\b(?:cdsl|central depository services|depository|depositories)\b", ["CDSL Promoter"]),
    (r"\b(?:drhp|rhp|red herring prospectus|abridged prospectus|offer documents?)\b", ["RHP Abridged Prospectus"]),
    (r"\b(?:mutual funds?|scheme information document|sid)\b", ["Mutual Fund SID"]),
    (r"\b(?:etfs?|exchange.traded funds?)\b", ["Foreign ETFs Limit","Bharat Bond ETF"]),
    (r"\bmasala bonds?\b", ["Masala Bonds"]),
    (r"\b(?:conflicts? of interest|sebi.*disclosures.*officials|pratyush sinha)\b", ["Pratyush Sinha Committee"]),
    (r"\b(?:finance commission|xvifc)\b", ["16th Finance Commission"]),
    (r"\b(?:economic census|national industrial classification|mospi)\b", ["Economic Census","NIC Abbreviation"]),
    (r"\b(?:anti.dumping|antidumping)\b", ["Anti-dumping Duty"]),
    (r"\b(?:cbic|central board of indirect taxes)\b", ["CBIC Appointment"]),
    (r"\b(?:bank for international settlements|bis)\b", ["BIS Membership"]),
    (r"\b(?:economic survey|union budget)\b", ["Economic Survey"]),
    (r"\b(?:inflation|stagflation|consumer price index|wholesale price index)\b", ["Stagflation","Inflation Types"]),
    (r"\b(?:insolvency|ibc|ibbi|bankruptcy)\b", ["IBC/Steel Resolution"]),
    (r"\b(?:bhim|upi|digital payments?|npci)\b", ["Digital Payments"]),
    (r"\b(?:rbi governor|reserve bank.*governor)\b", ["RBI History"]),
    (r"\b(?:chief compliance officer|cco)\b", ["RBI CCO Guidelines"]),
    (r"\b(?:libor|benchmark rate)\b", ["Benchmark Rates"]),
    (r"\b(?:nsc|national savings certificates?|small savings)\b", ["NSC Limit"]),
    (r"\brecurring deposits?\b", ["Recurring Deposit"]),
    (r"\b(?:itr.?4|presumptive taxation)\b", ["ITR-4 Limit"]),
    (r"\b(?:digilocker|digital locker)\b", ["DigiLocker"]),
    (r"\b(?:atal innovation mission|atal incubation)\b", ["Atal Innovation Mission"]),
    (r"\bnational electricity fund\b", ["National Electricity Fund"]),
    (r"\b(?:project pari|lalit kala akademi)\b", ["Project PARI"]),
    (r"\b(?:indiaai|bharatgen|bharat gen|yuva ai|sovereign ai|large language model)\b", ["AI / BharatGen","YUVA AI for All"]),
    (r"\b(?:unesco|creative cities|world heritage)\b", ["UNESCO Cities","Awards & UNESCO"]),
    (r"\b(?:archery|badminton|cricket|fifa|world cup|olympics|sportsperson|sports championship)\b", ["Sports","Archery Medals","Sports Host"]),
    (r"\b(?:sahitya akademi|literary award|lifetime achievement award|padma awards?)\b", ["Awards","Sahitya Akademi"]),
    (r"\b(?:flute|classical music|classical dance|losar|cultural festival)\b", ["Music & Culture","Culture & Festivals"]),
    (r"\b(?:crispr|gene therapy|sickle cell)\b", ["Biotech / CRISPR"]),
    (r"\b(?:international .* day|national .* day|world .* day)\b", ["Important Days"]),
    (r"\b(?:chenab|rail bridge|paradeep|paradip|iffco)\b", ["Geography & Bridges","Industrial Infrastructure"]),
    (r"\b(?:hydrogen.ready|lithium refinery)\b", ["Science/Environment"]),
    (r"\b(?:women,? peace and security index|wps index)\b", ["WPS Index 2025-26"]),
    (r"\b(?:travel and tourism index|travel and tourism development index)\b", ["Travel & Tourism Index"]),
    (r"\b(?:celebrity brand valuation|kroll)\b", ["Brand Valuation"]),
]
THEMES=[(re.compile(pattern,re.I), set(labels)) for pattern,labels in THEMES]
ROUTINE=re.compile(r"\b(?:appeal no\b|recovery certificate|attachment|remittance|adjudication order|settlement order|release order|completion order|monetary penalty|extension of period|auction of government|money market operations as on|makes (?:stellar|strong|weak|muted|market) debut|lists at .*premium|lists at .*discount|draft offer document|tender|share price|stock picks|stocks? to buy)\b",re.I)
PRIORITY={"VERY_HIGH":70,"HIGH":45,"MODERATE":20,"LOW":0}

def rank(a,card,pyqs=None):
    sample=[q for q in (pyqs or []) if q.get("subject")=="General Awareness"]
    counts=Counter(CATEGORY_NAMES.get(q.get("topic")) for q in sample)
    if not sample: counts=DEFAULT_COUNTS
    cat=card.get("category","cat-general")
    headline=card.get("headline") or a.get("h","")
    # Match the headline and the selected study topic titles, not generic source excerpts.
    text=headline+" "+" ".join(n.get("title","") for n in card.get("notes",[]) if n.get("id")!="unmapped-provision")
    themes=set()
    for pat, labels in THEMES:
        if pat.search(text): themes.update(labels)
    matching=[q for q in sample if q.get("subtopic") in themes and not q.get("anomaly_flag")]
    matches=[{"theme":q["subtopic"],"cycle":q["notification_year"],"question":q["question_number"]} for q in matching]
    # One point per question in category, plus a limited bonus for genuinely related PYQ themes.
    score=PRIORITY.get(card.get("priority"),20)+counts.get(cat,0)+min(30,len(matches)*10)
    routine=bool(ROUTINE.search(headline))
    if routine: score=min(score,25)
    if card.get("priority")=="LOW": score=min(score,12)
    return {"score":score,"categoryCount":counts.get(cat,0),"sampleSize":len(sample) or 60,"matches":matches,"routine":routine}
