(() => {
'use strict';
if(window.__angelIntroStarted || !document.body) return;
window.__angelIntroStarted=true;
const assetSources=/*__ANGEL_INTRO_ASSETS__*/{};
const host=document.createElement('div');
host.id='angel-intro-overlay';
host.style.cssText='position:fixed;inset:0;z-index:2147483647;background:#050505;display:grid;place-items:center;opacity:1;transition:opacity .35s;isolation:isolate;overflow:hidden;';
const shadow=host.attachShadow({mode:'open'});
shadow.innerHTML='<style>:host{color-scheme:dark}canvas{height:100%;width:100%;object-fit:contain;display:block;position:absolute;inset:0}button{position:absolute;right:max(18px,env(safe-area-inset-right));bottom:max(18px,env(safe-area-inset-bottom));min-width:44px;min-height:44px;border:1px solid #d7b56b88;background:#14120e;color:#f7e2a7;font:14px system-ui;border-radius:24px;padding:8px 15px;cursor:pointer}button:focus-visible{outline:2px solid gold}</style><canvas aria-hidden="true"></canvas><button type="button" aria-label="Passer l’animation">Passer</button>';
const canvas=shadow.querySelector('canvas'),ctx=canvas.getContext('2d'),W=390,H=844;
if(!ctx)return;
const d=Math.min(window.devicePixelRatio||1,2);
canvas.width=Math.round(W*d);canvas.height=Math.round(H*d);ctx.setTransform(d,0,0,d,0,0);
document.body.append(host);
let ended=false,raf=0,watchdog=0,preloadTimeout=0;
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function finish(immediate=false){
 if(ended)return;ended=true;cancelAnimationFrame(raf);clearTimeout(watchdog);clearTimeout(preloadTimeout);
 document.removeEventListener('keydown',onKey);document.removeEventListener('visibilitychange',onVisibility);
 host.style.pointerEvents='none';host.style.opacity='0';
 if(immediate||reduced)host.remove();else setTimeout(()=>host.remove(),400);
}
function onKey(e){if(e.key==='Escape'){e.preventDefault();finish(true)}}
function onVisibility(){if(document.hidden)finish(true)}
shadow.querySelector('button').addEventListener('click',()=>finish(true));
document.addEventListener('keydown',onKey);
document.addEventListener('visibilitychange',onVisibility);
watchdog=setTimeout(()=>finish(true),4800);
preloadTimeout=setTimeout(()=>finish(true),1600);
const themes={standard:{label:'Signature',color:'#d7a244',message:''},christmas:{label:'Noël',color:'#65b08a',message:'Joyeux Noël'},newyear:{label:'Nouvel An',color:'#b7a1fa',message:'Bonne année'},valentine:{label:'Saint-Valentin',color:'#ee7498',message:'Bonne Saint-Valentin'},birthday:{label:'Anniversaire',color:'#bb87ea',message:'Joyeux anniversaire'},haiti:{label:'Haïti',color:'#607de7',message:'Honneur à Haïti'}};
let theme='standard';
const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n)),ease=n=>1-Math.pow(1-clamp(n),3),mix=(a,b,t)=>a+(b-a)*t;
function seeded(i){return ((Math.sin(i*127.1+311.7)*43758.5453)%1+1)%1}
function glow(x,y,r,color,opacity=1){ctx.save();ctx.globalAlpha=opacity;let g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'transparent');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);ctx.restore()}
function star(x,y,r,c){ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(x,y-r);ctx.quadraticCurveTo(x+r*.18,y-r*.18,x+r,y);ctx.quadraticCurveTo(x+r*.18,y+r*.18,x,y+r);ctx.quadraticCurveTo(x-r*.18,y+r*.18,x-r,y);ctx.quadraticCurveTo(x-r*.18,y-r*.18,x,y-r);ctx.fill()}
function scene(p){let th=themes[theme];let bg=ctx.createLinearGradient(0,0,0,H);bg.addColorStop(0,'#050506');bg.addColorStop(.5,theme==='christmas'?'#0a1716':theme==='valentine'?'#210b14':theme==='haiti'?'#101427':'#140f0a');bg.addColorStop(1,'#040405');ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);glow(195,405,234,theme==='standard'?'#704b20':th.color,.22);if(theme==='haiti'){glow(100,140,270,'#263ca6',.50);glow(290,674,260,'#a22535',.45)}
for(let i=0;i<92;i++){let x=seeded(i+4)*W,y=seeded(i+140)*H,s=seeded(i+270),t=clamp(p*4),r=.4+s*1.7; if(theme==='christmas'){y=(y+p*110)%H;ctx.fillStyle='rgba(225,241,255,'+(.18+s*.6)+')';}else{x=mix(x,195+(x-195)*.68,t*.36);y=mix(y,403+(y-403)*.65,t*.36);ctx.fillStyle='rgba(246,197,106,'+(.10+s*.5)+')'}ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();}
if(theme==='christmas'){for(let i=0;i<6;i++){let x=i*82-10,y=H-90+(i%2)*40;ctx.fillStyle='#122b22';for(let j=0;j<3;j++){ctx.beginPath();ctx.moveTo(x,y-130+j*35);ctx.lineTo(x-35-j*10,y-43+j*25);ctx.lineTo(x+35+j*10,y-43+j*25);ctx.fill()}}}
if(theme==='newyear'){for(let j=0;j<4;j++){let x=50+j*100,y=170+seeded(j)*440,r=(28+seeded(j+20)*57)*ease(p*1.8);for(let i=0;i<24;i++){let a=i*Math.PI/12;ctx.strokeStyle=j%2?'#c8a2ef88':'#f8c36c99';ctx.beginPath();ctx.moveTo(x+Math.cos(a)*r*.48,y+Math.sin(a)*r*.48);ctx.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r);ctx.stroke()}}}
if(theme==='valentine'||theme==='birthday'){for(let i=0;i<24;i++){let x=seeded(i+520)*W,y=(seeded(i+580)*H+p*80)%H;ctx.save();ctx.translate(x,y);ctx.rotate(seeded(i+600)*4);ctx.globalAlpha=.34;ctx.fillStyle=i%2?'#f0ca72':th.color;if(theme==='birthday')ctx.fillRect(-3,-5,6,10);else{ctx.beginPath();ctx.moveTo(0,5);ctx.bezierCurveTo(-13,-5,-4,-12,0,-5);ctx.bezierCurveTo(4,-12,13,-5,0,5);ctx.fill()}ctx.restore()}}
}
// Original logo split into independent transparent layers; final frame is the original composite.
const names=['complete','assembled','a','c','wing-left','wing-right','wordmark','t','v','star'];
const logo=Object.fromEntries(names.map(n=>[n,new Image()]));
const logoReady=Promise.all(names.map(n=>new Promise((resolve,reject)=>{logo[n].onload=resolve;logo[n].onerror=reject;logo[n].src=assetSources[n]})));
let loaded=false;
const logoScale=350/1141,logoX=20,logoY=255;
function piece(name,px,py,{dx=0,dy=0,angle=0,sx=1,sy=1,opacity=1}={}){
  const x=logoX+(px-75)*logoScale,y=logoY+(py-800)*logoScale;
  ctx.save();ctx.globalAlpha=clamp(opacity);ctx.translate(x+dx,y+dy);ctx.rotate(angle);ctx.scale(sx,sy);ctx.drawImage(logo[name],logoX-x,logoY-y,350,1050*logoScale);ctx.restore();
}
function draw(p,staticMode=false){
  ctx.clearRect(0,0,W,H);scene(staticMode?1:p);
  if(!loaded)return;
  const q=staticMode?1:clamp((p-.07)/.65),w=ease(q),remain=1-w;
  const starX=logoX+(646-75)*logoScale,starY=logoY+(875-800)*logoScale;
  if(staticMode){
    piece('complete',646,875);
  }else if(p>=.76){
    // Everything is at rest before the finishing star lights up.
    piece('assembled',646,875);
    const spark=clamp((p-.76)/.20);
    if(spark>0){
      piece('star',646,875,{opacity:ease(spark)});
      const flash=Math.sin(Math.PI*spark);
      glow(starX,starY,64,'#efb43d',.65*flash);
      glow(starX,starY,26,'#fff5c4',.95*flash);
      ctx.save();ctx.globalAlpha=flash;star(starX,starY,30+28*flash,'#fff2bb');ctx.restore();
    }
    if(p>=.96)piece('complete',646,875);
  }else{
    const cProgress=ease(clamp((p-.04)/.68)),cRemain=1-cProgress;
    // The C itself acts as the halo: a flattened rotating orbital form, then settles into the monogram.
    piece('a',680,1260,{opacity:ease((p-.23)/.38),dy:12*remain,sx:.92+.08*w,sy:.92+.08*w});
    piece('c',570,1160,{dy:-102*cRemain,angle:-Math.PI*4*cRemain,sy:.24+.76*cProgress,sx:.75+.25*cProgress,opacity:clamp((p-.025)/.1)});
    // Both wings use a fold/unfold rotation at the base, like a wrist.
    piece('wing-left',429,1391,{angle:1.12*remain,sx:.16+.84*w,sy:.66+.34*w,opacity:clamp(q*5)});
    piece('wing-right',861,1391,{angle:-1.12*remain,sx:.16+.84*w,sy:.66+.34*w,opacity:clamp(q*5)});
    piece('wordmark',645,1575,{opacity:ease((p-.16)/.45),dy:9*remain});
    // Independent yaw around the vertical axis. The cubic stopping curve has zero velocity at q=1.
    for(const [name,px,turns,dir] of [['t',555,3,1],['v',727,3,-1]]){
      const theta=dir*2*Math.PI*turns*Math.pow(1-q,3);
      let width=Math.cos(theta);if(Math.abs(width)<.035)width=.035*Math.sign(width||1);
      piece(name,px,1753,{sx:width,sy:.70+.30*w,angle:Math.sin(theta)*.12*remain,dx:dir*-18*remain,opacity:clamp(q*7)});
    }
  }
  if(themes[theme].message){ctx.save();ctx.textAlign='center';ctx.font='italic 21px Georgia';ctx.fillStyle='#f6e6c5';ctx.globalAlpha=staticMode?1:ease((p-.44)/.25);ctx.fillText(themes[theme].message,195,620);ctx.restore();}
}
function autoTheme(d=new Date()){let m=d.getMonth()+1,day=d.getDate();if(m===12&&day>=20&&day<=26)return 'christmas';if(m===12&&day>=31||m===1&&day<=2)return 'newyear';if(m===2&&day===14)return 'valentine';if((m===1&&day===1)||(m===5&&day===18)||(m===11&&day===18))return 'haiti';return 'standard'}

theme=autoTheme();
logoReady.then(()=>{
 if(ended)return;clearTimeout(preloadTimeout);loaded=true;
 const started=performance.now(),duration=reduced?850:3000;
 function frame(now){
  if(ended)return;
  const p=clamp((now-started)/duration);
  try{draw(p,reduced);}catch(error){finish(true);return;}
  if(p>=1){finish();return;}raf=requestAnimationFrame(frame);
 }
 raf=requestAnimationFrame(frame);
}).catch(()=>finish(true));
})();
