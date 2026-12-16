import assert from 'node:assert/strict';
import {createProcessorOwner} from './processor-owner.mjs';
const mk=()=>({destroy:async()=>{}});
let installs=0,stops=0,release;
const track={mediaStreamTrack:{readyState:'live'},processor:null,getProcessor(){return this.processor;},
 async setProcessor(p){installs++;await new Promise(r=>release=r);this.processor=p;},
 async stopProcessor(){stops++;await this.processor?.destroy();this.processor=null;}};
const a=createProcessorOwner(mk),b=createProcessorOwner(mk);
const one=a.ensure(track),two=a.ensure(track);
assert.equal(one,two,'Two requests must await the same installation');
await assert.rejects(b.ensure(track),/autre effet/);
assert.equal(installs,1);release();const owned=await one;assert.equal(await two,owned);
assert.equal(a.owns(track),true);assert.equal(b.owns(track),false);
assert.equal(await a.ensure(track),owned);
await assert.rejects(b.ensure(track),/autre outil/);assert.equal(installs,1);assert.equal(stops,0);
await track.stopProcessor();assert.equal(a.owns(track),false);
const next=b.ensure(track);await Promise.resolve();release();await next;assert.equal(b.owns(track),true);
await track.stopProcessor();
let destroyed=0;
const c=createProcessorOwner(()=>({destroy:async()=>{destroyed++;}}));
const failed={mediaStreamTrack:{readyState:'live'},getProcessor:()=>null,setProcessor:async()=>{throw Error('fail');}};
await assert.rejects(c.ensure(failed),/fail/);assert.equal(destroyed,1);
await assert.rejects(c.ensure(failed),/fail/);assert.equal(destroyed,2);
const ending={mediaStreamTrack:{readyState:'live'},processor:null,getProcessor(){return this.processor;},async setProcessor(p){this.processor=p;this.mediaStreamTrack.readyState='ended';},async stopProcessor(){await this.processor.destroy();this.processor=null;}};
await assert.rejects(c.ensure(ending),/fermée/);assert.equal(ending.processor,null);assert.equal(c.owns(ending),false);
console.log('PASS: coalesced camera startup, foreign ownership rejection, no double install, retry, teardown and ended camera.');
