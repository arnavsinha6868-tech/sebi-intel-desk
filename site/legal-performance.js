/* SIDDHI — paper-specific mock analytics. All scores and revision notes stay in the browser. */
(function(){
"use strict";
const KEY="siddhi.legalPerformance.v1",CUT=40,DAY=86400000;
const phaseName={p1:"Phase I · Paper 2",p2:"Phase II · Paper 2"};
const categories={
 p1:[["full","50-Q timed full mocks"],["section","Sectional tests"],["pyq","Memory-based PYQ practice"],["other","Other / untimed practice"],["all","All attempts"]],
 p2:[["full","Full Paper 2 mocks (100 marks)"],["objective","70-Q objective mocks"],["descriptive","3-answer descriptive mocks"],["section","Objective sectional tests"],["all","All attempts"]]
};
const groups=["Criminal law & evidence","Corporate laws","Securities laws"];
const causes=[["","Choose the reason"],["concept","Concept not clear"],["section","Wrong section / provision"],["exception","Exception, proviso or timeline missed"],["recall","Forgot a rule / case / definition"],["misread","Misread wording / NOT / EXCEPT"],["guess","Blind guess / confused between options"],["time","Time pressure / left it for later"],["careless","Careless answer or marking error"],["writing","Descriptive structure / application gap"]];
const remedies={concept:"Read the concept and explain it aloud in your own words; solve 5 fresh questions.",section:"Read the bare Act and create a section–rule–exception flashcard.",exception:"Write a comparison chart for the rule, exceptions, authorities and time limits.",recall:"Use closed-book retrieval, then repeat on days 1, 3 and 7.",misread:"Underline NOT / EXCEPT / only / shall / may; read all options before marking.",guess:"Write why each eliminated option is wrong; avoid unsupported guesses.",time:"Bank direct questions first, then return to the marked questions.",careless:"Pause for a final option and numbering check before saving.",writing:"Use issue–rule–application–conclusion and practise a timed 10-mark rewrite."};
const formatDay=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"});
function day(t=Date.now()){let p=Object.fromEntries(formatDay.formatToParts(t).map(x=>[x.type,x.value]));return p.year+"-"+p.month+"-"+p.day;}
function plusDays(d,n){return day(Date.parse(d+"T12:00:00+05:30")+n*DAY);}
function dateLabel(d){if(!d)return "—";const t=new Date(d+"T12:00:00+05:30");return isNaN(t)?String(d):t.toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric",timeZone:"Asia/Kolkata"});}
const e=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const number=x=>Number.isFinite(x)?(Math.round(x*100)/100).toString():"—";
const pct=x=>Number.isFinite(x)?number(x)+"%":"—";
const timeLabel=x=>Number.isFinite(x)?(Math.floor(x)+" min"+(Math.round((x%1)*60)?" "+Math.round((x%1)*60)+" sec":"")):"—";
const uid=()=>Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,9);
const blank=()=>({v:1,targets:{p1:60,p2:60},manual:[],review:{},errors:[]});
let saved=blank(),storageError=false;
function read(){try{const x=JSON.parse(localStorage.getItem(KEY)||"null");if(x&&x.v===1&&Array.isArray(x.manual)&&Array.isArray(x.errors)&&x.review&&x.targets)saved=x;}catch{storageError=true;}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(saved));storageError=false;return true;}catch{storageError=true;return false;}}
read();
const ui={p1:{scope:"full",selected:"",filter:"missed",edit:"",tab:"review"},p2:{scope:"full",selected:"",filter:"missed",edit:"",tab:"review"}};
const css=`<style>
.lpt{max-width:1130px;margin:0 auto;color:var(--foreground);font-size:14px}.lpt *{box-sizing:border-box}.lpt h1{font-size:clamp(26px,4vw,36px);line-height:1.16;font-weight:800;letter-spacing:-.035em;margin:4px 0 7px}.lpt h2{font-size:20px;font-weight:750;line-height:1.25;margin:0 0 10px}.lpt h3{font-size:15px;font-weight:750;margin:0 0 6px}.lpt p{margin:5px 0;line-height:1.5}.lpt .lpt-muted{color:var(--muted-foreground);font-size:12.5px}.lpt-kicker{text-transform:uppercase;letter-spacing:.08em;font-size:11px;font-weight:800;color:var(--primary)}.lpt-head{padding:20px 22px;border:1px solid var(--border);border-radius:17px;background:linear-gradient(135deg,var(--card),var(--content));margin-bottom:15px;box-shadow:0 4px 16px #1345520e}.lpt-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.lpt-between{display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap}.lpt-btn{display:inline-flex;align-items:center;justify-content:center;text-align:center;padding:9px 12px;border-radius:9px;border:1px solid var(--border);background:var(--card);font-size:13px;font-weight:730;color:var(--primary);cursor:pointer;min-height:35px;line-height:1.2}.lpt-btn:hover,.lpt-btn:focus-visible{border-color:var(--primary);background:var(--content)}.lpt-btn.lpt-primary{background:var(--primary);color:var(--primary-foreground);border-color:var(--primary)}.lpt-btn.lpt-primary:hover{filter:brightness(1.09)}.lpt-btn.lpt-danger{color:var(--error)}.lpt-btn[aria-current="page"]{background:var(--content);border-color:var(--primary);color:var(--primary)}.lpt-panel{background:var(--card);border:1px solid var(--border);border-radius:15px;padding:17px;min-width:0;box-shadow:0 5px 16px #1142510a}.lpt-section{margin-top:16px}.lpt-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,205px),1fr));gap:10px}.lpt-two{display:grid;grid-template-columns:1.35fr 1fr;gap:12px}.lpt-stat{display:flex;flex-direction:column;gap:3px;padding:14px}.lpt-stat strong{font-size:28px;font-weight:800;line-height:1.16;letter-spacing:-.04em;color:var(--primary);font-variant-numeric:tabular-nums}.lpt-stat small{color:var(--muted-foreground);font-size:12px}.lpt-label{font-weight:650;font-size:12.5px;color:var(--muted-foreground)}.lpt label.lpt-field{display:grid;gap:4px;font-size:12.5px;font-weight:650;color:var(--foreground);min-width:0}.lpt select,.lpt input,.lpt textarea{border:1px solid var(--border);background:var(--background);border-radius:8px;padding:9px 10px;color:var(--foreground);font:inherit;min-width:0;width:100%}.lpt input:focus,.lpt select:focus,.lpt textarea:focus{outline:2px solid var(--primary);outline-offset:1px}.lpt textarea{min-height:70px;resize:vertical}.lpt-form-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr));gap:10px;margin:10px 0}.lpt-form-grid .wide{grid-column:1/-1}.lpt-field input[type="number"]{font-variant-numeric:tabular-nums}.lpt-form details{border:1px solid var(--border);border-radius:10px;padding:12px;margin:10px 0;background:var(--background)}.lpt summary{font-weight:700;cursor:pointer;color:var(--primary)}.lpt-tag{display:inline-flex;align-items:center;border-radius:7px;font-weight:700;font-size:11px;padding:3px 7px;background:var(--content);color:var(--primary);white-space:nowrap}.lpt-tag.bad{color:var(--error);background:color-mix(in srgb,var(--error) 10%,var(--card))}.lpt-tag.good{color:var(--success);background:color-mix(in srgb,var(--success) 10%,var(--card))}.lpt-tag.warn{color:var(--warning);background:color-mix(in srgb,var(--warning) 10%,var(--card))}.lpt-scroll{overflow:auto}.lpt table{width:100%;border-collapse:collapse;font-size:12.5px}.lpt th,.lpt td{padding:10px 9px;border-bottom:1px solid var(--border);text-align:left;vertical-align:top;white-space:normal}.lpt th{background:var(--content);font-weight:750;white-space:nowrap}.lpt td.num{text-align:right;font-variant-numeric:tabular-nums}.lpt table .lpt-btn{padding:6px 8px;font-size:12px;min-height:30px}.lpt-chart{display:grid;gap:9px;margin-top:12px}.lpt-chart-row{display:grid;grid-template-columns:minmax(95px,0.86fr) minmax(100px,2fr) 56px;gap:8px;align-items:center;font-size:12px}.lpt-chart-track{position:relative;height:19px;border-radius:5px;background:var(--content);overflow:hidden}.lpt-chart-value{height:100%;border-radius:5px;background:linear-gradient(90deg,#7ab9c0,var(--primary));min-width:0}.lpt-chart-target{position:absolute;top:0;bottom:0;width:2px;background:#956415;opacity:.9}.lpt-chart-score{text-align:right;font-variant-numeric:tabular-nums;font-weight:750}.lpt-empty{padding:17px;border:1px dashed var(--border);border-radius:10px;color:var(--muted-foreground);background:var(--background)}.lpt-split{display:flex;height:10px;border-radius:9px;overflow:hidden;background:var(--content);margin:10px 0}.lpt-split>span:nth-child(1){background:#218967}.lpt-split>span:nth-child(2){background:#c45a55}.lpt-split>span:nth-child(3){background:#9ca9ac}.lpt-bullets{list-style:disc;padding-left:20px;display:grid;gap:6px;margin:8px 0}.lpt-steps{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:9px;margin:12px 0}.lpt-step{background:var(--background);border:1px solid var(--border);border-radius:11px;padding:12px}.lpt-step b{display:block;color:var(--primary);font-size:18px;font-weight:800;margin-bottom:5px}.lpt-note{border-left:3px solid var(--primary);background:var(--content);padding:11px 12px;border-radius:6px;margin:10px 0}.lpt-topic-row{display:flex;gap:10px;align-items:start;padding:9px 0;border-bottom:1px solid var(--border)}.lpt-topic-row:last-child{border:0}.lpt-topic-row>div{flex:1;min-width:0}.lpt-review{margin:9px 0;border:1px solid var(--border);border-radius:10px;overflow:hidden;padding:12px}.lpt-review summary{font-weight:700;color:var(--foreground);line-height:1.4}.lpt-review .lpt-q{margin:10px 0;font-weight:750}.lpt-answer{padding:8px 10px;border-radius:7px;background:var(--background);margin:5px 0}.lpt-answer.right{border-left:3px solid var(--success)}.lpt-answer.wrong{border-left:3px solid var(--error)}.lpt-error{font-size:12px;color:var(--error);font-weight:700}.lpt-status{min-height:18px;font-size:12px;color:var(--success);font-weight:650;margin-top:6px}.lpt-inline-act{scroll-margin-top:95px}.lpt-target{width:auto!important;max-width:92px}.lpt-due{display:grid;gap:9px}.lpt-due article{border:1px solid var(--border);border-radius:10px;padding:12px;background:var(--background)}.lpt-mini{font-size:11px;color:var(--muted-foreground)}.lpt-check{display:flex;align-items:center;gap:8px;font-size:13px;margin:6px 0}.lpt-check input{width:auto;accent-color:var(--primary)}.lpt .lpt-prompt{border:1px solid var(--border);padding:10px;border-radius:9px;background:var(--background);margin:8px 0}.lpt-form h3{margin:12px 0 5px}.lpt a.lpt-btn{text-decoration:none}
@media(max-width:780px){.lpt-two{grid-template-columns:1fr}.lpt-steps{grid-template-columns:repeat(2,minmax(0,1fr))}.lpt-panel{padding:13px}.lpt-head{padding:15px}}@media(max-width:500px){.lpt-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.lpt-stat strong{font-size:23px}.lpt-steps{grid-template-columns:1fr 1fr}.lpt-chart-row{grid-template-columns:80px 1fr 45px}.lpt-form-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.lpt-form-grid label:has(select),.lpt-form-grid label:has(input[type="text"]){grid-column:1/-1}}@media print{.lpt-btn,.lpt-form,.lpt select,.lpt textarea{display:none!important}.lpt-panel{box-shadow:none;break-inside:avoid}}
</style>`;
const btn=(action,label,value="",extra="")=>'<button type="button" class="lpt-btn '+extra+'" data-lpt-action="'+e(action)+'" data-lpt-value="'+e(value)+'">'+e(label)+'</button>';
const anchor=(route,label,primary=false)=>'<a class="lpt-btn'+(primary?' lpt-primary':'')+'" href="#'+e(route)+'">'+e(label)+'</a>';
const stat=(label,v,sub)=>'<article class="lpt-panel lpt-stat"><span class="lpt-label">'+e(label)+'</span><strong>'+e(v)+'</strong><small>'+e(sub)+'</small></article>';
const select=(name,options,value,extra="")=>'<select name="'+e(name)+'" '+extra+'>'+options.map(([k,l])=>'<option value="'+e(k)+'"'+(String(value)===String(k)?" selected":"")+'>'+e(l)+'</option>').join("")+'</select>';
const field=(label,element,wide=false)=>'<label class="lpt-field'+(wide?' wide':'')+'">'+e(label)+element+'</label>';
const inNum=(name,value,min=0,max=200,step=1,required=false)=>'<input type="number" name="'+e(name)+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+e(value??"")+'"'+(required?" required":"")+' inputmode="decimal">';
const inText=(name,value,placeholder,required=false)=>'<input type="text" name="'+e(name)+'" value="'+e(value??"")+'" placeholder="'+e(placeholder||"")+'" maxlength="200"'+(required?" required":"")+'>';
const area=(name,value,placeholder)=>'<textarea name="'+e(name)+'" placeholder="'+e(placeholder||"")+'" maxlength="2000">'+e(value??"")+'</textarea>';
function autoAttempts(){
 try{return (window.SIDDHI_LEGAL_MOCK?.performanceHistory?.()||[]).map(a=>({...a,phase:"p1",source:"site",category:a.kind==="section"?"section":a.kind==="pyq"?"pyq":a.timed&&a.total===50&&a.max===100?"full":"other",comparison:a.officialPercent,overall:a.officialPercent,sortAt:a.submittedAt||Date.parse(a.date),accuracy:a.accuracy,questionItems:a.questions||[]}));}catch{return [];}
}
function normalizeManual(a){
 const obj=Number(a.correct)+Number(a.wrong)+Number(a.skipped),hasObj=a.category!=="descriptive"&&obj>0,hasDesc=Array.isArray(a.desc)&&a.desc.length===3&&a.desc.every(x=>Number.isFinite(x));
 const marks=a.phase==="p1"?a.marks||2:1,neg=a.phase==="p1"?a.neg??.25:.25,rawObj=hasObj?a.correct*marks-a.wrong*neg:null,officialObj=hasObj?a.correct*marks-a.wrong*marks*.25:null,objMax=hasObj?obj*marks:0,descScore=hasDesc?a.desc.reduce((s,x)=>s+x,0):null;
 let max,raw,off;
 if(a.phase==="p1"){max=objMax;raw=rawObj;off=officialObj;}
 else if(a.category==="full"){max=100;raw=hasObj&&hasDesc?rawObj+descScore:null;off=raw;}
 else if(a.category==="descriptive"){max=30;raw=descScore;off=descScore;}
 else{max=objMax;raw=rawObj;off=officialObj;}
 return {...a,source:"manual",date:a.date,sortAt:Date.parse(a.date+"T12:00:00+05:30"),total:obj,max,marks,neg,raw,official:off,percent:raw===null||!max?null:100*raw/max,comparison:off===null||!max?null:100*off/max,overall:off===null||!max?null:100*off/max,accuracy:hasObj&&a.correct+a.wrong?100*a.correct/(a.correct+a.wrong):null,rawObj,officialObj,objMax,descScore,questionItems:[],rows:a.topics||[],name:a.name,elapsedMins:a.phase==="p2"?(a.category==="descriptive"?a.descMin:a.category==="full"&&a.objMin!==null&&a.descMin!==null?a.objMin+a.descMin:a.objMin):a.objMin};
}
function attempts(phase){return [...(phase==="p1"?autoAttempts():[]),...saved.manual.filter(a=>a.phase===phase).map(normalizeManual)].sort((a,b)=>b.date.localeCompare(a.date)||(b.sortAt||0)-(a.sortAt||0));}
function scopeList(phase,all){let v=ui[phase].scope;return all.filter(a=>v==="all"||a.category===v);}
const title=a=>a.name||a.label||"Mock";
const kindName=(phase,a)=>categories[phase].find(x=>x[0]===a.category)?.[1]||a.category;
function countRev(phase){return revisedItems(phase).filter(x=>x.r.stage<3&&x.r.due&&x.r.due<=day()).length;}
function keyFor(a,q){return a.id+"::"+q.id;}
function review(a,q){return saved.review[keyFor(a,q)]||{cause:"",fix:"",stage:-1,due:""};}
function revisedItems(phase){
 const out=[];for(const a of attempts(phase).filter(a=>a.source==="site"))for(const q of a.questionItems){const r=saved.review[keyFor(a,q)];if(r&&r.cause&&r.fix&&r.stage>=0)out.push({a,q,r,key:keyFor(a,q),manual:false});}
 for(const q of saved.errors.filter(q=>q.phase===phase))out.push({a:attempts(phase).find(a=>a.id===q.attemptId)||{name:"Manual error note"},q,r:q,key:q.id,manual:true});
 return out.sort((x,y)=>(x.r.due||"9999").localeCompare(y.r.due||"9999"));
}
function chart(rows,target,phase){
 const valid=rows.filter(a=>Number.isFinite(a.comparison)).slice(0,10).reverse();if(!valid.length)return '<div class="lpt-empty">No scored attempts for this category yet. Complete a mock or log a result below.</div>';
 if(ui[phase].scope==="all")return '<div class="lpt-empty">Select a comparable mock category to chart your progress. Mixed full mocks, sectionals and descriptive results should not be averaged together.</div>';
 return '<div class="lpt-chart" role="img" aria-label="Recent scores normalised to 100; target '+e(target)+' percent">'+valid.map(a=>'<div class="lpt-chart-row"><span>'+e(dateLabel(a.date))+'</span><div class="lpt-chart-track"><div class="lpt-chart-value" style="width:'+Math.max(0,Math.min(100,a.comparison))+'%"></div><span class="lpt-chart-target" style="left:'+target+'%"></span></div><span class="lpt-chart-score">'+pct(a.comparison)+'</span></div>').join("")+'</div><p class="lpt-muted">Oldest to newest · official-reference net % for objective tests; gold line = your '+target+'% preparation target. Negative values are labelled with their actual score, rather than extending the bar.</p>';
}
function weakness(rows){
 const agg={};for(const a of rows.slice(0,5)){
  if(a.questionItems?.length){for(const q of a.questionItems){let k=q.subject+"|"+q.topic;let x=agg[k]??(agg[k]={subject:q.subject,topic:q.topic,refs:new Set(),correct:0,wrong:0,skipped:0,total:0,lost:0});x.total++;x[q.status]++;if(q.status!=="correct"){if(q.ref)x.refs.add(q.ref);x.lost+=q.status==="wrong"?a.marks*1.25:a.marks;}}}
  else for(const q of a.rows||[]){const k=q.subject+"|"+(q.topic||"All topics"),x=agg[k]??(agg[k]={subject:q.subject,topic:q.topic||"All topics",refs:new Set(),correct:0,wrong:0,skipped:0,total:0,lost:0});x.total+=q.total;x.correct+=q.correct;x.wrong+=q.wrong;x.skipped+=q.skipped;x.lost+=q.wrong*a.marks*1.25+q.skipped*a.marks;}
 }
 return Object.values(agg).filter(x=>x.wrong+x.skipped).sort((a,b)=>b.lost-a.lost||b.wrong-a.wrong);
}
function feedback(phase,a,target,weak){
 if(!a)return '<div class="lpt-empty">Finish or log one mock to receive recommendations based on your actual performance.</div>';
 let out=[];
 if(a.comparison!==null&&Number.isFinite(a.comparison)){
  if(a.category==="full"){out.push(a.comparison<CUT?"Below the historical individual Paper 2 reference of 40%. Build accuracy on high-yield subjects before increasing speed.":a.comparison<target?"Above the historical 40% individual reference, but below your personal target. Recover "+number(Math.max(0,target-a.comparison))+" points through targeted revision.":"At or above your personal practice target. Maintain accuracy and repeat with a fresh full mock.");}
  else out.push("Use this "+kindName(phase,a).toLowerCase()+" result to diagnose skills, not as a qualifying full-paper score.");
 }else if(phase==="p2"&&a.category==="full")out.push("The combined result is pending. Enter all three descriptive marks after evaluation; objective progress can still be reviewed.");
 if(Number.isFinite(a.accuracy))out.push(a.accuracy<70?"Accuracy below 70%: revise exact provisions, exceptions and definitions; stop blind guessing.":a.accuracy<85?"Accuracy is reasonable; review your unsure correct answers and reduce avoidable wrong attempts.":"Accuracy is strong. Focus on safely converting skipped questions into marks.");
 if(a.wrong)out.push("Wrong answers cost "+number(a.wrong*a.marks*.25)+" marks in negative marking on the official-reference scheme; correcting a wrong answer gains "+number(a.marks*1.25)+" per question.");
 if(a.skipped)out.push(a.skipped+" left unanswered. Classify each as knowledge gap, uncertainty or time; do not assume every skip was a mistake.");
 if(phase==="p1"&&a.category==="full"&&Number.isFinite(a.elapsedMins)&&a.elapsedMins>=36)out.push("You used at least 90% of 40 minutes: use 24 min direct questions, 12 min marked questions and 4 min final checks.");
 if(phase==="p2"){
  if(Number.isFinite(a.objMin)&&a.objMin>=55)out.push("Objective time is tight: try 40 minutes for direct questions, 15 for marked questions and 5 for the final check.");
  if(a.descScore!==null&&Number.isFinite(a.descScore)){out.push(a.descScore<18?"Descriptive below 18/30 (practice goal): write three timed IRAC-style answers; identify missing issues, statutory rules, exceptions and application.":"Descriptive practice score meets 18/30; work on precision, authority and concise conclusions.");}
  if(Number.isFinite(a.descMin)&&a.descMin>=55)out.push("Use 20 minutes per 10-mark answer: 2 min plan, 15 min write, 3 min review.");
 }
 if(weak.length)out.push("Prioritise "+weak.slice(0,3).map(x=>x.subject+" — "+x.topic).join("; ")+". These account for the largest missed-mark opportunity in the selected recent attempts.");
 if(!out.length)out.push("Add more detail from your answer key and tag errors to get specific recommendations.");
 return '<ul class="lpt-bullets">'+out.map(t=>'<li>'+e(t)+'</li>').join("")+'</ul>';
}
function guide(phase){return '<div class="lpt-panel lpt-section"><h2>The 30-minute post-mock analysis</h2><p class="lpt-muted">Do this after every mock before starting another one. Review your reasoning, not just the answer key.</p><div class="lpt-steps"><article class="lpt-step"><b>5 min</b><strong>Diagnose</strong><p class="lpt-muted">Compare net score, accuracy, attempt rate and time with the previous comparable mock.</p></article><article class="lpt-step"><b>10 min</b><strong>Classify</strong><p class="lpt-muted">Tag every wrong or skipped answer. Include correct answers that were lucky guesses.</p></article><article class="lpt-step"><b>10 min</b><strong>Repair</strong><p class="lpt-muted">Read the exact bare-act rule, exception and time limit. Redo the question without looking.</p></article><article class="lpt-step"><b>5 min</b><strong>Schedule</strong><p class="lpt-muted">Write one-line correction cards. Recall in +1, +3 and +7 days; redo a weak-topic sectional.</p></article></div><div class="lpt-note"><strong>'+e(phase==="p1"?"The 24–12–4 rule (40 minutes)":"The 40–15–5 rule (objective · 60 minutes)")+'</strong><p>'+e(phase==="p1"?"24 min: finish direct, high-confidence questions. 12 min: revisit marked questions and eliminate options. 4 min: review negative wording, unanswered questions and marking. With the prior official-style penalty, turning a wrong answer into a right one earns 2.50 marks; turning an unanswered question into a right one earns 2 marks.":"40 min direct and confident MCQs, 15 min marked questions, 5 min final checks. For descriptive: 20 min per question (2 plan, 15 write, 3 review). Tie each answer to the governing legal provision, exceptions and relevant application.")+'</p></div><p class="lpt-muted">These time budgets and practice targets are recommendations, not official examination rules or guaranteed cut-offs.</p></div>';}
function manualForm(phase,edit){
 const a=edit||{date:day(),phase,category:"full",marks:2,neg:.25,correct:"",wrong:"",skipped:"",objMin:"",descMin:"",desc:[null,null,null],topics:[],name:"",note:""};
 const desc=a.desc||[null,null,null];
 let catOptions=categories[phase].filter(x=>x[0]!=="all");
 return '<details class="lpt-panel lpt-section lpt-form" id="lpt-manual" '+(edit||phase==="p2"?"open":"")+'><summary>'+e(edit?"Edit logged mock":phase==="p2"?"Log a Phase II mock result":"Log a mock taken outside SIDDHI")+'</summary><p class="lpt-muted">'+e(phase==="p2"?"Phase II has no automatic scored mock engine here yet. Enter results from the mock provider; descriptive marks must be self-assessed or externally evaluated.":"SIDDHI mock scores appear automatically. Use this form only for external mocks; do not duplicate completed website attempts.")+'</p><form id="lpt-entry"><input type="hidden" name="id" value="'+e(edit?.id||"")+'"><div class="lpt-form-grid">'+field("Mock name",inText("name",a.name,"e.g. Full mock 04",true),true)+field("Date (IST)",'<input type="date" name="date" max="'+day()+'" value="'+e(a.date)+'" required>')+field("Type",select("category",catOptions,a.category,"id='lpt-category'"))+'</div><div id="lpt-objective-fields"><h3>Objective results</h3><div class="lpt-form-grid">'+field("Correct",inNum("correct",a.correct,0,200,1))+field("Wrong",inNum("wrong",a.wrong,0,200,1))+field("Unanswered",inNum("skipped",a.skipped,0,200,1))+field("Time taken (minutes)",inNum("objMin",a.objMin,0,240,.1))+(phase==="p1"?field("Marks per correct",select("marks",[[2,"2 marks"],[1,"1 mark"]],a.marks))+field("Wrong penalty",select("neg",[[.25,"−0.25"],[.5,"−0.50"]],a.neg)):"")+'</div><p class="lpt-muted">'+(phase==="p1"?"Full mocks must contain 50 questions at +2. Your chosen penalty and the prior official-style one-quarter penalty are tracked separately.":"Full and objective-only mocks must contain 70 questions (+1 / −0.25). Sectional tests may have fewer.")+'</p>'+(phase==="p2"?'<details><summary>Optional topic-wise counts (for accurate weakness analysis)</summary><p class="lpt-muted">Enter all three groups if your score report provides them. Their combined correct, wrong and skipped counts must match the objective result.</p>'+groups.map((g,i)=>{const row=(a.topics||[]).find(t=>t.subject===g)||{};return '<h3>'+e(g)+'</h3><div class="lpt-form-grid">'+field("Correct",inNum("t"+i+"c",row.correct,0,70))+field("Wrong",inNum("t"+i+"w",row.wrong,0,70))+field("Skipped",inNum("t"+i+"u",row.skipped,0,70))+'</div>';}).join("")+'</details>':"")+'</div>'+(phase==="p2"?'<div id="lpt-desc-fields"><h3>Descriptive marks (three answers)</h3><div class="lpt-form-grid">'+desc.map((s,i)=>field("Answer "+(i+1)+" /10",inNum("d"+i,s,0,10,.25))).join("")+field("Time taken (minutes)",inNum("descMin",a.descMin,0,240,.1))+'</div><p class="lpt-muted">Leave all three blank if marking is pending; add them later via Edit. Do not guess a score from the word count. Use the evaluator’s marks or self-assess using the rubric in your mock.</p></div>':"")+
 field("Reflection / topics to revisit",area("note",a.note,"What caused lost marks? Which Act, provision or writing skill needs revision?"),true)+'<div class="lpt-row" style="margin-top:12px"><button type="submit" class="lpt-btn lpt-primary">'+(edit?"Save changes":"Save mock result")+'</button>'+(edit?btn("cancel-edit","Cancel edit"):"")+'</div><div class="lpt-error" id="lpt-form-error" role="alert"></div></form></details>';
}
function history(phase,all,view){
 if(!all.length)return '<div class="lpt-empty">No completed or logged mocks yet. '+(phase==="p1"?"Your existing and future SIDDHI attempts will appear here automatically.":"Use the result form to add the first mock.")+'</div>';
 const selected=ui[phase].selected;
 return '<div class="lpt-scroll"><table><thead><tr><th>Date / mock</th><th>Type</th><th>Selected net</th><th>Comparable net %</th><th>Accuracy</th><th>Time</th><th>Review</th></tr></thead><tbody>'+view.map(a=>'<tr><td><strong>'+e(title(a))+'</strong><div class="lpt-muted">'+e(dateLabel(a.date))+' · '+(a.source==="site"?"Auto-saved":"Manual entry")+'</div></td><td>'+e(kindName(phase,a))+'</td><td>'+ (Number.isFinite(a.raw)?number(a.raw)+" / "+a.max:"Pending")+(phase==="p2"&&a.category==="full"?'<div class="lpt-mini">MCQ '+number(a.rawObj)+'/70 · Desc '+number(a.descScore)+'/30</div>':"")+'</td><td>'+pct(a.comparison)+'</td><td>'+pct(a.accuracy)+'</td><td>'+e(timeLabel(a.elapsedMins))+'</td><td><div class="lpt-row">'+btn("review-attempt",a.id===selected?"Selected":"Analyse",a.id,a.id===selected?"lpt-primary":"")+(a.source==="manual"?btn("edit","Edit",a.id)+btn("delete","Remove",a.id,"lpt-danger"):"")+'</div></td></tr>').join("")+'</tbody></table></div>'+(view.length?"":'<p class="lpt-muted">No results match this filter. Select another category above.</p>');
}
function stepLabel(r){return r.stage>=3?"Recalled 3 times":r.stage>=0&&r.due?(r.due<=day()?"Due now · ":"Next recall · ")+dateLabel(r.due):"Not scheduled";}
function errorCard(a,q){
 const r=review(a,q),status=q.status,klass=status==="correct"?"good":status==="wrong"?"bad":"warn";
 return '<details class="lpt-review" data-review-key="'+e(keyFor(a,q))+'"><summary><span class="lpt-tag '+klass+'">'+e(status==="correct"?"Correct":status==="wrong"?"Wrong":"Skipped")+'</span> Q'+e(q.index+1)+' · '+e(q.subject)+' — '+e(q.topic)+' '+(r.stage>=0?'<span class="lpt-tag '+(r.due&&r.due<=day()&&r.stage<3?"warn":"good")+'">'+e(stepLabel(r))+'</span>':"")+'</summary><p class="lpt-q">'+e(q.question)+'</p><div class="lpt-answer '+(status==="wrong"?"wrong":"")+'">Your answer: <strong>'+e(q.chosen??"No response")+'</strong></div><div class="lpt-answer right">Correct answer: <strong>'+e(q.correctAnswer)+'</strong></div><p><strong>'+e(q.ref)+'</strong> — '+e(q.explanation)+'</p><div class="lpt-form-grid">'+field("Why did I lose marks / guess?",select("cause",causes,r.cause),true)+field("Correction in my own words",area("fix",r.fix,"Write the rule, exception or distinction you will recall without notes."),true)+'</div><div class="lpt-row">'+btn("save-review","Save correction & schedule",keyFor(a,q),"lpt-primary")+(r.stage>=0&&r.stage<3?btn("recall","Recalled correctly",keyFor(a,q))+btn("again","Review tomorrow",keyFor(a,q)):"")+'</div><p class="lpt-mini">'+e(r.cause?remedies[r.cause]||"":status==="correct"?"Only log this question if you guessed or were unsure.":"Choose the reason, write the correct rule, then schedule recall.")+'</p><p class="lpt-status" data-lpt-review-status></p></details>';
}
function mistakeForm(phase,a){
 const sub=phase==="p2"?groups.join(" / "):"Constitution / Contract / CPC etc.";
 return '<details class="lpt-review"><summary>Add a missed question or descriptive error manually</summary><p class="lpt-muted">Use this for questions from external mocks, or specific mistakes not represented by the automatic answer review.</p><form id="lpt-error-form"><input type="hidden" name="attemptId" value="'+e(a?.id||"")+'"><div class="lpt-form-grid">'+field("Act / subject",inText("subject","",sub,true),true)+field("Topic / section / issue",inText("topic","","e.g. SEBI Act s.11B",true),true)+field("Question or mistake",area("question","","Briefly describe what you got wrong."),true)+field("Outcome",select("status",[["wrong","Wrong"],["skipped","Skipped"],["correct","Correct but guessed"],["writing","Descriptive marks lost"]],"wrong"))+field("Error reason",select("cause",causes,""))+field("Correction / model answer point",area("fix","","Write the correct rule or missing argument."),true)+'</div><button class="lpt-btn lpt-primary" type="submit">Save & schedule recall</button><div class="lpt-error" data-manual-error role="alert"></div></form></details>';
}
function attemptReview(phase,a){
 if(!a)return '<div class="lpt-empty">Select a mock from history. You can also record individual mistakes below if you completed a mock elsewhere.</div>'+mistakeForm(phase,null);
 const items=a.questionItems||[],f=ui[phase].filter;
 const shown=items.filter(q=>f==="all"||f==="missed"&&q.status!=="correct"||f==="wrong"&&q.status==="wrong"||f==="skipped"&&q.status==="skipped"||f==="guessed"&&q.status==="correct"||f==="scheduled"&&review(a,q).stage>=0);
 let body='<div class="lpt-between"><div><h3>'+e(title(a))+'</h3><p class="lpt-muted">'+e(dateLabel(a.date))+' · '+e(kindName(phase,a))+'</p></div><span class="lpt-tag">'+(Number.isFinite(a.comparison)?pct(a.comparison):"Score pending")+'</span></div>';
 if(a.source==="site")body+='<p class="lpt-muted">All question-level results come from the completed SIDDHI mock. Time per question was not recorded by the mock engine.</p>'+field("Questions to review",select("review-filter",[["missed","Wrong and skipped"],["wrong","Wrong only"],["skipped","Skipped only"],["guessed","Correct — identify lucky guesses"],["scheduled","Saved corrections"],["all","All questions"]],f,"data-lpt-filter='review'"))+'<p class="lpt-muted">'+shown.length+' question(s). Open each question to review the answer and create your correction.</p>'+(shown.length?shown.map(q=>errorCard(a,q)).join(""):'<div class="lpt-empty">No questions matching this filter.</div>');
 else body+='<div class="lpt-note">This is a manually logged mock. The tracker does not know its questions or answer key. Record the actual errors below for a useful Act-wise revision list.</div>'+(a.note?'<p><strong>Your reflection:</strong> '+e(a.note)+'</p>':'');
 const manual=saved.errors.filter(x=>x.phase===phase&&x.attemptId===a.id);if(manual.length)body+='<h3 style="margin-top:13px">Manual errors linked to this mock</h3>'+manual.map(q=>'<div class="lpt-prompt"><strong>'+e(q.subject+" — "+q.topic)+'</strong><p>'+e(q.fix)+'</p><span class="lpt-tag">'+e(stepLabel(q))+'</span></div>').join("");
 return body+mistakeForm(phase,a);
}
function recallQueue(phase){
 let all=revisedItems(phase),due=all.filter(x=>x.r.stage<3&&x.r.due<=day()),up=all.filter(x=>x.r.stage<3&&x.r.due>day()),done=all.filter(x=>x.r.stage>=3);
 return '<div class="lpt-grid" style="margin:8px 0">'+stat("Due today / overdue",due.length,"Recall without notes")+stat("Upcoming",up.length,"Scheduled revisions")+stat("Completed cycles",done.length,"Three successful recalls")+'</div><p class="lpt-muted">Try to state the rule, exception and application before opening the correction. If unsure, restart tomorrow.</p>'+(due.length?'<div class="lpt-due">'+due.map(x=>'<article><div class="lpt-between"><strong>'+e(x.q.subject+" — "+x.q.topic)+'</strong><span class="lpt-tag warn">'+e(dateLabel(x.r.due))+'</span></div><p class="lpt-muted">'+e(x.q.ref||x.q.question||"")+'</p><details><summary>Reveal correction</summary><p>'+e(x.r.fix)+'</p><p class="lpt-muted">'+e(remedies[x.r.cause]||"")+'</p></details><div class="lpt-row" style="margin-top:8px">'+btn(x.manual?"recall-manual":"recall","Recalled correctly",x.key,"lpt-primary")+btn(x.manual?"again-manual":"again","Could not recall",x.key)+'</div></article>').join("")+'</div>':'<div class="lpt-empty">No revisions due today. Save corrections from the mock review to build this queue.</div>')+(up.length?'<details class="lpt-review"><summary>Upcoming '+up.length+' scheduled revisions</summary>'+up.slice(0,40).map(x=>'<p><strong>'+e(dateLabel(x.r.due))+'</strong> · '+e(x.q.subject+" — "+x.q.topic)+'</p>').join("")+'</details>':"")+(done.length?'<details class="lpt-review"><summary>Completed '+done.length+' correction cycles</summary>'+done.slice(0,40).map(x=>'<p>'+e(x.q.subject+" — "+x.q.topic)+' · '+e(x.r.fix)+'</p>').join("")+'</details>':"");
}
function content(phase){
 const all=attempts(phase),state=ui[phase],view=scopeList(phase,all),scored=view.filter(x=>Number.isFinite(x.comparison)),latest=view[0],graded=scored[0],target=Number(saved.targets[phase])||60,mixed=state.scope==="all",avg=!mixed&&scored.length?scored.slice(0,3).reduce((s,a)=>s+a.comparison,0)/Math.min(3,scored.length):null,best=!mixed&&scored.length?Math.max(...scored.map(a=>a.comparison)):null;
 const prev=scored[1],delta=!mixed&&graded&&prev?graded.comparison-prev.comparison:null;
 if(!view.find(a=>a.id===state.selected))state.selected=latest?.id||"";
 const active=view.find(a=>a.id===state.selected)||latest,weak=weakness(view),due=countRev(phase);
 const validCount=scored.length,attemptRate=latest&&latest.total?100*(latest.correct+latest.wrong)/latest.total:null;
 const missed=latest&&latest.total?latest.wrong+latest.skipped:null;
 const types=categories[phase];
 const objectiveSummary=phase==="p2"&&latest?'<div class="lpt-grid" style="margin-top:10px">'+stat("Objective component",Number.isFinite(latest.officialObj)?number(latest.officialObj)+" / "+latest.objMax:"—",latest.category==="full"||latest.category==="objective"?"70-mark reference objective test":"Objective marks, where recorded")+stat("Descriptive component",Number.isFinite(latest.descScore)?number(latest.descScore)+" / 30":"—",latest.category==="full"?"Enter all three assessed marks":"Three 10-mark answers")+'</div>':"";
 const scoreSummary=latest?'<div class="lpt-note"><strong>'+e(title(latest))+'</strong> · '+e(dateLabel(latest.date))+'<p>'+e(Number.isFinite(latest.raw)?"Selected net "+number(latest.raw)+" / "+latest.max+"; comparable "+pct(latest.comparison):"Combined evaluation pending.")+(Number.isFinite(latest.accuracy)?" · Accuracy "+pct(latest.accuracy):"")+(Number.isFinite(latest.elapsedMins)?" · Time "+e(timeLabel(latest.elapsedMins)):"")+'</p>'+(latest.total?'<div class="lpt-split" role="img" aria-label="'+latest.correct+' correct, '+latest.wrong+' wrong and '+latest.skipped+' skipped"><span style="width:'+latest.correct/latest.total*100+'%"></span><span style="width:'+latest.wrong/latest.total*100+'%"></span><span style="width:'+latest.skipped/latest.total*100+'%"></span></div><div class="lpt-row"><span class="lpt-tag good">'+latest.correct+' correct</span><span class="lpt-tag bad">'+latest.wrong+' wrong</span><span class="lpt-tag warn">'+latest.skipped+' skipped</span><span class="lpt-tag">'+pct(attemptRate)+' attempted</span></div>':"")+'</div>':"";
 return '<div class="lpt-panel lpt-between" style="margin-bottom:12px"><div style="min-width:min(100%,245px);flex:1;max-width:440px">'+field("Compare mock type",select("scope",types,state.scope,"data-lpt-filter='scope'"))+'</div><div class="lpt-row"><label class="lpt-label">Practice target % <input class="lpt-target" data-lpt-target type="number" min="40" max="100" step="1" value="'+target+'"></label><span class="lpt-tag">'+due+' review'+(due===1?"":"s")+' due</span>'+btn("export-scores","Export scores CSV")+btn("export-errors","Export corrections CSV")+'</div></div>'+
 (storageError?'<div role="alert" class="lpt-note lpt-error">Browser storage is unavailable or full. Export your results and notes; recent changes may not persist.</div>':"")+
 '<div class="lpt-grid">'+stat("Latest comparable score",graded?pct(graded.comparison):"—",graded?number(graded.official)+" / "+graded.max+" reference marks":"No graded result")+stat("Last 3 average",pct(avg),mixed?"Select one comparable category":"Recent comparable scored attempts")+stat("Best comparable score",pct(best),delta===null?"Build a baseline":(delta>0?"+":"")+number(delta)+" points vs previous")+stat("Mocks logged",view.length,validCount+" graded · "+all.length+" total for this paper")+'</div>'+objectiveSummary+
 '<div class="lpt-two lpt-section"><section class="lpt-panel"><h2>Score trend</h2>'+chart(view,target,phase)+scoreSummary+'</section><section class="lpt-panel"><h2>What to do next</h2>'+feedback(phase,latest,target,weak)+'</section></div>'+
 '<section class="lpt-panel lpt-section"><h2>Weak-topic radar</h2><p class="lpt-muted">Based on up to five recent attempts in the selected category. Priority = missed score opportunity (wrong: marks plus prior reference penalty; skipped: marks). Small samples are not predicted exam weights.</p>'+
 (weak.length?'<div class="lpt-scroll"><table><thead><tr><th>Act / topic</th><th>Seen</th><th>Wrong</th><th>Skipped</th><th>Missed opportunity</th><th>Revision focus</th></tr></thead><tbody>'+weak.slice(0,15).map((t,i)=>'<tr><td><strong>'+e(t.subject)+'</strong><div class="lpt-muted">'+e(t.topic)+'</div></td><td>'+t.total+'</td><td>'+t.wrong+'</td><td>'+t.skipped+'</td><td>'+number(t.lost)+'</td><td><span class="lpt-tag '+(i<3?"bad":"warn")+'">'+(i<3?"Revise first":"Review")+'</span>'+(t.refs.size?'<div class="lpt-muted">'+e([...t.refs].slice(0,5).join(" · "))+'</div>':"")+'</td></tr>').join("")+'</tbody></table></div>':'<div class="lpt-empty">'+(view.length?"No recorded question-level misses or topic counts in these results. Add specific errors below or optional Phase II topic breakdowns.":"Complete or log a mock to populate this analysis.")+'</div>')+'</section>'+
 guide(phase)+
 '<section class="lpt-panel lpt-section"><div class="lpt-between"><h2>Mock history</h2><p class="lpt-muted">'+e(phase==="p1"?"On-site attempts sync automatically; external entries are labelled.":"Scores are manually entered; descriptive marks are not automatically evaluated.")+'</p></div>'+history(phase,all,view)+'</section>'+
 manualForm(phase,saved.manual.find(a=>a.id===state.edit&&a.phase===phase))+
 '<section id="lpt-review-section" class="lpt-panel lpt-section lpt-inline-act"><div class="lpt-between"><h2>Review & error log</h2><div class="lpt-row">'+btn("tab-review","Selected mock", "",state.tab==="review"?"lpt-primary":"")+btn("tab-due","Due recall ("+due+")","",state.tab==="due"?"lpt-primary":"")+'</div></div>'+(state.tab==="due"?recallQueue(phase):attemptReview(phase,active))+'</section>'+
 '<p class="lpt-muted lpt-section">The '+CUT+'% benchmark is a historical individual Paper 2 reference, not a current-cycle guarantee or overall qualification. The personal target is editable. Data stays in this browser; export CSV backups regularly. No official or AI grading of descriptive answers is claimed.</p>';
}
function render(phase){
 phase=phase==="p2"?"p2":"p1";return css+'<section class="lpt" data-lpt-phase="'+phase+'"><header class="lpt-head"><div class="lpt-kicker">Legal stream · '+e(phaseName[phase])+'</div><h1>Mock Performance Tracker</h1><p>'+e(phase==="p1"?"Automatically analyse your completed SIDDHI legal mocks, track progress and turn mistakes into scheduled revision.":"Log objective and descriptive results separately, compare full Paper 2 performance and plan targeted revision.")+'</p><div class="lpt-row" style="margin-top:12px">'+anchor("legal-performance-p1","Phase I tracker",phase==="p1")+anchor("legal-performance-p2","Phase II tracker",phase==="p2")+anchor(phase==="p1"?"legal-mock":"descriptive-legal",phase==="p1"?"Practice legal mocks":"Practise legal descriptive")+anchor(phase==="p1"?"legal-p1":"legal-p2","Paper 2 study hub")+'</div></header><div id="lpt-body">'+content(phase)+'</div><div role="status" aria-live="polite" class="lpt-status" id="lpt-global-status"></div></section>';
}
function updateForm(root,phase){
 const form=root.querySelector("#lpt-entry");if(!form)return;const cat=form.elements.category.value,obj=form.querySelector("#lpt-objective-fields"),desc=form.querySelector("#lpt-desc-fields");
 if(obj)obj.hidden=phase==="p2"&&cat==="descriptive";
 if(desc)desc.hidden=phase!=="p2"||!["full","descriptive"].includes(cat);
}
function parseNumber(fd,key,optional=false){
 const raw=String(fd.get(key)??"").trim();if(!raw)return optional?null:NaN;
 const n=Number(raw);return Number.isFinite(n)?n:NaN;
}
function validateManual(phase,form){
 const fd=new FormData(form),cat=String(fd.get("category")),name=String(fd.get("name")||"").trim(),date=String(fd.get("date")||"");
 if(!name||!/^\d{4}-\d{2}-\d{2}$/.test(date)||isNaN(Date.parse(date))||date>day())throw Error("Enter a name and a valid mock date.");
 if(!categories[phase].some(([k])=>k===cat&&k!=="all"))throw Error("Select a valid mock type.");
 const hasObj=phase==="p1"||cat!=="descriptive",hasDesc=phase==="p2"&&(cat==="full"||cat==="descriptive");
 const marks=phase==="p1"?parseNumber(fd,"marks"):1,neg=phase==="p1"?parseNumber(fd,"neg"):.25;
 const c=hasObj?parseNumber(fd,"correct"):0,w=hasObj?parseNumber(fd,"wrong"):0,u=hasObj?parseNumber(fd,"skipped"):0,tot=c+w+u;
 if(hasObj&&(![c,w,u].every(n=>Number.isInteger(n)&&n>=0)||tot<1))throw Error("Enter correct, wrong and skipped question counts, including zero.");
 if(hasObj&&tot>200)throw Error("Question count cannot exceed 200.");
 if(phase==="p1"&&cat==="full"&&(tot!==50||marks!==2))throw Error("Phase I full timed mock must contain 50 questions worth 2 marks each.");
 if(phase==="p1"&&(![1,2].includes(marks)||![.25,.5].includes(neg)))throw Error("Choose a valid marking scheme.");
 if(phase==="p2"&&["full","objective"].includes(cat)&&tot!==70)throw Error("Full / objective Phase II mock requires exactly 70 objective questions.");
 if(phase==="p2"&&cat==="section"&&tot>70)throw Error("Phase II sectional must contain no more than 70 questions.");
 const desc=hasDesc?[0,1,2].map(i=>parseNumber(fd,"d"+i,true)):[null,null,null];
 const filled=desc.filter(x=>x!==null).length;
 if(filled&&filled!==3)throw Error("Enter all three descriptive marks or leave all three blank if evaluation is pending.");
 if(filled===3&&!desc.every(n=>Number.isFinite(n)&&n>=0&&n<=10))throw Error("Each descriptive answer must score between 0 and 10.");
 if(cat==="descriptive"&&!filled)throw Error("Enter three evaluated descriptive scores to log a descriptive-only mock.");
 const topics=[];
 if(phase==="p2"&&hasObj){
  const raw=groups.map((subject,i)=>({subject,correct:parseNumber(fd,"t"+i+"c",true),wrong:parseNumber(fd,"t"+i+"w",true),skipped:parseNumber(fd,"t"+i+"u",true)}));
  if(raw.some(x=>[x.correct,x.wrong,x.skipped].some(v=>v!==null))){
   if(raw.some(x=>![x.correct,x.wrong,x.skipped].every(v=>Number.isInteger(v)&&v>=0)))throw Error("Enter all nine topic counts, including zero, or leave them all blank.");
   if(raw.reduce((s,x)=>s+x.correct,0)!==c||raw.reduce((s,x)=>s+x.wrong,0)!==w||raw.reduce((s,x)=>s+x.skipped,0)!==u)throw Error("Topic counts must sum to the overall correct, wrong and skipped counts.");
   topics.push(...raw.map(x=>({...x,total:x.correct+x.wrong+x.skipped,topic:"Objective syllabus group"})));
  }
 }
 const objMin=hasObj?parseNumber(fd,"objMin",true):null,descMin=hasDesc?parseNumber(fd,"descMin",true):null;
 if([objMin,descMin].some(n=>n!==null&&(!Number.isFinite(n)||n<0||n>240)))throw Error("Time must be between 0 and 240 minutes.");
 const old=saved.manual.find(a=>a.id===fd.get("id")&&a.phase===phase);
 return {id:old?.id||"manual-"+uid(),phase,category:cat,name,date,correct:c,wrong:w,skipped:u,marks,neg,objMin,descMin,desc,topics,note:String(fd.get("note")||"").trim().slice(0,2000),createdAt:old?.createdAt||Date.now()};
}
function csvValue(v){if(v===null||v===undefined)return '""';let s=typeof v==="number"?String(v):String(v);if(typeof v!=="number"&&/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}
function downloadCSV(name,rows){const csv="\ufeff"+rows.map(r=>r.map(csvValue).join(",")).join("\r\n");const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function exportScores(phase){
 const rows=[["Date (IST)","Paper","Mock","Type","Source","Correct","Wrong","Skipped","Selected score","Maximum","Official reference score","Comparable %","Accuracy %","Time (min)","Objective score","Descriptive score","Reflection"]];
 for(const a of attempts(phase))rows.push([a.date,phaseName[phase],title(a),kindName(phase,a),a.source,a.correct,a.wrong,a.skipped,a.raw,a.max,a.official,a.comparison,a.accuracy,a.elapsedMins,a.rawObj,a.descScore,a.note||""]);
 downloadCSV("SIDDHI-"+phase+"-mock-scores-"+day()+".csv",rows);
}
function exportErrors(phase){
 const rows=[["Mock","Date","Subject","Topic","Provision","Outcome","Question","Cause","Correction","Next recall (IST)","Recall stage"]];
 for(const x of revisedItems(phase))rows.push([title(x.a),x.a.date||"",x.q.subject,x.q.topic,x.q.ref||"",x.q.status,x.q.question||"",x.r.cause,x.r.fix,x.r.due,x.r.stage]);
 downloadCSV("SIDDHI-"+phase+"-error-log-"+day()+".csv",rows);
}
function scheduleRecall(r,success){
 if(!success){r.stage=0;r.due=plusDays(day(),1);return;}
 if(r.stage<0){r.stage=0;r.due=plusDays(day(),1);return;}
 if(r.stage>=3)return;
 r.stage++;
 r.due=r.stage>=3?"":plusDays(day(),r.stage===1?3:7);
}
function bind(root){
 const section=root.querySelector("[data-lpt-phase]");if(!section||section.dataset.lptBound)return;section.dataset.lptBound="1";
 const phase=section.dataset.lptPhase,state=ui[phase],body=section.querySelector("#lpt-body"),status=section.querySelector("#lpt-global-status");
 const tell=s=>{status.textContent=s;};
 function paint(message="",scroll=""){body.innerHTML=content(phase);updateForm(section,phase);if(message)tell(message);if(scroll)requestAnimationFrame(()=>section.querySelector(scroll)?.scrollIntoView({block:"start",behavior:"auto"}));}
 function savedMessage(){return save()?"Saved in this browser.":"Changes could not be saved. Please export your data.";}
 section.addEventListener("change",event=>{
  const x=event.target;if(x.dataset.lptFilter==="scope"){state.scope=x.value;state.selected="";state.tab="review";paint();}
  else if(x.dataset.lptFilter==="review"){state.filter=x.value;paint();}
  else if(x.matches("[data-lpt-target]")){if(!Number.isInteger(Number(x.value))||Number(x.value)<40||Number(x.value)>100){tell("Enter a practice target from 40 to 100%.");return;}saved.targets[phase]=Number(x.value);paint(savedMessage());}
  else if(x.id==="lpt-category")updateForm(section,phase);
 });
 section.addEventListener("submit",event=>{
  const form=event.target;if(form.id!=="lpt-entry"&&form.id!=="lpt-error-form")return;event.preventDefault();
  if(form.id==="lpt-entry"){
   try{const a=validateManual(phase,form),i=saved.manual.findIndex(z=>z.id===a.id);if(i>=0)saved.manual[i]=a;else saved.manual.unshift(a);state.scope=a.category;state.selected=a.id;state.edit="";state.tab="review";paint(savedMessage(),"#lpt-review-section");}catch(err){form.querySelector("#lpt-form-error").textContent=String(err.message||err);}
  }else{
   const fd=new FormData(form),subject=String(fd.get("subject")||"").trim(),topic=String(fd.get("topic")||"").trim(),cause=String(fd.get("cause")||""),fix=String(fd.get("fix")||"").trim();
   if(!subject||!topic||!cause||!fix){form.querySelector("[data-manual-error]").textContent="Enter the Act, topic, reason and correction before saving.";return;}
   const q={id:"error-"+uid(),phase,attemptId:String(fd.get("attemptId")||""),subject,topic,question:String(fd.get("question")||"").trim().slice(0,2000),status:String(fd.get("status")||"wrong"),cause,fix:fix.slice(0,2000),stage:0,due:plusDays(day(),1)};
   saved.errors.unshift(q);paint(savedMessage(),"#lpt-review-section");
  }
 });
 section.addEventListener("click",event=>{
  const b=event.target.closest("[data-lpt-action]");if(!b)return;const op=b.dataset.lptAction,v=b.dataset.lptValue;
  if(op==="review-attempt"){state.selected=v;state.tab="review";state.filter="missed";paint("Selected mock for review.","#lpt-review-section");}
  else if(op==="tab-review"||op==="tab-due"){state.tab=op==="tab-due"?"due":"review";paint();}
  else if(op==="edit"){state.edit=v;paint("Edit the saved entry.","#lpt-manual");}
  else if(op==="cancel-edit"){state.edit="";paint();}
  else if(op==="delete"){if(!confirm("Remove this manually logged mock? Its separately saved error corrections will remain."))return;saved.manual=saved.manual.filter(a=>a.id!==v||a.phase!==phase);state.edit="";state.selected="";paint(savedMessage());}
  else if(op==="export-scores")exportScores(phase);
  else if(op==="export-errors")exportErrors(phase);
  else if(op==="save-review"){
   const item=b.closest("[data-review-key]"),cause=item.querySelector('[name="cause"]').value,fix=item.querySelector('[name="fix"]').value.trim(),msg=item.querySelector("[data-lpt-review-status]");
   if(!cause||!fix){msg.textContent="Choose the reason and write your own correction first.";return;}
   const prior=saved.review[v]||{},r={cause,fix:fix.slice(0,2000),stage:prior.stage??-1,due:prior.due||""};if(r.stage<0){r.stage=0;r.due=plusDays(day(),1);}saved.review[v]=r;
   paint(savedMessage(),"#lpt-review-section");const d=Array.from(section.querySelectorAll("[data-review-key]")).find(x=>x.dataset.reviewKey===v);if(d)d.open=true;
  }else if(["recall","again","recall-manual","again-manual"].includes(op)){
   let manual=op.endsWith("-manual"),r=manual?saved.errors.find(q=>q.id===v&&q.phase===phase):saved.review[v];if(!r)return;
   if(op.startsWith("recall")&&r.stage>=0&&r.due>day()){tell("Recall is scheduled for "+dateLabel(r.due)+". Revisit it when due; use Review tomorrow if you cannot recall it now.");return;}
   scheduleRecall(r,op.startsWith("recall"));paint(savedMessage(),"#lpt-review-section");
  }
 });
 updateForm(section,phase);
}
window.SIDDHI_LEGAL_PERFORMANCE={render,bind};
// Testable pure calculations without any external service.
window.SIDDHI_LEGAL_PERFORMANCE_TEST={normalizeManual,weakness,validateManual,scheduleRecall,day,plusDays};
})();
