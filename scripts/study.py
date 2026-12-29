"""Shared article study-notes engine. Offline, deterministic, no paid model.
Topic explanations are original study notes; underlying source URLs remain in
the article data for internal provenance and verification, not in the study UI.
"""
from __future__ import annotations
import json
import pyq_rank
import re
from collections import Counter
from pathlib import Path
from urllib.parse import urlsplit, parse_qs

ROOT = Path(__file__).resolve().parents[1]
CATEGORIES = {"cat-sebi":"SEBI & Capital Markets", "cat-rbi-banking":"RBI, Banking & Financial Products",
              "cat-economy":"Economy & Taxation", "cat-schemes":"Government Schemes",
              "cat-reports":"Reports & Indices", "cat-general":"General Affairs"}
GENERIC = {"sebi-act","rbi","sebi-market","general-policy","gen-foreign","gen-polity","gen-public","gen-science"}
# Section numbers must be linked to the correct Act, not merely matched numerically.
BR_IDS = {"br35a","br56","br47a","br46","br36"}
SEBI_SECTION_IDS = {"sebi-11","sebi-11b","sebi-11c","sebi-15t","sebi-15z","sebi-28a","sebi-24","sebi-12"}
OTHER_LEGAL_IDS = {"companies-212","companies-2-87","companies-8","companies-2-78","sebi-reit-exit","sebi-invit-exit","digilocker-9a","sebi-settle25","tax-285ba","sebi-dt9c"}
DATE = r"(?:\d{1,2}\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+20\d{2}|(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2},?\s+20\d{2})"
AMOUNT = r"(?:₹\s*|Rs\.?\s*|INR\s*)\d[\d,]*(?:\.\d+)?(?:\s*(?:crores?|lakhs?|million|billion))?"
ROUTINE = re.compile(r"\b(?:appeal no\b|recovery certificate|remittance|attachment|release order|completion order|adjudication order|settlement order|monetary penalty|extension of period|conviction by the special court|money market operations as on)\b",re.I)
NOISE = re.compile(r"\b(?:stocks? to buy|stock picks|makes (?:stellar|strong|weak|muted|market) debut|lists at .*premium|lists at .*discount|should (?:you|investors) (?:buy|sell|book)|share price|stock price|market prediction|brokerage.?s? .*target|target prices|stock tanks|stock down|shares? (?:slip|crash|rally|jump|rise|fall|spike)|shares? up|52.week (?:high|low)|own any|own them|daily market|\b200.dmas?\b|\bvwap\b|\brsi\b)\b",re.I)
def clean(s):
    return re.sub(r"\s+"," ",str(s or "").replace("\u200b","")).strip()
def redact(s):
    return re.sub(r"\b[A-Z]{5}\d{4}[A-Z]\b","[identifier omitted]",clean(s))
def normalized(s):
    return re.sub(r"[^\w]+"," ",clean(s).casefold()).strip()
def rules():
    output=[]
    for line in (ROOT/"scripts/study_topics.tsv").read_text(encoding="utf-8").splitlines():
        if not line or line.startswith("#"): continue
        key,cat,pattern,title,meaning,exam=line.split("\t")
        output.append({"id":key,"cat":cat,"pattern":re.compile(pattern,re.I),"title":title,"meaning":meaning,"exam":exam})
    assert len({r["id"] for r in output})==len(output)
    return output
RULES=rules()

def institution(a):
    src=clean(a.get("s")).lower(); host=(urlsplit(a.get("u","")).hostname or "").lower()
    if "sebi" in src or host=="sebi.gov.in" or host.endswith(".sebi.gov.in"): return "sebi"
    if re.match(r"(?:rbi|reserve bank)",src) or host=="rbi.org.in" or host.endswith(".rbi.org.in"):return "rbi"
    return ""

