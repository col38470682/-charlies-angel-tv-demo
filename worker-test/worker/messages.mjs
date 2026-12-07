async function inboxFollowerNotifications(request, db, url) {
  const account=request.headers.get('oai-authenticated-user-id');
  if(!account)return json({error:'Connexion requise.'},401);
  if(request.method==='POST'){
    const input=await privacyInput(request,url);
    if(!Number.isSafeInteger(input?.through)||input.through<1)return json({error:'Notification invalide.'},400);
    await db.prepare(`
      UPDATE follower_notifications SET read_at=?3 WHERE recipient_id=?1
        AND id<=?2 AND read_at IS NULL
        AND EXISTS(SELECT 1 FROM follower_notifications WHERE recipient_id=?1 AND id=?2)
    `).bind(account,input.through,Date.now()).run();
  }else if(request.method!=='GET')return json({error:'Méthode non autorisée.'},405);
  const {results}=await db.prepare(`
    SELECT n.id,coalesce(k.nickname,nullif(p.name,''),'Membre TV') AS name,count(*) OVER () AS total
    FROM follower_notifications n LEFT JOIN profiles p ON p.account_id=n.follower_id
    LEFT JOIN account_contact_nicknames k ON k.owner_id=n.recipient_id AND k.peer_id=n.follower_id
    WHERE n.recipient_id=?1 AND n.read_at IS NULL
      AND NOT ${contactPairView('blocked_contact_pairs','?1','n.follower_id')}
    ORDER BY n.id DESC LIMIT 100
  `).bind(account).all();
  const requests=await db.prepare(`
    SELECT (
      SELECT count(*) FROM account_follow_requests r WHERE r.followed_id=?1
        AND NOT ${contactPairView('blocked_contact_pairs','?1','r.follower_id')}
    ) AS followRequests,(
      SELECT count(*) FROM inbox_contact_invitations i WHERE i.recipient_id=?1 AND i.state='pending' AND i.expires_at>?2
        AND NOT ${contactPairView('blocked_contact_pairs','?1','i.sender_id')}
    ) AS contactRequests
  `).bind(account,Date.now()).first();
  return json({total:results[0]?.total??0,followers:results.map(({id,name})=>({id,name})),...requests});
}

async function markInboxMessageRead(request, db, url) {
  const account = request.headers.get('oai-authenticated-user-id');
  if (!account) return json({error:'Connexion requise.'},401);
  if (request.headers.get('origin') !== url.origin) return json({error:'Origine refusée.'},403);
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return json({error:'Format JSON requis.'},415);
  const input = await readMessageInput(request, 32768);
  if (input?.all === true || Array.isArray(input?.codes)) {
    const codes = input.all === true ? null : input.codes;
    if (codes && (!codes.length || codes.length > 400 ||
        codes.some(code => typeof code !== 'string' || !publicationId.test(code)))) {
      return json({error:'Conversations invalides.'},400);
    }
    const filter = codes ? 'AND c.code IN (SELECT value FROM json_each(?))' : '';
    const statement = db.prepare(`
      INSERT INTO direct_message_reads (message_id)
      SELECT m.id FROM visible_messages m
      JOIN message_contacts c ON c.account_id=m.sender
      LEFT JOIN direct_message_options o ON o.account_id=m.recipient AND o.peer_id=m.sender
      WHERE m.recipient=? AND NOT ${contactPairView('blocked_contact_pairs','m.recipient','m.sender')}
        AND m.created_at>coalesce(o.hidden_through,0) ${filter}
      ON CONFLICT(message_id) DO NOTHING
    `);
    await (codes ? statement.bind(account, JSON.stringify(codes)) : statement.bind(account)).run();
    return json({ok:true});
  }
  const ids = input?.ids;
  if (!Array.isArray(ids) || !ids.length || ids.length > 200 ||
      ids.some(id => typeof id !== 'string' || !publicationId.test(id))) {
    return json({error:'Messages invalides.'},400);
  }
  const {results} = await db.prepare(
    `INSERT INTO direct_message_reads (message_id)
      SELECT id FROM visible_messages WHERE recipient=? AND id IN (SELECT value FROM json_each(?))
      ON CONFLICT(message_id) DO UPDATE SET message_id=excluded.message_id
      RETURNING message_id`
  ).bind(account,JSON.stringify(ids)).all();
  return json({ids:results.map(item=>item.message_id)});
}

