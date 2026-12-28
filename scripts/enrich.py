"""Produce compact, source-grounded exam cards. No API keys or AI service.

Only extract public official documents. Do not treat a number as a limit, or
an order date as its publication date, unless the source says so. Automated
cards remain marked unreviewed.
"""
from __future__ import annotations

import io
import re
import urllib.parse as url
import study
from lxml import html as lh
from pypdf import PdfReader

MONTH = r'(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)'
DATE = rf'(?:{MONTH}\s+\d{{1,2}},?\s+20\d{{2}}|\d{{1,2}}[- /]{MONTH}[- /]20\d{{2}}|\d{{1,2}}[./-]\d{{1,2}}[./-]20\d{{2}}|20\d{{2}}-\d{{2}}-\d{{2}})'
NUM = r'\d[\d,]*(?:\.\d+)?'
AMOUNT = rf'(?<![\w])(?:₹\s*|Rs\.?\s*|INR\s*|US\$\s*|USD\s*|\$\s*){NUM}(?:\s*(?:lakh\s+crore|crores?|lakhs?|million|billion|trillion|thousand|hundred))?'
PERCENT = rf'(?<![\w.]){NUM}\s*(?:%|per\s*cent|percent|basis\s+points?|bps)'
PERIOD = rf'{NUM}\s*(?:working\s+days?|business\s+days?|calendar\s+days?|days?|months?|years?|hours?)\b'
SECTION = r'(?:section|regulation|rule|clause)\s+\d+[A-Za-z]?(?:\s*\([\da-z]+\))*'
ACT = r'\b(?:SEBI Act|Securities and Exchange Board of India Act|Reserve Bank of India Act|RBI Act|Banking Regulation Act|Companies Act|Securities Contracts\s*\(Regulation\) Act|Depositories Act|Foreign Exchange Management Act|Payment and Settlement Systems Act|Insolvency and Bankruptcy Code|Prevention of Money Laundering Act)(?:,?\s*\d{4})?'
TERM = {
    'SEBI':'Securities and Exchange Board of India', 'RBI':'Reserve Bank of India', 'IPO':'Initial Public Offering',
    'FPO':'Follow-on Public Offer', 'ICDR':'Issue of Capital and Disclosure Requirements',
    'LODR':'Listing Obligations and Disclosure Requirements', 'MII':'Market Infrastructure Institution',
    'MIIs':'Market Infrastructure Institutions', 'KYC':'Know Your Customer', 'AML':'Anti-Money Laundering',
    'NPA':'Non-Performing Asset', 'NBFC':'Non-Banking Financial Company', 'CRR':'Cash Reserve Ratio',
    'SLR':'Statutory Liquidity Ratio', 'MPC':'Monetary Policy Committee', 'UPI':'Unified Payments Interface',
    'NABARD':'National Bank for Agriculture and Rural Development', 'GDP':'Gross Domestic Product',
    'CPI':'Consumer Price Index', 'FPI':'Foreign Portfolio Investor', 'FEMA':'Foreign Exchange Management Act',
    'AIF':'Alternative Investment Fund', 'REIT':'Real Estate Investment Trust', 'InvIT':'Infrastructure Investment Trust',
    'PMS':'Portfolio Management Services', 'SCORES':'SEBI Complaints Redress System', 'SAT':'Securities Appellate Tribunal',
    'SSE':'Social Stock Exchange', 'MF':'Mutual Fund', 'ASBA':'Application Supported by Blocked Amount',
    'NSE':'National Stock Exchange', 'BSE':'Bombay Stock Exchange', 'CDSL':'Central Depository Services (India) Limited',
    'NSDL':'National Securities Depository Limited', 'IBC':'Insolvency and Bankruptcy Code',
    'IRDAI':'Insurance Regulatory and Development Authority of India', 'PFRDA':'Pension Fund Regulatory and Development Authority',
}
TOPICS = (
    (r'\b(?:penalty|penalties|non.compliance|banking regulation act|section 35a|co.operative bank)\b', 'RBI powers, Banking Regulation Act 1949, supervisory and enforcement framework'),
    (r'\b(?:appeal|recovery certificate|adjudication|settlement order|attachment|remittance|judgment)\b', 'SEBI Act 1992, adjudication and recovery, SAT and appeal mechanism'),
    (r'\b(?:ipo|fpo|icdr|public issue|rights issue|preferential issue|asba)\b', 'Primary capital market, IPO and FPO, SEBI ICDR Regulations, ASBA'),
    (r'\b(?:lodr|listed entit|listing obligation|disclosure|corporate governance)\b', 'SEBI LODR Regulations, listed-entity disclosure and corporate governance'),
    (r'\b(?:clearing corporation|stock exchange|depository|settlement cycle|mii|miis)\b', 'Market infrastructure institutions, NSE/BSE, NSDL/CDSL, clearing and settlement'),
    (r'\b(?:mutual fund|aif|reit|invit|portfolio management|investment adviser|research analyst|fractional ownership)\b', 'Regulated investment products, pooled investment vehicles, intermediaries and investor protection'),
    (r'\b(?:digital payments?|upi|payment systems?|payment aggregators?|wallet|customer protection|kyc)\b', 'Payment and Settlement Systems Act 2007, digital payment instruments, KYC and consumer protection'),
    (r'\b(?:repo|monetary policy|inflation|liquidity|crr|slr|mpc)\b', 'RBI Act 1934, monetary policy, repo rate, CRR, SLR and MPC'),
    (r'\b(?:gdp|budget|fiscal deficit|taxation|government securit|bond|auction|economic survey)\b', 'Fiscal and monetary policy, GDP, public debt, bonds and yields'),
    (r'\b(?:report|index|ranking|survey|statistics)\b', 'Report-publishing institutions, data indicators and methodology'),
    (r'\b(?:scheme|mission|yojana)\b|योजना|अभियान', 'Government schemes, implementing ministry, objectives and eligibility'),
)


