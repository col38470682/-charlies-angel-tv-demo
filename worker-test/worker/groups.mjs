function groupText(value, maximum) {
  const text = typeof value === 'string' ? value.trim() : '';
  return text.length <= maximum ? text : '';
}

const groupInterestTerms = {
  art:['arts','artwork'], music:['music','chant','chanson','konpa','kompa','gospel'],
  sports:['sport','football','soccer','basketball','volleyball','tennis','natation','baseball','boxe'],
  tv:['television','tv','cinema','films','film','divertissement'], games:['gaming','jeux','jeu','games','game','domino','echecs','belote','awale','quiz'],
  challenges:['challenge','defi'],
  learning:['apprendre','education','cours','formation'],
  dance:['danse','dance','ballet','dancehall','afrobeat','choregraphie'],
  cooking:['recette','cuisine','cooking','manje'],
  fitness:['fitness','musculation','entrainement'],
  photography:['photo','photography'], cinema:['film','movies'],
  culture:['voyage','travel','tourisme'], business:['business','entrepreneuriat','entreprise'],
  science:['tech','informatique','technologie'], family:['famille','parentalite']
};

function normalizedGroupTerms(value) {
  const words=value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().match(/[a-z0-9]+/g)??[];
  return ' '+words.map(word=>word.length>3?word.replace(/s$/,''):word).join(' ')+' ';
}

