
(function installAngelLiveEngineV11(){
  if(typeof page!=='string'||page.includes('id="catv-angel-live-engine-v1-1"'))return;
  if(typeof liveInteraction!=='function'||typeof liveSessionActivity!=='function'||!page.includes('catv-angel-feed-engine-v1-4'))throw Error('Angel Live 1.1: unsupported baseline');
  const oldInteraction=liveInteraction;
  liveInteraction=async function(db,account,room,input,time){
    const response=await oldInteraction(db,account,room,input,time);
    // The database trigger atomically blocks purged-ID replay before the original
    // heart, activity or test-wallet triggers run. Only acknowledge scoped retries.
    if(input?.action==='interaction-send'&&response.status===429&&publicationId.test(input.id||'')){
      const existing=await db.prepare('SELECT id FROM angel_live_v11_event_receipts WHERE id=? AND room=? AND account_id=? AND kind=?').bind(input.id,room,account,input.kind).first();
      if(existing)return json({ok:true,duplicate:true});
    }
    return response;
  };
  const oldActivity=liveSessionActivity;
  function accessSQL(){
    return `l.room=?1 AND l.started=1 AND (l.host_id=?2 OR
      (l.ended=0 AND l.expires_at>?3 AND EXISTS(SELECT 1 FROM live_invitations i WHERE i.room=l.room AND i.account_id=?2 AND i.state='joined' AND i.revoked=0)
       AND NOT ${contactPairView("blocked_contact_pairs","?2","l.host_id")}))`;
  }
  async function shareOnce(db,account,input,time){
    if(typeof input.room!=='string'||!liveRoom.test(input.room))return json({error:'Séance indisponible.'},404);
    if(typeof input.eventId!=='string'||!publicationId.test(input.eventId))return json({error:'Identifiant de partage invalide.'},400);
    const direct=input.action==='session-share',detail=direct?'live-link':'individual-copy';
    const allowed=direct?"json_extract(l.interaction_options,'$.share')=1":"l.host_id<>?2 AND l.public_capacity IS NULL AND EXISTS(SELECT 1 FROM live_individual_codes k WHERE k.room=l.room AND k.account_id=?2)";
    const filter=accessSQL()+" AND l.ended=0 AND l.expires_at>?3 AND "+allowed;
    const access=await db.prepare('SELECT l.room FROM private_lives l WHERE '+filter).bind(input.room,account,time).first();
    if(!access)return json({error:'Partage indisponible.'},403);
    const result=await db.prepare(`INSERT INTO angel_live_v11_share_receipts(id,room,account_id,detail,created_at)
      SELECT ?4,l.room,?2,?5,?3 FROM private_lives l WHERE ${filter} ON CONFLICT(id) DO NOTHING`).bind(input.room,account,time,input.eventId,detail).run();
    if(!result.meta.changes){
      const retry=await db.prepare('SELECT r.id FROM angel_live_v11_share_receipts r JOIN private_lives l ON l.room=r.room WHERE '+filter+' AND r.id=?4 AND r.account_id=?2 AND r.detail=?5').bind(input.room,account,time,input.eventId,detail).first();
      if(!retry)return json({error:'Partage non enregistré.'},409);
    }
    if(direct)return json({ok:true,duplicate:!result.meta.changes});
    const own=await db.prepare('SELECT code FROM live_individual_codes WHERE room=? AND account_id=?').bind(input.room,account).first();
    return own?json({code:own.code,duplicate:!result.meta.changes}):json({error:'Code individuel indisponible.'},404);
  }
  liveSessionActivity=async function(db,account,input,time){
    // Keep already-open legacy clients functional; only v1.1 share actions
    // carry idempotency keys. Historical/legacy sharing is a recorded action, not reach.
    if(['session-share','session-individual-copy'].includes(input?.action)&&input.eventId!==undefined)return shareOnce(db,account,input,time);
    const response=await oldActivity(db,account,input,time);
    if(input?.action!=='session-activity'||response.status!==200)return response;
    const data=await response.json();
    if(data.empty)return json(data);
    // Read exact category totals independently of the original 150-entry listing.
    // Recheck authorization in the aggregation itself.
    const {results}=await db.prepare(`SELECT a.category,a.detail,COALESCE(SUM(a.total),0) AS total,COUNT(*) AS entries
      FROM private_lives l LEFT JOIN live_session_activity a ON a.room=l.room AND (l.host_id=?2 OR a.account_id=?2)
      WHERE ${accessSQL()} GROUP BY a.category,a.detail`).bind(data.room,account,time).all();
    if(!results.length)return json({error:'Séance indisponible.'},404);
    const totals={hearts:0,applause:0,fire:0,otherReactions:0,comments:0,gifts:0,linkActions:0,codeCopies:0,codeOtherAccountAttempts:0,otherSharing:0};
    let entryCount=0,categoryTotal=0;
    for(const row of results){
      const n=Number(row.total||0);
      if(row.category===input.category){entryCount+=Number(row.entries||0);categoryTotal+=n;}
      if(row.category==='gifts')totals.gifts+=n;
      if(row.category==='interactions'){
        const key=row.detail==='heart'?'hearts':row.detail==='comment'?'comments':row.detail==='👏'?'applause':row.detail==='🔥'?'fire':'otherReactions';
        totals[key]+=n;
      }
      if(row.category==='sharing'){
        const key=row.detail==='live-link'?'linkActions':row.detail==='individual-copy'?'codeCopies':row.detail==='individual-other-account'?'codeOtherAccountAttempts':'otherSharing';
        totals[key]+=n;
      }
    }
    return json({...data,statistics:{...totals,reactions:totals.hearts+totals.applause+totals.fire+totals.otherReactions,categoryTotal,entryCount,detailsTruncated:entryCount>data.entries.length,scope:data.hosting?'host':'self',basis:'recorded-actions',uniqueViewers:null,peakViewers:null,watchTime:null,newFollowers:null,earnings:null,moderation:null}});
  };
  function replaceOnce(before,after){
    if(page.split(before).length!==2)throw Error('Angel Live 1.1: unexpected client baseline');
    page=page.replace(before,()=>after);
  }
  replaceOnce("liveRequest({action:'session-share',room:code})","liveRequest({action:'session-share',room:code,eventId:crypto.randomUUID()})");
  replaceOnce("liveRequest({action:'session-individual-copy',room})","liveRequest({action:'session-individual-copy',room,eventId:crypto.randomUUID()})");
  replaceOnce("content.innerHTML=(data.hosting?'':'<p>Ta contribution", "content.innerHTML=(data.statistics?'<p class=\"muted\"><strong>'+escapeHTML(data.statistics.categoryTotal)+'</strong> actions enregistrées dans cette rubrique.'+(data.statistics.detailsTruncated?' Détail limité aux 150 dernières entrées.':'')+'</p>':'')+(data.hosting?'':'<p>Ta contribution");
  page=page.replace('</head>',()=>'<meta id="catv-angel-live-engine-v1-1" name="angel-live-version" content="1.1"></head>');
})();
