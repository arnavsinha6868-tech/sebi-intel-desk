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
const bursts=[];let visitorIndex=0;
const roamingVisitors=[{kind:'octopus',y:.59,x:.87,speed:-.022,sz:43,pal:1,phase:.2},{kind:'starfish',y:.72,x:.72,speed:.017,sz:28,pal:1,phase:3},{kind:'turtle',y:.34,x:.44,speed:.023,sz:40,pal:0,phase:1.6},{kind:'crocodile',y:.78,x:.23,speed:.035,sz:32,pal:0,phase:.5},{kind:'whale',y:.22,x:.65,speed:-.027,sz:57,pal:1,phase:2.3},{kind:'mermaid',y:.43,x:.05,speed:.030,sz:38,pal:0,phase:3.1}];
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
// Original animated marine visitors; articulated paths and changing poses each frame.
function friendlyEyes(ctx, x1,x2,y,r,phase,iris='#235b72'){
 let blink=(Math.abs((phase%4.8)-4.55)<.11)?Math.max(.09,Math.abs((phase%4.8)-4.55)/.11):1;
 for(const x of [x1,x2]){ell(ctx,x,y,r,r*blink,radial(ctx,x-r*.3,y-r*.3,r*1.7,'#ffffff','#d7f1e7'));if(blink>.16){let mx=x+r*.20;ell(ctx,mx,y+.01,r*.56,r*.60*blink,iris);ell(ctx,mx+r*.08,y+.017,r*.33,r*.41*blink,'#172d45');ell(ctx,mx+r*.20,y-r*.24,r*.16,r*.17,'#fffef4');}}
}
function octopus(ctx,x,y,s,dir,t,alpha=1,pal=0){
 ctx.save();ctx.translate(x,y);ctx.scale(dir*s,s);ctx.globalAlpha=alpha;ctx.rotate(Math.sin(t*1.4)*.06);
 const shades=[['#fbb6c4','#e5829d','#90547c'],['#e4c5ff','#b08bd8','#685693'],['#91e9d3','#46b5ae','#34798b']][pal%3];
 for(let i=0;i<8;i++){const n=(i-3.5)/3.5,baseX=n*.44, wave=Math.sin(t*2.8+i*.82), tipX=n*(.83+.14*Math.sin(t*1.8+i))+.15*wave,tipY=.82+.25*Math.cos(t*2.1+i*.75),mX=n*.88-.11*wave,mY=.47+.07*Math.sin(t*2.6+i);
  const arm=linear(ctx,baseX,.1,tipX,tipY,[[0,shades[2]],[.35,shades[1]],[1,shades[0]]]);
  ctx.lineCap='round';path(ctx,p=>{p.moveTo(baseX,.13);p.bezierCurveTo(mX,.37,mX*.94,mY,tipX,tipY);p.quadraticCurveTo(tipX+n*.12,tipY+.11,tipX+n*.20,tipY-.08)},null,arm,.145);
  // Suction cups follow the moving arms.
  for(let j=1;j<=4;j++){const f=j/5,q=1-f,px=q*q*q*baseX+3*q*q*f*mX+3*q*f*f*mX*.94+f*f*f*tipX,py=q*q*q*.13+3*q*q*f*.37+3*q*f*f*mY+f*f*f*tipY;ell(ctx,px,py+.029,.035,.024,'#ffe4dace','#b986a675',.009);}
 }
 const shell=ctx.createRadialGradient(-.27,-.59,.04,.04,-.17,.96);shell.addColorStop(0,shades[0]);shell.addColorStop(.55,shades[1]);shell.addColorStop(1,shades[2]);
 path(ctx,p=>{p.moveTo(-.58,-.08);p.bezierCurveTo(-.72,-.72,-.32,-.93,.08,-.86);p.bezierCurveTo(.62,-.88,.78,-.39,.63,-.01);p.bezierCurveTo(.53,.35,-.53,.41,-.58,-.08);p.closePath()},shell);
 for(let i=0;i<5;i++)ell(ctx,-.38+i*.15,-.52+.04*Math.sin(i*1.4),.019,.025,'#fff3d782');
 friendlyEyes(ctx,-.25,.25,-.16,.183,t,'#775e98');ell(ctx,-.41,.03,.105,.05,'#ffe1b68e');ell(ctx,.41,.03,.105,.05,'#ffe1b68e');path(ctx,p=>{p.moveTo(-.14,.095);p.quadraticCurveTo(0,.22,.17,.075)},null,'#654569',.031);ctx.restore();
}
function starfish(ctx,x,y,s,dir,t,alpha=1,pal=0){
 ctx.save();ctx.translate(x,y);ctx.scale(s,s);ctx.globalAlpha=alpha;ctx.rotate(.24*Math.sin(t*.85)+dir*.07);
 const shade=pal%2?['#ffd988','#eaa35b','#ae6a64']:['#ffb9a8','#f28d82','#b95f78'];
 const g=ctx.createRadialGradient(-.21,-.34,.02,.04,.11,1.22);g.addColorStop(0,shade[0]);g.addColorStop(.58,shade[1]);g.addColorStop(1,shade[2]);
 const pts=[];for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=i%2?.44:1.02+.045*Math.sin(t*2+i);pts.push([Math.cos(a)*r,Math.sin(a)*r]);}
 path(ctx,p=>{const N=pts.length;for(let i=0;i<N;i++){const a=pts[(i+N-1)%N],b=pts[i],d=pts[(i+1)%N],start=[mix(a[0],b[0],.73),mix(a[1],b[1],.73)],end=[mix(b[0],d[0],.27),mix(b[1],d[1],.27)];if(!i)p.moveTo(...start);else p.lineTo(...start);p.quadraticCurveTo(...b,...end);}p.closePath()},g,'#ffdfa69e',.02);
 for(let i=0;i<5;i++){let a=-Math.PI/2+i*TAU/5;for(let j=1;j<=4;j++){let r=.40+j*.116;ell(ctx,r*Math.cos(a),r*Math.sin(a),.021,.025,'#fff0cd91');}}
 friendlyEyes(ctx,-.18,.18,-.07,.13,t,'#8f544e');ell(ctx,-.31,.09,.06,.027,'#ffc2ad');ell(ctx,.31,.09,.06,.027,'#ffc2ad');path(ctx,p=>{p.moveTo(-.11,.12);p.quadraticCurveTo(0,.23,.12,.12)},null,'#844e54',.025);ctx.restore();
}
function whale(ctx,x,y,s,dir,t,alpha=1,pal=0){
 ctx.save();ctx.translate(x,y);ctx.scale(dir*s,s);ctx.globalAlpha=alpha;ctx.rotate(.055*Math.sin(t*.75));
 const shade=pal%2?['#91c7df','#4a85af','#33567d']:['#96dfdb','#4a9ba9','#316580'];
 const water=ctx.createRadialGradient(.14,-.38,.05,-.03,.1,1.5);water.addColorStop(0,shade[0]);water.addColorStop(.52,shade[1]);water.addColorStop(1,shade[2]);
 const flap=.15*Math.sin(t*3);
 // A flexible fluke drives the whale forward.
 path(ctx,p=>{p.moveTo(-.84,.04);p.bezierCurveTo(-1.15,.09,-1.35,-.02,-1.59,-.24+flap);p.bezierCurveTo(-1.81,-.52+flap,-2.09,-.40+flap,-2.02,-.22+flap);p.quadraticCurveTo(-1.78,-.10+flap,-1.66,.04);p.quadraticCurveTo(-1.95,.14+flap,-2.05,.44+flap);p.quadraticCurveTo(-1.78,.47+flap,-1.57,.19+flap);p.bezierCurveTo(-1.11,.35,-.92,.27,-.74,.21);p.closePath()},water);
 path(ctx,p=>{p.moveTo(-1.14,.15);p.bezierCurveTo(-.97,-.41,-.46,-.65,.30,-.61);p.bezierCurveTo(1.01,-.61,1.34,-.23,1.18,.22);p.bezierCurveTo(1.03,.61,.42,.74,-.28,.58);p.bezierCurveTo(-.82,.46,-.95,.27,-1.14,.15);p.closePath()},water);
 path(ctx,p=>{p.moveTo(-.79,.36);p.bezierCurveTo(-.12,.26,.78,.29,1.15,.12);p.bezierCurveTo(1.08,.52,.56,.66,.05,.61);p.quadraticCurveTo(-.42,.57,-.79,.36);p.closePath()},linear(ctx,0,.23,0,.65,[[0,'#dcf1e7'],[1,'#9cc6cd']]));
 for(let j=0;j<4;j++)path(ctx,p=>{p.moveTo(.37-j*.18,.32);p.quadraticCurveTo(.40-j*.19,.45,.46-j*.18,.51)},null,'#608ba49e',.018);
 ctx.save();ctx.translate(-.21,.29);ctx.rotate(.12+Math.sin(t*2.8)*.31);path(ctx,p=>{p.moveTo(0,0);p.quadraticCurveTo(-.25,.47,-.57,.51);p.quadraticCurveTo(-.52,.21,-.19,-.04);p.closePath()},shade[1]);ctx.restore();
 path(ctx,p=>{p.moveTo(-.74,-.43);p.quadraticCurveTo(-.91,-.75,-.61,-.53);p.lineTo(-.48,-.51);p.closePath()},shade[1]);
 ell(ctx,.74,-.16,.16,.17,'#e6f6e9');ell(ctx,.79,-.16,.085,.105,'#25445e');ell(ctx,.81,-.195,.028,.034,'#fff');ell(ctx,.47,.06,.11,.047,'#ffb7a275');path(ctx,p=>{p.moveTo(.80,.19);p.quadraticCurveTo(.97,.29,1.10,.13)},null,'#355b73',.024);
 // Small animated bubbles from the blowhole.
 for(let i=0;i<3;i++){let p=(t*.55+i/3)%1;bubble(ctx,.14+p*.11,-.61-p*.39,.032+.021*p,(1-p)*.70);}
 ctx.restore();
}
function crocodile(ctx,x,y,s,dir,t,alpha=1,pal=0){
 ctx.save();ctx.translate(x,y);ctx.scale(dir*s,s);ctx.globalAlpha=alpha;ctx.rotate(.035*Math.sin(t*1.2));
 const skin=ctx.createRadialGradient(.17,-.35,.04,-.1,.1,1.55);skin.addColorStop(0,'#c6e9a2');skin.addColorStop(.4,'#77b98b');skin.addColorStop(1,'#3b897c');
 const sway=.23*Math.sin(t*3);
 path(ctx,p=>{p.moveTo(-.57,.06);p.bezierCurveTo(-1.06,.03,-1.31,.26+sway,-1.93,.03+sway);p.bezierCurveTo(-1.55,.45+sway,-1.05,.35,-.50,.24);p.closePath()},skin);
 for(let i=0;i<4;i++){const side=i<2?-1:1;let a=i%2?.41:-.43;ctx.save();ctx.translate(a,.17+side*.055);ctx.rotate(side*(.34+.36*Math.sin(t*2.8+i)));ell(ctx,-.11,.21,.19,.31,'#5ca48a');ell(ctx,-.17,.44,.20,.095,'#83bc8e');ctx.restore();}
 ell(ctx,-.13,.05,.78,.38,skin);ell(ctx,.09,.18,.50,.19,'#e2e1a3');
 for(let i=0;i<6;i++){let x=-.69+i*.20;path(ctx,p=>{p.moveTo(x-.10,-.23);p.quadraticCurveTo(x,-.49,x+.11,-.24);p.closePath()},'#428579');}
 path(ctx,p=>{p.moveTo(.38,-.30);p.bezierCurveTo(.54,-.52,.92,-.48,.98,-.20);p.quadraticCurveTo(1.57,-.28,1.65,-.02);p.bezierCurveTo(1.65,.21,1.01,.35,.61,.25);p.quadraticCurveTo(.31,.24,.38,-.30);p.closePath()},skin);
 path(ctx,p=>{p.moveTo(.79,.12);p.quadraticCurveTo(1.36,.14,1.61,.025);p.quadraticCurveTo(1.49,.29,.78,.25);p.closePath()},'#dfe5b5');
 path(ctx,p=>{p.moveTo(.84,.10);p.quadraticCurveTo(1.30,.16,1.60,.018)},null,'#3d7265',.027);
 for(let j=0;j<3;j++)path(ctx,p=>{const k=.99+j*.15;p.moveTo(k,.10);p.lineTo(k+.045,.165);p.lineTo(k+.090,.10);p.closePath()},'#ffffe4');
 ell(ctx,.65,-.28,.17,.19,'#d0e5a4');ell(ctx,.81,-.23,.16,.18,'#d0e5a4');ell(ctx,.71,-.27,.101,.13,'#f6f9d7');ell(ctx,.86,-.23,.101,.12,'#f6f9d7');ell(ctx,.74,-.27,.049,.081,'#254f50');ell(ctx,.89,-.23,.052,.075,'#254f50');ell(ctx,.75,-.31,.018,.025,'#fff');ell(ctx,.90,-.27,.018,.025,'#fff');ell(ctx,1.43,-.10,.043,.027,'#557b6d');
 for(let i=0;i<5;i++)ell(ctx,-.39+i*.19,.02+.05*Math.sin(i),.037,.027,'#d4e1a25a');ctx.restore();
}
function mermaid(ctx,x,y,s,dir,t,alpha=1,pal=0){
 ctx.save();ctx.translate(x,y);ctx.scale(dir*s,s);ctx.globalAlpha=alpha;ctx.rotate(.075*Math.sin(t*1.05));
 const tail=linear(ctx,0,.06,0,1.25,[[0,'#bbefde'],[.34,'#65cbbd'],[.76,'#438eac'],[1,'#4b6caa']]);
 const sway=Math.sin(t*2.4)*.23;
 // The tail is an articulated flexible curve, with a translucent swishing fluke.
 path(ctx,p=>{p.moveTo(-.28,.13);p.bezierCurveTo(-.35,.53,-.28+sway,.84,-.68+sway,1.05);p.quadraticCurveTo(-.34+sway,1.16,-.08+sway,.91);p.bezierCurveTo(.15,.69,.33,.38,.24,.12);p.closePath()},tail);
 path(ctx,p=>{p.moveTo(-.57+sway,.97);p.quadraticCurveTo(-.98+sway,.75,-1.06+sway,.96);p.quadraticCurveTo(-.91+sway,1.30,-.55+sway,1.11);p.quadraticCurveTo(-.50+sway,1.39,-.17+sway,1.44);p.quadraticCurveTo(-.09+sway,1.17,-.43+sway,.99);p.closePath()},linear(ctx,-.8,1,-.3,1.45,[[0,'#d3faff'],[.5,'#82d7db'],[1,'#6e8ec7']]));
 for(let i=0;i<4;i++)for(let j=0;j<3;j++){let y=.3+i*.16,xx=(j-1)*(.15-i*.018)+sway*i*.18;path(ctx,p=>{p.moveTo(xx-.055,y);p.quadraticCurveTo(xx,y+.08,xx+.055,y)},null,'#e3fff490',.014);}
 // Flowing violet-blue hair (not based on any film character).
 const hair=linear(ctx,-.4,-1, .3,.5,[[0,'#a49be0'],[.4,'#605e9c'],[1,'#424e80']]);
 path(ctx,p=>{p.moveTo(-.34,-.68);p.bezierCurveTo(-.70,-.65,-.54+sway,-.10,-.88+sway,.09);p.bezierCurveTo(-.45+sway,.32,-.14,.13,.24,.18);p.bezierCurveTo(.49,-.05,.64,-.52,.34,-.81);p.quadraticCurveTo(0,-1.30,-.34,-.68);p.closePath()},hair);
 const skin=ctx.createRadialGradient(.13,-.56,.02,-.06,-.02,.80);skin.addColorStop(0,'#ffe7c5');skin.addColorStop(.50,'#efb58e');skin.addColorStop(1,'#c0827d');
 ctx.lineCap='round';
 for(const a of [-1,1]){const f=Math.sin(t*2+a)*.15;path(ctx,p=>{p.moveTo(a*.20,-.06);p.quadraticCurveTo(a*.44,-.02+f,a*(.57+.06*Math.sin(t*2)),.04+f);p.quadraticCurveTo(a*.70,-.07+f,a*.76,-.19+f)},null,skin,.105);ell(ctx,a*.76,-.19+f,.065,.069,skin);}
 ell(ctx,0,-.045,.25,.32,skin);ell(ctx,0,-.27,.102,.16,skin);
 // Full coverage, pearly sea-glass bodice.
 path(ctx,p=>{p.moveTo(-.25,-.11);p.quadraticCurveTo(-.10,-.22,0,-.09);p.quadraticCurveTo(.13,-.25,.25,-.11);p.lineTo(.24,.17);p.quadraticCurveTo(0,.31,-.25,.17);p.closePath()},linear(ctx,-.2,-.16,.24,.23,[[0,'#ffe5ab'],[.40,'#dabb82'],[1,'#a480bd']]));
 ell(ctx,0,.075,.055,.055,'#e7faff');
 ell(ctx,0,-.60,.385,.421,skin);
 path(ctx,p=>{p.moveTo(-.39,-.63);p.bezierCurveTo(-.48,-1.04,-.04,-1.14,.28,-.98);p.quadraticCurveTo(.49,-.80,.36,-.50);p.quadraticCurveTo(.31,-.79,.08,-.88);p.quadraticCurveTo(-.12,-.59,-.39,-.63);p.closePath()},hair);
 friendlyEyes(ctx,-.14,.15,-.59,.105,t,'#547fa2');ell(ctx,-.25,-.46,.058,.025,'#f7a6a0');ell(ctx,.25,-.46,.058,.025,'#f7a6a0');path(ctx,p=>{p.moveTo(-.075,-.445);p.quadraticCurveTo(.015,-.36,.09,-.445)},null,'#ad686f',.021);
 for(let j=0;j<5;j++){let a=j*TAU/5,px=.29+.055*Math.cos(a),py=-.85+.055*Math.sin(a);ell(ctx,px,py,.046,.044,'#ffdea0');}ell(ctx,.29,-.85,.037,.037,'#fff5d5');
 ctx.restore();
}
const creatureKinds=['octopus','starfish','turtle','crocodile','whale','mermaid','fish'];
function oceanCreature(ctx,kind,x,y,s,dir,t,alpha=1,pal=0){
 if(kind==='octopus')octopus(ctx,x,y,s,dir,t,alpha,pal);
 else if(kind==='starfish')starfish(ctx,x,y,s,dir,t,alpha,pal);
 else if(kind==='turtle')turtle(ctx,x,y,s,dir,t,alpha);
 else if(kind==='crocodile')crocodile(ctx,x,y,s,dir,t,alpha,pal);
 else if(kind==='whale')whale(ctx,x,y,s,dir,t,alpha,pal);
 else if(kind==='mermaid')mermaid(ctx,x,y,s,dir,t,alpha,pal);
 else actualFish(ctx,x,y,s,dir,pal,t,alpha,.055*Math.sin(t));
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
 for(const v of roamingVisitors){let x=((v.x+t*v.speed)%1.48+1.48)%1.48-.24,y=(v.y+.035*Math.sin(t*.69+v.phase))*h;const dx=pointer.x-x*w,dy=pointer.y-y;if(pointer.x>=0&&Math.hypot(dx,dy)<180)y+=dy*.09;oceanCreature(c,v.kind,x*w,y,Math.min(v.sz,w*.078),v.speed>0?1:-1,t+v.phase,.70,v.pal);}
 for(const f of guides){let x=((f.x+t*f.speed)%1.35+1.35)%1.35-.175,y=(f.y+.045*Math.sin(t*.65+f.phase))*h,dir=f.speed>0?1:-1;
   // Curious fish respond to pointer movement without intercepting a click.
   let dx=pointer.x-x,dy=pointer.y-y,dist=Math.hypot(dx,dy),curious=dist<180&&pointer.x>=0; if(curious){y+=dy*.07;}
   actualFish(c,x,y,Math.min(f.sz,w*.09),dir,f.palette,t+f.phase,.86,clamp((curious?dy*.001:.06*Math.sin(t+f.phase)), -.20,.20));
 }
}
function heroSwim(t){
 // One open window into the same ocean: all seven species move independently.
 if(!heroRect||heroRect.bottom<0||heroRect.top>h||heroRect.width<260)return;
 const r=heroRect,narrow=r.width<480;
 const visitors=[
   {kind:'whale',x:.72,y:.20,s:47,dx:.070,dy:.05,phase:.5,pal:1},
   {kind:'turtle',x:.65,y:.44,s:36,dx:.058,dy:.07,phase:2.1,pal:0},
   {kind:'octopus',x:.82,y:.70,s:42,dx:.048,dy:.065,phase:4.2,pal:1},
   {kind:'mermaid',x:.90,y:.40,s:39,dx:.030,dy:.065,phase:1.4,pal:0},
   {kind:'crocodile',x:.65,y:.83,s:30,dx:.055,dy:.045,phase:3,pal:0},
   {kind:'starfish',x:.95,y:.74,s:25,dx:.023,dy:.07,phase:4,pal:0},
   {kind:'fish',x:.85,y:.15,s:25,dx:.075,dy:.055,phase:2.9,pal:2}
 ];
 c.save();c.beginPath();c.rect(r.left,r.top,r.width,r.height);c.clip();
 if(narrow){for(let j=0;j<3;j++){let v=visitors[(j+Math.floor(t/9)*3)%visitors.length],x=r.left+r.width*(.19+j*.31+.045*Math.sin(t*.65+j)),y=r.top+r.height*(.16+.06*Math.sin(t*.8+j));oceanCreature(c,v.kind,x,y,Math.min(v.s*.64,r.width*.072),Math.cos(t*.6+j)>0?1:-1,t+v.phase,.90,v.pal);}}
 else for(const v of visitors){let x=r.left+r.width*(v.x+v.dx*Math.sin(t*.44+v.phase)),y=r.top+r.height*(v.y+v.dy*Math.sin(t*.84+v.phase)),dir=Math.cos(t*.44+v.phase)>0?1:-1;oceanCreature(c,v.kind,x,y,Math.min(v.s,r.width*.073),dir,t+v.phase,.96,v.pal);}
 c.restore();
}
function drawEffects(t){
 fx.setTransform(dpr,0,0,dpr,0,0);fx.clearRect(0,0,w,h);
 if(exam){bursts.length=0;return;}
 // Ambient bubbles at the viewport edges stay visible on every reading page.
 if(playing())for(let j=0;j<7;j++){const x=j%2?11+Math.sin(t*.55+j)*5:w-11+Math.sin(t*.6+j)*5,y=h-((j*111+t*(17+j*2))%(h+24));bubble(fx,x,y,3+(j%3)*2,.32);}
 // A small ocean animal occasionally peeks in from the side without covering the questions.
 if(!heroRect&&playing()){
   const k=creatureKinds[Math.floor(t/8)%creatureKinds.length],u=t%8,peek=Math.sin(Math.PI*clamp((u-.6)/6.8,0,1));
   if(peek>.08)oceanCreature(fx,k,w+14-19*peek,h*(.30+.30*(.5+.5*Math.sin(t*.33))),17,-1,t,.55*peek,2);
 }
 for(let i=bursts.length-1;i>=0;i--){const b=bursts[i],age=t-b.start;if(age>2.2){bursts.splice(i,1);continue;}const u=clamp(age/2.2,0,1),ease=1-(1-u)**3;fx.save();
  const rr=10+ease*94;fx.globalAlpha=(1-u)*.66;ell(fx,b.x,b.y,rr,rr,null,'#c7fff7',2);ell(fx,b.x,b.y,rr*.74,rr*.74,null,'#68e9e6',1.3);fx.restore();
  for(let k=0;k<12;k++){const a=k*TAU/12+b.spin,dist=(28+ease*(32+k*6));let bx=b.x+dist*Math.cos(a),by=b.y+dist*Math.sin(a)-u*75;bubble(fx,bx,by,3+(k%4)*2.3,(1-u)*.85);}
  let dir=b.x>w*.60?-1:1,xx=clamp(b.x+dir*(18+ease*160),35,w-35),yy=clamp(b.y-10-Math.sin(Math.PI*u)*77-u*41,38,h-38),scale=(b.kind==='whale'||b.kind==='crocodile'?32:b.kind==='mermaid'?30:34);
  oceanCreature(fx,b.kind,xx,yy,scale*(.42+.59*Math.min(1,u*7)+.14*Math.sin(Math.PI*u)),dir,t*1.8,Math.min(1,(1-u)*4),b.palette);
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
 const bx=clamp(x,12,w-12),by=clamp(y,18,h-18);const kind=creatureKinds[visitorIndex++%creatureKinds.length];burstCanvas.dataset.lastCreature=kind;bursts.push({x:bx,y:by,start:time,spin:Math.random()*TAU,palette:Math.floor(Math.random()*5),kind});if(bursts.length>5)bursts.shift();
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
 const hit=event.target;if(!(hit instanceof Element)||!inOcean()||!playing()||exam)return;
 if(hit.closest('input:not([type=checkbox]):not([type=radio]),textarea,select,[contenteditable],#search-modal,#pyq-modal'))return;
 if(hit.closest('[disabled],[aria-disabled="true"]')||window.getSelection()?.toString())return;
 if(hit.closest('label')&&!hit.matches('input'))return; // the label will activate its input.
 const target=hit.closest('[data-nav],a[href^="#"]'),control=hit.closest('button,a,input[type=checkbox],input[type=radio],summary,[role=button]');
 if(!control&&!target&&!event.detail)return;
 const chosen=target||control||hit,r=chosen.getBoundingClientRect(),x=event.detail?event.clientX:r.left+r.width*.5,y=event.detail?event.clientY:r.top+r.height*.5;
 const route=target?.getAttribute('data-nav')||(target?.getAttribute('href')||'').slice(1);
 if(route){lastTrigger=Date.now();pulse(x,y,names[route]||target.textContent.trim().replace(/\s+/g,' ').slice(0,35)||'Study section',target);}
 else if(control?.id!=='cine-motion-toggle'&&control?.id!=='cine-theme-toggle')pulse(x,y,'',control);
},true);
window.addEventListener('pointermove',e=>{pointer.x=e.clientX;pointer.y=e.clientY;},{passive:true});
window.addEventListener('pointerout',e=>{if(!e.relatedTarget)pointer={x:-10,y:-10};});
window.addEventListener('resize',resize,{passive:true});window.addEventListener('scroll',()=>{measure();},{passive:true});window.addEventListener('hashchange',schedule);
new MutationObserver(schedule).observe(app,{childList:true,attributes:true,attributeFilter:['class','data-cine-world']});
new MutationObserver(()=>{last=0;bursts.length=0;notice.classList.remove('ocean-notice-on');schedule();}).observe(root,{attributes:true,attributeFilter:['data-siddhi-theme','data-siddhi-motion']});
document.addEventListener('visibilitychange',()=>{last=0;invalidate();});if(motionPref.addEventListener)motionPref.addEventListener('change',()=>{bursts.length=0;last=0;invalidate();});
resize();refresh();
})();