def extract_news(record, body):
    """Extract specifically scoped facts while the full official release is readable.
    Avoid isolated years and numbers. Preserve exact dates and amount only with context."""
    title=clean(record.get("h"))
    b=redact(body)
    if not b or len(b)<60:return ""
    if re.search(r"extension of period|extend(?:s|ed|ing)? .*directive",title,re.I) and re.search(r"section\s*35\s*a",title,re.I):
        ext=re.search(rf"extend(?:s|ed)?\s+(?:the\s+)?(?:period\s+of\s+operation\s+of\s+the\s+)?(?:directive|directions?)\s+for\s+a\s+further\s+period\s+of\s+(\d+|one|two|three|four|five|six|nine|twelve)\s+(months?|days?)\s+from\s+(?:close of business\s+on\s+)?({DATE})\s*,?\s*to\s+(?:close of business\s+on\s+)?({DATE})",b,re.I)
        if ext:
            number=ext.group(1).lstrip("0") or "0"
            return f"RBI extended the existing directions for {number} {ext.group(2).lower()}, from {ext.group(3)} to {ext.group(4)}, subject to review. Extension does not establish that the bank's financial position has improved."
    if re.search(r"monetary penalty|imposition of penalty",title,re.I):
        m=re.search(rf"(?:monetary\s+penalty|penalty)\s+(?:of|amounting\s+to)\s*({AMOUNT})",b,re.I)
        if m:
            return f"RBI imposed a monetary penalty of {m.group(1)} for the regulatory non-compliance described in the release. The penalty is a supervisory enforcement action, not a ruling on individual customer transactions." if institution(record)=="rbi" else f"The order concerns a monetary penalty of {m.group(1)}. The amount applies to this particular proceeding, not a general statutory limit."
    if re.search(r"index of industrial production|\biip\b",title,re.I):
        m=re.search(r"\b(?:growth|rose|grew|increased)\s+(?:rate\s+)?(?:of|by|at)\s+(\d+(?:\.\d+)?)\s*(?:%|per cent)",title,re.I)
        if m:return f"The reported IIP growth rate is {m.group(1)}%. IIP measures changes in industrial production, not changes in prices."
    return ""

def match_topics(a, static):
    h=redact(a.get("h")); su=redact(a.get("sum")); ev=redact(a.get("study_evidence"))
    inst=institution(a)
    # Restrict matching to headline and supplied actual brief, never previous inaccurate static tags, random figures or source metadata.
    summary=su[:900]
    combined=h+" "+summary+" "+ev
    br_context=bool(re.search(r"banking regulation act|section\s*35\s*a",combined,re.I)) and (inst=="rbi" or "banking regulation act" in combined.lower())
    sebi_context=inst=="sebi" or bool(re.search(r"\bsebi act\b|securities and exchange board of india act",combined,re.I))
    rbi_act_context=inst=="rbi" or bool(re.search(r"\brbi act\b|reserve bank of india act",combined,re.I))
    if inst=="rbi" and re.search(r"\bmoney market operations as on\b",h,re.I):
        return [next(x for x in RULES if x["id"]=="rbi-money-market")]
    items=[]
    for r in RULES:
        k=r["id"]
        if k in BR_IDS and not (br_context or (k=="br36" and inst=="rbi" and r["pattern"].search(h))):continue
        if k=="companies-212" and not re.search(r"companies act|serious fraud investigation office|\bsfio\b",combined,re.I):continue
        if k in {"companies-8","companies-2-78"} and not re.search(r"companies act|\bnpci\b",combined,re.I):continue
        if k=="digilocker-9a" and not re.search(r"digi.?locker|digital locker",combined,re.I):continue
        if k=="sebi-settle25" and not re.search(r"settlement",combined,re.I):continue
        if k=="sebi-dt9c" and not re.search(r"debenture trustee",combined,re.I):continue
        if k=="tax-285ba" and not re.search(r"income.tax|fatca|reportable account",combined,re.I):continue
        if k=="companies-2-87" and not re.search(r"companies act|subsidiaries? of market infrastructure",combined,re.I):continue
        if k=="sebi-reit-exit" and not re.search(r"\breits?\b",h,re.I):continue
        if k=="sebi-invit-exit" and not re.search(r"\binvits?\b",h,re.I):continue
        if k in SEBI_SECTION_IDS and not sebi_context:continue
        if k.startswith("rbi-45") and not rbi_act_context:continue
        if k=="rbi-penalty" and inst!="rbi":continue
        if k=="sebi-act" and not sebi_context:continue
        if k=="rbi" and not (inst=="rbi" or r["pattern"].search(h)):continue
        on_title=bool(r["pattern"].search(h))
        on_summary=bool(r["pattern"].search(summary+" "+ev))
        if not on_title and not on_summary:continue
        score=(12 if on_title else 5)
        if k in BR_IDS or k in SEBI_SECTION_IDS or k.startswith("rbi-45") or k in OTHER_LEGAL_IDS: score+=12
        if k in GENERIC: score-=7
        if k in {"sebi-ipo","sebi-reit","sebi-invit","rbi-arc","gen-ip","gen-tm","gen-gi","gen-design","rbi-mpc","rbi-cic","econ-iip","gov-jal","gov-naps","gov-namaste","gov-prashad","gov-nagar","gov-library"}:score+=3
        if inst and r["cat"]==("cat-sebi" if inst=="sebi" else "cat-rbi-banking"):score+=2
        items.append((score,r))
    items.sort(key=lambda z:-z[0])
    # Exact section explanations are always included. Then choose meaningful, non-duplicative context.
    best=[]
    for score,r in items:
        k=r["id"]
        if len(best)>=4:break
        if k in GENERIC and best:continue
        if k=="bra" and any(x["id"] in BR_IDS for x in best):continue
        if k=="rbi-coop" and any(x["id"]=="br56" for x in best):continue
        if k=="gen-ports" and inst and not r["pattern"].search(h):continue
        if k=="sebi-settle" and any(x["id"]=="sebi-28a" for x in best):continue
        if k=="gen-ip" and any(x["id"] in {"gen-tm","gen-gi","gen-design"} for x in best):continue
        if k=="rbi-nbfc" and any(x["id"]=="rbi-arc" for x in best) and not re.search(r"nbfc|non.banking",h,re.I):continue
        if score<5 and best:continue
        best.append(r)
    if not best:
        # Prefer an exact static library topic in the headline, not the old assigned category.
        for x in static:
            t=clean(x.get("t"))
            if len(t)<4 or not re.search(r"(?<!\w)"+re.escape(t)+r"(?!\w)",h,re.I) or x.get("dyn"):continue
            f=clean(x.get("f"))
            if not f:continue
            best.append({"id":"lib-"+x["id"],"cat":"cat-general","title":t,"meaning":f.rstrip(".")+".",
                         "exam":"For the examination, distinguish this specific concept from similarly named institutions or terms."})
            break
    if not best and inst:
        key="sebi-act" if inst=="sebi" else "rbi"
        best=[next(x for x in RULES if x["id"]==key)]
    return best

