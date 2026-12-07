const privacyAudiences = ['public','followers','following','only_me'];
const privacyComments = ['public','private','off'];
const commentAudiences = ['everyone','followers','following','tips'];
const defaultAccountPrivacy = { mode: 'public', audience: 'only_me', comments: 'public', commentAudience: 'everyone', usePublicationDefaults: false };

async function accountPrivacy(db, account) {
  const settings=await db.prepare(`
    SELECT mode,audience,comments,comment_audience AS commentAudience,use_publication_defaults AS usePublicationDefaults
    FROM account_privacy WHERE account_id=?
  `).bind(account).first();
  return settings?{...settings,usePublicationDefaults:Boolean(settings.usePublicationDefaults)}:null;
}

function validPublicationPrivacy(input) {
  return privacyAudiences.includes(input?.audience) && privacyComments.includes(input?.comments) &&
    (input.commentAudience===undefined || commentAudiences.includes(input.commentAudience));
}

async function privacyInput(request,url) {
  if (request.headers.get('origin') !== url.origin || request.headers.get('content-type')?.split(';')[0] !== 'application/json') return null;
  return readMessageInput(request);
}

async function privacySettings(request,db,url,account) {
  if (request.method === 'GET') return json({ settings: await accountPrivacy(db,account) ?? defaultAccountPrivacy });
  if (request.method !== 'PUT') return json({error:'Méthode non autorisée.'},405);
  const input=await privacyInput(request,url);
  if (!validPublicationPrivacy(input) || !['public','private'].includes(input.mode) ||
    (input.usePublicationDefaults!==undefined && typeof input.usePublicationDefaults!=='boolean')) return json({error:'Réglages invalides.'},400);
  const settings=await db.prepare(`
    INSERT INTO account_privacy (account_id,mode,audience,comments,comment_audience,use_publication_defaults)
    VALUES (?1,?2,?3,?4,COALESCE(?5,'everyone'),COALESCE(?6,0))
    ON CONFLICT(account_id) DO UPDATE SET mode=excluded.mode,audience=excluded.audience,comments=excluded.comments,
      comment_audience=COALESCE(?5,account_privacy.comment_audience),
      use_publication_defaults=COALESCE(?6,account_privacy.use_publication_defaults)
    RETURNING mode,audience,comments,comment_audience AS commentAudience,use_publication_defaults AS usePublicationDefaults
  `).bind(account,input.mode,input.audience,input.comments,input.commentAudience??null,
    input.usePublicationDefaults===undefined?null:Number(input.usePublicationDefaults)).first();
  return json({settings:{...settings,usePublicationDefaults:Boolean(settings.usePublicationDefaults)}});
}

const publicationAudienceSql="COALESCE(pp.audience, CASE WHEN p.gifts_shared THEN 'public' ELSE 'only_me' END)";
function publicationVisibilitySql(viewer) {
  const follower=`EXISTS(SELECT 1 FROM account_follows f WHERE f.follower_id=${viewer} AND f.followed_id=p.account_id)`;
  const following=`EXISTS(SELECT 1 FROM account_follows f WHERE f.follower_id=p.account_id AND f.followed_id=${viewer})`;
  return `NOT ${contactPairView('blocked_contact_pairs',viewer,'p.account_id')}
    AND (p.account_id=${viewer} OR (
      (COALESCE(ap.mode,'public')<>'private' OR ${follower})
      AND (${publicationAudienceSql}='public'
        OR (${publicationAudienceSql}='followers' AND ${follower})
        OR (${publicationAudienceSql}='following' AND ${following}))
    ))`;
}

async function publicationAccess(db,id,account) {
  const post=await db.prepare(`
    SELECT p.id,p.account_id,p.media_type,p.caption,p.created_at,
      (SELECT NULLIF(trim(profile.name),'') FROM profiles profile WHERE profile.account_id=p.account_id) AS author,
      p.gifts_shared,p.allow_repost,p.allow_library_save,p.allow_sound_reuse,COALESCE(p.starter_sound_id,p.sound_source_id) AS sound_source_id,ap.mode AS account_mode,pp.audience,pp.comments AS comment_mode,pp.comment_audience,
      EXISTS (SELECT 1 FROM account_follows f WHERE f.follower_id=?1 AND f.followed_id=p.account_id) AS follower
    FROM publications p LEFT JOIN publication_privacy pp ON pp.post_id=p.id
    LEFT JOIN account_privacy ap ON ap.account_id=p.account_id WHERE p.id=?2 AND ${publicationVisibilitySql('?1')}
  `).bind(account,id).first();
  if(!post)return null;
  post.owner=post.account_id===account;
  const audience=post.audience??(post.gifts_shared?'public':'only_me');
  post.effectiveAudience=audience;
  post.commentMode=post.comment_mode??null;
  return post;
}
function publicationBadgeSettings(post){
  return {audience:post.effectiveAudience,account_mode:post.account_mode,comment_mode:post.comment_mode,
    comment_audience:post.comment_audience,gifts_shared:post.gifts_shared,allow_repost:post.allow_repost,allow_library_save:post.allow_library_save};
}

