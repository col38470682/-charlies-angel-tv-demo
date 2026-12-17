const contactCircles = ['close-family','family','close-friend'];

function contactPairView(view, viewer, peer) {
  return `EXISTS(SELECT 1 FROM ${view} pair WHERE pair.viewer_id=${viewer} AND pair.peer_id=${peer})`;
}

function contactPhotoSql(viewer, peer) {
  return `(${contactPairView('verified_contact_pairs',viewer,peer)}
    AND EXISTS(SELECT 1 FROM account_contact_photos photo WHERE photo.account_id=${peer}))`;
}

async function setAccountFollow(db,viewer,peer,follow,liveContext=null) {
  if(!follow){
    await db.batch([
      db.prepare('DELETE FROM account_follow_requests WHERE follower_id=? AND followed_id=?').bind(viewer,peer),
      db.prepare('DELETE FROM account_follows WHERE follower_id=? AND followed_id=?').bind(viewer,peer)
    ]);
    return;
  }
  const allowed=`NOT ${contactPairView('blocked_contact_pairs','?1','?2')}`;
  const privateAccount="EXISTS(SELECT 1 FROM account_privacy WHERE account_id=?2 AND mode='private')";
  await db.batch([
    ...(liveContext ? [db.prepare(`INSERT INTO live_participant_follow_events (room,follower_id,followed_id,created_at)
      SELECT ?3,?1,?2,?4 WHERE ${allowed} AND NOT ${privateAccount}
      AND NOT EXISTS(SELECT 1 FROM account_follows WHERE follower_id=?1 AND followed_id=?2)
      AND EXISTS(SELECT 1 FROM private_lives l WHERE l.room=?3 AND l.started=1 AND l.ended=0 AND l.expires_at>?4
        AND (l.host_id=?2 OR EXISTS(SELECT 1 FROM live_invitations i WHERE i.room=l.room AND i.account_id=?2 AND i.stage_seat=1 AND i.revoked=0 AND i.state='joined' AND (i.admission_device IS NULL OR i.admission_until>?4))))
      ON CONFLICT DO NOTHING`).bind(viewer,peer,liveContext.room,liveContext.time)] : []),
    db.prepare(`INSERT INTO account_follows SELECT ?1,?2 WHERE ${allowed} AND NOT ${privateAccount}
      ON CONFLICT DO NOTHING`).bind(viewer,peer),
    db.prepare(`INSERT INTO account_follow_requests SELECT ?1,?2 WHERE ${allowed} AND ${privateAccount}
      AND NOT EXISTS(SELECT 1 FROM account_follows WHERE follower_id=?1 AND followed_id=?2)
      ON CONFLICT DO NOTHING`).bind(viewer,peer),
    db.prepare(`DELETE FROM account_follow_requests WHERE follower_id=?1 AND followed_id=?2
      AND EXISTS(SELECT 1 FROM account_follows WHERE follower_id=?1 AND followed_id=?2)`).bind(viewer,peer)
  ]);
}

const inboxContactPeers=`
  SELECT contact_id AS id FROM saved_contacts WHERE owner_id=?1
  UNION SELECT sender FROM messages WHERE recipient=?1
  UNION SELECT recipient FROM messages WHERE sender=?1
`;

const relationshipCandidates = `
  SELECT contact_id AS id FROM saved_contacts WHERE owner_id=?1
  UNION SELECT sender FROM messages WHERE recipient=?1
  UNION SELECT recipient FROM messages WHERE sender=?1
  UNION SELECT followed_id FROM account_follows WHERE follower_id=?1
  UNION SELECT follower_id FROM account_follows WHERE followed_id=?1
  UNION SELECT followed_id FROM account_follow_requests WHERE follower_id=?1
  UNION SELECT follower_id FROM account_follow_requests WHERE followed_id=?1
  UNION SELECT recipient_id FROM account_friendships WHERE sender_id=?1
  UNION SELECT sender_id FROM account_friendships WHERE recipient_id=?1
  UNION SELECT peer_id FROM blocked_contact_pairs WHERE viewer_id=?1
  UNION SELECT CASE WHEN sender_id=?1 THEN recipient_id ELSE sender_id END
    FROM inbox_contact_invitations WHERE state='accepted' AND (sender_id=?1 OR recipient_id=?1)
  UNION SELECT account_id FROM message_contacts WHERE code=?2
`;

