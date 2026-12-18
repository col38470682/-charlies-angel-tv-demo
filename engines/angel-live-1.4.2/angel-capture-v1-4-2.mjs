// Server-only capture core. Never accept the inventory/consent snapshot from a client.
// The caller must bind verified provider tracks to current Studio slots and persist
// intents before calling the adapter. Capture remains disabled in the existing Worker.
const slots = new Set(['cam1','cam2','cam3','cam4','master']);
const safe = (x) => typeof x === 'string' && /^[a-zA-Z0-9_-]{1,200}$/.test(x);
const positive = n => Number.isSafeInteger(n) && n > 0;
const insist=(condition,message)=>{if(!condition)throw Error(message)};
export function planCapture({session, inventory, grants, now, limits, requester}) {
  insist(session?.active===true && safe(session.id) && requester===session.owner,'Active host required');
  insist(positive(now)&&positive(limits?.maxSeconds)&&limits.maxSeconds<=3600&&positive(limits.maxBytes)&&positive(limits.maxTrackSeconds),'Explicit capture budget required');
  insist(Array.isArray(inventory)&&Array.isArray(grants),'Missing verified inventory');
  const ownerGrant=grants.find(g=>g.account===session.owner);
  insist(ownerGrant?.state==='accepted' && positive(ownerGrant.revision) && Array.isArray(ownerGrant.sources) && ['selected','separate'].includes(ownerGrant.mode),'Host must accept a camera-specific grant');
  const requested=new Set(ownerGrant.sources);
  if(ownerGrant.audio)requested.add('master');
  insist(requested.size>0 && requested.size<=5 && [...requested].every(s=>slots.has(s)),'Unsupported source or layout');
  const segments=[], omissions=[];
  for(const source of requested){
    const candidates=inventory.filter(t=>t.source===source);
    insist(candidates.length===1,'Missing or ambiguous verified source: '+source);
    const t=candidates[0];
    insist(t.liveId===session.id && safe(t.room)&&safe(t.trackId)&&t.trackId.startsWith('TR_')&&t.active===true&&t.public===true&&t.warning===false&&t.shieldAllowed===true,'Source blocked: '+source);
    insist(t.kind===(source==='master'?'audio':'video')&&t.provenanceVerified===true,'Unverified track');
    // The dedicated master is not a room-wide mix: every contributor must opt in.
    insist(Array.isArray(t.contributors)&&t.contributors.length>0&&t.contributors.every(c=>safe(c.id)&&c.consent===true&&positive(c.revision)&&c.scope===source&&positive(c.expiresAt)&&c.expiresAt>now),'Missing recording consent: '+source);
    insist(positive(t.maxBitsPerSecond),'Unknown bitrate bound');
    if(source==='master')insist(t.dedicatedMaster===true && t.muted!==true,'Master unavailable');
    else insist(t.muted!==true,'Muted video');
    const seconds=Math.min(limits.maxSeconds,Math.floor((Math.min(...t.contributors.map(c=>c.expiresAt))-now)/1000));
    insist(seconds>0,'Consent expired');
    const recipients=[];
    for(const g of grants){
      if(g.state!=='accepted'||!positive(g.revision)||!safe(g.account)||!['selected','separate'].includes(g.mode)||![1,7,30,90].includes(g.retentionDays))continue;
      if(g.account!==session.owner&&(g.admitted!==true||g.shieldAllowed!==true))continue;
      if(source==='master'?g.audio!==true:!Array.isArray(g.sources)||!g.sources.includes(source))continue;
      if(!Array.isArray(t.allowedAccounts)||!t.allowedAccounts.includes(g.account))continue;
      recipients.push({account:g.account,grantRevision:g.revision,download:g.download===true,share:g.share===true,expiresAt:now+g.retentionDays*86400000});
    }
    insist(recipients.some(r=>r.account===session.owner),'Host source access denied');
    const key='angel-recordings/'+session.id+'/'+source+'/'+crypto.randomUUID();
    segments.push({source,room:t.room,trackId:t.trackId,kind:t.kind,key,owner:session.owner,ownerGrantRevision:ownerGrant.revision,maxSeconds:seconds,deadline:now+seconds*1000,estimatedBytes:Math.ceil(t.maxBitsPerSecond*seconds/8),consents:t.contributors.map(c=>({id:c.id,revision:c.revision})),recipients});
  }
  for(const g of grants)if(g.state==='accepted'&&['personal','program'].includes(g.mode))omissions.push({account:g.account,reason:'Personal/program composition not yet supported'});
  insist(new Set(segments.map(s=>s.room+'|'+s.trackId)).size===segments.length,'Track mapped twice');
  const estimatedBytes=segments.reduce((n,s)=>n+s.estimatedBytes,0),trackSeconds=segments.reduce((n,s)=>n+s.maxSeconds,0);
  insist(estimatedBytes<=limits.maxBytes&&trackSeconds<=limits.maxTrackSeconds,'Capture budget exceeded');
  return {liveId:session.id,epochMs:now,segments,estimatedBytes,trackSeconds,omissions};
}
// Input is the provider response, not a client timestamp. Real PTS alignment still
// requires post-capture media inspection; this is wall-clock metadata only.
export function fileTiming(file,epochMs){
  const start=BigInt(file.started_at??file.startedAt??0),end=BigInt(file.ended_at??file.endedAt??0);
  insist(start>0n&&end>start,'Missing provider timestamps');
  const origin=BigInt(epochMs)*1000000n;
  return {offsetMs:Number((start-origin)/1000000n),durationMs:Number((end-start)/1000000n),alignment:'provider-wall-clock-unverified'};
}
export function shouldStop(segment, current, now) {
  if(!current?.active||now>=segment.deadline||current.shieldAllowed!==true||current.trackId!==segment.trackId||current.room!==segment.room||current.public!==true||current.warning!==false||current.muted===true||current.ownerGrant?.account!==segment.owner||current.ownerGrant?.state!=='accepted'||current.ownerGrant?.revision!==segment.ownerGrantRevision)return true;
  return !segment.consents.every(c=>current.contributors?.some(x=>x.id===c.id&&x.revision===c.revision&&x.consent===true&&x.scope===segment.source&&x.expiresAt>now)) ||
    !current.contributors?.every(x=>segment.consents.some(c=>c.id===x.id&&c.revision===x.revision));
}
// A given recipient sees only their authorized completed intervals. Revocation
// conservatively disables the old revision; there is no direct storage URL.
export function recipientManifest(plan, account, completed, currentGrants, now) {
  const grant=currentGrants.find(g=>g.account===account);
  if(!grant||!['accepted','ended'].includes(grant.state))return [];
  return plan.segments.flatMap(s=>{
    const acl=s.recipients.find(r=>r.account===account&&r.grantRevision===grant.revision&&r.expiresAt>now);
    const f=completed.find(f=>f.key===s.key&&f.verified===true&&f.status==='complete');
    return acl&&f?[{source:s.source,kind:s.kind,assetId:f.assetId,...fileTiming(f,plan.epochMs),download:acl.download&&grant.download===true,share:acl.share&&grant.share===true,expiresAt:acl.expiresAt}]:[];
  });
}
const b64url=bytes=>btoa(String.fromCharCode(...bytes)).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
const encode=o=>b64url(new TextEncoder().encode(JSON.stringify(o)));
export function createEgressAdapter({url,key,secret,storage,enabled=false,fetcher=fetch}){
  insist(enabled===true,'Capture disabled');
  const host=new URL(url);insist(['https:','wss:'].includes(host.protocol)&&host.pathname==='/'&&!host.search&&!host.hash&&!host.username&&!host.password,'Invalid LiveKit URL');
  insist(typeof key==='string'&&key.length>0&&typeof secret==='string'&&secret.length>0,'Provider credentials missing');
  const endpoint=new URL(storage?.endpoint??'https://invalid.invalid');
  insist(storage?.private===true&&storage.access_key&&storage.secret&&storage.bucket&&storage.region&&endpoint.protocol==='https:'&&!endpoint.username&&!endpoint.password&&!endpoint.search&&!endpoint.hash,'Private S3 recording storage required');
  async function rpc(method,body){
    const now=Math.floor(Date.now()/1000);
    const header=encode({alg:'HS256',typ:'JWT'}),payload=encode({iss:key,nbf:now-5,exp:now+60,video:{roomRecord:true}});
    const signing=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
    const signature=b64url(new Uint8Array(await crypto.subtle.sign('HMAC',signing,new TextEncoder().encode(header+'.'+payload))));
    const res=await fetcher('https://'+host.host+'/twirp/livekit.Egress/'+method,{method:'POST',headers:{Authorization:'Bearer '+header+'.'+payload+'.'+signature,'Content-Type':'application/json'},body:JSON.stringify(body),redirect:'manual',signal:AbortSignal.timeout(15000)});
    if(!res.ok)throw Error('Egress '+method+' failed ('+res.status+')');
    return res.json();
  }
  return {
    // Caller must reserve budget and persist unique key before call. Do not retry
    // ambiguous starts blindly: reconcile the provider using the stored filepath.
    async start(s){
      insist(safe(s.room)&&safe(s.trackId)&&s.trackId.startsWith('TR_')&&/^angel-recordings\/[\w-]+\/(cam[1-4]|master)\/[\w-]+$/.test(s.key)&&['audio','video'].includes(s.kind),'Invalid capture intent');
      // Exact existing track in its specific room, never room composite.
      return rpc('StartEgress',{room_name:s.room,media:s.kind==='video'?{video_track_id:s.trackId}:{audio:{capture_all:false,routes:[{track_id:s.trackId,channel:'AUDIO_CHANNEL_BOTH'}]}},preset:'PASSTHROUGH',outputs:[{file:{filepath:s.key}}],storage:{s3:{access_key:storage.access_key,secret:storage.secret,bucket:storage.bucket,region:storage.region,endpoint:storage.endpoint,force_path_style:true}}});
    },
    list(room){insist(safe(room),'Invalid room');return rpc('ListEgress',{room_name:room})},
    stop(id){insist(safe(id),'Invalid Egress id');return rpc('StopEgress',{egress_id:id})}
  };
}
