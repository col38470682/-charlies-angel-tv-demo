const studioKey = /^[a-f0-9-]{36}$/;
const studioNumber = number => Number.isInteger(number) && number >= 1 && number <= 4;
const studioRights = ['preview','mix','mic','video','requests','devices','chat'];
const studioTTL = 4 * 60 * 60 * 1000;

async function studioRow(db, id, time) {
  return db.prepare(`
    SELECT s.*, l.host_id AS live_owner,l.started,l.ended,l.expires_at
    FROM studios s LEFT JOIN private_lives l ON l.room=s.live
    WHERE s.id=? AND s.closed=0 AND
      ((s.live IS NULL AND s.created>?) OR (l.ended=0 AND l.expires_at>?))
  `).bind(id,time-studioTTL,time).first();
}

async function studioProvider(config, room, method, body) {
  const now = Math.floor(Date.now()/1000);
  const token = await signLiveToken(config,{iss:config.key,nbf:now-5,exp:now+30,video:{roomAdmin:true,room}});
  const response = await fetch('https://'+new URL(config.url).host+'/twirp/livekit.RoomService/'+method,{
    method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify({room,...body}),signal:AbortSignal.timeout(6000)
  });
  if (response.status===404) return null;
  if (!response.ok) throw Error('LiveKit '+method);
  return response.json();
}

async function studioJoin(config, room, identity, publisher=false, audio=false) {
  const now = Math.floor(Date.now()/1000);
  const video = {room,roomJoin:true,canPublish:publisher,canSubscribe:!publisher,canPublishData:false};
  if (publisher) video.canPublishSources = audio ? ['camera','microphone'] : ['camera'];
  return {server:config.url,token:await signLiveToken(config,{iss:config.key,sub:identity,nbf:now-5,exp:now+20,video})};
}

function studioPublic(camera) {
  return camera.classification!=='adult' && camera.video===1;
}

async function studioViewer(db, studio, account, time) {
  if (!studio.live || !studio.started || studio.ended || studio.expires_at<=time || account===studio.owner) return false;
  return Boolean(await db.prepare(`
    SELECT 1 FROM private_lives l JOIN live_invitations i ON i.room=l.room
    WHERE l.room=?1 AND i.account_id=?2 AND i.state='joined' AND i.revoked=0
      AND i.admission_until>?3
      AND NOT ${contactPairView('blocked_contact_pairs','?2','l.host_id')}
      AND (l.public_capacity IS NULL OR ${liveAudienceAccess})
  `).bind(studio.live,account,time).first());
}

async function studioRevoke(db, config, channel, account) {
  await studioProvider(config,channel,'RemoveParticipant',{identity:'viewer:'+account,
    revoke_token_ts:String(Math.floor(Date.now()/1000)+1)});
  await db.prepare('DELETE FROM studio_access WHERE channel=? AND account=?').bind(channel,account).run();
}

async function studioRecheck(db, config, studio, camera) {
  const {results} = await db.prepare(`
    SELECT a.account FROM studio_access a
    LEFT JOIN studio_requests r ON r.studio=? AND r.number=? AND r.viewer=a.account
    WHERE a.channel=? AND (?=0 OR (?=0 AND ?<>'inset' AND (?<>'request' OR COALESCE(r.status,'')<>'allowed')))
  `).bind(studio.id,camera.number,camera.channel,Number(studioPublic(camera)),
    Number(studio.program===camera.number),camera.mode,camera.mode).all();
  await Promise.all(results.map(({account})=>studioRevoke(db,config,camera.channel,account)));
}

async function studioAudit(db,id,actor,action,number,time) {
  await db.prepare('INSERT INTO studio_log(studio,actor,action,number,changed) VALUES(?,?,?,?,?)')
    .bind(id,actor,action,number??null,time).run();
}

async function studioClose(db, config, id) {
  await db.prepare('UPDATE studios SET closed=1 WHERE id=?').bind(id).run();
  const {results} = await db.prepare('SELECT channel,device FROM studio_cameras WHERE studio=?').bind(id).all();
  await Promise.allSettled(results.map(async camera => {
    const now=Math.floor(Date.now()/1000);
    const token=await signLiveToken(config,{iss:config.key,nbf:now-5,exp:now+30,video:{roomCreate:true}});
    await fetch('https://'+new URL(config.url).host+'/twirp/livekit.RoomService/DeleteRoom',{
      method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:JSON.stringify({room:camera.channel}),signal:AbortSignal.timeout(5000)
    });
  }));
}

