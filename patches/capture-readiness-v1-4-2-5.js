
;(()=> {
 const marker='catv-capture-readiness-v1425';
 if(page.includes(marker))return;
 const before=live;
 const bucket='charlies-angel-tv-test-recordings', probeId='storage-probe-20261218';
 const key='angel-probes/'+probeId+'-retry.txt';
 const payload='Charlie Angel TV synthetic recording storage probe; no personal data.\n';
 // This is a read-only extension of the existing host-authorized preflight.
 // Never start Egress, change permissions, write storage or claim financial headroom.
 live=async function(request,env,url,ctx){
   const response=await before(request,env,url,ctx);
   if(url.searchParams.get('angel-capture-preflight')!=='1'||!response.ok)return response;
   const d=await response.json();
   if(d.captureEnabled!==false||!Array.isArray(d.cameras))return json({error:'Diagnostic invalide.'},503);
   let storage='unverified',previousProbe='unverified';
   if(env.ANGEL_RECORDING_S3_BUCKET===bucket&&env.RECORDINGS_BUCKET){
     try{
       const row=await env.DB.prepare('SELECT state,s3_status,binding_status FROM angel_recording_v1422_retry WHERE id=?').bind(probeId).first();
       if(row?.state==='complete'&&row.s3_status>=200&&row.s3_status<300&&row.binding_status==='verified')previousProbe='verified';
       const object=await env.RECORDINGS_BUCKET.get(key);
       if(object&&object.size===new TextEncoder().encode(payload).length&&(await object.text())===payload)storage='probe-readable';
     }catch{}
   }
   const observed=d.cameras.filter(c=>c.status==='video-track-observed').length;
   return json({...d,captureEnabled:false,readiness:{
     camerasObserved:observed,twoCamerasObserved:observed>=2,
     previousStorageWrite:previousProbe,currentStorageRead:storage,
     budgetLimitUsd:5,providerBudgetVerified:false,
     simultaneousTracksRequired:3,proposedSeconds:30,
     masterAudioVerified:false,publisherConsentVerified:false,
     durableStopVerified:false,shieldVerified:false,startAllowed:false
   }});
 };
 const client=`async function angelCapturePreflight(room,button,status){
   if(button.disabled)return;button.disabled=true;status.textContent='Vérification en cours…';
   try{
     const res=await fetch('/api/live?angel-capture-preflight=1',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'preflight',room}),cache:'no-store'});
     const d=await res.json();if(!res.ok)throw Error(d.error||'Diagnostic indisponible');
     const labels={'video-track-observed':'piste vidéo détectée','not-connected':'non connectée','identity-unverified':'identité non confirmée','no-active-camera':'aucune piste active','unverified':'non vérifiée','ambiguous-camera':'plusieurs pistes','provider-unavailable':'LiveKit indisponible','excluded':'exclue par la politique','not-paired':'non associée'};
     const lines=d.cameras.map(c=>'Caméra '+c.source.slice(3)+' : '+(labels[c.status]||'indéterminé'));
     const r=d.readiness||{};
     lines.push('Egress : '+(d.egress==='list-authorized'?'lecture autorisée':'non vérifié'),
       'Stockage privé — écriture de test antérieure : '+(r.previousStorageWrite==='verified'?'vérifiée':'non vérifiée'),
       'Stockage dédié — lecture actuelle : '+(r.currentStorageRead==='probe-readable'?'vérifiée':'non vérifiée'),
       'Deux caméras : '+(r.twoCamerasObserved?'détectées (pas encore autorisées à enregistrer)':'non confirmées'),
       'Test proposé : 30 s, 2 vidéos + 1 audio commun, 5 USD maximum. Plafond fournisseur non vérifié.',
       'Consentement des sources, audio commun, Angel Shield et arrêt durable : non validés.',
       'Capture bloquée. Aucun enregistrement démarré.');
     status.textContent=lines.join('\\n');
   }catch(e){status.textContent=e.message||'Diagnostic indisponible'}finally{button.disabled=false}
 }
 `;
 const start=page.indexOf('async function angelCapturePreflight('),end=page.indexOf('function angelOpenRecordingPolicy(){',start);
 if(start<0||end<start||end-start>5000)throw Error('REC diagnostic anchor missing');
 page=page.slice(0,start)+client+page.slice(end);
 const replace=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Studio diagnostic anchor: '+a);return s.replace(a,()=>b)};
 remoteStudioScript=replace(remoteStudioScript,'function controller(id) {',client+'\n  function controller(id) {');
 remoteStudioScript=replace(remoteStudioScript,'toolbar.append(launch);',`const diagnostic=button('Vérifier les caméras · REC',()=>{if(state?.owner&&state.started&&typeof state.live==='string'&&state.live)void angelCapturePreflight(state.live,diagnostic,diagnosticStatus)});
    diagnostic.hidden=true;
    const diagnosticStatus=document.createElement('p');
    diagnosticStatus.style.whiteSpace='pre-line';diagnosticStatus.setAttribute('role','status');
    toolbar.append(launch,diagnostic,diagnosticStatus);`);
 remoteStudioScript=replace(remoteStudioScript,'state=next;\n      launch.hidden=',`state=next;
      diagnostic.hidden=!state.owner||!state.started||typeof state.live!=='string'||!state.live;
      if(diagnostic.hidden)diagnosticStatus.textContent='';
      launch.hidden=`);
 page=page.replace('</head>','<meta id="'+marker+'" content="1.4.2.5-readiness"></head>');
})();