async function publicationSettings(request,db,url,id,account) {
  const post=await publicationAccess(db,id,account);
  if(!post)return json({error:'Publication indisponible.'},404);
  if(request.method==='GET')return json({
    post:{id,media_type:post.media_type,caption:post.caption,sound_source_id:post.sound_source_id,...publicationBadgeSettings(post)},
    owner:post.owner,canFollow:!post.owner,following:Boolean(post.follower),
    settings:post.owner?{audience:post.effectiveAudience,comments:post.commentMode??'public',
      commentAudience:post.comment_audience??'everyone',allowRepost:Boolean(post.allow_repost),voluntaryGifts:Boolean(post.gifts_shared),allowLibrarySave:Boolean(post.allow_library_save),
      allowSoundReuse:Boolean(post.allow_sound_reuse),canManageSound:post.media_type.startsWith('video/')&&!post.sound_source_id}:null,
    gifts:Boolean(post.gifts_shared)
  });
  const input=await privacyInput(request,url);
  if(request.method==='POST'){
    if(post.owner||typeof input?.follow!=='boolean')return json({error:'Abonnement indisponible.'},403);
    await setAccountFollow(db,account,post.account_id,input.follow);
    return json({following:input.follow});
  }
  if(request.method!=='PUT'||!post.owner)return json({error:'Réglage réservé au propriétaire.'},403);
  if(!validPublicationPrivacy(input)||['allowRepost','voluntaryGifts','allowLibrarySave','allowSoundReuse'].some(key=>input[key]!==undefined&&typeof input[key]!=='boolean')){
    return json({error:'Réglages invalides.'},400);
  }
  if(input.allowSoundReuse!==undefined&&(!post.media_type.startsWith('video/')||post.sound_source_id)){
    return json({error:'Seul le son d’une vidéo originale peut être réutilisé.'},400);
  }
  const privacy=db.prepare(`
    INSERT INTO publication_privacy (post_id,audience,comments,comment_audience) VALUES (?,?,?,?)
    ON CONFLICT(post_id) DO UPDATE SET audience=excluded.audience,comments=excluded.comments,
      comment_audience=COALESCE(excluded.comment_audience,publication_privacy.comment_audience)
  `).bind(id,input.audience,input.comments,input.commentAudience??null);
  const flags=[input.allowRepost,input.voluntaryGifts,input.allowLibrarySave,input.allowSoundReuse];
  if(flags.every(value=>value===undefined))await privacy.run();
  else await db.batch([privacy,db.prepare(`
    UPDATE publications SET allow_repost=COALESCE(?,allow_repost),gifts_shared=COALESCE(?,gifts_shared),
      allow_library_save=COALESCE(?,allow_library_save),allow_sound_reuse=COALESCE(?,allow_sound_reuse)
    WHERE id=? AND account_id=?
  `).bind(...flags.map(value=>value===undefined?null:Number(value)),id,account)]);
  const updated=await publicationAccess(db,id,account);
  return json({saved:true,post:publicationBadgeSettings(updated)});
}

async function publicationLibrary(request,db,url,account,id) {
  if(request.method==='GET'){
    if(!id){
      const {results}=await db.prepare(`
        SELECT p.id,p.media_type,p.caption,COALESCE(p.starter_sound_id,p.sound_source_id) AS sound_source_id,l.saved_at FROM publication_library l
        JOIN publications p ON p.id=l.post_id
        LEFT JOIN publication_privacy pp ON pp.post_id=p.id
        LEFT JOIN account_privacy ap ON ap.account_id=p.account_id
        WHERE l.account_id=?1 AND p.allow_library_save=1 AND ${publicationVisibilitySql('?1')}
        ORDER BY l.saved_at DESC,l.post_id LIMIT 100
      `).bind(account).all();
      return json({items:results});
    }
    const post=await publicationAccess(db,id,account);
    if(!post)return json({error:'Publication indisponible.'},404);
    const saved=post.allow_library_save&&await db.prepare(
      'SELECT 1 FROM publication_library WHERE account_id=? AND post_id=?'
    ).bind(account,id).first();
    return json({allowed:Boolean(post.allow_library_save),saved:Boolean(saved)});
  }
  if(request.method!=='PUT'||!id)return json({error:'Méthode non autorisée.'},405);
  const input=await privacyInput(request,url);
  if(typeof input?.save!=='boolean')return json({error:'Réglage invalide.'},400);
  if(!input.save){
    await db.prepare('DELETE FROM publication_library WHERE account_id=? AND post_id=?').bind(account,id).run();
    return json({saved:false});
  }
  const saved=await db.prepare(`
    INSERT INTO publication_library (account_id,post_id,saved_at)
    SELECT ?1,p.id,?3 FROM publications p
    LEFT JOIN publication_privacy pp ON pp.post_id=p.id
    LEFT JOIN account_privacy ap ON ap.account_id=p.account_id
    WHERE p.id=?2 AND p.allow_library_save=1 AND ${publicationVisibilitySql('?1')}
    ON CONFLICT(account_id,post_id) DO UPDATE SET saved_at=publication_library.saved_at
    RETURNING post_id
  `).bind(account,id,Date.now()).first();
  return saved?json({saved:true}):json({error:'Cette publication n’est pas autorisée dans ta bibliothèque.'},403);
}

