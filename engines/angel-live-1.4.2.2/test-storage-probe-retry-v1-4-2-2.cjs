const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{DatabaseSync}=require('node:sqlite'),{webcrypto,createHmac,createHash}=require('node:crypto');
const sql=fs.readFileSync(__dirname+'/angel-storage-probe-retry-v1-4-2-2.sql','utf8'),code=fs.readFileSync(__dirname+'/storage-probe-retry-v1-4-2-2.js','utf8');
const db=new DatabaseSync(':memory:');db.exec(sql);db.exec(sql);
const base=Date.UTC(2026,11,18,9,45,0);
class FakeDate extends Date{constructor(...args){super(...(args.length?args:[base]))}static now(){return base}}
let put=0,list=0,old=0,stored;
const access='mockaccesskey123456789012',secret='mocksecretkey12345678901234567890';
const env={DB:{prepare(s){const stmt=db.prepare(s);return{bind(...v){return{run:async()=>({meta:{changes:Number(stmt.run(...v).changes)}})}}}}},RECORDINGS_BUCKET:{put:async(k,v)=>{stored=v},get:async k=>stored&&{size:Buffer.byteLength(stored),text:async()=>stored}},ANGEL_RECORDING_S3_BUCKET:'charlies-angel-tv-test-recordings',ANGEL_RECORDING_S3_ENDPOINT:'https://0123456789abcdef0123456789abcdef.r2.cloudflarestorage.com',ANGEL_RECORDING_S3_ACCESS_KEY:access,ANGEL_RECORDING_S3_SECRET:secret};
const hash=s=>createHash('sha256').update(s).digest('hex'),hmac=(k,s)=>createHmac('sha256',k).update(s).digest();
const worker={scheduled(){old++}};
const context=vm.createContext({cloudflare_entry_default:worker,Date:FakeDate,TextEncoder,crypto:webcrypto,URL,AbortSignal,liveConfiguration:()=>({config:{url:'wss://live.invalid',key:'fake'}}),verifyLiveConfiguration:async()=>({verification:'verified'}),signLiveToken:async()=> 'mocktoken',fetch:async(url,o)=>{
 if(url.endsWith('/ListEgress')){list++;assert.equal(o.method,'POST');return {ok:true,status:200}}
 put++;assert.equal(o.method,'PUT');assert.ok(url.includes('/charlies-angel-tv-test-recordings/angel-probes/'));assert.equal(o.redirect,'manual');
 const u=new URL(url),date=o.headers['x-amz-date'],short=date.slice(0,8),pHash=hash(o.body),scope=short+'/auto/s3/aws4_request';
 assert.equal(pHash,o.headers['x-amz-content-sha256']);
 const canonical=['PUT',u.pathname,'','host:'+u.host+'\nx-amz-content-sha256:'+pHash+'\nx-amz-date:'+date+'\n','host;x-amz-content-sha256;x-amz-date',pHash].join('\n');
 const sig=hmac(hmac(hmac(hmac(hmac('AWS4'+secret,short),'auto'),'s3'),'aws4_request'),['AWS4-HMAC-SHA256',date,scope,hash(canonical)].join('\n')).toString('hex');
 assert.equal(o.headers.Authorization,'AWS4-HMAC-SHA256 Credential='+access+'/'+scope+', SignedHeaders=host;x-amz-content-sha256;x-amz-date, Signature='+sig);
 stored=o.body;return {status:200};
}});
vm.runInContext(code,context);
async function tick(e=env){const tasks=[];worker.scheduled({},e,{waitUntil:p=>tasks.push(p)});await Promise.all(tasks)}
(async()=>{
 await tick({...env,ANGEL_RECORDING_S3_BUCKET:'production'});assert.equal(put,0);
 await Promise.all([tick(),tick(),tick()]);assert.equal(put,1);assert.equal(list,1);assert.equal(old,4);
 let row=db.prepare('SELECT * FROM angel_recording_v1422_retry').get();
 assert.equal(row.state,'complete');assert.equal(row.s3_status,200);assert.equal(row.binding_status,'verified');assert.equal(row.direct_binding_status,'verified');assert.equal(row.livekit_status,'verified');assert.equal(row.egress_status,'list-authorized');
 await tick();assert.equal(put,1);assert.ok(!JSON.stringify(row).includes(secret));
 console.log('PASS: one atomic attempt, SigV4 verified independently, readback, no recording starts, production untouched, original scheduler preserved, no secrets in ledger.');
})().catch(e=>{console.error(e);process.exitCode=1});
