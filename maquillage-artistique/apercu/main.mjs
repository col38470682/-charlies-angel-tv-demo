import {artisticPresets,artisticSettings,paintArtistic,artisticThumbnail} from './artistique.mjs';
import {animalPresets,animalSettings,paintAnimalMask,animalThumbnail} from './animal-masks.mjs';
const presets=[...artisticPresets,...animalPresets];
const isAnimal=id=>typeof id==='string'&&id.startsWith('animal-');
const lookSettings=(id,options)=>isAnimal(id)?animalSettings(id,options):artisticSettings(id,options);
const paintLook=(ctx,marks,viewport,settings)=>isAnimal(settings?.id)?paintAnimalMask(ctx,marks,viewport,settings):paintArtistic(ctx,marks,viewport,settings);
const lookThumbnail=settings=>isAnimal(settings.id)?animalThumbnail(settings):artisticThumbnail(settings);
import mesh from './mesh.mjs';
const $=id=>document.getElementById(id);
const key='ca-makeup-artistique-v2';
const currency=n=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'USD'}).format(n);
function read(){try {const data=JSON.parse(localStorage.getItem(key));return {looks:Array.isArray(data?.looks)?data.looks:[], ledger:Array.isArray(data?.ledger)?data.ledger:[]};}catch{return {looks:[],ledger:[]};}}
const store=read();
function save(){try{localStorage.setItem(key,JSON.stringify(store));return true;}catch{return false;}}
let current=null, compare=false, mode='photo', source='demo', sourceImage=null, stream=null, detect=null, detectionPromise=null, detectMode=null, points=null, lastDetect=0, lastVideoTime=-1, sourceVersion=0, recorder=null, clips=[], recording=false, mediaURL=null;
const canvas=$('preview'), ctx=canvas.getContext('2d'), video=$('camera');
const W=480,H=600;
canvas.width=W;canvas.height=H;
const validLook=look=>look&&lookSettings(look.base,look.settings);
function selectedCommunity(){return store.looks.find(l=>l.id===current?.communityId&&l.status==='published')||null;}
const demo=Array.from({length:478},()=>({x:.5,y:.5}));
mesh.ids.forEach((id,i)=>{const [x,y]=mesh.uv[i];demo[id]={x:.5+(x-.5)*.65,y:.08+y*.84};});
const xy=id=>[demo[id].x*W,demo[id].y*H];
function ellipse(x,y,rx,ry,color){ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();}
function line(points,color,width=3){ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);ctx.lineWidth=width;ctx.strokeStyle=color;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke();}
function shape(coords,color){ctx.beginPath();ctx.moveTo(...coords[0]);for(const p of coords.slice(1))ctx.lineTo(...p);ctx.closePath();ctx.fillStyle=color;ctx.fill();}
function faceDemo(){
  const bg=ctx.createLinearGradient(0,0,W,H);bg.addColorStop(0,'#594765');bg.addColorStop(.55,'#32283e');bg.addColorStop(1,'#181722');ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
  ellipse(240,282,170,245,'#211823');ellipse(240,590,195,100,'#2f2231');
  let neck=ctx.createLinearGradient(180,420,300,510);neck.addColorStop(0,'#6c433c');neck.addColorStop(.6,'#a87560');neck.addColorStop(1,'#724537');shape([[194,421],[285,421],[300,550],[180,550]],neck);
  ellipse(124,298,24,44,'#a46e56');ellipse(356,298,24,44,'#a46e56');
  let skin=ctx.createRadialGradient(222,232,20,240,300,200);skin.addColorStop(0,'#d3a18a');skin.addColorStop(.6,'#b88065');skin.addColorStop(1,'#8e5947');
  const faceOval=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109].map(xy);
  shape(faceOval,skin);
  ctx.beginPath();ctx.moveTo(98,240);ctx.quadraticCurveTo(81,67,225,66);ctx.quadraticCurveTo(380,49,382,229);ctx.quadraticCurveTo(334,188,313,110);ctx.quadraticCurveTo(195,178,98,240);ctx.fillStyle='#211820';ctx.fill();
  [[33,133],[362,263]].forEach(([a,b])=>{const A=xy(a),B=xy(b),x=(A[0]+B[0])/2,y=(A[1]+B[1])/2;
    ctx.beginPath();ctx.moveTo(...A);ctx.quadraticCurveTo(x,y-16,...B);ctx.quadraticCurveTo(x,y+12,...A);ctx.fillStyle='#f3e5d7';ctx.fill();ctx.strokeStyle='#402729';ctx.lineWidth=2;ctx.stroke();ellipse(x,y-1,8,8,'#56352e');ellipse(x,y-1,4.4,4.4,'#271a20');ellipse(x-2.2,y-3,1.9,1.9,'white');
  });
  const brow=(x,y,side)=>{ctx.beginPath();ctx.moveTo(x-side*26,y+4);ctx.quadraticCurveTo(x,y-11,x+side*30,y+2);ctx.lineWidth=6;ctx.strokeStyle='#553832';ctx.lineCap='round';ctx.stroke();};
  brow(186,251,1);brow(294,251,-1);
  const nose=xy(1);
  ctx.strokeStyle='#92604d';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(nose[0]-7,nose[1]-45);ctx.quadraticCurveTo(nose[0]-19,nose[1]-5,nose[0]-12,nose[1]+8);ctx.stroke();
  ellipse(nose[0]-9,nose[1]+8,5,2.8,'#794a3c');ellipse(nose[0]+9,nose[1]+8,5,2.8,'#794a3c');
  const lips=[61,185,40,39,37,0,267,269,270,409,291,375,321,405,314,17,84,181,91,146].map(xy);
  shape(lips,'#a45b65');line([xy(61),xy(13),xy(291)],'#71413e',2.1);ellipse(240,xy(17)[1]-3,17,3,'#c98687');
  ellipse(125,338,4,8,'#f0c878');ellipse(355,338,4,8,'#f0c878');
}
function frame(sourceElement){
  const w=sourceElement.videoWidth||sourceElement.naturalWidth||sourceElement.width,h=sourceElement.videoHeight||sourceElement.naturalHeight||sourceElement.height;
  if(!w||!h)return null;
  const scale=Math.min(W/w,H/h);
  return {x:(W-w*scale)/2,y:(H-h*scale)/2,width:w*scale,height:h*scale};
}
function render(now=0){
  ctx.clearRect(0,0,W,H);let viewport={x:0,y:0,width:W,height:H};let marks=points;
  if(source==='demo'){faceDemo();marks=demo;}
  else{
    const media=source==='camera'?video:sourceImage;
    const fit=media&&frame(media);
    if(!fit)return;
    viewport=fit;
    ctx.fillStyle='#17131e';ctx.fillRect(0,0,W,H);
    if(source==='camera'){
      ctx.save();ctx.translate(W,0);ctx.scale(-1,1);ctx.drawImage(media,fit.x,fit.y,fit.width,fit.height);
      if(detect&&detectMode==='VIDEO'&&video.readyState>=2&&video.currentTime!==lastVideoTime&&now-lastDetect>=65){
        try{points=detect.detectForVideo(video,now).faceLandmarks[0]||null;}catch{points=null;}lastDetect=now;lastVideoTime=video.currentTime;
      }
      marks=points;
    } else ctx.drawImage(media,fit.x,fit.y,fit.width,fit.height);
  }
  if(current&&!compare&&marks)paintLook(ctx,marks,viewport,current.settings);
  if(source==='camera')ctx.restore();
}
function loop(now){try{render(now);}catch(error){console.warn(error.message);}requestAnimationFrame(loop);}
requestAnimationFrame(loop);
function setStatus(message){$('camera-status').textContent=message;}
function stopCamera(){if(stream){stream.getTracks().forEach(track=>track.stop());stream=null;}video.srcObject=null;points=null;lastVideoTime=-1;lastDetect=0;}
async function detector(modeName){
  if(!detect){
    detectionPromise??=(async()=>{
      const cdn='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21';
      const {FilesetResolver,FaceLandmarker}=await import(cdn+'/vision_bundle.mjs');
      const vision=await FilesetResolver.forVisionTasks(cdn+'/wasm');
      return FaceLandmarker.createFromOptions(vision,{baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task'},runningMode:modeName,numFaces:1});
    })();
    try{detect=await detectionPromise;detectMode=modeName;}catch(e){detectionPromise=null;throw e;}
  }
  if(detectMode!==modeName){await detect.setOptions({runningMode:modeName});detectMode=modeName;}
  return detect;
}
$('open-camera').onclick=async()=>{
  if(recording)return;
  const seq=++sourceVersion;
  stopCamera();source='demo';$('source-label').textContent='Visage de démonstration';$('open-camera').textContent='Ouvrir ma caméra';
  if(!navigator.mediaDevices?.getUserMedia){setStatus('Caméra indisponible dans ce navigateur. Essaie d’importer une photo.');return;}
  try{
    const candidate=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:720},height:{ideal:900}},audio:false});
    if(seq!==sourceVersion){candidate.getTracks().forEach(t=>t.stop());return;}
    stream=candidate;video.srcObject=stream;await video.play();source='camera';$('source-label').textContent='Caméra locale';$('open-camera').textContent='Relancer la caméra';
    setStatus('Chargement du suivi du visage…');
    await detector('VIDEO');
    if(seq===sourceVersion)setStatus('Suivi actif. Les images restent sur ton appareil.');
  }catch(error){if(seq!==sourceVersion)return;stopCamera();source='demo';$('source-label').textContent='Visage de démonstration';setStatus('Caméra ou suivi indisponible. Vérifie l’autorisation de la caméra ou importe une photo.');}
};
$('upload').onchange=e=>{
  if(recording)return;const file=e.target.files?.[0];if(!file)return;
  const seq=++sourceVersion;stopCamera();source='demo';$('source-label').textContent='Visage de démonstration';points=null;const url=URL.createObjectURL(file),img=new Image();
  img.onload=async()=>{
    URL.revokeObjectURL(url);if(seq!==sourceVersion)return;
    source='image';sourceImage=img;$('source-label').textContent='Photo importée';setStatus('Analyse locale du visage…');
    try{const api=await detector('IMAGE');if(seq!==sourceVersion)return;points=api.detect(img).faceLandmarks[0]||null;setStatus(points?'Visage détecté. Les looks peuvent être appliqués.':'Aucun visage détecté dans cette photo.');}
    catch{if(seq===sourceVersion)setStatus('Le moteur de détection n’a pas pu se charger. La photo reste visible sans effet.');}
  };
  img.onerror=()=>{URL.revokeObjectURL(url);setStatus('Impossible de lire cette image.');};img.src=url;e.target.value='';
};
function selectLook(look){
  current=look;compare=false;$('compare').setAttribute('aria-pressed','false');
  $('active-look').textContent=look?.name||'Sans effet';
  for(const card of document.querySelectorAll('.look-card'))card.setAttribute('aria-pressed',String(Boolean(look)&&card.dataset.id===(look.communityId||look.settings.id)));
  if(look?.communityId)$('revenue-look').value=look.communityId;
  recalc();
}
$('clear').onclick=()=>selectLook(null);
$('compare').onclick=()=>{compare=!compare;$('compare').setAttribute('aria-pressed',String(compare));};
function openTab(tab){
  for(const pane of document.querySelectorAll('.pane'))pane.hidden=pane.id!==tab;
  for(const btn of document.querySelectorAll('[data-tab]'))btn.setAttribute('aria-selected',String(btn.dataset.tab===tab));
  if(tab==='community')renderCommunity();
  if(tab==='earnings'){refreshRevenue();recalc();}
}
for(const btn of document.querySelectorAll('[data-tab]'))btn.onclick=()=>openTab(btn.dataset.tab);
for(const btn of document.querySelectorAll('[data-mode]'))btn.onclick=()=>{
 if(recording)return;mode=btn.dataset.mode;for(const item of document.querySelectorAll('[data-mode]'))item.setAttribute('aria-pressed',String(item===btn));
 $('capture').textContent=mode==='photo'?'Capturer':mode==='video'?'Enregistrer':'Simuler le direct';
 $('revenue-type').value=mode;recalc();
};
function makeCard(name,id,settings,author,fn){
  const button=document.createElement('button');button.type='button';button.className='look-card';button.dataset.id=id;button.setAttribute('aria-pressed',String((current?.communityId||current?.settings.id)===id));
  button.append(lookThumbnail(settings));const title=document.createElement('span');title.textContent=name;button.append(title);
  if(author){const by=document.createElement('small');by.textContent='Par '+author;button.append(by);const state=document.createElement('small');state.className='published';state.textContent='Partagé · test';button.append(state);}
  button.onclick=fn;return button;
}
let family='makeup';
function setFamily(next){
 family=next;const animal=next==='animals';
 $('family-makeup').setAttribute('aria-pressed',String(!animal));$('family-animals').setAttribute('aria-pressed',String(animal));
 $('looks-heading').textContent=animal?'Masques animaux':'Looks artistiques';
 $('looks-list').hidden=animal;$('animals-list').hidden=!animal;$('animal-filter').hidden=!animal;
}
$('family-makeup').onclick=()=>setFamily('makeup');$('family-animals').onclick=()=>setFamily('animals');
const choosePreset=preset=>{
 selectLook({name:preset.name,settings:lookSettings(preset.id)});
 if(window.matchMedia('(max-width:759px)').matches)canvas.scrollIntoView({behavior:'smooth',block:'nearest'});
};
const makeupOptions=document.createElement('optgroup');makeupOptions.label='Maquillage artistique';
const animalOptions=document.createElement('optgroup');animalOptions.label='Masques animaux';
for(const preset of artisticPresets){
 $('looks-list').append(makeCard(preset.name,preset.id,lookSettings(preset.id),null,()=>choosePreset(preset)));
 makeupOptions.append(new Option(preset.name,preset.id));
}
for(const group of [...new Set(animalPresets.map(p=>p.group))])$('animal-group').add(new Option(group,group));
for(const preset of animalPresets){
 const card=makeCard(preset.name,preset.id,lookSettings(preset.id),null,()=>choosePreset(preset));
 card.dataset.group=preset.group;$('animals-list').append(card);animalOptions.append(new Option(preset.name,preset.id));
}
$('template').append(makeupOptions,animalOptions);
$('animal-group').onchange=()=>{const group=$('animal-group').value;for(const card of $('animals-list').children)card.hidden=Boolean(group&&card.dataset.group!==group);};
function resetColors(){
 const preset=presets.find(p=>p.id===$('template').value)||(family==='animals'?animalPresets[0]:artisticPresets[0]);
 preset.colors.forEach((c,i)=>$('color'+(i+1)).value=c);$('intensity').value=100;$('intensity-value').value='100 %';
}
function draft(){return lookSettings($('template').value,{colors:[1,2,3].map(i=>$('color'+i).value),intensity:$('intensity').valueAsNumber});}
function previewDraft(){
 const settings=draft();if(!settings)return;
 $('intensity-value').value=settings.intensity+' %';
 selectLook({name:$('name').value.trim()||'Mon look artistique',settings});
}
$('template').onchange=()=>{resetColors();previewDraft();};
for(const id of ['color1','color2','color3','intensity','name'])$(id).addEventListener('input',previewDraft);
function openEditor(){
 if(!current?.settings && family==='animals'){$('template').value=animalPresets[0].id;resetColors();}
 if(current?.settings){$('template').value=current.settings.id;current.settings.colors.forEach((c,i)=>$('color'+(i+1)).value=c);$('intensity').value=current.settings.intensity;$('intensity-value').value=current.settings.intensity+' %';}
 openTab('create');
}
$('start-create').onclick=$('new-look').onclick=openEditor;
$('reset-editor').onclick=()=>{$('name').value='';resetColors();previewDraft();$('form-status').textContent='';};
$('apply-custom').onclick=()=>{previewDraft();$('form-status').textContent='Look appliqué. Tu peux maintenant le soumettre.';};
$('create-form').onsubmit=e=>{
 e.preventDefault();const name=$('name').value.trim(),author=$('author').value.trim(),settings=draft();
 if(!settings||name.length<2||author.length<2){$('form-status').textContent='Le nom du look et celui de son auteur sont nécessaires.';return;}
 if(!settings.intensity){$('form-status').textContent='Choisis une intensité supérieure à 0 % avant de partager.';return;}
 // Preview validation only. Server authentication, moderation and publish are required in production.
 const reason=/https?:|www\.|@|[\u0000-\u001f]/i.test(name+' '+author)?'Texte à vérifier':
   store.looks.some(l=>l.author.toLocaleLowerCase()===author.toLocaleLowerCase()&&l.name.toLocaleLowerCase()===name.toLocaleLowerCase())?'Nom déjà utilisé par cet auteur':'';
 const look={id:crypto.randomUUID(),name,author,base:settings.id,settings,status:reason?'pending':'published',reason,createdAt:Date.now()};
 store.looks.unshift(look);
 const persisted=save();selectLook({name,settings,communityId:reason?undefined:look.id});openTab('community');
 $('community-status').textContent=(persisted?'':'Stockage local indisponible. ')+(reason?'Soumission enregistrée : elle attend une modération simulée et ne sera pas utilisable par la communauté.':'Vérification de test réussie : « '+name+' » est visible dans le catalogue simulé.');
};
function renderCommunity(){
 $('community-list').replaceChildren();
 const visible=store.looks.filter(l=>l.status==='published'&&validLook(l));
 $('community-empty').hidden=visible.length>0;
 for(const look of visible)$('community-list').append(makeCard(look.name,look.id,look.settings,look.author,()=>selectLook({name:look.name,settings:look.settings,communityId:look.id})));
 const pending=store.looks.filter(l=>l.status==='pending'&&validLook(l));
 $('pending-review').hidden=!pending.length;$('pending-list').replaceChildren();
 for(const l of pending){const row=document.createElement('div');row.className='ledger-row';const detail=document.createElement('div');detail.textContent=l.name+' · '+l.author;const subtitle=document.createElement('small');subtitle.textContent=l.reason;detail.append(subtitle);const badge=document.createElement('strong');badge.textContent='À vérifier';row.append(detail,badge);$('pending-list').append(row);}
 refreshRevenue();
}
function refreshRevenue(){
 const previous=$('revenue-look').value,active=selectedCommunity()?.id;
 $('revenue-look').replaceChildren(new Option('Choisir un look partagé',''));
 for(const look of store.looks.filter(l=>l.status==='published'&&validLook(l)))$('revenue-look').add(new Option(look.name+' · '+look.author,look.id));
 $('revenue-look').value=active||previous;
 const wrapper=$('ledger');wrapper.replaceChildren();
 if(!store.ledger.length){let p=document.createElement('p');p.className='small';p.textContent='Aucune attribution simulée.';wrapper.append(p);}
 for(const entry of store.ledger){
  const line=document.createElement('div');line.className='ledger-row';const details=document.createElement('div');details.textContent=entry.name+' · '+entry.author;const sub=document.createElement('small');sub.textContent=({live:'Direct',photo:'Photo',video:'Vidéo'}[entry.type]||'Contenu')+' · '+currency(entry.amount/100)+' × '+entry.rate+' %';details.append(sub);const amt=document.createElement('strong');amt.textContent=currency(entry.share/100);line.append(details,amt);wrapper.append(line);
 }
}
function calculation(){
 const look=store.looks.find(l=>l.id===$('revenue-look').value&&l.status==='published'&&validLook(l));
 const amount=Math.round($('revenue-amount').valueAsNumber*100),rate=$('revenue-rate').valueAsNumber;
 if(!look||!Number.isFinite(amount)||amount<=0||amount>100000000||!Number.isFinite(rate)||rate<0||rate>100)return null;
 return {look,amount,rate,share:Math.round(amount*Math.round(rate*100)/10000)};
}
function recalc(){
 const res=calculation();$('estimate').textContent=res?currency(res.share/100):'—';
 const look=store.looks.find(l=>l.id===$('revenue-look').value);
 $('beneficiary').textContent=look?'Bénéficiaire : '+look.author:'Choisis un look partagé.';
 $('simulate').disabled=!res;
}
for(const id of ['revenue-look','revenue-amount','revenue-rate','revenue-type'])$(id).addEventListener('input',recalc);
$('revenue-form').onsubmit=e=>{
 e.preventDefault();const res=calculation();if(!res)return;
 store.ledger.unshift({id:crypto.randomUUID(),lookId:res.look.id,name:res.look.name,author:res.look.author,type:$('revenue-type').value,amount:res.amount,rate:res.rate,share:res.share,createdAt:Date.now()});
 const persisted=save();refreshRevenue();recalc();$('revenue-status').textContent=(persisted?'':'Stockage local indisponible. ')+'Attribution simulée de '+currency(res.share/100)+'. Aucun transfert réel.';
};
function offerDownload(blob,filename){
 if(mediaURL)URL.revokeObjectURL(mediaURL);mediaURL=URL.createObjectURL(blob);const a=document.createElement('a');a.href=mediaURL;a.download=filename;a.textContent='Télécharger '+filename;$('result').replaceChildren(a);$('result').hidden=false;
}
$('capture').onclick=()=>{
 if(mode==='live'){openTab('earnings');$('revenue-type').value='live';recalc();$('revenue-status').textContent='Simulation du live : saisis le revenu admissible pour tester l’attribution.';return;}
 if(compare){setStatus('Désactive Avant / après pour capturer le maquillage choisi.');return;}
 if(mode==='photo'){render(performance.now());canvas.toBlob(blob=>{if(blob)offerDownload(blob,'photo-maquillage.png');},'image/png');return;}
 if(recording){recorder.stop();return;}
 if(!canvas.captureStream||!window.MediaRecorder){setStatus('Enregistrement vidéo indisponible dans ce navigateur.');return;}
 try{
   const output=canvas.captureStream(25);clips=[];recorder=new MediaRecorder(output);
   recorder.ondataavailable=e=>{if(e.data.size)clips.push(e.data);};
   recorder.onstop=()=>{const type=recorder.mimeType;offerDownload(new Blob(clips,{type}),'video-maquillage.'+(type.includes('mp4')?'mp4':'webm'));output.getTracks().forEach(t=>t.stop());recording=false;$('capture').textContent='Enregistrer';$('open-camera').disabled=false;$('upload').disabled=false;};
   recorder.start();recording=true;$('capture').textContent='Arrêter';$('open-camera').disabled=true;$('upload').disabled=true;
 }catch{setStatus('Impossible de démarrer l’enregistrement.');}
};
window.addEventListener('pagehide',()=>{stopCamera();if(recording&&recorder?.state!=='inactive')recorder.stop();if(mediaURL)URL.revokeObjectURL(mediaURL);});
resetColors();renderCommunity();recalc();
if(new URLSearchParams(location.search).get("categorie")==="animaux")setFamily("animals");
