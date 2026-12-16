/** Module for an authenticated Charlie's Angel TV Worker.
 * No direct payment paths. All accounting mutations are internal trusted functions,
 * not browser routes. The host must supply the verified session / role adapter.
 */
const MODELS = new Set(['prisme','citronFume','emeraudeMiroir','crepusculePaillete','glam','roseVelours','cosmique','papillons','sireneAbyssale','halo','carnaval','dualite',
  "animal-dog","animal-cat","animal-rabbit","animal-mouse","animal-hamster","animal-bear","animal-koala","animal-panda","animal-fox","animal-wolf","animal-raccoon","animal-deer","animal-squirrel","animal-monkey","animal-lion","animal-tiger","animal-leopard","animal-zebra","animal-giraffe","animal-elephant","animal-hippo","animal-pig","animal-cow","animal-goat","animal-sheep","animal-chicken","animal-rooster","animal-duck","animal-owl","animal-penguin","animal-frog","animal-crocodile"
]);
const TYPES = new Set(['photo','video','live']);
const ID=/^[A-Za-z0-9._:-]{1,160}$/;
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const requiredId=(value)=>{if(typeof value!=='string'||!ID.test(value))throw fail('Identifiant invalide');return value;};
const contentType=value=>{if(!TYPES.has(value))throw fail('Type de contenu invalide');return value;};
const text=(value,limit)=>{if(typeof value!=='string')throw fail('Texte invalide');let val=value.trim().normalize('NFKC');if(val.length<2||val.length>limit||/[\u0000-\u001f\u007f]/u.test(val))throw fail('Texte invalide');return val;};
const cents=n=>{if(!Number.isSafeInteger(n)||n<0||n>1e12)throw fail('Montant en centimes invalide');return n;};
const timestamp=n=>{if(!Number.isSafeInteger(n)||n<0)throw fail('Date invalide');return n;};
const now=()=>Date.now();
const newID=()=>crypto.randomUUID();
const json=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
async function first(db,sql,...args){return db.prepare(sql).bind(...args).first();}
async function all(db,sql,...args){return (await db.prepare(sql).bind(...args).all()).results;}
async function run(db,sql,...args){return db.prepare(sql).bind(...args).run();}
function safeLook(row){return {id:row.id,name:row.name,author:row.author_label,status:row.status,settings:{id:row.model,colors:JSON.parse(row.colors_json),intensity:row.intensity},createdAt:row.created_at};}
export function validateRecipe(raw){
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||!MODELS.has(raw.id))throw fail('Look de base inconnu');
  if(!Array.isArray(raw.colors)||raw.colors.length!==3||raw.colors.some(c=>typeof c!=='string'||!/^#[0-9a-f]{6}$/i.test(c)))throw fail('Trois couleurs hexadécimales sont nécessaires');
  if(!Number.isInteger(raw.intensity)||raw.intensity<1||raw.intensity>100)throw fail('Intensité hors limites');
  return {id:raw.id,colors:raw.colors.map(c=>c.toLowerCase()),intensity:raw.intensity};
}
function actor(session){if(!session?.id)throw fail('Authentification requise',401);return {id:requiredId(session.id),label:text(session.displayName||session.id,80),moderator:Array.isArray(session.permissions)&&session.permissions.includes('makeup:moderate')};}
function requireModerator(session){const a=actor(session);if(!a.moderator)throw fail('Accès réservé à la modération',403);return a;}
async function getJSON(request){
  const type=(request.headers.get('content-type')||'').toLowerCase();
  if(!type.startsWith('application/json'))throw fail('JSON requis',415);
  // Enforce a bounded request before parsing, even if Content-Length is absent.
  if(!request.body)throw fail('Corps manquant');
  const reader=request.body.getReader();let length=0;const chunks=[];
  try{while(true){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>8192){await reader.cancel();throw fail('Corps trop volumineux',413);}chunks.push(value);}}
  finally{reader.releaseLock();}
  const bytes=new Uint8Array(length);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
  try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{throw fail('JSON invalide');}
}
export async function submitLook(db,session,body,{screen=async()=>({approved:false,reason:'Modération requise'})}={}){
 const a=actor(session),name=text(body?.name,60),settings=validateRecipe(body?.settings);
 const nameKey=name.toLocaleLowerCase('fr');
 const count=await first(db,'SELECT COUNT(*) AS n FROM ca_art_looks WHERE author_id=? AND created_at>=?',a.id,now()-86400000);
 if(count.n>=30)throw fail('Limite quotidienne de soumission atteinte',429);
 const duplicate=await first(db,'SELECT id FROM ca_art_looks WHERE author_id=? AND name_key=? AND status IN (\'pending\',\'approved\')',a.id,nameKey);
 const suspicious=/https?:|www\.|@/i.test(name);
 // The trusted server screening adapter is optional. Without it, fail closed to human review.
 let result={approved:false,reason:duplicate?'Nom en double':suspicious?'Nom à vérifier':'Vérification requise'};
 if(!duplicate&&!suspicious){
   try{const checked=await screen({name,settings,authorId:a.id});if(checked?.approved===true)result={approved:true,reason:null};else if(typeof checked?.reason==='string')result.reason=checked.reason.slice(0,160);}
   catch{result.reason='Vérification indisponible';}
 }
 const id=newID(),created=now(),status=result.approved?'approved':'pending';
 await run(db,'INSERT INTO ca_art_looks(id,author_id,author_label,name,name_key,model,colors_json,intensity,status,review_reason,reviewed_by,created_at,reviewed_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',id,a.id,a.label,name,nameKey,settings.id,JSON.stringify(settings.colors),settings.intensity,status,result.reason,result.approved?'automatic':null,created,result.approved?created:null);
 return {id,status,redirectSection:status==='approved'?'community':'submissions'};
}
export async function catalogue(db){
 return (await all(db,"SELECT * FROM ca_art_looks WHERE status='approved' ORDER BY created_at DESC,id LIMIT 100")).map(safeLook);
}
export async function ownLooks(db,session){
 const a=actor(session);
 return (await all(db,'SELECT * FROM ca_art_looks WHERE author_id=? ORDER BY created_at DESC,id LIMIT 100',a.id)).map(r=>({...safeLook(r),reviewReason:r.review_reason}));
}
export async function pendingLooks(db,session){
 requireModerator(session);
 return (await all(db,"SELECT * FROM ca_art_looks WHERE status='pending' ORDER BY created_at,id LIMIT 100")).map(r=>({...safeLook(r),reviewReason:r.review_reason}));
}
export async function moderate(db,session,{id,decision,reason=null}){
 const a=requireModerator(session);requiredId(id);
 if(!['approved','rejected'].includes(decision))throw fail('Décision invalide');
 if(decision==='rejected')reason=text(reason,160);else reason=null;
 const r=await run(db,"UPDATE ca_art_looks SET status=?,review_reason=?,reviewed_by=?,reviewed_at=? WHERE id=? AND status='pending'",decision,reason,a.id,now(),id);
 if(!r.meta?.changes)throw fail('Soumission introuvable ou déjà traitée',409);
 return {id,status:decision};
}
export async function earnings(db,session){
 const a=actor(session);
 return all(db,'SELECT e.revenue_event_id,e.usage_id,e.currency,e.eligible_cents,e.rate_bps,e.share_cents,e.status,e.event_at,u.content_id,u.content_type,COALESCE((SELECT SUM(r.share_cents) FROM ca_art_reversal r WHERE r.revenue_event_id=e.revenue_event_id),0) AS reversed_cents FROM ca_art_entitlement e JOIN ca_art_usage u ON u.id=e.usage_id WHERE e.author_id=? ORDER BY e.recorded_at DESC LIMIT 100',a.id);
}
/** Mount beneath an existing authenticated Worker. Authenticate by verified session,
 * not body or caller-supplied headers. Host CSRF protection and rate limiting also apply.
 * Returns null for unrelated routes. No revenue recording is exposed to the client.
 */
