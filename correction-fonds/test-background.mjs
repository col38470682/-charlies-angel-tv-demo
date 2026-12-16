import assert from 'node:assert/strict';
import {creerArrierePlan,normalizePersonMask,studioSettings,CATALOGUE} from './backgrounds.mjs';
const f=values=>({width:values.length,height:1,getAsFloat32Array:()=>Float32Array.from(values)});
assert.equal(normalizePersonMask({confidenceMasks:[f([0,1])]}).format,'single');
assert.deepEqual(Array.from(normalizePersonMask({confidenceMasks:[f([1,0]),f([0,1])]}).values),[0,1]);
const category=values=>({width:values.length,height:1,getAsUint8Array:()=>Uint8Array.from(values)});
assert.deepEqual(Array.from(normalizePersonMask({categoryMask:category([255,0])}).values),[0,1]);
assert.deepEqual(Array.from(normalizePersonMask({categoryMask:category([0,1])}).values),[0,1]);
assert.throws(()=>normalizePersonMask({}),/Masque absent/);
assert.equal(studioSettings({zoom:20,title:'x'.repeat(170)}).zoom,1.35);
assert.equal(studioSettings({title:'x'.repeat(170)}).title.length,140);
const events=[];
class Ctx {
 constructor(canvas){this.canvas=canvas;}
 save(){}restore(){}fillRect(){events.push(['fill',this.fillStyle]);}clearRect(){}
 drawImage(src,...args){events.push(['draw',src.tag||'canvas',this.globalCompositeOperation,...args]);}
 createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)};}
 putImageData(image){events.push(['mask',...image.data]);}
 beginPath(){}rect(){}clip(){}translate(){}scale(){}moveTo(){}lineTo(){}closePath(){}
 fillText(text){events.push(['text',text]);}
 measureText(text){return {width:text.length*7};}
}
globalThis.document={createElement(){const canvas={width:1,height:1,tag:'canvas'};canvas.getContext=()=>new Ctx(canvas);return canvas;}};
const video={tag:'raw',srcObject:{},readyState:2,videoWidth:640,videoHeight:480,currentTime:1};
const out=new Ctx({width:640,height:480});
let closed=0,loads=0;
const fake=async()=>{loads++;return {close(){closed++;},segmentForVideo(v,n,cb){assert.notEqual(v,video);cb({confidenceMasks:[f([0,1])]});}};};
const renderer=creerArrierePlan(()=>{},fake);
assert.equal(renderer.paint(out,video,0),false);
renderer.set({kind:'image',id:'plateau',img:{tag:'desk-image',naturalWidth:640,naturalHeight:318},zoom:.8,height:-.1,title:'Mon journal',ticker:true,logo:true});
renderer.paint(out,video,100);
assert.equal(events.some(e=>e[1]==='raw'),false,'no raw while loading');
await new Promise(r=>setImmediate(r));events.length=0;video.currentTime=2;
renderer.paint(out,video,200);
assert.equal(renderer.diagnostic().format,'single');assert.equal(renderer.diagnostic().status,'ready');
assert.equal(renderer.diagnostic().personCoverage,.5);
assert.ok(events.some(e=>e[0]==='mask'&&e[4]===0&&e[8]===255));
assert.ok(events.some(e=>e[0]==='draw'&&e[2]==='destination-in'));
assert.equal(events.filter(e=>e[1]==='desk-image').length,2,'background then desk foreground');
assert.ok(events.some(e=>e[0]==='text'&&e[1].includes('Mon journal')));
const p=renderer.transformLandmarks([{x:.5,y:.5}])[0];assert.ok(Math.abs(p.x-.5)<1e-9&&Math.abs(p.y-.4)<1e-9);
video.srcObject={};events.length=0;renderer.paint(out,video,210);
assert.equal(events.some(e=>e[1]==='raw'),false,'no stale camera frame');
await new Promise(r=>setImmediate(r));assert.equal(loads,2);
renderer.set(null);assert.equal(closed,2);
const broken=creerArrierePlan(()=>{},async()=>{throw Error('unavailable')});
broken.set({kind:'blur'});broken.paint(out,video,300);await new Promise(r=>setImmediate(r));events.length=0;
broken.paint(out,video,500);assert.equal(events.some(e=>e[1]==='raw'),false);assert.equal(broken.diagnostic().status,'error');
assert.equal(CATALOGUE.length,6);
console.log('PASS: one/two confidence masks, category fallback, capture-to-mask alignment, desk occlusion, ticker, zoom landmarks, secure loading/detector failure.');
