const temporaryCallReasons = [
  ['family','Rencontre familiale ou amicale'], ['celebration','Célébration'],
  ['work','Travail ou projet'], ['creative','Création ou répétition'], ['games','Jeux ou loisirs'],
  ['support','Entraide ou apprentissage'], ['housing','Fin de bail ou expulsion'],
  ['fundraiser','Demande d’aide avec collecte'], ['other','Autre']
];
const temporaryCallLinks=[...contactCircles,'verified'];
const temporaryCallModes=[
  ['audio','Audio pour tous'], ['host-video','Vidéo pour l’hôte, audio pour les invités'],
  ['video','Caméra et micro pour tous']
];
const temporaryCallRulesVersion='temporary-call-rules-v1';
const temporaryCallDescriptionLimits={min:5,max:300};
const temporaryCallBadInput=(error,field)=>json({error,field},400);
async function temporaryCallCodeHash(code) {
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code));
  return Array.from(new Uint8Array(hash),value=>value.toString(16).padStart(2,'0')).join('');
}
async function temporaryCallDraft(request,db,url){
  const account=request.headers.get('oai-authenticated-user-id');
  if(!account)return json({error:'Connexion requise.'},401);
  if(!['GET','PUT','POST','DELETE'].includes(request.method))return json({error:'Méthode non autorisée.'},405);
  const own=await db.prepare('SELECT 1 FROM message_contacts WHERE account_id=?').bind(account).first();
  if(!own)return json({error:'Active d’abord les messages directs.'},403);
  const restriction=await db.prepare('SELECT blocked_until FROM temporary_call_restrictions WHERE account_id=? AND blocked_until>?')
    .bind(account,Date.now()).first();
  const policy={blockedUntil:restriction?.blocked_until??null};
  const selectionSql=`
    SELECT c.account_id,c.code,coalesce(p.name,'Contact '||substr(c.code,1,6)) AS name,
      ${contactPairView('verified_contact_pairs','?1','c.account_id')} AS verified, circle.circle
    FROM saved_contacts s JOIN message_contacts c ON c.account_id=s.contact_id
    LEFT JOIN profiles p ON p.account_id=c.account_id
    LEFT JOIN account_contact_circles circle ON circle.owner_id=?1 AND circle.peer_id=c.account_id
    WHERE s.owner_id=?1 AND NOT ${contactPairView('blocked_contact_pairs','?1','c.account_id')}`;
  if(request.method==='GET'){
    const [stored,{results:contacts}]=await Promise.all([
      db.prepare('SELECT details,revision,rules_version,rules_accepted_at FROM temporary_call_drafts WHERE owner_id=?').bind(account).first(),
      db.prepare(selectionSql+' ORDER BY name,c.code LIMIT 200').bind(account).all()
    ]);
    return json({draft:stored?JSON.parse(stored.details):null,revision:stored?.revision??0,
      contacts:contacts.map(({code,name,verified,circle})=>({code,name,circle,verified:Boolean(verified)})),
      reasons:temporaryCallReasons,modes:temporaryCallModes,descriptionLimits:temporaryCallDescriptionLimits,
      rules:{version:temporaryCallRulesVersion,acceptedAt:stored?.rules_version===temporaryCallRulesVersion?stored.rules_accepted_at:null},...policy});
  }
  const input=await privacyInput(request,url);
  if(!input)return temporaryCallBadInput('Requête invalide.','request');
  if(request.method==='DELETE'){
    if(!Number.isSafeInteger(input.revision)||input.revision<1)return temporaryCallBadInput('Version du dossier invalide.','revision');
    const result=await db.prepare('DELETE FROM temporary_call_drafts WHERE owner_id=? AND revision=?').bind(account,input.revision).run();
    return result.meta.changes?json({revision:0}):json({error:'Le dossier a changé. Rouvre le formulaire.'},409);
  }
  if(request.method==='POST')return changeContactCode(db,account,input);
  if(restriction)return json({error:'Les appels privés sont suspendus pour ce compte.',...policy},403);
  const reason=input.reason;
  const rawDescription=typeof input.description==='string'?input.description:'';
  const description=rawDescription.trim();
  const {min,max}=temporaryCallDescriptionLimits;
  if(!temporaryCallReasons.some(([id])=>id===reason))return temporaryCallBadInput('Choisis une catégorie.','reason');
  if(rawDescription.length>max)return temporaryCallBadInput(`Le motif est limité à ${max} caractères.`,'description');
  if(description.length<min)return temporaryCallBadInput(`Écris le motif en une phrase d’au moins ${min} caractères.`,'description');
  if(!['self','other'].includes(input.subject))return temporaryCallBadInput('Indique qui est concerné.','subject');
  if(input.subject==='other'&&input.consent!==true)return temporaryCallBadInput('Confirme que la personne concernée est d’accord.','consent');
  if(input.rulesAccepted!==true||input.rulesVersion!==temporaryCallRulesVersion){
    return temporaryCallBadInput('Consulte et accepte les règles des appels temporaires avant d’enregistrer.','rulesAccepted');
  }
  if(!temporaryCallModes.some(([id])=>id===input.mode))return temporaryCallBadInput('Choisis les droits de caméra et de micro.','mode');
  if(!Number.isSafeInteger(input.revision)||input.revision<0)return temporaryCallBadInput('Version du dossier invalide.','revision');
  const guestLimit=reason==='family'?liveCapacityFormats.family.audience[1]:liveCapacityFormats.group.audience[1];
  if(!Array.isArray(input.guests)||!input.guests.length||input.guests.length>guestLimit||
      input.guests.some(item=>typeof item?.code!=='string'||!publicationId.test(item.code)||!temporaryCallLinks.includes(item.link))){
    return temporaryCallBadInput(`Choisis de 1 à ${guestLimit} contacts et indique leur lien avec toi.`,'guests');
  }
  const keys=input.guests.map(item=>item.code);
  if(new Set(keys).size!==keys.length)return temporaryCallBadInput('Un contact ne peut être ajouté qu’une fois.','guests');
  const {results:allowed}=await db.prepare(selectionSql+' AND c.code IN (SELECT value FROM json_each(?2))')
    .bind(account,JSON.stringify(keys)).all();
  const contacts=new Map(allowed.map(item=>[item.code,item]));
  for(const {code,link} of input.guests){
    const contact=contacts.get(code);
    if(!contact||(link==='verified'?!contact.verified:contact.circle!==link)){
      return temporaryCallBadInput('Choisis un contact disponible dont le cercle ou la vérification par code correspond au lien indiqué.','guests');
    }
  }
  let occupancyStart=null;
  if(reason==='housing'){
    occupancyStart=typeof input.occupancyStart==='string'?input.occupancyStart:'';
    const date=new Date(occupancyStart+'T00:00:00Z');
    if(!/^\d{4}-\d{2}-\d{2}$/.test(occupancyStart)||!Number.isFinite(+date)||
        date.toISOString().slice(0,10)!==occupancyStart||+date>Date.now()){
      return temporaryCallBadInput('Indique la date de début d’occupation du logement.','occupancyStart');
    }
    const threshold=new Date(date);
    threshold.setUTCDate(1);
    threshold.setUTCMonth(threshold.getUTCMonth()+3);
    const lastDay=new Date(Date.UTC(threshold.getUTCFullYear(),threshold.getUTCMonth()+1,0)).getUTCDate();
    threshold.setUTCDate(Math.min(date.getUTCDate(),lastDay));
    if(+threshold>Date.now())return temporaryCallBadInput('Ce motif exige au moins trois mois d’occupation.','occupancyStart');
  }
  const proof=reason==='housing'?'housing':reason==='fundraiser'?'fundraiser':null;
  const draft={reason,description,subject:input.subject,consent:input.subject==='other',mode:input.mode,
    guests:input.guests.map(({code,link})=>({code,link})),occupancyStart,proof};
  const serialized=JSON.stringify(draft);
  const result=await db.prepare(`INSERT INTO temporary_call_drafts(owner_id,details,revision,rules_version,rules_accepted_at)
    SELECT ?1,?2,1,?4,?5 WHERE ?3=0 OR EXISTS(SELECT 1 FROM temporary_call_drafts WHERE owner_id=?1)
    ON CONFLICT(owner_id) DO UPDATE SET details=excluded.details,
      revision=temporary_call_drafts.revision+(temporary_call_drafts.details<>excluded.details),
      rules_accepted_at=CASE WHEN temporary_call_drafts.rules_version=excluded.rules_version
        THEN coalesce(temporary_call_drafts.rules_accepted_at,excluded.rules_accepted_at) ELSE excluded.rules_accepted_at END,
      rules_version=excluded.rules_version
    WHERE temporary_call_drafts.revision=?3 RETURNING revision,rules_accepted_at`)
    .bind(account,serialized,input.revision,temporaryCallRulesVersion,Date.now()).first();
  if(!result){
    const current=await db.prepare('SELECT revision,details,rules_version,rules_accepted_at FROM temporary_call_drafts WHERE owner_id=?')
      .bind(account).first();
    if(current?.revision===input.revision+1&&current.details===serialized&&
        current.rules_version===temporaryCallRulesVersion&&current.rules_accepted_at!==null){
      return json({draft,revision:current.revision,rules:{version:temporaryCallRulesVersion,acceptedAt:current.rules_accepted_at}});
    }
    return json({error:'Le dossier a changé. Rouvre le formulaire pour consulter la dernière version.',field:'revision'},409);
  }
  return json({draft,revision:result.revision,rules:{version:temporaryCallRulesVersion,acceptedAt:result.rules_accepted_at}});
}