const conversationSearchPageSize=30;
function conversationSearch(url){
  if(!url.searchParams.has('q'))return null;
  const query=(url.searchParams.get('q')??'').trim();
  const cursor=url.searchParams.get('before');
  const match=cursor?.match(/^(\d{1,16}):(.+)$/);
  if(!query||query.length>100||(cursor!==null&&(!match||!publicationId.test(match[2])||!Number.isSafeInteger(Number(match[1])))))return {invalid:true};
  return {query:query.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase(),
    time:match?Number(match[1]):null,id:match?.[2]??null};
}

function conversationSearchCondition(body,time,id,firstParameter){
  let expression='lower('+body+')';
  for(const [base,letters] of [['a','àâä'],['c','ç'],['e','éèêë'],['i','îï'],['o','ôö'],['u','ùûü'],['y','ÿ']]){
    for(const letter of letters){
      expression="replace(replace("+expression+",'"+letter+"','"+base+"'),'"+letter.toUpperCase()+"','"+base+"')";
    }
  }
  return 'instr('+expression+',?'+firstParameter+')>0 AND (?'+(firstParameter+1)+' IS NULL OR ('+time+','+id+') < (?'+(firstParameter+1)+',?'+(firstParameter+2)+'))';
}

function conversationSearchResults(rows){
  const messages=rows.slice(0,conversationSearchPageSize);
  const last=messages.at(-1);
  return json({messages,next:rows.length>conversationSearchPageSize?last.created_at+':'+last.id:null});
}

const messageDurations=[0,3600,86400,604800];
function messageDuration(input){
  const value=typeof input==='string'&&/^\d+$/.test(input)?Number(input):input??0;
  return messageDurations.includes(value)?value:null;
}

