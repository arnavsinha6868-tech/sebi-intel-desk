#!/usr/bin/env python3
"""Collect official source links on a GitHub runner; no API keys or paid services."""
from __future__ import annotations

import argparse
import concurrent.futures
import datetime as dt
import email.utils
import hashlib
import html
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import urllib.parse as url
import urllib.request as req
import xml.etree.ElementTree as ET

import enrich

ROOT = Path(__file__).resolve().parents[1]
STATE = ROOT / "site/data/state.json"
CONFIG = json.loads((ROOT / "scripts/sources.json").read_text(encoding="utf-8"))
OFFICIAL = ("sebi.gov.in", "rbi.org.in", "pib.gov.in")
IST = dt.timezone(dt.timedelta(hours=5, minutes=30))
MAX_BYTES = 8_000_000

def now():
    return dt.datetime.now(IST)

def stamp():
    return now().isoformat(timespec="seconds")

def day():
    return now().date().isoformat()

def official(s):
    try:
        p = url.urlsplit(s)
        return p.scheme == "https" and not p.username and not p.password and p.port in (None,443) and any(
            p.hostname == d or (p.hostname or "").endswith("." + d) for d in OFFICIAL)
    except (ValueError, TypeError):
        return False

def link(raw, base):
    if not isinstance(raw, str) or not raw.strip():
        return ""
    s = url.urljoin(base,html.unescape(raw.strip()))
    if s.startswith("http://"):
        s = "https://" + s[7:]
    return s if official(s) else ""

def canon(s):
    p = url.urlsplit(s)
    host = (p.hostname or "").lower()
    for d in OFFICIAL:
        if host == d or host.endswith("." + d):
            host = d
            break
    if host=="pib.gov.in":
        prid=next((v for k,v in url.parse_qsl(p.query) if k.lower()=="prid" and v.isdigit()),None)
        if prid:return host+"/pressrelease?prid="+prid
    q = sorted((k.lower(),v) for k,v in url.parse_qsl(p.query) if not k.lower().startswith("utm_"))
    return host+p.path.lower().rstrip("/") + ("?"+url.urlencode(q) if q else "")

def text(s,limit=500):
    return re.sub(r"\s+"," ",html.unescape(str(s or ""))).strip()[:limit]

class TextParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts=[]
    def handle_data(self,data):
        self.parts.append(data)

def strip(s,limit=3000):
    p=TextParser();p.feed(str(s or ""));return text(" ".join(p.parts),limit)

def norm(s):
    return re.sub(r"[^\w]+"," ",str(s or "").casefold()).strip()

def parse_date(s):
    s=text(s,100)
    if not s:
        return None
    try:
        v=email.utils.parsedate_to_datetime(s)
        return (v.astimezone(IST) if v.tzinfo else v).date().isoformat()
    except (TypeError,ValueError,OverflowError):
        pass
    try:
        v=dt.datetime.fromisoformat(s.replace("Z","+00:00"))
        return (v.astimezone(IST) if v.tzinfo else v).date().isoformat()
    except (TypeError,ValueError,OverflowError):
        pass
    for fmt in ("%d-%b-%Y","%d-%B-%Y","%d %b %Y","%d %B %Y","%d/%m/%Y","%d.%m.%Y","%d-%m-%Y","%b %d, %Y","%B %d, %Y","%b %d %Y","%B %d %Y"):
        try:
            return dt.datetime.strptime(s,fmt).date().isoformat()
        except ValueError:
            pass
    return None

class OfficialRedirect(req.HTTPRedirectHandler):
    def redirect_request(self, r, fp, code, msg, headers, newurl):
        if not official(newurl):
            raise ValueError("Redirect outside official domains blocked")
        return super().redirect_request(r,fp,code,msg,headers,newurl)

def download(s):
    if not official(s):
        raise ValueError("Unofficial source URL")
    opener=req.build_opener(OfficialRedirect())
    r=req.Request(s,headers={"User-Agent":"SEBIStudyDesk/3.0 (educational official-feed reader)","Accept":"application/rss+xml,application/xml,text/xml,text/html,*/*"})
    with opener.open(r,timeout=18) as response:
        final=response.geturl()
        if not official(final):
            raise ValueError("Redirect outside approved domains")
        raw=response.read(MAX_BYTES+1)
        if len(raw)>MAX_BYTES:
            raise ValueError("Response too large")
        return raw,final

