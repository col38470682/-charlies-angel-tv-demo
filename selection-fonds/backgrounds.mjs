// Charlie's Angel TV — local, opt-in video background compositor.
const CDN='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21';
const MODEL='https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/1/selfie_segmenter.tflite';
const catalog=[
 ['salon','Salon élégant'],['plage','Plage tropicale'],['plateau','Plateau TV'],['bureau','Bureau moderne'],['scene','Scène musicale'],['montagne','Forteresse en montagne']
];
export const CATALOGUE=catalog.map(([id,name])=>({id,name,src:'/studio/fonds/'+id+'.webp'}));
export const activeBackground=value=>Boolean(value&&value.kind!=='none');
export async function imageBackground(src,id='galerie'){
 const img=new Image();img.src=src;await img.decode();
 if(!img.naturalWidth||!img.naturalHeight)throw Error('Image illisible.');
 return {kind:'image',id,img};
}
export async function galleryBackground(file){
 if(!file||!file.size||file.size>20*1024*1024||!/^image\/(jpeg|png|webp|heic|heif|avif|gif)$/i.test(file.type))throw Error('Choisis une image compatible de 20 Mo maximum.');
 const url=URL.createObjectURL(file);
 try{return await imageBackground(url);}finally{URL.revokeObjectURL(url);}
}
// CPU delegate and a second official model location for devices with an unavailable primary CDN.
export async function createSegmenter(){
 const {ImageSegmenter,FilesetResolver}=await import(CDN+'/vision_bundle.mjs');
 const files=await FilesetResolver.forVisionTasks(CDN+'/wasm');
 let error;
 for(const url of [MODEL,'https://huggingface.co/litert-community/MediaPipe-ImageSegmenter-Selfie-Square/resolve/main/selfie_segmenter.tflite']){
  try{return await ImageSegmenter.createFromOptions(files,{baseOptions:{modelAssetPath:url,delegate:'CPU'},runningMode:'VIDEO',outputConfidenceMasks:true,outputCategoryMask:true});}
  catch(e){error=e;}
 }
 throw error||Error('Modèle indisponible');
}
function surface(){return document.createElement('canvas');}
const clamp=(v,a,b,f)=>Number.isFinite(Number(v))?Math.min(b,Math.max(a,Number(v))):f;
export function studioSettings(value={}){
 return {zoom:clamp(value.zoom,.30,1.35,.75),height:clamp(value.height,-.32,.2,-.06),title:typeof value.title==='string'?value.title.trim().slice(0,140):'',ticker:value.ticker!==false,logo:value.logo!==false};
}
const studio=value=>value?.id==='plateau';
function cropInfo(img,w,h){
 const iw=img.videoWidth||img.naturalWidth||img.width,ih=img.videoHeight||img.naturalHeight||img.height;
 if(!iw||!ih)return null;
 const scale=Math.max(w/iw,h/ih),sw=w/scale,sh=h/scale;
 return {iw,ih,scale,sx:(iw-sw)/2,sy:(ih-sh)/2,sw,sh};
}
function cover(ctx,img,x,y,w,h){
 const c=cropInfo(img,w,h);if(c)ctx.drawImage(img,c.sx,c.sy,c.sw,c.sh,x,y,w,h);
}
function actorRect(value,x,y,w,h){
 if(!studio(value))return {x,y,w,h};
 const {zoom,height}=studioSettings(value);
 return {x:x+(1-zoom)*w/2,y:y+(1-zoom)*h/2+height*h,w:w*zoom,h:h*zoom};
}
// Supports legacy selfie models with one foreground confidence mask, and two-class variants.
// A category mask is used only if the float mask is unavailable or invalid.
export function normalizePersonMask(result){
 const masks=result.confidenceMasks||[];
 const confidence=masks.length===1?masks[0]:masks[1];
 if(confidence){
  try{
   const values=confidence.getAsFloat32Array();
   if(values.length===confidence.width*confidence.height&&values.length&&values.every(Number.isFinite)){
    return {width:confidence.width,height:confidence.height,values,format:masks.length===1?'single':'two'};
   }
  }catch{}
 }
 const category=result.categoryMask;
 if(category){
  const values=category.getAsUint8Array();
  if(values.length!==category.width*category.height||!values.length)throw Error('Masque invalide');
  // The single-channel SelfieSegmenter uses 0=person/255=background in its category mask.
  const binary255=values.includes(255)||masks.length===1;
  return {width:category.width,height:category.height,values:Float32Array.from(values,v=>binary255?(v===0?1:0):(v===1?1:0)),format:'category'};
 }
 throw Error('Masque absent');
}
const deskPath=[[148,183],[535,183],[535,193],[513,198],[513,267],[520,274],[519,282],[504,288],[475,294],[420,298],[340,300],[255,298],[207,294],[175,286],[163,279],[163,272],[171,267],[171,197],[148,193]];
const wingPath='M31 31C14 28 7 18 1 3c8 7 16 9 23 12L5 9c6 8 13 11 21 13L10 17c6 7 12 10 21 14M33 31C50 28 57 18 63 3c-8 7-16 9-23 12l19-6c-6 8-13 11-21 13l16-5c-6 7-12 10-21 14';
let wingShape;
function studioLogo(ctx,x,y,w,h){
 const scale=Math.min(w,h),bw=Math.min(w*.46,scale*.48),bh=bw*.30,left=x+w-bw-scale*.035,top=y+scale*.035;
 ctx.save();
 ctx.fillStyle='rgba(7,21,47,.82)';ctx.fillRect(left,top,bw,bh);
 if(typeof Path2D==='function'){
  wingShape??=new Path2D(wingPath);
  ctx.save();ctx.translate(left+bh*.08,top+bh*.16);const k=bh*.68/34;ctx.scale(k,k);ctx.fillStyle='#d7aa54';ctx.fill(wingShape);ctx.restore();
 }
 ctx.fillStyle='#f2d48c';ctx.font='700 '+Math.max(8,bh*.21)+'px system-ui,sans-serif';ctx.textBaseline='middle';
 ctx.textAlign='left';ctx.fillText('Charlie’s Angel TV',left+bh*1.42,top+bh*.5,bw-bh*1.5);
 ctx.restore();
}
function studioDesk(ctx,img,x,y,w,h){
 const c=cropInfo(img,w,h);if(!c)return;
 ctx.save();ctx.translate(x-c.sx*c.scale,y-c.sy*c.scale);ctx.scale(c.scale*c.iw/640,c.scale*c.ih/318);
 ctx.beginPath();deskPath.forEach(([px,py],i)=>i?ctx.lineTo(px,py):ctx.moveTo(px,py));ctx.closePath();ctx.clip();
 ctx.drawImage(img,0,0,640,318);ctx.restore();
}
function studioTicker(ctx,value,now,x,y,w,h){
 const config=studioSettings(value);
 if(config.logo)studioLogo(ctx,x,y,w,h);
 if(!config.ticker||!config.title)return;
 const size=Math.min(w,h),bar=Math.max(21,size*.075),left=Math.min(w*.23,bar*3.25),yy=y+h-bar;
 ctx.save();ctx.fillStyle='#10192c';ctx.fillRect(x,yy,w,bar);ctx.fillStyle='#d3a94f';ctx.fillRect(x,yy,left,bar);
 ctx.fillStyle='#181c29';ctx.font='700 '+bar*.32+'px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('CATV',x+left*.5,yy+bar*.5);
 ctx.beginPath();ctx.rect(x+left,yy,w-left,bar);ctx.clip();
 ctx.textAlign='left';ctx.fillStyle='#fff';ctx.font='600 '+bar*.43+'px system-ui,sans-serif';
 const text=config.title+'   •   ',tw=ctx.measureText(text).width,span=w-left;
 const period=tw+span,offset=((now*.048)%period);
 ctx.fillText(text,x+left+span-offset,yy+bar*.52);
 ctx.fillText(text,x+left+span-offset+period,yy+bar*.52);ctx.restore();
}
export function creerArrierePlan(say=()=>{},factory=createSegmenter){
 let selection=null,segmenter=null,load=null,revision=0,source=null,stream=null,last=-Infinity,lastTime=-1,lastMask=-Infinity,failed=false,status='idle',format='',personCoverage=0,lastNotice='',retryAfter=0,retries=0;
 const mask=surface(),fg=surface(),input=surface(),snapshot=surface(),tiny=surface();tiny.width=16;tiny.height=16;
 const mc=mask.getContext('2d'),fc=fg.getContext('2d'),ic=input.getContext('2d'),sc=snapshot.getContext('2d'),tc=tiny.getContext('2d');
 function announce(next,message){status=next;if(message!==lastNotice){lastNotice=message;try{say(message);}catch{}}}
 function reset(){revision++;try{segmenter?.close();}catch{}segmenter=null;load=null;source=null;stream=null;last=-Infinity;lastTime=-1;lastMask=-Infinity;failed=false;status='idle';format='';personCoverage=0;lastNotice='';retryAfter=0;retries=0;}
 function set(value){const had=activeBackground(selection);selection=value;if(!activeBackground(value)||!had)reset();if(failed&&activeBackground(value)){failed=false;retryAfter=0;retries=0;}}
 function loadModel(now){
  if(load||segmenter||failed&&now<retryAfter||retries>=3)return;
  const ticket=revision;failed=false;retries++;
  announce('loading','Chargement du détourage de la personne…');
  load=Promise.resolve().then(factory).then(model=>{if(ticket!==revision){model.close();return;}segmenter=model;announce('waiting','Place-toi devant la caméra.');}).catch(()=>{if(ticket===revision){failed=true;retryAfter=performance.now()+3500;announce('error','Détourage indisponible : fond de sécurité. Nouvelle tentative automatique.');}}).finally(()=>{if(ticket===revision)load=null;});
 }
 function notice(ctx,x,y,w,h){
  if(!['loading','waiting','error','empty'].includes(status)||typeof ctx.fillText!=='function')return;
  const text=status==='loading'?'Chargement du détourage…':status==='error'?'Détourage indisponible — réessaie':status==='empty'?'Place-toi devant la caméra':'Détection de la personne…';
  const size=Math.max(10,Math.min(w,h)*.033);
  ctx.save();ctx.fillStyle='rgba(15,21,34,.86)';ctx.fillRect(x+w*.1,y+h*.06,w*.8,size*2);ctx.fillStyle='#fff';ctx.font='600 '+size+'px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,x+w*.5,y+h*.06+size,w*.75);ctx.restore();
 }
 function paint(ctx,video,now,x=0,y=0,w=ctx.canvas.width,h=ctx.canvas.height){
  if(!activeBackground(selection))return false;
  if(video!==source||video.srcObject!==stream){reset();source=video;stream=video.srcObject;}
  loadModel(now);
  ctx.save();
  try{
   ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';ctx.filter='none';
   ctx.fillStyle='#171822';ctx.fillRect(x,y,w,h);
   if(selection.kind==='image'){if(selection.country){const im=selection.img,scale=Math.min(w/im.naturalWidth,h/im.naturalHeight),iw=im.naturalWidth*scale,ih=im.naturalHeight*scale;ctx.drawImage(im,x+(w-iw)/2,y+(h-ih)/2,iw,ih);}else cover(ctx,selection.img,x,y,w,h);}
   if(selection.kind==='color'){ctx.fillStyle=selection.color;ctx.fillRect(x,y,w,h);}
   if(video.readyState<2||!video.videoWidth||!video.videoHeight){notice(ctx,x,y,w,h);return true;}
   if(segmenter&&now-last>=70&&video.currentTime!==lastTime){
    last=now;lastTime=video.currentTime;
    try{
     // Use a small canvas as input instead of the live HTMLVideoElement. This avoids
     // oversized masks and format/rotation problems on Safari; mask and frame match.
     const ratio=Math.min(1,720/Math.max(video.videoWidth,video.videoHeight));
     const sw=Math.max(1,Math.round(video.videoWidth*ratio)),sh=Math.max(1,Math.round(video.videoHeight*ratio));
     if(snapshot.width!==sw||snapshot.height!==sh){snapshot.width=sw;snapshot.height=sh;}
     sc.drawImage(video,0,0,sw,sh);
     const r=Math.min(1,384/Math.max(sw,sh)),iw=Math.max(1,Math.round(sw*r)),ih=Math.max(1,Math.round(sh*r));
     if(input.width!==iw||input.height!==ih){input.width=iw;input.height=ih;}
     ic.drawImage(snapshot,0,0,iw,ih);
     let received=false;
     segmenter.segmentForVideo(input,now,result=>{
      const p=normalizePersonMask(result);received=true;format=p.format;
      if(mask.width!==p.width||mask.height!==p.height){mask.width=p.width;mask.height=p.height;}
      const image=mc.createImageData(p.width,p.height),data=image.data;let visible=0;
      for(let i=0;i<p.values.length;i++){const j=4*i;const a=Math.round(clamp((p.values[i]-.32)/.48,0,1,0)*255);data[j]=data[j+1]=data[j+2]=255;data[j+3]=a;if(a>120)visible++;}
      mc.putImageData(image,0,0);personCoverage=visible/p.values.length;
      if(fg.width!==sw||fg.height!==sh){fg.width=sw;fg.height=sh;}
      fc.globalCompositeOperation='source-over';fc.clearRect(0,0,sw,sh);fc.drawImage(snapshot,0,0,sw,sh);
      fc.globalCompositeOperation='destination-in';fc.imageSmoothingEnabled=true;fc.drawImage(mask,0,0,sw,sh);fc.globalCompositeOperation='source-over';
      lastMask=now;retries=0;
      if(personCoverage>.001)announce('ready','Arrière-plan appliqué : personne détectée.');
      else announce('empty','Aucune personne détectée. Place-toi devant la caméra.');
     });
     if(!received)throw Error('Aucun résultat');
    }catch{failed=true;lastMask=-Infinity;try{segmenter.close();}catch{}segmenter=null;retryAfter=now+3500;announce('error','Détourage interrompu : réessaie ou choisis Fond naturel.');}
   }
   if(now-lastMask<=1000){
    if(selection.kind==='blur'){tc.drawImage(snapshot,0,0,tiny.width,tiny.height);ctx.imageSmoothingEnabled=true;ctx.drawImage(tiny,x,y,w,h);}
    const rect=actorRect(selection,x,y,w,h);
    ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.drawImage(fg,rect.x,rect.y,rect.w,rect.h);ctx.restore();
   }else if(status==='ready'){announce('waiting','En attente d’une nouvelle image de la caméra.');}
   if(studio(selection)&&selection.img){studioDesk(ctx,selection.img,x,y,w,h);}
   if(studio(selection))studioTicker(ctx,selection,now,x,y,w,h);
   notice(ctx,x,y,w,h);return true;
  }catch{ctx.fillStyle='#171822';ctx.fillRect(x,y,w,h);announce('error','Composition indisponible. Réessaie.');notice(ctx,x,y,w,h);return true;}
  finally{ctx.restore();}
 }
 function transformLandmarks(points){if(!points||!studio(selection))return points;const r=actorRect(selection,0,0,1,1);return points.map(p=>p?{...p,x:r.x+p.x*r.w,y:r.y+p.y*r.h}:p);}
 return {set,paint,reset,transformLandmarks,active:()=>activeBackground(selection),get:()=>selection,diagnostic:()=>({status,format,personCoverage})};
}
let flagRowsPromise;
async function backgroundCountries(){
 if(!flagRowsPromise)flagRowsPromise=fetch('/studio/pays-drapeaux.json').then(r=>{if(!r.ok)throw Error('Catalogue indisponible.');return r.json();}).then(d=>{if(!Array.isArray(d.rows))throw Error('Catalogue invalide.');return [...d.rows].sort((a,b)=>a.c==='ht'?-1:b.c==='ht'?1:a.n.localeCompare(b.n,'fr'));}).catch(e=>{flagRowsPromise=null;throw e;});
 return flagRowsPromise;
}
async function flagBackground(row){
 const src=row.f[0]==='s'?'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(row.f.slice(1)):'data:image/webp;base64,'+row.f.slice(1);
 const value=await imageBackground(src,'flag-'+row.c);return {...value,country:row.c};
}
// Selection is a draft. Only the explicit Apply action can invoke choose().
export function monterArrierePlans(container,{choose,finish,initial=null}){
 const style=document.createElement('style');
 style.textContent='.catv-bg-menu{color:#fff7e6;display:grid;gap:.55rem}.catv-bg-menu .catv-bg-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(5.6rem,1fr));gap:.45rem}.catv-bg-menu button{font:inherit;color:inherit;background:#252333;border:1px solid #78697b;border-radius:.6rem;padding:.45rem;min-height:2.5rem;cursor:pointer}.catv-bg-menu button[aria-pressed=true]{border:2px solid #edc765;color:#ffe19b}.catv-bg-menu button:disabled{opacity:.5;cursor:default}.catv-bg-menu img,.catv-bg-menu .catv-bg-swatch{width:100%;aspect-ratio:16/9;object-fit:cover;display:block;border-radius:.35rem;margin-bottom:.25rem}.catv-bg-menu button span{font-size:.78rem}.catv-bg-settings{display:grid;gap:.45rem;border:1px solid #6b5963;border-radius:.6rem;padding:.55rem}.catv-bg-settings[hidden]{display:none!important}.catv-bg-settings label{display:flex;align-items:center;gap:.35rem;flex-wrap:wrap}.catv-bg-settings input:not([type=checkbox]),.catv-bg-settings select{width:100%;box-sizing:border-box;color:#fff;background:#252333;border-radius:.4rem;padding:.3rem;border:1px solid #78697b}.catv-bg-settings input[type=range]{accent-color:#edc765}.catv-bg-menu [role=status]{margin:0;font-size:.85rem}.catv-bg-menu h3{margin:0;font-size:1.05rem}.catv-bg-menu input[hidden]{display:none!important}.catv-bg-actions{position:sticky;bottom:0;z-index:2;display:flex;gap:.5rem;background:#171621;padding:.6rem 0;box-shadow:0 -5px 10px #171621}.catv-bg-actions button{flex:1}.catv-bg-actions button:first-child{background:#e4bf69;color:#211b11;font-weight:700}.catv-bg-dialog{background:#171621;color:#fff7e6;border:1px solid #8e7758;border-radius:1rem;padding:1rem;max-width:min(31rem,94vw);max-height:85dvh;overflow:auto}.catv-bg-dialog::backdrop{background:#0008}';
 const root=document.createElement('div');root.className='catv-bg-menu';
 const heading=document.createElement('h3');heading.textContent='Arrière-plans';
 const status=document.createElement('p');status.setAttribute('role','status');
 const grid=document.createElement('div');grid.className='catv-bg-grid';
 const file=document.createElement('input');file.type='file';file.accept='image/*';file.hidden=true;
 const buttons=new Map();
 let applied=initial,draftId='none',draftFactory=null,busy=false,studioValue=studio(initial)?initial:null,flagCountry=initial?.country||'ht',rows=[];
 const apply=document.createElement('button');apply.type='button';apply.textContent='Appliquer';
 const close=document.createElement('button');close.type='button';close.textContent='Annuler';
 const actions=document.createElement('div');actions.className='catv-bg-actions';actions.append(apply,close);
 function highlight(){
  for(const [id,b] of buttons)b.setAttribute('aria-pressed',String(draftId===id));
  apply.disabled=busy||!draftFactory;
 }
 function selectDraft(id,factory,message='Choix prêt. Appuie sur Appliquer.'){
  if(busy)return;
  if(draftId==='plateau')studioValue=readStudioSettings();
  draftId=id;draftFactory=factory;
  studioControls.hidden=id!=='plateau';flagPanel.hidden=id!=='flags';
  if(id==='plateau')reflectStudio(studioValue||{});
  status.textContent=message;highlight();
 }
 function sync(next){
  applied=next;studioValue=studio(next)?next:null;flagCountry=next?.country||'ht';
  draftId=next?.country?'flags':next?.id||'none';draftFactory=async()=>next;
  studioControls.hidden=draftId!=='plateau';flagPanel.hidden=draftId!=='flags';
  if(studioValue)reflectStudio(studioValue);
  status.textContent='Choisis un arrière-plan, puis appuie sur Appliquer.';
  highlight();
  if(draftId==='flags'){draftFactory=null;highlight();void loadFlags();}
 }
 async function commit(){
  if(busy||!draftFactory)return;
  busy=true;grid.inert=true;flagPanel.inert=true;studioControls.inert=true;close.disabled=true;apply.textContent='Application…';highlight();
  status.textContent='Application de ton choix…';
  try{
   let value=await draftFactory();
   if(draftId==='plateau')value={...value,...readStudioSettings()};
   await choose(value);applied=value;
   finish?.();
  }catch(e){status.textContent=e.message||'Arrière-plan indisponible. Réessaie.';}
  finally{busy=false;grid.inert=false;flagPanel.inert=false;studioControls.inert=false;close.disabled=false;apply.textContent='Appliquer';highlight();}
 }
 apply.onclick=()=>void commit();
 close.onclick=()=>{if(!busy)finish?.();};
 function button(id,label,fn,src,color){
  const b=document.createElement('button');b.type='button';b.setAttribute('aria-pressed','false');
  if(src){const img=document.createElement('img');img.src=src;img.alt='';img.loading='lazy';b.append(img);}
  else if(color){const swatch=document.createElement('span');swatch.className='catv-bg-swatch';swatch.style.background=color;b.append(swatch);}
  const text=document.createElement('span');text.textContent=label;b.append(text);b.onclick=fn;buttons.set(id,b);grid.append(b);
 }
 button('none','Fond naturel',()=>selectDraft('none',async()=>null),null,'#242838');
 button('blur','Fond flou',()=>selectDraft('blur',async()=>({kind:'blur',id:'blur'})),null,'linear-gradient(130deg,#c4afa8,#7b9bb0,#56516e)');
 button('galerie','Ma galerie',()=>{if(!busy)file.click();},null,'linear-gradient(140deg,#4e3a6f,#b8986a)');
 file.onchange=()=>{const chosen=file.files?.[0];file.value='';if(chosen)selectDraft('galerie',()=>galleryBackground(chosen),'Image choisie : '+chosen.name+'. Appuie sur Appliquer.');};
 for(const c of CATALOGUE)button(c.id,c.name,()=>selectDraft(c.id,()=>imageBackground(c.src,c.id)),c.src);
 const flagPanel=document.createElement('section');flagPanel.hidden=true;flagPanel.className='catv-bg-settings';
 const flagSearch=document.createElement('input');flagSearch.type='search';flagSearch.placeholder='Rechercher un pays…';flagSearch.setAttribute('aria-label','Rechercher un drapeau de fond');
 const flagSelect=document.createElement('select');flagSelect.setAttribute('aria-label','Drapeau de fond');
 function selectFlag(){
  if(busy||draftId!=='flags')return;
  const row=rows.find(r=>r.c===flagSelect.value);
  if(row){flagCountry=row.c;draftFactory=()=>flagBackground(row);status.textContent=row.n+' sélectionné. Appuie sur Appliquer.';}
  else{draftFactory=null;status.textContent='Choisis un pays.';}
  highlight();
 }
 function filterFlags(){
  const q=flagSearch.value.trim().normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
  const filtered=rows.filter(r=>(r.n+' '+r.e+' '+r.c).normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().includes(q));
  flagSelect.replaceChildren(...filtered.map(r=>new Option(r.n,r.c)));
  if(filtered.some(r=>r.c===flagCountry))flagSelect.value=flagCountry;
  selectFlag();
 }
 async function loadFlags(){
  try{rows=await backgroundCountries();if(draftId==='flags'&&!busy)filterFlags();}
  catch(e){if(draftId==='flags'&&!busy){status.textContent=e.message;highlight();}}
 }
 flagSearch.oninput=filterFlags;flagSelect.onchange=selectFlag;
 flagPanel.append(flagSearch,flagSelect);
 button('flags','Drapeau de pays',()=>{selectDraft('flags',null,'Chargement des pays…');void loadFlags();},null,'linear-gradient(180deg,#182f92 50%,#c01839 50%)');
 const studioControls=document.createElement('section');studioControls.className='catv-bg-settings';studioControls.hidden=true;
 const legend=document.createElement('h3');legend.textContent='Réglages du plateau TV';
 const zoom=document.createElement('input');zoom.type='range';zoom.min='30';zoom.max='135';zoom.step='1';
 const height=document.createElement('input');height.type='range';height.min='-32';height.max='20';height.step='1';
 const title=document.createElement('input');title.type='text';title.maxLength=140;title.placeholder='Titre ou sujet de ton émission';
 const ticker=document.createElement('input');ticker.type='checkbox';
 const logo=document.createElement('input');logo.type='checkbox';
 const label=(text,input)=>{const l=document.createElement('label');l.append(text,input);return l;};
 const zoomLabel=label('Zoom de la personne',zoom),heightLabel=label('Hauteur de la personne',height);
 const zoomOut=document.createElement('output'),heightOut=document.createElement('output');zoomLabel.append(zoomOut);heightLabel.append(heightOut);
 function reflectStudio(v){const c=studioSettings(v);zoom.value=Math.round(c.zoom*100);height.value=Math.round(c.height*100);title.value=c.title;ticker.checked=c.ticker;logo.checked=c.logo;zoomOut.value=zoom.value+' %';heightOut.value=height.value+' %';}
 zoom.oninput=()=>{zoomOut.value=zoom.value+' %';};height.oninput=()=>{heightOut.value=height.value+' %';};
 function readStudioSettings(){return studioSettings({zoom:Number(zoom.value)/100,height:Number(height.value)/100,title:title.value,ticker:ticker.checked,logo:logo.checked});}
 const hint=document.createElement('small');hint.textContent='Ajuste ta position derrière le bureau et ton bandeau, puis appuie sur Appliquer.';
 studioControls.append(legend,hint,zoomLabel,heightLabel,label('Titre à faire défiler',title),label('Bandeau défilant',ticker),label('Logo Charlie’s Angel TV',logo));
 for(const [id,color,label] of [['noir','#15171e','Noir'],['bleu','#283e6b','Bleu studio'],['or','#806740','Or']])button(id,label,()=>selectDraft(id,async()=>({kind:'color',id,color})),null,color);
 root.append(style,heading,status,grid,file,flagPanel,studioControls,actions);container.append(root);sync(initial);
 return {sync,isBusy:()=>busy,getApplied:()=>applied};
}
export function ouvrirMenuArrierePlans({choose,initial,finish}){
 const dialog=document.createElement('dialog');dialog.className='catv-bg-dialog';document.body.append(dialog);
 const close=()=>{if(dialog.open)dialog.close();};
 const menu=monterArrierePlans(dialog,{choose,initial,finish:close});
 dialog.addEventListener('cancel',e=>{if(menu.isBusy())e.preventDefault();});
 dialog.addEventListener('close',()=>{dialog.remove();finish?.();},{once:true});dialog.showModal();return dialog;
}
