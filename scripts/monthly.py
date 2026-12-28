"""Build source-linked monthly SEBI Grade A revision PDFs from the existing desk.
No model/API key required. Ranking and static-topic links are editorial heuristics.
"""
import json
import study
import re
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from html import escape
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, PageBreak, KeepTogether

ROOT = Path(__file__).resolve().parents[1]
IST = timezone(timedelta(hours=5, minutes=30))
CATS = {
    "cat-sebi": "SEBI and capital markets",
    "cat-rbi-banking": "RBI and financial awareness",
    "cat-economy": "Economy and fiscal policy",
    "cat-schemes": "Government schemes",
    "cat-reports": "Reports and indices",
    "cat-general": "General awareness",
}
ORDER = list(CATS)
LIMIT = 36
BLUE = colors.HexColor("#104c72")
GREY = colors.HexColor("#536271")
INK = colors.HexColor("#202d3a")
GREEN = colors.HexColor("#08775f")
SIGNIFICANT = re.compile(r"\b(board meeting|master circular|circular|directions|amendment|regulations?|monetary policy|repo rate|budget|economic survey|finance commission|financial stability|annual report|index|indices|scheme|mission|approved|cabinet|launch(?:es|ed)?|framework|guidelines|appointment|appointed|chairperson|governor|award|championship|treaty|agreement|gdp|inflation|consultation|consultative|depository|settlement|investor protection)\b", re.I)
ROUTINE = re.compile(r"\b(appeal no\.?|adjudication order|settlement order|recovery certificate|recovery proceedings|attachment order|show cause notice|monetary penalty|penalty on|auction of (?:government|treasury)|daily market|listing of|draft offer document|corrigendum|tender|individual order|extension of period|cancellation of (?:certificate|licence)|withdrawal of directions|conviction by the special court|share price|stock down|buy or sell|stock to buy|stock picks)\b", re.I)
# Targeted topic links. Each list refers to stable facts in the existing static GK library.
LINKS = [
    (r"\b(?:mutual funds?|amfi|amc|nav|ter|nfo|scheme information document)\b", [9,12,13,16,145]),
    (r"\b(?:etf|exchange.traded fund|bharat bond)\b", [16,132,137]),
    (r"\b(?:ipo|fpo|public issue|rhp|drhp|book building|primary market)\b", [2,3,4,8,119,128]),
    (r"\b(?:reits?|invits?|infrastructure investment trusts?)\b", [17,18,142]),
    (r"\b(?:aifs?|alternative investment funds?|venture capital)\b", [19,143]),
    (r"\b(?:depositor(?:y|ies)|nsdl|cdsl|demat|isin|settlement cycle)\b", [22,23,30,33,114,115]),
    (r"\b(?:sebi act|sebi board|securities and exchange board)\b", [81,82,89,90,91,95]),
    (r"\b(?:market infrastructure institutions?|miis?|stock exchanges?|clearing corporations?)\b", [31,105,107,117,119]),
    (r"\b(?:sat|securities appellate tribunal|appeal no)\b", [26,92,93]),
    (r"\b(?:insider trading|upsi|front.running)\b", [29,124,125]),
    (r"\b(?:kyc|know your customer|anti.money laundering|fatf)\b", [37,38,58,170]),
    (r"\b(?:fpi|fdi|foreign portfolio|foreign direct investment)\b", [34,35]),
    (r"\b(?:sustainable finance|green bonds?|green hydrogen|climate finance)\b", [135,316]),
    (r"\b(?:monetary policy|mpc|repo rate|crr|slr|sdf|msf|liquidity)\b", [45,46,47,48,49,200,202]),
    (r"\b(?:banking regulation|deposit insurance|co.operative banks?|non.performing assets?)\b", [147,54,55]),
    (r"\b(?:upi|neft|rtgs|imps|payment systems?|npci)\b", [50,51,52,53,158]),
    (r"\b(?:treasury bills?|government securities|g.sec|bonds?|debt market)\b", [132,133,137,118]),
    (r"\b(?:gdp|gva|economic survey|national income|economic growth)\b", [66,67,68]),
    (r"\b(?:industrial production|iip)\b", [76]),
    (r"\b(?:inflation|consumer price|wholesale price|cpi|wpi)\b", [69,70,185,186,192]),
    (r"\b(?:finance commission|fiscal deficit|budget|fiscal policy|frbm)\b", [72,211,326]),
    (r"\b(?:gst|goods and services tax|cbic)\b", [59,75,327]),
    (r"\b(?:trade|wto|tariff|export|import|current account)\b", [71,155,164]),
    (r"\b(?:insolvency|ibc|ibbi|nclt|nclat)\b", [62,74,78,79]),
    (r"\b(?:small savings|nsc|ppf|sukanya|kisan vikas)\b", [203,204,205,206,207]),
    (r"\b(?:world bank|imf|adb|asian development bank|aiib|brics|g20)\b", [162,163,165,166,167,243,244]),
    (r"\b(?:world economic forum|wef|travel and tourism)\b", [181]),
    (r"\b(?:unesco|world heritage|creative cit)\w*", [173,280]),
    (r"\b(?:wipo|intellectual property|trade marks?|patents?|geographical indications?)\b", [174,281]),
    (r"\b(?:who|world health organization|health organisation)\b", [175]),
    (r"\b(?:isro|satellite|space mission|launch vehicle)\b", [183,312]),
    (r"\b(?:gene therapy|crispr|sickle.cell|gene editing)\b", [311]),
    (r"\b(?:badminton|sudirman cup|thomas cup|uber cup)\b", [263,264]),
    (r"\b(?:cricket|ipl|icc)\b", [265,272]),
    (r"\b(?:football|fifa)\b", [267,233]),
    (r"\b(?:chess|grandmaster)\b", [270]),
    (r"\b(?:nobel|literature prize)\b", [251,255]),
    (r"\b(?:padma|bharat ratna|civilian award)\b", [249,250]),
    (r"\b(?:ports?|paradip|paradeep)\b", [230,231]),
    (r"\b(?:national park|wildlife sanctuary|kaziranga)\b", [223,225,226]),
    (r"\b(?:election commission|voters)\b", [329]),
]
LINKS = [(re.compile(p, re.I), ids) for p, ids in LINKS]
CATEGORY_FALLBACK = {
    "cat-sebi": [1,27,28,90,119,16],
    "cat-rbi-banking": [147,45,54,200,202],
    "cat-economy": [66,69,72,326,212],
    "cat-schemes": [211,203,204],
    "cat-reports": [212,181,162],
    "cat-general": [],
}

