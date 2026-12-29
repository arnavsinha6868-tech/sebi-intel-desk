/* SIDDHI cinema appearance and optional local study tools. */
(function(){
"use strict";
const root=document.documentElement,STORAGE="siddhi.cinema.v1", THEME_KEY="siddhi.theme",MOTION_KEY="siddhi.motion";
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const get=(k,f)=>{try{const v=localStorage.getItem(k);return v===null?f:JSON.parse(v);}catch{return f;}};
const set=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch{}};
const pref=(k,f)=>{try{return localStorage.getItem(k)||f;}catch{return f;}};
const savePref=(k,v)=>{try{localStorage.setItem(k,v);}catch{}};
let data=get(STORAGE,{days:{},timer:{minutes:25,remaining:1500000,deadline:0,running:false}});
if(!data||!data.days||!data.timer)data={days:{},timer:{minutes:25,remaining:1500000,deadline:0,running:false}};
if(![15,25,40].includes(data.timer.minutes))data.timer={minutes:25,remaining:1500000,deadline:0,running:false};
const dayFormat=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"});
function day(t=Date.now()){const p=Object.fromEntries(dayFormat.formatToParts(t).map(x=>[x.type,x.value]));return p.year+"-"+p.month+"-"+p.day;}
function dayData(key=day()){return data.days[key]??(data.days[key]={done:{},focus:0});}
function save(){set(STORAGE,data);}
function legalHistory(){const d=get("siddhi.legalMock.v1",{});return Array.isArray(d.history)?d.history:[];}
function gaHistory(){const d=get("sebi27_attempts",[]);return Array.isArray(d)?d:[];}
function activity(key){const d=data.days[key];return !!(d&&(Object.values(d.done||{}).some(Boolean)||(d.focus||0)>0))||legalHistory().some(a=>day(a.submittedAt||a.startedAt)===key)||gaHistory().some(a=>a.ts&&day(a.ts)===key);}
function streak(){let n=0,ts=Date.now();if(!activity(day(ts)))ts-=86400000;for(let i=0;i<366;i++,ts-=86400000){if(!activity(day(ts)))break;n++;}return n;}
function prefs(){root.dataset.siddhiTheme=pref(THEME_KEY,"cinema")==="classic"?"classic":"cinema";root.dataset.siddhiMotion=pref(MOTION_KEY,"on")==="off"?"off":"on";
 const t=$("#cine-theme-toggle"),m=$("#cine-motion-toggle");
 if(t){const cinema=root.dataset.siddhiTheme==="cinema";t.textContent=cinema?"Cinema theme":"Classic theme";t.dataset.active=String(cinema);t.setAttribute("aria-pressed",String(cinema));t.title="Switch between cinema and classic appearance";}
 if(m){const motion=root.dataset.siddhiMotion==="on"&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches;m.textContent=motion?"Motion on":"Motion off";m.dataset.active=String(motion);m.setAttribute("aria-pressed",String(motion));m.title="Toggle decorative animations; system reduced-motion preferences are respected";}
}
function motion(){return root.dataset.siddhiTheme==="cinema"&&root.dataset.siddhiMotion!=="off"&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches;}
function confetti(){if(!motion())return;const old=$(".cine-confetti");if(old)old.remove();const el=document.createElement("div");el.className="cine-confetti";el.setAttribute("aria-hidden","true");const colors=["#f6c764","#2b9e94","#e28767","#8476b6","#82bf95"];for(let i=0;i<32;i++){const p=document.createElement("span"),angle=Math.random()*Math.PI*2,rad=100+Math.random()*330;p.style.setProperty("--x",Math.round(Math.cos(angle)*rad)+"px");p.style.setProperty("--y",Math.round(Math.sin(angle)*rad+60)+"px");p.style.setProperty("--r",Math.round(Math.random()*720-360)+"deg");p.style.setProperty("--piece",colors[i%colors.length]);el.appendChild(p);}document.body.appendChild(el);setTimeout(()=>el.remove(),1550);}
function toast(msg){const old=$(".cine-toast");if(old)old.remove();const t=document.createElement("div");t.className="cine-toast";t.setAttribute("role","status");t.textContent=msg;document.body.appendChild(t);setTimeout(()=>t.remove(),3800);}
function todayStatus(){const d=dayData();const checks=$$("[data-cine-check]");for(const c of checks)c.checked=!!d.done[c.dataset.cineCheck];const n=["gk","aptitude","legal","descriptive"].filter(k=>d.done[k]).length;const ring=$("#cine-ring"),count=$("#cine-check-count");if(ring){ring.style.setProperty("--progress",n*90+"deg");ring.setAttribute("aria-valuenow",String(n));}if(count)count.textContent=n+"/4";const today=day();const l=$("#cine-legal-count"),g=$("#cine-focus-count"),s=$("#cine-streak");if(l)l.textContent=String(legalHistory().filter(a=>a.submittedAt&&day(a.submittedAt)===today).length);if(g)g.textContent=String(d.focus||0);if(s)s.textContent=String(streak());}
function remaining(){const t=data.timer;return Math.max(0,t.running?t.deadline-Date.now():t.remaining);}
const format=ms=>{const s=Math.max(0,Math.ceil(ms/1000));return Math.floor(s/60).toString().padStart(2,"0")+":"+String(s%60).padStart(2,"0");};
function timerUI(){const t=data.timer;const r=remaining();const clock=$("#cine-clock"),start=$("#cine-timer-start"),bar=$("#cine-focus-bar>span"),top=$("#cine-timer-mini");if(clock)clock.textContent=format(r);if(start){start.textContent=t.running?"Pause":r===0?"Start again":r<t.minutes*60000?"Resume":"Start focus";start.setAttribute("aria-label",t.running?"Pause focus timer":"Start or resume focus timer");}if(bar)bar.style.width=(Math.max(0,Math.min(1,1-r/(t.minutes*60000)))*100)+"%";if(top){top.hidden=!t.running;top.textContent="Focus "+format(r);}for(const b of $$("[data-cine-duration]"))b.setAttribute("aria-pressed",String(Number(b.dataset.cineDuration)===t.minutes));}
function tick(){let t=data.timer;if(t.running&&Date.now()>=t.deadline){const finished=day(t.deadline);t.running=false;t.remaining=0;t.deadline=0;dayData(finished).focus=(dayData(finished).focus||0)+1;save();todayStatus();if(root.dataset.siddhiTheme==="cinema"){toast("Focus timer complete. Take a short break.");confetti();}}timerUI();}
function toggleTimer(){tick();const t=data.timer;if(t.running){t.remaining=remaining();t.running=false;t.deadline=0;}else{if(t.remaining<=0)t.remaining=t.minutes*60000;t.deadline=Date.now()+t.remaining;t.running=true;}save();timerUI();}
function resetTimer(){const t=data.timer;t.running=false;t.remaining=t.minutes*60000;t.deadline=0;save();timerUI();}
function duration(n){if(![15,25,40].includes(n)||data.timer.running)return;data.timer.minutes=n;resetTimer();}
const icons={dashboard:"⌂",gk:"GK",quant:"∑",english:"Aa",reasoning:"?", "legal-p1":"§","legal-p2":"§",descriptive:"✎","descriptive-legal":"✎",revision:"✓",performance:"↗",flashcards:"▣","live-updates":"●","exam-info":"i",cutoffs:"%","vacancies":"#","pyq-explorer":"Q",documents:"▤"};
function navIcons(){for(const b of $$("#desktop-nav [data-nav]")){b.dataset.cineIcon=icons[b.dataset.nav]||"·";b.classList.contains("font-semibold")?b.setAttribute("aria-current","page"):b.removeAttribute("aria-current");}}
const groups={gk:["gk","todays-gk","current-months","hindi-news","archive","undated-news","monthly","sebi-desk","financial","general","schemes","reports","appointments","static-gk","expected-gk","pyq-intel","quizzes","gk-pyqs"],quant:["quant","quant-intel"],english:["english"],reasoning:["reasoning"],legal:["legal-p1","legal-p2","legal-mock","legal-sectionals","legal-pyq-practice","legal-phase1","legal-phase1-syllabus","legal-pyqs-archive","legal-pyqs2-archive","legal-hub"],descriptive:["descriptive","descriptive-legal"]};
let lastPage=null,lastLegal=legalHistory()[0]?.id||null,lastGA=gaHistory()[0]?.ts||null,queued=false,animTO=null;
function onRender(){queued=false;const app=$("#app");if(!app)return;const page=location.hash.slice(1)||"dashboard";const world=Object.keys(groups).find(k=>groups[k].includes(page));if(world)app.dataset.cineWorld=world;else delete app.dataset.cineWorld;
 const exam=!!app.querySelector("#lm-timer");app.classList.toggle("cine-exam",exam);
 if(lastPage!==page){lastPage=page;if(motion()){app.classList.remove("cine-enter");void app.offsetWidth;app.classList.add("cine-enter");clearTimeout(animTO);animTO=setTimeout(()=>app.classList.remove("cine-enter"),780);}}
 const l=legalHistory()[0],g=gaHistory()[0];let newTest=false;if(l&&l.id!==lastLegal){newTest=true;lastLegal=l.id;}if(g&&g.ts!==lastGA){newTest=true;lastGA=g.ts;}
 if(newTest&&root.dataset.siddhiTheme==="cinema"){confetti();toast("Practice complete! Review your results.");}
 todayStatus();timerUI();navIcons();
}
function schedule(){if(queued)return;queued=true;requestAnimationFrame(onRender);}
document.addEventListener("click",event=>{const btn=event.target.closest("button");if(!btn)return;
 if(btn.id==="cine-theme-toggle"){savePref(THEME_KEY,root.dataset.siddhiTheme==="cinema"?"classic":"cinema");prefs();onRender();}
 else if(btn.id==="cine-motion-toggle"){savePref(MOTION_KEY,root.dataset.siddhiMotion==="off"?"on":"off");prefs();}
 else if(btn.id==="cine-timer-start"){toggleTimer();}
 else if(btn.id==="cine-timer-reset"){resetTimer();}
 else if(btn.dataset.cineDuration){duration(Number(btn.dataset.cineDuration));}
},false);
document.addEventListener("change",ev=>{const c=ev.target;if(!c.matches("[data-cine-check]"))return;let d=dayData();d.done[c.dataset.cineCheck]=c.checked;save();todayStatus();if(c.checked&&["gk","aptitude","legal","descriptive"].every(k=>d.done[k])&&root.dataset.siddhiTheme==="cinema"){confetti();toast("Daily checklist complete!");}});
function init(){prefs();const app=$("#app"),nav=$("#desktop-nav");if(app)new MutationObserver(schedule).observe(app,{childList:true});if(nav)new MutationObserver(navIcons).observe(nav,{childList:true});window.addEventListener("hashchange",schedule);window.addEventListener("focus",()=>{tick();todayStatus();});onRender();tick();setInterval(tick,500);setInterval(()=>{if($("#cine-check-count"))todayStatus();},30000);}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();