const relationshipRows = `
  WITH peers AS (${relationshipCandidates})
  SELECT peers.id,
    CASE WHEN c.code=?2 OR EXISTS(SELECT 1 FROM (${inboxContactPeers}) WHERE id=peers.id)
      OR ${contactPairView('verified_contact_pairs','?1','peers.id')} THEN c.code END AS code,coalesce(n.nickname,p.name,'Membre TV') AS name,
    coalesce(v.mode,'public')='private' AS private,
    EXISTS(SELECT 1 FROM account_follows WHERE follower_id=?1 AND followed_id=peers.id) AS following,
    EXISTS(SELECT 1 FROM account_follows WHERE follower_id=peers.id AND followed_id=?1) AS follower,
    EXISTS(SELECT 1 FROM account_follow_requests WHERE follower_id=?1 AND followed_id=peers.id) AS followSent,
    EXISTS(SELECT 1 FROM account_follow_requests WHERE follower_id=peers.id AND followed_id=?1) AS followReceived,
    CASE WHEN f.accepted=1 THEN 'accepted' WHEN f.sender_id=?1 THEN 'sent'
      WHEN f.recipient_id=?1 THEN 'received' ELSE 'none' END AS friendship,
    EXISTS(SELECT 1 FROM temporary_call_contact_confirmations WHERE owner_id=?1 AND peer_id=peers.id) AS codeConfirmed,
    ${contactPairView('verified_contact_pairs','?1','peers.id')} AS verified,
    ${contactPairView('blocked_contact_pairs','?1','peers.id')} AS unavailable,
    EXISTS(SELECT 1 FROM direct_message_options WHERE account_id=?1 AND peer_id=peers.id AND blocked=1) AS blockedByMe,
    circle.circle
  FROM peers LEFT JOIN message_contacts c ON c.account_id=peers.id
  LEFT JOIN profiles p ON p.account_id=peers.id
  LEFT JOIN account_contact_nicknames n ON n.owner_id=?1 AND n.peer_id=peers.id
  LEFT JOIN account_privacy v ON v.account_id=peers.id
  LEFT JOIN account_friendships f ON (f.sender_id=?1 AND f.recipient_id=peers.id)
    OR (f.recipient_id=?1 AND f.sender_id=peers.id)
  LEFT JOIN account_contact_circles circle ON circle.owner_id=?1 AND circle.peer_id=peers.id
  WHERE peers.id<>?1
`;

async function accountRelationships(request,db,url) {
  const viewer=request.headers.get('oai-authenticated-user-id');
  if(!viewer)return json({error:'Connexion requise.'},401);
  if(request.method==='GET'){
    const code=url.searchParams.get('code')??'';
    if(code&&!publicationId.test(code))return json({error:'Code de contact invalide.'},400);
    const {results}=await db.prepare(relationshipRows+
      " ORDER BY (c.code=?2 AND ?2<>'') DESC, followReceived DESC,(friendship='received') DESC,name,peers.id LIMIT 200")
      .bind(viewer,code).all();
    return json({contacts:results,hasPhoto:Boolean(await db.prepare(
      'SELECT 1 FROM account_contact_photos WHERE account_id=?'
    ).bind(viewer).first())});
  }
  if(request.method!=='POST')return json({error:'Méthode non autorisée.'},405);
  const input=await privacyInput(request,url);
  if(!input)return json({error:'Requête invalide.'},400);
  if(input.action==='share-code'||input?.action==='confirm-code'){
    return changeContactCode(db,viewer,input);
  }
  if(typeof input?.peer!=='string'||!input.peer||input.peer.length>150||input.peer===viewer)
    return json({error:'Contact indisponible.'},404);
  const peer=input.peer;
  const match=await db.prepare(`SELECT 1 FROM (${relationshipCandidates}) WHERE id=?3`)
    .bind(viewer,publicationId.test(input.code??'')?input.code:'',peer).first();
  if(!match)return json({error:'Contact indisponible.'},404);

  const allowed=`NOT ${contactPairView('blocked_contact_pairs','?1','?2')}`;
  const available=db.prepare(`SELECT ${allowed} AS allowed`).bind(viewer,peer);
  if(input.action==='block'||input.action==='unblock'){
    await setContactBlock(db,viewer,peer,input.action==='block');
  }else if(['follow','accept-follow','request-friend','accept-friend','circle'].includes(input.action)
      && !(await available.first()).allowed){
    return json({error:'Un blocage empêche cette action.'},409);
  }else if(input.action==='follow'||input.action==='unfollow'){
    await setAccountFollow(db,viewer,peer,input.action==='follow');
  }else if(input.action==='accept-follow'){
    const [approval]=await db.batch([
      db.prepare(`INSERT INTO account_follows SELECT ?2,?1 WHERE ${allowed}
        AND EXISTS(SELECT 1 FROM account_follow_requests WHERE follower_id=?2 AND followed_id=?1)
        ON CONFLICT DO NOTHING`).bind(viewer,peer),
      db.prepare('DELETE FROM account_follow_requests WHERE follower_id=?2 AND followed_id=?1').bind(viewer,peer)
    ]);
    if(!approval.meta.changes && !await db.prepare(
      'SELECT 1 FROM account_follows WHERE follower_id=?2 AND followed_id=?1'
    ).bind(viewer,peer).first())return json({error:'Demande d’abonnement indisponible.'},409);
  }else if(input.action==='decline-follow'){
    await db.prepare('DELETE FROM account_follow_requests WHERE follower_id=?2 AND followed_id=?1').bind(viewer,peer).run();
  }else if(input.action==='request-friend'){
    await db.prepare(`INSERT INTO account_friendships(sender_id,recipient_id)
      SELECT ?1,?2 WHERE ${allowed} ON CONFLICT DO NOTHING`).bind(viewer,peer).run();
  }else if(input.action==='accept-friend'){
    const result=await db.prepare(`UPDATE account_friendships SET accepted=1
      WHERE sender_id=?2 AND recipient_id=?1 AND ${allowed}`).bind(viewer,peer).run();
    if(!result.meta.changes)return json({error:'Demande d’amitié indisponible.'},409);
  }else if(input.action==='remove-friend'){
    await db.prepare(`DELETE FROM account_friendships WHERE
      (sender_id=?1 AND recipient_id=?2) OR (sender_id=?2 AND recipient_id=?1)`).bind(viewer,peer).run();
  }else if(input.action==='revoke-code'){
    await db.batch([
      db.prepare(`DELETE FROM temporary_call_contact_confirmations WHERE
        (owner_id=?1 AND peer_id=?2) OR (owner_id=?2 AND peer_id=?1)`).bind(viewer,peer),
      expireContactInvitations(db,viewer,peer)
    ]);
  }else if(input.action==='circle'){
    if(input.circle===null){
      await db.prepare('DELETE FROM account_contact_circles WHERE owner_id=? AND peer_id=?').bind(viewer,peer).run();
    }else{
      if(!contactCircles.includes(input.circle))return json({error:'Cercle invalide.'},400);
      await db.prepare(`INSERT INTO account_contact_circles SELECT ?1,?2,?3 WHERE ${allowed}
        ON CONFLICT(owner_id,peer_id) DO UPDATE SET circle=excluded.circle`).bind(viewer,peer,input.circle).run();
    }
  }else return json({error:'Action inconnue.'},400);
  return json({ok:true});
}