def clean(x):
    return re.sub(r"\s+", " ", str(x or "")).strip()

def url_key(url):
    p = urlsplit(url)
    qs = parse_qs(p.query)
    if "pib.gov.in" in p.netloc and (qs.get("PRID") or qs.get("prid")):
        return "pib:" + (qs.get("PRID") or qs.get("prid"))[0]
    return p.netloc.lower().removeprefix("www.") + p.path.rstrip("/") + ("?" + p.query if p.query else "")

def dated(a):
    value = a.get("published") if a.get("auto") else a.get("d")
    return value if isinstance(value, str) and re.fullmatch(r"\d{4}-\d{2}-\d{2}", value) else None

def category(a):
    if a.get("study",{}).get("category") in CATS: return a["study"]["category"]
    h = a.get("h","").lower()
    src = a.get("s","").lower()
    if "rbi" in src or src.startswith("reserve bank"):
        return "cat-rbi-banking"
    if "sebi" in src:
        return "cat-sebi"
    return a.get("c") if a.get("c") in CATS else "cat-general"

def quality(a):
    s = clean(a.get("sum"))
    return (bool(dated(a)), a.get("detail_status") == "enriched", len(s))

def collect(seed, live):
    by_url = {}
    for a in seed + live:
        if not isinstance(a, dict) or a.get("l") == "hi" or "pib hindi" in a.get("s","").lower():
            continue
        h, u = clean(a.get("h")), clean(a.get("u"))
        if not h or not u.startswith(("https://","http://")) or not dated(a):
            continue
        if re.search(r"[\u0900-\u097f]",h):
            continue
        key = url_key(u)
        if key not in by_url or quality(a) > quality(by_url[key]):
            by_url[key] = a
    by_title = {}
    for a in by_url.values():
        key = (re.sub(r"[^a-z0-9]", "", a["h"].lower()), dated(a)[:7])
        if key not in by_title or quality(a) > quality(by_title[key]):
            by_title[key] = a
    return list(by_title.values())