def classify(source,title,desc):
    t=(title+" "+desc).lower()
    if source.startswith("sebi"):
        return ("cat-sebi","Securities market regulation","MODERATE" if re.search(r"penalty|adjudication|settlement order|recovery certificate|attachment",title,re.I) else "VERY_HIGH")
    if source.startswith("rbi"):
        return ("cat-rbi-banking","Banking & financial awareness","MODERATE" if re.search(r"monetary penalty|cancellation of licen[cs]e|directions under section 35a",title,re.I) else "HIGH")
    if re.search(r"scheme|yojana|mission|योजना|अभियान",t):
        return "cat-schemes","Government schemes","HIGH"
    if re.search(r"report|index|ranking|survey|रिपोर्ट|सूचकांक",t):
        return "cat-reports","Reports and indices","HIGH"
    if re.search(r"finance|econom|budget|tax|gdp|inflation|investment|trade|export|import|pension|insurance|bank|securities|वित्त|बजट|बैंक|अर्थव्यवस्था",t):
        return "cat-economy","Economy & financial awareness","HIGH"
    if re.search(r"appointment|award|sports|space|science|technology|climate|summit|international|constitution|cabinet|पुरस्कार|खेल|विज्ञान|नियुक्ति|सम्मेलन",t):
        return "cat-general","General affairs","MODERATE"
    return "cat-general","General affairs · review relevance","LOW"

def article(title,u,pub,desc,src):
    if src["id"]=="pib":u=enrich.pib_english_url(u)
    c,sc,p=classify(src["id"],title,desc)
    return {
        "id":"gh_live_"+hashlib.sha256((canon(u)+"|"+("hi" if src["id"]=="pib_hi" else "en")).encode()).hexdigest()[:24],
        "h":title,"d":pub or day(),"published":pub,"u":u,"s":src["label"],"t":"OFFICIAL",
        "p":p,"c":c,"sc":sc,"sum":desc or "Official listing entry. Read the linked release for full details.",
        "rf":["Publication: "+pub if pub else "Publication date not supplied; discovery date displayed.",
              "Source entry automatically collected; verify all exam facts in the original release."],
        "kf":[],"ec":"Priority and category are heuristic. Confirm all dates, limits and statutory applicability from the official source.",
        "sgk":"","qt":"Official source update","auto":True,"l":"hi" if src["id"]=="pib_hi" else "en","fetched_at":stamp(),
    }

def xtag(e):
    return e.tag.split("}")[-1].lower()
def xvalue(e,*tags):
    for ch in e:
        if xtag(ch) in tags:
            return "".join(ch.itertext()).strip()
    return ""

def parse_feed(raw,src,base):
    # Refuse untrusted DTDs/entity declarations; feeds do not need them.
    if re.search(br"<!\s*(?:DOCTYPE|ENTITY)\b",raw,re.I):
        raise ValueError("Unexpected XML doctype/entity declaration")
    root=ET.fromstring(raw)
    if xtag(root) not in ("rss","rdf","feed"):
        raise ValueError("Expected RSS or Atom feed")
    nodes=[e for e in root.iter() if xtag(e) in ("item","entry")]
    if not nodes:
        raise ValueError("No RSS entries found")
    out=[]
    for e in nodes:
        title=strip(xvalue(e,"title"),500)
        href=xvalue(e,"link") or next((x.get("href","") for x in e if xtag(x)=="link" and x.get("rel","alternate")=="alternate"),"")
        u=link(href,base)
        if not u or not title:
            continue
        pub=parse_date(xvalue(e,"pubdate","published","date","updated"))
        description=strip(xvalue(e,"description","summary","content"))
        words=description.split()
        excerpt=" ".join(words[:25])
        desc="Official feed excerpt: "+excerpt+("…" if len(words)>25 else "") if excerpt and norm(excerpt)!=norm(title) else ""
        out.append(article(title,u,pub,desc,src))
    if not out:
        raise ValueError("No readable official links in feed")
    return "articles",out,len(nodes)

