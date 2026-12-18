const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const patch=fs.readFileSync(__dirname+'/capture-readiness-v1-4-2-5.js','utf8');
let gets=0,queries=0,prior=0;
const payload='Charlie Angel TV synthetic recording storage probe; no personal data.\n';
const oldData={captureEnabled:false,egress:'list-authorized',cameras:[{source:'cam1',status:'video-track-observed'},{source:'cam2',status:'video-track-observed'},{source:'cam3',status:'excluded'}]};
const context=vm.createContext({page:'<head></head>async function angelCapturePreflight(){}function angelOpenRecordingPolicy(){ }',remoteStudioScript:"function controller(id) {var toolbar={append(){}};toolbar.append(launch);state=next;\n      launch.hidden=true;}",live:async(req)=>{prior++;return req.headers.get('owner')==='yes'?Response.json(oldData):Response.json({error:'Denied'},{status:403})},json:(d,status=200)=>Response.json(d,{status}),TextEncoder});
vm.runInContext(patch,context);const orig=context.page;vm.runInContext(patch,context);assert.equal(context.page,orig);
const env={ANGEL_RECORDING_S3_BUCKET:'charlies-angel-tv-test-recordings',DB:{prepare(sql){assert.match(sql,/^SELECT /);queries++;return {bind(id){assert.equal(id,'storage-probe-20261218');return {first:async()=>({state:'complete',s3_status:200,binding_status:'verified'})}}}}},RECORDINGS_BUCKET:{get:async(key)=>{gets++;assert.equal(key,'angel-probes/storage-probe-20261218-retry.txt');return {size:Buffer.byteLength(payload),text:async()=>payload}},put:()=>{throw Error('write forbidden')}}};
(async()=>{
 const url=new URL('https://test.invalid/api/live?angel-capture-preflight=1');
 let r=await context.live(new Request(url),env,url);assert.equal(r.status,403);assert.equal(queries,0);assert.equal(gets,0);
 r=await context.live(new Request(url,{headers:{owner:'yes'}}),env,url);const d=await r.json();
 assert(d.readiness.twoCamerasObserved);assert.equal(d.readiness.previousStorageWrite,'verified');assert.equal(d.readiness.currentStorageRead,'probe-readable');assert.equal(d.readiness.startAllowed,false);assert.equal(d.readiness.providerBudgetVerified,false);
 assert.equal(d.readiness.budgetLimitUsd,5);assert.equal(d.readiness.simultaneousTracksRequired,3);
 r=await context.live(new Request(url,{headers:{owner:'yes'}}),{...env,ANGEL_RECORDING_S3_BUCKET:'other'},url);assert.equal((await r.json()).readiness.currentStorageRead,'unverified');assert.equal(gets,1);
 r=await context.live(new Request(url,{headers:{owner:'yes'}}),{...env,RECORDINGS_BUCKET:{get:async()=>({size:Buffer.byteLength(payload),text:async()=>payload.replace('Charlie','charlie')})}},url);assert.equal((await r.json()).readiness.currentStorageRead,'unverified');
 const other=new URL('https://test.invalid/api/live');r=await context.live(new Request(other,{headers:{owner:'yes'}}),env,other);assert.deepEqual(await r.json(),oldData);
 assert.equal(prior,5);console.log('PASS: existing host gate, dedicated bucket only, exact synthetic read, budget fail-closed, no recording/writes, no changes to legacy route');
})().catch(e=>{console.error(e);process.exit(1)});