def rank(a):
    h = a["h"]
    cat = category(a)
    score = {"VERY_HIGH": 5, "HIGH": 3, "MEDIUM": 1, "LOW": 0}.get(a.get("p"), 0)
    score += 3 if cat in ("cat-sebi","cat-rbi-banking","cat-economy") else 1
    score += min(6, 2 * len(SIGNIFICANT.findall(h)))
    score += 2 if a.get("t") == "OFFICIAL" else 0
    score += 1 if len(clean(a.get("sum"))) > 120 else 0
    if ROUTINE.search(h):
        score -= 8
    return score

def choose(rows):
    ordered = sorted(rows, key=lambda a: (-rank(a), dated(a), a["h"]))
    useful = [a for a in ordered if not ROUTINE.search(a["h"]) and a.get("study",{}).get("priority") != "LOW" and rank(a) >= 3]
    if not useful:
        return []
    # Reserve some seats across exam-relevant categories; fill by overall ranking.
    quota = {"cat-sebi": 10, "cat-rbi-banking": 7, "cat-economy": 7,
             "cat-schemes": 4, "cat-reports": 3, "cat-general": 5}
    selected, seen = [], set()
    for cat, n in quota.items():
        for a in [x for x in useful if category(x) == cat][:n]:
            selected.append(a); seen.add(id(a))
    # Do not make a month heavily dominated by one category if enough alternatives exist.
    for a in useful:
        if len(selected) >= LIMIT:
            break
        if id(a) not in seen:
            selected.append(a); seen.add(id(a))
    return sorted(selected, key=lambda a: (ORDER.index(category(a)), -rank(a), dated(a), a["h"]))

def topic_ids(a):
    # Titles give the strongest signals; the existing short description supplies secondary context.
    scores = Counter()
    for pat, ids in LINKS:
        if pat.search(a["h"]):
            scores.update({i: 5 for i in ids})
        elif pat.search(clean(a.get("sum"))):
            scores.update({i: 2 for i in ids})
    return scores