def news_brief(a):
    h=redact(a.get("h")); s=redact(a.get("sum")); e=redact(a.get("study_evidence"))
    u=a.get("u","")
    # Reviewed case-specific correction grounded in RBI press release 64262, 28 Dec 2026.
    prid=parse_qs(urlsplit(u).query)
    if institution(a)=="rbi" and (prid.get("prid")==["64262"] or (a.get("d")=="2026-12-28" and "innovative co-operative urban bank" in h.lower() and "extension of period" in h.lower())):
        return "RBI extended the existing restrictions on Innovative Co-operative Urban Bank, New Delhi, by three months, from 4 January to 4 April 2027, subject to review. The earlier directions remain in force; extension does not mean RBI is satisfied with the bank's financial position."
    if "npci operates upi" in h.lower():
        return "NPCI was incorporated in 2008 as a not-for-profit company under the then Companies Act framework. It operates retail payment systems including UPI, IMPS and RuPay. The current equivalent not-for-profit company framework is Section 8 of the Companies Act, 2013."
    if institution(a)=="rbi" and re.search(r"\bmoney market operations as on\b",h,re.I):
        return "RBI published its routine money-market operations update for the observation date in the headline. Focus on the types of short-term funding and the meaning of money-market rates; a daily operational report is not a monetary policy decision."
    if e:return e
    if "key decisions taken in the sebi board meeting dated 22nd december, 2026" in h.lower():
        return "At its 216th meeting on 22 December 2026, SEBI approved amendments to the ICDR Regulations, 2018 to revise the SME IPO framework. The objective is to improve access to capital and market liquidity while retaining investor safeguards. Board approval and the effective date of notified regulations are distinct."
    if re.search(r"review of framework related to exit offer in case of change in sponsor for reits",h,re.I) and a.get("d","")=="2026-12-03":
        return "SEBI revised the exit-offer process for certain REIT sponsor changes and acquisitions. Dissenting unit-holders eligible for the applicable exit option must have voted against the relevant resolution; the process and timelines were revised."
    if "review of threshold for unitholder approval for conversion of private listed invit" in h.lower() and a.get("d","")=="2026-12-03":
        return "SEBI changed the approval threshold for converting a private listed InvIT into a public InvIT: at least 75% of votes cast must support the resolution, rather than 75% of all outstanding units. It also revised exit offers in prescribed sponsor-change or acquisition situations."
    if "technology governance framework of subsidiaries of market infrastructure" in h.lower():
        return "SEBI issued a technology-governance framework for subsidiaries of market infrastructure institutions. The circular refers to the Companies Act definition of subsidiary; its stated commencement date is 1 April 2027."
    if "funds allocation and utilisation under ksvy" in h.lower():
        return "The Ministry of Culture reported that the revised allocation for FY 2025–26 was enhanced by ₹176.50 crore to clear liabilities under KSVY. The budget estimate for FY 2026–27 was ₹150 crore; actual releases follow scheme guidelines."
    if re.search(r"appeal no\b",h,re.I):
        return "A case-specific appeal was listed. An appeal filing is not a decision on the merits; focus on SAT's jurisdiction and the statutory appeal route."
    if re.search(r"recovery certificate|remittance|release order|completion order|attachment",h,re.I) and institution(a)=="sebi":
        return "SEBI published a case-specific recovery-related entry. This is part of enforcement against an identified party, not a new general rule for securities markets."

    # Preserve usable actual article summaries, not duplicate headline-only or disconnected figure lists.
    s=re.sub(r"^(?:Official (?:feed excerpt|update|headline)|Desk brief)\s*:\s*","",s,flags=re.I)
    s=re.split(r"\s+(?:Verify primary figures|Automatically extracted facts|Source details are not available|Key figures noted|Source:|Read the linked release|Terms:)"," "+s,maxsplit=1,flags=re.I)[0].strip()
    if normalized(s)==normalized(h) or not s or re.match(r"official (?:listing|feed) entry",s,re.I):
        return ""
    # Seed and auto summaries sometimes begin by parroting the headline. The rest is often just a snippet.
    if s.lower().startswith(h.lower().rstrip(".")):
        s=s[len(h.rstrip(".")):].lstrip(". :–-")
    s=re.sub(r"^Official excerpt:\s*","",s,flags=re.I)
    if re.match(r"^(?:Statutory framework mentioned|Legal references|Financial quantities mentioned|Time periods mentioned)[^.!?]*",s,re.I):
        # Use specific grounded facts rather than mixed numeric mentions.
        s=re.sub(r"(?:Statutory framework mentioned|Financial quantities mentioned include|Time periods mentioned in the document include|Legal references):?\s*[^.!?]*(?:[.!?]|$)","",s,flags=re.I).strip()
        s=re.sub(r"^Official excerpt:\s*","",s,flags=re.I)
    if institution(a)=="rbi" and re.search(r"monetary penalty",h,re.I):
        m=re.search(rf"(?:monetary\s+penalty|penalty)\s+(?:of|amounting\s+to)\s*({AMOUNT})",s,re.I)
        if m:return f"RBI imposed a monetary penalty of {m.group(1)} in this particular matter for non-compliance with regulatory requirements."
    if "Official excerpt:" in s:
        prefix,excerpt=s.split("Official excerpt:",1)
        useful=re.search(r"(?:effective date|commencement/effective date):\s*([^.!?]+)",prefix,re.I)
        s=("Effective date stated: "+useful.group(1).strip()+". " if useful else "")+excerpt.strip()
    # Remove table headings and a stranded raw-number prefix.
    s=re.split(r"\b(?:as per the following details|Sr No|table below)\b",s,maxsplit=1,flags=re.I)[0].rstrip(" :;")
    if re.match(r"^\d+(?:\.\d+)?\s*(?:crore|lakh|%)",s,re.I):return ""
    if not s or normalized(s)==normalized(h) or len(s.split())<7:return ""
    # Don't present an obviously clipped source sentence as a full fact: retain explicitly marked brief only if usable.
    if len(s)>420:s=s[:420].rsplit(" ",1)[0]+"…"
    return s

