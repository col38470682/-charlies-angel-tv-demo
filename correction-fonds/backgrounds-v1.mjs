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
async function createSegmenter(){
 const {ImageSegmenter,FilesetResolver}=await import(CDN+'/vision_bundle.mjs');
 const files=await FilesetResolver.forVisionTasks(CDN+'/wasm');
 return ImageSegmenter.createFromOptions(files,{baseOptions:{modelAssetPath:MODEL,delegate:'CPU'},runningMode:'VIDEO',outputConfidenceMasks:true,outputCategoryMask:false});
}
function surface(){return document.createElement('canvas');}
function cover(ctx,img,x,y,w,h){
 const iw=img.videoWidth||img.naturalWidth||img.width,ih=img.videoHeight||img.naturalHeight||img.height;
 if(!iw||!ih)return;
 const s=Math.max(w/iw,h/ih),sw=w/s,sh=h/s;
 ctx.drawImage(img,(iw-sw)/2,(ih-sh)/2,sw,sh,x,y,w,h);
}
export function creerArrierePlan(say=()=>{},factory=createSegmenter){
 let selection=null,segmenter=null,load=null,revision=0,source=null,stream=null,last=-Infinity,lastTime=-1,lastMask=-Infinity,failed=false;
 const mask=surface(),fg=surface(),tiny=surface();tiny.width=16;tiny.height=16;
 const mc=mask.getContext('2d'),fc=fg.getContext('2d'),tc=tiny.getContext('2d');
 function reset(){revision++;segmenter?.close();segmenter=null;load=null;source=null;stream=null;last=-Infinity;lastTime=-1;lastMask=-Infinity;failed=false;}
 function set(value){selection=value;if(!activeBackground(value))reset();}
 function loadModel(){
  if(load||segmenter||failed)return;
  const ticket=revision;
  say('Chargement du détourage…');
  load=Promise.resolve().then(factory).then(model=>{if(ticket!==revision){model.close();return;}segmenter=model;}).catch(()=>{if(ticket===revision){failed=true;say('Détourage indisponible : arrière-plan de sécurité affiché.');}}).finally(()=>{if(ticket===revision)load=null;});
 }
 function paint(ctx,video,now,x=0,y=0,w=ctx.canvas.width,h=ctx.canvas.height){
  if(!activeBackground(selection))return false;
  if(video!==source||video.srcObject!==stream){reset();source=video;stream=video.srcObject;}
  loadModel();
  ctx.save();
  try{
   ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';ctx.filter='none';
   ctx.fillStyle='#171822';ctx.fillRect(x,y,w,h);
   if(selection.kind==='image')cover(ctx,selection.img,x,y,w,h);
   if(selection.kind==='color'){ctx.fillStyle=selection.color;ctx.fillRect(x,y,w,h);}
   if(video.readyState<2||!video.videoWidth)return true;
   if(segmenter&&now-last>=85&&video.currentTime!==lastTime){
    last=now;lastTime=video.currentTime;
    try{
     segmenter.segmentForVideo(video,now,result=>{
      const p=result.confidenceMasks?.[1];if(!p)throw Error('Masque absent');
      if(mask.width!==p.width||mask.height!==p.height){mask.width=p.width;mask.height=p.height;}
      const values=p.getAsFloat32Array(),image=mc.createImageData(p.width,p.height),data=image.data;
      for(let i=0;i<values.length;i++){const j=4*i;data[j]=data[j+1]=data[j+2]=255;data[j+3]=Math.round(Math.max(0,Math.min(1,(values[i]-.48)/.4))*255);}
      mc.putImageData(image,0,0);if(lastMask===-Infinity)say('Arrière-plan appliqué.');lastMask=now;
     });
    }catch{failed=true;lastMask=-Infinity;segmenter.close();segmenter=null;say('Détourage interrompu : arrière-plan de sécurité affiché.');}
   }
   if(now-lastMask>350)return true;
   if(selection.kind==='blur'){
    tc.drawImage(video,0,0,tiny.width,tiny.height);
    ctx.imageSmoothingEnabled=true;ctx.drawImage(tiny,x,y,w,h);
   }
   const width=Math.max(1,Math.round(w)),height=Math.max(1,Math.round(h));
   if(fg.width!==width||fg.height!==height){fg.width=width;fg.height=height;}
   fc.globalCompositeOperation='source-over';fc.clearRect(0,0,width,height);fc.drawImage(video,0,0,width,height);
   fc.globalCompositeOperation='destination-in';fc.imageSmoothingEnabled=true;fc.drawImage(mask,0,0,width,height);
   fc.globalCompositeOperation='source-over';ctx.drawImage(fg,x,y,w,h);
   return true;
  }catch{ctx.fillStyle='#171822';ctx.fillRect(x,y,w,h);return true;}
  finally{ctx.restore();}
 }
 return {set,paint,reset,active:()=>activeBackground(selection),get:()=>selection};
}
export function monterArrierePlans(container,{choose,finish,initial=null}){
 const style=document.createElement('style');
 style.textContent='.catv-bg-menu{color:#fff7e6;display:grid;gap:.55rem}.catv-bg-menu .catv-bg-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(5.6rem,1fr));gap:.45rem}.catv-bg-menu button{font:inherit;color:inherit;background:#252333;border:1px solid #78697b;border-radius:.6rem;padding:.45rem;min-height:2.5rem;cursor:pointer}.catv-bg-menu button[aria-pressed=true]{border:2px solid #edc765;color:#ffe19b}.catv-bg-menu img,.catv-bg-menu .catv-bg-swatch{width:100%;aspect-ratio:16/9;object-fit:cover;display:block;border-radius:.35rem;margin-bottom:.25rem}.catv-bg-menu button span{font-size:.78rem}.catv-bg-menu [role=status]{margin:0;font-size:.85rem}.catv-bg-menu [role=status]:empty{display:none}.catv-bg-menu h3{margin:0;font-size:1.05rem}.catv-bg-menu input[hidden]{display:none!important}.catv-bg-dialog{background:#171621;color:#fff7e6;border:1px solid #8e7758;border-radius:1rem;padding:1rem;max-width:min(31rem,94vw);max-height:85dvh;overflow:auto}.catv-bg-dialog::backdrop{background:#0008}';
 const root=document.createElement('div');root.className='catv-bg-menu';
 const heading=document.createElement('h3');heading.textContent='Arrière-plans';
 const status=document.createElement('p');status.setAttribute('role','status');
 const grid=document.createElement('div');grid.className='catv-bg-grid';
 const file=document.createElement('input');file.type='file';file.accept='image/*';file.hidden=true;
 const buttons=new Map();let selected=initial,busy=false;
 function sync(next){selected=next;for(const [id,b] of buttons)b.setAttribute('aria-pressed',String((selected?.id||'none')===id));}
 async function apply(factory){if(busy)return;busy=true;grid.inert=true;status.textContent='';try{const value=await factory();await choose(value);sync(value);finish?.();}catch(e){status.textContent=e.message||'Arrière-plan indisponible.';}finally{busy=false;grid.inert=false;}}
 function button(id,label,fn,src,color){
  const b=document.createElement('button');b.type='button';b.setAttribute('aria-pressed','false');
  if(src){const img=document.createElement('img');img.src=src;img.alt='';img.loading='lazy';b.append(img);}
  else if(color){const swatch=document.createElement('span');swatch.className='catv-bg-swatch';swatch.style.background=color;b.append(swatch);}
  const text=document.createElement('span');text.textContent=label;b.append(text);b.onclick=fn;buttons.set(id,b);grid.append(b);
 }
 button('none','Fond naturel',()=>apply(async()=>null),null,'#242838');
 button('blur','Fond flou',()=>apply(async()=>({kind:'blur',id:'blur'})),null,'linear-gradient(130deg,#c4afa8,#7b9bb0,#56516e)');
 button('galerie','Ma galerie',()=>file.click(),null,'linear-gradient(140deg,#4e3a6f,#b8986a)');
 file.onchange=()=>{const chosen=file.files?.[0];file.value='';if(chosen)void apply(()=>galleryBackground(chosen));};
 for(const c of CATALOGUE)button(c.id,c.name,()=>apply(()=>imageBackground(c.src,c.id)),c.src);
 for(const [id,color,label] of [['noir','#15171e','Noir'],['bleu','#283e6b','Bleu studio'],['or','#806740','Or']])button(id,label,()=>apply(async()=>({kind:'color',id,color})),null,color);
 const close=document.createElement('button');close.type='button';close.textContent='Fermer';close.onclick=()=>finish?.();
 root.append(style,heading,status,grid,file,close);container.append(root);sync(initial);return {sync};
}
export function ouvrirMenuArrierePlans({choose,initial,finish}){
 const dialog=document.createElement('dialog');dialog.className='catv-bg-dialog';document.body.append(dialog);
 const close=()=>{if(dialog.open)dialog.close();};
 monterArrierePlans(dialog,{choose,initial,finish:close});
 dialog.addEventListener('close',()=>{dialog.remove();finish?.();},{once:true});dialog.showModal();return dialog;
}

