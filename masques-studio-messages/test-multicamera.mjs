import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
class Element {
 constructor(){this.children=[];this.hidden=false;this.attributes={};}
 append(...children){this.children.push(...children);}
 setAttribute(k,v){this.attributes[k]=String(v);}
 addEventListener(){}
 focus(){}
}
globalThis.document={createElement:()=>new Element()};
globalThis.localStorage=new Map();
localStorage.getItem=key=>localStorage.get(key)??null;
localStorage.setItem=(key,value)=>localStorage.set(key,value);
localStorage.removeItem=key=>localStorage.delete(key);
class Stream {
 constructor(tracks){this.tracks=tracks;}
 getVideoTracks(){return this.tracks.filter(t=>t.kind==='video');}
 getAudioTracks(){return this.tracks.filter(t=>t.kind==='audio');}
}
globalThis.MediaStream=Stream;
class VideoTrack {
 constructor(track){this.mediaStreamTrack=track;this.processor=null;this.attachments=0;}
 getProcessor(){return this.processor;}
 async stopProcessor(){if(this.processor){this.processor.processedTrack.readyState='ended';this.processor=null;}}
 attach(){this.attachments++;}
}
globalThis.LivekitClient={LocalVideoTrack:VideoTrack};
let chosen, currentMask, instances=0;
const fixtureStudio={
 ouvrirMaquillage(){
  instances++;
  const apply=async track=>{track.processor={processedTrack:{kind:'video',readyState:'live'}};};
  apply.pickAnimal=async settings=>{currentMask=settings;};
  return apply;
 },
 monterMasques(_list,options){chosen=options.choose;return {sync(){}};}
};
const source=readFileSync(new URL('./multicamera.js',import.meta.url),'utf8').replace("await import('/studio/maquillage-direct.mjs')","fixtureStudio");
const create=new Function('fixtureStudio',source+'\nreturn studioMaskControl;')(fixtureStudio);
const rawVideo={kind:'video',readyState:'live'},rawAudio={kind:'audio',readyState:'live'};
const raw=new Stream([rawVideo,rawAudio]),preview=new Element();
const scope='12345678-1234-1234-1234-123456789012';
const control=create(preview,new Element(),{scope});
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
control.setStream(raw);await tick();
const toggle=control.root.children[1];
await toggle.onclick();
const rabbit={id:'animal-rabbit',intensity:100,colors:['#ffffff','#aaaaaa','#333333']};
await chosen(rabbit);
assert.equal(currentMask.id,rabbit.id);
assert.notEqual(preview.srcObject.getVideoTracks()[0],rawVideo);
assert.equal(preview.srcObject.getAudioTracks()[0],rawAudio);
assert.equal(control.recordStream(raw).getVideoTracks()[0],preview.srcObject.getVideoTracks()[0]);
assert.equal(JSON.parse(localStorage.getItem('catv-studio-animal:'+scope)).settings.id,rabbit.id);
assert.equal(rawVideo.readyState,'live');
await chosen(null);
assert.equal(preview.srcObject,raw);
assert.equal(control.recordStream(raw),raw);
assert.equal(localStorage.getItem('catv-studio-animal:'+scope),null);
const remoteTrack=new VideoTrack(rawVideo);
control.setTrack(remoteTrack);await tick();await chosen(rabbit);
assert.ok(remoteTrack.getProcessor());assert.ok(remoteTrack.attachments);
await chosen(null);
assert.equal(remoteTrack.getProcessor(),null);
assert.equal(instances,1);
control.setTrack(null);await tick();
console.log('PASS multicaméra — sélections, retrait, flux préparé, audio conservé, publication simulée, préférences isolées par régie.');