export async function artisticRoutes(request,db,{authenticate,screen,verifyMutation}){
 const url=new URL(request.url);
 const prefix='/api/studio/maquillage-artistique';
 if(url.pathname!==prefix&&!url.pathname.startsWith(prefix+'/'))return null;
 const path=url.pathname.slice(prefix.length),method=request.method;
 try{
   if(path==='/catalogue'&&method==='GET')return json({looks:await catalogue(db)});
   const session=await authenticate(request);
   if(!session?.id)throw fail('Authentification requise',401);
   if(method!=='GET'){
     // Host must validate CSRF/session and same-origin for all writes.
     if(!verifyMutation||await verifyMutation(request,session)!==true)throw fail('Requête refusée',403);
   }
   if(path==='/soumissions'&&method==='GET')return json({looks:await ownLooks(db,session)});
   if(path==='/soumissions'&&method==='POST')return json(await submitLook(db,session,await getJSON(request),{screen}),201);
   if(path==='/moderation'&&method==='GET')return json({looks:await pendingLooks(db,session)});
   if(path==='/moderation'&&method==='POST')return json(await moderate(db,session,await getJSON(request)));
   if(path==='/revenus'&&method==='GET')return json({entries:await earnings(db,session)});
   return json({error:'Route ou méthode non disponible'},404);
 }catch(e){return json({error:e.status?e.message:'Service indisponible'},e.status||500);}
}
/** Trusted hook called only after host authorizes the publication or live segment and
 * has verified that the approved look version was applied. No introspection of media.
 * Same content may have successive live segments; one active usage per content.
 */