async function studioControl(db,config,studio,camera,input) {
  const local=studio.local_camera && camera.number===1;
  const room=local && input.action==='mic-cut' ? studio.live : camera.channel;
  if (!room) return;
  const identity=local && input.action==='mic-cut' ? studio.owner : 'camera';
  const participant=await studioProvider(config,room,'GetParticipant',{identity});
  const source=input.action==='mic-cut' ? 2 : 1;
  const track=participant?.tracks?.find(item=>[source,source===2?'MICROPHONE':'CAMERA'].includes(item.source));
  if (track) await studioProvider(config,room,'MutePublishedTrack',{identity,track_sid:track.sid,muted:true});
}

async function studioAPI(request,env,url,account) {
  if (request.method!=='POST') return json({error:'Méthode invalide.'},405);
  if (request.headers.get('origin')!==url.origin) return json({error:'Origine invalide.'},403);
  const input=await readMessageInput(request);
  if (!input || typeof input.action!=='string') return json({error:'Commande invalide.'},400);
  const {action,number}=input;
  const db=env.DB;
  const time=Date.now();
  const {config}=liveConfiguration(env);
  const denied=()=>json({error:'Accès à la régie ou à cette caméra refusé.'},403);
  const expired=()=>json({error:'Code expiré ou régie fermée.'},410);
  if (!config) return json({error:'Service vidéo indisponible.'},503);

  if (action==='list') {
    const {results}=await db.prepare(`
      SELECT s.id,s.owner,s.live,t.invitation,t.expires,t.device FROM studios s LEFT JOIN studio_team t ON t.studio=s.id AND t.account=?1
      LEFT JOIN private_lives l ON l.room=s.live
      WHERE s.closed=0 AND (s.owner=?1 OR t.account=?1)
        AND ((s.live IS NULL AND s.created>?2) OR (l.ended=0 AND l.expires_at>?3))
      ORDER BY s.created DESC LIMIT 16
    `).bind(account,time-studioTTL,time).all();
    return json({items:results.map(({id,owner,live,invitation,expires,device})=>({
      id,owner:owner===account,live:!!live,activated:owner===account||Boolean(device&&device===input.device),
      invitation:expires>time&&!device?invitation:null,
      claimed:Boolean(device&&device!==input.device)
    }))});
  }

  if (action==='create') {
    const id=crypto.randomUUID();
    const local=input.local!==false;
    await db.batch([
      db.prepare('INSERT INTO studios(id,owner,created,local_camera,primary_camera,program) VALUES(?,?,?,?,?,?)').bind(id,account,time,Number(local),Number(local),Number(local)),
      ...(local?[db.prepare("INSERT INTO studio_cameras(studio,number,channel,audio,device) VALUES(?,1,?,1,'local')")
        .bind(id,'studio-'+crypto.randomUUID())]:[])
    ]);
    return json({id});
  }

  if (action==='claim') {
    if (!studioKey.test(input.code??'') || !studioKey.test(input.device??'')) return expired();
    const camera=await db.prepare('SELECT * FROM studio_cameras WHERE invitation=?').bind(input.code).first();
    if (!camera) return expired();
    const studio=await studioRow(db,camera.studio,time);
    if (!studio || studio.owner!==account) return denied();
    const claimed=await db.prepare(`
      UPDATE studio_cameras SET device=?1 WHERE invitation=?2 AND (device=?1 OR (device IS NULL AND expires>?3))
    `).bind(input.device,input.code,time).run();
    if (!claimed.meta.changes) return expired();
    return json({id:studio.id,number:camera.number,...await studioJoin(config,camera.channel,'camera',true,true)});
  }

  let id=input.id;
  if (action==='viewer-state') {
    const match=await db.prepare('SELECT id FROM studios WHERE live=? AND closed=0').bind(String(input.live??'')).first();
    if (!match) return json({id:null,cameras:[]});
    id=match.id;
  }
  if (!studioKey.test(id??'')) return denied();
  const studio=await studioRow(db,id,time);
  if (!studio) return action==='viewer-state'?json({id:null,cameras:[]}):expired();
  const camera=studioNumber(number)?await db.prepare('SELECT * FROM studio_cameras WHERE studio=? AND number=?').bind(id,number).first():null;
  const owner=studio.owner===account;
  if (action==='team-claim') {
    if (owner || !studioKey.test(input.device??'') || typeof input.code!=='string') return denied();
    const joined=await db.prepare(`
      UPDATE studio_team SET device=?1,invitation=NULL,expires=0
      WHERE studio=?2 AND account=?3 AND invitation=?4 AND device IS NULL AND expires>?5
    `).bind(input.device,id,account,input.code.trim().toUpperCase(),time).run();
    if (!joined.meta.changes) return expired();
    await studioAudit(db,id,account,action,null,time);
    return json({ok:true});
  }
  const member=owner?null:await db.prepare('SELECT rights FROM studio_team WHERE studio=? AND account=? AND device=?')
    .bind(id,account,String(input.device??'')).first();
  const rights=member?JSON.parse(member.rights):{};
  const can=(right,n)=>owner || rights[right]?.includes(n) || rights[right]?.includes(0);

  if (action==='device-state') {
    if (!owner || !camera?.device || camera.device!==input.device) return denied();
    return json({video:camera.video===1,audio:camera.audio===1,prompt:camera.prompt});
  }

  if (action==='viewer-state' || action==='viewer-request' || action==='viewer-join') {
    const monitor=input.monitor===true&&owner&&studioKey.test(input.device??'')&&studio.live&&studio.started;
    if ((!monitor&&!await studioViewer(db,studio,account,time))||(monitor&&action==='viewer-request')) return action==='viewer-state'?json({id:null,cameras:[]}):denied();
    if (action==='viewer-state') {
      const {results}=await db.prepare(`
        SELECT c.*,r.status FROM studio_cameras c LEFT JOIN studio_requests r
        ON r.studio=c.studio AND r.number=c.number AND r.viewer=?
        WHERE c.studio=? AND c.device IS NOT NULL ORDER BY c.number
      `).bind(account,id).all();
      return json({id,program:studio.program,cameras:results.filter(c=>studioPublic(c))
        .filter(c=>c.number===studio.program || (c.mode==='inset'||(!monitor&&c.mode==='request')))
        .map(c=>({number:c.number,mode:c.mode,status:c.status,warning:c.warning,classification:c.classification,audio:c.audio}))});
    }
    if (!camera || !camera.device || !studioPublic(camera)) return denied();
    if (action==='viewer-join' && (camera.classification==='sensitive'||camera.warning) && input.ack!==true) return denied();
    const row=await db.prepare('SELECT status FROM studio_requests WHERE studio=? AND number=? AND viewer=?').bind(id,number,account).first();
    if (action==='viewer-request') {
      if (camera.mode!=='request' || number===studio.primary_camera) return denied();
      await db.prepare("INSERT OR IGNORE INTO studio_requests VALUES(?,?,?,'pending',?)").bind(id,number,account,time).run();
      return json({ok:true});
    }
    if (studio.program!==number && camera.mode!=='inset' && (monitor||camera.mode!=='request'||row?.status!=='allowed')) return denied();
    const subscriber=monitor?account+':'+input.device:account;
    await db.prepare('INSERT OR IGNORE INTO studio_access VALUES(?,?)').bind(camera.channel,subscriber).run();
    const current=await studioRow(db,id,time);
    const latest=await db.prepare('SELECT * FROM studio_cameras WHERE studio=? AND number=?').bind(id,number).first();
    const grant=await db.prepare('SELECT status FROM studio_requests WHERE studio=? AND number=? AND viewer=?').bind(id,number,account).first();
    if (!current || !latest || latest.channel!==camera.channel || !studioPublic(latest) ||
      ((latest.classification==='sensitive'||latest.warning)&&input.ack!==true) ||
      (current.program!==number && latest.mode!=='inset' && (monitor||latest.mode!=='request'||grant?.status!=='allowed'))) return denied();
    return json(await studioJoin(config,camera.channel,'viewer:'+subscriber));
  }

  if (!owner && !member) return denied();
  if (action==='bind') {
    if (!owner || typeof input.live!=='string') return denied();
    const live=await db.prepare(`
      SELECT 1 FROM private_lives WHERE room=? AND host_id=? AND ended=0 AND expires_at>?
        AND json_extract(interaction_options,'$.call') IS NULL
        AND COALESCE(json_extract(interaction_options,'$.audioOnly'),0)=0
    `).bind(input.live,account,time).first();
    if (!live || (studio.live && studio.live!==input.live)) return denied();
    if (Boolean(studio.local_camera)!==input.local) return json({error:'Le mode caméra de l’hôte doit correspondre à la préparation de la régie.'},409);
    const bound=await db.prepare('UPDATE studios SET live=? WHERE id=? AND (live IS NULL OR live=?)').bind(input.live,id,input.live).run();
    return bound.meta.changes?json({ok:true}):json({error:'Cette régie est déjà liée à un autre direct.'},409);
  }
  if (action==='close') {
    if (!owner) return denied();
    await studioClose(db,config,id);
    return json({ok:true});
  }
  if (action==='state') {
    const [cams,requests,team,log]=await db.batch([
      db.prepare('SELECT * FROM studio_cameras WHERE studio=? ORDER BY number').bind(id),
      db.prepare(`SELECT r.number,r.viewer,r.status,COALESCE(p.name,'Spectateur') AS name
        FROM studio_requests r LEFT JOIN profiles p ON p.account_id=r.viewer
        WHERE r.studio=? AND r.status IN ('pending','allowed') ORDER BY r.changed DESC LIMIT 60`).bind(id),
      db.prepare(`SELECT t.account,t.rights,t.expires,t.device IS NOT NULL AS accepted,COALESCE(p.name,'Co-hôte') AS name
        FROM studio_team t LEFT JOIN profiles p ON p.account_id=t.account WHERE t.studio=?`).bind(id),
      db.prepare(`SELECT l.action,l.number,l.changed,COALESCE(p.name,'Équipe') AS name
        FROM studio_log l LEFT JOIN profiles p ON p.account_id=l.actor WHERE l.studio=? ORDER BY l.id DESC LIMIT 25`).bind(id)
    ]);
    return json({id,owner,rights,live:studio.live,started:!!studio.started,local:!!studio.local_camera,program:studio.program,primary:studio.primary_camera,
      cameras:cams.results.map(({channel,studio:_,device,invitation,...c})=>({...c,connected:!!device,
        canPreview:can('preview',c.number),invitation:!device&&c.expires>time&&can('devices',c.number)?invitation:null})),
      requests:requests.results.filter(r=>can('requests',r.number)), team:owner?team.results:[],log:owner?log.results:[]});
  }
  if (action==='host-camera' && owner && studio.live && studio.local_camera && camera?.number===1) {
    return json(await studioJoin(config,camera.channel,'camera',true,false));
  }
  if (action==='preview' && camera?.device && can('preview',number)) return json(await studioJoin(config,camera.channel,'team:'+account+':'+String(input.device??'').slice(0,36)));
  if (['team-set','team-remove','team-invite-again'].includes(action)) {
    if (!owner) return denied();
    const contact=action==='team-set'&&await db.prepare(`
      SELECT s.contact_id AS account FROM saved_contacts s JOIN message_contacts c ON c.account_id=s.contact_id
      WHERE s.owner_id=? AND c.code=? AND NOT ${contactPairView('blocked_contact_pairs','s.owner_id','s.contact_id')}
    `).bind(account,String(input.contact??'')).first();
    if (action==='team-set'&&!contact) return json({error:'Code de contact enregistré introuvable.'},404);
    const teammate=contact?.account??String(input.member??'');
    if (action==='team-remove' || action==='team-invite-again') {
      if(action==='team-remove') await db.prepare('DELETE FROM studio_team WHERE studio=? AND account=?').bind(id,teammate).run();
      else {
        const code=crypto.randomUUID().replaceAll('-','').slice(0,12).toUpperCase();
        const reset=await db.prepare('UPDATE studio_team SET invitation=?,expires=?,device=NULL WHERE studio=? AND account=?')
          .bind(code,time+600000,id,teammate).run();
        if(!reset.meta.changes) return denied();
      }
      const {results}=await db.prepare('SELECT channel FROM studio_cameras WHERE studio=? AND device IS NOT NULL').bind(id).all();
      await Promise.all(results.map(async ({channel})=>{
        const participants=await studioProvider(config,channel,'ListParticipants',{});
        await Promise.all((participants?.participants??[]).filter(p=>p.identity.startsWith('team:'+teammate+':'))
          .map(p=>studioProvider(config,channel,'RemoveParticipant',{identity:p.identity})));
      }));
    } else {
      const old=await db.prepare('SELECT rights,device FROM studio_team WHERE studio=? AND account=?').bind(id,teammate).first();
      const valid=Object.fromEntries(studioRights.map(right=>[right,[...new Set(Array.isArray(input.rights?.[right])?
        input.rights[right].filter(n=>n===0||studioNumber(n)):[])]]));
      const code=crypto.randomUUID().replaceAll('-','').slice(0,12).toUpperCase();
      await db.prepare(`INSERT INTO studio_team(studio,account,rights,invitation,expires) VALUES(?,?,?,?,?)
        ON CONFLICT(studio,account) DO UPDATE SET rights=excluded.rights,
          invitation=CASE WHEN studio_team.device IS NULL THEN excluded.invitation ELSE NULL END,
          expires=CASE WHEN studio_team.device IS NULL THEN excluded.expires ELSE 0 END
      `).bind(id,teammate,JSON.stringify(valid),code,time+600000).run();
      if(old?.device) {
        const past=JSON.parse(old.rights).preview??[];
        const {results}=await db.prepare('SELECT channel,number FROM studio_cameras WHERE studio=? AND device IS NOT NULL').bind(id).all();
        await Promise.all(results.filter(c=>(past.includes(0)||past.includes(c.number))&&!valid.preview.includes(0)&&!valid.preview.includes(c.number))
          .map(c=>studioProvider(config,c.channel,'RemoveParticipant',{identity:'team:'+teammate+':'+old.device})));
      }
    }
  } else if (action==='add') {
    if (!studioNumber(number)||!can('devices',number)||(studio.local_camera&&number===1)) return denied();
    const changed=await db.prepare(`
      INSERT INTO studio_cameras(studio,number,channel,invitation,expires) VALUES(?,?,?,?,?)
      ON CONFLICT(studio,number) DO UPDATE SET invitation=excluded.invitation,expires=excluded.expires
      WHERE studio_cameras.device IS NULL AND ?=0
    `).bind(id,number,'studio-'+crypto.randomUUID(),crypto.randomUUID(),time+300000,Number(input.fresh===true)).run();
    if (!changed.meta.changes) return json({error:'Cet emplacement est déjà utilisé.'},409);
  } else if (action==='chat-list') {
    if (!studio.started||!can('chat',0)) return denied();
    const {results}=await db.prepare("SELECT id,body FROM live_interactions WHERE room=? AND kind='comment' ORDER BY created_at DESC LIMIT 30").bind(studio.live).all();
    return json({comments:results});
  } else if (action==='chat-delete') {
    if (!studio.started||!can('chat',0)) return denied();
    await db.prepare("DELETE FROM live_interactions WHERE room=? AND id=? AND kind='comment'").bind(studio.live,String(input.comment??'')).run();
  } else {
    if (!camera) return denied();
    const local=studio.local_camera&&number===1;
    if (action==='settings') {
      if ((!owner&&(!can('mix',number)||input.classification!==camera.classification||Number(input.warning===true)!==camera.warning)) || !['public','sensitive','adult'].includes(input.classification) || !['private','inset','request'].includes(input.mode)) return denied();
      const reset=studio.program===number&&input.classification==='adult';
      await db.batch([
        db.prepare('UPDATE studio_cameras SET classification=?,warning=?,mode=? WHERE studio=? AND number=?')
          .bind(input.classification,Number(input.warning===true),input.mode,id,number),
        ...(reset?[db.prepare('UPDATE studios SET program=0 WHERE id=?').bind(id)]:[])
      ]);
      const stricter=(input.classification==='sensitive'&&camera.classification!=='sensitive')||(input.warning===true&&!camera.warning);
      await studioRecheck(db,config,{...studio,program:reset?0:studio.program},
        {...camera,classification:input.classification,mode:input.mode,...(stricter?{video:0}:{})});
    } else if (action==='primary') {
      if (!owner || (!local&&!camera.device)) return denied();
      await db.prepare('UPDATE studios SET primary_camera=? WHERE id=?').bind(number,id).run();
    } else if (action==='program' || action==='program-remove') {
      if (!can('mix',number)) return denied();
      if (action==='program-remove' && studio.program!==number) return denied();
      if (action==='program' && (!camera.video || (!local&&(!camera.device||!studioPublic(camera))))) return denied();
      const next=action==='program'?number:0;
      const change=await db.prepare('UPDATE studios SET program=? WHERE id=? AND program=?').bind(next,id,studio.program).run();
      if (!change.meta.changes) return json({error:'L’angle a changé. Réessaie.'},409);
      if (studio.program!==next) {
        const old=await db.prepare('SELECT * FROM studio_cameras WHERE studio=? AND number=?').bind(id,studio.program).first();
        if (old) await studioRecheck(db,config,{...studio,program:next},old);
      }
    } else if (['video-cut','mic-cut','video-ask','mic-ask'].includes(action)) {
      const permission=action.startsWith('video')?'video':'mic';
      if (!can(permission,number)) return denied();
      if (action.endsWith('cut')) {
        await db.prepare('UPDATE studio_cameras SET '+(permission==='video'?'video':'audio')+'=0,prompt=NULL WHERE studio=? AND number=?').bind(id,number).run();
        if (permission==='video'&&studio.program===number) {
          const fallback=await db.prepare("SELECT number FROM studio_cameras WHERE studio=? AND number=? AND number<>? AND video=1 AND classification<>'adult' AND (device IS NOT NULL OR (?=1 AND number=1))")
            .bind(id,studio.primary_camera,number,studio.local_camera).first();
          await db.prepare('UPDATE studios SET program=? WHERE id=? AND program=?').bind(fallback?.number??0,id,number).run();
        }
        await studioControl(db,config,studio,camera,input);
        if (permission==='video') await studioRecheck(db,config,{...studio,program:0},{...camera,video:0});
      } else {
        await db.prepare('UPDATE studio_cameras SET prompt=? WHERE studio=? AND number=?').bind(permission,id,number).run();
      }
    } else if (action==='device-remove') {
      if (!can('devices',number)||local||studio.primary_camera===number) return denied();
      const [removed]=await db.batch([
        db.prepare(`DELETE FROM studio_cameras WHERE studio=?1 AND number=?2 AND channel=?3
          AND EXISTS (SELECT 1 FROM studios WHERE id=?1 AND primary_camera<>?2 AND NOT (local_camera=1 AND ?2=1))`)
          .bind(id,number,camera.channel),
        db.prepare(`DELETE FROM studio_requests WHERE studio=?1 AND number=?2
          AND NOT EXISTS(SELECT 1 FROM studio_cameras WHERE studio=?1 AND number=?2)`).bind(id,number),
        db.prepare(`UPDATE studios SET program=COALESCE(
           (SELECT number FROM studio_cameras WHERE studio=?1 AND number=studios.primary_camera
            AND device IS NOT NULL AND video=1 AND classification<>'adult'),0)
          WHERE id=?1 AND program=?2 AND NOT EXISTS(SELECT 1 FROM studio_cameras WHERE studio=?1 AND number=?2)`).bind(id,number)
      ]);
      if(!removed.meta.changes)return json({error:'Cette caméra a changé ou est devenue principale.'},409);
      await studioProvider(config,camera.channel,'RemoveParticipant',{identity:'camera'});
      await studioRecheck(db,config,{...studio,program:0},{...camera,video:0});
    } else if (action==='decide') {
      if (!can('requests',number)||!['allowed','ignored','revoked'].includes(input.decision)) return denied();
      if (input.decision==='allowed'&&(!studioPublic(camera)||camera.mode!=='request'||number===studio.primary_camera)) return denied();
      const viewer=String(input.viewer??'');
      const update=await db.prepare(`UPDATE studio_requests SET status=?,changed=? WHERE studio=? AND number=? AND viewer=?
        AND status IN ('pending','allowed')`).bind(input.decision,time,id,number,viewer).run();
      if (!update.meta.changes) return json({error:'Demande déjà traitée.'},409);
      if (input.decision!=='allowed') await studioRecheck(db,config,studio,camera);
    } else return denied();
  }
  await studioAudit(db,id,account,action,number,time);
  return json({ok:true});
}

async function studioConfirm(request, env, url, account) {
  if (request.method!=='POST' || request.headers.get('origin')!==url.origin) return json({error:'Commande invalide.'},403);
  const input=await readMessageInput(request);
  const db=env.DB;
  const studio=studioKey.test(input?.id??'')&&await studioRow(db,input.id,Date.now());
  if (!studio || studio.owner!==account || !studioNumber(input.number)) return json({error:'Accès refusé.'},403);
  const source=input.source==='mic'?'audio':input.source==='video'?'video':null;
  if (!source) return json({error:'Source invalide.'},400);
  const result=await db.prepare("UPDATE studio_cameras SET "+source+"=1,prompt=NULL WHERE studio=? AND number=? AND (device=? OR (device='local' AND number=1 AND ?=1))")
    .bind(studio.id,input.number,String(input.device??''),Number(studio.local_camera&&input.local===true)).run();
  return result.meta.changes?json({ok:true}):json({error:'Caméra introuvable.'},404);
}
