// GVB-CATV 0.1 — experimental graphics model, not a derivation of physical GVH equations.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const V=(x=0,y=0,z=0)=>({x,y,z});
const add=(a,b)=>V(a.x+b.x,a.y+b.y,a.z+b.z);
const sub=(a,b)=>V(a.x-b.x,a.y-b.y,a.z-b.z);
const mult=(a,k)=>V(a.x*k,a.y*k,a.z*k);
const norm=a=>Math.hypot(a.x,a.y,a.z);
const mix=(a,b,t)=>add(mult(a,1-t),mult(b,t));
const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z??0);
const preserveIds=new Set([33,133,160,159,158,157,173,155,154,153,145,144,163,7,246,161,362,263,385,386,387,388,466,249,390,373,374,380,381,382,398,384,61,185,40,39,37,0,267,269,270,409,291,375,321,405,314,17,84,181,91,146,78,191,80,81,82,13,312,311,310,415,308,324,318,402,317,14,87,178,88,95,...Array.from({length:10},(_,i)=>468+i)]);
const bounds=[-1.35,1.35],SIZE=2.7;
function normalized(p){return [p.x,p.y,p.z].map(v=>clamp((v-bounds[0])/SIZE,0,1));}
export function weights(point,n,kind='linear'){
 const f=normalized(point).map(v=>v*(n-1));const base=f.map(v=>Math.min(n-2,Math.floor(v)));const t=f.map((v,i)=>v-base[i]);const key=(x,y,z)=>(x*n+y)*n+z;
 if(kind==='diagonal'){
  const order=[0,1,2].sort((a,b)=>t[b]-t[a]||a-b);const v=[...base];const out=[[key(...v),1-t[order[0]]]];
  for(let i=0;i<3;i++){v[order[i]]++;out.push([key(...v),t[order[i]]-(i<2?t[order[i+1]]:0)]);}
  return out;
 }
 const out=[];for(let x=0;x<2;x++)for(let y=0;y<2;y++)for(let z=0;z<2;z++)out.push([key(base[0]+x,base[1]+y,base[2]+z),(x?t[0]:1-t[0])*(y?t[1]:1-t[1])*(z?t[2]:1-t[2])]);return out;
}
export class Cube {
 constructor(n=16,kind='linear'){this.n=n;this.kind=kind;this.nodes=new Map();}
 put(p,v,weight=1){
  for(const [key,w] of weights(p,this.n,this.kind)){const a=w*weight;if(a<1e-9)continue;const row=this.nodes.get(key)||[0,0,0,0];row[0]+=v.x*a;row[1]+=v.y*a;row[2]+=v.z*a;row[3]+=a;this.nodes.set(key,row);}
 }
 sample(p){
  let a=0,x=0,y=0,z=0;
  for(const [key,w] of weights(p,this.n,this.kind)){const row=this.nodes.get(key);if(!row||w<1e-9)continue;const q=w*Math.min(1,row[3]*2);x+=q*row[0]/row[3];y+=q*row[1]/row[3];z+=q*row[2]/row[3];a+=q;}
  return a>.06?{value:V(x/a,y/a,z/a),coverage:a}:null;
 }
}
function pose(points){
 const a=points[33],b=points[263];if(!valid(a)||!valid(b))return null;
 const dx=b.x-a.x,dy=b.y-a.y,s=Math.hypot(dx,dy);if(s<.035)return null;
 return {cx:(a.x+b.x)/2,cy:(a.y+b.y)/2,cz:((a.z??0)+(b.z??0))/2,s,c:dx/s,k:dy/s};
}
function local(p,t){const x=p.x-t.cx,y=p.y-t.cy;return V((x*t.c+y*t.k)/t.s,(-x*t.k+y*t.c)/t.s,((p.z??0)-t.cz)/t.s);}
function screen(p,t){return V(t.cx+t.s*(p.x*t.c-p.y*t.k),t.cy+t.s*(p.x*t.k+p.y*t.c),t.cz+t.s*p.z);}
const finitePoints=p=>Array.isArray(p)&&p.length>=468&&p.every(valid);
export function makeTracker({n=16,mode='hybrid'}={}){
 if(![12,16,20,32].includes(n))throw Error('Résolution cubique non prise en charge');
 if(!['linear','diagonal','hybrid','temporal'].includes(mode))throw Error('Mode inconnu');
 let faceCube,effectCube,reference,previous,previousMeasured,chosen='linear',previousTime=0,frame=0,chosenCost=null,qualityHistory={};
 const reset=()=>{faceCube=effectCube=reference=previous=previousMeasured=null;frame=0;chosen='linear';previousTime=0;chosenCost=null;qualityHistory={};};
 function step(points,t=0){
  if(!finitePoints(points)){reset();return {points:null,format:'absent',nodes:[0,0,0,0],elapsed:0};}
  const start=performance.now(),head=pose(points);if(!head){reset();return {points:null,format:'absent',nodes:[0,0,0,0],elapsed:0};}
  const measured=points.map(p=>local(p,head));
  if(!reference||reference.length!==measured.length||t-previousTime>350||t<previousTime){
   reset();reference=measured.map(p=>({...p}));previous=reference;previousMeasured=reference;
   if(mode!=='temporal'){faceCube=new Cube(n,'linear');effectCube=new Cube(n,'linear');
   reference.forEach((p,i)=>{faceCube.put(p,p);effectCube.put(p,V(preserveIds.has(i)?0:1,1,0));});}
  }
  previousTime=t;frame++;
  if(mode==='temporal'){
   let drift=0,count=0;
   const stable=measured.map((p,i)=>{
    if(preserveIds.has(i))return p;
    const speed=norm(sub(p,previousMeasured[i])),responsiveness=clamp((speed-.008)/.035,0,1);
    let estimate=mix(p,previous[i],clamp(.72-.66*responsiveness,.06,.72));
    const shift=sub(estimate,p),limit=.024*(1-.55*responsiveness);
    if(norm(shift)>limit)estimate=add(p,mult(shift,limit/norm(shift)));
    drift+=norm(sub(estimate,p))**2;count++;return estimate;
   });
   previous=stable;previousMeasured=measured;
   return {points:stable.map((p,i)=>preserveIds.has(i)?{...points[i]}:{...points[i],...screen(p,head)}),format:'temporal',nodes:[0,0,0,0],elapsed:performance.now()-start,drift:Math.sqrt(drift/Math.max(1,count)),resolution:n,protected:preserveIds.size};
  }
  // Cube face: canonical 3D anchors in the eye-aligned local reference.
  // Cube effect: independent protection/transfer field, especially eyelid and lip borders.
  const delta=measured.map((p,i)=>sub(p,reference[i]));
  // Cube motion: local displacement vectors, estimated from 80% of spatial anchors.
  const types=mode==='hybrid'?['linear','diagonal']:[mode],candidates=types.map(kind=>{
    const field=new Cube(n,kind);let error=0,count=0;
    reference.forEach((p,i)=>{if((i+frame%5)%5!==0&&!preserveIds.has(i))field.put(p,delta[i]);});
    reference.forEach((p,i)=>{if((i+frame%5)%5!==0||preserveIds.has(i))return;const pred=field.sample(p);
      const residual=pred?norm(sub(pred.value,delta[i])):0.025;
      error+=residual**2;count++;
    });
    return {kind,field,cost:error/Math.max(1,count)};
  });
  const costs=candidates.map(v=>({kind:v.kind,error:Math.sqrt(v.cost)}));
  for(const c of candidates)qualityHistory[c.kind]=qualityHistory[c.kind]===undefined?c.cost:.75*qualityHistory[c.kind]+.25*c.cost;
  const best=candidates.reduce((a,b)=>qualityHistory[a.kind]<=qualityHistory[b.kind]?a:b);
  // Hysteresis: avoid switching interpolation for negligible improvement.
  const incumbent=candidates.find(c=>c.kind===chosen);
  const selected=incumbent&&qualityHistory[incumbent.kind]<=qualityHistory[best.kind]*1.10?incumbent:best;
  chosen=selected.kind;chosenCost=Math.sqrt(selected.cost);
  const field=new Cube(n,chosen);reference.forEach((p,i)=>{if(!preserveIds.has(i))field.put(p,delta[i]);});
  // Cube combined: sample displacement and material confidence, bounded residual correction.
  const combined=new Cube(n,chosen);
  let drift=0,correctionCount=0;const stable=measured.map((p,i)=>{
   if(preserveIds.has(i)){combined.put(reference[i],p);return p;}
   const pred=field.sample(reference[i]),eff=effectCube.sample(reference[i]);
   const speed=norm(sub(p,previousMeasured[i]));const responsiveness=clamp((speed-.008)/.035,0,1);
   const confidence=pred?clamp(pred.coverage,0,1)*(eff?.value.x??.5):0;
   const spatial=pred?add(reference[i],pred.value):p;
   let estimate=mix(p,spatial,confidence*.52*(1-.75*responsiveness));
   const temporal=clamp(.72-.66*responsiveness,.06,.72);
   estimate=mix(estimate,previous[i],temporal);
   const shift=sub(estimate,p),limit=.024*(1-.55*responsiveness);
   if(norm(shift)>limit)estimate=add(p,mult(shift,limit/norm(shift)));
   drift+=norm(sub(estimate,p))**2;correctionCount++;combined.put(reference[i],estimate);return estimate;
  });
  previous=stable;previousMeasured=measured;
  // Identity for protected feature points: no numerical re-projection or artificial eye closure.
  const out=stable.map((p,i)=>preserveIds.has(i)?{...points[i]}:{...points[i],...screen(p,head)});
  return {points:out,format:chosen,nodes:[faceCube.nodes.size,effectCube.nodes.size,field.nodes.size,combined.nodes.size],elapsed:performance.now()-start,heldout:chosenCost,costs,drift:Math.sqrt(drift/Math.max(1,correctionCount)),resolution:n,protected:preserveIds.size};
 }
 return {step,reset};
}
export const protectedLandmark=i=>preserveIds.has(i);
