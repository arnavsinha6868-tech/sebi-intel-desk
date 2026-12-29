/* SIDDHI Living Worlds — original, procedurally modelled realtime characters.
   No videos, sprite sheets, external libraries or network requests. */
(() => {
'use strict';
const root=document.documentElement, app=document.getElementById('app');
if(!app)return;
const TAU=Math.PI*2, clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), lerp=(a,b,t)=>a+(b-a)*t;
const I=()=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
function mul(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o;}
function tr(x,y,z){const a=I();a[12]=x;a[13]=y;a[14]=z;return a;}
function sc(x,y,z){const a=I();a[0]=x;a[5]=y;a[10]=z;return a;}
function rx(a){const m=I(),c=Math.cos(a),s=Math.sin(a);m[5]=c;m[6]=s;m[9]=-s;m[10]=c;return m;}
function ry(a){const m=I(),c=Math.cos(a),s=Math.sin(a);m[0]=c;m[2]=-s;m[8]=s;m[10]=c;return m;}
function rz(a){const m=I(),c=Math.cos(a),s=Math.sin(a);m[0]=c;m[1]=s;m[4]=-s;m[5]=c;return m;}
function trans(x=0,y=0,z=0,ax=0,ay=0,az=0){return mul(tr(x,y,z),mul(ry(ay),mul(rx(ax),rz(az))));}
function rgb(h){const n=parseInt(h.replace('#',''),16);return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];}
const colors={cream:'#ffedc7',warm:'#f7b66c',white:'#fff9e8',dark:'#17253b',eye:'#27334a',gold:'#f8ad43',teal:'#3b9d9e',brown:'#834e39',pink:'#edb3ad'};
function sphereMesh(rows=16,cols=24){
 const v=[],idx=[];for(let j=0;j<=rows;j++){const theta=j*Math.PI/rows,sy=Math.cos(theta),rr=Math.sin(theta);for(let k=0;k<=cols;k++){const phi=k*TAU/cols,x=rr*Math.cos(phi),z=rr*Math.sin(phi);v.push(x,sy,z,x,sy,z);}}
 for(let j=0;j<rows;j++)for(let k=0;k<cols;k++){const a=j*(cols+1)+k,b=a+cols+1;idx.push(a,b,a+1,b,b+1,a+1);}return {v,idx};
}
function cubeMesh(){
 const v=[],idx=[];const faces=[[[0,0,1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]],[[0,0,-1],[1,-1,-1],[-1,-1,-1],[-1,1,-1],[1,1,-1]],[[1,0,0],[1,-1,1],[1,-1,-1],[1,1,-1],[1,1,1]],[[-1,0,0],[-1,-1,-1],[-1,-1,1],[-1,1,1],[-1,1,-1]],[[0,1,0],[-1,1,1],[1,1,1],[1,1,-1],[-1,1,-1]],[[0,-1,0],[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1]]];
 for(const [n,...p] of faces){const k=v.length/6;for(const a of p)v.push(...a,...n);idx.push(k,k+1,k+2,k,k+2,k+3);}return {v,idx};
}
function ringMesh(){
 const v=[],idx=[],N=28,M=10;for(let j=0;j<=N;j++){let a=j*TAU/N;for(let k=0;k<=M;k++){let b=k*TAU/M,n=[Math.cos(a)*Math.cos(b),Math.sin(a)*Math.cos(b),Math.sin(b)];v.push(Math.cos(a)*(0.85+0.15*Math.cos(b)),Math.sin(a)*(0.85+0.15*Math.cos(b)),.15*Math.sin(b),...n);}}
 for(let j=0;j<N;j++)for(let k=0;k<M;k++){let a=j*(M+1)+k,b=a+M+1;idx.push(a,b,a+1,a+1,b,b+1);}return {v,idx};
}
const meshes={ball:sphereMesh(),box:cubeMesh(),ring:ringMesh()};
function compile(gl,type,source){const sh=gl.createShader(type);gl.shaderSource(sh,source);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh;}
class GLStage{
 constructor(canvas){
  this.gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true,preserveDrawingBuffer:false,powerPreference:'low-power'});if(!this.gl)throw Error('WebGL unavailable');const gl=this.gl;
  const vs=compile(gl,gl.VERTEX_SHADER,`attribute vec3 aPos;attribute vec3 aNorm;uniform mat4 uModel;uniform mat4 uVP;uniform mat3 uNormal;varying vec3 vNorm;varying vec3 vPos;void main(){vec4 p=uModel*vec4(aPos,1.);vPos=p.xyz;vNorm=normalize(uNormal*aNorm);gl_Position=uVP*p;}`);
  const fs=compile(gl,gl.FRAGMENT_SHADER,`precision mediump float;varying vec3 vNorm;varying vec3 vPos;uniform vec3 uColor;uniform float uGlow;void main(){vec3 n=normalize(vNorm),l=normalize(vec3(-.55,.9,.8)),fill=normalize(vec3(.8,.2,.5));float df=max(dot(n,l),0.),fi=max(dot(n,fill),0.),rim=pow(1.-max(n.z,0.),3.);float spec=pow(max(dot(n,normalize(l+vec3(0.,0.,1.))),0.),30.);vec3 base=uColor*(.38+.69*df+.20*fi)+vec3(.19,.16,.12)*spec+vec3(.12,.20,.24)*rim;vec3 col=mix(base,uColor*1.18,uGlow);gl_FragColor=vec4(clamp(col,0.,1.),1.);}`);
  const p=gl.createProgram();gl.attachShader(p,vs);gl.attachShader(p,fs);gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));gl.useProgram(p);this.p=p;
  this.a={pos:gl.getAttribLocation(p,'aPos'),norm:gl.getAttribLocation(p,'aNorm')};this.u=Object.fromEntries(['uModel','uVP','uNormal','uColor','uGlow'].map(n=>[n,gl.getUniformLocation(p,n)]));
  this.mesh={};for(const [k,m] of Object.entries(meshes)){const vb=gl.createBuffer(),ib=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(m.v),gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(m.idx),gl.STATIC_DRAW);this.mesh[k]={vb,ib,n:m.idx.length};}
  gl.clearColor(0,0,0,0);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);this.canvas=canvas;this.current='';
 }
 begin(w,h){const gl=this.gl;gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(this.p);const a=w/h,v=2.00,hh=v/Math.max(1,a/1.32),ww=hh*a;const proj=I();proj[0]=1/ww;proj[5]=1/hh;proj[10]=-.09;const view=mul(tr(0,-.10,0),rx(.07));gl.uniformMatrix4fv(this.u.uVP,false,mul(proj,view));this.current='';}
 draw(kind,m,col,glow){const gl=this.gl,k=kind in this.mesh?kind:'ball',mesh=this.mesh[k];if(this.current!==k){gl.bindBuffer(gl.ARRAY_BUFFER,mesh.vb);gl.enableVertexAttribArray(this.a.pos);gl.enableVertexAttribArray(this.a.norm);gl.vertexAttribPointer(this.a.pos,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(this.a.norm,3,gl.FLOAT,false,24,12);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.ib);this.current=k;}
  const norm=[];for(let i=0;i<3;i++){let j=i*4,d=m[j]**2+m[j+1]**2+m[j+2]**2||1;norm.push(m[j]/d,m[j+1]/d,m[j+2]/d);}
  gl.uniformMatrix4fv(this.u.uModel,false,m);gl.uniformMatrix3fv(this.u.uNormal,false,new Float32Array(norm));gl.uniform3fv(this.u.uColor,rgb(col));gl.uniform1f(this.u.uGlow,glow||0);gl.drawElements(gl.TRIANGLES,mesh.n,gl.UNSIGNED_SHORT,0);
 }
 end(){}
 dispose(){const gl=this.gl;try{gl.getExtension('WEBGL_lose_context')?.loseContext();}catch{}}
}
class CanvasStage{
 constructor(canvas){this.canvas=canvas;this.ctx=canvas.getContext('2d');if(!this.ctx)throw Error('No canvas');}
 begin(w,h){this.w=w;this.h=h;this.items=[];this.ctx.clearRect(0,0,w,h);}
 draw(kind,m,col,glow){this.items.push({kind,m,col,glow});}
 end(){const c=this.ctx,w=this.w,h=this.h,a=w/h,v=2.00,hh=v/Math.max(1,a/1.32),f=h/(2*hh);this.items.sort((a,b)=>a.m[14]-b.m[14]);for(const {kind,m,col,glow} of this.items){const x=w/2+m[12]*f,y=h/2-(m[13]-.07*m[14]-.1)*f,sx=Math.max(.003,Math.hypot(m[0],m[1])*f),sy=Math.max(.003,Math.hypot(m[4],m[5])*f),rot=-Math.atan2(m[1],m[0]);if(sx<.3||sy<.3)continue;c.save();c.translate(x,y);c.rotate(rot);c.scale(sx,sy);const g=c.createRadialGradient(-.28,-.35,.03,.12,.12,1.12);g.addColorStop(0,shade(col,.37));g.addColorStop(.43,col);g.addColorStop(1,shade(col,-.42));c.fillStyle=g;c.strokeStyle=col;c.beginPath();if(kind==='box')c.roundRect(-1,-1,2,2,.12);else c.ellipse(0,0,1,1,0,0,TAU);if(kind==='ring'){c.lineWidth=.16;c.stroke();}else c.fill();c.restore();}}
 dispose(){}
}
function shade(col,p){let n=rgb(col);return '#'+n.map(v=>Math.round(clamp((p>0?v+(1-v)*p:v*(1+p)),0,1)*255).toString(16).padStart(2,'0')).join('');}
function painter(stage){
 let root=I();const draw=(kind,x,y,z,sx,sy,sz,color,ax=0,ay=0,az=0,glow=0)=>stage.draw(kind,mul(root,mul(trans(x,y,z,ax,ay,az),sc(sx,sy,sz))),color,glow);
 const ball=(...a)=>draw('ball',...a),box=(...a)=>draw('box',...a),ring=(...a)=>draw('ring',...a);
 function group(x,y,z,ax,ay,az,fn){let old=root;root=mul(root,trans(x,y,z,ax,ay,az));fn();root=old;}
 function eyes(sep,y,z,size,ex,ey,blink,iris='#276d80'){
   for(let sign of [-1,1]){let x=sign*sep;ball(x,y,z,size,size*.99*blink,size*.54,colors.white);if(blink>.16){ball(x+ex*size*.23,y+ey*size*.16,z+size*.48,size*.57,size*.65*blink,size*.25,iris);ball(x+ex*size*.28,y+ey*size*.19,z+size*.66,size*.31,size*.45*blink,size*.16,colors.dark);ball(x+ex*size*.25-size*.14,y+size*.22+ey*size*.14,z+size*.80,size*.14,size*.15,size*.07,'#ffffff',0,0,0,.8);}}
 }
 function cheeks(sep,y,z,size,col='#f2a897'){for(const s of [-1,1])ball(s*sep,y,z,size,size*.37,size*.14,col);}
 function smile(x,y,z,wide,col='#6e3d40'){for(let k=-3;k<=3;k++){let q=k/3;ball(x+q*wide,y+Math.abs(q)**2*wide*.43,z-Math.abs(q)*wide*.07,wide*.18,wide*.07,wide*.04,col,0,0,q*.45);}}
 function ground(x,y,z,sx,sz,color){ball(x,y,z,sx,.025,sz,color);}
 return {ball,box,ring,group,eyes,cheeks,smile,ground};
}
const PALETTE={owl:['#183647','#d5a755'],gk:['#0c7092','#55d5b7'],quant:['#242450','#b2a3f6'],english:['#9d6546','#fbc892'],reasoning:['#6c4da2','#eac3ff'],legal:['#683a69','#ffbb44'],descriptive:['#aa645c','#ffd097']};
function model(scene,p,t){
 const {ball,box,ring,group,eyes,cheeks,smile,ground}=p;
 const {world,px,py,energy,bl}=scene;
 const sw=Math.sin(t*1.7), bob=sw*.09+.13*energy, yaw=.14*Math.sin(t*.8)+px*.23, pitch=-py*.07;
 const wave=Math.sin(t*6+1)*(.22+.48*energy), ey=-py,ex=px;
 // Realtime scenery, including particles and articulated objects, not still backgrounds.
 const bg=PALETTE[world]||PALETTE.owl;
 for(let i=0;i<9;i++){const phase=i*2.39996, x=Math.sin(phase)*2.75+.11*Math.sin(t*.6+phase), y=-1.3+((t*.28+i*.53)%3.2), z=-1.7+(i%3)*.13, r=.035+(i%3)*.028;ball(x,y,z,r,r,r,i%2?bg[1]:'#f7ead4',0,0,0,.7);}
 if(world==='gk'){
   for(let s of [-1,1])for(let j=0;j<3;j++){let x=s*(1.45+j*.18),y=-1.14+j*.13;ball(x,y-.1,-.8,.12,.58,.09,j%2?'#dd89a6':'#5ebc99',0,0,s*.15+Math.sin(t*1.1+j)*.15);}
   group(0,bob,-.01,pitch,yaw,sw*.035,()=>{
    ball(0,-.36,-.12,.86,.67,.6,'#49875b');ball(0,-.34,.25,.73,.57,.44,'#f4cf86');
    for(let j=0;j<5;j++)ball((j-2)*.24,-.38,.625,.08,.32,.025,'#c79558',0,0,-.05*(j-2));
    for(let s of [-1,1]){group(s*.63,-.32,0,0,0,s*(.48+wave*.55),()=>{ball(s*.35,-.05,0,.47,.17,.22,'#65bb82',0,0,s*.18);ball(s*.43,-.03,.145,.15,.07,.06,'#b6d98e');});ball(s*.45,-.92,.03,.25,.17,.29,'#73bb7c',0,0,-s*.22);}
    group(0,.48,.20,0,0,Math.sin(t*1.2)*.035,()=>{ball(0,0,0,.63,.60,.49,'#78c58d');ball(0,-.16,.30,.57,.36,.32,'#a9da91');eyes(.25,.12,.43,.22,ex,ey,bl,'#418866');cheeks(.39,-.11,.51,.12,'#eeb99a');smile(0,-.20,.61,.18,'#456c54');for(let i=0;i<4;i++)ball((i-1.5)*.19,.40,.33,.057,.036,.03,'#e5b978');});
    ball(0,.99,.12,.49,.17,.44,'#e3914b',0,0,-.06);ball(0,1.08,.09,.36,.21,.32,'#efae66');ring(0,1.08,.38,.13,.13,.13,'#d7ece9');
   });
 }else if(world==='quant'){
   for(let i=0;i<3;i++){group((i-1)*1.65,.78+.45*Math.sin(t*1.1+i),-1.05, t*.28+i,t*.57+i,0,()=>{box(0,0,0,.19,.19,.19,['#9e86db','#e9a94b','#70bfc3'][i]);});}
   group(0,bob,0,pitch,yaw,sw*.035,()=>{
    ball(0,-.63,.02,.57,.50,.40,'#cbd9d3');ball(0,-.60,.36,.37,.32,.13,'#548b98');ring(0,-.61,.48,.21,.21,.10,'#e5b96a',0,0,0,.35);
    for(let s of [-1,1])group(s*.45,-.47,.03,0,0,s*(.30+wave*.60),()=>{ball(s*.25,-.13,0,.29,.15,.15,'#b5cbd1');ball(s*.48,-.22,.04,.15,.17,.15,'#f1efd9');});
    ball(0,.13,.02,.78,.70,.52,'#deded5');ball(0,.10,.46,.64,.49,.18,'#142e49');ball(-.27,.21,.61,.18,.19*bl,.078,'#85d9e3',0,0,0,.7);ball(.27,.21,.61,.18,.19*bl,.078,'#85d9e3',0,0,0,.7);ball(-.29+ex*.06,.23+ey*.04,.676,.085,.09*bl,.041,'#edffff',0,0,0,.95);ball(.25+ex*.06,.23+ey*.04,.676,.085,.09*bl,.041,'#edffff',0,0,0,.95);smile(0,-.11,.625,.19,'#a8ebdf');
    ball(0,.87,0,.035,.23,.035,'#bba5df');ball(0,1.09,0,.10,.105,.10,'#f4c768',0,0,0,.75);for(let s of [-1,1]){ball(s*.72,.12,0,.17,.23,.17,'#d8a55f');ring(s*.75,.12,.14,.10,.12,.07,'#71c5c7');}
   });
 }else if(world==='english'){
   for(let i=0;i<4;i++){ball(-1.9+i*.36,-.95,-.9,.16,.30,.15,i%2?'#d09a67':'#edbb7d',0,0,.12);}
   group(0,bob,0,pitch,yaw,sw*.025,()=>{
    ball(0,-.62,.05,.50,.60,.40,'#c68d63');ball(0,-.68,.34,.36,.44,.21,'#f5ddaf');
    for(let s of [-1,1]){ball(s*.37,-1.12,.20,.27,.17,.31,'#c58d68');group(s*.40,-.55,.06,0,0,s*(.35+wave*.45),()=>ball(s*.13,-.20,.15,.18,.30,.21,'#d49e74'));}
    group(0,.12,.04,0,0,.02*sw,()=>{ball(0,0,0,.62,.57,.48,'#d4a076');for(let s of [-1,1])group(s*.31,.43,-.03,0,0,s*(.28+wave*.15),()=>{ball(0,.35,0,.19,.52,.17,'#b8835f');ball(0,.35,.115,.105,.39,.061,'#efb3a6');});ball(0,-.18,.35,.47,.31,.21,'#f4dcb2');eyes(.25,.11,.41,.205,ex,ey,bl,'#886345');ball(0,-.06,.56,.115,.077,.06,'#955b52');smile(0,-.16,.56,.15);cheeks(.39,-.11,.43,.09);});
    // Open recipe book, modelled pages and animated turning cover.
    group(0,-.72,.57,-.56,0,0,()=>{box(-.24,0,0,.25,.055,.34,'#7d586b',0,0,-.08);box(.24,0,0,.25,.055,.34,'#7d586b',0,0,.08);box(-.235,.065,0,.235,.033,.31,'#fff1d0');box(.235,.065,0,.235,.033,.31,'#fff1d0');for(let i=0;i<3;i++){box(-.23,.103,-.18+i*.12,.14,.006,.012,'#b79b82');box(.23,.103,-.18+i*.12,.14,.006,.012,'#b79b82');}});
   });
 }else if(world==='reasoning'){
   for(let i=0;i<5;i++){const a=t*.70+i*TAU/5;ball(1.55*Math.cos(a),.32+.79*Math.sin(a),-.6+.32*Math.sin(a),.19,.19,.19,['#f6bd6d','#7cd3ce','#e7a1da','#cdb1ff','#88c2f3'][i],0,0,0,.4);}
   group(0,bob,.02,pitch,yaw,sw*.08,()=>{
    ball(0,0,0,.53,.62,.37,'#b888e1');
    for(let i=0;i<5;i++){let a=i*TAU/5+Math.PI/2;group(Math.cos(a)*.37,Math.sin(a)*.42,0,0,0,a-Math.PI/2+Math.sin(t*2+i)*.12,()=>ball(0,.27,0,.28,.39,.22,'#c8a2f1'));}ball(0,-.01,.25,.49,.43,.21,'#d8b9f9');eyes(.21,.08,.43,.185,ex,ey,bl,'#7864ae');cheeks(.34,-.13,.43,.10,'#e69fc0');smile(0,-.14,.47,.15,'#72528b');
    for(let s of [-1,1]){group(s*.48,-.28,.02,0,0,s*(.5+wave*.3),()=>ball(s*.23,-.10,0,.25,.12,.14,'#bd92ed'));}
   });
 }else if(world==='legal'){
   for(let s of [-1,1])for(let j=0;j<3;j++){const xx=s*(1.15+j*.36),yy=-1.28+.13*j;ball(xx,yy,-.9,.23,.21,.15,'#eaa53a');for(let k=0;k<5;k++){let a=k*TAU/5+t*.08;ball(xx+.13*Math.cos(a),yy+.13*Math.sin(a),-.76,.11,.10,.07,'#ffc257');}}
   group(0,bob,0,pitch,yaw,sw*.03,()=>{
    ball(0,-.65,.05,.48,.58,.36,'#d88645');ball(0,-.70,.31,.33,.39,.20,'#f7dfb7');ball(0,-.65,-.34,.66,.23,.20,'#c16d3b',0,0,sw*.45-.34);ball(-.53,-.48,-.38,.24,.19,.15,'#f1e2bd');
    for(let s of [-1,1])ball(s*.34,-1.10,.13,.23,.15,.26,'#835340');
    group(0,.20,.04,0,0,sw*.022,()=>{ball(0,0,0,.62,.50,.43,'#e8a05b');for(let s of [-1,1])group(s*.39,.29,-.01,0,0,s*(.34+wave*.12),()=>{ball(0,.28,0,.19,.37,.15,'#ce793c');ball(0,.27,.10,.11,.24,.06,'#edb4a2');});
    for(let s of [-1,1])ball(s*.26,-.15,.33,.31,.23,.18,'#ffe5bd');eyes(.25,.10,.37,.198,ex,ey,bl,'#7c653f');ball(0,-.11,.56,.105,.069,.07,'#64433e');smile(0,-.22,.49,.14,'#854d3f');});
    group(0,-.61,.49,0,0,-.49,()=>{ball(0,-.12,.07,.34,.40,.12,'#9d5634');ball(0,.11,.09,.23,.26,.10,'#b56f41');ball(0,-.035,.183,.105,.105,.029,'#533d34');box(0,.36,.10,.064,.40,.055,'#694a39');box(0,.76,.10,.11,.12,.07,'#8c5b40');for(let j=0;j<4;j++)box((j-1.5)*.026,.20,.177,.006,.49,.004,'#f0ddb1');});
    for(let s of [-1,1])group(s*.40,-.46,.27,0,0,s*(.72+wave*.29),()=>ball(s*.075,-.18,.15,.16,.28,.15,'#d98e47'));
    for(let j=0;j<5;j++){let a=j*TAU/5;ball(.22+.11*Math.cos(a),.72+.08*Math.sin(a),.22,.085,.08,.06,'#f9b83f');}
   });
 }else if(world==='descriptive'){
   for(let j=0;j<5;j++){let x=2.6-((t*.85+j*.9)%5.2);box(x,-1.23,-.42,.22,.023,.05,'#f8ccb4');}
   group(0,-.08+bob*.5,0,0,.20+yaw*.8,sw*.035,()=>{
    for(let s of [-1,1]){ball(s*.68,-.77,.06,.33,.35,.21,'#344254');ball(s*.68,-.77,.25,.22,.22,.055,'#c6c9c7');ring(s*.68,-.77,.29,.17,.17,.08,'#e8b96a');}
    ball(0,-.46,0,.93,.41,.39,'#ce8261');ball(-.29,-.15,-.02,.54,.29,.33,'#e2a06f');ball(-.35,.06,0,.45,.11,.32,'#855e50');
    ball(.48,.07,0,.25,.53,.34,'#dc9466',0,0,-.19);ball(.54,.49,.02,.40,.36,.30,'#efbe82');ball(.54,.49,.255,.34,.29,.107,'#fbe4ab');group(.54,.51,.29,0,0,0,()=>{eyes(.13,.042,.05,.112,ex,ey,bl,'#82774e');smile(0,-.11,.094,.087,'#875e48');});
    box(.49,.74,-.045,.46,.045,.045,'#80544d',0,0,.07);for(let s of [-1,1]){ball(.5+s*.43,.82,-.04,.10,.18,.065,'#cba77c',0,0,-s*.3);ball(.5+s*.49,.97,-.04,.13,.12,.067,'#f1c98d');}
    ball(-.63,-.27,.12,.11,.09,.08,'#ead7ab',0,0,0,.7);ball(.88,-.22,.16,.12,.11,.1,'#ffe2a1',0,0,0,.75);
   });
 }else{
   // The owl is SIDDHI's original study companion, with animated wings and book.
   for(let j=0;j<3;j++)group(-1.38,-1.05+j*.17,-.45,0,.15*Math.sin(j),0,()=>{box(0,0,0,.45,.075,.31,['#8f644c','#597b82','#b88a54'][j]);box(0,.008,.05,.41,.05,.30,'#e9d7af');});
   group(.06,bob,.01,pitch,yaw,sw*.02,()=>{
    ball(0,-.55,0,.64,.66,.48,'#438383');ball(0,-.59,.34,.44,.49,.23,'#e0b071');
    for(let s of [-1,1]){ball(s*.28,-1.05,.14,.22,.11,.25,'#e0aa5e');group(s*.47,-.26,0,0,0,s*(.25+wave*.8),()=>{ball(s*.17,-.18,0,.23,.42,.20,'#4f9b9d',0,0,-s*.37);for(let k=0;k<3;k++)ball(s*.25,-.28-k*.1,.07,.10,.20,.10,'#367d83',0,0,-s*.35);});}
    group(0,.27,.08,0,0,sw*.024,()=>{ball(0,0,0,.72,.64,.52,'#39838e');for(let s of [-1,1]){ball(s*.48,.42,-.01,.20,.34,.21,'#42909a',0,0,-s*.33);ball(s*.26,.015,.38,.35,.38,.18,'#e7b16c');}eyes(.29,.10,.52,.245,ex,ey,bl,'#aa7c44');for(let s of [-1,1])ring(s*.29,.10,.68,.28,.29,.12,'#dcab52');box(0,.12,.685,.10,.029,.024,'#d7a75b');ball(0,-.13,.62,.13,.13,.14,'#ebaa48',0,0,0);ball(0,-.22,.64,.08,.063,.06,'#8e5c36');});
    group(0,-.65,.67,-.45,0,0,()=>{box(-.30,0,0,.31,.055,.37,'#985c3d');box(.30,0,0,.31,.055,.37,'#985c3d');for(let s of [-1,1]){box(s*.29,.06,0,.29,.04,.35,'#f4e3bb',0,0,s*.05);for(let k=0;k<4;k++)box(s*.29,.105,-.20+k*.12,.21,.006,.012,'#b89d77');}});
   });
 }
}
const scenes=new Map(), visible=new Set();
const reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
const playing=()=>root.dataset.siddhiTheme==='cinema'&&root.dataset.siddhiMotion!=='off'&&!reduce.matches&&!document.hidden;
let raf=0,last=0;
function request(){if(!raf)raf=requestAnimationFrame(frame);}
function frame(now){raf=0;const active=playing();if(now-last<32&&active){request();return;}last=now;
 for(const s of visible){if(!s.el.isConnected)continue;if(!active&&!s.dirty)continue;
  const dt=Math.min(.06,(now-(s.last||now))/1000);s.last=now;s.time+=active?dt:0;s.px=lerp(s.px,active?s.tx:0,.15);s.py=lerp(s.py,active?s.ty:0,.15);s.energy=lerp(s.energy,active?(s.hover||now<s.until?1:0):0,.09);
  const phase=(s.time+s.seed)%4.55;const blink=active?Math.max(.075,1-Math.max(0,1-Math.abs(phase-3.87)/.11)*.96):1;s.bl=blink;
  const w=s.canvas.width,h=s.canvas.height;if(w&&h){s.stage.begin(w,h);model(s,painter(s.stage),s.time+s.seed);s.stage.end();}s.dirty=false;
 }
 if(active&&visible.size)request();
}
const observer=new IntersectionObserver(entries=>{for(const e of entries){const s=scenes.get(e.target);if(!s)continue;if(e.isIntersecting){visible.add(s);s.dirty=true;s.last=0;}else visible.delete(s);}request();},{rootMargin:'25px',threshold:.02});
function resize(s){let r=s.el.getBoundingClientRect();if(r.width<5||r.height<5)return;const d=Math.min(1.5,window.devicePixelRatio||1,600/Math.max(r.width,r.height));let w=Math.round(r.width*d),h=Math.round(r.height*d);if(s.canvas.width!==w||s.canvas.height!==h){s.canvas.width=w;s.canvas.height=h;s.dirty=true;}request();}
function mount(el,world,guide=false){
 if(scenes.has(el))return;
 let canvas=document.createElement('canvas');canvas.className='living-canvas';canvas.setAttribute('aria-hidden','true');let stage;
 try{stage=new GLStage(canvas);}catch(err){canvas=document.createElement('canvas');canvas.className='living-canvas';canvas.setAttribute('aria-hidden','true');try{stage=new CanvasStage(canvas);}catch{return;}}
 const s={el,world,canvas,stage,seed:Math.random()*1.8,time:0,px:0,py:0,tx:0,ty:0,energy:0,until:0,hover:false,dirty:true,bl:1};
 scenes.set(el,s);el.append(canvas);el.classList.add('living-ready');el.dataset.livingRenderer=stage instanceof GLStage?'webgl':'canvas';
 s.size=new ResizeObserver(()=>resize(s));s.size.observe(el);observer.observe(el);
 s.move=e=>{const r=el.getBoundingClientRect();s.tx=clamp((e.clientX-r.left)/r.width*2-1,-1,1);s.ty=clamp((e.clientY-r.top)/r.height*2-1,-1,1);s.hover=true;};
 s.leave=()=>{s.tx=s.ty=0;s.hover=false;};el.addEventListener('pointermove',s.move);el.addEventListener('pointerleave',s.leave);
 const parent=el.closest('button')||el;s.parent=parent;s.enter=()=>{s.hover=true;s.until=performance.now()+800};s.unfocus=()=>{s.hover=false;};parent.addEventListener('focusin',s.enter);parent.addEventListener('focusout',s.unfocus);
 if(guide){const btn=document.createElement('button');btn.type='button';btn.className='living-greet';btn.setAttribute('aria-label','Interact with your animated study companion');btn.textContent='Say hello';const bubble=document.createElement('span');bubble.className='living-bubble';bubble.setAttribute('role','status');bubble.hidden=true;el.append(btn,bubble);let n=0;btn.addEventListener('click',()=>{s.until=performance.now()+2700;const messages=['Ready for a 25-minute focus session?','One question at a time. You can do this.','Time to explore another study world!','Small daily steps add up.'];bubble.textContent=messages[n++%messages.length];bubble.hidden=false;clearTimeout(s.to);s.to=setTimeout(()=>bubble.hidden=true,4000);s.dirty=true;request();});}
 resize(s);request();
}
function clean(){for(const [el,s] of scenes){if(!el.isConnected){observer.unobserve(el);s.size.disconnect();s.stage.dispose();visible.delete(s);clearTimeout(s.to);scenes.delete(el);}}}
function refresh(){
 clean();if(root.dataset.siddhiTheme!=='cinema')return;
 const hero=app.querySelector('.cine-hero');if(hero){let node=hero.querySelector('.living-hero-stage');if(!node){node=document.createElement('div');node.className='living-hero-stage';hero.appendChild(node);}mount(node,'owl',true);if(scenes.has(node))hero.classList.add('living-hero');}
 for(const card of app.querySelectorAll('.cine-world')){const area=card.querySelector('.cine-world-art');if(area)mount(area,card.dataset.world);}
 const active=app.dataset.cineWorld;
 if(active&&!app.querySelector('#lm-timer')&&!app.querySelector('.cine-hero')){
  const header=app.querySelector('.sp-header,.lm-header,.lp>header');
  if(header&&!header.querySelector('.living-header-stage')){const node=document.createElement('div');node.className='living-header-stage';header.appendChild(node);mount(node,active);if(scenes.has(node))header.classList.add('living-header');}
  else if(!header&&!app.querySelector('.living-inline-stage')){let container=app.firstElementChild;if(container){let node=document.createElement('div');node.className='living-inline-stage';node.setAttribute('aria-hidden','true');container.insertBefore(node,container.firstChild);mount(node,active);}}
 }
 for(const s of scenes.values()){s.dirty=true;resize(s);}request();
}
let pending=false;function schedule(){if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;refresh();});}
new MutationObserver(schedule).observe(app,{childList:true,attributes:true,attributeFilter:['data-cine-world','class']});
new MutationObserver(schedule).observe(root,{attributes:true,attributeFilter:['data-siddhi-theme','data-siddhi-motion']});
document.addEventListener('visibilitychange',()=>{for(const s of scenes.values()){s.last=0;s.dirty=true;}request();});
if(reduce.addEventListener)reduce.addEventListener('change',schedule);
document.addEventListener('change',e=>{if(e.target.matches('[data-cine-check]')&&e.target.checked){for(const s of visible){s.until=performance.now()+1700;s.dirty=true;}request();}});
document.addEventListener('click',e=>{if(e.target.closest('#cine-timer-start')){for(const s of visible){s.until=performance.now()+1800;s.dirty=true;}request();}});
schedule();
})();
