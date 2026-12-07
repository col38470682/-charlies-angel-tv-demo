function isSafetyReviewer(request,env) {
  if(request.headers.get('oai-authenticated-user-provider')!=='cloudflare-access')return false;
  const email=request.headers.get('oai-authenticated-user-email')?.trim().toLowerCase();
  return Boolean(email&&String(env.TV_SAFETY_REVIEWERS??'').split(',').some(value=>value.trim().toLowerCase()===email));
}

async function canReportSafetyTarget(db,account,surface,target) {
  switch(surface){
    case 'publication':return Boolean(await publicationAccess(db,target,account));
    case 'status':return Boolean(await visibleSafetyStatus(db,account,target));
    case 'group':{
      const access=await groupAccess(db,target,account);
      return Boolean(access?.admin||access?.state==='approved');
    }
    case 'live':return Boolean(await db.prepare(`
      SELECT 1 FROM private_lives l WHERE l.room=?1 AND l.started=1 AND
        (l.host_id=?2 OR EXISTS (
          SELECT 1 FROM live_invitations i WHERE i.room=l.room AND i.account_id=?2 AND i.state='joined'
        ))
    `).bind(target,account).first());
    default:return false;
  }
}

async function safetyReportEndpoint(request,env,url,account,review) {
  const db=env.DB;
  if(review&&!isSafetyReviewer(request,env))return json({error:'Accès réservé à la modération habilitée.'},403);
  if(review&&request.method==='GET'){
    if(url.searchParams.get('count')==='1'){
      const {total}=await db.prepare('SELECT count(*) AS total FROM safety_reports WHERE state=?').bind('pending').first();
      return json({total});
    }
    const history=url.searchParams.get('view')==='history';
    const {results}=await db.prepare(`
      SELECT id,surface,target,category,moment,details,created_at,updated_at,state,cybertip_receipt
      FROM safety_reports
      WHERE (?=0 AND state IN ('pending','reviewing')) OR (?=1 AND state IN ('reported','closed'))
      ORDER BY CASE category WHEN 'minor' THEN 0 WHEN 'coercion' THEN 1 WHEN 'intimate' THEN 2 ELSE 3 END,created_at
      LIMIT 80
    `).bind(Number(history),Number(history)).all();
    return json({reports:results});
  }
  if(request.method!==(review?'PUT':'POST'))return json({error:'Méthode non autorisée.'},405);
  const input=await privacyInput(request,url);
  if(!input)return json({error:'Requête invalide.'},400);
  const now=Date.now();
  if(review){
    const {id,action,updatedAt}=input;
    const receipt=typeof input.receipt==='string'?input.receipt.trim():'';
    if(typeof id!=='string'||!publicationId.test(id)||!Number.isSafeInteger(updatedAt)||
      !['reviewing','reported','closed'].includes(action)||
      (action==='reported'&&(!receipt||receipt.length>128))){
      return json({error:'Vérifie le dossier et le numéro de confirmation.'},400);
    }
    const report=await db.prepare(`
      UPDATE safety_reports SET state=?,reviewer_id=?,cybertip_receipt=?,updated_at=max(updated_at+1,?)
      WHERE id=? AND updated_at=? AND state IN ('pending','reviewing')
      RETURNING id
    `).bind(action,account,action==='reported'?receipt:null,now,id,updatedAt).first();
    return report?json({saved:true}):json({error:'Ce dossier a changé. Actualise la liste.'},409);
  }
  const {surface,target,category,nonce}=input;
  const details=typeof input.details==='string'?input.details.trim():'';
  const moment=typeof input.moment==='string'?input.moment.trim():'';
  if(!['publication','status','live','group'].includes(surface)||
    typeof target!=='string'||!(surface==='live'?liveRoom:publicationId).test(target)||
    typeof nonce!=='string'||!publicationId.test(nonce)||
    !['minor','coercion','intimate','explicit'].includes(category)||details.length>700||moment.length>100){
    return json({error:'Vérifie le signalement et le passage indiqué.'},400);
  }
  const prior=await db.prepare('SELECT id FROM safety_reports WHERE reporter_id=? AND nonce=?').bind(account,nonce).first();
  if(prior)return json({id:prior.id});
  if(!await canReportSafetyTarget(db,account,surface,target))return json({error:'Contenu indisponible.'},404);
  const result=await db.prepare(`
    INSERT INTO safety_reports (id,reporter_id,nonce,surface,target,category,moment,details,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT(reporter_id,nonce) DO NOTHING RETURNING id
  `).bind(crypto.randomUUID(),account,nonce,surface,target,category,moment,details,now,now).first();
  const saved=result??await db.prepare('SELECT id FROM safety_reports WHERE reporter_id=? AND nonce=?').bind(account,nonce).first();
  return json({id:saved.id},result?201:200);
}
