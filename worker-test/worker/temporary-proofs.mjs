const temporaryProofNoticeVersion='temporary-proof-notice-v1';
const temporaryProofMaxSize = 768 * 1024;
const temporaryProofLifetime = 14 * 24 * 60 * 60 * 1000;
const temporaryProofTypes = ['application/pdf','image/jpeg','image/png','image/webp'];
const temporaryProofDecisions = ['approved','changes-required','rejected'];

function temporaryProofConfiguration(request,env) {
  const email=request.headers.get('oai-authenticated-user-email')?.trim().toLowerCase();
  const reviewers=new Set((env.TV_TEMPORARY_PROOF_REVIEWERS??'').split(',').map(value=>value.trim().toLowerCase()).filter(Boolean));
  const reviewer=Boolean(email&&reviewers.has(email));
  const encryptionReady=/^[a-f0-9]{64}$/i.test(env.TV_TEMPORARY_PROOF_KEY??'');
  const enabled=env.TV_TEMPORARY_PROOF_UPLOADS==='enabled'&&encryptionReady&&reviewers.size>0;
  return {reviewer,enabled,canSubmit:enabled&&Boolean(email)&&(!reviewer||reviewers.size>1)};
}

function temporaryProofKey(env) {
  const key=Uint8Array.from(env.TV_TEMPORARY_PROOF_KEY.match(/../g),value=>parseInt(value,16));
  return crypto.subtle.importKey('raw',key,'AES-GCM',false,['encrypt','decrypt']);
}

function temporaryProofCipher(id,nonce) {
  return {name:'AES-GCM',iv:new Uint8Array(nonce),additionalData:new TextEncoder().encode(id)};
}

async function expireTemporaryProofs(db,now) {
  await db.prepare(`UPDATE temporary_call_proofs
    SET state='expired',document=NULL,nonce=NULL,media_type=NULL
    WHERE state='submitted' AND expires_at<=?`).bind(now).run();
}

