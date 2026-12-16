import {makeTracker} from '/studio/gvh-cubes.mjs';
import {benchmark} from '/studio/gvh-benchmark.mjs';
import {creerRenduExpress,creerRenduMasque,prepareCountry} from '/studio/gvh-render.mjs';
const $=id=>document.getElementById(id),left=$('classic'),right=$('cubic'),W=left.width,H=left.height;
const surface=document.createElement('canvas');surface.width=W;surface.height=H;
const raw=surface.getContext('2d',{alpha:false}), A=left.getContext('2d',{alpha:false}),B=right.getContext('2d',{alpha:false});
const imageBase=document.createElement('canvas');imageBase.width=W;imageBase.height=H;const base=imageBase.getContext('2d',{alpha:false});
const video=document.createElement('video');video.muted=true;video.playsInline=true;
let renderer=creerRenduExpress(document.createElement('div'),()=>{}),mask=creerRenduMasque(),effect='',detector,modelMode,loadingModel,source='demo',sourceRevision=0,effectRevision=0,stream,sourcePoints,tracker,rawPoints,tracked,lastVideo=-1,last=0,raf=0,active=true;
const fmt=n=>Number.isFinite(n)?n.toLocaleString('fr-FR',{maximumFractionDigits:2}):'—';
const label={classic:'Actuel (brut)',temporal:'Lissage seul',linear:'Trilinéaire',diagonal:'Diagonale',hybrid:'Hybride'};
function status(s){$('sourceStatus').textContent=s;}
function message(s){$('tracking').textContent=s;}
function invalidate(){tracker=makeTracker({n:Number($('resolution').value),mode:$('mode').value});tracked=null;rawPoints=null;last=0;lastVideo=-1;}
invalidate();
function stop(){if(stream){stream.getTracks().forEach(t=>t.stop());stream=null;}video.srcObject=null;$('stop').hidden=true;}
async function model(mode){
 if(!detector){
   loadingModel??=(async()=>{
    const cdn='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21';
    const {FilesetResolver,FaceLandmarker}=await import(cdn+'/vision_bundle.mjs');
    return FaceLandmarker.createFromOptions(await FilesetResolver.forVisionTasks(cdn+'/wasm'),{baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task'},runningMode:mode,numFaces:1});
   })();
   try{detector=await loadingModel;modelMode=mode;}catch(e){loadingModel=null;throw e;}
 }
 if(modelMode!==mode){await detector.setOptions({runningMode:mode});modelMode=mode;}
 return detector;
}
function fit(ctx,img,mirror=false){
 const iw=img.videoWidth||img.naturalWidth||img.width,ih=img.videoHeight||img.naturalHeight||img.height;if(!iw||!ih)return;
 ctx.fillStyle='#141720';ctx.fillRect(0,0,W,H);const s=Math.min(W/iw,H/ih),w=iw*s,h=ih*s;
 ctx.save();if(mirror){ctx.translate(W,0);ctx.scale(-1,1);}ctx.drawImage(img,(W-w)/2,(H-h)/2,w,h);ctx.restore();
}
async function photoSource(src,kind,objectURL=false){
 const rev=++sourceRevision;stop();source=kind;sourcePoints=null;invalidate();status(kind==='demo'?'Démo · chargement':'Photo · chargement');message('Analyse locale du visage…');
 try{
  const img=new Image();img.src=src;await img.decode();
  if(rev!==sourceRevision)return;fit(base,img);raw.drawImage(imageBase,0,0);
  const m=await model('IMAGE');if(rev!==sourceRevision)return;sourcePoints=m.detect(imageBase).faceLandmarks[0]||null;
  status(kind==='demo'?'Démo locale':'Photo locale');message(sourcePoints?'Visage détecté. Même image de référence dans les deux rendus.':'Aucun visage détecté : essaie une autre photo.');
 }catch(e){if(rev===sourceRevision){status('Modèle indisponible');message('Impossible de charger le modèle facial. Vérifie la connexion et réessaie.');}}
 finally{if(objectURL)URL.revokeObjectURL(src);}
}
function demoPoints(now){
 const t=now/1000,moving=$('animate').checked;
 const angle=moving?Math.sin(t*1.7)*.09:0,s=moving?.89+.045*Math.sin(t*1.05):1,dx=moving?Math.sin(t*1.9)*W*.036:0,dy=moving?Math.sin(t*1.3)*H*.020:0,c=Math.cos(angle),k=Math.sin(angle);
 raw.fillStyle='#141720';raw.fillRect(0,0,W,H);raw.save();raw.translate(W/2+dx,H/2+dy);raw.rotate(angle);raw.scale(s,s);raw.drawImage(imageBase,-W/2,-H/2);raw.restore();
 if(!sourcePoints)return null;
 return sourcePoints.map((p,i)=>{const x=(p.x-.5)*W,y=(p.y-.5)*H;
  const j=moving?.0026:0;
  return {...p,x:.5+dx/W+s*(x*c-y*k)/W+j*Math.sin(t*27.9+i*2.57),y:.5+dy/H+s*(x*k+y*c)/H+j*Math.sin(t*22.7+i*3.79),z:p.z*s};
 });
}
function glow(ctx,points,t){
 if(!points)return;ctx.save();ctx.globalCompositeOperation='screen';
 for(const [j,i] of [50,280,151,107,336,205,425].entries()){
  const p=points[i];if(!p)continue;const a=(Math.sin(t/200+j*1.6)+1)*.5;if(a<.25)continue;const x=p.x*W,y=p.y*H,r=2.1+3*a;
  const g=ctx.createRadialGradient(x,y,0,x,y,r*3);g.addColorStop(0,'rgba(255,247,217,.9)');g.addColorStop(1,'rgba(255,205,110,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r*3,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='rgba(255,248,224,'+a+')';ctx.beginPath();ctx.moveTo(x-r,y);ctx.lineTo(x+r,y);ctx.moveTo(x,y-r);ctx.lineTo(x,y+r);ctx.stroke();
 }ctx.restore();
}
async function changeEffect(){
 const ticket=++effectRevision,next=$('effect').value;effect='';mask.pick(null);
 try{
  if(next==='flag'){const s=await prepareCountry({id:'country',country:'ht',kind:'flag',intensity:90,size:30,x:95,y:5,wave:true});if(ticket===effectRevision){mask.pick(s);effect=next;}return;}
  if(next.startsWith('animal-')){mask.pick({id:next,intensity:92});effect=next;return;}
  if(next!=='none')await renderer.pick(next==='sparkles'?'prisme_strass':next);
  if(ticket===effectRevision)effect=next;
 }catch{if(ticket===effectRevision)message('Impossible de préparer cet effet. Choisis un autre effet.');}
}
function draw(ctx,points,now){
 ctx.drawImage(surface,0,0);if(effect==='flag'&&mask.active())mask.paint(ctx,points,0,0,W,H);
 else if(points&&effect.startsWith('animal-')&&mask.active())mask.paint(ctx,points,0,0,W,H);
 else if(points&&effect&&effect!=='none'){renderer.paint(ctx,points,0,0,W,H);if(effect==='sparkles')glow(ctx,points,now);}
 if(points&&$('mesh').checked){ctx.fillStyle='rgba(255,210,118,.85)';for(const p of points){ctx.beginPath();ctx.arc(p.x*W,p.y*H,1.4,0,Math.PI*2);ctx.fill();}}
}
function show(r){
 for(const [i,id] of ['face','effectNodes','motion','combined'].entries())$(id).textContent=r?.nodes[i]??'—';
 $('method').textContent=r?.format?label[r.format]??r.format:'—';
 $('measurement').textContent=r?.points?'Calcul cubique : '+fmt(r.elapsed)+' ms · écart au suivi brut (unités du visage) : '+r.drift.toLocaleString('fr-FR',{maximumFractionDigits:4}):'Aucune mesure disponible';
}
function frame(now){
 if(!active)return;
 try{
  if(now-last>=64){
   if(source==='camera'&&stream&&video.readyState>=2&&detector&&modelMode==='VIDEO'&&video.currentTime!==lastVideo){
    lastVideo=video.currentTime;fit(raw,video,true);
    try{rawPoints=detector.detectForVideo(surface,now).faceLandmarks[0]||null;}catch{rawPoints=null;}
    message(rawPoints?'Visage suivi · aucune image envoyée.':'Visage perdu · maquillage facial suspendu.');
    tracked=tracker.step(rawPoints,now);last=now;
   }else if(source!=='camera'){
    rawPoints=demoPoints(now);tracked=tracker.step(rawPoints,now);last=now;
   }
   if(source==='camera'&&(!stream||video.readyState<2)){rawPoints=null;tracked=null;raw.fillStyle='#141720';raw.fillRect(0,0,W,H);}
   draw(A,rawPoints,now);draw(B,tracked?.points??null,now);show(tracked);
  }
 }catch(e){message('Le rendu a été interrompu. Change de source pour réessayer.');rawPoints=null;tracked=null;invalidate();last=now;}
 raf=requestAnimationFrame(frame);
}
$('camera').onclick=async()=>{
 const rev=++sourceRevision;stop();source='camera';sourcePoints=null;invalidate();status('Caméra · chargement');message('Préparation du suivi local…');$('camera').disabled=true;
 try{
  if(!navigator.mediaDevices?.getUserMedia)throw Error('caméra indisponible');
  const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:720},height:{ideal:900}},audio:false});
  if(rev!==sourceRevision){s.getTracks().forEach(t=>t.stop());return;}stream=s;video.srcObject=s;await video.play();await model('VIDEO');
  if(rev!==sourceRevision)return;status('Caméra locale');$('stop').hidden=false;message('Caméra active. Regarde devant toi, tourne la tête, cligne des yeux et parle.');
 }catch(e){if(rev===sourceRevision){stop();status('Caméra indisponible');message('Caméra non accessible. Essaie une photo ou la démo.');}}
 finally{$('camera').disabled=false;}
};
$('demo').onclick=()=>void photoSource('/studio/gvh-demo.webp','demo');
$('photo').onchange=()=>{const f=$('photo').files?.[0];if(f)void photoSource(URL.createObjectURL(f),'photo',true);$('photo').value='';};
$('stop').onclick=()=>void photoSource('/studio/gvh-demo.webp','demo');
for(const id of ['mode','resolution','animate'])$(id).onchange=invalidate;
$('effect').onchange=changeEffect;
$('run').onclick=()=>{
 const button=$('run');button.disabled=true;$('conclusion').textContent='Calcul des cinq méthodes sur 120 images synthétiques identiques…';const n=Number($('resolution').value);
 requestAnimationFrame(()=>setTimeout(()=>{
  try{
   const data=benchmark({seed:83519,frames:120,n}),body=$('results');body.replaceChildren();
   for(const r of data.results){const tr=document.createElement('tr');if(r.mode==='hybrid')tr.className='hybrid';for(const v of [label[r.mode],fmt(r.rmse)+' px',fmt(r.jitter)+' px',fmt(r.ms)+' ms']){const td=document.createElement('td');td.textContent=v;tr.append(td);}body.append(tr);}
   const [classic,temporal,,,hybrid]=data.results;const reduction=(a,b)=>100*(1-b/a);
   $('conclusion').textContent='Hybride vs brut : '+fmt(reduction(classic.jitter,hybrid.jitter))+' % de réduction de l’instabilité ; '+fmt(reduction(classic.rmse,hybrid.rmse))+' % de réduction de l’erreur spatiale. Vs lissage seul : '+fmt(reduction(temporal.rmse,hybrid.rmse))+' % d’amélioration spatiale (négatif = moins bon). Indices sensibles conservés au suivi brut.';
  }catch(e){$('conclusion').textContent='Erreur du banc d’essai : '+e.message;}
  finally{button.disabled=false;invalidate();}
 },0));
};
window.addEventListener('pagehide',()=>{active=false;cancelAnimationFrame(raf);stop();detector?.close();});
raw.fillStyle='#141720';raw.fillRect(0,0,W,H);
void changeEffect();void photoSource('/studio/gvh-demo.webp','demo');raf=requestAnimationFrame(frame);
