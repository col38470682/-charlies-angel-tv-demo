import assert from 'node:assert/strict';
import {animalPresets,animalSettings,paintAnimalMask} from './apercu/animal-masks.mjs';
const ids=animalPresets.map(x=>x.id);
assert.equal(ids.length,32);assert.equal(new Set(ids).size,32);
for(const id of ['animal-dog','animal-bear','animal-koala','animal-rabbit','animal-chicken','animal-rooster'])assert(ids.includes(id));
const pts=Array.from({length:478},()=>({x:.5,y:.5}));
for(const [id,x,y] of [[33,.3,.4],[133,.44,.41],[362,.56,.41],[263,.7,.4],[1,.5,.53],[152,.5,.75]])pts[id]={x,y};
function fakeContext(){
  let calls=[],state={globalAlpha:1};
  const gradient={addColorStop(...args){calls.push(['colorStop',...args]);}};
  const handler={get(target,key){if(key==='calls')return calls;if(key in target)return target[key];return (...args)=>{calls.push([key,...args]);if(key==='createRadialGradient')return gradient;};},set(target,key,value){if(key==='fillStyle'&&typeof value==='object')calls.push([key,'gradient']);else calls.push([key,value]);target[key]=value;return true;}};
  return new Proxy(state,handler);
}
const signatures=new Set();
for(const id of ids){
 const settings=animalSettings(id);assert.equal(settings.intensity,100);
 assert.equal(animalSettings(id,{intensity:-4}).intensity,0);
 assert.equal(animalSettings(id,{intensity:120}).intensity,100);
 assert.equal(animalSettings(id,{colors:['foo','#123456','#777777']}),null);
 const ctx=fakeContext();
 assert.equal(paintAnimalMask(ctx,pts,{width:480,height:600},settings),true,id);
 assert(ctx.calls.some(c=>c[0]==='clip'&&c[1]==='evenodd'),id);
 assert.equal(ctx.calls.filter(c=>c[0]==='save').length,ctx.calls.filter(c=>c[0]==='restore').length,id);
 signatures.add(JSON.stringify(ctx.calls));
 assert.equal(paintAnimalMask(fakeContext(),null,{width:480,height:600},settings),false);
 assert.equal(paintAnimalMask(fakeContext(),pts,{width:480,height:600},animalSettings(id,{intensity:0})),false);
 const tilt=pts.map(({x,y})=>({x:.5+(x-.5)*.85,y:y+(x-.5)*.22}));
 const tilted=fakeContext();assert.equal(paintAnimalMask(tilted,tilt,{width:480,height:600},settings),true);
 assert(tilted.calls.some(c=>c[0]==='rotate'&&Math.abs(c[1])>0.05),'rotation simulée');
}
assert.equal(signatures.size,32);
assert.equal(animalSettings('unknown'),null);
console.log('PASS — 32 modèles distincts, couleurs, intensité, yeux dégagés, transformations en rotation et perte simulée du visage.');