def annotate(a, static, pyqs=None):
    h=redact(a.get("h"))
    inst=institution(a)
    selected=match_topics(a,static)
    if "key decisions taken in the sebi board meeting dated 22nd december, 2026" in h.lower():
        selected=[next(x for x in RULES if x["id"]=="sebi-ipo"),next(x for x in RULES if x["id"]=="sebi-act")]
    if inst:cat="cat-sebi" if inst=="sebi" else "cat-rbi-banking"
    else:
        cat=selected[0]["cat"] if selected else (a.get("c") if a.get("c") in CATEGORIES else "cat-general")
        if selected and re.search(r"\b(?:scheme|yojana|mission)\b",h,re.I) and any(x["cat"]=="cat-schemes" for x in selected):cat="cat-schemes"
    prio=a.get("p","MODERATE")
    if prio not in ("VERY_HIGH","HIGH","MODERATE","LOW"):prio="MODERATE"
    if NOISE.search(h) and not re.search(r"circular|regulations?|directions?|budget|monetary policy",h,re.I):prio="LOW"
    elif ROUTINE.search(h):prio="MODERATE"
    elif re.search(r"\b(?:board meeting|master circular|monetary policy|union budget|economic survey|regulations?|amendment directions)\b",h,re.I) and inst:prio="VERY_HIGH"
    notes=[{k:x[k] for k in ("id","title","meaning","exam")} for x in selected]
    legal=any(x["id"] in BR_IDS|SEBI_SECTION_IDS or x["id"].startswith("rbi-45") or x["id"] in OTHER_LEGAL_IDS for x in selected)
    # Do not attach a made-up definition to an unmapped novel legal reference.
    brief=news_brief(a)
    ref_text=h+" "+brief
    # Match actual cited sections/regulations rather than unrelated years/identifiers.
    specific_sections=re.findall(r"\b(?:section|regulation|rule)\s+\d+[A-Za-z]*(?:\s*\([0-9A-Za-z]+\))*",ref_text,re.I)
    known_ids={x["id"] for x in selected}
    resolved={"br35a":"35a","br56":"56","br46":"46","br47a":"47a","br36":"36",
              "sebi-11":"11","sebi-11b":"11b","sebi-11c":"11c","sebi-15t":"15t","sebi-15z":"15z",
              "sebi-28a":"28a","sebi-24":"24","sebi-12":"12","rbi-45zl":"45zl","rbi-45zb":"45zb",
              "companies-212":"212","companies-2-87":"2","sebi-reit-exit":"22","sebi-invit-exit":"22","companies-8":"8","companies-2-78":"2","digilocker-9a":"9a","sebi-settle25":"25","tax-285ba":"285ba","sebi-dt9c":"9c"}
    covered={resolved[k] for k in known_ids if k in resolved}
    unresolved=[]
    for r in specific_sections:
        num=re.search(r"\d+[A-Za-z]*",r).group(0).lower()
        if num not in covered:unresolved.append(r)
    if unresolved:
        notes.append({"id":"unmapped-provision","title":"Provision requiring verification",
                        "meaning":"This update refers to "+", ".join(dict.fromkeys(unresolved))+". Its exact scope has not yet been mapped to a verified explanatory note.",
                        "exam":"Do not infer the provision's meaning from its number; section numbers can refer to different laws."})
    card={"headline":h,"brief":brief,"category":cat,"categoryLabel":CATEGORIES[cat],"priority":prio,
            "questionType":"Legal provision" if legal else "Institution / concept" if notes else "Current affair",
            "notes":notes,"coverage":"mapped" if selected else "pending"}
    card["pyqRank"]=pyq_rank.rank(a,card,pyqs)
    return card