async function visiblePublicationReposts(db,owner,viewer) {
  const {results}=await db.prepare(`
    SELECT p.id,p.media_type,p.caption,COALESCE(NULLIF(profiles.name,''),'Membre') AS author,
      r.created_at AS reposted_at
    FROM publication_reposts r JOIN publications p ON p.id=r.post_id
    LEFT JOIN publication_privacy pp ON pp.post_id=p.id
    LEFT JOIN account_privacy ap ON ap.account_id=p.account_id
    LEFT JOIN profiles ON profiles.account_id=p.account_id
    WHERE r.account_id=?1 AND p.allow_repost=1 AND ${publicationAudienceSql}<>'only_me'
      AND ${publicationVisibilitySql('?2')}
    ORDER BY r.created_at DESC,r.post_id DESC LIMIT 100
  `).bind(owner,viewer).all();
  return results;
}

async function publicationRepost(request,db,url,account,id) {
  if(!id){
    if(request.method!=='GET')return json({error:'Méthode non autorisée.'},405);
    return json({reposts:await visiblePublicationReposts(db,account,account)});
  }
  if(request.method==='GET'){
    const post=await publicationAccess(db,id,account);
    if(!post)return json({error:'Publication indisponible.'},404);
    const repost=await db.prepare('SELECT 1 FROM publication_reposts WHERE account_id=? AND post_id=?').bind(account,id).first();
    return json({canRepost:!post.owner&&Boolean(post.allow_repost),reposted:Boolean(repost)});
  }
  if(request.method!=='PUT')return json({error:'Méthode non autorisée.'},405);
  const input=await privacyInput(request,url);
  if(typeof input?.active!=='boolean')return json({error:'Action invalide.'},400);
  if(!input.active){
    await db.prepare('DELETE FROM publication_reposts WHERE account_id=? AND post_id=?').bind(account,id).run();
    return json({reposted:false});
  }
  const repost=await db.prepare(`
    INSERT INTO publication_reposts(account_id,post_id,created_at)
    SELECT ?1,p.id,?3 FROM publications p
    LEFT JOIN publication_privacy pp ON pp.post_id=p.id
    LEFT JOIN account_privacy ap ON ap.account_id=p.account_id
    WHERE p.id=?2 AND p.account_id<>?1 AND p.allow_repost=1
      AND ${publicationVisibilitySql('?1')}
    ON CONFLICT(account_id,post_id) DO UPDATE SET created_at=publication_reposts.created_at
    RETURNING post_id
  `).bind(account,id,Date.now()).first();
  return repost?json({reposted:true}):json({error:'Republication non autorisée ou publication indisponible.'},403);
}

const freeGiftSymbols = ['🌹', '⭐'];
const maxUpload = 25 * 1024 * 1024;
const mediaTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime', 'video/webm']);
const publicationId = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function recognizedMedia(type, bytes) {
  const text = (offset, length) => String.fromCharCode(...bytes.slice(offset, offset + length));
  switch (type) {
    case 'image/jpeg': return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    case 'image/png': return bytes[0] === 137 && text(1, 7) === 'PNG\r\n\x1a\n';
    case 'image/webp': return text(0, 4) === 'RIFF' && text(8, 4) === 'WEBP';
    case 'audio/webm':
    case 'video/webm': return bytes[0] === 26 && bytes[1] === 69 && bytes[2] === 223 && bytes[3] === 163;
    case 'audio/mpeg': return text(0,3)==='ID3'||(bytes[0]===255&&(bytes[1]&224)===224);
    case 'audio/wav':
    case 'audio/x-wav': return text(0,4)==='RIFF'&&text(8,4)==='WAVE';
    default: return bytes.length >= 16 && text(4, 4) === 'ftyp';
  }
}