export async function beginUsage(db,{contentId,type,publisherId,lookId,at=now()}){
 requiredId(contentId);contentType(type);requiredId(publisherId);requiredId(lookId);timestamp(at);
 const look=await first(db,"SELECT author_id FROM ca_art_looks WHERE id=? AND status='approved'",lookId);
 if(!look)throw fail('Look non autorisé',409);
 const id=newID();
 await run(db,'INSERT INTO ca_art_usage(id,content_id,content_type,publisher_id,look_id,author_id,started_at) VALUES(?,?,?,?,?,?,?)',id,contentId,type,publisherId,lookId,look.author_id,at);
 return id;
}
export async function endUsage(db,{usageId,publisherId,at=now()}){
 requiredId(usageId);requiredId(publisherId);timestamp(at);
 const r=await run(db,'UPDATE ca_art_usage SET ended_at=? WHERE id=? AND publisher_id=? AND ended_at IS NULL AND started_at<=?',at,usageId,publisherId,at);
 if(!r.meta?.changes)throw fail('Usage introuvable ou déjà terminé',409);
}
/** Commission policy is an administrative internal operation and must be independently
 * approved; never wire it to an untrusted user or set a default.
 */
export async function configureRate(db,session,{type,basis,rateBps,effectiveAt}){
 const a=actor(session);if(!Array.isArray(session.permissions)||!session.permissions.includes('makeup:configure-revenue'))throw fail('Accès réservé à la comptabilité',403);
 contentType(type);if(!Number.isInteger(rateBps)||rateBps<0||rateBps>10000)throw fail('Taux invalide');
 basis=text(basis,200);timestamp(effectiveAt);if(effectiveAt<now())throw fail('Une politique ne doit pas être antidatée');
 const id=newID();
 await run(db,'INSERT INTO ca_art_rate_policy(id,type,basis,rate_bps,effective_at,approved_by) VALUES(?,?,?,?,?,?)',id,type,basis,rateBps,effectiveAt,a.id);
 return id;
}
/** Internal confirmed-revenue hook. This stores an accounting entitlement only.
 * Basis selection and billing reconciliation remain the responsibility of the host.
 */