def questions(selected, static):
    bank = {int(x["id"].split("-")[-1]): x for x in static if x.get("id","").startswith("sgk-") and not x.get("dyn")}
    score = Counter()
    context = defaultdict(list)
    # Ensure questions come from topics actually represented in the selected month.
    for a in selected:
        for n, w in topic_ids(a).items():
            score[n] += w
            if len(context[n]) < 2:
                context[n].append(a["h"])
    for cat in set(category(a) for a in selected):
        example = next(a["h"] for a in selected if category(a) == cat)
        for n in CATEGORY_FALLBACK.get(cat, []):
            if n not in score:
                score[n] = 1
                context[n].append("Background for " + CATS[cat] + ": " + example)
    # Avoid dynamic rates, limits, appointments, and duplicate abbreviations.
    skip = {88, 212, 101, 102, 103, 116, 127, 148, 149, 150, 151, 153, 203, 204, 205, 206, 207, 243, 271, 272}
    picked, names = [], set()
    per_context = Counter()
    # Round-robin among the categories actually represented, preserving ranked topics within each.
    candidates = sorted(score, key=lambda n: (-min(score[n],20), -(bool(bank.get(n,{}).get("pyq"))), n))
    topic_cat = {a["h"]: category(a) for a in selected}
    buckets = defaultdict(list)
    for n in candidates:
        first = context[n][0]
        cat = topic_cat.get(first, next((k for k,v in CATS.items() if first.startswith("Background for "+v)), "cat-general"))
        buckets[cat].append(n)
    candidates = []
    while any(buckets.values()):
        for cat in ORDER:
            if buckets[cat]:
                candidates.append(buckets[cat].pop(0))
    for n in candidates:
        s = bank.get(n)
        if not s or n in skip or not clean(s.get("f")) or s["t"].lower() in names:
            continue
        linked = next((x for x in context[n] if per_context[x] < 3), None)
        if linked is None:
            continue
        per_context[linked] += 1
        names.add(s["t"].lower())
        title = clean(s["t"])
        q = ("Expand " + title + " and state its role or meaning." if s.get("c") == "Financial abbreviations"
             else "Explain the key static GK fact about " + title + ".")
        if n == 81: q = "When and how was SEBI first constituted as a non-statutory body?"
        if n == 89: q = "What is the composition of the SEBI Board under section 4 of the SEBI Act?"
        if n == 91: q = "What three kinds of functions does SEBI perform as a regulator?"
        if n == 95: q = "What investigation power does section 11C of the SEBI Act confer?"
        if n == 142: q = "What is the difference between REITs and InvITs?"
        if n == 174: q = "What is WIPO and where is it headquartered?"
        if n == 281: q = "Which product received India's first geographical indication registration?"
        if n == 105: q = "When was the Bombay Stock Exchange established?"
        if n == 107: q = "When was the National Stock Exchange incorporated?"
        if n == 326: q = "Under which constitutional article is the Finance Commission constituted, and what is its function?"
        if n == 327: q = "Which constitutional article provides for the GST Council?"
        if n == 82: q = "In which year did SEBI acquire statutory status, and under which law?"
        if n == 90: q = "What are the three core objectives of SEBI under section 11?"
        if n == 114: q = "What does the Depositories Act, 1996 govern?"
        if n == 119: q = "What is the difference between primary and secondary securities markets?"
        if n == 147: q = "What are the foundational facts about the Reserve Bank of India?"
        if n == 200: q = "How do repo and reverse repo transactions differ?"
        answer = clean(s["f"])
        if n == 326: answer = "Article 280. The President constitutes the Finance Commission, generally every five years, to recommend tax devolution between the Union and the States and other specified fiscal matters."
        if n == 327: answer = "Article 279A, inserted by the Constitution (101st Amendment) Act, 2016. The Union Finance Minister chairs the Council."
        if n == 55: answer = "Non-Performing Asset (NPA). In general, a term loan becomes an NPA when interest or principal remains overdue for more than 90 days; product-specific norms may differ."
        picked.append({"question": q,"answer": answer,"context": linked,"pyq": clean(s.get("pyq"))})
        if len(picked) >= 22:
            break
    return picked

def init_fonts():
    root = Path("/usr/share/fonts/truetype/dejavu")
    pdfmetrics.registerFont(TTFont("Desk", str(root / "DejaVuSans.ttf")))
    pdfmetrics.registerFont(TTFont("DeskBold", str(root / "DejaVuSans-Bold.ttf")))
    pdfmetrics.registerFontFamily("Desk", normal="Desk", bold="DeskBold", italic="Desk", boldItalic="DeskBold")