async function publications(request, env, url, accountId) {
  const selectPosts=`
    SELECT p.id,p.media_type,p.caption,p.created_at,p.gifts_shared,p.allow_repost,p.allow_library_save,COALESCE(p.starter_sound_id,p.sound_source_id) AS sound_source_id,ap.mode AS account_mode,
      pp.comments AS comment_mode,pp.comment_audience,
      ${publicationAudienceSql} AS audience,
      EXISTS (SELECT 1 FROM publication_reactions r WHERE r.post_id=p.id AND r.account_id=p.account_id AND r.kind='favorite') AS favorite
    FROM publications p LEFT JOIN publication_privacy pp ON pp.post_id=p.id
    LEFT JOIN account_privacy ap ON ap.account_id=p.account_id
    WHERE p.account_id=?1`;
  const getPost=id=>env.DB.prepare(selectPosts+' AND p.id=?2').bind(accountId,id).first();
  if (request.method === 'GET') {
    const {results}=await env.DB.prepare(selectPosts+' ORDER BY p.created_at DESC,p.id DESC LIMIT 100').bind(accountId).all();
    return json({ posts: results });
  }
  if (request.method !== 'POST') return json({ error: 'Méthode non autorisée.' }, 405);
  if (request.headers.get('origin') !== url.origin) return json({ error: 'Origine refusée.' }, 403);
  const type = request.headers.get('content-type');
  if (!mediaTypes.has(type)) return json({ error: 'Choisis un fichier JPEG, PNG, WebP, MP4, MOV ou WebM.' }, 415);
  const id = request.headers.get('x-publication-id');
  if (!id || !publicationId.test(id)) return json({ error: 'Identifiant de publication invalide.' }, 400);
  let caption;
  try { caption = decodeURIComponent(request.headers.get('x-caption') ?? '').trim(); }
  catch { return json({ error: 'Légende invalide.' }, 400); }
  if (caption.length > 280) return json({ error: 'La légende est limitée à 280 caractères.' }, 400);
  let creationPrivacy=null;
  let voluntaryGifts=false,allowLibrarySave=false;
  const privacyHeader=request.headers.get('x-publication-privacy');
  if(privacyHeader!==null){
    let settings;
    try{settings=JSON.parse(privacyHeader);}
    catch{return json({error:'Réglages de publication invalides.'},400);}
    if(!validPublicationPrivacy(settings)||!commentAudiences.includes(settings.commentAudience)||
      ['voluntaryGifts','allowLibrarySave'].some(key=>settings[key]!==undefined&&typeof settings[key]!=='boolean')){
      return json({error:'Réglages de publication invalides.'},400);
    }
    const {audience,comments,commentAudience}=settings;
    creationPrivacy=JSON.stringify({audience,comments,commentAudience});
    voluntaryGifts=settings.voluntaryGifts===true;
    allowLibrarySave=settings.allowLibrarySave===true;
  }
  const existing=await getPost(id);
  if (existing) return json({ post: existing });
  const soundId=request.headers.get('x-sound-source');
  const starter=starterTrackFor(soundId);
  if(soundId!==null){
    if(!type.startsWith('video/')||soundId===id||(!starter&&!publicationId.test(soundId))){
      return json({error:'Choisis une vidéo pour utiliser ce son.'},400);
    }
    if(!starter&&!reusablePublicationSound(await publicationAccess(env.DB,soundId,accountId)))return json({error:'Ce son n’est plus disponible pour la réutilisation.'},403);
  }
  const blob = await readPublicationMedia(request,type);
  if (blob instanceof Response) return blob;
  const key = accountId + '/' + id;
  const object = await env.BUCKET.put(key, blob, {
    onlyIf: { etagDoesNotMatch: '*' }, httpMetadata: { contentType: type },
    customMetadata: { caption, createdAt: String(Date.now()) }
  }) ?? await env.BUCKET.head(key);
  if (!object) throw new Error('Upload unavailable');
  await env.DB.prepare(
    'INSERT INTO publications (id, account_id, media_type, caption, created_at, creation_privacy, gifts_shared, sound_source_id, allow_library_save, starter_sound_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING'
  ).bind(id, accountId, object.httpMetadata.contentType, object.customMetadata.caption, Number(object.customMetadata.createdAt),creationPrivacy,Number(voluntaryGifts),starter?null:soundId,Number(allowLibrarySave),starter?.id??null).run();
  const post=await getPost(id);
  if (!post) {
    await env.BUCKET.delete(key);
    return json({ error: 'Relance la publication.' }, 409);
  }
  return json({ post }, 201);
}

async function readPublicationMedia(request,type,recognize=recognizedMedia) {
  if (Number(request.headers.get('content-length')) > maxUpload) return json({ error: 'Fichier limité à 25 Mo.' }, 413);
  const reader = request.body?.getReader();
  if (!reader) return json({ error: 'Choisis un fichier.' }, 400);
  const chunks = [];
  let length = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > maxUpload) {
      await reader.cancel();
      return json({ error: 'Fichier limité à 25 Mo.' }, 413);
    }
    chunks.push(value);
  }
  const blob = new Blob(chunks);
  const header = new Uint8Array(await blob.slice(0, 16).arrayBuffer());
  if (!recognize(type, header)) return json({ error: 'Le fichier ne correspond pas au format indiqué.' }, 415);
  return blob;
}

