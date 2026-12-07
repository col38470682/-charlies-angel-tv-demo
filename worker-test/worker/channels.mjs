const channelSections = Object.freeze([
  ['entertainment','Divertissement'], ['sports','Sports'], ['news','Actualités et information'],
  ['lifestyle','Style de vie'], ['people','Personnalités'], ['business','Entreprises'], ['organizations','Organisations']
]);

async function channelRecord(db,id){
  const section=channelSections.find(([key])=>key===id);
  if(section)return {id,category:id,name:section[1],description:'',owner_id:null};
  if(!publicationId.test(id))return null;
  return db.prepare('SELECT id,category,name,description,owner_id FROM channels WHERE id=?').bind(id).first();
}

async function channels(request,db,url){
  const account=request.headers.get('oai-authenticated-user-id');
  if(!account)return json({error:'Connexion requise.'},401);
  if(request.method==='GET'){
    const id=url.searchParams.get('id');
    if(id){
      const channel=await channelRecord(db,id);
      if(!channel)return json({error:'Chaîne introuvable.'},404);
      const follow=await db.prepare('SELECT 1 FROM channel_follows WHERE account_id=? AND channel_id=?').bind(account,id).first();
      const {results:posts}=await db.prepare('SELECT id,body,created_at FROM channel_posts WHERE channel_id=? ORDER BY created_at DESC,id DESC LIMIT 100').bind(id).all();
      return json({channel:{id,name:channel.name,description:channel.description,category:channel.category,following:Boolean(follow),owner:channel.owner_id===account},posts});
    }
    const section=url.searchParams.get('category');
    const following=url.searchParams.get('following')==='1';
    if(section&&!channelSections.some(([key])=>key===section))return json({error:'Catégorie introuvable.'},404);
    const {results:subscriptions}=await db.prepare('SELECT channel_id FROM channel_follows WHERE account_id=?').bind(account).all();
    const followed=new Set(subscriptions.map(item=>item.channel_id));
    const {results:records}=await db.prepare(`
      SELECT c.id,c.name,c.description,c.category FROM channels c
      LEFT JOIN channel_follows f ON f.channel_id=c.id AND f.account_id=?1
      WHERE (?2 IS NULL OR c.category=?2) AND (?3=0 OR f.account_id IS NOT NULL OR c.owner_id=?1)
      ORDER BY c.created_at DESC LIMIT 200
    `).bind(account,section,Number(following)).all();
    const thematic=channelSections.filter(([key])=>!following?!section||section===key:followed.has(key))
      .map(([key,name])=>({id:key,name,category:key,description:''}));
    return json({sections:channelSections,channels:[...thematic,...records]});
  }
  if(request.method!=='POST')return json({error:'Méthode non autorisée.'},405);
  const input=await privacyInput(request,url);
  if(!input)return json({error:'Requête invalide.'},400);
  const id=input.id;
  if(input.action==='create'){
    const name=groupText(input.name,60), description=groupText(input.description,240);
    if(typeof id!=='string'||!publicationId.test(id)||!name||!channelSections.some(([key])=>key===input.category)){
      return json({error:'Saisis un nom et choisis une catégorie.'},400);
    }
    const created=await db.prepare(`
      INSERT INTO channels (id,owner_id,category,name,description,created_at) VALUES (?,?,?,?,?,?)
      ON CONFLICT DO NOTHING RETURNING id
    `).bind(id,account,input.category,name,description,Date.now()).first();
    const own=created??await db.prepare('SELECT id FROM channels WHERE id=? AND owner_id=?').bind(id,account).first();
    return own?json({id},created?201:200):json({error:'Chaîne indisponible.'},409);
  }
  if(typeof id!=='string')return json({error:'Chaîne invalide.'},400);
  const channel=await channelRecord(db,id);
  if(!channel)return json({error:'Chaîne introuvable.'},404);
  if(input.action==='follow'&&typeof input.following==='boolean'){
    const statement=input.following
      ?'INSERT INTO channel_follows (account_id,channel_id) VALUES (?,?) ON CONFLICT DO NOTHING'
      :'DELETE FROM channel_follows WHERE account_id=? AND channel_id=?';
    await db.prepare(statement).bind(account,id).run();
    return json({following:input.following});
  }
  if(input.action==='publish'){
    if(channel.owner_id!==account)return json({error:'Seul le propriétaire de la chaîne peut publier.'},403);
    const body=groupText(input.body,1000),postId=input.postId;
    if(!body||typeof postId!=='string'||!publicationId.test(postId))return json({error:'Écris une publication de 1 à 1 000 caractères.'},400);
    const post=await db.prepare(`
      INSERT INTO channel_posts (id,channel_id,body,created_at) VALUES (?,?,?,?)
      ON CONFLICT DO NOTHING RETURNING id
    `).bind(postId,id,body,Date.now()).first();
    const existing=post??await db.prepare('SELECT id FROM channel_posts WHERE id=? AND channel_id=? AND body=?').bind(postId,id,body).first();
    return existing?json({ok:true},post?201:200):json({error:'Identifiant de publication déjà utilisé.'},409);
  }
  return json({error:'Action de chaîne inconnue.'},400);
}