async function inbox(request, db, url) {
  const account = request.headers.get('oai-authenticated-user-id');
  if (!account) return json({ error: 'Connexion requise.' }, 401);
  if (request.method === 'GET') {
    if(url.searchParams.get('unread-total')==='1'){
      const row=await db.prepare(`SELECT count(*) AS total FROM visible_messages m
        LEFT JOIN direct_message_options o ON o.account_id=m.recipient AND o.peer_id=m.sender
        WHERE m.recipient=? AND NOT ${contactPairView('blocked_contact_pairs','m.recipient','m.sender')} AND m.created_at>coalesce(o.hidden_through,0)
        AND NOT EXISTS(SELECT 1 FROM direct_message_reads r WHERE r.message_id=m.id)`).bind(account).first();
      return json({total:row.total});
    }
    if (url.searchParams.get('notifications') === '1') {
      const { results } = await db.prepare(
        `SELECT m.id,m.created_at,m.expires_at,c.code,coalesce(n.nickname,nullif(p.name,''),'Membre TV') AS name
        FROM visible_messages m
        JOIN message_contacts c ON c.account_id=m.sender
        LEFT JOIN profiles p ON p.account_id=m.sender
        LEFT JOIN account_contact_nicknames n ON n.owner_id=m.recipient AND n.peer_id=m.sender
        LEFT JOIN direct_message_options o ON o.account_id=m.recipient AND o.peer_id=m.sender
        WHERE m.recipient=? AND coalesce(o.muted,0)=0 AND NOT ${contactPairView('blocked_contact_pairs','m.recipient','m.sender')}
        AND m.created_at>coalesce(o.hidden_through,0)
        AND NOT EXISTS(SELECT 1 FROM direct_message_reads r WHERE r.message_id=m.id)
        ORDER BY m.created_at DESC,m.id DESC LIMIT 200`
      ).bind(account).all();
      return json({ messages: results });
    }
    const contact = await db.prepare('SELECT code FROM message_contacts WHERE account_id = ?').bind(account).first();
    if (!contact) return json({ code: null, messages: [], contacts: [] });
    const peer=url.searchParams.get('peer');
    const focus=url.searchParams.get('message');
    const search=conversationSearch(url);
    if(focus!==null&&(!peer||!publicationId.test(focus)))return json({error:'Message invalide.'},400);
    if(peer!==null&&!publicationId.test(peer))return json({error:'Contact invalide.'},400);
    if(search&&(search.invalid||!peer||focus!==null))return json({error:'Recherche invalide.'},400);
    const searchFilter=search?'AND '+conversationSearchCondition('m.body','m.created_at','m.id',8):'';
    const searchBindings=search?[search.query,search.time,search.id]:[];
    const { results } = await db.prepare(
      `SELECT m.id, m.body, m.media_type, m.created_at,m.expires_at, m.sender = ?1 AS outgoing, EXISTS(SELECT 1 FROM direct_message_reads r WHERE r.message_id=m.id) AS is_read, c.code, COALESCE(n.nickname,p.name, 'Contact ' || substr(c.code, 1, 6)) AS name, ${contactPhotoSql('?2','c.account_id')} AS has_photo,
      q.id AS reply_to,substr(q.body,1,160) AS reply_body,q.sender=?1 AS reply_outgoing,q.expires_at AS reply_expires_at
      FROM visible_messages m
      JOIN message_contacts c ON c.account_id = CASE WHEN m.sender = ?2 THEN m.recipient ELSE m.sender END
      LEFT JOIN profiles p ON p.account_id = c.account_id
      LEFT JOIN account_contact_nicknames n ON n.owner_id=?3 AND n.peer_id=c.account_id
      LEFT JOIN direct_message_options o ON o.account_id=?3 AND o.peer_id=c.account_id
      LEFT JOIN visible_messages q ON q.id=m.reply_to AND q.created_at>coalesce(o.hidden_through,0)
        AND ((q.sender=m.sender AND q.recipient=m.recipient) OR (q.sender=m.recipient AND q.recipient=m.sender))
      WHERE (m.sender = ?4 OR m.recipient = ?5) AND m.created_at>coalesce(o.hidden_through,0)
      AND (?6 IS NULL OR c.code=?6) ${searchFilter}
      ORDER BY (m.id=?7) DESC,m.created_at DESC, m.id DESC LIMIT ${search?conversationSearchPageSize+1:200}`
    ).bind(account, account, account, account, account,peer,focus,...searchBindings).all();
    if(search)return conversationSearchResults(results);
    if(peer!==null){
      const blocked=await db.prepare(`SELECT 1 FROM message_contacts c WHERE c.code=?2
        AND ${contactPairView('blocked_contact_pairs','?1','c.account_id')}`).bind(account,peer).first();
      return json({messages:results,blocked:Boolean(blocked)});
    }
    const { results: contacts } = await db.prepare(
      `SELECT c.code, COALESCE(n.nickname,p.name, 'Contact ' || substr(c.code, 1, 6)) AS name, ${contactPhotoSql('s.owner_id','c.account_id')} AS has_photo
       FROM saved_contacts s JOIN message_contacts c ON c.account_id = s.contact_id
       LEFT JOIN profiles p ON p.account_id = c.account_id
       LEFT JOIN account_contact_nicknames n ON n.owner_id=s.owner_id AND n.peer_id=c.account_id
       WHERE s.owner_id = ? AND NOT ${contactPairView('blocked_contact_pairs','s.owner_id','c.account_id')} ORDER BY name, c.code LIMIT 200`
    ).bind(account).all();
    const {results:options}=await db.prepare(`
      WITH peers AS (
        SELECT peer_id FROM direct_message_options WHERE account_id=?1
        UNION SELECT peer_id FROM blocked_contact_pairs WHERE viewer_id=?1
      )
      SELECT c.code,coalesce(o.pinned,0) AS pinned,coalesce(o.muted,0) AS muted,
        coalesce(o.blocked,0) AS blocked, ${contactPairView('blocked_contact_pairs','?1','c.account_id')} AS unavailable
      FROM peers JOIN message_contacts c ON c.account_id=peers.peer_id
      LEFT JOIN direct_message_options o ON o.account_id=?1 AND o.peer_id=peers.peer_id
    `).bind(account).all();
    const {results:unread} = await db.prepare(
      `WITH unread AS (
        SELECT m.id,m.body,m.media_type,m.created_at,m.expires_at,c.code,
          coalesce(n.nickname,p.name,'Contact ' || substr(c.code,1,6)) AS name, ${contactPhotoSql('m.recipient','m.sender')} AS has_photo,
          count(*) OVER (PARTITION BY c.code) AS total,
          row_number() OVER (PARTITION BY c.code ORDER BY m.created_at DESC,m.id DESC) AS position
        FROM visible_messages m
        JOIN message_contacts c ON c.account_id=m.sender
        LEFT JOIN profiles p ON p.account_id=m.sender
        LEFT JOIN account_contact_nicknames n ON n.owner_id=m.recipient AND n.peer_id=c.account_id
        LEFT JOIN direct_message_options o ON o.account_id=m.recipient AND o.peer_id=m.sender
        WHERE m.recipient=? AND NOT ${contactPairView('blocked_contact_pairs','m.recipient','m.sender')}
          AND m.created_at>coalesce(o.hidden_through,0)
          AND NOT EXISTS(SELECT 1 FROM direct_message_reads r WHERE r.message_id=m.id)
      )
      SELECT id,body,media_type,created_at,expires_at,code,name,total,has_photo FROM unread WHERE position=1
      ORDER BY created_at DESC,id DESC`
    ).bind(account).all();
    return json({ code: contact.code, messages: results, contacts, options, unread });
  }
  if (request.method !== 'PUT' && request.method !== 'POST') return json({ error: 'Méthode non autorisée.' }, 405);
  if (request.headers.get('origin') !== url.origin) return json({ error: 'Origine refusée.' }, 403);
  if (request.method === 'PUT') {
    await db.prepare('INSERT INTO message_contacts (account_id, code) VALUES (?, ?) ON CONFLICT(account_id) DO NOTHING')
      .bind(account, crypto.randomUUID()).run();
    const contact = await db.prepare('SELECT code FROM message_contacts WHERE account_id = ?').bind(account).first();
    return json({ code: contact.code });
  }
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return json({ error: 'Format JSON requis.' }, 415);
  const input = await readMessageInput(request);
  const id = input?.id;
  const code = input?.code;
  const body = typeof input?.body === 'string' ? input.body.trim() : '';
  if (typeof id !== 'string' || !publicationId.test(id) || typeof code !== 'string' || !publicationId.test(code) || !body || body.length > 1000) {
    return json({ error: 'Saisis un code de contact et un message de 1 à 1 000 caractères.' }, 400);
  }
  const recipient = await db.prepare('SELECT account_id FROM message_contacts WHERE code = ?').bind(code).first();
  if (!recipient || recipient.account_id === account) return json({ error: 'Ce code ne correspond pas à un autre contact actif.' }, 404);
  const ttl=messageDuration(input.ttlSeconds);
  if(ttl===null)return json({error:'Durée du message invalide.'},400);
  const replyTo=input.replyTo??null;
  if(!await directReplyAvailable(db,account,recipient.account_id,replyTo))return json({error:'Message cité indisponible.'},404);
  const inserted = await db.prepare(
    `INSERT INTO messages (id, sender, recipient, body, created_at, reply_to,ttl_seconds)
     SELECT ?1, account_id, ?2, ?3, ?4, ?6,?7 FROM message_contacts WHERE account_id = ?5
     AND NOT EXISTS(SELECT 1 FROM direct_message_options WHERE blocked=1 AND
       ((account_id=?5 AND peer_id=?2) OR (account_id=?2 AND peer_id=?5)))
     ON CONFLICT(id) DO NOTHING RETURNING id`
  ).bind(id, recipient.account_id, body, Date.now(), account,replyTo,ttl).first();
  if (inserted) return json({ sent: true }, 201);
  const existing = await db.prepare('SELECT id FROM visible_messages WHERE id = ? AND sender = ? AND recipient = ? AND body = ? AND media_type IS NULL AND reply_to IS ? AND ttl_seconds=?')
    .bind(id, account, recipient.account_id, body,replyTo,ttl).first();
  return existing ? json({ sent: true }) : json({ error: 'Envoi indisponible pour cette conversation.' }, 409);
}