async function publicationMedia(request, env, accountId, id) {
  const row = await publicationAccess(env.DB,id,accountId);
  if (!row) return new Response(null, { status: 404 });
  return storedMedia(request,env.BUCKET,row.account_id + '/' + id,row.media_type);
}

function starterTrackFor(id){
  return typeof id==='string'&&id.startsWith('catv-')?starterTracks.find(track=>track.id===id):undefined;
}

function starterSoundCitation(track){
  return {id:track.id,caption:track.title,author:'Charlie’s Angel TV',publishedAt:'2026-12-06',
    style:track.style,sourceType:'starter',sourcePath:'/api/starter-sounds/'+track.id};
}

function publicationSoundCitation(post){
  const publishedAt=Number.isFinite(post.created_at)?new Date(post.created_at).toISOString():null;
  return {id:post.id,caption:post.caption?.trim()||'Son original',author:post.author??null,
    publishedAt,sourceType:'publication',sourcePath:'/?publication='+encodeURIComponent(post.id)};
}

function starterSoundMedia(request,track){
  const bytes=Uint8Array.from(atob(track.audio),character=>character.charCodeAt(0));
  const bucket={
    head:()=>({size:bytes.length}),
    get:(_key,options)=>({
      size:bytes.length,
      body:options?bytes.subarray(options.range.offset,options.range.offset+options.range.length):bytes
    })
  };
  return storedMedia(request,bucket,track.id,'audio/mpeg');
}

function reusablePublicationSound(post){
  return Boolean(post?.media_type.startsWith('video/')&&!post.sound_source_id&&
    post.allow_sound_reuse&&post.effectiveAudience!=='only_me');
}

async function publicationSoundCatalog(request,db,url,account){
  if(request.method!=='GET')return json({error:'Méthode non autorisée.'},405);
  const query=(url.searchParams.get('q')??'').trim().slice(0,100);
  const {results}=await db.prepare(`
    SELECT p.id,p.caption,p.created_at,NULLIF(trim(profile.name),'') AS author
    FROM publications p
    LEFT JOIN profiles profile ON profile.account_id=p.account_id
    LEFT JOIN publication_privacy pp ON pp.post_id=p.id
    LEFT JOIN account_privacy ap ON ap.account_id=p.account_id
    WHERE p.allow_sound_reuse=1 AND p.sound_source_id IS NULL AND p.starter_sound_id IS NULL AND p.media_type LIKE 'video/%'
      AND ${publicationAudienceSql}<>'only_me' AND ${publicationVisibilitySql('?1')}
      AND (?2='' OR instr(lower(p.caption),lower(?2))>0 OR instr(lower(profile.name),lower(?2))>0)
    ORDER BY p.created_at DESC,p.id DESC LIMIT 20
  `).bind(account,query).all();
  const term=query.toLocaleLowerCase('fr');
  const originals=starterTracks.map(starterSoundCitation)
    .filter(track=>[track.caption,track.author,track.style].some(value=>value.toLocaleLowerCase('fr').includes(term)));
  return json({sounds:[...originals,...results.map(publicationSoundCitation)].slice(0,20)});
}

async function publicationSound(request,env,url,account,id,media){
  const db=env.DB;
  const post=await publicationAccess(db,id,account);
  const unavailable=()=>json({error:'Son indisponible.'},404);
  if(!post?.media_type.startsWith('video/'))return unavailable();
  if(request.method==='PUT'&&!media){
    if(!post.owner||post.sound_source_id)return json({error:'Réglage réservé à l’auteur de la vidéo originale.'},403);
    const input=await privacyInput(request,url);
    if(typeof input?.allow!=='boolean')return json({error:'Réglage invalide.'},400);
    await db.prepare('UPDATE publications SET allow_sound_reuse=? WHERE id=? AND account_id=?')
      .bind(Number(input.allow),id,account).run();
    post.allow_sound_reuse=Number(input.allow);
  }else if(request.method!=='GET'){
    return json({error:'Méthode non autorisée.'},405);
  }
  const starter=starterTrackFor(post.sound_source_id);
  if(starter){
    if(media)return starterSoundMedia(request,starter);
    return json({source:starterSoundCitation(starter),canUse:true,canManage:false,allowed:true});
  }
  const source=post.sound_source_id?await publicationAccess(db,post.sound_source_id,account):post;
  if(post.sound_source_id&&!reusablePublicationSound(source))return unavailable();
  if(media){
    if(!post.sound_source_id)return unavailable();
    return storedMedia(request,env.BUCKET,source.account_id+'/'+source.id,source.media_type);
  }
  return json({source:publicationSoundCitation(source),canUse:reusablePublicationSound(source),
    canManage:post.owner&&!post.sound_source_id,allowed:Boolean(source.allow_sound_reuse)});
}

