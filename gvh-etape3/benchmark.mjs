import {makeTracker,protectedLandmark} from './cubes.mjs';
const W=720,H=900;
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
const sq=x=>x*x;
export function sequence(seed=314159,frames=150){
 const u=rng(seed), anchors=Array.from({length:478},(_,i)=>{
  const a=u()*Math.PI*2,r=Math.sqrt(u());return {x:r*Math.cos(a)*.34,y:r*Math.sin(a)*.43,z:-.22*Math.sqrt(Math.max(0,1-r*r))};
 });
 anchors[33]={x:-.24,y:-.09,z:0};anchors[263]={x:.24,y:-.09,z:0};
 const dynamic=new Set([159,145,386,374,13,14,0,17]);
 const result=[];
 for(let f=0;f<frames;f++){
  const t=f/30,turn=Math.sin(t*1.31)*.25,roll=Math.sin(t*.83)*.19;
  const blink=Math.exp(-sq((t%1.77-.85)/.07)),speak=.032*Math.sin(t*10),speed=1+.13*Math.sin(t*1.5);
  const truth=anchors.map((p,i)=>{
   const x=p.x*Math.cos(turn)+p.z*Math.sin(turn),z=-p.x*Math.sin(turn)+p.z*Math.cos(turn);
   let y=p.y+.015*Math.sin(p.x*7+t*2)*(1-Math.abs(p.y));
   if(dynamic.has(i))y+=(i===13||i===14||i===0||i===17)?speak*(i===13||i===0?1:-1):blink*.018*(i===159||i===386?1:-1);
   return {x:.5+.08*Math.sin(t*1.3)+speed*(x*Math.cos(roll)-y*Math.sin(roll)),y:.49+.025*Math.cos(t*2)+speed*(x*Math.sin(roll)+y*Math.cos(roll)),z:z*speed};
  });
  const observed=truth.map((p,i)=>{const amplitude=(protectedLandmark(i)?0.65:1)*.0038;return {x:p.x+(u()-.5)*amplitude*2,y:p.y+(u()-.5)*amplitude*2,z:p.z+(u()-.5)*amplitude*2};});
  result.push({truth,observed,t:f*1000/30});
 }
 return result;
}
export function benchmark({seed=314159,frames=120,n=16}={}){
 const seq=sequence(seed,frames),modes=['classic','temporal','linear','diagonal','hybrid'];
 const results=modes.map(mode=>{
  const tracker=mode==='classic'?null:makeTracker({n,mode});let error=0,jitter=0,prevError,pe=0,ct=0,jct=0,pc=0,ms=0,selected={linear:0,diagonal:0};
  for(const {truth,observed,t} of seq){
   const start=performance.now(),result=tracker?.step(observed,t),out=result?.points??observed;ms+=performance.now()-start;if(result&&Object.hasOwn(selected,result.format))selected[result.format]++;
   const err=out.map((p,i)=>({x:(p.x-truth[i].x)*W,y:(p.y-truth[i].y)*H}));
   for(let i=0;i<err.length;i++){
    const d=err[i],e=d.x*d.x+d.y*d.y;error+=e;ct++;
    if(protectedLandmark(i)){pe+=e;pc++;}
    if(prevError){jitter+=sq(d.x-prevError[i].x)+sq(d.y-prevError[i].y);jct++;}
   }
   prevError=err;
  }
  return {mode,rmse:Math.sqrt(error/ct),jitter:Math.sqrt(jitter/jct),protectedRmse:Math.sqrt(pe/pc),ms:ms/frames,selected};
 });
 return {seed,frames,n,width:W,height:H,results};
}
