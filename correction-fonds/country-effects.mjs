/* CATV Pays et drapeaux – original composition code. Map/flag data is served locally. */
const countryKinds = Object.freeze({map:'Carte et drapeau',face:'Maquillage patriotique',flag:'Drapeau flottant',frame:'Cadre patriotique'});
let countryDataPromise, countryRows;
const countryImages = new Map(), countryPaths = new Map();
function countrySettings(settings){
 if(settings?.id!=='country'||!/^([a-z]{2})$/.test(settings.country)||!Object.hasOwn(countryKinds,settings.kind))return null;
 const limit=(v,a,b,f)=>Number.isFinite(Number(v))?Math.min(b,Math.max(a,Number(v))):f;
 return {id:'country',country:settings.country,kind:settings.kind,intensity:limit(settings.intensity,0,100,90),
 facePlace:['cheeks','left','right','forehead'].includes(settings.facePlace)?settings.facePlace:'cheeks',wave:settings.wave!==false,
 size:limit(settings.size,15,85,settings.kind==='flag'?30:55),x:limit(settings.x,0,100,settings.kind==='flag'?95:50),y:limit(settings.y,0,100,settings.kind==='flag'?5:50)};
}
function normalizeMask(settings){
 return settings?.id==='country'?countrySettings(settings):settings?maskAPI.animalSettings(settings.id,settings):null;
}
function screenMask(settings){return settings?.id==='country'&&settings.kind!=='face';}
async function countryCatalog(){
 if(!countryDataPromise)countryDataPromise=fetch('/studio/pays-drapeaux.json',{credentials:'same-origin'}).then(async r=>{
  if(!r.ok)throw Error('Le catalogue des pays est indisponible.');
  const data=await r.json();
  if(!Array.isArray(data.rows))throw Error('Catalogue des pays invalide.');
  countryRows=new Map(data.rows.map(row=>[row.c,row]));return [...countryRows.values()];
 }).catch(e=>{countryDataPromise=null;throw e;});
 return countryDataPromise;
}
function flagSource(row){return row.f[0]==='s'?'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(row.f.slice(1)):'data:image/webp;base64,'+row.f.slice(1);}
async function prepareCountry(settings){
 const s=countrySettings(settings); if(!s||!s.intensity)return s;
 await countryCatalog();const row=countryRows.get(s.country);if(!row)throw Error('Ce pays est indisponible.');
 if(!countryImages.has(s.country)){
  const image=new Image(); image.src=flagSource(row);
  await image.decode();countryImages.set(s.country,image);
 }
 if(s.kind==='map'&&!countryPaths.has(s.country))countryPaths.set(s.country,new Path2D(row.p));
 return s;
}
function paintCountry(ctx,landmarks,viewport,s){
 const row=countryRows?.get(s.country),flag=countryImages.get(s.country);
 if(!row||!flag||!s.intensity)return false;
 const {x=0,y=0,width:w,height:h}=viewport;
 if(!(w>0&&h>0))return false;
 const min=Math.min(w,h), opacity=s.intensity/100;
 ctx.save();
 try{
  ctx.translate(x,y);ctx.globalAlpha*=opacity;ctx.filter='none';
  if(s.kind==='face'){
   if(!landmarks?.[234]||!landmarks?.[454])return false;
   const pt=i=>[landmarks[i].x*w,landmarks[i].y*h];
   const a=pt(234),b=pt(454),fw=Math.hypot(b[0]-a[0],b[1]-a[1]),angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
   if(!Number.isFinite(fw)||fw<12)return false;
   const span=fw*(.16+s.size*.0028);
   const locations={cheeks:[50,280],left:[50],right:[280],forehead:[151]};
   for(const i of locations[s.facePlace]||locations.cheeks){
    if(!landmarks[i])continue;const [px,py]=pt(i);ctx.save();ctx.translate(px,py);ctx.rotate(angle);
    ctx.beginPath();ctx.ellipse(0,0,span*.5,span*.30,0,0,Math.PI*2);ctx.clip();ctx.drawImage(flag,-span*.5,-span*.375,span,span*.75);ctx.restore();
   }
   return true;
  }
  if(s.kind==='frame'){
   const t=min*(.012+s.size*.001), fw=Math.min(w*.28,Math.max(t*2.4,min*.20)),fh=fw*.75;
   // A flag-inspired border: the same flag fills each edge with the centre unobstructed.
   ctx.save();ctx.beginPath();ctx.rect(0,0,w,h);ctx.rect(t,t,w-2*t,h-2*t);ctx.clip('evenodd');ctx.drawImage(flag,0,0,w,h);ctx.restore();
   ctx.drawImage(flag,w-fw-t,t,fw,fh); return true;
  }
  let sw=min*s.size/100,sh=s.kind==='map'?sw*row.h/row.w:sw*.75;
  if(sh>h*.86){sw*=h*.86/sh;sh=h*.86;}if(sw>w*.88){sh*=w*.88/sw;sw=w*.88;}
  const margin=min*.025,dx=margin+Math.max(0,w-sw-margin*2)*s.x/100,dy=margin+Math.max(0,h-sh-margin*2)*s.y/100;
  if(s.kind==='map'){
   const silhouette=countryPaths.get(s.country);if(!silhouette)return false;
   ctx.save();ctx.translate(dx,dy);ctx.scale(sw/row.w,sh/row.h);
   ctx.clip(silhouette,'evenodd');ctx.drawImage(flag,0,0,row.w,row.h);ctx.restore();
   // Preserve the national emblem visually for the Haitian example, on top of the map.
   if(s.country==='ht'){
    const ew=sw*.26,eh=ew*(120.5/151.4);
    ctx.drawImage(flag,flag.naturalWidth*244.3/640,flag.naturalHeight*179.7/480,flag.naturalWidth*151.4/640,flag.naturalHeight*120.5/480,dx+sw*.57,dy+sh*.28,ew,eh);
   }
  } else {
   // A gently waving silhouette, sampled in small vertical strips without video or external assets.
   const slices=24;for(let i=0;i<slices;i++){
    const sx=flag.naturalWidth*i/slices,sw0=flag.naturalWidth/slices,ox=dx+sw*i/slices;
    const wave=s.wave?Math.sin(i/slices*Math.PI*2+Date.now()/650)*sh*.065:0;
    ctx.drawImage(flag,sx,0,sw0,flag.naturalHeight,ox,dy+wave,sw/slices+.35,sh);
   }
  }
  return true;
 }finally{ctx.restore();}
}
function paintMask(ctx,points,viewport,settings){
 if(!settings?.intensity)return false;
 return settings.id==='country'?paintCountry(ctx,points,viewport,settings):points?maskAPI.paintAnimalMask(ctx,points,viewport,settings):false;
}
function countryControl(container,{choose,finish,initial}){
 let rows=[],current=countrySettings(initial),settings=current||countrySettings({id:'country',country:'ht',kind:'map'}),page=0,busy=false,request=0,animation=0;
 const tag=(name,attrs={},label='')=>{const e=document.createElement(name);Object.assign(e,attrs);if(label)e.textContent=label;return e;};
 const status=tag('p',{className:'country-status'});status.setAttribute('role','status');
 const search=tag('input',{type:'search',placeholder:'Rechercher un pays…'});search.setAttribute('aria-label','Rechercher un pays');
 const kind=tag('select');kind.setAttribute('aria-label','Type d’effet patriotique');for(const [v,label] of Object.entries(countryKinds))kind.add(new Option(label,v));
 const grid=tag('div',{className:'country-grid'}),nav=tag('div',{className:'country-nav'});
 const prev=tag('button',{type:'button'},'Précédent'),count=tag('span'),next=tag('button',{type:'button'},'Suivant');nav.append(prev,count,next);
 const preview=tag('canvas',{width:320,height:200,className:'country-preview'});preview.setAttribute('aria-label','Aperçu du filtre choisi');
 const chosen=tag('strong',{className:'country-chosen'});
 const controls=tag('div',{className:'country-adjust'});
 const faceLabel=tag('label',{},'Place sur le visage'),facePlace=tag('select');facePlace.setAttribute('aria-label','Place sur le visage');
 for(const [key,name] of [['cheeks','Deux joues'],['left','Joue gauche'],['right','Joue droite'],['forehead','Front']])facePlace.add(new Option(name,key));
 faceLabel.append(facePlace);controls.append(faceLabel);
 facePlace.onchange=()=>{settings={...settings,facePlace:facePlace.value};void draw();};
 const waveLabel=tag('label',{},'Animer le drapeau'),wave=tag('input',{type:'checkbox'});wave.setAttribute('aria-label','Faire flotter le drapeau');waveLabel.append(wave);controls.append(waveLabel);
 wave.onchange=()=>{settings={...settings,wave:wave.checked};void draw();};
 const help=tag('p',{className:'country-status'},'Pour placer le drapeau derrière toi, ouvre Arrière-plans puis Drapeau de pays.');
 const sliders={};
 for(const [field,title,min,max] of [['intensity','Opacité',0,100],['size','Taille',15,85],['x','Position horizontale',0,100],['y','Position verticale',0,100]]){
  const label=tag('label',{},title),input=tag('input',{type:'range',min,max}),out=tag('output');label.append(input,out);controls.append(label);sliders[field]={input,out,label};
  input.oninput=()=>{settings={...settings,[field]:input.valueAsNumber};out.value=input.value+' %';void draw();};
 }
 const actions=tag('div',{className:'country-actions'}),apply=tag('button',{type:'button',className:'pill'},'Appliquer'),remove=tag('button',{type:'button',className:'pill'},'Sans effet'),close=tag('button',{type:'button',className:'pill'},'Fermer');actions.append(apply,remove,close);close.onclick=finish;
 function reflect(){kind.value=settings.kind;facePlace.value=settings.facePlace;faceLabel.hidden=settings.kind!=='face';wave.checked=settings.wave;waveLabel.hidden=settings.kind!=='flag';chosen.textContent=countryRows?.get(settings.country)?.n||settings.country.toUpperCase();for(const [field,{input,out,label}] of Object.entries(sliders)){input.value=settings[field];out.value=input.value+' %';label.hidden=(field==='x'||field==='y')&&['face','frame'].includes(settings.kind);}for(const b of grid.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.country===settings.country));}
 const normal=v=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 function render(){const query=normal(search.value.trim()),filtered=rows.filter(r=>normal([r.n,r.e,r.c].join(' ')).includes(query));
 const pages=Math.max(1,Math.ceil(filtered.length/24));page=Math.max(0,Math.min(page,pages-1));grid.replaceChildren();
 for(const row of filtered.slice(page*24,(page+1)*24)){
  const btn=tag('button',{type:'button',className:'country-card'});btn.dataset.country=row.c;const img=tag('img',{src:flagSource(row),alt:'',loading:'lazy'});const name=tag('span',{},row.n);btn.append(img,name);btn.onclick=()=>{settings={...settings,country:row.c};reflect();void draw();};grid.append(btn);
 }prev.disabled=page===0;next.disabled=page===pages-1;count.textContent=filtered.length?((page+1)+' / '+pages+' · '+filtered.length+' pays'):'Aucun résultat';reflect();}
 async function draw(){cancelAnimationFrame(animation);const ticket=++request;try{await prepareCountry({...settings,intensity:Math.max(settings.intensity,1)});if(ticket!==request)return;const c=preview.getContext('2d');c.clearRect(0,0,320,200);c.fillStyle='#23252e';c.fillRect(0,0,320,200);
  if(settings.kind==='face'){c.fillStyle='#a87962';c.beginPath();c.ellipse(160,96,49,67,0,0,Math.PI*2);c.fill();const marks=[];marks[234]={x:111/320,y:97/200};marks[454]={x:209/320,y:97/200};marks[50]={x:136/320,y:107/200};marks[280]={x:184/320,y:107/200};marks[151]={x:160/320,y:66/200};paintCountry(c,marks,{width:320,height:200},settings);}
  else {paintCountry(c,null,{width:320,height:200},settings);if(settings.kind==='flag'&&settings.wave){
    const animate=()=>{if(ticket!==request||!container.isConnected||!preview.getClientRects().length||settings.kind!=='flag'||!settings.wave)return;c.fillStyle='#23252e';c.fillRect(0,0,320,200);paintCountry(c,null,{width:320,height:200},settings);animation=requestAnimationFrame(animate);};animation=requestAnimationFrame(animate);
  }}
 }catch(e){if(ticket===request)status.textContent=e.message;}}
 kind.onchange=()=>{settings={...settings,kind:kind.value,x:kind.value==='flag'?95:50,y:kind.value==='flag'?5:50,size:kind.value==='flag'?30:55};reflect();void draw();};
 search.oninput=()=>{page=0;render();};prev.onclick=()=>{page--;render();};next.onclick=()=>{page++;render();};
 async function submit(value){if(busy)return;busy=true;apply.disabled=remove.disabled=true;status.textContent='';try{if(value)await prepareCountry(value);await choose(value);current=value;finish();}catch(e){status.textContent=e.message||'Effet indisponible.';}finally{busy=false;apply.disabled=remove.disabled=false;}}
 apply.onclick=()=>void submit(settings);remove.onclick=()=>void submit(null);
 const style=tag('style');style.textContent='.country-tabs,.country-nav,.country-actions{display:flex;gap:.4rem;align-items:center;flex-wrap:wrap;margin:.45rem 0}.country-tabs button[aria-selected=true]{border:2px solid #d6ae58}.country-panel{width:100%;min-width:0}.country-panel input[type=search],.country-panel select{width:100%;margin:.3rem 0;color:inherit;background:#292835;border:1px solid #6f6374;border-radius:.45rem;padding:.35rem}.country-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(4.2rem,1fr));gap:.3rem;max-height:11rem;overflow:auto}.country-card{display:grid;justify-items:center;gap:.15rem;padding:.25rem;border:1px solid #635a67;border-radius:.45rem;background:#292835;color:#fff7eb;font-size:.72rem;overflow:hidden}.country-card img{width:100%;max-width:3.8rem;aspect-ratio:4/3;object-fit:contain}.country-card[aria-pressed=true]{border:2px solid #dfb759}.country-preview{display:block;width:min(100%,18rem);height:auto;max-height:9rem;object-fit:contain;margin:.4rem auto;border-radius:.5rem;background:#24242e}.country-adjust{display:grid;grid-template-columns:repeat(auto-fit,minmax(8rem,1fr));gap:.4rem}.country-adjust label{display:grid;font-size:.75rem;min-width:0}.country-adjust input{width:100%}.country-adjust [hidden],.country-panel[hidden],.country-tabs~[hidden]{display:none!important}.country-actions button{flex:1}.country-status{font-size:.76rem}';
 container.append(style,status,search,grid,nav,chosen,kind,preview,controls,help,actions);
 return {async open(){if(rows.length){render();void draw();return;}status.textContent='Chargement des pays…';try{rows=(await countryCatalog()).sort((a,b)=>a.n.localeCompare(b.n,'fr'));const h=rows.findIndex(r=>r.c==='ht');if(h>=0)rows.unshift(rows.splice(h,1)[0]);status.textContent='';render();void draw();}catch(e){status.textContent=e.message;}},
 sync(s){current=countrySettings(s);if(current)settings=current;reflect();if(rows.length)void draw();}};
}
export function monterMasques(container,{choose,finish,initial=null}){
 container.replaceChildren();const tabs=document.createElement('div');tabs.className='country-tabs';tabs.setAttribute('role','tablist');
 const animal=document.createElement('button'),country=document.createElement('button');for(const b of [animal,country]){b.type='button';b.className='pill';b.setAttribute('role','tab');tabs.append(b);}animal.textContent='Masques animaux';country.textContent='Pays et drapeaux';
 const a=document.createElement('div'),c=document.createElement('div');c.className='country-panel';a.setAttribute('role','tabpanel');c.setAttribute('role','tabpanel');container.append(tabs,a,c);
 const menuAnimal=monterMasquesAnimaux(a,{choose:async s=>{await choose(s);menuCountry.sync(null);},finish,initial:initial?.id==='country'?null:initial});
 const menuCountry=countryControl(c,{choose:async s=>{await choose(s);menuAnimal.sync(null);},finish,initial});
 function switchTo(p){const isCountry=p==='country';a.hidden=isCountry;c.hidden=!isCountry;animal.setAttribute('aria-selected',String(!isCountry));country.setAttribute('aria-selected',String(isCountry));if(isCountry)void menuCountry.open();}
 animal.onclick=()=>switchTo('animal');country.onclick=()=>switchTo('country');switchTo(initial?.id==='country'?'country':'animal');
 return {sync(s){menuAnimal.sync(s?.id==='country'?null:s);menuCountry.sync(s);if(s?.id==='country')switchTo('country');}};
}

