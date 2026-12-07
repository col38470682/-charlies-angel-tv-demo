function commentPermissionsSql(){
  return `
    SELECT COALESCE(pp.comments,CASE WHEN cs.enabled=0 THEN 'off' ELSE 'public' END) AS mode,
      (p.account_id=?1 OR EXISTS (
        SELECT 1 FROM json_each(CASE
          WHEN pp.comment_audience IS NOT NULL THEN json_array(pp.comment_audience)
          WHEN pp.comments IS NULL AND cs.audiences IS NOT NULL THEN cs.audiences
          ELSE '["everyone"]' END) AS choice
        WHERE choice.value='everyone'
          OR (choice.value='followers' AND EXISTS (
            SELECT 1 FROM account_follows WHERE follower_id=?1 AND followed_id=p.account_id))
          OR (choice.value='following' AND EXISTS (
            SELECT 1 FROM account_follows WHERE follower_id=p.account_id AND followed_id=?1))
          OR (choice.value='tips' AND EXISTS (
            SELECT 1 FROM publication_gifts WHERE post_id=p.id AND sender_id=?1 AND test_cost>0))
      )) AS eligible
    FROM publications p
    LEFT JOIN publication_privacy pp ON pp.post_id=p.id
    LEFT JOIN account_privacy ap ON ap.account_id=p.account_id
    LEFT JOIN comment_settings cs ON cs.post_id=p.id
    WHERE p.id=?2 AND ${publicationVisibilitySql('?1')}`;
}

async function postComments(request, db, url, postId) {
  const account = request.headers.get('oai-authenticated-user-id');
  if (!account) return json({ error: 'Connexion requise.' }, 401);
  const post=await publicationAccess(db,postId,account);
  if(!post)return json({error:'Publication introuvable.'},404);
  const owner=post.owner;
  const permissions=await db.prepare(commentPermissionsSql()).bind(account,postId).first();
  if(!permissions)return json({error:'Publication introuvable.'},404);
  const {mode,eligible}=permissions;
  const enabled=mode!=='off';
  const canComment=enabled&&Boolean(eligible);
  const privateMode=mode==='private';
  if (request.method === 'GET') {
    const legacy=owner&&!post.comment_audience
      ?await db.prepare('SELECT audiences FROM comment_settings WHERE post_id=?').bind(postId).first():null;
    const audiences=post.comment_audience?[post.comment_audience]:legacy?JSON.parse(legacy.audiences):[];
    const { results } = await db.prepare(
      `WITH permission AS (${commentPermissionsSql()})
       SELECT c.id,c.parent_id,c.private_comment,c.body,c.created_at,
         (SELECT COALESCE(profile.name,'Membre TV') FROM comments parent
          LEFT JOIN profiles profile ON parent.author_id=profile.account_id
          WHERE parent.id=c.parent_id AND (?3=1 OR parent.author_id=?1 OR (permission.mode<>'private' AND parent.private_comment=0))) AS parent_name,
         COALESCE(profile.name,'Membre TV') AS name
       FROM permission JOIN comments c ON c.post_id=?2
       LEFT JOIN profiles profile ON profile.account_id=c.author_id
       WHERE permission.mode<>'off' AND (?3=1 OR c.author_id=?1 OR (permission.mode<>'private' AND c.private_comment=0))
       ORDER BY c.created_at DESC,c.id DESC LIMIT 100`
    ).bind(account,postId,Number(owner)).all();
    return json({ owner, enabled, canComment, mode, audiences: owner ? audiences : [], comments: enabled?results:[] });
  }
  if (request.method !== 'PUT' && request.method !== 'POST') return json({ error: 'Méthode non autorisée.' }, 405);
  if (request.headers.get('origin') !== url.origin) return json({ error: 'Origine refusée.' }, 403);
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return json({ error: 'Format JSON requis.' }, 415);
  const input = await readMessageInput(request);
  if (request.method === 'PUT') {
    if (!owner) return json({ error: 'Seul le créateur peut modifier ce réglage.' }, 403);
    if (typeof input?.enabled !== 'boolean' || !Array.isArray(input.audiences) ||
      input.audiences.length > commentAudiences.length ||
      input.audiences.some(value => !commentAudiences.includes(value)) ||
      (input.enabled && !input.audiences.length)) {
      return json({ error: 'Coche au moins un public pour activer les commentaires.' }, 400);
    }
    await db.prepare(
      'INSERT INTO comment_settings (post_id, enabled, audiences) VALUES (?, ?, ?) ON CONFLICT(post_id) DO UPDATE SET enabled = excluded.enabled, audiences = excluded.audiences'
    ).bind(postId, Number(input.enabled), JSON.stringify([...new Set(input.audiences)])).run();
    return json({ saved: true });
  }
  if (!canComment) return json({ error: enabled?'Le créateur réserve les commentaires à un public précis.':'Les commentaires sont désactivés.' }, 403);
  const body = typeof input?.body === 'string' ? input.body.trim() : '';
  if (!body || body.length > 1000 || typeof input.id !== 'string' || !publicationId.test(input.id)) {
    return json({ error: 'Écris un commentaire de 1 à 1 000 caractères.' }, 400);
  }
  const parent = input.parent ?? null;
  if (parent !== null && (typeof parent !== 'string' || !publicationId.test(parent) ||
    !await db.prepare('SELECT id FROM comments WHERE id=? AND post_id=? AND (?=1 OR author_id=? OR (?=0 AND private_comment=0))').bind(parent,postId,Number(owner),account,Number(privateMode)).first())) {
    return json({error:'Commentaire parent introuvable.'},400);
  }
  // Private responses from the owner would need an explicit recipient.
  const parentPrivacy=parent?await db.prepare('SELECT private_comment FROM comments WHERE id=? AND post_id=?').bind(parent,postId).first():null;
  if(owner&&parentPrivacy?.private_comment)return json({error:'Les réponses aux commentaires privés passent par Messages.'},403);
  const inserted=await db.prepare(
    `WITH permission AS (${commentPermissionsSql()})
     INSERT INTO comments (id,post_id,author_id,body,created_at,parent_id,private_comment)
     SELECT ?3,?2,?1,?4,?5,?6,CASE WHEN permission.mode='private' OR parent.private_comment=1 THEN 1 ELSE 0 END
     FROM permission LEFT JOIN comments parent ON parent.id=?6 AND parent.post_id=?2
     WHERE permission.mode<>'off' AND permission.eligible AND
       (?6 IS NULL OR (parent.id IS NOT NULL AND
         (parent.author_id=?1 OR (permission.mode<>'private' AND parent.private_comment=0) OR (?7=1 AND parent.private_comment=0))))
     ON CONFLICT(id) DO NOTHING RETURNING id`
  ).bind(account,postId,input.id,body,Date.now(),parent,Number(owner)).first();
  if (inserted) return json({ posted: true }, 201);
  const existing = await db.prepare('SELECT id FROM comments WHERE id = ? AND post_id = ? AND author_id = ? AND body = ? AND parent_id IS ?')
    .bind(input.id, postId, account, body, parent).first();
  if(existing)return json({posted:true});
  const current=await db.prepare(commentPermissionsSql()).bind(account,postId).first();
  if(!current||current.mode==='off'||!current.eligible)return json({error:'Les permissions de commentaire ont changé.'},403);
  return json({ error: 'Commentaire non publié. Vérifie les permissions.' }, 409);
}