async function suggestedGroups(db,viewer) {
  const profile=await db.prepare('SELECT interests FROM account_interests WHERE account_id=?').bind(viewer).first();
  const selected=new Set(profile?JSON.parse(profile.interests):[]);
  const interests=interestOptions.filter(([id])=>selected.has(id)).map(([id,label])=>({
    label,
    terms:[...new Set([id,...label.split(/\s+et\s+|,|\//i),...(groupInterestTerms[id]??[])])]
      .map(normalizedGroupTerms)
  }));
  if(!interests.length)return {suggested:[],hasGroupInterests:false};
  const {results}=await db.prepare(`
    SELECT g.id,g.name,g.topics,'none' AS state
    FROM chat_groups g
    WHERE g.discoverable=1 AND g.admin_id<>?1
      AND NOT ${contactPairView('blocked_contact_pairs','?1','g.admin_id')}
      AND NOT EXISTS(SELECT 1 FROM group_requests r WHERE r.group_id=g.id AND r.account_id=?1)
      AND NOT EXISTS(SELECT 1 FROM group_invitations i WHERE i.group_id=g.id AND i.account_id=?1)
    ORDER BY g.created_at DESC,g.id DESC LIMIT 500
  `).bind(viewer).all();
  const suggested=results.map(group=>{
    const text=normalizedGroupTerms(group.name+' '+group.topics);
    const matchingInterests=interests.filter(interest=>interest.terms.some(term=>text.includes(term))).map(interest=>interest.label);
    return {...group,matchingInterests};
  }).filter(group=>group.matchingInterests.length)
    .sort((a,b)=>b.matchingInterests.length-a.matchingInterests.length).slice(0,5);
  return {suggested,hasGroupInterests:true};
}

async function groups(request, db, url) {
  const me = request.headers.get('oai-authenticated-user-id');
  if (!me) return json({error:'Connexion requise.'},401);
  const id = url.searchParams.get('id');
  if (request.method === 'GET') {
    if (!id && url.searchParams.get('notifications')==='1') {
      const {results:groups}=await db.prepare(`
        SELECT g.id,g.name,m.id AS message_id
        FROM chat_groups g
        LEFT JOIN group_requests r ON r.group_id=g.id AND r.account_id=?1
        LEFT JOIN group_notification_preferences p ON p.group_id=g.id AND p.account_id=?1
        JOIN visible_group_messages m ON m.rowid=(
          SELECT latest.rowid FROM visible_group_messages latest
          WHERE latest.group_id=g.id AND latest.sender<>?1 AND latest.rowid>coalesce(p.read_through,0)
          ORDER BY latest.rowid DESC LIMIT 1
        )
        WHERE (g.admin_id=?1 OR r.state='approved') AND coalesce(p.muted,0)=0
        ORDER BY m.rowid DESC LIMIT 100
      `).bind(me).all();
      return json({groups});
    }
    if (!id) {
      const overviewOnly=url.searchParams.get('scope')==='inbox';
      const {results} = await db.prepare(
        `SELECT g.id,g.name,g.topics,CASE WHEN g.admin_id=?1 THEN 'admin' WHEN i.account_id IS NOT NULL AND coalesce(r.state,'')<>'approved' THEN 'invited' ELSE COALESCE(r.state,'none') END AS state,
           m.body AS last_body,m.created_at AS last_at,m.expires_at AS last_expires_at
         FROM chat_groups g
         LEFT JOIN group_requests r ON r.group_id=g.id AND r.account_id=?1
         LEFT JOIN group_invitations i ON i.group_id=g.id AND i.account_id=?1 AND i.declined=0
           AND NOT ${contactPairView('blocked_contact_pairs','?1','g.admin_id')}
         LEFT JOIN visible_group_messages m ON m.id=CASE WHEN g.admin_id=?1 OR r.state='approved' THEN (
           SELECT latest.id FROM visible_group_messages latest WHERE latest.group_id=g.id
           ORDER BY latest.created_at DESC,latest.id DESC LIMIT 1
         ) END
         WHERE g.admin_id=?1 OR r.state='approved' OR i.account_id IS NOT NULL
           OR (?2=0 AND g.discoverable=1 AND NOT ${contactPairView('blocked_contact_pairs','?1','g.admin_id')})
         ORDER BY (g.admin_id=?1 OR r.state IS NOT NULL OR i.account_id IS NOT NULL) DESC,coalesce(m.created_at,g.created_at) DESC,g.id DESC LIMIT 100`
      ).bind(me,Number(overviewOnly)).all();
      return json(overviewOnly?{groups:results}:{groups:results,...await suggestedGroups(db,me)});
    }
    const access = await groupAccess(db,id,me);
    if (!access?.admin && access?.state !== 'approved') return json({error:'Approbation de l’administrateur requise.'},403);
    const search=conversationSearch(url);
    const focus=url.searchParams.get('message');
    if(search?.invalid||(focus!==null&&(!publicationId.test(focus)||search)))return json({error:'Recherche invalide.'},400);
    const filter=search?'AND '+conversationSearchCondition('m.body','m.created_at','m.id',3):focus?'AND m.id=?3':'';
    const order=search?'m.created_at DESC,m.id DESC':'m.rowid DESC';
    const bindings=search?[search.query,search.time,search.id]:focus?[focus]:[];
    const {results:messages} = await db.prepare(
      `SELECT m.id,m.body,m.media_type,m.created_at,m.expires_at,m.sender=?1 AS outgoing,COALESCE(p.name,'Membre TV') AS name,
       q.id AS reply_to,substr(q.body,1,160) AS reply_body,COALESCE(qp.name,'Membre TV') AS reply_name,q.expires_at AS reply_expires_at
       FROM visible_group_messages m LEFT JOIN profiles p ON p.account_id=m.sender
       LEFT JOIN visible_group_messages q ON q.id=m.reply_to AND q.group_id=m.group_id
       LEFT JOIN profiles qp ON qp.account_id=q.sender
       WHERE m.group_id=?2 ${filter} ORDER BY ${order} LIMIT ${search?conversationSearchPageSize+1:focus?1:100}`
    ).bind(me,id,...bindings).all();
    if(search)return conversationSearchResults(messages);
    if(focus)return messages.length?json({messages}):json({error:'Message introuvable.'},404);
    const requests = access.admin ? (await db.prepare(
      `SELECT r.account_id AS applicant,COALESCE(p.name,'Membre TV') AS name
       FROM group_requests r LEFT JOIN profiles p ON p.account_id=r.account_id
       WHERE r.group_id=? AND r.state='pending' LIMIT 100`
    ).bind(id).all()).results : [];
    const {results:members} = await db.prepare(`
      WITH roster AS (
        SELECT admin_id AS account_id, 'admin' AS role FROM chat_groups WHERE id=?1
        UNION ALL
        SELECT r.account_id, 'member' FROM group_requests r JOIN chat_groups g ON g.id=r.group_id
        WHERE r.group_id=?1 AND r.state='approved' AND r.account_id<>g.admin_id
      )
      SELECT COALESCE(NULLIF(p.name,''),'Membre TV') AS name, roster.role, roster.account_id=?2 AS is_self
      FROM roster LEFT JOIN profiles p ON p.account_id=roster.account_id
      ORDER BY roster.role, name COLLATE NOCASE, roster.account_id
    `).bind(id,me).all();
    const preference=await db.prepare('SELECT muted FROM group_notification_preferences WHERE group_id=? AND account_id=?').bind(id,me).first();
    const lastMessageId=messages[0]?.id;
    return json({name:access.name,admin:Boolean(access.admin),discoverable:Boolean(access.discoverable),
      muted:Boolean(preference?.muted),lastMessageId,messages:messages.reverse(),requests,members});
  }
  if (request.method !== 'POST') return json({error:'Méthode non autorisée.'},405);
  if (request.headers.get('origin') !== url.origin) return json({error:'Origine refusée.'},403);
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return json({error:'Format JSON requis.'},415);
  const input = await readMessageInput(request);
  if (input?.action === 'create') {
    const name=groupText(input.name,60), topics=groupText(input.topics,160);
    if (!name || !topics || typeof input.id !== 'string' || !publicationId.test(input.id)) {
      return json({error:'Indique un nom et des thèmes pour le groupe.'},400);
    }
    if(input.discoverable!==undefined&&typeof input.discoverable!=='boolean'){
      return json({error:'Visibilité du groupe invalide.'},400);
    }
    const codes=input.contacts??[];
    if(!Array.isArray(codes)||codes.length>30||codes.some(code=>typeof code!=='string'||!publicationId.test(code))){
      return json({error:'Choisis au maximum 30 contacts enregistrés.'},400);
    }
    const unique=[...new Set(codes)];
    const {results:eligible}=await db.prepare(`
      SELECT s.contact_id FROM saved_contacts s JOIN message_contacts c ON c.account_id=s.contact_id
      WHERE s.owner_id=?1 AND c.code IN (SELECT value FROM json_each(?2))
      AND NOT EXISTS(SELECT 1 FROM direct_message_options b WHERE b.blocked=1
        AND ((b.account_id=?1 AND b.peer_id=s.contact_id) OR (b.account_id=s.contact_id AND b.peer_id=?1)))
    `).bind(me,JSON.stringify(unique)).all();
    if(eligible.length!==unique.length)return json({error:'Un des contacts ne peut pas être invité.'},409);
    const records=await db.batch([
      db.prepare('INSERT INTO chat_groups (id,admin_id,name,topics,created_at,discoverable) VALUES (?,?,?,?,?,?) ON CONFLICT DO NOTHING RETURNING id')
        .bind(input.id,me,name,topics,Date.now(),Number(input.discoverable!==false)),
      ...eligible.map(({contact_id})=>db.prepare(`
        INSERT INTO group_invitations(group_id,account_id)
        SELECT g.id,?2 FROM chat_groups g WHERE g.id=?1 AND g.admin_id=?3
        AND NOT ${contactPairView('blocked_contact_pairs','?3','?2')}
        AND NOT EXISTS (SELECT 1 FROM group_requests WHERE group_id=?1 AND account_id=?2 AND state='approved')
        ON CONFLICT DO NOTHING
      `).bind(input.id,contact_id,me))
    ]);
    const made=records[0].results[0];
    const existing=made??await db.prepare('SELECT id FROM chat_groups WHERE id=? AND admin_id=?').bind(input.id,me).first();
    return existing?json({id:existing.id},made?201:200):json({error:'Identifiant déjà utilisé.'},409);
  }
  if (typeof input?.id !== 'string' || !publicationId.test(input.id)) return json({error:'Groupe invalide.'},400);
  const access = await groupAccess(db,input.id,me);
  if (!access) return json({error:'Groupe introuvable.'},404);
  if(input.action==='notifications'||input.action==='read'){
    if(!access.admin&&access.state!=='approved')return json({error:'Approbation de l’administrateur requise.'},403);
    if(input.action==='notifications'){
      if(typeof input.muted!=='boolean')return json({error:'Réglage de notifications invalide.'},400);
      await db.prepare(`INSERT INTO group_notification_preferences(group_id,account_id,muted) VALUES(?,?,?)
        ON CONFLICT(group_id,account_id) DO UPDATE SET muted=excluded.muted`)
        .bind(input.id,me,Number(input.muted)).run();
      return json({muted:input.muted});
    }
    if(typeof input.messageId!=='string'||!publicationId.test(input.messageId))return json({error:'Message invalide.'},400);
    const result=await db.prepare(`INSERT INTO group_notification_preferences(group_id,account_id,read_through)
      SELECT group_id,?2,rowid FROM visible_group_messages WHERE group_id=?1 AND id=?3
      ON CONFLICT(group_id,account_id) DO UPDATE SET read_through=max(read_through,excluded.read_through)`)
      .bind(input.id,me,input.messageId).run();
    return result.meta.changes?json({ok:true}):json({error:'Message introuvable.'},404);
  }
  if(input.action==='visibility'){
    if(!access.admin)return json({error:'Action réservée à l’administrateur.'},403);
    if(typeof input.discoverable!=='boolean')return json({error:'Visibilité du groupe invalide.'},400);
    await db.prepare('UPDATE chat_groups SET discoverable=? WHERE id=? AND admin_id=?')
      .bind(Number(input.discoverable),input.id,me).run();
    return json({discoverable:input.discoverable});
  }
  if(input.action==='accept-invite'||input.action==='decline-invite'){
    if(input.action==='accept-invite'){
      const [approval]=await db.batch([
        db.prepare(`INSERT INTO group_requests(group_id,account_id,state)
          SELECT i.group_id,i.account_id,'approved' FROM group_invitations i JOIN chat_groups g ON g.id=i.group_id
          WHERE i.group_id=?1 AND i.account_id=?2 AND i.declined=0 AND NOT EXISTS(
            SELECT 1 FROM direct_message_options b WHERE b.blocked=1
              AND ((b.account_id=?2 AND b.peer_id=g.admin_id) OR (b.account_id=g.admin_id AND b.peer_id=?2)))
          ON CONFLICT(group_id,account_id) DO UPDATE SET state='approved'`).bind(input.id,me),
        db.prepare(`DELETE FROM group_invitations WHERE group_id=? AND account_id=?
          AND EXISTS(SELECT 1 FROM group_requests r WHERE r.group_id=group_invitations.group_id AND r.account_id=group_invitations.account_id AND r.state='approved')`).bind(input.id,me)
      ]);
      if(!approval.meta.changes&&access.state!=='approved')return json({error:'Invitation indisponible.'},404);
      return json({state:'approved'});
    }
    await db.prepare('UPDATE group_invitations SET declined=1 WHERE group_id=? AND account_id=?').bind(input.id,me).run();
    return json({state:'declined'});
  }
  if (input.action === 'request') {
    if (access.admin) return json({error:'Tu administres déjà ce groupe.'},409);
    const available=await db.prepare(`SELECT 1 FROM chat_groups g WHERE g.id=?1 AND g.discoverable=1
      AND NOT ${contactPairView('blocked_contact_pairs','?2','g.admin_id')}`).bind(input.id,me).first();
    if(!available)return json({error:'Groupe indisponible.'},404);
    const changed=await db.prepare(`INSERT INTO group_requests (group_id,account_id,state)
      SELECT g.id,?2,'pending' FROM chat_groups g WHERE g.id=?1 AND g.discoverable=1
        AND NOT ${contactPairView('blocked_contact_pairs','?2','g.admin_id')}
      ON CONFLICT DO NOTHING RETURNING state`).bind(input.id,me).first();
    if(changed)return json({state:changed.state});
    const current=await groupAccess(db,input.id,me);
    return current?.state?json({state:current.state}):json({error:'Groupe indisponible.'},404);
  }
  if (input.action === 'decide') {
    if (!access.admin) return json({error:'Action réservée à l’administrateur.'},403);
    if (typeof input.applicant !== 'string' || !['approved','declined'].includes(input.decision)) return json({error:'Décision invalide.'},400);
    const changed=await db.prepare(
      "UPDATE group_requests SET state=? WHERE group_id=? AND account_id=? AND state='pending' RETURNING state"
    ).bind(input.decision,input.id,input.applicant).first();
    return changed ? json(changed) : json({error:'Cette demande a déjà été traitée.'},409);
  }
  if (input.action === 'send') {
    if (!access.admin && access.state !== 'approved') return json({error:'Approbation de l’administrateur requise.'},403);
    const body=groupText(input.body,1000);
    if (!body || typeof input.messageId !== 'string' || !publicationId.test(input.messageId)) return json({error:'Message invalide.'},400);
    const ttl=messageDuration(input.ttlSeconds);
    if(ttl===null)return json({error:'Durée du message invalide.'},400);
    const replyTo=input.replyTo??null;
    if(!await groupReplyAvailable(db,input.id,replyTo))return json({error:'Message cité indisponible.'},404);
    const sent=await db.prepare('INSERT INTO group_messages (id,group_id,sender,body,created_at,reply_to,ttl_seconds) VALUES (?,?,?,?,?,?,?) ON CONFLICT DO NOTHING RETURNING id')
      .bind(input.messageId,input.id,me,body,Date.now(),replyTo,ttl).first();
    const existing=sent??await db.prepare('SELECT id FROM visible_group_messages WHERE id=? AND group_id=? AND sender=? AND body=? AND media_type IS NULL AND reply_to IS ? AND ttl_seconds=?')
      .bind(input.messageId,input.id,me,body,replyTo,ttl).first();
    return existing?json({sent:true},sent?201:200):json({error:'Message non envoyé.'},409);
  }
  return json({error:'Action inconnue.'},400);
}

function groupAccess(db,id,me) {
  return db.prepare(
    'SELECT g.name,g.discoverable,g.admin_id=? AS admin,r.state FROM chat_groups g LEFT JOIN group_requests r ON r.group_id=g.id AND r.account_id=? WHERE g.id=?'
  ).bind(me,me,id).first();
}


async function groupReplyAvailable(db,group,replyTo){
  if(replyTo===null)return true;
  if(typeof replyTo!=='string'||!publicationId.test(replyTo))return false;
  return Boolean(await db.prepare('SELECT 1 FROM visible_group_messages WHERE group_id=? AND id=?').bind(group,replyTo).first());
}

const groupDocumentTypes={
  'application/pdf':'.pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document':'.docx',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'.xlsx',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation':'.pptx',
  'text/plain':'.txt',
  'text/csv':'.csv'
};
function groupDocumentName(header,type){
  let name;
  try{name=decodeURIComponent(header??'').normalize('NFC').trim();}
  catch{return null;}
  const extension=groupDocumentTypes[type];
  if(!name||name.length>180||/[\p{Cc}\p{Cf}/\\]/u.test(name)||
     name.length<=extension.length||!name.toLowerCase().endsWith(extension))return null;
  return name;
}
function recognizedGroupDocument(type,bytes){
  if(type==='application/pdf')return String.fromCharCode(...bytes.slice(0,5))==='%PDF-';
  if(type==='text/plain'||type==='text/csv')return bytes.length>0&&!bytes.includes(0);
  return bytes[0]===0x50&&bytes[1]===0x4b&&bytes[2]===3&&bytes[3]===4;
}
function groupDocumentDisposition(name,type){
  const extension=groupDocumentTypes[type];
  const filename=encodeURIComponent(name).replace(/['()*]/g,char=>'%'+char.charCodeAt(0).toString(16).toUpperCase());
  return `attachment; filename="document${extension}"; filename*=UTF-8''${filename}`;
}

async function groupMessageMedia(request,{DB:db,BUCKET:bucket},url){
  const account=request.headers.get('oai-authenticated-user-id');
  if(!account)return json({error:'Connexion requise.'},401);
  const group=url.searchParams.get('group')??'';
  const id=url.searchParams.get('id')??'';
  if(!publicationId.test(group)||!publicationId.test(id))return json({error:'Média introuvable.'},404);
  if(!['GET','POST'].includes(request.method))return json({error:'Méthode non autorisée.'},405);
  if(request.method==='POST'&&request.headers.get('origin')!==url.origin)return json({error:'Origine refusée.'},403);
  const access=await groupAccess(db,group,account);
  if(!access?.admin&&access?.state!=='approved')return json({error:'Média introuvable.'},404);
  const lookup=table=>db.prepare('SELECT group_id,sender,media_type,reply_to,body,ttl_seconds FROM '+table+' WHERE id=?').bind(id).first();
  const keyFor=sender=>'group-messages/'+group+'/'+encodeURIComponent(sender)+'/'+id;
  if(request.method==='GET'){
    const existing=await lookup('visible_group_messages');
    return existing?.group_id===group&&existing.media_type
      ?storedMedia(request,bucket,keyFor(existing.sender),existing.media_type,
        Object.hasOwn(groupDocumentTypes,existing.media_type)?groupDocumentDisposition(existing.body,existing.media_type):'inline')
      :json({error:'Média introuvable.'},404);
  }
  const type=request.headers.get('content-type')?.split(';')[0];
  const isDocument=Object.hasOwn(groupDocumentTypes,type);
  if(!isDocument&&!chatMediaTypeAllowed(type))return json({error:'Format de pièce jointe non pris en charge.'},415);
  const filename=isDocument?groupDocumentName(request.headers.get('x-document-name'),type):null;
  if(isDocument&&!filename)return json({error:'Nom de document invalide.'},400);
  const body=filename??chatMediaLabel(type);
  const ttl=messageDuration(request.headers.get('x-message-ttl'));
  if(ttl===null)return json({error:'Durée du message invalide.'},400);
  const replyTo=request.headers.get('x-reply-to');
  if(!await groupReplyAvailable(db,group,replyTo))return json({error:'Message cité indisponible.'},404);
  const sameUpload=row=>row?.group_id===group&&row.sender===account&&row.media_type===type&&row.reply_to===replyTo&&row.body===body&&row.ttl_seconds===ttl;
  const unavailable=()=>json({error:'Envoi indisponible pour ce groupe.'},409);
  const existing=await lookup('group_messages');
  if(existing)return sameUpload(existing)?json({sent:true}):unavailable();
  const blob=await readPublicationMedia(request,type,isDocument?recognizedGroupDocument:undefined);
  if(blob instanceof Response)return blob;
  const key=keyFor(account);
  const customMetadata=filename?{filename}:undefined;
  const object=await bucket.put(key,blob,{onlyIf:{etagDoesNotMatch:'*'},httpMetadata:{contentType:type},customMetadata})
    ??await bucket.head(key);
  if(object?.httpMetadata?.contentType!==type||(filename&&object.customMetadata?.filename!==filename))return unavailable();
  const inserted=await db.prepare(`
    INSERT INTO group_messages(id,group_id,sender,body,created_at,media_type,reply_to,ttl_seconds)
    SELECT ?1,g.id,?3,?4,?5,?6,?7,?8 FROM chat_groups g
    WHERE g.id=?2 AND (g.admin_id=?3 OR EXISTS(
      SELECT 1 FROM group_requests r WHERE r.group_id=g.id AND r.account_id=?3 AND r.state='approved'))
    ON CONFLICT DO NOTHING RETURNING id
  `).bind(id,group,account,body,Date.now(),type,replyTo,ttl).first();
  if(inserted)return json({sent:true},201);
  const retry=await lookup('group_messages');
  return sameUpload(retry)?json({sent:true}):unavailable();
}
