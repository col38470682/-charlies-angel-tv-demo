import assert from 'node:assert/strict';
import {Cube,weights,makeTracker,protectedLandmark} from './cubes.mjs';
import {sequence,benchmark} from './benchmark.mjs';
for(const kind of ['linear','diagonal']){
 const p={x:.23,y:.017,z:-.33};
 const w=weights(p,16,kind);assert.ok(Math.abs(w.reduce((s,[,a])=>s+a,0)-1)<1e-10);assert.ok(w.every(([,a])=>a>=-1e-12));
 const c=new Cube(16,kind),v={x:.2,y:-.1,z:.4};c.put(p,v);
 const sample=c.sample(p);assert.ok(sample);assert.ok(Math.abs(sample.value.x-v.x)<1e-10&&Math.abs(sample.value.y-v.y)<1e-10&&Math.abs(sample.value.z-v.z)<1e-10);
}
const seq=sequence(55,50);
const tracker=makeTracker({n:16,mode:'hybrid'});
for(const {observed,t} of seq){const r=tracker.step(observed,t);assert.ok(r.points.length===478);assert.ok(r.nodes.every(n=>n>0));for(let i=0;i<478;i++){const p=r.points[i];assert.ok(Number.isFinite(p.x+p.y+p.z));if(protectedLandmark(i))assert.deepEqual(p,observed[i]);}}
assert.equal(tracker.step(null,2000).points,null);
assert.throws(()=>makeTracker({n:0}));
const res=benchmark({seed:83519,frames:120,n:16});console.log(JSON.stringify(res,null,2));
assert.ok(res.results.every(r=>Number.isFinite(r.rmse+r.jitter+r.ms)));assert.ok(res.results.slice(1).every(r=>Math.abs(r.protectedRmse-res.results[0].protectedRmse)<1e-10));console.log('PASS: partition, constant field, 4 sparse cubes, bounded numerics, protected facial anchors, face loss, comparison.');
