// Angel Feed Engine 1.4 — bounded queries and retention housekeeping. Requires 1.3.
(function installAngelFeedEngineV14(){
  if(typeof page!=='string'||page.includes('id="catv-angel-feed-engine-v1-4"'))return;
  if(!page.includes('catv-angel-feed-engine-v1-3'))throw Error('Angel Feed 1.4 requires 1.3');
  if(typeof publications!=='function'||typeof publicationVisibilitySql!=='function')throw Error('Angel Feed: unsupported Worker');
  const WATCH_TTL=30*86400000;
  const rootExpr=actor=>`COALESCE((SELECT owner_id FROM account_pages WHERE actor_id=${actor}),${actor})`;
  async function watchConsent(db,viewer){
    return Boolean((await db.prepare('SELECT enabled FROM angel_feed_watch_consent WHERE viewer_id=?1').bind(viewer).first())?.enabled);
  }
  const qualifiedLikes=(post,owner)=>`(SELECT COUNT(DISTINCT ${rootExpr('r.account_id')}) FROM publication_reactions r
    WHERE r.post_id=${post} AND r.kind='like' AND ${rootExpr('r.account_id')}<>${owner}
    AND NOT EXISTS(SELECT 1 FROM blocked_contact_pairs b WHERE b.viewer_id IN (r.account_id,${rootExpr('r.account_id')}) AND b.peer_id=${owner}))`;
  const qualifiedShares=(post,owner,cutoff)=>`(SELECT COUNT(DISTINCT sh.root_id) FROM (
      SELECT ${rootExpr('rp.account_id')} AS root_id FROM publication_reposts rp WHERE rp.post_id=${post} AND rp.created_at>=${cutoff}
      UNION SELECT ats.root_id FROM angel_feed_attributed_shares ats WHERE ats.post_id=${post} AND ats.updated_at>=${cutoff}
    ) sh WHERE sh.root_id<>${owner} AND NOT EXISTS(SELECT 1 FROM blocked_contact_pairs b WHERE b.viewer_id=sh.root_id AND b.peer_id=${owner}))`;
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
    const needsRanking=sort==='popular'||sort==='relevance'&&mode==='all'&&!term;
    const eligible=`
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
          EXISTS(SELECT 1 FROM publication_reactions r WHERE r.post_id=p.id AND r.account_id=?1 AND r.kind='favorite') AS favorite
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
      )`;
    const heavy=`, clean_engagement AS (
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
      )`;
    const light=`, ranked AS (
      SELECT eligible.*,CASE WHEN ?3='relevance' AND ?4<>'' THEN
        CASE WHEN lower(author)=lower(?4) THEN 3 WHEN instr(lower(author),lower(?4))>0 THEN 2 ELSE 1 END
        ELSE 0 END AS score
      FROM eligible WHERE (?4='' OR instr(lower(COALESCE(caption,'')),lower(?4))>0 OR instr(lower(author),lower(?4))>0)
    )`;
    // Materialize the bounded page before fetching raw UI counters. The fast path never touches
    // watch/attribution aggregates, nor the per-creator window function.
    const sql=eligible+(needsRanking?heavy:light)+`, page_rows AS MATERIALIZED (
      SELECT * FROM ranked
      WHERE (?5 IS NULL OR score<?5 OR (score=?5 AND (created_at<?6 OR (created_at=?6 AND id<?9))))
      ORDER BY score DESC,created_at DESC,id DESC LIMIT ?10
    ) SELECT page_rows.*,
      (SELECT COUNT(*) FROM publication_reactions r WHERE r.post_id=page_rows.id AND r.kind='like') AS likes,
      (SELECT COUNT(*) FROM publication_all_shares sh WHERE sh.post_id=page_rows.id) AS shares
      FROM page_rows ORDER BY score DESC,created_at DESC,id DESC`;
    const args=[viewer,mode,sort,term,cursor?+cursor[1]:null,cursor?+cursor[2]:null,Date.now()-7*86400000,device,cursor?.[3]||null,limit+1,Date.now()-WATCH_TTL,Date.now()-86400000];
    const {results}=await env.DB.prepare(sql).bind(...(needsRanking?args:args.slice(0,10))).all();
    const items=results.slice(0,limit).map(({score,affinity_score,author_position,internal_author,internal_root,...row})=>({...row,owner:Boolean(row.owner),following:Boolean(row.following),favorite:Boolean(row.favorite),feedLiked:Boolean(row.feedLiked)}));
    const last=results[limit-1];
    return json({posts:items,watch_enabled:await watchConsent(env.DB,viewer),next:results.length>limit?last.score+':'+last.created_at+':'+last.id:null});
  }
  const previousPublications=publications;
  publications=async function(request,env,url,viewer){
    if(!url.searchParams.has('angel-feed'))return previousPublications(request,env,url,viewer);
    if(url.searchParams.get('angel-feed')==='watch')return previousPublications(request,env,url,viewer);
    if(request.method!=='GET')return json({error:'Méthode non autorisée.'},405);
    // Do not degrade to raw share counts if a required integrity table is missing.
    try{return await feedListing(request,env,url,viewer)}catch(error){
      if(/no such table: (?:main\.)?angel_feed_(?:watch_(?:signals|consent)|attributed_shares|integrity_budget)/i.test(String(error?.message||error)))return json({error:'Fil temporairement indisponible.'},503);
      throw error;
    }
  };


  // Bound retained page caches without touching other interface components.
  const oldCache="function current(){const key=keyFor();if(!stores.has(key))stores.set(key,{items:[],next:null,ready:false,busy:false,error:'',at:0});return stores.get(key)}";
  const newCache="function current(){const key=keyFor(),identity=scope();for(const k of stores.keys())if(JSON.parse(k)[0]!==identity&&!stores.get(k).busy)stores.delete(k);if(!stores.has(key))stores.set(key,{items:[],next:null,ready:false,busy:false,error:'',at:0});const data=stores.get(key);stores.delete(key);stores.set(key,data);for(const k of stores.keys()){if(stores.size<=24)break;if(k!==key&&!stores.get(k).busy)stores.delete(k)}return data}";
  if(page.split(oldCache).length!==2)throw Error('Angel Feed 1.3 cache baseline not found');
  page=page.replace(oldCache,newCache);
  page=page.replace('</head>',()=>'<meta id="catv-angel-feed-engine-v1-4" name="angel-feed-version" content="1.4"></head>');

  // Use existing Worker Cron; never register new schedules or touch existing jobs.
  // Only the three named feed tables are cleaned, with strict cutoffs and per-run bounds.
  const cleanupTables=[
    ['angel_feed_watch_signals',WATCH_TTL],
    ['angel_feed_attributed_shares',WATCH_TTL],
    ['angel_feed_integrity_budget',86400000]
  ];
  async function cleanupExpired(env,now=Date.now()){
    if(!env?.DB)return;
    const totals={};
    for(const [name,ttl] of cleanupTables){
      let count=0;
      try{
        for(let i=0;i<4;i++){
          const result=await env.DB.prepare(`DELETE FROM ${name} WHERE rowid IN
            (SELECT rowid FROM ${name} WHERE updated_at<?1 ORDER BY updated_at LIMIT 250)`).bind(now-ttl).run();
          const changes=Number(result.meta?.changes||0);count+=changes;if(changes<250)break;
        }
        totals[name]=count;
      }catch(error){console.warn('Angel Feed retention job unavailable for '+name)}
    }
    console.log('Angel Feed 1.4 retention',JSON.stringify(totals));
  }
  if(typeof cloudflare_entry_default==='undefined'||typeof cloudflare_entry_default.scheduled!=='function')throw Error('Existing cron handler missing');
  const previousScheduled=cloudflare_entry_default.scheduled;
  cloudflare_entry_default.scheduled=function(event,env,ctx){
    // Keep the original handler and its effects even if our cleanup is unavailable.
    const result=previousScheduled.call(this,event,env,ctx);
    // The existing cron runs every minute; run retention at the top of each hour.
    if(!Number.isFinite(event?.scheduledTime)||new Date(event.scheduledTime).getUTCMinutes()===0)
      ctx.waitUntil(cleanupExpired(env).catch(()=>console.warn('Angel Feed retention unavailable')));
    return result;
  };
})();