export async function recordConfirmedRevenue(db,{eventId,usageId,currency='USD',eligibleCents,eventAt,confirmedBasis}){
 requiredId(eventId);requiredId(usageId);cents(eligibleCents);timestamp(eventAt);
 if(!/^[A-Z]{3}$/.test(currency))throw fail('Devise invalide');
 const existing=await first(db,'SELECT * FROM ca_art_entitlement WHERE revenue_event_id=?',eventId);
 if(existing){
   if(existing.usage_id!==usageId||existing.currency!==currency||existing.eligible_cents!==eligibleCents||existing.event_at!==eventAt)throw fail('Événement déjà enregistré avec des données différentes',409);
   return existing;
 }
 const usage=await first(db,'SELECT * FROM ca_art_usage WHERE id=?',usageId);
 if(!usage)throw fail('Usage inconnu',404);
 if(eventAt<usage.started_at||(usage.content_type==='live'&&usage.ended_at!==null&&eventAt>=usage.ended_at))throw fail('Recette hors de la période applicable',409);
 const policy=await first(db,'SELECT * FROM ca_art_rate_policy WHERE type=? AND effective_at<=? ORDER BY effective_at DESC LIMIT 1',usage.content_type,eventAt);
 const approved=policy&&typeof confirmedBasis==='string'&&policy.basis===confirmedBasis;
 const share=approved?Number((BigInt(eligibleCents)*BigInt(policy.rate_bps)+5000n)/10000n):null;
 await run(db,'INSERT INTO ca_art_entitlement(revenue_event_id,usage_id,author_id,policy_id,currency,eligible_cents,rate_bps,share_cents,status,event_at,recorded_at) VALUES(?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(revenue_event_id) DO NOTHING',eventId,usageId,usage.author_id,approved?policy.id:null,currency,eligibleCents,approved?policy.rate_bps:null,share,approved?'accrued':'awaiting_policy',eventAt,now());
 const saved=await first(db,'SELECT * FROM ca_art_entitlement WHERE revenue_event_id=?',eventId);
 if(saved.usage_id!==usageId||saved.currency!==currency||saved.eligible_cents!==eligibleCents||saved.event_at!==eventAt)throw fail('Conflit de données sur un événement',409);
 return saved;
}

/** Internal hook for confirmed refunds. The full reversal is capped at the original
 * eligible revenue. Calculate cumulative refund shares to avoid rounding drift.
 */
export async function recordConfirmedReversal(db,{reversalEventId,revenueEventId,eligibleCents}){
 requiredId(reversalEventId);requiredId(revenueEventId);cents(eligibleCents);
 if(!eligibleCents)throw fail('Montant nul');
 let existing=await first(db,'SELECT * FROM ca_art_reversal WHERE reversal_event_id=?',reversalEventId);
 if(existing){
   if(existing.revenue_event_id!==revenueEventId||existing.eligible_cents!==eligibleCents)throw fail('Événement de remboursement en conflit',409);
   return existing;
 }
 // This single SQL statement caps cumulative refunds in the database, including
 // concurrent inserts; only settled entitlements can produce a nonzero reversal.
 await run(db,`INSERT INTO ca_art_reversal(reversal_event_id,revenue_event_id,eligible_cents,share_cents,recorded_at)
   SELECT ?,e.revenue_event_id,?,
      CASE WHEN e.share_cents IS NULL THEN 0 ELSE
      MIN(e.share_cents,CAST(((COALESCE((SELECT SUM(r.eligible_cents) FROM ca_art_reversal r WHERE r.revenue_event_id=e.revenue_event_id),0)+?)*e.rate_bps+5000)/10000 AS INTEGER))
      - COALESCE((SELECT SUM(r.share_cents) FROM ca_art_reversal r WHERE r.revenue_event_id=e.revenue_event_id),0)
      END,?
   FROM ca_art_entitlement e
   WHERE e.revenue_event_id=? AND COALESCE((SELECT SUM(r.eligible_cents) FROM ca_art_reversal r WHERE r.revenue_event_id=e.revenue_event_id),0)+?<=e.eligible_cents
   ON CONFLICT(reversal_event_id) DO NOTHING`,
   reversalEventId,eligibleCents,eligibleCents,now(),revenueEventId,eligibleCents);
 existing=await first(db,'SELECT * FROM ca_art_reversal WHERE reversal_event_id=?',reversalEventId);
 if(!existing)throw fail('Recette inconnue ou montant de remboursement excessif',409);
 if(existing.revenue_event_id!==revenueEventId||existing.eligible_cents!==eligibleCents)throw fail('Remboursement en conflit',409);
 return existing;
}
