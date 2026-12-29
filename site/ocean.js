/* SIDDHI — the living ocean. One persistent, procedural scene throughout the
   entire site. All light, currents, fish, coral and navigation reactions are
   rendered in the browser; there are no image or video dependencies. */
(()=>{
'use strict';
const root=document.documentElement, app=document.getElementById('app');
if(!app)return;
const TAU=Math.PI*2, clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), mix=(a,b,t)=>a+(b-a)*t;
const motionPref=matchMedia('(prefers-reduced-motion: reduce)');
const el=(tag,cls)=>{const e=document.createElement(tag);e.className=cls;return e;};
const backdrop=el('canvas','ocean-backdrop'), burstCanvas=el('canvas','ocean-effects');
backdrop.setAttribute('aria-hidden','true');burstCanvas.setAttribute('aria-hidden','true');document.body.prepend(backdrop);document.body.append(burstCanvas);
const c=backdrop.getContext('2d',{alpha:false}), fx=burstCanvas.getContext('2d');
if(!c||!fx){backdrop.remove();burstCanvas.remove();return;}
document.body.classList.add('ocean-enabled');
const status=el('div','ocean-route-status'), notice=el('div','ocean-route-notice');
status.setAttribute('role','status');status.setAttribute('aria-live','polite');notice.setAttribute('aria-hidden','true');
document.body.append(status,notice);
let w=0,h=0,dpr=1,time=0,last=0,raf=0,dirty=true,noticeTimer=0,lastRoute='',lastTrigger=0,exam=false,pointer={x:-10,y:-10},heroRect=null;
const inOcean=()=>root.dataset.siddhiTheme==='cinema';
const playing=()=>inOcean()&&root.dataset.siddhiMotion!=='off'&&!motionPref.matches&&!document.hidden;
function rng(seed){let a=seed>>>0;return ()=>{a=(a*1664525+1013904223)>>>0;return a/4294967296;};}
const random=rng(80421);
const motes=Array.from({length:55},()=>({x:random(),y:random(),r:.5+random()*1.7,v:.009+random()*.025,alpha:.12+random()*.35,phase:random()*TAU}));
const ambientBubbles=Array.from({length:24},()=>({x:random(),y:random(),r:3+random()*12,v:.012+random()*.028,phase:random()*TAU}));
const fishColors=[
 ['#1e9cb3','#116785','#caffee','#f8cf68'],
 ['#47b8be','#176781','#dbf9df','#ffae77'],
 ['#f2ae58','#bd6f38','#ffe5a7','#fff7dc'],
 ['#61a6dc','#42539d','#ccecf9','#74d8cb'],
 ['#76c59a','#236d70','#dcf6be','#e9cb79']
];
const swimmers=Array.from({length:17},(_,i)=>({x:random(),y:.14+random()*.69,sz:9+random()*19,speed:(.014+random()*.024)*(i%2?1:-1),phase:random()*TAU,palette:i%5,depth:.18+random()*.38}));
const guides=[{y:.26,x:.73,speed:-.045,sz:50,palette:0,phase:.2},{y:.53,x:.31,speed:.029,sz:40,palette:1,phase:2},{y:.16,x:.05,speed:.052,sz:32,palette:2,phase:1.8},{y:.70,x:.58,speed:-.027,sz:35,palette:3,phase:3.7}];
const plants=Array.from({length:30},(_,i)=>({x:i<14?random()*.25:i<27?.78+random()*.22:.4+random()*.2,len:36+random()*150,phase:random()*TAU,thick:2+random()*5,hue:i%5}));
const reefs=Array.from({length:15},(_,i)=>({x:i<7?random()*.19:.81+random()*.19,scale:.48+random()*.65,branch:3+Math.floor(random()*4),hue:i%4,phase:random()*TAU}));
const bursts=[];
function path(ctx,fn,fill,stroke,width=1){ctx.beginPath();fn(ctx);if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}}
function ell(ctx,x,y,a,b,fill,stroke,width=1){if(a<=0||b<=0)return;path(ctx,p=>p.ellipse(x,y,a,b,0,0,TAU),fill,stroke,width);}
function radial(ctx,x,y,r,inner,outer){const g=ctx.createRadialGradient(x,y,0,x,y,Math.max(1,r));g.addColorStop(0,inner);g.addColorStop(1,outer);return g;}
function linear(ctx,x1,y1,x2,y2,stops){const g=ctx.createLinearGradient(x1,y1,x2,y2);for(const [t,v] of stops)g.addColorStop(t,v);return g;}
function actualFish(ctx,x,y,s,dir,pal,phase,alpha=1,tilt=0){
 const p=fishColors[pal%fishColors.length];ctx.save();ctx.globalAlpha=alpha;ctx.translate(x,y);ctx.scale(dir,1);ctx.rotate(tilt);ctx.scale(s,s);
 // Tail and fins are articulated independently from the body.
 const swing=Math.sin(phase*5.8),fin=Math.sin(phase*4.2+1);
 const tail=linear(ctx,-1.7,-.5,-.6,.4,[[0,p[2]],[.32,p[0]],[1,p[1]]]);
 path(ctx,p=>{p.moveTo(-.63,.01);p.bezierCurveTo(-1.08,-.06,-1.28,-.53-swing*.19,-1.48,-.42-swing*.12);p.quadraticCurveTo(-1.34,-.02,-1.46,.45+swing*.13);p.quadraticCurveTo(-1.05,.4+swing*.12,-.63,.07);p.closePath()},tail);
 path(ctx,p=>{p.moveTo(-.39,-.39);p.quadraticCurveTo(-.42,-.81,.13,-.68);p.quadraticCurveTo(.33,-.56,.37,-.35);p.closePath()},linear(ctx,0,-.7,0,-.22,[[0,p[2]],[1,p[1]]]));
 path(ctx,p=>{p.moveTo(-.34,.31);p.quadraticCurveTo(-.39,.67,.07,.59);p.quadraticCurveTo(.20,.47,.24,.32);p.closePath()},p[1]);
 const skin=ctx.createRadialGradient(.30,-.23,.07,-.10,.10,1.17);skin.addColorStop(0,p[2]);skin.addColorStop(.24,p[0]);skin.addColorStop(.76,p[1]);skin.addColorStop(1,'#164662');
 path(ctx,p=>{p.moveTo(-.75,0);p.bezierCurveTo(-.62,-.42,-.20,-.57,.22,-.49);p.bezierCurveTo(.79,-.38,1.01,-.01,.74,.26);p.bezierCurveTo(.43,.65,-.33,.53,-.75,0);p.closePath()},skin);
 path(ctx,p=>{p.moveTo(-.43,.18);p.quadraticCurveTo(.09,.48,.67,.21);p.quadraticCurveTo(.23,.53,-.35,.35);p.closePath()},'#e3f4da32');
 path(ctx,p=>{p.moveTo(-.09,.08);p.quadraticCurveTo(-.37,.25+fin*.09,-.42,.02+fin*.1);p.quadraticCurveTo(-.18,-.07,.05,.07);p.closePath()},p[3]);
 // Expressive eye, small mouth, and a movable highlight.
 const eye=ctx.createRadialGradient(.45,-.20,.02,.47,-.15,.26);eye.addColorStop(0,'#fffdf2');eye.addColorStop(.74,'#e8f6e9');eye.addColorStop(1,'#a9d1cd');
 ell(ctx,.48,-.13,.235,.225,eye);
 ell(ctx,.54+.023*Math.sin(phase),-.13,.119,.137,'#235b72');ell(ctx,.568,-.124,.073,.086,'#14273d');ell(ctx,.591,-.167,.037,.041,'#fffef3');
 path(ctx,p=>{p.moveTo(.66,.15);p.quadraticCurveTo(.73,.20,.78,.12)},null,'#254d62',.023);
 ell(ctx,.30,.165,.082,.042,'#efb98c75');
 for(let j=0;j<3;j++)ell(ctx,-.35+j*.13,-.21-.035*Math.sin(j),.021,.012,'#e0f3d787');
 ctx.restore();
}
function turtle(ctx,x,y,s,dir,phase,alpha=.75){
 ctx.save();ctx.translate(x,y);ctx.scale(dir*s,s);ctx.globalAlpha=alpha;const flap=Math.sin(phase*3)*.38;
 for(let d of [-1,1]){ctx.save();ctx.translate(-.05,d*.26);ctx.rotate(d*(.26+flap));ell(ctx,-.25,d*.24,.55,.18,'#388c90');ctx.restore();}
 ell(ctx,-.27,.03,.66,.45,radial(ctx,-.45,-.23,.95,'#78c6a1','#226778'));
 for(let i=0;i<5;i++){ctx.save();ctx.rotate((i-2)*.28);ell(ctx,-.48+i*.105,-.09,.10,.16,'#add09950');ctx.restore();}
 ell(ctx,.32,-.03,.37,.28,radial(ctx,.38,-.14,.53,'#b0dfab','#3e9594'));ell(ctx,.49,-.10,.099,.099,'#eaffdd');ell(ctx,.52,-.1,.05,.06,'#123447');ell(ctx,.536,-.13,.018,.018,'#fff');path(ctx,p=>{p.moveTo(.53,.07);p.quadraticCurveTo(.61,.10,.66,.04)},null,'#285a60',.022);ctx.restore();
}
function bubble(ctx,x,y,r,alpha=1){
 ctx.save();ctx.globalAlpha=alpha;
 const fill=radial(ctx,x-r*.33,y-r*.36,Math.max(1,r*1.45),'#ebfff742','#87e8e209');
 ell(ctx,x,y,r,r,fill,'#bcfff57a',Math.max(.65,r*.055));
 path(ctx,p=>p.arc(x,y,r*.75,Math.PI*1.05,Math.PI*1.61),null,'#effffcaa',Math.max(.7,r*.08));ctx.restore();
}
function kelp(ctx,x,base,len,sway,phase,thick,palette){
 const col=['#075d61','#13675e','#2d8c78','#196777','#216e79'][palette%5];ctx.lineCap='round';
 path(ctx,p=>{p.moveTo(x,base);p.bezierCurveTo(x+sway*.3,base-len*.36,x+sway*1.55,base-len*.63,x+sway*.75,base-len)},null,col,thick);
 for(let i=0;i<5;i++){
  const k=.25+i*.135,yy=base-len*k,xx=x+sway*Math.sin(k*2.3);let side=i%2?1:-1,leaf=len*(.14+.025*Math.sin(phase+i));
  path(ctx,p=>{p.moveTo(xx,yy);p.quadraticCurveTo(xx+side*leaf,yy-leaf*.95,xx+side*leaf*1.35,yy-leaf*.44);p.quadraticCurveTo(xx+side*leaf*.44,yy+leaf*.14,xx,yy);p.closePath()},col+'c7');
 }
}
function coral(ctx,x,y,scale,branches,hue,phase){
 const palettes=[['#d58283','#a95673'],['#8ec5a4','#2e877e'],['#aa96d3','#6d7bad'],['#ebae80','#ac7a75']];let p=palettes[hue];ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);ctx.lineCap='round';ctx.lineJoin='round';
 for(let i=0;i<branches;i++){let a=(i-(branches-1)/2)*.40,ht=42+Math.sin(i*1.5+phase)*12,xx=Math.sin(a)*ht,yy=-Math.cos(a)*ht;
   path(ctx,k=>{k.moveTo(0,0);k.quadraticCurveTo(xx*.3,yy*.45,xx,yy)},null,p[1],8);
   path(ctx,k=>{k.moveTo(xx*.46,yy*.49);k.quadraticCurveTo(xx*.70+Math.cos(a)*14,yy*.68,xx+Math.cos(a)*18,yy-13)},null,p[0],5);
   ell(ctx,xx,yy,4.3,4.1,p[0]);ell(ctx,xx+Math.cos(a)*18,yy-13,2.8,2.8,p[0]);
 }
 ctx.restore();
}
function environment(t){
 c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);
 c.fillStyle=linear(c,0,0,0,h,[[0,'#326f85'],[.15,'#126a86'],[.46,'#0b526e'],[.75,'#0b3855'],[1,'#0a253c']]);c.fillRect(0,0,w,h);
 c.fillStyle=radial(c,w*.70,-h*.02,Math.max(w*.66,h*.75),'#9ceceba9','#0f7f9c00');c.fillRect(0,0,w,h);
 // Moving underwater surface caustics and sunbeams.
 c.save();c.globalCompositeOperation='screen';
 for(let j=0;j<7;j++){const from=w*(.08+j*.155)+Math.sin(t*.24+j)*30,to=from+(j-3)*79+Math.sin(t*.18+j)*140;
   let g=linear(c,0,0,0,h*.86,[[0,'#adf9ef42'],[.34,'#93e8e31a'],[1,'#73cdd700']]);
   path(c,p=>{p.moveTo(from-12,-10);p.lineTo(from+21,-10);p.lineTo(to+95,h*.82);p.lineTo(to-78,h*.82);p.closePath()},g);
 }
 for(let j=0;j<5;j++){const y=5+j*13;path(c,p=>{for(let x=-15;x<=w+30;x+=13){const wave=Math.sin(x*.022+t*.85+j*.6)*(3+j*.93)+Math.sin(x*.011-t*.52)*3;if(x===-15)p.moveTo(x,y+wave);else p.lineTo(x,y+wave);}},null,'#c4fff61f',1.2+j*.16);}
 c.restore();
 // Deep reef silhouettes along the entire lower edge.
 c.fillStyle='#0b3046';path(c,p=>{p.moveTo(0,h);for(let x=0;x<=w+35;x+=25){const u=x/w;let y=h-(Math.pow(Math.abs(u-.5)*2,2.2)*h*.15)-Math.sin(x*.021+2)*8-20;p.lineTo(x,y);}p.lineTo(w,h);p.closePath()},'#0b3046');
 const soil=linear(c,0,h*.8,0,h,[[0,'#14475a00'],[.55,'#16465e'],[1,'#0b293f']]);path(c,p=>{p.moveTo(0,h);for(let x=0;x<=w+20;x+=15)p.lineTo(x,h-18-34*Math.pow(Math.abs(x/w-.5)*2,1.6)-Math.sin(x*.019)*8);p.lineTo(w,h);p.closePath()},soil);
 for(const p of plants){let sx=p.x*w, len=p.len*Math.min(1.25,h/690);kelp(c,sx,h+7,len,Math.sin(t*.8+p.phase)*16+Math.sin(p.phase)*11,p.phase+t*.4,p.thick,p.hue);}
 for(const r of reefs){coral(c,r.x*w,h-2,r.scale*Math.min(1.3,h/650),r.branch,r.hue,r.phase);}
 for(const m of motes){let x=(m.x*w+Math.sin(t*.5+m.phase)*18),y=((m.y-t*m.v)%1+1)%1*h;ell(c,x,y,m.r,m.r,'rgba(193,250,240,'+m.alpha+')');}
 for(const b of ambientBubbles){let x=b.x*w+Math.sin(t*.71+b.phase)*11,y=((b.y-t*b.v)%1+1)%1*(h+40)-15;bubble(c,x,y,b.r,.35);}
 // Shoals, a sea turtle, and a few larger curious fish swim across the same scene.
 for(const f of swimmers){let z=((f.x+t*f.speed)%1.24+1.24)%1.24-.12,x=z*w,y=(f.y+.018*Math.sin(t*.68+f.phase))*h;actualFish(c,x,y,f.sz,f.speed>0?1:-1,f.palette,t+f.phase,f.depth,.07*Math.sin(t*.65+f.phase));}
 let tx=((.85-t*.023)%1.40+1.40)%1.40-.2;turtle(c,tx*w,h*(.57+.027*Math.sin(t*.55)),Math.min(49,w*.047),-1,t,.60);
 for(const f of guides){let x=((f.x+t*f.speed)%1.35+1.35)%1.35-.175,y=(f.y+.045*Math.sin(t*.65+f.phase))*h,dir=f.speed>0?1:-1;
   // Curious fish respond to pointer movement without intercepting a click.
   let dx=pointer.x-x,dy=pointer.y-y,dist=Math.hypot(dx,dy),curious=dist<180&&pointer.x>=0; if(curious){y+=dy*.07;}
   actualFish(c,x,y,Math.min(f.sz,w*.09),dir,f.palette,t+f.phase,.86,clamp((curious?dy*.001:.06*Math.sin(t+f.phase)), -.20,.20));
 }
}
function heroSwim(t){
 // A larger ocean visitor crosses the open dashboard area; it is not tied to a subject.
 if(!heroRect||heroRect.bottom<0||heroRect.top>h||heroRect.width<450)return;
 const r=heroRect,x=r.left+r.width*(.63+.22*Math.sin(t*.55)),y=r.top+r.height*(.46+.12*Math.sin(t*.82+1.7)),dir=Math.cos(t*.55)>0?1:-1;
 c.save();path(c,p=>p.rect(r.left,r.top,r.width,r.height),'#00000000');c.clip();
 const s=Math.min(62,r.width*.074);actualFish(c,x,y,s,dir,0,t*1.1,.94,.09*Math.sin(t*.85));actualFish(c,x-dir*s*1.6,y+s*.58,s*.40,dir,2,t+1,.8,.04*Math.sin(t));c.restore();
}
function drawEffects(t){
 fx.setTransform(dpr,0,0,dpr,0,0);fx.clearRect(0,0,w,h);
 for(let i=bursts.length-1;i>=0;i--){const b=bursts[i],age=t-b.start;if(age>1.65){bursts.splice(i,1);continue;}const u=clamp(age/1.65,0,1),ease=1-(1-u)**3;fx.save();
  let rr=12+ease*100;fx.globalAlpha=(1-u)*.70;ell(fx,b.x,b.y,rr,rr,null,'#c7fff7',2);ell(fx,b.x,b.y,rr*.74,rr*.74,null,'#68e9e6',1.3);fx.restore();
  for(let k=0;k<12;k++){const a=k*TAU/12+b.spin,dist=(35+ease*(35+k*7));let bx=b.x+dist*Math.cos(a),by=b.y+dist*Math.sin(a)-u*75;bubble(fx,bx,by,3+(k%4)*2.3,(1-u)*.85);}
  let dir=b.x>w*.60?-1:1,xx=b.x+dir*(34+ease*190),yy=b.y-26-Math.sin(Math.PI*u)*70-u*36;actualFish(fx,xx,yy,18+8*Math.sin(Math.PI*u),dir,b.palette,t*2,Math.min(1,(1-u)*3),-.14*Math.sin(u*Math.PI));
 }
}
function frame(now){raf=0;const active=playing();if(!active&&!dirty)return;if(active&&now-last<31){queue();return;}const dt=last?Math.min(.09,(now-last)/1000):0;last=now;if(active)time+=exam?dt*.24:dt;dirty=false;if(inOcean()){environment(time);if(!exam)heroSwim(time);drawEffects(time);}if(active)queue();}
function queue(){if(!raf)raf=requestAnimationFrame(frame);}
function invalidate(){dirty=true;queue();}
function measure(){const hero=app.querySelector('.cine-hero');heroRect=hero?hero.getBoundingClientRect():null;}
function resize(){w=Math.max(1,window.innerWidth);h=Math.max(1,window.innerHeight);dpr=Math.min(1.5,window.devicePixelRatio||1,1800/Math.max(w,h));for(const canvas of [backdrop,burstCanvas]){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}measure();invalidate();}
const names={'dashboard':'Dashboard','gk':'General Awareness','todays-gk':"Today's GK",'current-months':'Current Month','monthly':'Monthly Compilations','quant':'Quantitative Aptitude','quant-intel':'Quant PYQ Analysis','english':'English','reasoning':'Reasoning','legal-p1':'Legal · Phase I','legal-p2':'Legal · Phase II','legal-mock':'Legal Mock Tests','legal-sectionals':'Sectional Tests','legal-pyq-practice':'Legal PYQ Practice','descriptive':'Descriptive English','descriptive-legal':'Descriptive Legal','revision':'Revision Vault','performance':'Performance Tracker','flashcards':'Flashcards','live-updates':'Live Updates','exam-info':'Exam Centre','pyq-explorer':'PYQ Archive'};
function pulse(x,y,label,source){
 if(!inOcean()||!playing()||exam)return;
 const bx=clamp(x,12,w-12),by=clamp(y,18,h-18);bursts.push({x:bx,y:by,start:time,spin:Math.random()*TAU,palette:Math.floor(Math.random()*5)});if(bursts.length>5)bursts.shift();
 if(source){source.classList.remove('ocean-pop');void source.offsetWidth;source.classList.add('ocean-pop');setTimeout(()=>source.classList.remove('ocean-pop'),550);}
 if(label){notice.textContent='Diving into '+label;notice.classList.remove('ocean-notice-on');notice.style.left=clamp(bx-82,12,Math.max(12,w-209))+'px';notice.style.top=clamp(by-65,12,h-56)+'px';void notice.offsetWidth;notice.classList.add('ocean-notice-on');status.textContent='Opened '+label;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>notice.classList.remove('ocean-notice-on'),1200);}
 invalidate();
}
function pageReveal(){if(!playing()||exam)return;const target=app.firstElementChild;if(!target)return;target.classList.remove('ocean-page-enter');void target.offsetWidth;target.classList.add('ocean-page-enter');setTimeout(()=>target.classList.remove('ocean-page-enter'),540);}
function refresh(){
 exam=!!app.querySelector('#lm-timer')||app.classList.contains('cine-exam');
 const page=location.hash.slice(1)||'dashboard';app.toggleAttribute('data-ocean-dashboard',page==='dashboard');
 if(page!==lastRoute){let was=lastRoute;lastRoute=page;if(was&&Date.now()-lastTrigger>350){pulse(w*.55,Math.min(h*.30,150),names[page]||'Study section');}if(was)pageReveal();}
 measure();invalidate();
}
let queued=false;function schedule(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;refresh();});}
document.addEventListener('click',event=>{
 const target=event.target.closest('[data-nav],a[href^="#"]');if(!target||target.closest('#search-modal[aria-hidden="true"]'))return;
 const route=target.getAttribute('data-nav')||(target.getAttribute('href')||'').slice(1);if(!route)return;
 if(!inOcean()||!playing()||exam)return;
 const r=target.getBoundingClientRect(),x=event.detail?event.clientX:r.left+r.width*.5,y=event.detail?event.clientY:r.top+r.height*.5;lastTrigger=Date.now();pulse(x,y,names[route]||target.textContent.trim().replace(/\s+/g,' ').slice(0,35)||'Study section',target);
},true);
document.addEventListener('change',e=>{if(e.target.matches('[data-cine-check]')&&e.target.checked){const r=e.target.getBoundingClientRect();pulse(r.right,r.top+r.height/2,'',e.target);}});
window.addEventListener('pointermove',e=>{pointer.x=e.clientX;pointer.y=e.clientY;},{passive:true});
window.addEventListener('pointerout',e=>{if(!e.relatedTarget)pointer={x:-10,y:-10};});
window.addEventListener('resize',resize,{passive:true});window.addEventListener('scroll',()=>{measure();},{passive:true});window.addEventListener('hashchange',schedule);
new MutationObserver(schedule).observe(app,{childList:true,attributes:true,attributeFilter:['class','data-cine-world']});
new MutationObserver(()=>{last=0;bursts.length=0;notice.classList.remove('ocean-notice-on');schedule();}).observe(root,{attributes:true,attributeFilter:['data-siddhi-theme','data-siddhi-motion']});
document.addEventListener('visibilitychange',()=>{last=0;invalidate();});if(motionPref.addEventListener)motionPref.addEventListener('change',()=>{bursts.length=0;last=0;invalidate();});
resize();refresh();
})();