async function reportPublicationCopy(request,db,url,account,id){
  if(request.method!=='POST')return json({error:'Méthode non autorisée.'},405);
  const input=await privacyInput(request,url);
  const {source,kind,start,end,details}=input??{};
  const hasRange=start!==null||end!==null;
  if(typeof source!=='string'||!publicationId.test(source)||source===id||
    !['sound','image','both'].includes(kind)||typeof details!=='string'||details.length>500||
    (hasRange&&(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end<=start))){
    return json({error:'Vérifie la publication originale, le motif et le minutage.'},400);
  }
  const [target,original]=await Promise.all([publicationAccess(db,id,account),publicationAccess(db,source,account)]);
  if(!target||target.owner||!original?.owner)return json({error:'La publication signalée ou ton original est indisponible.'},404);
  const targetVideo=target.media_type.startsWith('video/');
  if((hasRange&&!targetVideo)||(kind!=='image'&&(!targetVideo||!original.media_type.startsWith('video/')))){
    return json({error:'Le son et le minutage concernent les publications vidéo.'},400);
  }
  const report=await db.prepare(`
    INSERT INTO publication_copy_reports (id,reporter_id,target_id,source_id,kind,start_seconds,end_seconds,details,created_at)
    VALUES (?,?,?,?,?,?,?,?,?)
    ON CONFLICT (reporter_id,target_id,source_id,kind) DO NOTHING
    RETURNING id
  `).bind(crypto.randomUUID(),account,id,source,kind,start,end,details.trim(),Date.now()).first();
  return json({received:true,duplicate:!report},report?201:200);
}

async function storedMedia(request,bucket,key,type,disposition='inline') {
  const rangeHeader = request.headers.get('range');
  const match = rangeHeader?.match(/^bytes=(\d*)-(\d*)$/);
  let range;
  if (match && (match[1] || match[2])) {
    const meta = await bucket.head(key);
    if (!meta) return new Response(null, { status: 404 });
    const start = match[1] ? Number(match[1]) : Math.max(0, meta.size - Number(match[2]));
    const end = match[1] && match[2] ? Math.min(Number(match[2]), meta.size - 1) : meta.size - 1;
    if (!Number.isSafeInteger(start) || end < start || start >= meta.size) {
      return new Response(null, { status: 416, headers: { 'content-range': 'bytes */' + meta.size } });
    }
    range = { offset: start, length: end - start + 1 };
  }
  const object = await bucket.get(key, range ? { range } : undefined);
  if (!object) return new Response(null, { status: 404 });
  const headers = {
    ...privateHeaders, 'content-type': type, 'accept-ranges': 'bytes',
    'content-length': String(range?.length ?? object.size), 'content-disposition':disposition,'x-content-type-options': 'nosniff'
  };
  if (range) headers['content-range'] = 'bytes ' + range.offset + '-' + (range.offset + range.length - 1) + '/' + object.size;
  return new Response(object.body, { status: range ? 206 : 200, headers });
}