async function readMessageInput(request, maxBytes=8192) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  let size = 0;
  const chunks = [];
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  try { return JSON.parse(await new Blob(chunks).text()); }
  catch { return null; }
}

async function saveInboxContact(request, db, url) {
  const account = request.headers.get('oai-authenticated-user-id');
  if (!account) return json({ error: 'Connexion requise.' }, 401);
  if (request.method !== 'POST') return json({ error: 'Méthode non autorisée.' }, 405);
  if (request.headers.get('origin') !== url.origin) return json({ error: 'Origine refusée.' }, 403);
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return json({ error: 'Format JSON requis.' }, 415);
  const input = await readMessageInput(request);
  if (typeof input?.code !== 'string' || !publicationId.test(input.code)) return json({ error: 'Code de contact invalide.' }, 400);
  const self = await db.prepare('SELECT account_id FROM message_contacts WHERE account_id = ?').bind(account).first();
  if (!self) return json({ error: 'Active ta messagerie pour ajouter un contact.' }, 409);
  const contact = await db.prepare(
    `SELECT c.account_id, c.code, COALESCE(p.name, 'Contact ' || substr(c.code, 1, 6)) AS name
     FROM message_contacts c LEFT JOIN profiles p ON p.account_id = c.account_id
     WHERE c.code = ? AND c.account_id <> ?`
  ).bind(input.code, account).first();
  if (!contact) return json({ error: 'Ce code ne correspond pas à un autre contact actif.' }, 404);
  await db.prepare('INSERT INTO saved_contacts (owner_id, contact_id) VALUES (?, ?) ON CONFLICT DO NOTHING')
    .bind(account, contact.account_id).run();
  return json({ contact: { code: contact.code, name: contact.name } });
}


