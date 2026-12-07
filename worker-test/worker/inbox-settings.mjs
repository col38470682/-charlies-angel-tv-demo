async function inboxActivity(request,db,url){
  const account=request.headers.get('oai-authenticated-user-id');
  if(!account)return json({error:'Connexion requise.'},401);
  const privateProfile=(await accountPrivacy(db,account))?.mode==='private';
  if(request.method==='GET'){
    const current=await db.prepare('SELECT audience FROM inbox_activity WHERE account_id=?').bind(account).first();
    return json({audience:current?.audience??'none',privateProfile});
  }
  if(request.method!=='PUT')return json({error:'Méthode non autorisée.'},405);
  const input=await privacyInput(request,url);
  if(input?.active===true){
    await db.prepare(`UPDATE inbox_activity SET last_active=?1 WHERE account_id=?2 AND audience<>'none'
      AND last_active<?1-30000 AND (audience<>'public' OR ?3=0)`).bind(Date.now(),account,Number(privateProfile)).run();
    return json({ok:true});
  }
  if(!['public','friends','none'].includes(input?.audience))return json({error:'Choix invalide.'},400);
  if(privateProfile&&input.audience==='public')return json({error:'Le profil privé masque le statut public.'},409);
  await db.prepare(`INSERT INTO inbox_activity(account_id,audience,last_active) VALUES(?,?,?)
    ON CONFLICT(account_id) DO UPDATE SET audience=excluded.audience,last_active=excluded.last_active`)
    .bind(account,input.audience,input.audience==='none'?0:Date.now()).run();
  return json({audience:input.audience,privateProfile});
}

const invitationContactPeers=`
  ${inboxContactPeers}
  UNION SELECT followed_id FROM account_follows WHERE follower_id=?1
  UNION SELECT f.follower_id FROM account_follows f WHERE f.followed_id=?1
    AND NOT EXISTS(SELECT 1 FROM account_privacy v WHERE v.account_id=f.follower_id AND v.mode='private')
  UNION SELECT CASE WHEN sender_id=?1 THEN recipient_id ELSE sender_id END
    FROM account_friendships WHERE accepted=1 AND (sender_id=?1 OR recipient_id=?1)
  UNION SELECT peer_id FROM verified_contact_pairs WHERE viewer_id=?1
  UNION SELECT CASE WHEN sender_id=?1 THEN recipient_id ELSE sender_id END
    FROM inbox_contact_invitations WHERE state='accepted' AND (sender_id=?1 OR recipient_id=?1)
`;

async function inboxSearch(request,db,url){
  const account=request.headers.get('oai-authenticated-user-id');
  if(!account)return json({error:'Connexion requise.'},401);
  if(request.method!=='GET')return json({error:'Méthode non autorisée.'},405);
  const query=(url.searchParams.get('q')??'').trim().slice(0,80);
  const invite=url.searchParams.get('mode')==='contact-invitation';
  const allowed=`NOT ${contactPairView('blocked_contact_pairs','?1','c.account_id')}`;
  const {results:contacts}=await db.prepare(`
    WITH peers AS (${invite?invitationContactPeers:inboxContactPeers})
    SELECT ${invite?"c.account_id AS recipient,COALESCE(n.nickname,p.name,'Membre TV')":"c.code,COALESCE(n.nickname,p.name,'Contact '||substr(c.code,1,6))"} AS name,
      ${invite?'0':contactPhotoSql('?1','c.account_id')} AS has_photo,
      CASE WHEN a.last_active>=?3 AND (
        (a.audience='public' AND coalesce(v.mode,'public')<>'private')
        OR (a.audience='friends' AND own.audience IN ('friends','public')
          AND (own.audience='friends' OR coalesce(my_profile.mode,'public')<>'private')
          AND EXISTS(SELECT 1 FROM account_friendships f WHERE f.accepted=1
            AND ((f.sender_id=?1 AND f.recipient_id=c.account_id) OR (f.sender_id=c.account_id AND f.recipient_id=?1))))
      ) THEN 1 ELSE 0 END AS active
    FROM message_contacts c JOIN peers s ON s.id=c.account_id
    LEFT JOIN profiles p ON p.account_id=c.account_id
    LEFT JOIN account_contact_nicknames n ON n.owner_id=?1 AND n.peer_id=c.account_id
    LEFT JOIN inbox_activity a ON a.account_id=c.account_id
    LEFT JOIN inbox_activity own ON own.account_id=?1
    LEFT JOIN account_privacy v ON v.account_id=c.account_id
    LEFT JOIN account_privacy my_profile ON my_profile.account_id=?1
    WHERE c.account_id<>?1 AND ${allowed}
      AND (?2='' OR instr(lower(coalesce(p.name,'')),lower(?2))>0 OR instr(lower(coalesce(n.nickname,'')),lower(?2))>0 ${invite?'':'OR c.code=lower(?2)'})
    ORDER BY name,c.code LIMIT 60
  `).bind(account,query,Date.now()-90000).all();
  const {results:messages}=invite||query.length<2?{results:[]}:await db.prepare(`
    WITH own_messages AS (
      SELECT * FROM visible_messages WHERE sender=?1 UNION ALL
      SELECT * FROM visible_messages WHERE recipient=?1 AND sender<>?1
    )
    SELECT m.id,m.body,m.created_at,m.expires_at,c.code,COALESCE(n.nickname,p.name,'Contact '||substr(c.code,1,6)) AS name
    FROM own_messages m JOIN message_contacts c ON c.account_id=CASE WHEN m.sender=?1 THEN m.recipient ELSE m.sender END
    LEFT JOIN profiles p ON p.account_id=c.account_id
    LEFT JOIN account_contact_nicknames n ON n.owner_id=?1 AND n.peer_id=c.account_id
    LEFT JOIN direct_message_options o ON o.account_id=?1 AND o.peer_id=c.account_id
    WHERE m.created_at>coalesce(o.hidden_through,0) AND ${allowed} AND instr(lower(m.body),lower(?2))>0
    ORDER BY m.created_at DESC,m.id DESC LIMIT 40
  `).bind(account,query).all();
  return json({contacts,messages});
}

