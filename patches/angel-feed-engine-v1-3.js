// Angel Feed Engine 1.3 — integrity, fair discovery and owner insights. Requires 1.2 plus integrity schema.
// Existing account authentication, page identity and publication visibility remain authoritative.
(function installAngelFeedEngineV13(){
  if(typeof page!=='string'||page.includes('catv-angel-feed-engine-v1-3'))return;
  if(!page.includes('catv-angel-feed-engine-v1-2'))throw Error('Angel Feed 1.3 requires 1.2');
  const oldStart=page.lastIndexOf('<script>(function browserFeed(){');
  const oldEnd=page.indexOf('})();</script>',oldStart);
  if(oldStart<0||oldEnd<oldStart)throw Error('Angel Feed 1.2 client not found');
  if(typeof publications!=='function'||typeof publicationVisibilitySql!=='function')throw Error('Angel Feed: unsupported Worker');

  const WATCH_TTL=30*86400000;
  function shieldDevice(request,env){
    if(env.ANGEL_SHIELD_INSTALLATION!=='on')return {on:false,key:null};
    const key=typeof bindShieldInstallation==='function'?request.headers.get('x-angel-shield-installation'):null;
    return {on:true,key:/^[a-f0-9]{64}$/.test(key||'')?key:null};
  }
  const integrityLimits={reaction:[40,240],share:[10,50],watch:[30,300]};
  const rootExpr=actor=>`COALESCE((SELECT owner_id FROM account_pages WHERE actor_id=${actor}),${actor})`;
  async function rootFor(db,actor){return (await db.prepare('SELECT '+rootExpr('?1')+' AS root').bind(actor).first()).root}
  async function consumeBudget(db,actor,action){
    const now=Date.now(),minute=Math.floor(now/60000),hour=Math.floor(now/3600000);
    const root=await rootFor(db,actor),[perMinute,perHour]=integrityLimits[action];
    const row=await db.prepare(`
      INSERT INTO angel_feed_integrity_budget(root_id,action,minute_bucket,minute_count,hour_bucket,hour_count,updated_at)
      VALUES (?1,?2,?3,1,?4,1,?5)
      ON CONFLICT(root_id,action) DO UPDATE SET
        minute_count=CASE WHEN minute_bucket=excluded.minute_bucket THEN minute_count+1 ELSE 1 END,
        hour_count=CASE WHEN hour_bucket=excluded.hour_bucket THEN hour_count+1 ELSE 1 END,
        minute_bucket=excluded.minute_bucket,hour_bucket=excluded.hour_bucket,updated_at=excluded.updated_at
      WHERE (minute_bucket<>excluded.minute_bucket OR minute_count<?6)
        AND (hour_bucket<>excluded.hour_bucket OR hour_count<?7)
      RETURNING root_id
    `).bind(root,action,minute,hour,now,perMinute,perHour).first();
    return row?root:null;
  }
  const tooFast=()=>json({error:"Trop d’actions en peu de temps. Réessaie dans un instant."},429);
  // Only root-level independent engagements are useful for ranking. External share clicks are
  // eligible only if newly attributed by this server; raw channel counts are not evidence of delivery.
  const qualifiedLikes=(post,owner)=>`(SELECT COUNT(DISTINCT ${rootExpr('r.account_id')}) FROM publication_reactions r
    WHERE r.post_id=${post} AND r.kind='like' AND ${rootExpr('r.account_id')}<>${owner}
    AND NOT EXISTS(SELECT 1 FROM blocked_contact_pairs b WHERE b.viewer_id IN (r.account_id,${rootExpr('r.account_id')}) AND b.peer_id=${owner}))`;
  const qualifiedShares=(post,owner,cutoff)=>`(SELECT COUNT(DISTINCT sh.root_id) FROM (
      SELECT ${rootExpr('rp.account_id')} AS root_id FROM publication_reposts rp WHERE rp.post_id=${post} AND rp.created_at>=${cutoff}
      UNION SELECT ats.root_id FROM angel_feed_attributed_shares ats WHERE ats.post_id=${post} AND ats.updated_at>=${cutoff}
    ) sh WHERE sh.root_id<>${owner} AND NOT EXISTS(SELECT 1 FROM blocked_contact_pairs b WHERE b.viewer_id=sh.root_id AND b.peer_id=${owner}))`;
  async function ownerIntegrityStats(db,viewer,id){
    const owner=await db.prepare('SELECT id,account_id FROM publications WHERE id=?1 AND account_id=?2').bind(id,viewer).first();
    if(!owner)return null;
    const cutoff=Date.now()-WATCH_TTL,root=rootExpr('p.account_id');
    const stats=await db.prepare(`SELECT ${qualifiedLikes('p.id',root)} AS qualifiedLikes,
      ${qualifiedShares('p.id',root,'?3')} AS qualifiedShares
      FROM publications p WHERE p.id=?1 AND p.account_id=?2`).bind(id,viewer,cutoff).first();
    const watch=await db.prepare(`SELECT COUNT(*) AS viewers,SUM(one_watch) AS watch_ms,SUM(one_complete) AS completed FROM(
      SELECT ${rootExpr('w.viewer_id')} AS root_id,max(w.watch_ms) AS one_watch,max(w.completed) AS one_complete
      FROM angel_feed_watch_signals w JOIN angel_feed_watch_consent c ON c.viewer_id=w.viewer_id AND c.enabled=1
      JOIN publications p ON p.id=w.post_id LEFT JOIN publication_privacy pp ON pp.post_id=p.id LEFT JOIN account_privacy ap ON ap.account_id=p.account_id
      WHERE w.post_id=?1 AND p.account_id=?2 AND w.updated_at>=?3
        AND ${publicationAudienceSql}='public' AND COALESCE(ap.mode,'public')<>'private'
        AND ${rootExpr('w.viewer_id')}<>${rootExpr('p.account_id')}
        AND NOT EXISTS(SELECT 1 FROM blocked_contact_pairs b WHERE b.viewer_id IN (w.viewer_id,${rootExpr('w.viewer_id')}) AND b.peer_id IN (p.account_id,${rootExpr('p.account_id')}))
      GROUP BY root_id)`).bind(id,viewer,cutoff).first();
    return {qualifiedLikes:Number(stats.qualifiedLikes||0),qualifiedShares:Number(stats.qualifiedShares||0),
      watch:watch.viewers>=3?{viewers:Number(watch.viewers),seconds:Math.floor(Number(watch.watch_ms||0)/1000),completed:Number(watch.completed||0),completionRate:Math.round(100*Number(watch.completed||0)/Number(watch.viewers))}:null};
  }
  async function readIntegrityInput(request){
    const reader=request.clone().body?.getReader();if(!reader)return null;
    const parts=[];let size=0;try{for(;;){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>2048){void reader.cancel();return null}parts.push(value)}
      const buffer=new Uint8Array(size);let offset=0;for(const part of parts){buffer.set(part,offset);offset+=part.byteLength}return JSON.parse(new TextDecoder().decode(buffer));
    }catch{return null}
  }
  // Keep the existing permissions and counters. Apply only rate limits before approved positive
  // mutations, never block unlike/unfavorite/removal, and never auto-ban an account.
  if(typeof publicationReactions==='function'){
    const oldReactions=publicationReactions;
    publicationReactions=async function(request,db,url,id){
      const actor=request.headers.get('oai-authenticated-user-id');
      if(!actor||!publicationId.test(id))return oldReactions(request,db,url,id);
      let root=null,input=null,attributable=false;
      if(['PUT','POST'].includes(request.method)&&request.headers.get('origin')===url.origin&&/^application\/json(?:;|$)/i.test(request.headers.get('content-type')||'')){
        input=await readIntegrityInput(request);
        if(!input)return json({error:"Requête invalide ou trop grande."},400);
        if(input&&(request.method==='PUT'&&input.active===true&&['like','favorite'].includes(input.kind)||request.method==='POST'&&['whatsapp','telegram','email','native'].includes(input.kind)&&typeof input.eventId==='string'&&publicationId.test(input.eventId))){
          root=await consumeBudget(db,actor,request.method==='POST'?'share':'reaction');if(!root)return tooFast();
          if(request.method==='POST')attributable=!await db.prepare('SELECT 1 FROM publication_external_shares WHERE post_id=?1 AND kind=?2 AND event_id=?3').bind(id,input.kind,input.eventId).first();
        }
      }
      const result=await oldReactions(request,db,url,id);
      if(request.method==='POST'&&root&&attributable&&result.ok){
        // Root/post uniqueness and global event uniqueness prevent replay amplification.
        try{await db.prepare(`INSERT INTO angel_feed_attributed_shares(post_id,root_id,event_id,updated_at)
          SELECT p.id,?2,?3,?4 FROM publications p LEFT JOIN publication_privacy pp ON pp.post_id=p.id LEFT JOIN account_privacy ap ON ap.account_id=p.account_id
          WHERE p.id=?1 AND ${rootExpr('p.account_id')}<>?2 AND EXISTS(SELECT 1 FROM publication_external_shares es WHERE es.post_id=p.id AND es.event_id=?3) AND ${publicationAudienceSql}='public' AND COALESCE(ap.mode,'public')<>'private'
          ON CONFLICT DO NOTHING`).bind(id,root,input.eventId,Date.now()).run()}catch(error){console.warn('Angel Feed share attribution unavailable')}
      }
      if(request.method==='GET'&&result.ok){
        try{const stats=await ownerIntegrityStats(db,actor,id);if(stats)return json({...await result.clone().json(),feedIntegrity:stats})}catch(error){console.warn('Angel Feed integrity stats unavailable')}
      }
      return result;
    };
  }
  if(typeof publicationRepost==='function'){
    const oldRepost=publicationRepost;
    publicationRepost=async function(request,db,url,actor,id){
      if(actor&&id&&request.method==='PUT'&&request.headers.get('origin')===url.origin&&/^application\/json(?:;|$)/i.test(request.headers.get('content-type')||'')){
        const input=await readIntegrityInput(request);
        if(!input)return json({error:"Requête invalide ou trop grande."},400);
        if(input?.active===true&&!await consumeBudget(db,actor,'share'))return tooFast();
      }
      return oldRepost(request,db,url,actor,id);
    };
  }

  async function watchConsent(db,viewer){
    return Boolean((await db.prepare('SELECT enabled FROM angel_feed_watch_consent WHERE viewer_id=?1').bind(viewer).first())?.enabled);
  }
  async function watchEndpoint(request,env,url,viewer){
    if(!viewer)return json({error:'Connexion requise.'},401);
    const db=env.DB;
    if(request.method==='GET')return json({enabled:await watchConsent(db,viewer)});
    if(request.method!=='POST')return json({error:'Méthode non autorisée.'},405);
    if(request.headers.get('origin')&&request.headers.get('origin')!==url.origin)return json({error:'Origine non autorisée.'},403);
    if(!/^application\/json(?:;|$)/i.test(request.headers.get('content-type')||''))return json({error:'Format invalide.'},415);
    // Bound body even when Content-Length is absent.
    let body;
    try{
      const reader=request.body?.getReader();if(!reader)throw Error('missing body');
      const chunks=[];let length=0;
      for(;;){const {value,done}=await reader.read();if(done)break;length+=value.byteLength;if(length>2048){await reader.cancel();return json({error:'Requête trop grande.'},413)}chunks.push(value)}
      const bytes=new Uint8Array(length);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.byteLength}
      body=JSON.parse(new TextDecoder().decode(bytes));
      if(!body||Array.isArray(body)||typeof body!=='object')throw Error('invalid body');
    }catch{return json({error:'Requête invalide.'},400)}
    const now=Date.now();
    const prune=()=>db.prepare('DELETE FROM angel_feed_watch_signals WHERE rowid IN (SELECT rowid FROM angel_feed_watch_signals WHERE updated_at<?1 LIMIT 200)').bind(now-WATCH_TTL);
    if(body.action==='consent'&&typeof body.enabled==='boolean'){
      const set=db.prepare('INSERT INTO angel_feed_watch_consent(viewer_id,enabled,updated_at) VALUES (?1,?2,?3) ON CONFLICT(viewer_id) DO UPDATE SET enabled=excluded.enabled,updated_at=excluded.updated_at').bind(viewer,Number(body.enabled),now);
      const operations=[set];if(!body.enabled)operations.push(db.prepare('DELETE FROM angel_feed_watch_signals WHERE viewer_id=?1').bind(viewer));
      operations.push(prune(),db.prepare('DELETE FROM angel_feed_integrity_budget WHERE rowid IN (SELECT rowid FROM angel_feed_integrity_budget WHERE updated_at<?1 LIMIT 100)').bind(now-86400000),
        db.prepare('DELETE FROM angel_feed_attributed_shares WHERE rowid IN (SELECT rowid FROM angel_feed_attributed_shares WHERE updated_at<?1 LIMIT 100)').bind(now-WATCH_TTL));await db.batch(operations);
      return json({enabled:body.enabled});
    }
    if(body.action!=='sample'||!publicationId.test(body.post_id||'')||!Number.isInteger(body.delta_ms)||body.delta_ms<250||body.delta_ms>15000||
      !Number.isInteger(body.duration_ms)||body.duration_ms<250||body.duration_ms>600000||
      !Number.isInteger(body.coverage_ms)||body.coverage_ms<0||body.coverage_ms>body.duration_ms||typeof body.ended!=='boolean')return json({error:'Signal de visionnage invalide.'},400);
    if(!await watchConsent(db,viewer))return json({error:'Personnalisation désactivée.'},403);
    const shield=shieldDevice(request,env);
    if(shield.on&&!shield.key)return json({error:'Protection du fil temporairement indisponible.'},503);
    if(!await consumeBudget(db,viewer,'watch'))return tooFast();
    const completed=body.ended&&body.coverage_ms>=Math.ceil(body.duration_ms*.9)?1:0;
    // Atomic permission and consent check at write time. No self/linked-owner credit.
    // Maximum 10 minutes per viewer/post within retention; elapsed server time also bounds updates.
    const insert=db.prepare(`
      INSERT INTO angel_feed_watch_signals(viewer_id,post_id,watch_ms,completed,updated_at)
      SELECT ?1,p.id,?3,CASE WHEN ?4=1 AND ?3>=?5 THEN 1 ELSE 0 END,?6
      FROM publications p LEFT JOIN publication_privacy pp ON pp.post_id=p.id
      LEFT JOIN account_privacy ap ON ap.account_id=p.account_id
      WHERE p.id=?2 AND p.media_type LIKE 'video/%' AND ${publicationVisibilitySql('?1')}
      AND ${publicationAudienceSql}='public' AND COALESCE(ap.mode,'public')<>'private'
      AND COALESCE((SELECT owner_id FROM account_pages WHERE actor_id=p.account_id),p.account_id)<>COALESCE((SELECT owner_id FROM account_pages WHERE actor_id=?1),?1)
      AND EXISTS(SELECT 1 FROM angel_feed_watch_consent WHERE viewer_id=?1 AND enabled=1)
      AND NOT EXISTS(SELECT 1 FROM blocked_contact_pairs b WHERE b.viewer_id IN (?1,COALESCE((SELECT owner_id FROM account_pages WHERE actor_id=?1),?1))
        AND b.peer_id IN (p.account_id,COALESCE((SELECT owner_id FROM account_pages WHERE actor_id=p.account_id),p.account_id)))
      ${shield.on?`AND NOT EXISTS(SELECT 1 FROM angel_shield_active_device_restrictions r WHERE r.device_key=?7 AND r.expires_at>unixepoch()
        AND r.blocker_id IN (p.account_id,COALESCE((SELECT owner_id FROM account_pages WHERE actor_id=p.account_id),p.account_id)))`:''}
      ON CONFLICT(viewer_id,post_id) DO UPDATE SET
        watch_ms=min(600000,watch_ms+min(excluded.watch_ms,max(0,excluded.updated_at-updated_at))),
        completed=max(completed,CASE WHEN ?4=1 AND watch_ms+min(excluded.watch_ms,max(0,excluded.updated_at-updated_at))>=?5 THEN 1 ELSE 0 END),
        updated_at=excluded.updated_at
      WHERE excluded.updated_at-updated_at>=250
    `).bind(viewer,body.post_id,Math.min(body.delta_ms,body.duration_ms),completed,Math.ceil(body.duration_ms*.9),now,...(shield.on?[shield.key]:[]));
    const [result]=await db.batch([insert,prune()]);
    // No indication of the reason a specific publication is ineligible.
    return json({accepted:Boolean(result.meta?.changes)});
  }

  async function feedListing(request,env,url,viewer){
    if(!viewer)return json({error:'Connexion requise.'},401);
    const mode=url.searchParams.get('angel-feed');
    const sort=url.searchParams.get('sort')||'recent';
    const term=(url.searchParams.get('q')||'').trim();
    const rawLimit=url.searchParams.get('limit')||'12';
    const rawCursor=url.searchParams.get('before');
    const cursor=rawCursor?.match(/^(\d{1,15}):(\d{1,16}):([0-9a-f-]{36})$/);
    const limit=Number(rawLimit);
    if(!['all','following','explore'].includes(mode)||!['recent','popular','relevance'].includes(sort)||
       term.length>100||!/^\d{1,2}$/.test(rawLimit)||limit<1||limit>24||
       (rawCursor&&(!cursor||!Number.isSafeInteger(+cursor[1])||!Number.isSafeInteger(+cursor[2])||!publicationId.test(cursor[3]))))
      return json({error:'Paramètres du fil invalides.'},400);
    // Installation rules are used only when the trusted Shield registrar is active.
    // Fail closed if the flag was switched on without its registrar or verified key.
    const shieldOn=env.ANGEL_SHIELD_INSTALLATION==='on';
    const device=shieldOn&&typeof bindShieldInstallation==='function'?request.headers.get('x-angel-shield-installation'):null;
    if(shieldOn&&!/^[a-f0-9]{64}$/.test(device||''))return json({error:'Protection du fil temporairement indisponible.'},503);
    const installationFilter=shieldOn?`AND NOT EXISTS(
      SELECT 1 FROM angel_shield_active_device_restrictions restriction
      WHERE restriction.device_key=?8 AND restriction.expires_at>unixepoch()
      AND restriction.blocker_id IN (p.account_id,COALESCE((SELECT owner_id FROM account_pages WHERE actor_id=p.account_id),p.account_id))
    )`:'';
    // Deployed view handles symmetric blocks; explicit root expansion also protects linked pages
    // before Shield's 0069 migration is applied. Never broadens publicationVisibilitySql.
    const sql=`
      WITH eligible AS (
        SELECT p.id,p.account_id AS internal_author,
          COALESCE((SELECT owner_id FROM account_pages WHERE actor_id=p.account_id),p.account_id) AS internal_root,p.media_type,p.caption,p.created_at,p.gifts_shared,p.allow_repost,p.allow_library_save,
          COALESCE(p.starter_sound_id,p.sound_source_id) AS sound_source_id,
          COALESCE(NULLIF(trim((SELECT pseudonym FROM contact_discovery WHERE account_id=p.account_id AND private=0)),''),NULLIF(trim((SELECT name FROM profiles WHERE account_id=p.account_id)),''),'Membre') AS author,
          ap.mode AS account_mode,pp.comments AS comment_mode,pp.comment_audience,
          ${publicationAudienceSql} AS audience,
          p.account_id=?1 AS owner,
          EXISTS(SELECT 1 FROM account_follows f WHERE f.follower_id=?1 AND f.followed_id=p.account_id) AS following,
          EXISTS(SELECT 1 FROM publication_reactions r WHERE r.post_id=p.id AND r.account_id=?1 AND r.kind='like') AS feedLiked,
          EXISTS(SELECT 1 FROM publication_reactions r WHERE r.post_id=p.id AND r.account_id=?1 AND r.kind='favorite') AS favorite,
          (SELECT COUNT(*) FROM publication_reactions r WHERE r.post_id=p.id AND r.kind='like') AS likes,
          (SELECT COUNT(*) FROM publication_all_shares sh WHERE sh.post_id=p.id) AS shares
        FROM publications p LEFT JOIN publication_privacy pp ON pp.post_id=p.id
        LEFT JOIN account_privacy ap ON ap.account_id=p.account_id
        WHERE ${publicationVisibilitySql('?1')}
        AND NOT EXISTS(
          SELECT 1 FROM blocked_contact_pairs b
          WHERE b.viewer_id IN (?1,COALESCE((SELECT owner_id FROM account_pages WHERE actor_id=?1),?1))
          AND b.peer_id IN (p.account_id,COALESCE((SELECT owner_id FROM account_pages WHERE actor_id=p.account_id),p.account_id))
        )
        ${installationFilter}
        AND (?2<>'following' OR EXISTS(SELECT 1 FROM account_follows f WHERE f.follower_id=?1 AND f.followed_id=p.account_id))
        AND (?2<>'explore' OR (${publicationAudienceSql}='public' AND COALESCE(ap.mode,'public')<>'private'))
        AND (?3<>'popular' OR p.created_at>=?7)
      ), clean_engagement AS (
        SELECT e.id,${qualifiedLikes('e.id','e.internal_root')} AS qlikes,
          ${qualifiedShares('e.id','e.internal_root','?11')} AS qshares FROM eligible e
      ), watch_by_root AS (
        SELECT w.post_id,COALESCE((SELECT owner_id FROM account_pages WHERE actor_id=w.viewer_id),w.viewer_id) AS viewer_root,
          max(CASE WHEN w.viewer_id=?1 THEN w.watch_ms ELSE 0 END) AS my_watch,
          max(CASE WHEN w.viewer_id=?1 THEN w.completed ELSE 0 END) AS my_complete,
          max(min(30000,w.watch_ms)) AS one_watch,max(w.completed) AS one_complete
        FROM angel_feed_watch_signals w JOIN eligible e ON e.id=w.post_id
        JOIN angel_feed_watch_consent c ON c.viewer_id=w.viewer_id AND c.enabled=1
        WHERE w.updated_at>=?11 AND e.audience='public' AND COALESCE(e.account_mode,'public')<>'private'
        AND COALESCE((SELECT owner_id FROM account_pages WHERE actor_id=w.viewer_id),w.viewer_id)<>e.internal_root
        AND NOT EXISTS(SELECT 1 FROM blocked_contact_pairs b WHERE b.viewer_id IN (w.viewer_id,${rootExpr('w.viewer_id')}) AND b.peer_id IN (e.internal_author,e.internal_root))
        GROUP BY w.post_id,viewer_root
      ), watch_by_post AS (
        SELECT post_id,max(my_watch) AS my_watch,max(my_complete) AS my_complete,
          COUNT(*) AS watch_viewers,SUM(one_watch) AS total_watch,SUM(one_complete) AS total_complete
        FROM watch_by_root GROUP BY post_id
      ), creator_interactions AS (
        SELECT internal_root, min(3,SUM(CASE WHEN feedLiked OR favorite THEN 1 ELSE 0 END)) AS interaction_count,
          min(3,SUM(CASE WHEN COALESCE(w.my_watch,0)>=10000 OR COALESCE(w.my_complete,0)=1 THEN 1 ELSE 0 END)) AS watch_affinity
        FROM eligible LEFT JOIN watch_by_post w ON w.post_id=eligible.id GROUP BY internal_root
      ), affinity AS (
        SELECT eligible.*,CASE WHEN ?3='popular' THEN min(100,COALESCE(ce.qlikes,0))+2*min(50,COALESCE(ce.qshares,0))+
            CASE WHEN COALESCE(w.watch_viewers,0)>=3 THEN min(12,CAST(w.total_watch/(10000*w.watch_viewers) AS INTEGER)+2*min(4,w.total_complete)) ELSE 0 END
          WHEN ?3='relevance' AND ?2='all' AND ?4='' THEN
            20*following+
            8*min(3,(SELECT COUNT(*) FROM json_each(COALESCE((SELECT CASE WHEN json_valid(interests) THEN interests ELSE '[]' END FROM account_interests WHERE account_id=?1),'[]')) interest
              WHERE typeof(interest.value)='text' AND length(interest.value)>0 AND instr(lower(COALESCE(eligible.caption,'')),'#'||lower(interest.value))>0))+
            5*COALESCE((SELECT interaction_count FROM creator_interactions WHERE internal_root=eligible.internal_root),0)+
            4*COALESCE((SELECT watch_affinity FROM creator_interactions WHERE internal_root=eligible.internal_root),0)+
            min(12,COALESCE(ce.qlikes,0)+2*COALESCE(ce.qshares,0))+
            CASE WHEN COALESCE(w.watch_viewers,0)>=3 THEN min(12,CAST(w.total_watch/(10000*w.watch_viewers) AS INTEGER)+2*min(4,w.total_complete)) ELSE 0 END+
            CASE WHEN COALESCE(w.my_complete,0)=1 THEN -12 WHEN COALESCE(w.my_watch,0)>=10000 THEN -4 ELSE 0 END+
            CASE WHEN NOT owner AND audience='public' AND COALESCE(account_mode,'public')<>'private' AND created_at>=?7
              AND COALESCE(ce.qlikes,0)+COALESCE(ce.qshares,0)<5 AND (SELECT COUNT(*) FROM account_follows f WHERE f.followed_id=eligible.internal_author)<20 THEN CASE WHEN created_at>=?12 THEN 16 ELSE 8 END ELSE 0 END+
            CASE WHEN (SELECT COUNT(*) FROM account_follows f WHERE f.followed_id=eligible.internal_author)<20 AND NOT owner THEN 8 ELSE 0 END+
            CASE WHEN created_at>=?7 THEN 12 ELSE 0 END
          WHEN ?3='relevance' AND ?4<>'' THEN CASE WHEN lower(author)=lower(?4) THEN 3 WHEN instr(lower(author),lower(?4))>0 THEN 2 ELSE 1 END
          ELSE 0 END AS affinity_score
        FROM eligible LEFT JOIN watch_by_post w ON w.post_id=eligible.id LEFT JOIN clean_engagement ce ON ce.id=eligible.id
        WHERE (?4='' OR instr(lower(COALESCE(caption,'')),lower(?4))>0 OR instr(lower(author),lower(?4))>0)
      ), spread AS (
        SELECT *,ROW_NUMBER() OVER(PARTITION BY internal_root ORDER BY affinity_score DESC,created_at DESC,id DESC) AS author_position FROM affinity
      ), ranked AS (
        SELECT *,CASE WHEN ?3='relevance' AND ?2='all' AND ?4='' THEN
          max(0,affinity_score+24-12*(author_position-1)) ELSE affinity_score END AS score FROM spread
      ) SELECT * FROM ranked
      WHERE (?5 IS NULL OR score<?5 OR (score=?5 AND (created_at<?6 OR (created_at=?6 AND id<?9))))
      ORDER BY score DESC,created_at DESC,id DESC LIMIT ?10`;
    const args=[viewer,mode,sort,term,cursor?+cursor[1]:null,cursor?+cursor[2]:null,Date.now()-7*86400000,device,cursor?.[3]||null,limit+1,Date.now()-WATCH_TTL,Date.now()-86400000];
    const {results}=await env.DB.prepare(sql).bind(...args).all();
    const items=results.slice(0,limit).map(({score,affinity_score,author_position,internal_author,internal_root,...row})=>({...row,owner:Boolean(row.owner),following:Boolean(row.following),favorite:Boolean(row.favorite),feedLiked:Boolean(row.feedLiked)}));
    const last=results[limit-1];
    return json({posts:items,watch_enabled:await watchConsent(env.DB,viewer),next:results.length>limit?last.score+':'+last.created_at+':'+last.id:null});
  }
  const previousPublications=publications;
  publications=async function(request,env,url,viewer){
    if(!url.searchParams.has('angel-feed'))return previousPublications(request,env,url,viewer);
    if(url.searchParams.get('angel-feed')==='watch')return watchEndpoint(request,env,url,viewer);
    if(request.method!=='GET')return json({error:'Méthode non autorisée.'},405);
    // A missing migration must not break the original feed; do not ignore other DB/security failures.
    try{return await feedListing(request,env,url,viewer)}catch(error){
      if(/no such table: (?:main\.)?angel_feed_(?:watch_(?:signals|consent)|attributed_shares|integrity_budget)/i.test(String(error?.message||error)))return previousPublications(request,env,url,viewer);
      throw error;
    }
  };

  function browserFeed(){
    if(typeof home!=='function'||typeof explore!=='function'||typeof openComments!=='function'||typeof render!=='function')return;
    const baseHome=home,baseExplore=explore,baseOpen=openComments,baseRender=render,baseFinish=finishPublication;
    if(typeof insightPublicationSummary==='function'){
      const baseSummary=insightPublicationSummary;
      insightPublicationSummary=function(post,data){
        const original=baseSummary(post,data),v=data?.feedIntegrity;if(!v)return original;
        const metrics=[['J’aime de comptes distincts',v.qualifiedLikes],['Partages attribués (30 j)',v.qualifiedShares]];
        if(v.watch){metrics.push(['Spectateurs consentants (30 j)',v.watch.viewers],['Temps regardé (secondes)',v.watch.seconds],['Spectateurs ayant terminé',v.watch.completed],['Taux de complétion',v.watch.completionRate+' %'])}
        return original+'<section class="insight-panel"><h3>Qualité de l’engagement</h3>'+insightCards(metrics)+
          (v.watch?'':'<p class="muted">Lecture : données disponibles à partir de 3 spectateurs consentants distincts.</p>')+
          '<p class="muted">Signaux de recommandation estimés, hors auto-engagement. Non utilisables pour la rémunération.</p></section>';
      };
    }
    const stores=new Map(),watchSettings=new Map(),watchBusy=new Set(),watchRevision=new Map(),tracks=new WeakMap();
    const watchEnabled=()=>watchSettings.get(scope())===true;
    const watchButton=()=>'<button type="button" class="pill" data-angel-watch-toggle aria-pressed="'+watchEnabled()+'">'+(watchEnabled()?'Personnalisation par visionnage : activée':'Activer la personnalisation par visionnage')+'</button>';
    async function changeWatch(button){
      const identity=scope();if(watchBusy.has(identity))return;
      const enabled=!watchEnabled();watchBusy.add(identity);watchRevision.set(identity,(watchRevision.get(identity)||0)+1);button.disabled=true;
      // Stop local measurement immediately when disabling, before the request.
      if(!enabled)watchSettings.set(identity,false);
      try{const response=await privacyRequest('/api/publications?angel-feed=watch','POST',{action:'consent',enabled});
        if(scope()!==identity)return;
        watchSettings.set(identity,response.enabled===true);
        announce(enabled?'Visionnage utilisé pour les recommandations. Désactivable à tout moment.':'Personnalisation désactivée et historique de visionnage effacé.');
        paint();void load(false,true);
      }catch(e){announce('Impossible de modifier la personnalisation. Réessaie.');void load(false,true)}
      finally{watchBusy.delete(identity);button.disabled=false}
    }
    function trackFor(video,post){
      let t=tracks.get(video);
      if(!t||t.scope!==scope()||t.id!==post.id||t.rev!==(watchRevision.get(scope())||0)){t={scope:scope(),rev:watchRevision.get(scope())||0,id:post.id,clock:performance.now(),pos:video.currentTime,pending:0,segments:[],busy:false,ended:false,wasVisible:false};tracks.set(video,t)}
      return t;
    }
    function visible(video){
      if(state.page!=='home'||document.visibilityState!=='visible'||!commentDialog.hidden||document.querySelector('dialog[open]'))return false;
      const r=video.getBoundingClientRect(),visibleWidth=Math.max(0,Math.min(innerWidth,r.right)-Math.max(0,r.left)),visibleHeight=Math.max(0,Math.min(innerHeight,r.bottom)-Math.max(0,r.top));
      return r.width>0&&r.height>0&&visibleWidth*visibleHeight>=r.width*r.height*.6;
    }
    function mergeSegment(t,start,end){
      let next=[start,end],out=[];for(const seg of t.segments){if(seg[1]<next[0])out.push(seg);else if(seg[0]>next[1]){out.push(next);next=seg}else{next=[Math.min(next[0],seg[0]),Math.max(next[1],seg[1])]}}out.push(next);t.segments=out.slice(0,500);
    }
    function flushWatch(video,t){
      if(!watchEnabled()||watchBusy.has(t.scope)||scope()!==t.scope||t.rev!==(watchRevision.get(t.scope)||0)||t.busy||t.pending<250)return;
      const duration=Math.round(video.duration*1000);if(!Number.isFinite(duration)||duration<250||duration>600000)return;
      const delta=Math.min(15000,Math.floor(t.pending)),coverage=Math.min(duration,Math.round(t.segments.reduce((total,s)=>total+s[1]-s[0],0)*1000));
      t.pending-=delta;t.busy=true;
      const ended=t.ended&&t.pending<250;
      void privacyRequest('/api/publications?angel-feed=watch','POST',{action:'sample',post_id:t.id,delta_ms:delta,duration_ms:duration,coverage_ms:coverage,ended})
        .catch(()=>{}).finally(()=>{t.busy=false;if(t.ended&&t.pending>=250)flushWatch(video,t)});
    }
    function observeWatch(e){
      const video=e.target;if(!(video instanceof HTMLVideoElement)||!video.matches('[data-home-video],.soundtrack-picture'))return;
      const card=video.closest('[data-angel-real]'),post=card&&find(card.dataset.feedPost);
      if(!post||post.owner||post.audience!=='public'||post.account_mode==='private'||!watchEnabled()||watchBusy.has(scope())){tracks.delete(video);return}
      const t=trackFor(video,post),now=performance.now(),pos=video.currentTime,dt=now-t.clock,progress=pos-t.pos,shown=visible(video);
      if((e.type==='timeupdate'||e.type==='ended'||e.type==='pause')&&shown&&t.wasVisible&&!video.seeking&&dt>0&&dt<=2500&&progress>0&&progress*1000<=dt*2.1+200){
        t.pending=Math.min(30000,t.pending+Math.min(dt,progress*1000));mergeSegment(t,t.pos,pos);
      }
      t.clock=now;t.pos=pos;t.wasVisible=shown;
      if(e.type==='ended')t.ended=true;else if(e.type==='play')t.ended=false;
      if(t.pending>=8000||['pause','ended'].includes(e.type))flushWatch(video,t);
    }
    for(const type of ['play','timeupdate','pause','ended','seeking','seeked'])document.addEventListener(type,observeWatch,true);
    document.addEventListener('visibilitychange',()=>{for(const video of document.querySelectorAll('[data-angel-real] video')){const t=tracks.get(video);if(t){if(document.hidden)flushWatch(video,t);t.clock=performance.now();t.pos=video.currentTime;t.wasVisible=false}}});

    let query='',sort='recent',category='',openTicket=0,refreshPending=false,lastOwn='';
    const categories=[['','Tout'],['danse','Danse'],['art','Arts'],['sport','Sport'],['culture','Culture'],['musique','Musique'],['science','Sciences'],['cuisine','Cuisine'],['voyage','Voyages']];
    const scope=()=>String(notificationScope||'')+'|'+String(activePage||'');
    const keyFor=()=>JSON.stringify([scope(),state.page==='search'?'explore':state.feed==='following'?'following':'all',state.page==='search'?sort:state.feed==='following'?'recent':'relevance',state.page==='search'?(query||category):'']);
    const isForYou=()=>state.page==='home'&&state.feed!=='following';
    const preferenceKey=()=> 'catv-feed-preferences-1.1:'+encodeURIComponent(scope());
    function preferences(){
      try {const p=JSON.parse(localStorage.getItem(preferenceKey())||'{}');
        return {hidden:Array.isArray(p.hidden)?p.hidden.filter(x=>typeof x==='string').slice(-240):[],topics:Array.isArray(p.topics)?p.topics.filter(x=>typeof x==='string').slice(-30):[]};
      }catch{return {hidden:[],topics:[]}}
    }
    function savePreferences(p){try{localStorage.setItem(preferenceKey(),JSON.stringify(p));return true}catch{announce('Préférences non enregistrées sur cet appareil.');return false}}
    function topicsFor(post){
      const words=String(post.caption||'').toLowerCase().match(/#[\p{L}\p{N}_]+/gu)||[];
      return [...new Set(words.map(x=>x.slice(0,60)))].slice(0,8);
    }
    function localOrder(rows){
      if(!isForYou())return rows;
      const p=preferences();
      // One bounded preference boost; preserve the server order for ties.
      const score=row=>topicsFor(row).some(x=>p.topics.includes(x))?1:0;
      return rows.map((row,i)=>({row,i,score:score(row)})).sort((a,b)=>(b.score-a.score)||a.i-b.i).map(x=>x.row);
    }
    function current(){const key=keyFor();if(!stores.has(key))stores.set(key,{items:[],next:null,ready:false,busy:false,error:'',at:0});return stores.get(key)}
    const find=id=>{for(const [key,data] of stores)if(JSON.parse(key)[0]===scope()){const found=data.items.find(x=>x.id===id);if(found)return found}};
    function paint(){
      if(state.page!=='home'&&state.page!=='search'||!commentDialog.hidden||document.querySelector('dialog[open]')){refreshPending=true;return}
      refreshPending=false;baseRender();
    }
    async function load(more=false,force=false){
      if(!['home','search'].includes(state.page))return;
      const key=keyFor(), data=current();
      if(data.busy||more&&!data.next||!more&&!force&&data.ready&&Date.now()-data.at<30000)return;
      data.busy=true;data.error='';
      const [identity,mode,order,term]=JSON.parse(key),revision=watchRevision.get(identity)||0;
      const params=new URLSearchParams({'angel-feed':mode,sort:order,limit:'12'});
      if(term)params.set('q',term);
      if(more&&data.next)params.set('before',data.next);
      try{
        const result=await privacyRequest('/api/publications?'+params);
        if(scope()!==identity)return;
        if(!Array.isArray(result.posts))throw Error('Réponse du fil invalide.');
        if(!watchBusy.has(identity)&&revision===(watchRevision.get(identity)||0))watchSettings.set(identity,result.watch_enabled===true);
        const rows=more?[...data.items,...localOrder(result.posts)]:localOrder(result.posts);
        data.items=[...new Map(rows.map(row=>[row.id,row])).values()].slice(0,240);
        data.next=data.items.length>=240?null:result.next||null;data.ready=true;data.at=Date.now();
      }catch(e){data.error=e.message||'Fil indisponible.';if(!more)data.items=[];data.ready=true;data.at=Date.now()}
      finally{data.busy=false;if(key===keyFor())paint()}
    }
    function status(data){
      const label=data.error?'Réessayer':data.next?'Afficher plus':'Actualiser';
      return '<div class="angel-feed-footer">'+(data.error?'<p role="status">'+escapeHTML(data.error)+'</p>':'')+
        '<button type="button" class="pill" data-angel-feed-load="'+(data.next&&!data.error?'more':'refresh')+'"'+(data.busy?' disabled':'')+'>'+ (data.busy?'Chargement…':label)+'</button>'+(isForYou()&&(preferences().hidden.length||preferences().topics.length)?'<button type="button" class="pill" data-angel-pref-reset>Réinitialiser mes préférences sur cet appareil</button>':'')+(isForYou()?watchButton()+'<small>Vidéos publiques uniquement · signaux utilisés 30 jours, désactivable.</small>':'')+'</div>';
    }
    function card(post){
      const temp=document.createElement('template');temp.innerHTML=homeFeedCard(post,false);
      const author=temp.content.querySelector('.home-feed-author');
      if(author)author.textContent=post.author||'Membre';
      const article=temp.content.firstElementChild;
      if(!article)return '';
      article.dataset.angelReal='1';
      const like=article.querySelector('[data-feed-action="like"]');
      if(like){const count=document.createElement('span');count.className='publication-action-count';count.dataset.angelLikes='1';count.textContent=Number(post.likes||0).toLocaleString(tvLanguage);like.append(count)}
      if(!post.owner&&post.comment_mode==='off')article.querySelector('[data-feed-action="comment"]')?.remove();
      if(isForYou()&&!post.owner){
        const actions=article.querySelector('.home-feed-actions');
        if(actions){
          const menu=document.createElement('details');menu.className='angel-feed-preferences';
          menu.innerHTML='<summary aria-label="Préférences de recommandation" title="Préférences de recommandation">⋯</summary><div><button type="button" data-angel-pref="hide">Pas intéressé</button><button type="button" data-angel-pref="more"'+(topicsFor(post).length?'':' disabled')+'>Voir davantage de ce type</button>'+watchButton()+'</div>';
          actions.append(menu);
        }
      }
      return article.outerHTML;
    }
    home=function(){
      const template=document.createElement('template');template.innerHTML=baseHome();
      const feed=template.content.querySelector('.home-feed-scroll');if(!feed)return baseHome();
      const data=current(), hidden=new Set(read(hiddenHomePublicationKey(),[]));
      feed.querySelectorAll('.home-feed-card,.section').forEach(el=>{if(el.parentElement===feed)el.remove()});
      const localHidden=new Set(isForYou()?preferences().hidden:[]);
      const items=data.items.filter(post=>!hidden.has(post.id)&&!localHidden.has(post.id));
      const tail=feed.querySelector('.home-feed-end');
      const fragment=document.createElement('template');
      fragment.innerHTML=items.map(card).join('')||'<article class="home-feed-card angel-feed-empty"><section class="section"><p role="status">'+(data.ready?(data.error?'Le fil est indisponible.':'Aucune publication accessible pour le moment.'):'Chargement des publications…')+'</p></section></article>';
      // The empty placeholder is not a real media or live card.
      feed.insertBefore(fragment.content,tail);
      if(!tail){const node=document.createElement('div');node.className='home-feed-end';feed.append(node)}
      feed.querySelector('.home-feed-end').insertAdjacentHTML('afterbegin',status(data));
      return template.innerHTML;
    };
    function tile(post){
      const src=escapeHTML(pageIdentityURL('/api/media/'+encodeURIComponent(post.id)));
      const media=post.media_type.startsWith('video/')?'<video muted playsinline preload="metadata" src="'+src+'#t=0.1"></video>':'<img loading="lazy" alt="" src="'+src+'">';
      const when=new Date(post.created_at).toLocaleDateString(tvLanguage);
      return '<button class="angel-explore-tile" type="button" data-angel-open="'+escapeHTML(post.id)+'">'+media+
        '<span class="angel-tile-author">'+escapeHTML(post.author||'Membre')+'</span><span class="angel-tile-caption">'+escapeHTML(post.caption||'Publication')+'</span><small>♡ '+Number(post.likes||0).toLocaleString(tvLanguage)+' · '+escapeHTML(when)+'</small></button>';
    }
    explore=function(){
      const data=current();
      const hidden=new Set(read(hiddenHomePublicationKey(),[]));
      const items=data.items.filter(p=>!hidden.has(p.id));
      const controls='<form class="angel-search" id="angel-feed-search"><input name="q" type="search" maxlength="100" placeholder="Rechercher des publications ou des créateurs" aria-label="Rechercher des publications ou des créateurs" value="'+escapeHTML(query)+'"><button class="pill" type="submit" aria-label="Rechercher">'+icon('search')+'</button></form>'+
        '<div class="angel-categories" aria-label="Catégories">'+categories.map(([id,label])=>'<button class="pill" data-angel-category="'+id+'" aria-pressed="'+(category===id)+'">'+label+'</button>').join('')+'</div>'+
        '<div class="angel-feed-sort"><button class="pill" data-angel-sort="recent" aria-pressed="'+(sort==='recent')+'">Récentes</button><button class="pill" data-angel-sort="popular" aria-pressed="'+(sort==='popular')+'">Tendances · 7 j</button>'+
        (query?'<button class="pill" data-angel-sort="relevance" aria-pressed="'+(sort==='relevance')+'">Pertinence</button>':'')+'<button class="pill" data-open-contact-discovery>Contacts</button></div>';
      const template=document.createElement('template');template.innerHTML=baseExplore();
      const sound=[...template.content.querySelectorAll('.section')].find(el=>el.querySelector('h2')?.textContent==='Sons enregistrés');
      return '<section class="angel-explore">'+controls+'<div class="angel-real-grid">'+items.map(tile).join('')+'</div>'+
        (!items.length?'<p role="status">'+(data.ready?'Aucune publication accessible.':'Chargement…')+'</p>':'')+status(data)+'</section>'+(sound?.outerHTML||'');
    };
    // For foreign posts, fetch fresh server permissions before opening the existing detail.
    // Keep them out of savedPosts (own profile/library/insights).
    openComments=async function(id,...args){
      const ticket=++openTicket, post=find(id);
      if(!post||savedPosts.some(p=>p.id===id))return baseOpen(id,...args);
      const identity=scope(), origin=state.page;
      try{
        const {post:fresh,owner}=await privacyRequest('/api/publication-settings/'+encodeURIComponent(id));
        if(ticket!==openTicket||scope()!==identity||state.page!==origin)return;
        linkedGiftPost={...post,...fresh,owner};
        const result=await baseOpen(id,...args);
        if(discussionId===id){const copy=commentDialog.querySelector('.publication-copy');if(copy&&!copy.querySelector('[data-angel-author]')){const name=document.createElement('strong');name.dataset.angelAuthor='1';name.textContent=fresh.author||post.author||'Membre';copy.prepend(name)}}
        return result;
      }catch(error){if(ticket===openTicket)announce(error.message||'Publication indisponible.')}
    };
    finishPublication=function(...args){const remote=discussionId&&find(discussionId);++openTicket;const result=baseFinish(...args);if(remote&&['home','search'].includes(state.page))queueMicrotask(()=>load(false,true));return result};
    render=function(...args){
      const result=baseRender(...args);
      if(['home','search'].includes(state.page)){const data=current();const own=savedPosts.map(p=>p.id).join('|');const changed=own!==lastOwn;lastOwn=own;if((!data.ready||changed)&&!data.busy)queueMicrotask(()=>load(false,changed));}
      return result;
    };
    document.addEventListener('submit',e=>{
      if(e.target.id!=='angel-feed-search')return;e.preventDefault();query=e.target.elements.q.value.trim();category='';sort=query?'relevance':'recent';paint();void load(false,true);
    },true);
    document.addEventListener('click',e=>{
      const button=e.target.closest('button');if(!button)return;
      if(button.hasAttribute('data-angel-watch-toggle')){e.stopPropagation();void changeWatch(button);return}
      if(button.hasAttribute('data-angel-pref-reset')){
        e.stopPropagation();if(savePreferences({hidden:[],topics:[]})){paint();void load(false,true)}return;
      }
      if(button.hasAttribute('data-angel-pref')){
        e.stopPropagation();if(!isForYou())return;
        const post=find(button.closest('[data-angel-real]')?.dataset.feedPost);if(!post||post.owner)return;
        const p=preferences();
        if(button.dataset.angelPref==='hide')p.hidden=[...new Set([...p.hidden,post.id])].slice(-240);
        else p.topics=[...new Set([...p.topics,...topicsFor(post)])].slice(-30);
        if(savePreferences(p)){button.closest('details').open=false;
          announce(button.dataset.angelPref==='hide'?'Publication masquée sur cet appareil.':'Préférence enregistrée sur cet appareil.');
          if(button.dataset.angelPref==='hide')paint();else void load(false,true);
        }return;
      }
      if(button.hasAttribute('data-angel-feed-load')){e.stopPropagation();void load(button.dataset.angelFeedLoad==='more',true);return}
      if(button.hasAttribute('data-angel-category')){category=button.dataset.angelCategory;query='';sort='recent';paint();void load(false,true);return}
      if(button.hasAttribute('data-angel-sort')){sort=button.dataset.angelSort;paint();void load(false,true);return}
      if(button.hasAttribute('data-angel-open')){e.stopPropagation();void openComments(button.dataset.angelOpen,false,false,current().items.map(p=>p.id));return}
      const article=button.closest('[data-angel-real]');
      if(!article||!['like','favorite'].includes(button.dataset.feedAction))return;
      // Existing reactions endpoint, with the remote cache updated separately.
      e.stopPropagation();const post=find(article.dataset.feedPost);if(!post||button.disabled)return;
      const kind=button.dataset.feedAction,active=button.getAttribute('aria-pressed')!=='true';button.disabled=true;
      const reactionScope=scope();
      void privacyRequest('/api/reactions/'+encodeURIComponent(post.id),'PUT',{kind,active}).then(result=>{
        if(scope()!==reactionScope)return;
        for(const [key,data] of stores)if(JSON.parse(key)[0]===reactionScope)for(const row of data.items)if(row.id===post.id){row.feedLiked=Boolean(result.liked);row.favorite=Boolean(result.favorite);row.likes=Number(result.likes||0)}
        button.setAttribute('aria-pressed',String(kind==='like'?Boolean(result.liked):Boolean(result.favorite)));
        const count=button.querySelector('[data-angel-likes]');if(count)count.textContent=Number(result.likes||0).toLocaleString(tvLanguage);
      }).catch(error=>announce(error.message)).finally(()=>button.disabled=false);
    },true);
    document.addEventListener('scroll',e=>{
      const el=e.target;if(el instanceof Element&&el.matches('.home-feed-scroll')&&el.scrollHeight-el.scrollTop-el.clientHeight<el.clientHeight*.8){const d=current();if(d.next&&!d.busy)void load(true)}
    },true);
    let lastKey='';
    new MutationObserver(()=>{
      if(!['home','search'].includes(state.page)||!commentDialog.hidden||document.querySelector('dialog[open]'))return;
      const key=keyFor();
      if(key!==lastKey){lastKey=key;void load(false,true)}
      else if(refreshPending)paint();
    }).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','open']});
    window.addEventListener('focus',()=>{if(['home','search'].includes(state.page))void load(false,true)});
    if(['home','search'].includes(state.page)){lastKey=keyFor();paint();void load()}
  }
  const css=`
  .angel-explore{padding:.65rem var(--tv-gutter-start,.7rem) 1rem;color:var(--ink);display:grid;gap:.7rem}
  .angel-search{display:flex;gap:.4rem;align-items:center}.angel-search input{flex:1;min-width:0;padding:.7rem;border:1px solid var(--line);border-radius:12px;background:var(--panel);color:var(--ink)}
  .angel-categories,.angel-feed-sort{display:flex;gap:.4rem;overflow:auto;scrollbar-width:none;padding:.15rem 0}
  .angel-categories button,.angel-feed-sort button{flex:none;min-height:42px}.angel-categories [aria-pressed=true],.angel-feed-sort [aria-pressed=true]{color:var(--gold);border-color:var(--gold)}
  .angel-real-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.65rem}
  @media(min-width:700px){.angel-real-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
  .angel-explore-tile{display:grid;gap:.25rem;text-align:left;min-width:0;padding:.35rem;border:1px solid var(--line);border-radius:12px;background:var(--panel);color:var(--ink)}
  .angel-explore-tile :is(img,video){width:100%;aspect-ratio:3/4;object-fit:cover;background:#10121d;border-radius:8px}
  .angel-tile-author,.angel-tile-caption{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:.85rem}.angel-tile-author{font-weight:700;color:var(--gold)}
  .angel-explore-tile small{color:var(--muted);font-size:.75rem}.angel-feed-footer{display:grid;justify-items:center;gap:.3rem;padding:.65rem}.angel-feed-empty{min-height:100%;align-content:center;text-align:center}
  .home-feed-actions [data-angel-likes]{font-size:.68rem}
  .angel-feed-preferences{position:relative;color:var(--ink);flex:none}
  .angel-feed-preferences summary{cursor:pointer;list-style:none;display:grid;place-items:center;min-width:42px;min-height:42px;font-size:1.4rem}
  .angel-feed-preferences summary::-webkit-details-marker{display:none}
  .angel-feed-preferences div{position:absolute;right:0;bottom:100%;z-index:30;display:grid;gap:.25rem;padding:.4rem;min-width:180px;border:1px solid var(--gold);border-radius:12px;background:var(--panel);box-shadow:0 3px 12px #0008}
  .angel-feed-preferences button{color:var(--ink);background:transparent;border:0;text-align:left;padding:.65rem;min-height:44px}
  .angel-feed-preferences button:disabled{opacity:.45}

  `;
  page=page.slice(0,oldStart)+page.slice(oldEnd+'})();</script>'.length);
  page=page.replace(/<style id="catv-angel-feed-engine-v1-2">[\s\S]*?<\/style>/,()=>'<style id="catv-angel-feed-engine-v1-3">'+css+'</style>');
  page=page.replace('</body>',()=>'<script>('+browserFeed.toString()+')();</script></body>');
})();