def seed_live():
    html=(ROOT/"site/index.html").read_text(encoding="utf-8")
    m=re.search(r"window\.__SEBI_DATA__\s*=\s*(\{[^\n]+\});",html)
    if not m:raise RuntimeError("Embedded dataset missing")
    return json.loads(m[1]),json.loads((ROOT/"site/data/state.json").read_text(encoding="utf-8"))
def main():
    seed,live=seed_live()
    entries={}
    for a in seed["articles"]+live["articles"]:
        if isinstance(a,dict) and a.get("id") and a.get("h"):
            entries[a["id"]]=annotate(a,seed["staticGk"],seed["pyqs"])
    result={"format":"SEBI_STUDY_V1","articles":entries}
    file=ROOT/"site/data/study.json"
    data=json.dumps(result,ensure_ascii=False,separators=(",",":"))
    file.write_text(data,encoding="utf-8")
    # The initial HTML render and scheduled poll both use the same generated annotations.
    (ROOT/"site/data/study.js").write_text("window.__SEBI_STUDY__="+data.replace("</","<\\/")+";\n",encoding="utf-8")
    mapped=sum(v["coverage"]=="mapped" for v in entries.values())
    print(f"Study cards: {mapped}/{len(entries)} mapped; {len(entries)-mapped} await topic-specific notes.")
    for a in seed["articles"]+live["articles"]:
        if entries.get(a.get("id"),{}).get("coverage")=="pending":print("Unmapped:",redact(a["h"]))
if __name__=="__main__":main()
