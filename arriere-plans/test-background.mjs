import assert from 'node:assert/strict';
import {creerArrierePlan,CATALOGUE,activeBackground} from './backgrounds.mjs';
const events=[];
class Context {
 constructor(canvas){this.canvas=canvas;}
 save(){}restore(){}fillRect(){events.push(['fill',this.fillStyle]);}clearRect(){}
 drawImage(source){events.push(['draw',source.tag||'canvas',this.globalCompositeOperation]);}
 createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)};}
 putImageData(image){events.push(['mask',...image.data]);}
}
globalThis.document={createElement(){const canvas={width:1,height:1,tag:'canvas'};canvas.getContext=()=>new Context(canvas);return canvas;}};
const video={tag:'raw',srcObject:{},readyState:2,videoWidth:640,videoHeight:480,currentTime:1};
const out=new Context({width:640,height:480});
let modelClosed=0,load=0;
const fake=async()=>{load++;return {close(){modelClosed++;},segmentForVideo(v,n,cb){cb({confidenceMasks:[null,{width:2,height:1,getAsFloat32Array:()=>[0,1]}]});}};};
const renderer=creerArrierePlan(()=>{},fake);
assert.equal(renderer.paint(out,video,0),false);
renderer.set({kind:'color',color:'#111',id:'noir'});
assert.equal(renderer.paint(out,video,100),true);
assert.equal(events.some(e=>e[1]==='raw'),false,'no raw drawing while loading');
await new Promise(resolve=>setImmediate(resolve));
events.length=0;video.currentTime=2;
assert.equal(renderer.paint(out,video,200),true);
assert.ok(events.some(e=>e[0]==='mask'&&e[4]===0&&e[8]===255));
assert.ok(events.some(e=>e[0]==='draw'&&e[2]==='destination-in'));
video.srcObject={};events.length=0;
renderer.paint(out,video,210);
assert.equal(events.some(e=>e[1]==='raw'),false,'no stale mask on camera changes');
await new Promise(resolve=>setImmediate(resolve));assert.equal(load,2);
renderer.set(null);assert.equal(renderer.active(),false);assert.equal(modelClosed,2);
const broken=creerArrierePlan(()=>{},async()=>{throw Error('model unavailable')});
broken.set({kind:'blur',id:'blur'});broken.paint(out,video,300);await new Promise(resolve=>setImmediate(resolve));events.length=0;
broken.paint(out,video,500);assert.equal(events.some(e=>e[1]==='raw'),false);
assert.equal(CATALOGUE.length,6);assert.equal(activeBackground(null),false);
console.log('PASS: enabled/disabled, foreground mask, stale-camera reset, loading and failed-model fallback.');