async function changeContactCode(db,account,input) {
  if(!await db.prepare('SELECT 1 FROM message_contacts WHERE account_id=?').bind(account).first())
    return json({error:'Active d’abord les messages directs.'},403);
  if(input.action==='share-code'){
    const code=crypto.randomUUID();
    const expiresAt=Date.now()+15*60*1000;
    await db.prepare(`INSERT INTO temporary_call_contact_codes VALUES (?,?,?)
      ON CONFLICT(account_id) DO UPDATE SET code_hash=excluded.code_hash,expires_at=excluded.expires_at`)
      .bind(account,await temporaryCallCodeHash(code),expiresAt).run();
    return json({code,expiresAt});
  }
  if(input.action!=='confirm-code')return temporaryCallBadInput('Action inconnue.','action');
  if(typeof input.code!=='string'||!publicationId.test(input.code))return temporaryCallBadInput('Saisis le code privé de ton contact.','code');
  const hash=await temporaryCallCodeHash(input.code);
  const now=Date.now();
  const eligibility=`
    FROM temporary_call_contact_codes k JOIN saved_contacts s ON s.contact_id=k.account_id AND s.owner_id=?1
    JOIN message_contacts c ON c.account_id=k.account_id
    WHERE k.code_hash=?2 AND k.expires_at>?3 AND k.account_id<>?1
      AND NOT ${contactPairView('blocked_contact_pairs','?1','k.account_id')}
  `;
  const [,contact]=await db.batch([
    db.prepare(`INSERT INTO temporary_call_contact_confirmations SELECT ?1,k.account_id ${eligibility}
      ON CONFLICT DO NOTHING`).bind(account,hash,now),
    db.prepare(`SELECT c.code,${contactPairView('verified_contact_pairs','?1','k.account_id')} AS verified ${eligibility}`)
      .bind(account,hash,now)
  ]);
  const matched=contact.results[0];
  if(!matched)return json({error:'Code indisponible pour tes contacts enregistrés.'},404);
  return json({contactCode:matched.code,verified:Boolean(matched.verified)});
}
