/* Original face-anchored animal masks. Canvas-only; no user media leaves the device. */
const P=(id,name,group,colors,ear)=>Object.freeze({id:'animal-'+id,name,group,colors:Object.freeze(colors),ear});
export const animalPresets=Object.freeze([
 P('dog','Chien','Compagnons',['#bb8356','#f3d7b3','#472e32'],'floppy'),
 P('cat','Chat','Compagnons',['#d9a375','#ffe6cf','#673c41'],'point'),
 P('rabbit','Lapin','Compagnons',['#e4cecf','#f7b8cb','#765262'],'rabbit'),
 P('mouse','Souris','Compagnons',['#998d9c','#f6b5cb','#4b394f'],'mouse'),
 P('hamster','Hamster','Compagnons',['#d5a36c','#fff0cd','#9b5361'],'round'),
 P('bear','Ours brun','Forêt',['#905945','#dfb187','#3f2928'],'round'),
 P('koala','Koala','Forêt',['#9caab3','#e1d8d9','#34303f'],'koala'),
 P('panda','Panda','Forêt',['#f7eee1','#ddd0ca','#282533'],'roundInk'),
 P('fox','Renard','Forêt',['#e77e43','#fff0d2','#57363a'],'point'),
 P('wolf','Loup','Forêt',['#7e909c','#d1dce0','#39444f'],'point'),
 P('raccoon','Raton laveur','Forêt',['#a3a5b0','#e4e1df','#37303b'],'point'),
 P('deer','Cerf','Forêt',['#b77754','#f7d6ab','#704438'],'deer'),
 P('squirrel','Écureuil','Forêt',['#b76f46','#f8d2a1','#75423b'],'tuft'),
 P('monkey','Singe','Forêt',['#996352','#e0b594','#51333b'],'mouse'),
 P('lion','Lion','Savane',['#e5ad56','#ffdd92','#ad5b34'],'lion'),
 P('tiger','Tigre','Savane',['#f1a640','#fff1d2','#3c2b30'],'roundInk'),
 P('leopard','Léopard','Savane',['#d8a15a','#ffe2a4','#694332'],'round'),
 P('zebra','Zèbre','Savane',['#eee9e4','#fff9ee','#302e39'],'point'),
 P('giraffe','Girafe','Savane',['#e7b75c','#ffe1a1','#a15f41'],'giraffe'),
 P('elephant','Éléphant','Savane',['#8a9bab','#d8c5ce','#556778'],'elephant'),
 P('hippo','Hippopotame','Savane',['#9e94ac','#dfbec8','#6a536d'],'round'),
 P('pig','Cochon','Ferme',['#f3a9bc','#ffdae0','#a25d77'],'pig'),
 P('cow','Vache','Ferme',['#eae0d3','#eba4a8','#453d44'],'cow'),
 P('goat','Chèvre','Ferme',['#c6b29d','#fff0d7','#64524e'],'goat'),
 P('sheep','Mouton','Ferme',['#f4e9d8','#d4c2b7','#8b6f70'],'sheep'),
 P('chicken','Poule','Ferme',['#fff2d7','#e8ac53','#dc5963'],'comb'),
 P('rooster','Coq','Ferme',['#ac5e42','#edbd59','#da263f'],'rooster'),
 P('duck','Canard','Oiseaux',['#f8d56b','#ff9c4b','#a36932'],'none'),
 P('owl','Hibou','Oiseaux',['#94705b','#f2d4a1','#5a403d'],'owl'),
 P('penguin','Pingouin','Oiseaux',['#43505d','#f3eee1','#e99549'],'none'),
 P('frog','Grenouille','Eau & nature',['#80bc6d','#d5e16b','#376d55'],'frog'),
 P('crocodile','Crocodile','Eau & nature',['#699b66','#c8d285','#3e6550'],'none'),
]);
const byID=new Map(animalPresets.map(x=>[x.id,x]));
export function animalSettings(id,options={}){
 const model=byID.get(id);if(!model||!options||typeof options!=='object')return null;
 const colors=options.colors??model.colors,intensity=options.intensity??100;
 if(!Number.isFinite(intensity)||!Array.isArray(colors)||colors.length!==3||colors.some(x=>typeof x!=='string'||!/^#[\da-f]{6}$/i.test(x)))return null;
 return {id,colors:[...colors],intensity:Math.round(Math.min(100,Math.max(0,intensity)))};
}
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
const mix=(a,b,t)=>'#'+rgb(a).map((v,i)=>Math.round(v*(1-t)+rgb(b)[i]*t).toString(16).padStart(2,'0')).join('');
function oval(c,x,y,rx,ry,fill,stroke=null,sw=1,angle=0){c.beginPath();c.ellipse(x,y,rx,ry,angle,0,Math.PI*2);if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=sw;c.stroke();}}
function polygon(c,pts,fill,stroke=null,sw=1){c.beginPath();c.moveTo(...pts[0]);for(const p of pts.slice(1))c.lineTo(...p);if(fill){c.closePath();c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=sw;c.stroke();}}
function stroke(c,pts,col,sw=2){polygon(c,pts,null,col,sw);}
function shape(c,commands,fill,outline=null,width=1){c.beginPath();for(const [op,...args] of commands){if(op==='M')c.moveTo(...args);else if(op==='L')c.lineTo(...args);else if(op==='Q')c.quadraticCurveTo(...args);else if(op==='C')c.bezierCurveTo(...args);else if(op==='Z')c.closePath();}if(fill){c.fillStyle=fill;c.fill();}if(outline){c.strokeStyle=outline;c.lineWidth=width;c.stroke();}}
function grad(c,x,y,r,base,hi){const g=c.createRadialGradient(x,y,5,x,y,r);g.addColorStop(0,hi);g.addColorStop(1,base);return g;}
function bilateral(c,fn){for(const side of [-1,1]){c.save();c.scale(side,1);fn(side);c.restore();}}
function muzzle(c,a,b,ink,kind='normal',y=42){
 if(kind==='cheeks'||kind==='normal'){
  oval(c,-22,y,34,23,a);oval(c,22,y,34,23,a);oval(c,0,y+15,28,15,mix(a,b,.2));
  shape(c,[['M',-15,y-13],['Q',0,y-23,15,y-13],['Q',10,y+2,0,y+4],['Q',-10,y+2,-15,y-13],['Z']],ink);
  shape(c,[['M',0,y+3],['L',0,y+13],['Q',-13,y+22,-23,y+13]],null,ink,2);
  shape(c,[['M',0,y+13],['Q',13,y+22,23,y+13]],null,ink,2);
  if(kind==='cheeks')bilateral(c,()=>{for(const [x,v] of [[19,0],[29,6],[19,12]])oval(c,x,y+v,1.7,1.7,ink);for(const k of [-1,0,1])stroke(c,[[29,y+8],[76,y+k*11]],ink,1.5);});
 }
}
function ears(c,model,base,light,ink){
 const e=model.ear;
 const darker=mix(base,ink,.27), inner=mix(light,'#ecb2bc',.35);
 if(e==='none')return;
 if(e==='lion'){
  for(let i=0;i<22;i++){let angle=i*Math.PI*2/22;oval(c,Math.cos(angle)*96,12+Math.sin(angle)*107,26,34,i%2?darker:ink,null,1,angle+Math.PI/2);}
 }
 bilateral(c,()=>{
   if(['round','roundInk','mouse','koala','lion'].includes(e)){
    const rx=e==='mouse'?43:e==='koala'?48:31,ry=e==='mouse'?42:e==='koala'?42:28;
    const x=e==='koala'?83:e==='mouse'?88:67,y=e==='mouse'?-59:e==='koala'?-61:-70;
    if(e==='koala')for(let i=0;i<9;i++){const t=i*Math.PI/4;oval(c,x+Math.cos(t)*32,y+Math.sin(t)*31,17,17,base);}
    oval(c,x,y,rx,ry,e==='roundInk'?ink:darker);oval(c,x,y,rx*.64,ry*.62,e==='roundInk'?mix(ink,light,.22):inner);
   }else if(e==='floppy'){
    shape(c,[['M',66,-70],['C',111,-84,130,-5,116,48],['C',107,71,75,38,66,-3],['Z']],darker,ink,1.5);
    shape(c,[['M',79,-57],['Q',116,-40,109,23],['Q',97,12,87,-19],['Z']],mix(darker,inner,.45));
   }else if(e==='rabbit'){
    shape(c,[['M',35,-58],['C',12,-128,34,-175,58,-172],['C',89,-165,84,-92,67,-58],['Z']],base,ink,1.3);
    shape(c,[['M',46,-69],['C',30,-125,46,-156,59,-151],['Q',76,-127,61,-67],['Z']],inner);
   }else if(e==='point'||e==='tuft'||e==='owl'||e==='pig'){
    const height=e==='tuft'?-136:e==='owl'?-101:e==='pig'?-92:-117;
    polygon(c,[[43,-54],[87,height],[101,-44]],darker,ink,1.3);
    polygon(c,[[58,-58],[85,height+20],[90,-54]],inner);
    if(e==='tuft'||e==='owl')polygon(c,[[80,height+7],[86,height-10],[90,height+4]],ink);
   }else if(e==='deer'||e==='cow'||e==='goat'||e==='giraffe'||e==='sheep'){
    shape(c,[['M',62,-50],['Q',112,-90,131,-52],['Q',109,-15,66,-29],['Z']],base,ink,1.2);
    shape(c,[['M',72,-44],['Q',111,-67,117,-50],['Q',103,-29,74,-33],['Z']],inner);
    if(e==='deer'){
      const h=ink;
      stroke(c,[[57,-69],[69,-112],[61,-151],[72,-172]],h,10);
      stroke(c,[[67,-113],[92,-123],[105,-145]],h,7);
      stroke(c,[[63,-145],[43,-157],[38,-176]],h,6);
    } else if(e==='cow')shape(c,[['M',49,-65],['Q',82,-85,74,-112],['Q',96,-100,95,-81],['Q',88,-55,57,-51],['Z']],light,ink,1.5);
    else if(e==='goat')shape(c,[['M',41,-62],['Q',50,-103,39,-139],['Q',76,-116,70,-62],['Z']],ink);
    else if(e==='giraffe'){stroke(c,[[47,-67],[43,-117]],ink,10);oval(c,43,-120,13,10,darker);}
   }else if(e==='elephant'){
    shape(c,[['M',66,-55],['C',138,-92,164,-15,144,55],['C',127,104,88,78,65,38],['Z']],base,ink,2);
    shape(c,[['M',87,-43],['C',137,-55,144,-7,130,44],['Q',111,72,83,37],['Z']],inner);
   }else if(e==='frog'){
    oval(c,58,-41,40,39,base,ink,2);oval(c,58,-44,29,27,light);
   }
 });
 if(e==='comb'||e==='rooster'){
   for(let i=0;i<(e==='rooster'?5:3);i++){const x=(i-(e==='rooster'?2:1))*18;oval(c,x,-83-Math.max(0,2-Math.abs(i-2))*9,12,e==='rooster'?34:22,ink);}
 }
 if(e==='sheep')for(let i=0;i<9;i++){let x=-76+i*19;oval(c,x,-69+(i%2)*4,23,22,light);}
}
function spots(c,kind,base,light,ink){
 if(kind==='tiger'||kind==='zebra'){
  bilateral(c,()=>{for(const [y,a,b] of [[-62,25,69],[-39,42,90],[17,68,95],[40,62,96],[67,44,86]])shape(c,[['M',b,y-7],['Q',a+7,y-6,a,y+1],['L',b,y+13],['Z']],ink);});
  shape(c,[['M',-9,-81],['L',16,-81],['L',1,-43],['Z']],ink);
  if(kind==='zebra'){stroke(c,[[-47,-75],[-28,-51],[-30,-33]],ink,8);stroke(c,[[48,-75],[24,-54],[32,-31]],ink,8);}
 }else if(kind==='leopard'||kind==='giraffe'){
  for(const [x,y,r] of [[-54,-56,9],[-28,-61,10],[10,-64,8],[47,-52,12],[-73,18,12],[74,19,10],[-70,44,9],[65,48,12],[-46,78,9],[47,78,9],[-18,-35,7],[21,-25,8]]){
   if(kind==='giraffe')polygon(c,[[x-r,y-5],[x-3,y-r],[x+r,y-r*.6],[x+r*.7,y+r],[x-r*.5,y+r]],ink);
   else{oval(c,x,y,r,r*.65,null,ink,4,.5);oval(c,x+1,y,r*.45,r*.28,mix(base,ink,.45));}
  }
 }else if(kind==='deer'){
  bilateral(c,()=>{for(const [x,y,r] of [[58,21,3],[74,28,4],[47,39,3],[64,44,2.4],[79,48,3.5]])oval(c,x,y,r,r*.7,light);});
 }else if(kind==='cow'){
  shape(c,[['M',-91,-51],['Q',-56,-80,-29,-64],['Q',-45,-44,-17,-13],['Q',-36,22,-82,1],['Z']],ink);
  shape(c,[['M',65,-50],['Q',99,-25,91,21],['Q',55,28,55,-7],['Z']],ink);
 }else if(kind==='crocodile'){
  for(const [x,y] of [[-48,-59],[-24,-72],[0,-60],[24,-72],[48,-59],[-67,25],[67,25],[-75,47],[75,47]])polygon(c,[[x-7,y],[x,y-7],[x+7,y],[x,y+7]],mix(base,ink,.4));
 }else if(kind==='chicken'||kind==='rooster'||kind==='owl'){
  bilateral(c,()=>{for(let n=0;n<4;n++)shape(c,[['M',86,9+n*13],['Q',72,20+n*13,57,11+n*13]],null,mix(base,ink,.35),2);});
 }
}
function facePath(c){
 c.beginPath();c.moveTo(0,-83);c.bezierCurveTo(68,-88,101,-50,103,5);c.bezierCurveTo(102,64,64,99,0,108);c.bezierCurveTo(-64,99,-102,64,-103,5);c.bezierCurveTo(-101,-50,-68,-88,0,-83);c.closePath();
}
function eyePatches(c,kind,eye,light,ink){
 const [x,y]=eye;
 if(kind==='panda'||kind==='raccoon'){oval(c,x,y,31,27,ink,null,1,x<0?.31:-.31);}
 else if(kind==='owl'){oval(c,x,y,39,35,light,ink,3);}
 else if(kind==='penguin'){oval(c,x,y+9,47,70,light);}
 else if(kind==='frog'){oval(c,x,y,30,25,light,ink,2);}
 else if(kind==='monkey'){oval(c,x,y+15,41,48,light);}
 else if(['tiger','zebra','wolf','fox','deer','lion','goat'].includes(kind)){oval(c,x,y+7,33,19,light,null,1,x<0?.25:-.25);}
}
function specialNose(c,kind,base,light,ink){
 if(kind==='koala'){
  oval(c,0,31,23,31,ink);oval(c,-7,16,6,8,mix(ink,light,.35));shape(c,[['M',-15,71],['Q',0,83,15,71]],null,ink,3);return;
 }
 if(['pig','hippo','cow','duck','crocodile'].includes(kind)){
  const wide=kind==='pig'?49:kind==='duck'?64:kind==='crocodile'?70:67;
  const y=kind==='duck'?44:kind==='crocodile'?50:48,ry=kind==='pig'?32:kind==='crocodile'?32:31;
  oval(c,0,y,wide,ry,light,ink,2);
  if(kind==='duck'){shape(c,[['M',-wide+6,y+7],['Q',0,y+24,wide-6,y+7]],null,ink,2);oval(c,-17,y-9,5,3.5,ink);oval(c,17,y-9,5,3.5,ink);}
  else{oval(c,-wide*.42,y-5,9,7,ink);oval(c,wide*.42,y-5,9,7,ink);
    if(kind==='crocodile'){shape(c,[['M',-wide+5,y+13],['Q',0,y+29,wide-5,y+13]],null,ink,3);for(let x=-45;x<=45;x+=18)polygon(c,[[x-6,y+13],[x+6,y+13],[x,y+23]],'#fff7e4');}
  } return;
 }
 if(['chicken','rooster','owl','penguin'].includes(kind)){
  if(kind==='chicken'||kind==='rooster'){oval(c,-7,67,11,20,ink);oval(c,7,67,11,20,ink);}
  const color=kind==='owl'?mix(light,'#f3ad4f',.5):kind==='penguin'?ink:light;
  polygon(c,[[-27,26],[0,10],[27,26],[0,60]],color,mix(color,'#59342e',.48),2);
  stroke(c,[[-24,28],[0,34],[24,28]],mix(color,'#59342e',.48),1.8);return;
 }
 if(kind==='elephant'){
  shape(c,[['M',-22,27],['Q',-32,87,-25,119],['C',-24,151,23,156,42,127],['Q',48,117,40,113],['Q',24,135,11,123],['Q',3,108,19,35],['Z']],base,ink,2);
  for(const y of [66,84,102,120])shape(c,[['M',-18,y],['Q',-4,y+4,14,y]],null,ink,1.7);
  bilateral(c,()=>shape(c,[['M',28,52],['Q',61,83,46,105],['Q',42,84,28,75],['Z']],light,ink,1));return;
 }
 if(kind==='frog'){
   shape(c,[['M',-74,34],['Q',0,84,74,34]],null,ink,5);oval(c,-13,29,4,2.8,ink);oval(c,13,29,4,2.8,ink);return;
 }
 if(kind==='monkey'){oval(c,0,48,54,39,light);oval(c,-7,29,4.5,4,ink);oval(c,7,29,4.5,4,ink);shape(c,[['M',-28,58],['Q',0,75,28,58]],null,ink,3);return;}
 const whiskered=['cat','rabbit','mouse','hamster','squirrel','fox','wolf','lion','tiger','leopard','raccoon'].includes(kind);
 muzzle(c,light,base,ink,whiskered?'cheeks':'normal',45);
 if(['rabbit','hamster','squirrel','mouse'].includes(kind)){
   for(const x of [-6,6]){shape(c,[['M',x-5,61],['L',x+5,61],['L',x+5,79],['Q',x,83,x-5,79],['Z']],'#fff8ed',ink,1);}
 }
 if(kind==='dog'){shape(c,[['M',-10,64],['L',15,64],['Q',18,94,2,96],['Q',-14,93,-10,64],['Z']],mix(light,'#e95b82',.7),ink,1);stroke(c,[[3,70],[3,89]],mix(ink,'#bf5871',.6),1.5);}
 if(kind==='goat')polygon(c,[[-23,75],[0,126],[23,75]],light,ink,1);
}
const localPoint=(p,cx,cy,cos,sin,scale)=>{const dx=p[0]-cx,dy=p[1]-cy;return [(dx*cos+dy*sin)/scale,(-dx*sin+dy*cos)/scale];};
function geometry(landmarks,viewport){
 const x=viewport.x??0,y=viewport.y??0,w=viewport.width,h=viewport.height;
 if(![x,y,w,h].every(Number.isFinite)||w<=0||h<=0||!landmarks)return null;
 const get=id=>{const p=landmarks[id];return p&&Number.isFinite(p.x)&&Number.isFinite(p.y)?[x+p.x*w,y+p.y*h]:null;};
 const a=get(33),b=get(263),ai=get(133),bi=get(362);
 if(!a||!b||!ai||!bi)return null;
 const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy);
 if(d<12)return null;
 const cx=(a[0]+b[0])/2,cy=(a[1]+b[1])/2,cos=dx/d,sin=dy/d,scale=d/140;
 const eyes=[[a,ai],[bi,b]].map(([i,j])=>{
  const p=localPoint([(i[0]+j[0])/2,(i[1]+j[1])/2],cx,cy,cos,sin,scale);
  return {center:p,rx:Math.max(14,Math.min(28,Math.hypot(i[0]-j[0],i[1]-j[1])/scale*.65)),ry:13};
 });
 const nose=get(1);const noseY=nose?localPoint(nose,cx,cy,cos,sin,scale)[1]:25;
 const chin=get(152);const chinY=chin?localPoint(chin,cx,cy,cos,sin,scale)[1]:105;
 // Mild vertical normalization anchored to the measured eye line and chin.
 const sy=Math.max(.74,Math.min(1.25,chinY/108));
 return {cx,cy,cos,sin,scale,sy,noseY,eyes:eyes.map(e=>({...e,center:[e.center[0],e.center[1]/sy],ry:e.ry/sy}))};
}
export function paintAnimalMask(ctx,landmarks,viewport,settings){
 const active=animalSettings(settings?.id,settings);if(!active?.intensity)return false;
 const model=byID.get(active.id),g=geometry(landmarks,viewport);if(!g)return false;
 const [base,light,ink]=active.colors,kind=model.id.slice(7);
 ctx.save();
 try{
  ctx.translate(g.cx,g.cy);ctx.rotate(Math.atan2(g.sin,g.cos));ctx.scale(g.scale,g.scale*g.sy);
  ctx.globalAlpha*=active.intensity/100;ctx.lineCap='round';ctx.lineJoin='round';
  // Eye cutouts remain transparent even at full intensity.
  ctx.beginPath();ctx.rect(-240,-230,480,510);
  for(const e of g.eyes){ctx.moveTo(e.center[0]+e.rx,e.center[1]);ctx.ellipse(e.center[0],e.center[1],e.rx,e.ry,0,0,Math.PI*2);ctx.closePath();}
  ctx.clip('evenodd');
  ears(ctx,model,base,light,ink);
  ctx.save();
  facePath(ctx);ctx.clip();
  ctx.globalAlpha*=.9;
  ctx.fillStyle=grad(ctx,0,-17,125,mix(base,'#261d2b',.21),base);ctx.fillRect(-106,-87,212,198);
  if(['fox','wolf','deer','lion','tiger','cat','squirrel','dog'].includes(kind)){
    bilateral(ctx,()=>shape(ctx,[['M',9,11],['Q',49,11,99,31],['Q',81,94,15,99],['Z']],light));
  }
  if(kind==='penguin')oval(ctx,0,44,68,73,light);
  spots(ctx,kind,base,light,ink);
  for(const e of g.eyes)eyePatches(ctx,kind,e.center,light,ink);
  ctx.restore();
  // Eye outline is close to the detected eyes, rather than painting into them.
  for(const e of g.eyes)oval(ctx,e.center[0],e.center[1],e.rx+2,e.ry+2,null,mix(base,ink,.60),2.1);
  ctx.save();
  // Nose/muzzle follows nose landmark while limiting noisy shifts.
  ctx.translate(0,Math.max(-12,Math.min(14,g.noseY/g.sy-28)));
  specialNose(ctx,kind,base,light,ink);
  ctx.restore();
 }finally{ctx.restore();}
 return true;
}
export function animalThumbnail(settings){
 const canvas=document.createElement('canvas');canvas.width=180;canvas.height=140;canvas.setAttribute('aria-hidden','true');
 const c=canvas.getContext('2d');c.fillStyle='#292233';c.fillRect(0,0,180,140);
 const marks=Array.from({length:478},()=>({x:.5,y:.5}));
 const point=(i,x,y)=>{marks[i]={x:x/180,y:y/140};};
 // Soft portrait silhouette only in thumbnail. Real camera is composited separately.
 const halo=c.createRadialGradient(90,67,8,90,67,88);halo.addColorStop(0,'#49374f');halo.addColorStop(1,'#292233');c.fillStyle=halo;c.fillRect(0,0,180,140);
 oval(c,90,78,43,54,'#b98266');oval(c,90,135,49,18,'#705466');
 for(const x of [74,106]){oval(c,x,78,9,4.5,'#f5e1cc');oval(c,x,78,4,4,'#392933');}
 point(33,62,78);point(133,84,78);point(362,96,78);point(263,118,78);point(1,90,89);point(152,90,121);
 paintAnimalMask(c,marks,{width:180,height:140},settings);
 return canvas;
}