def clean(s):
    return re.sub(r'\s+', ' ', str(s or '').replace('\u00a0',' ')).strip()


def uniq(seq, limit=8):
    seen=set(); out=[]
    for x in seq:
        x=clean(x)
        if x and x.casefold() not in seen:
            seen.add(x.casefold());out.append(x)
            if len(out)>=limit:break
    return out


def redact(s):
    # Do not amplify PANs or account identifiers in extracted study facts.
    return re.sub(r'\b[A-Z]{5}\d{4}[A-Z]\b', '[identifier omitted]', s)


def html_detail(raw, base, title, parse_date, official_link):
    doc=lh.fromstring(raw)
    dates=[]
    for el in doc.xpath('//meta[@property="article:published_time" or @name="date" or @name="pubdate"]/@content | //time/@datetime'):
        d=parse_date(el)
        if d:dates.append(d)
    # Only explicit publishing-date metadata or a short date near the title.
    for el in doc.xpath('//h4|//h5|//h6|//span[contains(translate(@class,"ABCDEFGHIJKLMNOPQRSTUVWXYZ","abcdefghijklmnopqrstuvwxyz"),"date")]|//div[contains(translate(@class,"ABCDEFGHIJKLMNOPQRSTUVWXYZ","abcdefghijklmnopqrstuvwxyz"),"date")]'):
        v=clean(el.text_content())
        if len(v)<=90:
            m=re.fullmatch(rf'(?:Date\s*:?\s*|Posted\s+On\s*:?\s*|Published\s*:?\s*)?({DATE})(?:\s+.*)?',v,re.I)
            if m:
                d=parse_date(m.group(1))
                if d:dates.append(d)
    for m in re.finditer(rf'(?:Posted\s+On|Published\s+On|Publication\s+Date)\s*:?\s*({DATE})',clean(doc.text_content()),re.I):
        d=parse_date(m.group(1))
        if d:dates.append(d)
    # Source-hosted PDF embedded or linked in the detail page.
    pdfs=[]
    for el in doc.xpath('//a[@href]|//iframe[@src]|//embed[@src]|//object[@data]'):
        rawlink=el.get('href') or el.get('src') or el.get('data') or ''
        u=official_link(rawlink,base)
        if not u:continue
        # SEBI links to /web/?file=<encoded official PDF>, not to the PDF itself.
        # Unwrap this verified viewer, rechecking the nested URL's official domain.
        parsed=url.urlsplit(u)
        nested=url.parse_qs(parsed.query).get('file',[])
        viewer=bool(nested and parsed.path.rstrip('/')=='/web')
        if viewer:
            u=official_link(nested[0],base)
        if not u or not re.search(r'\.pdf$',url.urlsplit(u).path,re.I):continue
        score=10 if viewer else 0
        if el.tag in ('iframe','embed','object'):score+=10
        if '/sebi_data/' in u.lower() or 'rbi.org.in' in u:score+=3
        if clean(el.text_content()).casefold()==clean(title).casefold():score+=20
        if score:pdfs.append((score,u))
    for el in doc.xpath('//script|//style|//noscript|//header|//footer|//nav|//input|//button|//aside'):
        if el.getparent() is not None:el.drop_tree()
    # Prefer regulator content blocks over menus and page chrome.
    nodes=[]
    for el in doc.xpath('//article|//main|//div|//td'):
        attrs=(el.get('class','')+' '+el.get('id','')).lower()
        if el.tag in ('main','article') or re.search(r'press.?release|notification.?content|release.?content|release.?body|lblcontent|content.?area|main.?content|body.?content|content.?body|release.?text|doc.?content',attrs):
            paras=[clean(p.text_content()) for p in el.xpath('.//p|.//li')]
            paras=[p for p in paras if len(p)>70 and not re.search(r'javascript must be enabled|all rights reserved|last updated|skip to main content|terms and conditions|website policies',p,re.I)]
            if paras:nodes.append((sum(len(p) for p in paras),paras))
    if nodes:
        paras=max(nodes,key=lambda x:x[0])[1]
    else:
        paras=[clean(p.text_content()) for p in doc.xpath('//p')]
        paras=[p for p in paras if len(p)>70 and not re.search(r'javascript must be enabled|all rights reserved|last updated|skip to main content|terms and conditions|website policies',p,re.I)]
    body='\n'.join(uniq(paras,100))[:30000]
    return body,(dates[0] if dates else None),([u for _,u in sorted(pdfs,reverse=True)][0] if pdfs else None)