def make_pdf(path, month, selected, count, uncertain_count, qs, stamp, month_current):
    dt = datetime.strptime(month, "%Y-%m")
    label = dt.strftime("%B %Y")
    styles = {
        "title": ParagraphStyle("title", fontName="DeskBold", fontSize=24, leading=29, textColor=BLUE, spaceAfter=12),
        "sub": ParagraphStyle("sub", fontName="DeskBold", fontSize=15, leading=19, textColor=BLUE, spaceBefore=12, spaceAfter=8),
        "head": ParagraphStyle("head", fontName="DeskBold", fontSize=10.8, leading=15, textColor=INK, spaceBefore=6, spaceAfter=3),
        "body": ParagraphStyle("body", fontName="Desk", fontSize=9.3, leading=14, textColor=INK, spaceAfter=5),
        "small": ParagraphStyle("small", fontName="Desk", fontSize=8, leading=12, textColor=GREY, spaceAfter=4),
        "meta": ParagraphStyle("meta", fontName="DeskBold", fontSize=8, leading=12, textColor=GREEN, spaceAfter=4),
    }
    def p(t, s="body"):
        return Paragraph(escape(clean(t)), styles[s])
    def link(label, url):
        return Paragraph('<a href="' + escape(url,quote=True) + '" color="#104c72">' + escape(label) + '</a>',styles["small"])
    story = [p("SEBI Grade A | Phase I Paper 1","meta"), p(label + " — Monthly compilation", "title"),
             p(f"{len(selected)} selected current-affairs topics • {len(qs)} related static GK questions • {count} unique dated desk entries"),
             p("Provisional: current month, updated automatically." if month_current else "Historical desk coverage; earlier months may be partial.","meta"),
             p(f"Generated {stamp}. Dates use the original desk publication dates, not discovery dates. {uncertain_count} undated discovered entries across the desk are excluded from monthly placement.","small"),
             p("Plan: revise the latest 3 months in detail; cover months 4–6 thoroughly; for months 7–12, revise major regulatory, budget, scheme and report milestones selectively. No official fixed look-back period.","body"),
             p("Selection method: priority scoring favours substantive regulations, policies, institutions, schemes and reports over repetitive orders and one-off market notices. The explanations are automatically matched to relevant laws and concepts, not independently reviewed exam predictions. Unfamiliar provisions are marked for verification.","small")]
    if count < 20:
        story.append(p("Coverage warning: this month has fewer than 20 dated entries in the existing archive; supplement it with official-source monthly reading.","meta"))
    if not selected:
        story.append(p("No substantive dated topic met the selection rules. Revisit the official archive for this month."))
    n = 0
    for cat in ORDER:
        group = [a for a in selected if category(a) == cat]
        if not group:
            continue
        story.append(p(CATS[cat], "sub"))
        for a in group:
            n += 1
            card = a.get("study",{})
            title = card.get("headline") or clean(a["h"])
            desc = clean(card.get("brief"))
            block = [p(f"{n}. {title}","head"),
                     p(f"{dated(a)}  |  {'Priority topic' if rank(a)>=9 else 'Review topic'}","meta")]
            if desc:
                block.append(p("What happened: "+desc))
            else:
                block.append(p("The headline establishes the update; detailed event facts are not yet available.","small"))
            notes=card.get("notes",[])
            if notes:
                block.append(p("Related static GK & legal provisions","meta"))
                first=notes[0]
                block.extend([p(first["title"],"head"),p(first["meaning"]),p(first["exam"])])
                story.append(KeepTogether(block))
                for item in notes[1:]:
                    story.append(KeepTogether([p(item["title"],"head"),p(item["meaning"]),p(item["exam"])]))
            else:
                block.append(p("Topic-specific explanation not yet available; no unrelated facts inserted.","small"))
                story.append(KeepTogether(block))
            story.append(Spacer(1,8))
    if qs:
        story.extend([PageBreak(),p("Related static GK — active recall","title"),
                      p("Answer the following without looking at the key. These questions are linked to selected topics or their exam-relevant background, not claims that SEBI will repeat them.")])
        for i,q in enumerate(qs,1):
            story.append(KeepTogether([p(f"{i}. {q['question']}","head"),p("Linked topic: "+q["context"],"small")]))
        story.extend([PageBreak(),p("Answer key","title"),p("Answers use topic-linked study notes and explain the underlying concept. Check time-sensitive rules and legal provisions before relying on them.","small")])
        for i,q in enumerate(qs,1):
            story.append(KeepTogether([p(f"{i}. {q['answer']}"), p(q["pyq"],"small")] if q["pyq"] else [p(f"{i}. {q['answer']}")]))
    def footer(canvas, doc):
        canvas.saveState()
        w,h = A4
        canvas.setStrokeColor(colors.HexColor("#d4dce4")); canvas.line(42,38,w-42,38)
        canvas.setFont("Desk",8); canvas.setFillColor(GREY)
        canvas.drawString(42,24, f"SEBI Grade A • {label} • Monthly revision")
        canvas.drawRightString(w-42,24, f"Page {doc.page}")
        canvas.restoreState()
    doc = SimpleDocTemplate(str(path), pagesize=A4, leftMargin=42,rightMargin=42,topMargin=42,bottomMargin=52,
                            title=f"SEBI Grade A {label} Monthly Compilation",author="SEBI Intelligence Desk")
    doc.build(story, onFirstPage=footer,onLaterPages=footer)

