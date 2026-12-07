async function statusMutes(request,db,url,account){
  if(request.method==='GET'){
    const {results}=await db.prepare('SELECT author_id FROM status_mutes WHERE account_id=?').bind(account).all();
    return json({authors:results.map(row=>row.author_id)});
  }
  if(request.method!=='POST')return json({error:'Méthode non autorisée.'},405);
  const input=await privacyInput(request,url);
  if(input?.action==='restore'){
    await db.prepare('DELETE FROM status_mutes WHERE account_id=?').bind(account).run();
  }else if(input?.action==='mute'&&typeof input.author==='string'&&input.author.length>0&&input.author.length<=200&&input.author!==account){
    await db.prepare('INSERT INTO status_mutes VALUES (?,?) ON CONFLICT DO NOTHING').bind(account,input.author).run();
  }else return json({error:'Réglage invalide.'},400);
  const {results}=await db.prepare('SELECT author_id FROM status_mutes WHERE account_id=?').bind(account).all();
  return json({authors:results.map(row=>row.author_id)});
}
function visibleStatusRows(db,account,cutoff,author,statusId) {
  return db.prepare(`
      WITH visible AS (
        SELECT s.*, coalesce(p.name,'Membre') AS name, ap.mode,
          EXISTS(SELECT 1 FROM account_follows WHERE follower_id=?1 AND followed_id=s.account_id) AS follower,
          EXISTS(SELECT 1 FROM account_follows WHERE follower_id=s.account_id AND followed_id=?1) AS following
        FROM statuses s LEFT JOIN profiles p ON p.account_id=s.account_id
        LEFT JOIN account_privacy ap ON ap.account_id=s.account_id
        WHERE s.created_at>?2 AND (?3 IS NULL OR s.account_id=?3) AND (?4 IS NULL OR s.id=?4)
      )
      SELECT id,account_id,body,name,created_at,media_type,permissions,COALESCE(starter_sound_id,sound_source_id) AS sound_source_id FROM visible
      WHERE account_id=?1 OR (
        (?3 IS NOT NULL OR ?4 IS NOT NULL OR (
          follower AND following AND NOT EXISTS(
            SELECT 1 FROM status_mutes m WHERE m.account_id=?1 AND m.author_id=visible.account_id
          )
        ))
        AND (coalesce(mode,'public')='public' OR follower)
        AND (audience='public' OR (audience='followers' AND follower) OR (audience='following' AND following))
      )
      ORDER BY account_id=?1 DESC,created_at DESC LIMIT 200
  `).bind(account,cutoff,author,statusId).all();
}

async function visibleSafetyStatus(db,account,statusId) {
  const {results}=await visibleStatusRows(db,account,Date.now()-86400000,null,statusId);
  return results[0];
}