def pdf_detail(raw):
    reader=PdfReader(io.BytesIO(raw),strict=False)
    if reader.is_encrypted:
        try:reader.decrypt('')
        except Exception:return ''
    # Bound the extraction footprint for lengthy circulars and annual reports.
    return '\n'.join((page.extract_text() or '')[:12000] for page in reader.pages[:5])[:40000]


def pib_english_url(raw):
    """PIB's official mobile release page supports explicit English selection."""
    parsed=url.urlsplit(raw)
    if not ((parsed.hostname or "")=="pib.gov.in" or (parsed.hostname or "").endswith(".pib.gov.in")):return raw
    prid=next((v for k,v in url.parse_qsl(parsed.query) if k.lower()=="prid" and v.isdigit()),None)
    return "https://www.pib.gov.in/PressReleseDetailm.aspx?PRID="+prid+"&lang=1&reg=3" if prid else raw


def fetch_detail(record, download, parse_date, official_link):
    requested=pib_english_url(record['u']) if record.get('s')=='PIB English RSS' else record['u']
    raw,base=download(requested)
    if raw.startswith(b'%PDF-'):
        return pdf_detail(raw),None,base,'PDF'
    body,pub,pdf=html_detail(raw,base,record['h'],parse_date,official_link)
    if record.get('s')=='PIB English RSS' and len(re.findall(r'[\u0900-\u097f]',body))>max(25,len(re.findall(r'[A-Za-z]',body))//3):
        return '',pub,base,'HTML'
    if pdf and (not body or 'sebi.gov.in' in base):
        try:
            content,final=download(pdf)
            if content.startswith(b'%PDF-'):
                extracted=pdf_detail(content)
                if len(clean(extracted))>=80:return extracted,pub,final,'PDF'
        except Exception:
            # A good official HTML body is usable even if its PDF is inaccessible.
            pass
    return body,pub,base,'HTML'


def related_topics(category,title):
    lower=title.lower()
    if category=='cat-sebi' and re.search(r'penalty|enforcement|adjudication|settlement order|appeal|recovery certificate',lower):
        return 'SEBI Act 1992, adjudication and recovery, Securities Appellate Tribunal and appeals'
    for pattern,topic in TOPICS:
        if re.search(pattern,lower,re.I):return topic
    return {'cat-sebi':'SEBI Act 1992, securities market intermediaries and investor protection',
            'cat-rbi-banking':'RBI Act 1934, Banking Regulation Act 1949 and financial products',
            'cat-economy':'Macroeconomic indicators, fiscal policy and financial markets',
            'cat-reports':'Report-publishing institutions and indices',
            'cat-schemes':'Implementing ministries, scheme objectives and eligibility',
            'cat-general':'Institutions, government policy and important national developments'}.get(category,'Regulatory institutions and financial awareness')


def extract_facts(record, body, parsed_date=None, detail_url=None, method=None):
    """Use grounded factual fields and one very short labelled excerpt, not invented analysis."""
    a=dict(record)
    title=redact(clean(a['h'])); body=redact(clean(body)); combined=title+' '+body
    content_ok=len(body)>=80 and len(set(re.findall(r'\w+',body.lower())))>=15 and not re.search(r'access denied|request unsuccessful|captcha|enable javascript to continue',body[:180],re.I)
    date=parsed_date or a.get('published')
    if date:a['published']=date;a['d']=date
    # Headline, precise contextual units, not arbitrary standalone years or IDs.
    evidence=combined if content_ok else title
    penalty=re.search(rf'(?:monetary\s+penalty|penalty)\s+(?:of|amounting\s+to)\s*({AMOUNT})',evidence,re.I)
    amounts=uniq(re.findall(AMOUNT,evidence,re.I),4)
    rates=uniq(re.findall(PERCENT,evidence,re.I),4)
    deadlines=uniq(re.findall(rf'(?:within|not\s+later\s+than|at\s+least|minimum\s+of|maximum\s+of|for\s+a\s+period\s+of)\s+({PERIOD})',evidence,re.I),3)
    laws=uniq(re.findall(ACT,evidence,re.I),3)
    provisions=uniq(re.findall(SECTION,evidence,re.I),4)
    effective=uniq(re.findall(rf'(?:with\s+effect\s+from|effective\s+from|shall\s+come\s+into\s+force\s+on)\s+({DATE})',evidence,re.I),2)
    explicit_terms=[f'{k} ({v})' for k,v in TERM.items() if re.search(rf'(?<![\w]){re.escape(k)}(?![\w])',evidence)]
    # Do not classify an individual enforcement order as an important general rule.
    if re.search(r'\b(?:appeal no\.?|recovery certificate|remittance|settlement order|adjudication order|monetary penalty|attachment|release order)\b',title,re.I):
        a['p']='MODERATE'
    if penalty and re.search(r'\b(?:monetary penalty|imposes? penalty|imposition of penalty)\b',title,re.I):
        summary=f'{"RBI" if a["c"]=="cat-rbi-banking" else "The regulator"} reported a monetary penalty of {penalty.group(1)} in this matter.'
        if laws:summary+=' The release refers to '+', '.join(laws[:2])+'.'
        if provisions:summary+=' Provisions cited include '+', '.join(provisions[:3])+'.'
    elif content_ok:
        summary=('Official update: '+title.rstrip('.')+'.')
        if laws:summary+=' Statutory framework mentioned: '+', '.join(laws[:2])+'.'
        if effective:summary+=' Stated commencement/effective date: '+', '.join(effective)+'.'
        if amounts or rates:summary+=' Financial quantities mentioned include '+', '.join((amounts+rates)[:4])+'.'
        elif deadlines:summary+=' Time periods mentioned in the document include '+', '.join(deadlines)+'.'
    else:
        summary='Official headline: '+title.rstrip('.')+'. Source details are not available in machine-readable form yet.'
    # Short source excerpt to add actual context; limit copied wording to 25 words.
    # Avoid the title/header and prefer a paragraph containing a substantive action.
    excerpt=''
    if content_ok:
        chunks=re.split(r'(?<=[.!?])\s+(?=[A-Z\u0900-\u097f])',body)
        good=[c for c in chunks if 10<=len(c.split())<=100 and re.search(r'\b(?:decided|issued|approved|announced|directed|imposed|shall|requires?|introduced|released|revised|provided|framework|investor|notified|consultation|proposal)\b',c,re.I) and not re.search(r'copyright|all rights reserved|press release no|javascript',c,re.I)]
        if good:
            chunk=max(good,key=lambda c:(2*bool(re.search(AMOUNT+'|'+PERCENT,c,re.I))+bool(re.search(SECTION,c,re.I)), -len(c)))
            excerpt=' '.join(chunk.split()[:25])+('…' if len(chunk.split())>25 else '')
            # Penalty already conveyed by structured summary; no need to repeat its excerpt.
            if penalty and re.search(r'penalty',excerpt,re.I):excerpt=''
    facts=[]
    if amounts:facts.append('Monetary figures mentioned: '+', '.join(amounts)+'.')
    if rates:facts.append('Rates / percentages mentioned: '+', '.join(rates)+'.')
    if deadlines:facts.append('Time periods mentioned: '+', '.join(deadlines)+'.')
    if effective:facts.append('Expressly stated effective date(s): '+', '.join(effective)+'.')
    if laws or provisions:facts.append('Legal references: '+'; '.join(laws+provisions)+'.')
    if explicit_terms:facts.append('Terms: '+', '.join(explicit_terms[:6])+'.')
    if excerpt:summary+=' Official excerpt: '+excerpt
    facts.append('Source: '+a['s']+' · '+('Published '+date if date else 'Publication date not supplied; discovery date displayed.'))
    if not content_ok:
        prior=record.get('sum','')
        if prior.startswith('Official feed excerpt:'):
            facts.append(prior)
        facts.append('Full document could not be read automatically; only available headline/feed facts shown. Open the official link.')
    a.update(sum=summary, rf=facts, kf=uniq(amounts+rates+deadlines+effective,8), sgk=('Right to Information Act 2005, disclosure exemptions and RTI appeals' if re.search(r'\b(?:RTI Act|Right to Information Act)\b',evidence,re.I) and re.search(r'\bappeal\b',title,re.I) else related_topics(a['c'],title)),
             qt='Regulatory action' if penalty or re.search(r'appeal|adjudication|recovery|settlement order',title,re.I) else 'Numerical figure' if amounts or rates else 'Legal provision' if laws or provisions else 'Institution / concept',
             ec='Automatically extracted facts and study links, not expert-reviewed. Numerical mentions may have different contexts; check applicability, scope and operative dates in the original document.',
             detail_status='enriched' if content_ok else 'headline_only', detail_url=detail_url or a['u'], detail_method=method or 'headline', detail_version=4, study_evidence=study.extract_news(record,body) if content_ok else record.get('study_evidence',''))
    return a