async function inboxArchives(request,db,url,account){
  if(request.method==='GET'){
    const {results}=await db.prepare('SELECT kind,thread_id FROM inbox_archives WHERE account_id=?').bind(account).all();
    return json({items:results});
  }
  if(request.method!=='PUT')return json({error:'Méthode non autorisée.'},405);
  const input=await privacyInput(request,url);
  if(!['direct','group'].includes(input?.kind)||typeof input.id!=='string'||!publicationId.test(input.id)||typeof input.archived!=='boolean'){
    return json({error:'Conversation invalide.'},400);
  }
  if(input.archived){
    const access=input.kind==='group'?await groupAccess(db,input.id,account):await db.prepare(
      'SELECT 1 FROM visible_messages m JOIN message_contacts c ON c.account_id=CASE WHEN m.sender=?1 THEN m.recipient ELSE m.sender END WHERE c.code=?2 AND (m.sender=?1 OR m.recipient=?1) LIMIT 1'
    ).bind(account,input.id).first();
    if(!access||(input.kind==='group'&&!access.admin&&access.state!=='approved'))return json({error:'Conversation indisponible.'},404);
    await db.prepare('INSERT INTO inbox_archives VALUES (?,?,?) ON CONFLICT DO NOTHING').bind(account,input.kind,input.id).run();
  }else{
    await db.prepare('DELETE FROM inbox_archives WHERE account_id=? AND kind=? AND thread_id=?').bind(account,input.kind,input.id).run();
  }
  return json({ok:true});
}

async function directMessageOptions(request,db,url,account){
  if(request.method!=='PUT')return json({error:'Méthode non autorisée.'},405);
  const input=await privacyInput(request,url);
  if(typeof input?.code!=='string'||!publicationId.test(input.code))return json({error:'Contact invalide.'},400);
  const peer=await db.prepare('SELECT account_id FROM message_contacts WHERE code=?').bind(input.code).first();
  if(!peer||peer.account_id===account)return json({error:'Contact indisponible.'},404);
  const id=peer.account_id;
  if(input.action==='report'){
    const reason=typeof input.reason==='string'?input.reason.trim():'';
    if(!reason||reason.length>300)return json({error:'Indique un motif.'},400);
    await db.prepare('INSERT INTO direct_message_reports VALUES (?,?,?,?,?)').bind(crypto.randomUUID(),account,id,reason,Date.now()).run();
  }else{
    const column={pin:'pinned',mute:'muted',block:'blocked',hide:'hidden_through'}[input.action];
    if(!['pin','mute','block','hide'].includes(input.action)||(input.action!=='hide'&&typeof input.value!=='boolean'))return json({error:'Action invalide.'},400);
    if(input.action==='block'){
      await setContactBlock(db,account,id,input.value);
      return json({ok:true});
    }
    const value=input.action==='hide'?Date.now():Number(input.value);
    await db.prepare('INSERT INTO direct_message_options (account_id,peer_id,'+column+') VALUES (?,?,?) ON CONFLICT(account_id,peer_id) DO UPDATE SET '+column+'=excluded.'+column).bind(account,id,value).run();
  }
  return json({ok:true});
}

function chatMediaTypeAllowed(type){
  return mediaTypes.has(type)||['audio/mp4','audio/webm','audio/mpeg','audio/wav','audio/x-wav'].includes(type);
}

function chatMediaLabel(type){
  return type.startsWith('audio/')?'Message vocal':type.startsWith('image/')?'Photo':'Vidéo';
}

async function directReplyAvailable(db,account,peer,replyTo){
  if(replyTo===null)return true;
  if(typeof replyTo!=='string'||!publicationId.test(replyTo))return false;
  return Boolean(await db.prepare(`
    SELECT 1 FROM visible_messages m LEFT JOIN direct_message_options o ON o.account_id=?1 AND o.peer_id=?2
    WHERE m.id=?3 AND ((m.sender=?1 AND m.recipient=?2) OR (m.sender=?2 AND m.recipient=?1))
    AND m.created_at>coalesce(o.hidden_through,0)
  `).bind(account,peer,replyTo).first());
}

