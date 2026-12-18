(function installAngelStorageProbe1422Retry(){
  // Test environment only: one atomic claim, one tiny synthetic object, no Egress start.
  if(typeof cloudflare_entry_default.scheduled!=='function')throw Error('Existing scheduler missing');
  const previous=cloudflare_entry_default.scheduled;
  const id='storage-probe-20261218';
  const key='angel-probes/'+id+'-retry.txt';
  const payload='Charlie Angel TV synthetic recording storage probe; no personal data.\n';
  const enc=new TextEncoder();
  const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('');
  const sha=async s=>hex(await crypto.subtle.digest('SHA-256',enc.encode(s)));
  async function hmac(k,s){
    const key=await crypto.subtle.importKey('raw',typeof k==='string'?enc.encode(k):k,{name:'HMAC',hash:'SHA-256'},false,['sign']);
    return new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode(s)));
  }
  async function putS3(env){
    let url;try{url=new URL(env.ANGEL_RECORDING_S3_ENDPOINT)}catch{throw Error('invalid-test-storage')}
    // This patch is deliberately locked to the dedicated test bucket and R2 HTTPS API.
    const bucket='charlies-angel-tv-test-recordings';
    if(url.protocol!=='https:'||!/^([0-9a-f]{32})\.r2\.cloudflarestorage\.com$/.test(url.hostname)||url.port||url.username||url.password||url.pathname!=='/'||url.search||url.hash||env.ANGEL_RECORDING_S3_BUCKET!==bucket)throw Error('invalid-test-storage');
    const access=env.ANGEL_RECORDING_S3_ACCESS_KEY,secret=env.ANGEL_RECORDING_S3_SECRET;
    if(typeof access!=='string'||!/^[a-zA-Z0-9]{16,128}$/.test(access)||typeof secret!=='string'||secret.length<32)throw Error('missing-credentials');
    let signatureStage='signature';
    const stamp=new Date().toISOString().replace(/[:-]|\.\d{3}/g,''),date=stamp.slice(0,8),scope=date+'/auto/s3/aws4_request';
    const path='/'+bucket+'/'+key,contentHash=await sha(payload);
    const signed='host;x-amz-content-sha256;x-amz-date';
    const canonical=['PUT',path,'','host:'+url.host+'\nx-amz-content-sha256:'+contentHash+'\nx-amz-date:'+stamp+'\n',signed,contentHash].join('\n');
    const toSign=['AWS4-HMAC-SHA256',stamp,scope,await sha(canonical)].join('\n');
    const signing=await hmac(await hmac(await hmac(await hmac('AWS4'+secret,date),'auto'),'s3'),'aws4_request');
    const signature=hex(await hmac(signing,toSign));
    let response;try{response=await fetch(url.origin+path,{method:'PUT',headers:{Authorization:'AWS4-HMAC-SHA256 Credential='+access+'/'+scope+', SignedHeaders='+signed+', Signature='+signature,'x-amz-content-sha256':contentHash,'x-amz-date':stamp,'Content-Type':'text/plain'},body:payload,redirect:'manual',signal:AbortSignal.timeout(10000)});}catch(e){throw Error(e?.name==='TimeoutError'?'s3-timeout':'s3-fetch-failed')}
    // Never emit body, provider error, signature, or secrets.
    return response.status;
  }
  async function providerReadOnly(env){
    const {config}=liveConfiguration(env);if(!config)return ['not-configured','not-configured'];
    let lk='unavailable',egress='unavailable';
    try{const r=await verifyLiveConfiguration(config);lk=r.verification==='verified'?'verified':'unavailable'}catch{}
    try{
      const now=Math.floor(Date.now()/1000);let token;try{token=await signLiveToken(config,{iss:config.key,nbf:now-5,exp:now+30,video:{roomRecord:true}})}catch{egress='token-sign-failed';return [lk,egress]}
      const r=await fetch('https://'+new URL(config.url).host+'/twirp/livekit.Egress/ListEgress',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({room_name:'angel-probe-'+crypto.randomUUID()}),redirect:'manual',signal:AbortSignal.timeout(7000)});
      egress=r.ok?'list-authorized':'http-'+r.status;
    }catch(e){egress=e?.name==='TimeoutError'?'timeout':'fetch-failed'}
    return [lk,egress];
  }
  async function run(env){
    if(!env.RECORDINGS_BUCKET||env.ANGEL_RECORDING_S3_BUCKET!=='charlies-angel-tv-test-recordings')return;
    const db=env.DB;
    const claim=await db.prepare("UPDATE angel_recording_v1422_retry SET state='running',started_at=? WHERE id=? AND state='pending'").bind(Date.now(),id).run();
    if(!claim.meta.changes)return; // concurrent or repeated events cannot re-run
    let s3=null,binding='unverified',lk='unverified',egress='unverified';
    try{
      s3=await putS3(env);
      if(s3>=200&&s3<300){
        const o=await env.RECORDINGS_BUCKET.get(key);
        binding=o&&o.size===enc.encode(payload).length&&(await o.text())===payload?'verified':'mismatch';
      }
    }catch(e){binding=['invalid-test-storage','missing-credentials','s3-timeout','s3-fetch-failed'].includes(e?.message)?e.message:'signature-or-binding-failed'}
    let direct='unverified';try{const directKey='angel-probes/'+id+'-binding.txt';await env.RECORDINGS_BUCKET.put(directKey,payload);const o=await env.RECORDINGS_BUCKET.get(directKey);direct=o&&o.size===enc.encode(payload).length&&(await o.text())===payload?'verified':'mismatch'}catch{direct='unavailable'}
    try{[lk,egress]=await providerReadOnly(env)}catch{}
    const state=s3>=200&&s3<300&&binding==='verified'&&lk==='verified'&&egress==='list-authorized'?'complete':'failed';
    await db.prepare("UPDATE angel_recording_v1422_retry SET state=?,finished_at=?,s3_status=?,binding_status=?,direct_binding_status=?,livekit_status=?,egress_status=? WHERE id=? AND state='running'").bind(state,Date.now(),s3,binding,direct,lk,egress,id).run();
  }
  cloudflare_entry_default.scheduled=function(event,env,ctx){
    const result=previous.call(this,event,env,ctx);
    // No persistent polling of provider: at most one attempt; after terminal state only small D1 check.
    if(Date.now()<Date.UTC(2026,11,19,0)&&env.ANGEL_RECORDING_S3_BUCKET==='charlies-angel-tv-test-recordings')ctx.waitUntil(run(env).catch(()=>{}));
    return result;
  };
})();