function expireContactInvitations(db,viewer,peer) {
  return db.prepare(`UPDATE inbox_contact_invitations SET expires_at=0 WHERE expires_at>0 AND
    ((sender_id=?1 AND recipient_id=?2) OR (sender_id=?2 AND recipient_id=?1))`).bind(viewer,peer);
}

async function setContactBlock(db,viewer,peer,blocked) {
  const update=db.prepare(`INSERT INTO direct_message_options(account_id,peer_id,blocked) VALUES (?,?,?)
    ON CONFLICT(account_id,peer_id) DO UPDATE SET blocked=excluded.blocked`).bind(viewer,peer,Number(blocked));
  if(blocked)await db.batch([update,expireContactInvitations(db,viewer,peer)]);
  else await update.run();
}

async function contactProfilePhoto(request,db,url) {
  const viewer=request.headers.get('oai-authenticated-user-id');
  if(!viewer)return json({error:'Connexion requise.'},401);
  if(request.method==='GET'){
    const code=url.searchParams.get('code');
    const photo=code===null
      ? await db.prepare('SELECT photo,media_type FROM account_contact_photos WHERE account_id=?').bind(viewer).first()
      : await db.prepare(`SELECT p.photo,p.media_type FROM account_contact_photos p
          JOIN message_contacts c ON c.account_id=p.account_id
          WHERE c.code=?2 AND ${contactPairView('verified_contact_pairs','?1','p.account_id')}`).bind(viewer,code).first();
    return photo?new Response(new Uint8Array(photo.photo),{headers:{...privateHeaders,
      'content-type':photo.media_type,'x-content-type-options':'nosniff'}}):new Response(null,{status:404,headers:privateHeaders});
  }
  if(!['PUT','DELETE'].includes(request.method))return json({error:'Méthode non autorisée.'},405);
  if(request.headers.get('origin')!==url.origin)return json({error:'Origine refusée.'},403);
  if(request.method==='DELETE'){
    await db.prepare('DELETE FROM account_contact_photos WHERE account_id=?').bind(viewer).run();
    return json({ok:true});
  }
  const type=request.headers.get('content-type');
  if(!['image/jpeg','image/png','image/webp'].includes(type))return json({error:'Choisis une photo JPEG, PNG ou WebP.'},415);
  const reader=request.body?.getReader();
  if(!reader)return json({error:'Photo manquante.'},400);
  const chunks=[];
  let length=0;
  while(true){
    const {done,value}=await reader.read();
    if(done)break;
    length+=value.byteLength;
    if(length>262144){
      await reader.cancel();
      return json({error:'La photo dépasse 256 Ko.'},413);
    }
    chunks.push(value);
  }
  const photo=await new Blob(chunks).arrayBuffer();
  if(!recognizedMedia(type,new Uint8Array(photo)))return json({error:'Photo invalide.'},400);
  await db.prepare(`INSERT INTO account_contact_photos VALUES (?,?,?)
    ON CONFLICT(account_id) DO UPDATE SET media_type=excluded.media_type,photo=excluded.photo`).bind(viewer,type,photo).run();
  return json({ok:true});
}

