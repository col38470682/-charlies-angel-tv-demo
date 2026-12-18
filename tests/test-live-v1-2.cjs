const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{DatabaseSync}=require('node:sqlite');
const path=require('node:path');
const patchDir=fs.existsSync(__dirname+'/../patches/angel-live-engine-v1-2.js')?__dirname+'/../patches':__dirname;
const migDir=fs.existsSync(__dirname+'/../migrations/angel-live-close-v1-2.sql')?__dirname+'/../migrations':__dirname;
const patch=fs.readFileSync(path.join(patchDir,'angel-live-engine-v1-2.js'),'utf8');
const migration=fs.readFileSync(path.join(migDir,'angel-live-close-v1-2.sql'),'utf8');
const db=new DatabaseSync(':memory:');
db.exec(`PRAGMA foreign_keys=ON;
CREATE TABLE private_lives(room TEXT PRIMARY KEY,host_id TEXT,started INTEGER DEFAULT 0,ended INTEGER DEFAULT 0,expires_at INTEGER,call_created_at INTEGER,interaction_options TEXT DEFAULT '{}');
CREATE TABLE studios(id TEXT PRIMARY KEY,live TEXT,closed INTEGER DEFAULT 0);
CREATE TABLE studio_cameras(studio TEXT,channel TEXT);
CREATE TABLE call_screen_sessions(id TEXT PRIMARY KEY,room TEXT,closed INTEGER DEFAULT 0);
CREATE TABLE live_test_ticket_sales(room TEXT PRIMARY KEY);
`);
const now=Date.now(),room='tv-'+'a'.repeat(32),expiry='tv-'+'b'.repeat(32),call='tv-'+'c'.repeat(32),legacy='tv-'+'d'.repeat(32);
const ins=db.prepare('INSERT INTO private_lives VALUES(?,?,?,?,?,?,?)');
ins.run(room,'host',0,0,now+120000,null,'{}');
ins.run(expiry,'other',0,0,now+5000,null,'{}');
ins.run(call,'host',0,0,now+120000,now,'{"call":{"mode":"video"}}');
ins.run(legacy,'host',0,0,now+120000,null,'{}');
db.exec(migration);db.exec(migration);
db.exec('UPDATE private_lives SET started=1');
assert.equal(db.prepare('SELECT COUNT(*) n FROM angel_live_v12_closures').get().n,3);
assert(db.prepare('SELECT started_at FROM angel_live_v12_closures WHERE room=?').get(room).started_at);
db.prepare('INSERT INTO studios(id,live) VALUES(?,?)').run('studioA',room);
db.prepare('INSERT INTO studio_cameras VALUES(?,?)').run('studioA','camera-room');
db.prepare('INSERT INTO call_screen_sessions(id,room) VALUES(?,?)').run('shareA',room);
db.prepare('INSERT INTO live_test_ticket_sales VALUES(?)').run(room);
const d1={prepare(sql){const stmt=db.prepare(sql);return {bind(...args){const params={};for(let i=0;i<args.length;i++)params[String(i+1)]=args[i];const bindings=/\?\d/.test(sql)?[params]:args;return {first:async()=>stmt.get(...bindings),all:async()=>({results:stmt.all(...bindings)}),run:async()=>({meta:stmt.run(...bindings)})}}}}};
let clock=now,providerCalls=[],failed=true,oldCron=0;
const page=[
'catv-angel-live-engine-v1-1','</head>',"function stopLive(reason='completed'){",
"const closing=hosted?{action:'end',room:hosted,reason}:","await heartbeat();\n      if(attempt!==broadcast.attempt)return;",
"if(action==='back'||action==='stop'){\n    if(hostingProtectedLive()","if(confirmed&&state.page==='live')continueNavigation();",
"window.addEventListener('pagehide',stopLive);","async function startLive(role, code='', contacts=[], capacity, options, shared=false,call,smartStudio){\n  if(!broadcast.ready||liveChecking||broadcast.busy||broadcast.room)return;"
].join('\n');
const ctx=vm.createContext({page,live:async()=>Response.json({legacy:true}),json:(body,status=200)=>Response.json(body,{status}),liveRoom:/^tv-[a-f0-9]{32}$/,readMessageInput:r=>r.json(),liveConfiguration:()=>({config:{key:'fixture',url:'wss://fixture.invalid'}}),signLiveToken:async()=> 'fixture',URL,Date:class extends Date{static now(){return clock}},AbortSignal,crypto,fetch:async(url,args)=>{const name=JSON.parse(args.body).room;providerCalls.push(name);if(name==='camera-room'&&failed)return Response.json({code:'unavailable'},{status:503});if(name==='paid-test-'+room)return Response.json({code:'not_found'},{status:404});return Response.json({});},cloudflare_entry_default:{scheduled(){oldCron++}},console});
vm.runInContext(patch,ctx);
const once=ctx.page;vm.runInContext(patch,ctx);assert.equal(ctx.page,once);
assert(once.includes('angel-secure-local')&&once.includes('angelFinishHostedLive'));
const clientJSON=patch.match(/const client=("(?:[^"\\]|\\.)*");/)[1];new vm.Script(JSON.parse(clientJSON));
async function request(account,action,id=room,origin='https://test.invalid'){
 const url=new URL('https://test.invalid/api/live?angel-live-close=1');
 const r=await ctx.live(new Request(url,{method:'POST',headers:{'origin':origin,'content-type':'application/json',...(account?{'oai-authenticated-user-id':account}:{})},body:JSON.stringify({action,room:id})}),{DB:d1},url,{});
 return {status:r.status,body:await r.json()};
}
const row=r=>db.prepare('SELECT * FROM angel_live_v12_closures WHERE room=?').get(r);
async function cron(){const p=[];ctx.cloudflare_entry_default.scheduled({}, {DB:d1},{waitUntil(x){p.push(x)}});await Promise.all(p);}
async function main(){
 assert.equal((await request(null,'close')).status,401);
 assert.equal((await request('host','close',room,'https://evil.invalid')).status,403);
 assert.equal((await request('stranger','close')).status,404);
 assert.equal((await request('host','close',call)).status,404);
 assert.equal((await request('host','status')).status,409);
 assert.equal(row(room).state,'active');assert.equal(providerCalls.length,0);
 let close=await request('host','close');assert.equal(close.body.state,'closing');assert.equal(close.body.serverEnded,true);assert.equal(close.body.confirmedAt,null);
 assert.equal(db.prepare('SELECT ended FROM private_lives WHERE room=?').get(room).ended,1);
 assert.equal(db.prepare("SELECT closed FROM studios WHERE id='studioA'").get().closed,1);
 assert.deepEqual(new Set(providerCalls),new Set([room,'paid-test-'+room,'camera-room','call-screen-shareA']));
 const calls=providerCalls.length;await request('host','close');assert.equal(providerCalls.length,calls,'retry before due is not reissued');
 failed=false;clock=now+16000;let progress=await request('host','status');assert.equal(progress.body.state,'verifying');assert.equal(progress.body.confirmedAt,null);
 assert(row(room).first_media_stopped_at);
 clock=now+71000;let done=await request('host','status');assert.equal(done.body.state,'closed');assert(done.body.confirmedAt);
 const finalCalls=providerCalls.length;await request('host','close');assert.equal(providerCalls.length,finalCalls);
 await cron();assert.equal(oldCron,1);assert.equal(db.prepare('SELECT ended FROM private_lives WHERE room=?').get(expiry).ended,1);
 assert.notEqual(row(expiry).state,'active');
 assert.equal(db.prepare('SELECT ended FROM private_lives WHERE room=?').get(call).ended,0);
 db.prepare('UPDATE private_lives SET ended=1 WHERE room=?').run(legacy);assert.equal(row(legacy).state,'closing');
 assert.equal((await request('host','status',legacy)).status,200);
 console.log('PASS: owned ordinary live only, origin/auth checks, status cannot end, initial media failure remains pending, explicit retry, stale-token second sweep, idempotent final, all linked channel types, old cron retained, expiry recovery, legacy trigger, calls isolated, injected client parses.');
}
main().catch(e=>{console.error(e);process.exitCode=1});