async function publicationGifts(request, db, url, postId) {
  const sender = request.headers.get('oai-authenticated-user-id');
  if (!sender) return json({ error: 'Connexion requise.' }, 401);
  const access=await publicationAccess(db,postId,sender);
  if(!access)return json({ error: 'Publication indisponible.' }, 404);
  const post = await db.prepare(`
    SELECT p.account_id, p.media_type, p.caption, p.gifts_shared, COALESCE(a.name, 'Créateur TV') AS recipient
    FROM publications p LEFT JOIN profiles a ON a.account_id = p.account_id
    WHERE p.id = ? AND (p.account_id = ? OR p.gifts_shared = 1)
  `).bind(postId, sender).first();
  if (!post) return json({ error: 'Publication indisponible.' }, 404);
  const owner = post.account_id === sender;
  if (request.method === 'GET') {
    const { results: history } = owner ? await db.prepare(`
      SELECT g.gift, g.test_cost, g.created_at, COALESCE(p.name, 'Membre TV') AS sender
      FROM publication_gifts g LEFT JOIN profiles p ON p.account_id = g.sender_id
      WHERE g.post_id = ? ORDER BY g.created_at DESC, g.id DESC LIMIT 100
    `).bind(postId).all() : { results: [] };
    return json({
      owner, shared: Boolean(post.gifts_shared), recipient: post.recipient, history,
      recipientLevel: (await giftProgress(db, post.account_id, 'receive')).level,
      post: { id: postId, media_type: post.media_type, caption: post.caption }
    });
  }
  if (!['PUT', 'POST'].includes(request.method)) return json({ error: 'Méthode non autorisée.' }, 405);
  if (request.headers.get('origin') !== url.origin) return json({ error: 'Origine refusée.' }, 403);
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return json({ error: 'Format JSON requis.' }, 415);
  const input = await readMessageInput(request);
  if (request.method === 'PUT') {
    if (!owner) return json({ error: 'Réglage réservé au créateur.' }, 403);
    if (typeof input?.shared !== 'boolean') return json({ error: 'Réglage invalide.' }, 400);
    await db.prepare('UPDATE publications SET gifts_shared = ? WHERE id = ? AND account_id = ?')
      .bind(Number(input.shared), postId, sender).run();
    const updated=await publicationAccess(db,postId,sender);
    return json({ shared:input.shared,post:publicationBadgeSettings(updated) });
  }
  if (owner) return json({ error: 'Choisis une publication d’un autre créateur.' }, 403);
  if (typeof input?.id !== 'string' || !publicationId.test(input.id) || !validGift(input, input.gift)) {
    return json({ error: 'Cadeau invalide.' }, 400);
  }
  const cost = giftTestCost(input, input.gift);
  if (cost && await priorTestGift(db, sender, input.id, 'publication', postId, input.gift)) return json({ sent: true });
  const locked = await giftLevelRestriction(db, sender, post.account_id, input.gift);
  if (locked) return locked;
  const inserted = await db.prepare(`
    INSERT INTO publication_gifts (id, post_id, sender_id, gift, created_at, test_cost)
    SELECT ?, id, ?, ?, ?, ? FROM publications WHERE id = ? AND gifts_shared = 1 AND account_id <> ?
      AND (? = 0 OR (
        COALESCE((SELECT SUM(delta) FROM test_wallet_entries WHERE account_id = ?), 0) >= ?
        AND NOT EXISTS (SELECT 1 FROM test_wallet_entries WHERE id = ?)
      ))
    ON CONFLICT(id) DO NOTHING RETURNING id
  `).bind(input.id, sender, input.gift, Date.now(), cost, postId, sender, cost, sender, cost, input.id).first();
  if (inserted) return json({ sent: true }, 201);
  const previous = await db.prepare('SELECT id FROM publication_gifts WHERE id = ? AND post_id = ? AND sender_id = ? AND gift = ? AND test_cost = ?')
    .bind(input.id, postId, sender, input.gift, cost).first();
  if (previous) return json({ sent: true });
  return cost && await testWalletBalance(db, sender) < cost
    ? json({ error: 'Solde insuffisant. Simule une recharge pour continuer.' }, 409)
    : json({ error: 'Envoi impossible.' }, 409);
}

const testGiftPrices = { '🌹': 10, '⭐': 25, '👏': 50, '🏆': 100, '👑': 250, '🎆': 500,
  'heart-red': 1, 'heart-ribbon': 2, 'heart-spark': 5, 'heart-pulse': 10, 'heart-bloom': 25, 'heart-red-beat': 50, 'heart-spark-beat': 75, 'heart-burst': 100, 'heart-star-rain': 125, 'heart-ribbon-spin': 150, 'heart-ribbon-grand': 200, 'heart-kiss-stars': 250, 'heart-kiss-flower': 300 };

const giftRequiredLevels = { '🌹': 1, '⭐': 1, '👏': 2, '🏆': 3, '👑': 4, '🎆': 5,
  'heart-red': 1, 'heart-ribbon': 1, 'heart-spark': 1, 'heart-pulse': 1, 'heart-bloom': 1, 'heart-red-beat': 2, 'heart-spark-beat': 2, 'heart-burst': 3, 'heart-star-rain': 3, 'heart-ribbon-spin': 3, 'heart-ribbon-grand': 3, 'heart-kiss-stars': 4, 'heart-kiss-flower': 4 };
const giftLevelThresholds = [0, 3, 10, 25, 50];

async function giftProgress(db, account, direction = 'send') {
  const column = direction === 'receive' ? 'recipient_id' : 'account_id';
  const { total } = await db.prepare('SELECT COUNT(*) AS total FROM test_wallet_entries WHERE ' + column + ' = ? AND delta < 0')
    .bind(account).first();
  const level = giftLevelThresholds.filter(threshold => total >= threshold).length;
  return { level, total, next: giftLevelThresholds[level] ?? null };
}

async function giftLevelRestriction(db, sender, recipient, gift) {
  const required = giftRequiredLevels[gift];
  if (required === 1) return null;
  const [send, receive] = await Promise.all([giftProgress(db, sender), giftProgress(db, recipient, 'receive')]);
  if (send.level < required) return json({ error: 'Niveau d’envoi ' + required + ' requis.' }, 403);
  if (receive.level < required) return json({ error: 'Le bénéficiaire doit atteindre le niveau de réception ' + required + '.' }, 403);
  return null;
}