class Rows(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.rows=[];self.row=None;self.anchor=None
    def handle_starttag(self,tag,attrs):
        attrs=dict(attrs)
        if tag=="tr":
            self.row={"text":[],"links":[]}
        if tag=="a" and self.row is not None:
            self.anchor=[attrs.get("href",""),[],attrs.get("title","")]
    def handle_data(self,data):
        if self.row is not None:self.row["text"].append(data)
        if self.anchor is not None:self.anchor[1].append(data)
    def handle_endtag(self,tag):
        if tag=="a" and self.anchor is not None:
            if self.row is not None:self.row["links"].append((self.anchor[0],text(" ".join(self.anchor[1]),500) or text(self.anchor[2],500)))
            self.anchor=None
        if tag=="tr" and self.row is not None:
            self.rows.append(self.row);self.row=None;self.anchor=None

DATE_PAT=re.compile(r"\b(?:[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4}|\d{1,2}[- /][A-Za-z]{3,9}[- /]\d{4}|\d{1,2}[.\/-]\d{1,2}[.\/-]\d{4})\b")
GRADE_A=re.compile(r"grade\s*['’\"]?\s*a\b|gr\s*[-–]?\s*a\b|assistant\s+manager",re.I)

def parse_rows(raw,src,base,career=False):
    p=Rows()
    p.feed(raw.decode("utf-8",errors="replace"))
    recognized=0;out=[];last_date=None
    for row in p.rows:
        row_text=text(" ".join(row["text"]),2000)
        m=DATE_PAT.search(row_text)
        row_date=parse_date(m.group()) if m else None
        if row_date:
            last_date=row_date
        for href,title in row["links"]:
            u=link(href,base)
            if not u or len(title)<12 or re.match(r"^[\d.,\s]+$|^\d+\s*(?:kb|mb)|^download|^click here",title,re.I):
                continue
            parsed=url.urlsplit(u)
            if career:
                if not re.search(r"careerId=|careerfiles/",u,re.I):
                    continue
                recognized+=1
                if not GRADE_A.search(title) or (row_date and row_date<"2024-01-01"):
                    continue
                cyc=re.search(r"\b20\d\d\b",title)
                out.append({"id":"gh_rec_"+hashlib.sha256(canon(u).encode()).hexdigest()[:24],
                    "title":title,"publication_date":row_date or day(),"published":row_date,"cycle_year":int(cyc.group()) if cyc else None,
                    "notification_type":"OFFICIAL_LISTING","application_start":None,"application_end":None,"phase1_date":None,"phase2_date":None,
                    "total_vacancies":None,"is_confirmed":0,
                    "highlights_json":json.dumps(["Automatic official Grade A listing. Read the linked notice to confirm dates, eligibility, vacancies and results.",
                    "Publication date: "+row_date if row_date else "Publication date unavailable; discovery date displayed."]),
                    "official_url":u,"document_url":None,"auto":True,"fetched_at":stamp()})
            else:
                if src["id"].startswith("sebi"):
                    allowed=re.search(r"/(?:legal|media|media-and-notifications)/[^/]+/[^/]+/.+\.html$|/sebi_data/(?:attachdocs|commondocs)/.+\.pdf$",parsed.path,re.I)
                else:
                    allowed=re.search(r"BS_PressReleaseDisplay\.aspx|NotificationUser\.aspx|BS_ViewMasDirections\.aspx",parsed.path,re.I) and bool(parsed.query)
                if not allowed:
                    continue
                recognized+=1
                out.append(article(title,u,row_date or last_date,"Official listing entry. Open the source for the full circular or release.",src))
    if not recognized:
        raise ValueError("No expected official document links found; source layout may have changed")
    return ("recruitment" if career else "articles"),out,recognized

def parse_pib_listing(raw,src,base):
    # The official monthly list groups releases by ministry. Select recent
    # releases across all ministries, rather than taking the first ministry.
    doc=enrich.lh.fromstring(raw)
    out=[];seen=set();cutoff=(now().date()-dt.timedelta(days=3)).isoformat()
    for a in doc.xpath('//a[@href]'):
        u=link(a.get("href"),base);title=text(a.text_content())
        if not u or len(title)<15 or not re.search(r"(?:PressReleseDetail|PressReleaseDetail|PressReleasePage)\.aspx",u,re.I) or not re.search(r"[?&]PRID=\d+",u,re.I):continue
        li=next(iter(a.iterancestors("li")),None)
        if li is None:continue
        rowtext=text(li.text_content(),1000)
        m=re.search(r"Posted on:\s*("+enrich.DATE+r")",rowtext,re.I)
        pub=parse_date(m.group(1)) if m else None
        if not pub or pub<cutoff or canon(u) in seen:continue
        seen.add(canon(u))
        out.append(article(title,u,pub,"",src))
    if not out:raise ValueError("No recent dated releases in official PIB listing")
    order={"VERY_HIGH":3,"HIGH":2,"MODERATE":1,"LOW":0}
    out.sort(key=lambda a:(a["d"],order.get(a["p"],0)),reverse=True)
    return "articles",out[:35],len(out)

def collect(src):
    attempts=[{"url":src["url"],"type":src["type"]}]+src.get("alternates",[])
    errors=[]
    for candidate in attempts:
        try:
            raw,final=download(candidate["url"])
            kind,records,examined=parse_feed(raw,src,final) if candidate["type"]=="rss" else parse_pib_listing(raw,src,final) if candidate["type"]=="pib_listing" else parse_rows(raw,src,final,candidate["type"]=="career")
            return {"ok":True,"kind":kind,"records":records,"examined":examined,"method":candidate["type"],"url":final}
        except Exception as exc:
            errors.append(f"{candidate['url']}: {type(exc).__name__}: {str(exc)[:180]}")
    return {"ok":False,"error":" | ".join(errors)[:600]}

def seed_data():
    text_=(ROOT/"site/index.html").read_text(encoding="utf-8")
    return json.loads(re.search(r"window\.__SEBI_DATA__\s*=\s*(\{[^\n]+\});",text_).group(1))

def record_key(x,kind):
    return canon(x["u"])+("|hi" if x.get("l")=="hi" else "|en") if kind=="articles" else canon(x["official_url"])

def record_title(x,kind):
    return norm(x.get("h") if kind=="articles" else x.get("title"))

def merge(state,seed,kind,records):
    keys={record_key(x,kind) for x in seed[kind]+state[kind] if x.get("u" if kind=="articles" else "official_url")}
    titles={record_title(x,kind) for x in seed[kind]+state[kind]}
    existing={record_key(x,kind):x for x in state[kind]}
    n=0
    for record in records:
        k=record_key(record,kind);t=record_title(record,kind)
        if k in existing and kind=="articles":
            # A listing may provide a reliable date missing from RSS. Preserve IDs and existing enriched facts.
            old=existing[k]
            if record.get("published") and not old.get("published"):
                old["published"]=record["published"];old["d"]=record["published"]
                if old.get("detail_status")=="enriched":
                    old["rf"]=[f if not f.startswith("Source: ") else "Source: "+old["s"]+" · Published "+old["published"] for f in old["rf"]]
            continue
        if k in keys or t in titles:continue
        keys.add(k);titles.add(t);state[kind].append(record);existing[k]=record;n+=1
    return n

def enrich_record(record):
    try:
        body,pub,detail_url,method=enrich.fetch_detail(record,download,parse_date,link)
        updated=enrich.extract_facts(record,body,pub,detail_url,method)
    except Exception as exc:
        updated=enrich.extract_facts(record,"",record.get("published"))
        updated["detail_error"]=f"{type(exc).__name__}: {str(exc)[:180]}"
    if record.get("detail_status")=="enriched" and updated.get("detail_status")!="enriched":
        # Keep earlier extracted material if source has temporarily become unreadable.
        # Remove ungrounded old currency artifacts from the previous pattern instead of trusting them.
        updated=enrich.extract_facts(record,"",record.get("published"))
    updated["detail_attempted_at"]=stamp()
    return updated

def enrich_articles(state, limit=105):
    # Backfill existing headline-only entries as well as newly fetched articles.
    # Enriched cards keep their IDs, so locally saved study progress stays intact.
    cutoff=(now()-dt.timedelta(hours=20)).isoformat(timespec="seconds")
    candidates=[a for a in state["articles"] if a.get("detail_version")!=3 or (a.get("detail_status")!="enriched" and a.get("detail_attempted_at", "")<cutoff)]
    candidates.sort(key=lambda a:(not bool(a.get("detail_attempted_at")),a.get("d","")),reverse=True)
    candidates=candidates[:limit]
    if not candidates:return
    updates={}
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        for record in pool.map(enrich_record,candidates):
            updates[record["id"]]=record
    state["articles"]=[updates.get(a["id"],a) for a in state["articles"]]
    print(f"Detailed cards: {sum(a.get('detail_status')=='enriched' for a in updates.values())}/{len(updates)} processed; {sum(a.get('detail_status')=='headline_only' for a in updates.values())} remain headline-only.")


def load_state(path):
    if path.exists():
        # Never silently overwrite corrupt historical data.
        obj=json.loads(path.read_text(encoding="utf-8"))
        if not isinstance(obj,dict) or obj.get("format")!="SEBI_GITHUB_DATA_V1" or not isinstance(obj.get("articles"),list) or not isinstance(obj.get("recruitment"),list) or not isinstance(obj.get("sources"),dict):
            raise ValueError("Invalid historical state; refusing to overwrite")
        return obj
    return {"format":"SEBI_GITHUB_DATA_V1","articles":[],"recruitment":[],"sources":{},"generatedAt":None,"lastRun":None}

def write_state(state,path):
    path.parent.mkdir(parents=True,exist_ok=True)
    tmp=path.with_suffix(".tmp")
    tmp.write_text(json.dumps(state,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8")
    tmp.replace(path)

def hindi_pib(record):
    source=str(record.get("s",""))
    is_pib="pib" in source.lower() or "pib.gov.in" in str(record.get("u","")).lower()
    return is_pib and ("hindi" in source.lower() or record.get("l")=="hi" or bool(re.search(r"[\u0900-\u097f]",str(record.get("h","")))))

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--mode",choices=["all","current","careers"],default="all")
    parser.add_argument("--state",type=Path,default=STATE)
    args=parser.parse_args()
    state=load_state(args.state);seed=seed_data()
    state["articles"]=[a for a in state["articles"] if not hindi_pib(a)]
    state["sources"].pop("pib_hi",None)
    for a in state["articles"]:
        if a.get("s")=="PIB English RSS":a["u"]=enrich.pib_english_url(a["u"])
    selected=[s for s in CONFIG if args.mode=="all" or (args.mode=="careers")== (s["type"]=="career")]
    start=stamp()
    results={}
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
        futures={pool.submit(collect,s):s for s in selected}
        for f in concurrent.futures.as_completed(futures):
            src=futures[f];r=f.result();m=state["sources"].setdefault(src["id"],{})
            m.update({"id":src["id"],"label":src["label"],"url":src["url"],"lastAttempt":start})
            if r["ok"]:
                added=merge(state,seed,r["kind"],[a for a in r["records"] if not hindi_pib(a)] if r["kind"]=="articles" else r["records"])
                m.update(lastSuccess=stamp(),lastError=None,newCount=added,examined=r["examined"],method=r["method"],actualUrl=r["url"])
                print(f'{src["id"]}: {added} new / {r["examined"]} examined')
            else:
                m.update(lastError=r["error"],newCount=0)
                print(f'::warning title={src["id"]} source failed::{r["error"]}')
            results[src["id"]]=r["ok"]
    if args.mode != "careers":
        enrich_articles(state)
    for kind,date_field in (("articles","d"),("recruitment","publication_date")):
        state[kind].sort(key=lambda x:x.get(date_field,""),reverse=True)
    state["generatedAt"]=stamp()
    state["lastRun"]={"mode":args.mode,"startedAt":start,"successfulSources":sum(results.values()),"attemptedSources":len(results)}
    write_state(state,args.state)
    # Report source failures without deleting data or preventing publishing of the last good state.
    print(f"Stored {len(state['articles'])} new source entries and {len(state['recruitment'])} recruitment listings in total.")
if __name__=="__main__":
    main()