async function directMessageMedia(request, {DB:db, BUCKET:bucket}, url) {
  const account = request.headers.get('oai-authenticated-user-id');
  if (!account) return json({error:'Connexion requise.'},401);
  const id = url.searchParams.get('id') ?? '';
  if (!publicationId.test(id)) return json({error:'Média introuvable.'},404);
  if (request.method === 'GET') {
    const message = await db.prepare(`
      SELECT m.sender,m.recipient,m.media_type FROM visible_messages m
      LEFT JOIN direct_message_options o ON o.account_id=?2 AND o.peer_id=CASE WHEN m.sender=?2 THEN m.recipient ELSE m.sender END
      WHERE m.id=?1 AND (m.sender=?2 OR m.recipient=?2) AND m.media_type IS NOT NULL
      AND m.created_at>coalesce(o.hidden_through,0)
    `).bind(id,account).first();
    return message ? storedMedia(request,bucket,chatMediaKey(message.sender,message.recipient,id),message.media_type)
      : new Response(null,{status:404,headers:privateHeaders});
  }
  if (request.method !== 'POST') return json({error:'Méthode non autorisée.'},405);
  if (request.headers.get('origin') !== url.origin) return json({error:'Origine refusée.'},403);
  const type = request.headers.get('content-type')?.split(';')[0];
  if (!chatMediaTypeAllowed(type)) {
    return json({error:'Format de média non pris en charge.'},415);
  }
  const code = request.headers.get('x-contact-code') ?? '';
  if (!publicationId.test(code)) return json({error:'Vérifie le code du contact.'},400);
  const recipient = await db.prepare(`
    SELECT c.account_id FROM message_contacts c JOIN message_contacts own ON own.account_id=?1
    WHERE c.code=?2 AND c.account_id<>?1 AND NOT EXISTS (
      SELECT 1 FROM direct_message_options WHERE blocked=1 AND
      ((account_id=?1 AND peer_id=c.account_id) OR (account_id=c.account_id AND peer_id=?1)))
  `).bind(account,code).first();
  if (!recipient) return json({error:'Envoi indisponible pour cette conversation.'},409);
  const peer = recipient.account_id;
  const ttl=messageDuration(request.headers.get('x-message-ttl'));
  if(ttl===null)return json({error:'Durée du message invalide.'},400);
  const replyTo=request.headers.get('x-reply-to');
  if(!await directReplyAvailable(db,account,peer,replyTo))return json({error:'Message cité indisponible.'},404);
  const existing = await db.prepare('SELECT sender,recipient,media_type,reply_to,ttl_seconds FROM messages WHERE id=?').bind(id).first();
  if (existing) return existing.sender===account && existing.recipient===peer && existing.media_type===type && existing.reply_to===replyTo && existing.ttl_seconds===ttl
    ? json({sent:true}) : json({error:'Envoi indisponible pour cette conversation.'},409);

  const blob = await readPublicationMedia(request,type);
  if (blob instanceof Response) return blob;
  const key = chatMediaKey(account,peer,id);
  const object = await bucket.put(key,blob,{onlyIf:{etagDoesNotMatch:'*'},httpMetadata:{contentType:type}})
    ?? await bucket.head(key);
  if (!object || object.httpMetadata?.contentType!==type) return json({error:'Média indisponible. Réessaie.'},409);
  const body = chatMediaLabel(type);
  const inserted = await db.prepare(`
    INSERT INTO messages (id,sender,recipient,body,created_at,media_type,reply_to,ttl_seconds)
    SELECT ?1,?2,?3,?4,?5,?6,?7,?8 WHERE NOT EXISTS (
      SELECT 1 FROM direct_message_options WHERE blocked=1 AND
      ((account_id=?2 AND peer_id=?3) OR (account_id=?3 AND peer_id=?2)))
    ON CONFLICT(id) DO NOTHING RETURNING id
  `).bind(id,account,peer,body,Date.now(),type,replyTo,ttl).first();
  if (inserted) return json({sent:true},201);
  const retry = await db.prepare('SELECT id FROM visible_messages WHERE id=? AND sender=? AND recipient=? AND media_type=? AND reply_to IS ? AND ttl_seconds=?')
    .bind(id,account,peer,type,replyTo,ttl).first();
  return retry ? json({sent:true}) : json({error:'Envoi indisponible pour cette conversation.'},409);
}

function chatMediaKey(sender,recipient,id) {
  return 'direct-messages/'+encodeURIComponent(sender)+'/'+encodeURIComponent(recipient)+'/'+id;
}
