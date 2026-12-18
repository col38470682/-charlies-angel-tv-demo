const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{DatabaseSync}=require('node:sqlite');
const patch=fs.readFileSync(__dirname+'/capture-preflight-v1-4-2-1.js','utf8');
const db=new DatabaseSync(':memory:');
db.exec("CREATE TABLE private_lives(room TEXT PRIMARY KEY,host_id TEXT,started INTEGER,ended INTEGER,expires_at INTEGER,call_created_at INTEGER,interaction_options TEXT); CREATE TABLE studios(id TEXT PRIMARY KEY,owner TEXT,live TEXT,closed INTEGER,local_camera INTEGER,program INTEGER); CREATE TABLE studio_cameras(studio TEXT,number INTEGER,channel TEXT,device TEXT,classification TEXT,warning INTEGER,video INTEGER,audio INTEGER);");
const room='tv-'+'a'.repeat(32);
db.prepare('INSERT INTO private_lives VALUES(?,?,?,?,?,?,?)').run(room,'owner',1,0,Date.now()+60000,null,'{}');
db.prepare('INSERT INTO studios VALUES(?,?,?,?,?,?)').run('s','owner',room,0,1,1);
db.exec("INSERT INTO studio_cameras VALUES('s',2,'cam-room-2','device2','public',0,1,0),('s',3,'cam-room-3','device3','adult',0,1,1),('s',4,'cam-room-4','device4','public',0,0,1)");
const d1={prepare(sql){const st=db.prepare(sql);return {bind(...vals){const args=/\?\d/.test(sql)?[Object.fromEntries(vals.map((v,i)=>[String(i+1),v]))]:vals;return {first:async()=>st.get(...args),all:async()=>({results:st.all(...args)})}}}}};
let providerCalls=[];
const context=vm.createContext({page:'<meta id="catv-angel-multi-recording-v1-4-1"></head>\nfunction angelOpenRecordingPolicy(){const owner=true;document.body.append(d);d.addEventListener(\'close\',()=>d.remove(),{once:true});d.showModal();}',live:async()=>Response.json({legacy:true}),json:(body,status=200)=>Response.json(body,{status}),liveRoom:/^tv-[a-f0-9]{32}$/,readMessageInput:r=>r.json(),Date,crypto:require('node:crypto').webcrypto,AbortSignal,URL,liveConfiguration:()=>({config:{url:'wss://provider.invalid',key:'fake',secret:'fake'}}),studioProvider:async(config,room,method,body)=>{providerCalls.push([room,method,body.identity]);return {identity:body.identity,tracks:[{type:'VIDEO',source:'CAMERA',sid:'TR_camera',muted:false}]}},signLiveToken:async()=> 'private-token',fetch:async(url,opts)=>{providerCalls.push([url,JSON.parse(opts.body)]);return Response.json({items:[{location:'private-object',secret:'secret'}]})}});
vm.runInContext(patch,context);const after=context.page;vm.runInContext(patch,context);assert.equal(context.page,after);new vm.Script(after.slice(after.indexOf('async function angelCapturePreflight')));
const env={DB:d1,BUCKET:{head:async()=>null}};
async function request(account,origin='https://test.invalid',action='preflight'){
 const url=new URL('https://test.invalid/api/live?angel-capture-preflight=1');
 const resp=await context.live(new Request(url,{method:'POST',headers:{origin,'content-type':'application/json',...(account?{'oai-authenticated-user-id':account}:{})},body:JSON.stringify({action,room})}),env,url,{});
 return [resp.status,await resp.json()];
}
(async()=>{
 assert.equal((await request(null))[0],401);assert.equal((await request('other'))[0],404);assert.equal((await request('owner','https://evil.invalid'))[0],403);assert.equal((await request('owner','https://test.invalid','start'))[0],400);assert.equal(providerCalls.length,0);
 const [status,data]=await request('owner');assert.equal(status,200);assert.equal(data.captureEnabled,false);
 assert.deepEqual(data.cameras.map(x=>x.status),['video-track-observed','video-track-observed','excluded','excluded']);
 assert.equal(data.egress,'list-authorized');assert.equal(data.mediaBinding,'readable');assert.equal(data.recordingStorage,'missing');
 assert.equal(providerCalls.length,3);assert.deepEqual(providerCalls.slice(0,2),[[room,'GetParticipant','owner'],['cam-room-2','GetParticipant','camera']]);assert.ok(providerCalls[2][0].endsWith('/ListEgress'));assert.ok(!JSON.stringify(data).includes('private-object'));assert.ok(!JSON.stringify(data).includes('TR_camera'));assert.ok(!JSON.stringify(data).includes('private-token'));
 db.exec('UPDATE private_lives SET ended=1');assert.equal((await request('owner'))[0],404);
 console.log('PASS: owner only, same-origin, start denied, paired cameras observed, excluded cameras not queried, Egress list only, no secrets or track identifiers, ended live denied, UI syntax.');
})().catch(e=>{console.error(e);process.exitCode=1});
