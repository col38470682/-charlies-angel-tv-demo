(function installAngelMultiRecordingV141(){
  if(typeof page!=='string'||page.includes('id="catv-angel-multi-recording-v1-4-1"'))return;
  if(typeof live!=='function'||!page.includes('catv-angel-live-engine-v1-3'))throw Error('Angel Multi-Recording 1.4.1 requires 1.3');
  const oldLive=live;
  const ordinary="l.started=1 AND l.ended=0 AND l.expires_at>?3 AND l.call_created_at IS NULL AND json_extract(l.interaction_options,'$.call') IS NULL";
  const eligible=`l.room=?1 AND ${ordinary} AND (l.host_id=?2 OR EXISTS(
    SELECT 1 FROM live_invitations i WHERE i.room=l.room AND i.account_id=?2 AND i.state='joined' AND i.revoked=0 AND i.admission_until>?3
      AND NOT ${contactPairView("blocked_contact_pairs","?2","l.host_id")}
      AND (l.public_capacity IS NULL OR ${liveAudienceAccess})
      AND ${enartGroupMembership("l","?2")} AND ${liveCallGroupMembership("l","?2","i")}))`;
  // This policy deliberately excludes warning/sensitive/private cameras for recipients.
  // The host can prepare public camera slots only; future capture must separately authenticate each actual track and all recording consents.
  const sourceSQL=`(
    (j.value='program' AND (NOT EXISTS(SELECT 1 FROM studios s WHERE s.live=l.room AND s.closed=0)
      OR EXISTS(SELECT 1 FROM studios s WHERE s.live=l.room AND s.closed=0 AND (
        (s.local_camera=1 AND s.program=1 AND NOT EXISTS(SELECT 1 FROM studio_cameras c WHERE c.studio=s.id AND c.number=1 AND (c.classification<>'public' OR c.warning<>0 OR c.video<>1)))
        OR EXISTS(SELECT 1 FROM studio_cameras c WHERE c.studio=s.id AND c.number=s.program AND c.device IS NOT NULL AND c.classification='public' AND c.warning=0 AND c.video=1)))))
    OR EXISTS(SELECT 1 FROM studios s JOIN studio_cameras c ON c.studio=s.id
      WHERE s.live=l.room AND s.closed=0 AND j.value='cam'||c.number AND c.device IS NOT NULL
        AND c.classification='public' AND c.warning=0 AND c.video=1 AND
        (l.host_id=?2 OR s.program=c.number OR c.mode='inset' OR (c.mode='request' AND EXISTS(
          SELECT 1 FROM studio_requests r WHERE r.studio=s.id AND r.number=c.number AND r.viewer=?2 AND r.status='allowed'))))
  )`;
  const allSources=['program','cam1','cam2','cam3','cam4'];
  const modes=['personal','program','selected','separate'];
  const grantSelect='SELECT room,account_id,owner_id,sources,mode,audio,download,share,retention_days,revision,state,accepted_at,updated_at FROM angel_recording_v141_grants';
  function grantView(g){return g?{account:g.account_id,sources:JSON.parse(g.sources),mode:g.mode,audio:Boolean(g.audio),download:Boolean(g.download),share:Boolean(g.share),retentionDays:g.retention_days,revision:g.revision,state:g.state,acceptedAt:g.accepted_at,updatedAt:g.updated_at}:null}
  function validId(id){return typeof id==='string'&&id.length>0&&id.length<=256&&!/[\x00-\x1f]/.test(id)}
  function validatePolicy(input){
    if(!Array.isArray(input.sources)||input.sources.length<1||input.sources.length>5||new Set(input.sources).size!==input.sources.length||input.sources.some(s=>!allSources.includes(s)))return false;
    if(!modes.includes(input.mode)||!['audio','download','share'].every(k=>typeof input[k]==='boolean')||![1,7,30,90].includes(input.retentionDays))return false;
    if(input.mode==='program'&&(input.sources.length!==1||input.sources[0]!=='program'))return false;
    if(input.mode==='separate'&&input.sources.includes('program'))return false;
    return true;
  }
  async function allowedSources(db,room,target,time){
    const {results}=await db.prepare(`SELECT j.value AS source FROM private_lives l,json_each(?4) j WHERE ${eligible} AND ${sourceSQL}`).bind(room,target,time,JSON.stringify(allSources)).all();
    return results.map(r=>r.source);
  }
  async function api(request,env,url){
    const account=request.headers.get('oai-authenticated-user-id');
    if(!account)return json({error:'Connexion requise.'},401);
    if(request.method!=='POST')return json({error:'Méthode non autorisée.'},405);
    if(request.headers.get('origin')!==url.origin)return json({error:'Origine refusée.'},403);
    if(request.headers.get('content-type')?.split(';')[0]!=='application/json')return json({error:'Format JSON requis.'},415);
    const input=await readMessageInput(request);
    if(!input||typeof input.room!=='string'||!liveRoom.test(input.room)||!['list','policy','grant','revoke','accept','decline','start'].includes(input.action))return json({error:'Commande invalide.'},400);
    const db=env.DB,time=Date.now(),room=input.room;
    const access=await db.prepare(`SELECT l.host_id FROM private_lives l WHERE ${eligible}`).bind(room,account,time).first();
    if(!access)return json({error:'Séance indisponible.'},404);
    const owner=access.host_id===account;
    if(input.action==='start')return json({error:'Capture non activée : le contrôle des pistes, des consentements et du stockage doit être validé.',captureEnabled:false},409);
    if(input.action==='list'){
      if(!owner)return json({error:'Réservé au créateur.'},403);
      const {results}=await db.prepare(`SELECT i.account_id AS account,COALESCE(p.name,'Participant') AS name
        FROM live_invitations i JOIN private_lives l ON l.room=i.room LEFT JOIN profiles p ON p.account_id=i.account_id
        WHERE i.room=?1 AND l.host_id=?2 AND ${ordinary} AND i.account_id<>l.host_id AND i.state='joined' AND i.revoked=0 AND i.admission_until>?3
        AND NOT ${contactPairView("blocked_contact_pairs","i.account_id","l.host_id")}
        ORDER BY name,i.account_id LIMIT 300`).bind(room,account,time).all();
      return json({captureEnabled:false,participants:[{account,name:'Moi — créateur'},...results]});
    }
    const target=['policy','grant','revoke'].includes(input.action)?input.target??account:account;
    if(!validId(target)||target!==account&&!owner)return json({error:'Accès refusé.'},403);
    if(input.action==='policy'){
      const current=await db.prepare(grantSelect+' WHERE room=? AND account_id=?').bind(room,target).first();
      const sources=await allowedSources(db,room,target,time);
      return json({captureEnabled:false,owner,grant:grantView(current),allowedSources:sources,eligible:sources.length>0});
    }
    if(input.action==='grant'){
      if(!owner)return json({error:'Réservé au créateur.'},403);
      if(!validatePolicy(input)||!Number.isSafeInteger(input.revision)||input.revision<0)return json({error:'Autorisations invalides.'},400);
      const sources=JSON.stringify(input.sources);
      // Validate membership, current camera visibility and optimistic version in the same write.
      const result=await db.prepare(`INSERT INTO angel_recording_v141_grants(room,account_id,owner_id,sources,mode,audio,download,share,retention_days,revision,state,updated_at,accepted_at)
        SELECT l.room,?2,l.host_id,?5,?6,?7,?8,?9,?10,1,'pending',?3,NULL
        FROM private_lives l WHERE ${eligible} AND l.host_id=?4
        AND NOT EXISTS(SELECT 1 FROM json_each(?5) j WHERE NOT ${sourceSQL})
        AND (?11=0 OR EXISTS(SELECT 1 FROM angel_recording_v141_grants g WHERE g.room=l.room AND g.account_id=?2 AND g.revision=?11))
        ON CONFLICT(room,account_id) DO UPDATE SET sources=excluded.sources,mode=excluded.mode,audio=excluded.audio,download=excluded.download,share=excluded.share,
        retention_days=excluded.retention_days,revision=angel_recording_v141_grants.revision+1,state='pending',updated_at=excluded.updated_at,accepted_at=NULL
        WHERE angel_recording_v141_grants.revision=?11`).bind(room,target,time,account,sources,input.mode,Number(input.audio),Number(input.download),Number(input.share),input.retentionDays,input.revision).run();
      if(!result.meta.changes)return json({error:'Accès, caméra ou version modifiés. Actualise les autorisations.'},409);
    }else if(input.action==='revoke'){
      if(!owner)return json({error:'Réservé au créateur.'},403);
      if(!Number.isSafeInteger(input.revision)||input.revision<1)return json({error:'Version invalide.'},400);
      const result=await db.prepare(`UPDATE angel_recording_v141_grants SET state='revoked',revision=revision+1,updated_at=?3,accepted_at=NULL
        WHERE room=?1 AND account_id=?2 AND owner_id=?4 AND revision=?5 AND state IN ('pending','accepted','declined')
        AND EXISTS(SELECT 1 FROM private_lives l WHERE l.room=?1 AND l.host_id=?4 AND ${ordinary})`).bind(room,target,time,account,input.revision).run();
      if(!result.meta.changes)return json({error:'Autorisation déjà modifiée.'},409);
    }else{
      if(!Number.isSafeInteger(input.revision)||input.revision<1)return json({error:'Version invalide.'},400);
      const state=input.action==='accept'?'accepted':'declined';
      const result=await db.prepare(`UPDATE angel_recording_v141_grants SET state=?4,accepted_at=CASE WHEN ?4='accepted' THEN ?3 ELSE NULL END,updated_at=?3
        WHERE room=?1 AND account_id=?2 AND revision=?5 AND state='pending'
        AND EXISTS(SELECT 1 FROM private_lives l WHERE ${eligible} AND (?4='declined' OR NOT EXISTS(SELECT 1 FROM json_each(angel_recording_v141_grants.sources) j WHERE NOT ${sourceSQL})))`).bind(room,account,time,state,input.revision).run();
      if(!result.meta.changes)return json({error:'Autorisation expirée, modifiée ou sources indisponibles.'},409);
    }
    const current=await db.prepare(grantSelect+' WHERE room=? AND account_id=?').bind(room,target).first();
    return json({captureEnabled:false,grant:grantView(current)});
  }
  live=async function(request,env,url,ctx){
    if(url.searchParams.get('angel-multi-recording')==='1')return api(request,env,url);
    return oldLive(request,env,url,ctx);
  };
  function replaceOnce(before,after){if(page.split(before).length!==2)throw Error('Recording 1.4.1 unexpected baseline: '+before.slice(0,60));page=page.replace(before,()=>after)}
  const client="async function angelRecordingRequest(action,room,fields={}){\n const response=await fetch('/api/live?angel-multi-recording=1',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,room,...fields}),cache:'no-store'});\n const result=await response.json();if(!response.ok)throw Error(result.error||'Autorisation indisponible.');return result;\n}\nfunction angelRecordingSourceLabel(s){return s==='program'?'Programme public':'Caméra '+s.slice(3)}\nfunction angelOpenRecordingPolicy(){\n const room=broadcast.code,owner=broadcast.role==='host';\n if(!room||broadcast.callMode||broadcast.monitor||document.getElementById('angel-recording-policy'))return;\n const d=document.createElement('dialog');d.id='angel-recording-policy';d.setAttribute('aria-labelledby','angel-recording-title');\n d.innerHTML='<form method=\"dialog\"><button class=\"pill\">Fermer</button></form><h2 id=\"angel-recording-title\">Autorisations d’enregistrement</h2><p class=\"muted\">Préparation des droits uniquement. Aucun enregistrement ni stockage n’est actif pour cette version.</p><div data-recording-target></div><div data-recording-config></div><p data-recording-message role=\"status\"></p><button type=\"button\" class=\"pill\" data-recording-reload>Actualiser</button>';\n document.body.append(d);d.addEventListener('close',()=>d.remove(),{once:true});d.showModal();\n const targetBox=d.querySelector('[data-recording-target]'),configBox=d.querySelector('[data-recording-config]'),status=d.querySelector('[data-recording-message]');\n let target=null,seq=0,busy=false;\n const current=()=>d.open&&broadcast.code===room&&!broadcast.callMode;\n const msg=(text)=>status.textContent=text;\n const fail=e=>{msg(e.message||'Commande indisponible.');};\n const stateText={pending:'En attente d’acceptation',accepted:'Acceptée — capture non activée',declined:'Refusée',revoked:'Révoquée',ended:'Live terminé'};\n const control=(label,fn)=>{const b=document.createElement('button');b.type='button';b.className='pill';b.textContent=label;b.onclick=fn;return b};\n async function mutate(action,fields){\n   if(busy||!current())return;busy=true;\n   try{await angelRecordingRequest(action,room,fields);if(current()){msg('Modification enregistrée.');await loadPolicy()}}catch(e){if(current())fail(e)}finally{busy=false}\n }\n async function loadPolicy(){\n   const attempt=++seq;configBox.textContent='Chargement…';\n   try{\n    const data=await angelRecordingRequest('policy',room,target?{target}:{});\n    if(!current()||attempt!==seq)return;\n    const grant=data.grant;configBox.replaceChildren();\n    const caption=document.createElement('p');caption.textContent=grant?'État : '+stateText[grant.state]:'Aucun droit d’enregistrement accordé.';configBox.append(caption);\n    if(!data.owner){\n      if(grant){\n        const p=document.createElement('p');p.textContent='Sources demandées : '+grant.sources.map(angelRecordingSourceLabel).join(', ')+'. Audio commun : '+(grant.audio?'oui':'non')+'. Conservation : '+grant.retentionDays+' j. Téléchargement : '+(grant.download?'oui':'non')+'. Partage : '+(grant.share?'oui':'non')+'.';configBox.append(p);\n        if(grant.state==='pending'){configBox.append(control('Accepter les droits',()=>void mutate('accept',{revision:grant.revision})),control('Refuser',()=>void mutate('decline',{revision:grant.revision})))}\n        const available=document.createElement('p');available.textContent='Sources actuellement accessibles : '+data.allowedSources.map(angelRecordingSourceLabel).join(', ');configBox.append(available);\n      }\n      return;\n    }\n    if(!target)return;\n    const form=document.createElement('form');form.innerHTML='<fieldset><legend>Sources accessibles à cette personne</legend><div data-source-list></div></fieldset><label>Mode<select name=\"mode\"><option value=\"personal\">Vue personnelle</option><option value=\"program\">Programme public</option><option value=\"selected\">Caméras sélectionnées</option><option value=\"separate\">Rushes multicaméra séparés</option></select></label><label><input type=\"checkbox\" name=\"audio\"> Piste audio commune autorisée</label><label><input type=\"checkbox\" name=\"download\"> Téléchargement autorisé</label><label><input type=\"checkbox\" name=\"share\"> Partage autorisé</label><label>Conservation prévue<select name=\"retention\"><option value=\"1\">24 heures</option><option value=\"7\">7 jours</option><option value=\"30\">30 jours</option><option value=\"90\">90 jours</option></select></label><button class=\"solid\" type=\"submit\">Accorder les droits</button>';\n    const listing=form.querySelector('[data-source-list]'),initial=grant?.sources||[];\n    for(const source of ['program','cam1','cam2','cam3','cam4']){\n      const label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.name='source';check.value=source;check.disabled=!data.allowedSources.includes(source);check.checked=!check.disabled&&initial.includes(source);label.append(check,document.createTextNode(' '+angelRecordingSourceLabel(source)+(check.disabled?' — indisponible':'')));listing.append(label);\n    }\n    form.elements.mode.value=grant?.mode||'personal';form.elements.audio.checked=Boolean(grant?.audio);form.elements.download.checked=Boolean(grant?.download);form.elements.share.checked=Boolean(grant?.share);form.elements.retention.value=String(grant?.retentionDays||7);\n    form.onsubmit=e=>{e.preventDefault();const sources=Array.from(form.querySelectorAll('input[name=source]:checked:not(:disabled)')).map(c=>c.value);if(!sources.length){msg('Choisis une source autorisée.');return}void mutate('grant',{target,revision:grant?.revision||0,sources,mode:form.elements.mode.value,audio:form.elements.audio.checked,download:form.elements.download.checked,share:form.elements.share.checked,retentionDays:Number(form.elements.retention.value)})};\n    configBox.append(form);\n    if(grant&&['pending','accepted','declined'].includes(grant.state))configBox.append(control('Révoquer les droits',()=>void mutate('revoke',{target,revision:grant.revision})));\n    if(grant?.state==='pending'&&targetBox.querySelector('select')?.selectedIndex===0)configBox.append(control('Accepter mes droits',()=>void mutate('accept',{revision:grant.revision})));\n    if(targetBox.querySelector('select')?.selectedIndex===0){const note=document.createElement('p');note.textContent='Rushes séparés : caméras synchronisées et piste audio commune indépendante des micros de chaque caméra. Le montage final destiné aux étudiants reste indépendant des rushes. Capture, montage et suppression à venir.';configBox.append(note)}\n   }catch(e){if(current()&&attempt===seq){configBox.replaceChildren();fail(e)}}\n }\n async function refresh(){\n   if(!current())return;\n   if(!owner){await loadPolicy();return}\n   try{const data=await angelRecordingRequest('list',room);if(!current())return;\n    const select=document.createElement('select');select.setAttribute('aria-label','Choisir une personne');\n    for(const p of data.participants){const opt=document.createElement('option');opt.value=p.account;opt.textContent=p.name;select.append(opt)}\n    if(target&&data.participants.some(p=>p.account===target))select.value=target;\n    target=select.value;select.onchange=()=>{if(busy){select.value=target;return}target=select.value;void loadPolicy()};\n    targetBox.replaceChildren(select);await loadPolicy();\n   }catch(e){if(current())fail(e)}\n }\n d.querySelector('[data-recording-reload]').onclick=()=>{if(!busy)void refresh()};\n void refresh();\n}\n$('screen').addEventListener('click',e=>{if(e.target.closest('[data-recording-policy]'))angelOpenRecordingPolicy()});\n";
  replaceOnce("function liveSessionActivityButtons(){",client+"\nfunction liveSessionActivityButtons(){");
  replaceOnce("aria-haspopup=\"dialog\"')).join('');\n}\nfunction angelReportValue", "aria-haspopup=\"dialog\"')).join('')+(!broadcast.callMode?'<button type=\"button\" class=\"pill\" data-recording-policy aria-label=\"Autorisations d’enregistrement\" title=\"Autorisations d’enregistrement\">REC</button>':'');\n}\nfunction angelReportValue");
  replaceOnce("</head>",'<style>#angel-recording-policy{width:min(94vw,620px);max-height:85dvh;overflow:auto;background:#141821;color:#f8ead3;border:1px solid #bd995a;border-radius:16px}#angel-recording-policy h2{color:#efc778}#angel-recording-policy fieldset{margin:.75rem 0;border:1px solid #5b4b32;border-radius:10px;padding:12px}#angel-recording-policy label{display:block;margin:.5rem 0}#angel-recording-policy select{max-width:100%}</style><meta id="catv-angel-multi-recording-v1-4-1" content="1.4.1"></head>');
})();