async function statuses(request, db, url, account, bucket, statusId, action) {
  const now = Date.now();
  const day = 86400000;
  if (request.method === 'GET' || statusId) {
    const author = url.searchParams.get('author');
    const {results}=await visibleStatusRows(db,account,now-day,author,statusId);
    if(statusId&&!results.length)return json({error:'Statut indisponible.'},404);
    if(action==='sound'||action==='sound-info'){
      if(request.method!=='GET')return json({error:'Méthode non autorisée.'},405);
      const sourceId=results[0].sound_source_id;
      const starter=starterTrackFor(sourceId);
      if(starter)return action==='sound-info'?json({source:starterSoundCitation(starter)}):starterSoundMedia(request,starter);
      const source=sourceId?await publicationAccess(db,sourceId,account):null;
      if(!reusablePublicationSound(source))return new Response(null,{status:404});
      return action==='sound-info'?json({source:publicationSoundCitation(source)}):
        storedMedia(request,bucket,source.account_id+'/'+sourceId,source.media_type);
    }
    if(action==='media'){
      const row=results[0];
      if(request.method!=='GET')return json({error:'Méthode non autorisée.'},405);
      return row.media_type ? storedMedia(request,bucket,'statuses/'+row.id,row.media_type) : new Response(null,{status:404});
    }
    if(action==='interactions')return statusInteractions(request,db,url,account,results[0],now);
    if(statusId&&(request.method!=='GET'||!(results[0].permissions&4)))return json({error:'Statut indisponible.'},404);
    return json({items:results.map(row=>({
      id:row.id, author:row.account_id, name:row.name, body:row.media_type?'':row.body, mediaType:row.media_type,
      permissions:row.permissions, own:row.account_id===account, expires:row.created_at+day, hasSound:Boolean(row.sound_source_id)
    }))});
  }
  if (request.method !== 'POST') return json({error:'Méthode non autorisée.'},405);
  if(request.headers.get('origin')!==url.origin)return json({error:'Origine refusée.'},403);
  const type=request.headers.get('content-type');
  const isMedia=mediaTypes.has(type)||['audio/mp4','audio/webm','audio/mpeg','audio/wav','audio/x-wav'].includes(type);
  const input=isMedia?{body:'Média',audience:request.headers.get('x-status-audience'),permissions:Number(request.headers.get('x-status-permissions')??0)}:await privacyInput(request,url);
  const body = typeof input?.body === 'string' ? input.body.trim() : '';
  if (!body || body.length>500 || !privacyAudiences.includes(input?.audience)) return json({error:'Statut ou audience invalide.'},400);
  const permissions=input.permissions??0;
  if(!Number.isInteger(permissions)||permissions<0||permissions>7)return json({error:'Permissions invalides.'},400);
  const soundId=(isMedia?request.headers.get('x-sound-source'):input?.soundSource)??null;
  const starter=starterTrackFor(soundId);
  if(soundId!==null){
    if(typeof soundId!=='string'||(!starter&&!publicationId.test(soundId))||(isMedia&&type.startsWith('audio/'))){
      return json({error:'Le son peut accompagner un statut texte, photo ou vidéo.'},400);
    }
    if(!starter&&!reusablePublicationSound(await publicationAccess(db,soundId,account))){
      return json({error:'Ce son n’est plus disponible pour la réutilisation.'},403);
    }
  }
  const id=crypto.randomUUID();
  if(isMedia){
    const blob=await readPublicationMedia(request,type);
    if(blob instanceof Response)return blob;
    await bucket.put('statuses/'+id,blob,{httpMetadata:{contentType:type}});
  }
  try{
    await db.prepare('INSERT INTO statuses (id,account_id,body,audience,created_at,media_type,permissions,sound_source_id,starter_sound_id) VALUES (?,?,?,?,?,?,?,?,?)')
      .bind(id,account,body,input.audience,now,isMedia?type:null,input.audience==='only_me'?0:permissions,starter?null:soundId,starter?.id??null).run();
  }catch(error){
    if(isMedia)await bucket.delete('statuses/'+id);
    throw error;
  }
  return json({ok:true},201);
}

async function statusInteractions(request,db,url,account,row,now){
  if(request.method==='POST'){
    const input=await privacyInput(request,url);
    if(input?.action==='like'&&(row.permissions&1)&&typeof input.value==='boolean'){
      const sql=input.value?'INSERT INTO status_likes VALUES (?,?) ON CONFLICT DO NOTHING':'DELETE FROM status_likes WHERE status_id=? AND account_id=?';
      await db.prepare(sql).bind(row.id,account).run();
    }else if(input?.action==='reaction'&&(row.permissions&1)&&['love','applause',null].includes(input.value)){
      if(input.value===null)await db.prepare('DELETE FROM status_reactions WHERE status_id=? AND account_id=?').bind(row.id,account).run();
      else await db.prepare('INSERT INTO status_reactions VALUES (?,?,?) ON CONFLICT(status_id,account_id) DO UPDATE SET reaction=excluded.reaction').bind(row.id,account,input.value).run();
    }else if(input?.action==='report'&&row.account_id!==account&&typeof input.reason==='string'&&input.reason.trim().length>0&&input.reason.trim().length<=300){
      await db.prepare('INSERT INTO status_reports VALUES (?,?,?,?) ON CONFLICT DO NOTHING')
        .bind(row.id,account,input.reason.trim(),now).run();
      return json({ok:true});
    }else if(input?.action==='comment'&&(row.permissions&2)&&typeof input.body==='string'&&input.body.trim().length>0&&input.body.trim().length<=300){
      await db.prepare('INSERT INTO status_comments VALUES (?,?,?,?,?)').bind(crypto.randomUUID(),row.id,account,input.body.trim(),now).run();
    }else return json({error:'Action indisponible.'},400);
  }else if(request.method!=='GET')return json({error:'Méthode non autorisée.'},405);
  const likes=row.permissions&1?await db.prepare('SELECT count(*) AS count,coalesce(max(account_id=?),0) AS liked FROM status_likes WHERE status_id=?').bind(account,row.id).first():null;
  const comments=row.permissions&2?(await db.prepare("SELECT coalesce(p.name,'Membre') AS name,c.body FROM status_comments c LEFT JOIN profiles p ON p.account_id=c.account_id WHERE c.status_id=? ORDER BY c.created_at DESC LIMIT 30").bind(row.id).all()).results:[];
  const reaction=row.permissions&1?await db.prepare('SELECT reaction FROM status_reactions WHERE status_id=? AND account_id=?').bind(row.id,account).first():null;
  return json({likes,comments,reaction:reaction?.reaction??null});
}