async function publicationReactions(request, db, url, id) {
  const account=request.headers.get('oai-authenticated-user-id');
  if (!account) return json({error:'Connexion requise.'},401);
  const post=await publicationAccess(db,id,account);
  if (!post) return json({error:'Publication introuvable.'},404);
  if (request.method === 'PUT') {
    if (request.headers.get('origin') !== url.origin) return json({error:'Origine refusée.'},403);
    if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return json({error:'Format JSON requis.'},415);
    const input=await readMessageInput(request);
    if (!['like','favorite'].includes(input?.kind) || typeof input.active !== 'boolean') {
      return json({error:'Réaction invalide.'},400);
    }
    const query=input.active
      ? 'INSERT INTO publication_reactions (post_id,account_id,kind) VALUES (?,?,?) ON CONFLICT DO NOTHING'
      : 'DELETE FROM publication_reactions WHERE post_id=? AND account_id=? AND kind=?';
    await db.prepare(query).bind(id,account,input.kind).run();
  } else if (request.method !== 'GET') {
    return json({error:'Méthode non autorisée.'},405);
  }
  const counts=await db.prepare(
    `SELECT COUNT(CASE WHEN kind='like' THEN 1 END) AS likes,
     COUNT(CASE WHEN kind='favorite' THEN 1 END) AS favorites,
     MAX(CASE WHEN kind='like' AND account_id=? THEN 1 ELSE 0 END) AS liked,
     MAX(CASE WHEN kind='favorite' AND account_id=? THEN 1 ELSE 0 END) AS favorite,
     (SELECT COUNT(*) FROM comments WHERE post_id=? AND (?=1 OR author_id=? OR (private_comment=0 AND ?=0))) AS comments
     FROM publication_reactions WHERE post_id=?`
  ).bind(account,account,id,Number(post.owner),account,Number(post.commentMode==='private'||post.commentMode==='off'),id).first();
  return json(counts);
}