def study_questions(selected):
    """Active recall questions use the same two-part explanations as the cards."""
    seen=set()
    result=[]
    for round_idx in range(4):
        for a in selected:
            card=a.get("study",{})
            notes=[n for n in card.get("notes",[]) if n.get("id")!="unmapped-provision"]
            if round_idx>=len(notes):continue
            n=notes[round_idx]
            if n["id"] in seen:continue
            seen.add(n["id"])
            q=("Explain the purpose and exam-relevant scope of "+n["title"]+".")
            result.append({"question":q,"answer":n["meaning"]+" "+n["exam"],"context":card.get("headline",a["h"]),"pyq":""})
            if len(result)>=22:return result
    return result

def main():
    html = (ROOT/"site/index.html").read_text(encoding="utf-8")
    match = re.search(r"window\.__SEBI_DATA__\s*=\s*(\{[^\n]+\});",html)
    if not match: raise RuntimeError("Embedded desk dataset not found")
    seed = json.loads(match[1])
    live = json.loads((ROOT/"site/data/state.json").read_text(encoding="utf-8"))
    now = datetime.now(IST)
    stamp = now.strftime("%d %b %Y, %I:%M %p IST")
    current = now.strftime("%Y-%m")
    archive = defaultdict(list)
    articles = collect(seed["articles"],live["articles"])
    articles = [{**a,"study":study.annotate(a,seed["staticGk"])} for a in articles]
    uncertain = sum(1 for a in live["articles"] if not dated(a))
    for a in articles:
        month = dated(a)[:7]
        try: datetime.strptime(month,"%Y-%m")
        except ValueError: continue
        if month <= current:
            archive[month].append(a)
    target = ROOT/"site/monthly"; target.mkdir(exist_ok=True)
    init_fonts()
    manifest = []
    for month, rows in sorted(archive.items(), reverse=True):
        selected = choose(rows)
        qs = study_questions(selected)
        file = f"SEBI_Grade_A_{month}.pdf"
        make_pdf(target/file,month,selected,len(rows),uncertain,qs,stamp,month==current)
        counts = Counter(category(a) for a in selected)
        manifest.append({"month":month,"label":datetime.strptime(month,"%Y-%m").strftime("%B %Y"),"file":file,
                         "topics":len(selected),"questions":len(qs),"available":len(rows),"current":month==current,
                         "categories":{CATS[k]:v for k,v in counts.items()}})
        print(f"{month}: {len(selected)} selected / {len(rows)} dated, {len(qs)} questions, {(target/file).stat().st_size} bytes")
    (target/"index.json").write_text(json.dumps({"format":"SEBI_MONTHLY_V1","generatedAt":now.isoformat(),
                                                "undatedExcluded":uncertain,"months":manifest},ensure_ascii=False),encoding="utf-8")
    print(f"Generated {len(manifest)} monthly PDFs.")
if __name__ == "__main__":
    main()