function validGift(input, gift) {
  return typeof gift === 'string' && (input.simulated === true
    ? Object.hasOwn(testGiftPrices, gift)
    : freeGiftSymbols.includes(gift));
}

function giftTestCost(input, gift) {
  return input.simulated === true ? testGiftPrices[gift] : 0;
}

async function testWalletBalance(db, account) {
  const row = await db.prepare('SELECT COALESCE(SUM(delta), 0) AS balance FROM test_wallet_entries WHERE account_id = ?')
    .bind(account).first();
  return row.balance;
}

function priorTestGift(db, account, id, context, target, gift) {
  return db.prepare('SELECT id FROM test_wallet_entries WHERE id = ? AND account_id = ? AND context = ? AND target = ? AND gift = ?')
    .bind(id, account, context, target, gift).first();
}

async function testWallet(request, db, url, env) {
  const account = request.headers.get('oai-authenticated-user-id');
  if (!account) return json({ error: 'Connexion requise.' }, 401);
  if (request.method === 'POST') {
    if (request.headers.get('origin') !== url.origin) return json({ error: 'Origine refusée.' }, 403);
    if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return json({ error: 'Format JSON requis.' }, 415);
    const input = await readMessageInput(request);
    if (typeof input?.id !== 'string' || !publicationId.test(input.id) || ![100, 250, 500].includes(input.amount)) {
      return json({ error: 'Recharge de test invalide.' }, 400);
    }
    await db.prepare(`
      INSERT INTO test_wallet_entries (id, account_id, delta, context, created_at)
      VALUES (?, ?, ?, 'recharge', ?) ON CONFLICT(id) DO NOTHING
    `).bind(input.id, account, input.amount, Date.now()).run();
    const recharge = await db.prepare("SELECT id FROM test_wallet_entries WHERE id = ? AND account_id = ? AND delta = ? AND context = 'recharge'")
      .bind(input.id, account, input.amount).first();
    if (!recharge) return json({ error: 'Recharge impossible.' }, 409);
    return json({ balance: await testWalletBalance(db, account) });
  }
  if (request.method !== 'GET') return json({ error: 'Méthode non autorisée.' }, 405);
  const { results: history } = await db.prepare(`
    SELECT e.id, e.delta, e.context, EXISTS (SELECT 1 FROM stripe_test_orders s WHERE e.id = 'stripe:' || s.id) AS stripe_test, e.id LIKE 'tranzak:%' AS tranzak_test, e.target, e.gift, e.created_at, e.recipient_id = ? AS received,
      COALESCE(sender.name, 'Membre TV') AS sender, COALESCE(recipient.name, 'Créateur TV') AS recipient,
      p.media_type, p.caption
    FROM test_wallet_entries e
    LEFT JOIN profiles sender ON sender.account_id = e.account_id
    LEFT JOIN profiles recipient ON recipient.account_id = e.recipient_id
    LEFT JOIN publications p ON e.context = 'publication' AND p.id = e.target AND p.account_id = e.recipient_id AND e.recipient_id = ?
    WHERE e.account_id = ? OR e.recipient_id = ?
    ORDER BY e.created_at DESC, e.id DESC LIMIT 100
  `).bind(account, account, account, account).all();
  const { results: pendingStripeOrders } = stripeTestKey(env) ? await db.prepare(`
    SELECT s.id, s.tokens FROM stripe_test_orders s WHERE s.account_id = ? AND s.session_id IS NOT NULL
      AND s.created_at > ? AND NOT EXISTS (SELECT 1 FROM test_wallet_entries e WHERE e.id = 'stripe:' || s.id)
    ORDER BY s.created_at DESC LIMIT 5
  `).bind(account, Date.now() - 7 * 86400000).all() : { results: [] };
  const { results: pendingTranzakOrders } = tranzakTestKey(env) ? await db.prepare(`
    SELECT t.id, t.tokens, t.network FROM tranzak_test_orders t WHERE t.account_id = ?
      AND t.created_at > ? AND NOT EXISTS (SELECT 1 FROM test_wallet_entries e WHERE e.id = 'tranzak:' || t.id)
    ORDER BY t.created_at DESC LIMIT 5
  `).bind(account, Date.now() - 7 * 86400000).all() : { results: [] };
  return json({
    balance: await testWalletBalance(db, account), history, prices: testGiftPrices, giftLevels: giftRequiredLevels, giftProgress: await giftProgress(db, account), receiveGiftProgress: await giftProgress(db, account, 'receive'),
    stripePacks: stripeTestKey(env) ? eligiblePackPrices('stripe') : null, pendingStripeOrders,
    tranzakPacks: tranzakTestKey(env) ? eligiblePackPrices('tranzak') : null, pendingTranzakOrders
  });
}