async function temporaryProofBytes(request,type) {
  const reader=request.body?.getReader();
  if(!reader)return null;
  const chunks=[];
  let size=0;
  while(true){
    const {done,value}=await reader.read();
    if(done)break;
    size+=value.byteLength;
    if(size>temporaryProofMaxSize){
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes=new Uint8Array(await new Blob(chunks).arrayBuffer());
  const valid=type==='application/pdf'?new TextDecoder().decode(bytes.slice(0,5))==='%PDF-':recognizedMedia(type,bytes);
  return valid?bytes:null;
}

async function temporaryCallProof(request,env,url) {
  const account=request.headers.get('oai-authenticated-user-id');
  if(!account)return json({error:'Connexion requise.'},401);
  const {DB:db}=env;
  const config=temporaryProofConfiguration(request,env);
  const now=Date.now();
  const reviewerRoute=url.pathname.endsWith('/review');
  if(reviewerRoute&&!config.reviewer)return json({error:'Accès réservé aux vérificateurs habilités.'},403);
  if(request.method==='GET'){
    await expireTemporaryProofs(db,now);
    if(reviewerRoute)return listOrReadTemporaryProof(db,env,url,account,now);
    const proof=await db.prepare(`SELECT id,kind,state,draft_revision AS revision,submitted_at AS submittedAt,
      expires_at AS expiresAt,decision_note AS note FROM temporary_call_proofs WHERE owner_id=?`).bind(account).first();
    return json({...config,proof,maxBytes:temporaryProofMaxSize,retentionDays:14,noticeVersion:temporaryProofNoticeVersion});
  }
  if(request.headers.get('origin')!==url.origin)return json({error:'Origine refusée.'},403);
  if(reviewerRoute&&request.method==='POST')return decideTemporaryProof(request,db,url,account,now);
  if(reviewerRoute)return json({error:'Méthode non autorisée.'},405);
  if(request.method==='DELETE'){
    const id=url.searchParams.get('id')??'';
    if(!publicationId.test(id))return json({error:'Justificatif introuvable.'},404);
    const withdrawn=await db.prepare('DELETE FROM temporary_call_proofs WHERE owner_id=? AND id=?').bind(account,id).run();
    return withdrawn.meta.changes?json({withdrawn:true}):json({error:'Justificatif introuvable.'},404);
  }
  if(request.method!=='PUT')return json({error:'Méthode non autorisée.'},405);
  if(!config.canSubmit)return json({error:config.enabled?
    'Un autre vérificateur habilité doit être disponible pour examiner ton dossier.':'Le dépôt de pièces réelles est désactivé pour ce site.'},403);

  if(request.headers.get('x-proof-notice')!==temporaryProofNoticeVersion){
    return json({error:'Accepte les conditions de dépôt du justificatif.'},400);
  }
  const id=url.searchParams.get('id')??'';
  const revision=Number(url.searchParams.get('revision'));
  const previous=url.searchParams.get('previous')??'';
  const kind=url.searchParams.get('kind');
  const type=request.headers.get('content-type');
  if(!publicationId.test(id)||!Number.isSafeInteger(revision)||revision<1||
      (previous&&!publicationId.test(previous))||!temporaryProofTypes.includes(type)){
    return json({error:'Dépôt invalide. Fournis une image ou un PDF.'},400);
  }
  const draft=await db.prepare(`SELECT d.details,d.revision,d.rules_version,d.rules_accepted_at,
    EXISTS(SELECT 1 FROM temporary_call_restrictions r WHERE r.account_id=d.owner_id AND r.blocked_until>?) AS blocked
    FROM temporary_call_drafts d WHERE d.owner_id=?`).bind(now,account).first();
  if(!draft||draft.revision!==revision)return json({error:'Enregistre d’abord la dernière version de ton dossier.'},409);
  if(draft.rules_version!==temporaryCallRulesVersion||draft.rules_accepted_at===null){
    return json({error:'Accepte et enregistre les règles de l’appel avant de déposer un justificatif.'},409);
  }
  if(draft.blocked)return json({error:'Les appels privés sont suspendus pour ce compte.'},403);
  const details=JSON.parse(draft.details);
  const expected=details.proof==='housing'?['housing']:details.proof==='fundraiser'?['medical','other-aid']:[];
  if(!expected.includes(kind))return json({error:'Ce type de justificatif ne correspond pas au dossier.'},400);
  const thirdParty=details.subject==='other';
  if(thirdParty&&request.headers.get('x-proof-consent')!=='confirmed'){
    return json({error:'Confirme l’accord de la personne concernée pour transmettre cette pièce.'},400);
  }
  const bytes=await temporaryProofBytes(request,type);
  if(!bytes)return json({error:'Pièce invalide ou trop volumineuse. Limite de 768 Ko.'},400);
  const nonce=crypto.getRandomValues(new Uint8Array(12));
  const document=await crypto.subtle.encrypt(temporaryProofCipher(id,nonce),await temporaryProofKey(env),bytes);
  const record=await db.prepare(`
    INSERT INTO temporary_call_proofs(id,owner_id,draft_revision,kind,state,media_type,document,nonce,submitted_at,expires_at,notice_version,third_party_authorized)
    SELECT ?1,?2,?3,?4,'submitted',?5,?6,?7,?8,?9,?11,?12
    WHERE EXISTS(SELECT 1 FROM temporary_call_drafts WHERE owner_id=?2 AND revision=?3 AND rules_version=?13 AND rules_accepted_at IS NOT NULL)
      AND NOT EXISTS(SELECT 1 FROM temporary_call_restrictions WHERE account_id=?2 AND blocked_until>?8)
      AND (?10='' OR EXISTS(SELECT 1 FROM temporary_call_proofs WHERE owner_id=?2 AND id=?10))
    ON CONFLICT(owner_id) DO UPDATE SET id=excluded.id,draft_revision=excluded.draft_revision,kind=excluded.kind,
      state=excluded.state,media_type=excluded.media_type,document=excluded.document,nonce=excluded.nonce,
      submitted_at=excluded.submitted_at,expires_at=excluded.expires_at,decision_note=NULL,
      notice_version=excluded.notice_version,third_party_authorized=excluded.third_party_authorized
    WHERE temporary_call_proofs.id=?10 AND temporary_call_proofs.id<>excluded.id
    RETURNING id,state
  `).bind(id,account,revision,kind,type,document,nonce,now,now+temporaryProofLifetime,previous,temporaryProofNoticeVersion,Number(thirdParty),temporaryCallRulesVersion).first();
  if(record)return json(record,201);
  const retry=await db.prepare('SELECT id,state FROM temporary_call_proofs WHERE id=? AND owner_id=? AND draft_revision=?')
    .bind(id,account,revision).first();
  return retry?json(retry):json({error:'Le dossier a changé. Actualise avant un nouveau dépôt.'},409);
}

async function listOrReadTemporaryProof(db,env,url,reviewer,now) {
  const id=url.searchParams.get('id');
  const pending=`p.state='submitted' AND p.expires_at>?1 AND p.owner_id<>?2`;
  if(id===null){
    const {results}=await db.prepare(`SELECT p.id,p.kind,p.submitted_at AS submittedAt,
      json_extract(d.details,'$.description') AS purpose,json_extract(d.details,'$.subject') AS subject,
      json_extract(d.details,'$.occupancyStart') AS occupancyStart
      FROM temporary_call_proofs p JOIN temporary_call_drafts d ON d.owner_id=p.owner_id AND d.revision=p.draft_revision
      WHERE ${pending} ORDER BY p.submitted_at,p.id LIMIT 50`).bind(now,reviewer).all();
    return json({proofs:results});
  }
  if(!publicationId.test(id))return json({error:'Justificatif introuvable.'},404);
  const proof=await db.prepare(`SELECT p.document,p.nonce,p.media_type FROM temporary_call_proofs p
    JOIN temporary_call_drafts d ON d.owner_id=p.owner_id AND d.revision=p.draft_revision
    WHERE ${pending} AND p.id=?3`).bind(now,reviewer,id).first();
  if(!proof)return json({error:'Justificatif introuvable.'},404);
  const bytes=await crypto.subtle.decrypt(temporaryProofCipher(id,proof.nonce),await temporaryProofKey(env),new Uint8Array(proof.document));
  await db.prepare('INSERT INTO temporary_call_proof_audit VALUES (?,?,?,?,?)')
    .bind(crypto.randomUUID(),id,reviewer,'view',now).run();
  const ext={'application/pdf':'pdf','image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[proof.media_type];
  return new Response(bytes,{headers:{...privateHeaders,'Content-Type':proof.media_type,
    'Content-Disposition':`inline; filename="justificatif.${ext}"`,'X-Content-Type-Options':'nosniff'}});
}

async function decideTemporaryProof(request,db,url,reviewer,now) {
  const input=await privacyInput(request,url);
  const state=input?.decision;
  const note=groupText(input?.note,280);
  if(typeof input?.id!=='string'||!publicationId.test(input.id)||!temporaryProofDecisions.includes(state)||
      (state==='approved'?input.checks?.issuer!==true||input.checks?.relevance!==true||input.checks?.specific!==true:!note)){
    return json({error:'Complète les vérifications ou indique la correction demandée.'},400);
  }
  const confirmed=state!=='approved'||Boolean(await db.prepare(`SELECT 1 FROM temporary_call_proof_audit
    WHERE proof_id=? AND reviewer_id=? AND action='view' LIMIT 1`).bind(input.id,reviewer).first());
  if(!confirmed)return json({error:'Consulte d’abord le justificatif avant de le valider.'},400);
  const eligible=`p.id=?1 AND p.owner_id<>?2 AND p.state='submitted' AND p.expires_at>?3
    AND EXISTS(SELECT 1 FROM temporary_call_drafts d WHERE d.owner_id=p.owner_id AND d.revision=p.draft_revision)`;
  const [,updated]=await db.batch([
    db.prepare(`INSERT INTO temporary_call_proof_audit
      SELECT ?4,p.id,?2,?5,?3 FROM temporary_call_proofs p WHERE ${eligible}`)
      .bind(input.id,reviewer,now,crypto.randomUUID(),state),
    db.prepare(`UPDATE temporary_call_proofs AS p SET state=?4,decision_note=?5,document=NULL,nonce=NULL,media_type=NULL
      WHERE ${eligible} RETURNING id,state`).bind(input.id,reviewer,now,state,note||null)
  ]);
  return updated.results.length?json(updated.results[0]):json({error:'Ce dossier est indisponible ou a changé.'},409);
}
