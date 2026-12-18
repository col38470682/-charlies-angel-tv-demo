
(function installAngelLiveEngineV12(){
  if(typeof page!=='string'||page.includes('id="catv-angel-live-engine-v1-2"'))return;
  if(typeof live!=='function'||!page.includes('catv-angel-live-engine-v1-1'))throw Error('Angel Live 1.2 requires 1.1');
  const ordinary="call_created_at IS NULL AND json_extract(interaction_options,'$.call') IS NULL";
  const settleDelay=70000; // Normal TV grants last 60 s; re-delete after expiry.
  const oldLive=live;
  async function closureRow(db,room,account){
    return db.prepare(`SELECT c.*,l.ended FROM angel_live_v12_closures c JOIN private_lives l ON l.room=c.room
      WHERE c.room=? AND l.host_id=? AND l.started=1 AND l.${ordinary}`).bind(room,account).first();
  }
  async function deleteMediaRoom(config,name){
    const now=Math.floor(Date.now()/1000);
    const token=await signLiveToken(config,{iss:config.key,nbf:now-5,exp:now+30,video:{roomCreate:true}});
    const r=await fetch('https://'+new URL(config.url).host+'/twirp/livekit.RoomService/DeleteRoom',{
      method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({room:name}),signal:AbortSignal.timeout(6000)});
    if(r.ok)return;
    if(r.status===404){let body;try{body=await r.json()}catch{}if(body?.code==='not_found')return;}
    throw Error('Media room closure not confirmed');
  }
  async function processClosure(db,config,room,time=Date.now()){
    // Claim with a time-limited lease; cron and client retries cannot run the same job at once.
    const claim=crypto.randomUUID();
    const locked=await db.prepare(`UPDATE angel_live_v12_closures SET claim=?1,lease_until=?2,attempts=attempts+1
      WHERE room=?3 AND state IN ('closing','verifying') AND next_attempt_at<=?4 AND lease_until<=?4
      AND EXISTS(SELECT 1 FROM private_lives l WHERE l.room=?3 AND l.ended=1 AND l.started=1 AND l.${ordinary})`).bind(claim,time+45000,room,time).run();
    if(!locked.meta.changes)return;
    try{
      const row=await db.prepare('SELECT * FROM angel_live_v12_closures WHERE room=? AND claim=?').bind(room,claim).first();
      if(!row)return;
      // Disable issuance of new grants on every studio associated with this live.
      await db.prepare('UPDATE studios SET closed=1 WHERE live=? AND closed=0').bind(room).run();
      if(!config)throw Error('LiveKit unavailable');
      const {results:cameras}=await db.prepare('SELECT c.channel FROM studio_cameras c JOIN studios s ON s.id=c.studio WHERE s.live=?').bind(room).all();
      const {results:screens}=await db.prepare('SELECT id FROM call_screen_sessions WHERE room=?').bind(room).all();
      const sale=await db.prepare('SELECT room FROM live_test_ticket_sales WHERE room=?').bind(room).first();
      const names=[room,...(sale?['paid-test-'+room]:[]),...cameras.map(c=>c.channel),...screens.map(s=>'call-screen-'+s.id)];
      if(names.some(n=>typeof n!=='string'||!n.length))throw Error('Media room list not valid');
      const unique=[...new Set(names)];
      // Bound the room count; fail visibly and retry all on provider error.
      // A single ordinary live is expected to have a small number of channels.
      if(unique.length>24)throw Error('Too many rooms for one close job');
      const results=await Promise.allSettled(unique.map(n=>deleteMediaRoom(config,n)));
      if(results.some(x=>x.status!=='fulfilled'))throw Error('Some media rooms are pending');
      await db.prepare('UPDATE call_screen_sessions SET closed=1 WHERE room=? AND closed=0').bind(room).run();
      const finished=Date.now();
      // A second successful deletion after pre-existing grants expire prevents room recreation by stale tokens.
      const final=finished>=Number(row.requested_at)+settleDelay&&time>=Number(row.requested_at)+settleDelay;
      await db.prepare(`UPDATE angel_live_v12_closures SET state=?1,first_media_stopped_at=COALESCE(first_media_stopped_at,?2),
         confirmed_at=?3,next_attempt_at=?4,lease_until=0,claim=NULL WHERE room=?5 AND claim=?6`).bind(final?'closed':'verifying',finished,final?finished:null,final?0:Number(row.requested_at)+settleDelay,room,claim).run();
    }catch{
      await db.prepare('UPDATE angel_live_v12_closures SET state=\'closing\',next_attempt_at=?,lease_until=0,claim=NULL WHERE room=? AND claim=?').bind(Date.now()+15000,room,claim).run();
    }
  }
  async function closeApi(request,env,url){
    const account=request.headers.get('oai-authenticated-user-id');
    if(!account)return json({error:'Connexion requise.'},401);
    if(request.method!=='POST')return json({error:'Méthode non autorisée.'},405);
    if(request.headers.get('origin')!==url.origin)return json({error:'Origine refusée.'},403);
    if(request.headers.get('content-type')?.split(';')[0]!=='application/json')return json({error:'Format JSON requis.'},415);
    const input=await readMessageInput(request);
    if(!input||!['close','status'].includes(input.action)||typeof input.room!=='string'||!liveRoom.test(input.room))return json({error:'Clôture invalide.'},400);
    const db=env.DB,room=input.room,time=Date.now();
    // Owner only, ordinary started live only. No direct/group call mutations.
    const owned=await db.prepare(`SELECT room,ended FROM private_lives WHERE room=? AND host_id=? AND started=1 AND ${ordinary}`).bind(room,account).first();
    if(!owned)return json({error:'Séance indisponible.'},404);
    if(input.action==='close'&&!owned.ended){
      const ended=await db.prepare(`UPDATE private_lives SET ended=1 WHERE room=? AND host_id=? AND started=1 AND ended=0 AND ${ordinary}`).bind(room,account).run();
      if(ended.meta.changes)await db.prepare("UPDATE angel_live_v12_closures SET reason='confirmed' WHERE room=? AND reason='legacy'").bind(room).run();
    }
    let row=await closureRow(db,room,account);
    if(!row||!row.ended||row.state==='active')return json({error:'Clôture non enregistrée.'},409);
    if(row.state!=='closed'){
      await processClosure(db,liveConfiguration(env).config,room,time);
      row=await closureRow(db,room,account);
    }
    return json({ok:true,state:row.state,serverEnded:true,requestedAt:row.requested_at,confirmedAt:row.confirmed_at,reason:row.reason});
  }
  live=async function(request,env,url,ctx){
    if(url.searchParams.get('angel-live-close')==='1')return closeApi(request,env,url);
    return oldLive(request,env,url,ctx);
  };
  async function recoverClosures(env,time=Date.now()){
    if(!env?.DB)return;
    const db=env.DB;
    // Expire only tracked ordinary lives whose lease elapsed; no historical bulk deletion.
    await db.prepare(`UPDATE private_lives SET ended=1 WHERE room IN (
      SELECT l.room FROM private_lives l JOIN angel_live_v12_closures c ON c.room=l.room
      WHERE c.state='active' AND l.started=1 AND l.ended=0 AND l.expires_at<=? AND l.${ordinary}
      ORDER BY l.expires_at LIMIT 10)`).bind(time).run();
    const {results}=await db.prepare("SELECT room FROM angel_live_v12_closures WHERE state IN ('closing','verifying') AND next_attempt_at<=? AND lease_until<=? ORDER BY next_attempt_at LIMIT 1").bind(time,time).all();
    const {config}=liveConfiguration(env);
    // Existing per-minute cron retained; bounded workload.
    for(const item of results)await processClosure(db,config,item.room,time);
  }
  const oldSchedule=cloudflare_entry_default.scheduled;
  cloudflare_entry_default.scheduled=function(event,env,ctx){
    const result=oldSchedule.call(this,event,env,ctx);
    ctx.waitUntil(recoverClosures(env).catch(()=>console.warn('Angel Live closure recovery unavailable')));
    return result;
  };
  function replaceOnce(before,after){
    if(page.split(before).length!==2)throw Error('Angel Live 1.2 unexpected baseline: '+before.slice(0,55));
    page=page.replace(before,()=>after);
  }
  const client="let angelLiveStartedCode=null,angelLiveFinishBusy=false,angelLivePendingTimer=null,angelLivePendingBusy=false;\nconst angelLivePendingKey='catv-live-close-v12';let angelPendingMemory=null;\nfunction angelReadPending(){try{const p=JSON.parse(sessionStorage.getItem(angelLivePendingKey)||'null');return p&&/^tv-[a-f0-9]{32}$/.test(p.room)?p:angelPendingMemory}catch{return angelPendingMemory}}\nfunction angelSavePending(p){angelPendingMemory=p;try{if(p)sessionStorage.setItem(angelLivePendingKey,JSON.stringify(p));else sessionStorage.removeItem(angelLivePendingKey)}catch{}}\nasync function angelCloseRequest(room,action){\n  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),16000);\n  try{\n    const res=await fetch('/api/live?angel-live-close=1',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({room,action}),signal:ctrl.signal,keepalive:true});\n    const data=await res.json();\n    if(!res.ok)throw Object.assign(Error(data.error||'Clôture indisponible.'),{status:res.status});\n    return data;\n  }finally{clearTimeout(timer)}\n}\nfunction angelCloseReport(p,final){\n  const panel=document.getElementById('angel-live-close-progress');\n  if(panel?.open)panel.close();\n  const existing=document.getElementById('live-session-activity-dialog');\n  if(existing?.open&&existing.dataset.angelCloseRoom!==p.room)return false;\n  if(!existing?.open)openLiveSessionActivity('interactions',p.room);\n  const report=document.getElementById('live-session-activity-dialog');\n  if(!report)return false;\n  report.dataset.angelCloseRoom=p.room;\n  let note=report.querySelector('[data-angel-close-state]');\n  if(!note){note=document.createElement('p');note.dataset.angelCloseState='';note.setAttribute('role','status');report.querySelector('h2')?.after(note)}\n  note.textContent=final?'Direct terminé. Fermeture des salles média confirmée.':'Direct arrêté côté serveur. Vérification finale des flux en cours — bilan provisoire.';\n  if(studioDockMode&&!report.dataset.angelCloseStudio){report.dataset.angelCloseStudio='1';report.addEventListener('close',()=>reportStudioDock('studio-dock-closed'),{once:true})}\n  return true;\n}\nfunction angelCloseProgress(p,message){\n  let d=document.getElementById('angel-live-close-progress');\n  if(!d){d=document.createElement('dialog');d.id='angel-live-close-progress';d.innerHTML='<h2>Fin du direct</h2><p role=\"status\"></p><div class=\"live-controls\"><button type=\"button\" class=\"solid\" data-retry>Réessayer</button><button type=\"button\" class=\"pill\" data-later>Plus tard</button></div>';\n    document.body.append(d);d.querySelector('[data-retry]').onclick=()=>void angelRetryClose(true);d.querySelector('[data-later]').onclick=()=>{const pending=angelReadPending();if(pending){pending.deferred=true;angelSavePending(pending)}d.close();if(studioDockMode)reportStudioDock('studio-dock-closed')};d.addEventListener('cancel',e=>{e.preventDefault();const pending=angelReadPending();if(pending){pending.deferred=true;angelSavePending(pending)}d.close();if(studioDockMode)reportStudioDock('studio-dock-closed')});\n  }\n  d.querySelector('[role=status]').textContent=message;\n  if(!d.open&&!document.getElementById('live-session-activity-dialog')?.open)d.showModal();\n}\nfunction angelScheduleClose(){clearTimeout(angelLivePendingTimer);if(angelReadPending())angelLivePendingTimer=setTimeout(()=>void angelRetryClose(false),8000)}\nasync function angelRetryClose(force=false){\n  const p=angelReadPending();if(!p||angelLivePendingBusy)return;angelLivePendingBusy=true;\n  try{\n    const data=await angelCloseRequest(p.room,p.sent?'status':'close');\n    p.sent=true;\n    if(data.state==='closed'){\n      angelSavePending(null);\n      if(!p.deferred&&(!p.reported||force||document.getElementById('live-session-activity-dialog')?.dataset.angelCloseRoom===p.room))angelCloseReport(p,true);\n    }else if(data.state==='verifying'){\n      if(!p.deferred&&(!p.reported||force))p.reported=angelCloseReport(p,false);\n      angelSavePending(p);\n    }else{\n      angelSavePending(p);\n      if(!p.deferred&&(!p.reported||force))angelCloseProgress(p,'Arrêt enregistré. La fermeture des flux distants est encore en cours. Réessai automatique.');\n    }\n  }catch(e){\n    if(e.status===404||e.status===403){angelSavePending(null);const panel=document.getElementById('angel-live-close-progress');if(panel?.open)panel.close();announce('Clôture indisponible pour ce compte. Consulte le dernier bilan.');return}\n    if(!p.deferred&&(!p.reported||force))angelCloseProgress(p,'Connexion interrompue. Les caméras locales sont arrêtées, mais la fermeture serveur reste à confirmer.');\n  }finally{angelLivePendingBusy=false;angelScheduleClose()}\n}\nasync function angelFinishHostedLive(trigger,alreadyConfirmed=false){\n  if(angelLiveFinishBusy)return;\n  angelLiveFinishBusy=true;\n  try{\n    const code=broadcast.code;\n    if(!code||(!alreadyConfirmed&&!await confirmHostedLiveExit(trigger))||broadcast.code!==code)return;\n    const p={room:code,sent:false,reported:false};\n    angelSavePending(p);\n    // Stop local publication immediately; suppress the legacy silent end request.\n    const stopping=stopLive('angel-secure-local');\n    angelLiveStartedCode=null;\n    if(state.page==='live')render();\n    angelCloseProgress(p,'Arrêt des médias locaux et confirmation serveur…');\n    void stopping.catch(()=>{});\n    await angelRetryClose(true);\n  }finally{angelLiveFinishBusy=false}\n}\nwindow.addEventListener('online',()=>void angelRetryClose(false));\nwindow.addEventListener('pageshow',()=>{if(angelReadPending())void angelRetryClose(false)});\nsetTimeout(()=>{if(angelReadPending())void angelRetryClose(false)},1000);\n";

  replaceOnce("function stopLive(reason='completed'){",client+"\nfunction stopLive(reason='completed'){\n  if(reason==='angel-secure-local'){for(const r of [broadcast.room,studioCameraRoom]){try{for(const p of r?.localParticipant?.trackPublications?.values()||[])p.track?.stop()}catch{}}}");
  replaceOnce("const closing=hosted?{action:'end',room:hosted,reason}:","const closing=hosted&&reason!=='angel-secure-local'?{action:'end',room:hosted,reason}:");
  replaceOnce("await heartbeat();\n      if(attempt!==broadcast.attempt)return;","await heartbeat();\n      if(attempt!==broadcast.attempt)return;\n      if(!info.callMode)angelLiveStartedCode=info.room;");
  replaceOnce("if(action==='back'||action==='stop'){\n    if(hostingProtectedLive()", "if(action==='back'||action==='stop'){\n    if(hostingProtectedLive()&&broadcast.code===angelLiveStartedCode){await angelFinishHostedLive(button);return;}\n    if(hostingProtectedLive()");
  replaceOnce("if(confirmed&&state.page==='live')continueNavigation();","if(confirmed&&state.page==='live'){if(broadcast.code===angelLiveStartedCode)void angelFinishHostedLive(document.activeElement,true);else continueNavigation();}");
  replaceOnce("window.addEventListener('pagehide',stopLive);","window.addEventListener('pagehide',event=>{if(hostingProtectedLive()&&broadcast.code===angelLiveStartedCode){angelLiveStartedCode=null;void stopLive('angel-secure-local');}else void stopLive(event);});");
  replaceOnce("async function startLive(role, code='', contacts=[], capacity, options, shared=false,call,smartStudio){\n  if(!broadcast.ready||liveChecking||broadcast.busy||broadcast.room)return;","async function startLive(role, code='', contacts=[], capacity, options, shared=false,call,smartStudio){\n  if(!broadcast.ready||liveChecking||broadcast.busy||broadcast.room)return;\n  if(role==='host'&&!call&&angelReadPending()){void angelRetryClose(true);return;}");
  page=page.replace('</head>',()=>'<meta id="catv-angel-live-engine-v1-2" name="angel-live-version" content="1.2"></head>');
})();