async function inboxContactInvitations(request,db,url){
  const account=request.headers.get('oai-authenticated-user-id');
  if(!account)return json({error:'Connexion requise.'},401);
  const now=Date.now();
  const senderAllowed=`NOT ${contactPairView('blocked_contact_pairs','?1','i.sender_id')}`;
  const canShareBack=`i.state='accepted' AND i.sender_shared=1 AND i.recipient_shared=0
    AND NOT ${contactPairView('verified_contact_pairs','?1','i.sender_id')}`;
  if(request.method==='GET'){
    const {results:invitations}=await db.prepare(`
      SELECT i.id,coalesce(p.name,'Membre TV') AS name,i.state,i.sender_shared AS senderShared
      FROM inbox_contact_invitations i LEFT JOIN profiles p ON p.account_id=i.sender_id
      WHERE i.recipient_id=?1 AND i.expires_at>?2 AND ${senderAllowed}
        AND (i.state='pending' OR (${canShareBack}))
      ORDER BY i.expires_at DESC LIMIT 100
    `).bind(account,now).all();
    return json({invitations});
  }
  if(request.method!=='POST')return json({error:'Méthode non autorisée.'},405);
  const input=await privacyInput(request,url);
  if(input?.action==='invite'){
    if(typeof input.recipient!=='string'||!input.recipient||input.recipient.length>150||input.recipient===account)
      return json({error:'Contact indisponible.'},400);
    const shareCode=Number(input.shareCode===true);
    const renew=`(expires_at<=?5 OR (state='pending' AND sender_shared<>excluded.sender_shared) OR (excluded.sender_shared=1 AND (
      sender_shared=0 OR (state='accepted' AND recipient_shared=1))))`;
    const result=await db.prepare(`
      WITH peers AS (${invitationContactPeers})
      INSERT INTO inbox_contact_invitations (id,sender_id,recipient_id,expires_at,sender_shared)
      SELECT ?3,?1,c.account_id,?4,?6 FROM message_contacts c JOIN peers ON peers.id=c.account_id
      WHERE c.account_id=?2 AND EXISTS(SELECT 1 FROM message_contacts WHERE account_id=?1)
        AND NOT ${contactPairView('blocked_contact_pairs','?1','c.account_id')}
        AND NOT ${contactPairView('verified_contact_pairs','?1','c.account_id')}
      ON CONFLICT(sender_id,recipient_id) DO UPDATE SET
        id=CASE WHEN ${renew} THEN excluded.id ELSE inbox_contact_invitations.id END,
        expires_at=CASE WHEN ${renew} THEN excluded.expires_at ELSE inbox_contact_invitations.expires_at END,
        sender_shared=CASE WHEN ${renew} THEN excluded.sender_shared ELSE inbox_contact_invitations.sender_shared END,
        recipient_shared=0,state='pending'
      WHERE ${renew} OR state='pending'
      RETURNING id
    `).bind(account,input.recipient,crypto.randomUUID(),now+7*86400000,now,shareCode).first();
    return result?json({ok:true}):json({error:'Invitation indisponible pour ce contact.'},409);
  }
  if(!['accept','accept-and-share','share-back','decline'].includes(input?.action)||typeof input.id!=='string'||!publicationId.test(input.id))
    return json({error:'Invitation invalide.'},400);
  const state=input.action==='decline'?'declined':'accepted';
  const share=input.action==='accept-and-share'||input.action==='share-back';
  const eligible=input.action==='share-back'?canShareBack:`i.state='pending' ${share?'AND i.sender_shared=1':''}`;
  const updated=await db.prepare(`
    UPDATE inbox_contact_invitations AS i SET state=?4,recipient_shared=?5
    WHERE id=?2 AND recipient_id=?1 AND expires_at>?3 AND (${eligible}) AND ${senderAllowed}
    RETURNING id
  `).bind(account,input.id,now,state,Number(share)).first();
  if(updated)return json({ok:true,verified:share});
  const previous=await db.prepare(`
    SELECT 1 FROM inbox_contact_invitations i
    WHERE recipient_id=?1 AND id=?2 AND state=?3 AND ${senderAllowed}
      ${share?`AND i.recipient_shared=1 AND ${contactPairView('verified_contact_pairs','?1','i.sender_id')}`:''}
  `).bind(account,input.id,state).first();
  return previous?json({ok:true,verified:share}):json({error:'Invitation indisponible.'},404);
}

async function messageCapturePreferences(request,db,url){
  const account=request.headers.get('oai-authenticated-user-id');
  if(!account)return json({error:'Connexion requise.'},401);
  if(request.method==='GET'){
    const saved=await db.prepare('SELECT mode FROM message_capture_preferences WHERE account_id=?')
      .bind(account).first();
    return json({mode:saved?.mode??'off'});
  }
  if(request.method!=='PUT')return json({error:'Méthode non autorisée.'},405);
  const input=await privacyInput(request,url);
  if(!['off','sensitive','conversation'].includes(input?.mode))return json({error:'Choisis un seul mode de notification.'},400);
  await db.prepare(`INSERT INTO message_capture_preferences(account_id,mode) VALUES (?,?)
    ON CONFLICT(account_id) DO UPDATE SET mode=excluded.mode`).bind(account,input.mode).run();
  return json({mode:input.mode});
}
