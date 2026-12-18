(function installAngelCapturePreflight1421(){
  // Read-only readiness. No capture action, no media writes, no secret output.
  if(typeof page!=='string'||page.includes('id="catv-angel-capture-preflight-v1421"'))return;
  if(!page.includes('id="catv-angel-multi-recording-v1-4-1"'))throw Error('Preflight requires Recording 1.4.1');
  const old=live;
  function cameraCount(tracks) {
    if(!Array.isArray(tracks))return null;
    return tracks.filter(t=>t && (t.type===1||t.type==='VIDEO') && (t.source===1||t.source==='CAMERA') &&
      (t.muted===false||t.muted===undefined) && typeof t.sid==='string' && /^TR_[\w-]+$/.test(t.sid)).length;
  }
  async function probeCamera(config,room,identity,label){
    try {
      const participant=await studioProvider(config,room,'GetParticipant',{identity});
      if(!participant)return {source:label,status:'not-connected'};
      if(participant.identity!==identity)return {source:label,status:'identity-unverified'};
      const n=cameraCount(participant.tracks);
      return {source:label,status:n===1?'video-track-observed':n===0?'no-active-camera':n===null?'unverified':'ambiguous-camera'};
    }catch{return {source:label,status:'provider-unavailable'}}
  }
  async function egressProbe(config,room){
    try{
      const now=Math.floor(Date.now()/1000);
      const token=await signLiveToken(config,{iss:config.key,nbf:now-5,exp:now+30,video:{roomRecord:true}});
      const r=await fetch('https://'+new URL(config.url).host+'/twirp/livekit.Egress/ListEgress',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({room_name:room}),redirect:'error',signal:AbortSignal.timeout(6000)});
      if(!r.ok)return 'unavailable';
      const body=await r.json();
      // Protobuf JSON may omit an empty repeated field. Never expose list contents.
      return body&&typeof body==='object'&&(!('items' in body)||Array.isArray(body.items))?'list-authorized':'unverified';
    }catch{return 'unavailable'}
  }
  async function api(request,env,url){
    const account=request.headers.get('oai-authenticated-user-id');
    if(!account)return json({error:'Connexion requise.'},401);
    if(request.method!=='POST')return json({error:'Méthode non autorisée.'},405);
    if(request.headers.get('origin')!==url.origin)return json({error:'Origine refusée.'},403);
    if(request.headers.get('content-type')?.split(';')[0]!=='application/json')return json({error:'Format JSON requis.'},415);
    const input=await readMessageInput(request);
    if(!input||typeof input.room!=='string'||!liveRoom.test(input.room)||input.action!=='preflight')return json({error:'Commande invalide.'},400);
    const db=env.DB,room=input.room,now=Date.now();
    // Host only; no probing arbitrary rooms, participants or account data.
    const own=await db.prepare("SELECT room,host_id FROM private_lives WHERE room=?1 AND host_id=?2 AND started=1 AND ended=0 AND expires_at>?3 AND call_created_at IS NULL AND json_extract(interaction_options,'$.call') IS NULL").bind(room,account,now).first();
    if(!own)return json({error:'Live indisponible.'},404);
    const studio=await db.prepare('SELECT id,owner,local_camera,program FROM studios WHERE live=? AND owner=? AND closed=0').bind(room,account).first();
    const {results:cameras}=studio?await db.prepare('SELECT number,channel,device,classification,warning,video,audio FROM studio_cameras WHERE studio=? ORDER BY number LIMIT 4').bind(studio.id).all():{results:[]};
    const {config}=liveConfiguration(env);
    const results=[];
    // Camera 1 may publish in the primary room instead of its paired channel.
    for(let number=1;number<=4;number++){
      const c=cameras.find(x=>x.number===number),local=number===1&&(!studio||studio.local_camera===1);
      if(c&&(c.classification!=='public'||c.warning!==0||c.video!==1)){results.push(Promise.resolve({source:'cam'+number,status:'excluded'}));continue}
      if(!local&&(!c||!c.device||!c.channel)){results.push(Promise.resolve({source:'cam'+number,status:'not-paired'}));continue}
      if(!config){results.push(Promise.resolve({source:'cam'+number,status:'provider-unavailable'}));continue}
      results.push(probeCamera(config,local?room:c.channel,local?account:'camera','cam'+number));
    }
    const checks=await Promise.all([Promise.all(results),config?egressProbe(config,room):'not-configured']);
    let mediaBinding='absent';
    try{if(env.BUCKET&&typeof env.BUCKET.head==='function'){await env.BUCKET.head('angel-preflight/nonexistent-'+crypto.randomUUID());mediaBinding='readable'}}catch{mediaBinding='unavailable'}
    const storageConfigured=['ANGEL_RECORDING_S3_ENDPOINT','ANGEL_RECORDING_S3_BUCKET','ANGEL_RECORDING_S3_ACCESS_KEY','ANGEL_RECORDING_S3_SECRET'].every(k=>typeof env[k]==='string'&&env[k].trim());
    // Guard against a race with live termination while probing.
    const still=await db.prepare('SELECT 1 FROM private_lives WHERE room=? AND host_id=? AND ended=0 AND expires_at>?').bind(room,account,Date.now()).first();
    if(!still)return json({error:'Live terminé.'},409);
    return json({captureEnabled:false,cameras:checks[0],egress:checks[1],mediaBinding,recordingStorage:storageConfigured?'configured-unverified':'missing',masterAudio:'not-connected',consent:'not-integrated',durableStop:'not-integrated',note:'Diagnostic uniquement; aucune capture démarrée. Une piste caméra signalée ne prouve ni le consentement ni le contenu de la piste.'});
  }
  live=async function(request,env,url,ctx){if(url.searchParams.get('angel-capture-preflight')==='1')return api(request,env,url);return old(request,env,url,ctx)};
  const marker='function angelOpenRecordingPolicy(){';
  if(page.split(marker).length!==2)throw Error('Preflight: REC UI anchor missing');
  const client=`async function angelCapturePreflight(room,button,status){
    if(button.disabled)return;button.disabled=true;status.textContent='Vérification en cours…';
    try{
      const r=await fetch('/api/live?angel-capture-preflight=1',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'preflight',room}),cache:'no-store'});
      const d=await r.json();if(!r.ok)throw Error(d.error||'Diagnostic indisponible');
      const labels={'video-track-observed':'piste vidéo détectée','not-connected':'non connectée','identity-unverified':'identité non confirmée','no-active-camera':'aucune piste active','unverified':'non vérifiée','ambiguous-camera':'plusieurs pistes','provider-unavailable':'LiveKit indisponible','excluded':'exclue par la politique','not-paired':'non associée'};
      const lines=d.cameras.map(c=>'Caméra '+c.source.slice(3)+' : '+(labels[c.status]||'indéterminé'));
      lines.push('Egress : '+(d.egress==='list-authorized'?'lecture autorisée':'non vérifié'),'Bucket média : '+(d.mediaBinding==='readable'?'lecture disponible':'non vérifié'),'Stockage dédié : '+(d.recordingStorage==='missing'?'non configuré':'à vérifier'),'Audio commun, consentement et arrêt durable : à intégrer.','Aucune capture démarrée.');
      status.textContent=lines.join('\\n');
    }catch(e){status.textContent=e.message||'Diagnostic indisponible'}finally{button.disabled=false}
  }
  `;
  page=page.replace(marker,()=>client+marker);
  const anchor="document.body.append(d);d.addEventListener('close',()=>d.remove(),{once:true});d.showModal();";
  // Anchor only inside the REC function, because other dialogs use the same sequence.
  const i=page.indexOf(marker), at=page.indexOf(anchor,i);
  if(at<0||at-i>3000)throw Error('Preflight: recording dialog anchor missing');
  const button=`if(owner){const b=document.createElement('button'),o=document.createElement('p');b.type='button';b.className='pill';b.textContent='Vérifier les caméras';o.style.whiteSpace='pre-line';o.setAttribute('role','status');b.onclick=()=>void angelCapturePreflight(room,b,o);d.append(b,o)}`;
  page=page.slice(0,at+anchor.length)+button+page.slice(at+anchor.length);
  page=page.replace('</head>','<meta id="catv-angel-capture-preflight-v1421" content="1.4.2.1"></head>');
})();
