// Angel Group & Education Bridge — Profile shortcut + independent authenticated portal.
// Live mutations stay disabled until schema, institutional identities and Shield are verified.
;(()=> {
 const marker='angel-education-bridge-v1';
 if(page.includes(marker))return;
 const anchor="iconButton('edit','Modifier le profil','id=\"edit-profile\" '+(!profileReady||profileSaving?'disabled':''))+";
 if(page.split(anchor).length!==2)throw Error('Education profile anchor missing');
 page=page.replace(anchor,()=>anchor+"(activePage?'':'<a class=\"angel-education-link\" href=\"/education/\">Éducation</a>')+");
 const routeAnchor="requestedPage==='profil'?'user':";
 if(page.split(routeAnchor).length!==2)throw Error('Education navigation anchor missing');
 page=page.replace(routeAnchor,()=>routeAnchor+"requestedPage==='messages'?'inbox':");
 page=page.replace('</head>','<style>.angel-education-link{display:inline-flex;align-items:center;min-height:44px;padding:0 14px;border:1px solid #b79a55;border-radius:22px;color:#f1ce7b;text-decoration:none;font-weight:650}</style><meta id="'+marker+'" content="1.0"></head>');
 const portal=String.raw`<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Éducation · Charlie’s Angel TV</title><style>
 *{box-sizing:border-box}body{margin:0;background:#0c0f15;color:#f1eee5;font:16px system-ui,sans-serif}main{max-width:760px;margin:auto;padding:20px 16px 44px}header{display:flex;align-items:center;gap:14px;margin-bottom:25px}a{color:#efcb77;text-decoration:none}h1{font:700 27px Georgia,serif;color:#efcb77;margin:0}h2{font-size:17px;margin:0 0 9px}p{line-height:1.5;color:#b7bdc8;margin:7px 0}section{border:1px solid #3b3b3d;background:#151923;border-radius:17px;padding:17px;margin:12px 0}button,select,input,textarea{font:inherit;min-height:44px;border:1px solid #7b6a48;border-radius:12px;background:#20242d;color:#f3eee2;padding:10px}button{cursor:pointer}.primary{background:#efcb77;color:#19160e;border:0;font-weight:700}button:disabled{opacity:.5;cursor:default}nav{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}nav button{padding:9px 4px;font-size:14px}nav button[aria-selected=true]{background:#efcb77;color:#19160e}label{display:block;margin:10px 0 4px}select,input,textarea{width:100%}.pill{display:inline-block;border:1px solid #9a8045;color:#efd08c;border-radius:20px;padding:4px 10px;font-size:13px}.item{border-top:1px solid #343842;padding:12px 0}.actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.actions button{flex:1}small{color:#b7bdc8}#status{color:#f0ce83;white-space:pre-wrap}#panel{min-height:220px}[hidden]{display:none!important}@media(max-width:380px){main{padding-inline:12px}nav button{font-size:13px}}
 </style></head><body><main><header><a href="/?vue=profil" aria-label="Retour au profil">← Profil</a><h1>Éducation</h1></header><div id="mode" class="pill">Chargement…</div><p id="status" role="status"></p><nav aria-label="Espace éducation"><button data-tab="groups" aria-selected="true">Mes groupes</button><button data-tab="works" aria-selected="false">Mes travaux</button><button data-tab="passport" aria-selected="false">Mon dossier</button></nav><div id="panel"></div><p><small>Les créations personnelles restent dans les publications ordinaires. Les remises institutionnelles nécessitent une autorisation spécifique pour être publiées.</small></p></main>
 <script src="/education/app.js" defer></script></body></html>`;
 const client=String.raw`(()=>{'use strict';
 const $=id=>document.getElementById(id), panel=$('panel'),status=$('status');
 let tab='groups',data={enrollments:[],groups:[],works:[],transfers:[],approvals:[],reviewTransfers:[],reviewPublications:[],demo:true};
 const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(cls)n.className=cls;return n};
 const button=(text,fn)=>{let b=el('button',text,'primary');b.type='button';b.onclick=fn;return b};
 const sec=(title,desc)=>{const s=el('section');s.append(el('h2',title));if(desc)s.append(el('p',desc));panel.append(s);return s};
 const link=(text,href)=>{let a=el('a',text);a.href=href;return a};
 const labels={requested:'En attente',released:'Dossier autorisé',approved:'Approuvé',declined:'Refusé',cancelled:'Annulé',withdrawn:'Retiré',revoked:'Révoqué',active:'Actif',archived:'Archivé'};
 const label=s=>labels[s]||s;
 async function request(input){const r=await fetch('/api/education-bridge',{method:input?'POST':'GET',credentials:'same-origin',cache:'no-store',...(input?{headers:{'Content-Type':'application/json'},body:JSON.stringify(input)}:{})});let d=await r.json();if(!r.ok)throw Error(d.error||'Service indisponible');return d}
 async function refresh(){try{data=await request();$('mode').textContent=data.demo?'Aperçu test · aucune donnée réelle':'Espace institutionnel';status.textContent=data.demo?'Les institutions ne sont pas encore configurées. Aucun transfert ni publication ne sera effectué.':'';render()}catch(e){$('mode').textContent='Indisponible';status.textContent=e.message;render()}}
 async function action(input){try{await request(input);await refresh();status.textContent='Demande enregistrée.'}catch(e){status.textContent=e.message}}
 const row=(s,title,desc)=>{let d=el('div',undefined,'item');d.append(el('strong',title),el('p',desc));s.append(d);return d};
 function render(){panel.replaceChildren();
 if(tab==='groups'){
  let s=sec('Mes groupes institutionnels','Retrouve tes cours et les dossiers de remise dans Messages.');
  for(const e of data.enrollments)row(s,e.institution,'Niveau : '+e.level+' · '+label(e.state));
  if(!data.enrollments.length)s.append(el('p','Aucun rattachement institutionnel actif.'));
  for(const g of data.groups)row(s,g.name,'Groupe académique privé');
  s.append(link('Ouvrir Messages →','/?vue=messages'));
 }else if(tab==='works'){
  let p=sec('Création personnelle','Publie librement tes créations personnelles selon le règlement général.');
  p.append(link('Retour au profil et aux publications →','/?vue=profil'));
  let s=sec('Travaux institutionnels','Les devoirs, examens et travaux d’atelier restent privés. Demande une autorisation pour chaque travail.');
  for(const w of data.works){let d=row(s,w.title,w.kind+' · '+(w.individual_verified?'Travail individuel vérifié':'Vérification requise'));let a=data.approvals.find(p=>p.record_id===w.id&&['requested','approved'].includes(p.state));if(a){d.append(el('p',label(a.state)));d.append(button('Retirer ma demande',()=>action({action:'withdraw-publication',id:a.id})));}else if(w.individual_verified)d.append(button('Demander la publication',()=>action({action:'request-publication',id:w.id})))}
  if(!data.works.length)s.append(el('p','Aucun travail institutionnel vérifié.'));
  if(data.demo){row(s,'Exemple : poterie — remise d’atelier','Autorisation de l’établissement nécessaire. Exemple fictif.')}
 }else{
  let s=sec('Passeport académique','Ton compte personnel ne change jamais. Seuls les travaux académiques sélectionnés sont transférables.');
  for(const t of data.transfers){let d=row(s,'Transfert vers '+t.destination,label(t.state));if(['requested','released'].includes(t.state))d.append(button('Annuler la demande',()=>action({action:'cancel-transfer',id:t.id})))}
  if(!data.demo&&data.enrollments.some(e=>e.state==='active')){
   const form=el('form'), origin=el('select'), dest=el('input'), mode=el('select');dest.required=true;dest.placeholder='Code de la nouvelle institution';dest.maxLength=150;
   for(const e of data.enrollments.filter(e=>e.state==='active')){const o=el('option',e.institution+' — '+e.level);o.value=e.id;origin.append(o)}
   for(const [v,l] of [['transfer','Transfert définitif'],['parallel','Inscription parallèle']]){const o=el('option',l);o.value=v;mode.append(o)}
   form.append(el('label','Institution actuelle'),origin,el('label','Nouvelle institution'),dest,el('label','Type de transfert'),mode,el('p','Sélectionne uniquement les travaux individuels à transmettre.'));
   const checks=[];
   for(const w of data.works.filter(w=>w.individual_verified)){const c=el('input');c.type='checkbox';c.style.width='auto';c.value=w.id;const l=el('label');l.append(c,document.createTextNode(' '+w.title));form.append(l);checks.push(c)}
   let submit=el('button','Demander le transfert','primary');submit.type='submit';form.append(submit);form.onsubmit=e=>{e.preventDefault();action({action:'request-transfer',origin:origin.value,destination:dest.value,mode:mode.value,records:checks.filter(c=>c.checked).map(c=>c.value)})};s.append(form);
  }
  if(data.demo)row(s,'Exemple : transfert vers un autre établissement','Demande → accord de l’établissement d’origine → évaluation humaine → nouvelle inscription. Exemple fictif.');
 }
 if(!data.demo&&(data.reviewTransfers.length||data.reviewPublications.length)){
  let s=sec('Décisions institutionnelles','Réservé aux administrateurs habilités. Aucune décision automatique.');
  for(const t of data.reviewTransfers){let d=row(s,'Dossier '+t.id,label(t.state));for(const w of t.records||[])d.append(el('p',w.title+' · '+w.kind));
    if(t.canRelease)d.append(button('Autoriser le dossier',()=>action({action:'release-transfer',id:t.id})));
    // Approvals remain gated until the institution can actually inspect all selected evidence.
    if(t.canReview){d.append(el('p','Examen humain requis. Décision d’admission désactivée tant que les preuves vidéo et permissions ne sont pas validées.'))}
  }
  for(const p of data.reviewPublications){let d=row(s,p.title,label(p.state));d.append(el('p','L’autorisation de diffusion doit porter sur une copie contrôlée du travail. Publication réelle non activée.'))}
 }
 }
 for(const b of document.querySelectorAll('[data-tab]'))b.onclick=()=>{tab=b.dataset.tab;for(const c of document.querySelectorAll('[data-tab]'))c.setAttribute('aria-selected',String(c===b));render()};
 render();void refresh();
 })();`;

 async function angelEducationApi(request,env,u,account){
  const db=env.DB,now=Date.now(),id=()=>crypto.randomUUID(),valid=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,150}$/.test(x);
  const all=async(q,...p)=>(await db.prepare(q).bind(...p).all()).results;
  const first=(q,...p)=>db.prepare(q).bind(...p).first();
  const roles="m.user_id=?1 AND m.role='admin' AND m.active=1 AND a.active=1";
  if(request.method==='GET'){
    const enrollments=await all('SELECT id,institution,level,state FROM angel_edu_enrollments WHERE student=? ORDER BY created_at DESC LIMIT 100',account);
    const groups=await all("SELECT g.id,g.name FROM angel_edu_group_links l JOIN chat_groups g ON g.id=l.group_id JOIN angel_storage_members m ON m.account_id=l.institution JOIN angel_storage_accounts a ON a.id=l.institution WHERE m.user_id=?1 AND m.active=1 AND a.active=1 AND (g.admin_id=?1 OR EXISTS(SELECT 1 FROM group_requests r WHERE r.group_id=g.id AND r.account_id=?1 AND r.state='approved')) LIMIT 100",account);
    const works=await all('SELECT r.id,r.title,r.kind,r.individual_verified FROM angel_edu_receipt_records r JOIN angel_edu_enrollments e ON e.id=r.enrollment JOIN group_assignment_receipts x ON x.id=r.receipt_id WHERE e.student=? ORDER BY r.registered_at DESC LIMIT 100',account);
    const approvals=await all('SELECT id,record_id,state,expires_at FROM angel_edu_receipt_publications WHERE student=? ORDER BY created_at DESC LIMIT 100',account);
    const transfers=await all('SELECT id,destination,state,mode,expires_at FROM angel_edu_transfers WHERE student=? ORDER BY created_at DESC LIMIT 100',account);
    const reviewTransfers=await all("SELECT DISTINCT t.id,t.state,CASE WHEN t.state='requested' AND m.account_id=e.institution THEN 1 ELSE 0 END AS canRelease,CASE WHEN t.state='released' AND m.account_id=t.destination THEN 1 ELSE 0 END AS canReview FROM angel_edu_transfers t JOIN angel_edu_enrollments e ON e.id=t.origin JOIN angel_storage_members m ON ((m.account_id=e.institution AND t.state='requested') OR (m.account_id=t.destination AND t.state='released')) JOIN angel_storage_accounts a ON a.id=m.account_id WHERE "+roles+" AND t.expires_at>?2 AND t.student<>?1 AND NOT EXISTS(SELECT 1 FROM blocked_contact_pairs b WHERE (b.viewer_id=?1 AND b.peer_id=t.student) OR (b.viewer_id=t.student AND b.peer_id=?1)) LIMIT 100",account,now);
    for(const t of reviewTransfers)t.records=await all('SELECT r.title,r.kind FROM angel_edu_transfer_receipts x JOIN angel_edu_receipt_records r ON r.id=x.record_id WHERE x.transfer_id=? LIMIT 100',t.id);
    const reviewPublications=await all("SELECT p.id,p.state,r.title FROM angel_edu_receipt_publications p JOIN angel_edu_receipt_records r ON r.id=p.record_id JOIN angel_edu_enrollments e ON e.id=r.enrollment JOIN angel_storage_members m ON m.account_id=e.institution JOIN angel_storage_accounts a ON a.id=m.account_id WHERE "+roles+" AND p.expires_at>?2 AND p.state IN ('requested','approved') AND p.student<>?1 AND NOT EXISTS(SELECT 1 FROM blocked_contact_pairs b WHERE (b.viewer_id=?1 AND b.peer_id=p.student) OR (b.viewer_id=p.student AND b.peer_id=?1)) LIMIT 100",account,now);
    return json({demo:false,enrollments,groups,works,approvals,transfers,reviewTransfers,reviewPublications});
  }
  if(request.method!=='POST')return json({error:'Méthode refusée.'},405);
  if(request.headers.get('origin')!==u.origin)return json({error:'Origine refusée.'},403);
  const x=await readMessageInput(request,16000);
  if(request.headers.get('content-type')?.split(';')[0]!=='application/json'||!x)return json({error:'Requête invalide.'},400);
  if(x.action==='request-transfer'){
    if(!valid(x.origin)||!valid(x.destination)||!['transfer','parallel'].includes(x.mode)||!Array.isArray(x.records)||x.records.length>100||x.records.some(a=>!valid(a))||new Set(x.records).size!==x.records.length)return json({error:'Demande invalide.'},400);
    const t=id();await db.batch([db.prepare("INSERT INTO angel_edu_transfers(id,student,origin,destination,mode,state,created_at,expires_at) VALUES(?,?,?,?,?,'requested',?,?)").bind(t,account,x.origin,x.destination,x.mode,now,now+30*86400000),...x.records.map(r=>db.prepare('INSERT INTO angel_edu_transfer_receipts VALUES(?,?)').bind(t,r))]);return json({id:t},201);
  }
  if(!valid(x.id))return json({error:'Identifiant invalide.'},400);
  let changed;
  if(x.action==='cancel-transfer')changed=await first("UPDATE angel_edu_transfers SET state='cancelled' WHERE id=? AND student=? AND state IN ('requested','released') RETURNING id",x.id,account);
  else if(x.action==='request-publication'){
    const p=id();await db.prepare("INSERT INTO angel_edu_receipt_publications(id,record_id,student,state,created_at,expires_at) VALUES(?,?,?,'requested',?,?)").bind(p,x.id,account,now,now+30*86400000).run();return json({id:p},201);
  }else if(x.action==='withdraw-publication')changed=await first("UPDATE angel_edu_receipt_publications SET state='withdrawn' WHERE id=? AND student=? AND state IN ('requested','approved') RETURNING id",x.id,account);
  else if(x.action==='release-transfer')changed=await first("UPDATE angel_edu_transfers SET state='released',release_by=?1,release_at=?2 WHERE id=?3 AND state='requested' AND expires_at>?2 AND student<>?1 AND NOT EXISTS(SELECT 1 FROM blocked_contact_pairs b WHERE (b.viewer_id=?1 AND b.peer_id=student) OR (b.viewer_id=student AND b.peer_id=?1)) AND EXISTS(SELECT 1 FROM angel_edu_enrollments e JOIN angel_storage_members m ON m.account_id=e.institution JOIN angel_storage_accounts a ON a.id=m.account_id WHERE e.id=origin AND "+roles+") RETURNING id",account,now,x.id);
  else return json({error:'Décision non activée. Validation humaine et revue des fichiers nécessaires.'},403);
  return changed?json({ok:true}):json({error:'Dossier indisponible ou non autorisé.'},403);
 }
 const before=server_default.fetch;
 server_default.fetch=async function(request,env,ctx){
  const u=new URL(request.url),account=request.headers.get('oai-authenticated-user-id');
  if(!['/education/','/education/app.js','/api/education-bridge'].includes(u.pathname))return before.call(this,request,env,ctx);
  if(!account)return json({error:'Connexion requise.'},401);
  if(u.searchParams.has('identite'))return json({error:'Utilise ton compte personnel.'},403);
  if(request.method==='GET'&&u.pathname==='/education/')return new Response(portal,{headers:{...privateHeaders,'content-type':'text/html; charset=utf-8','content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'"}});
  if(request.method==='GET'&&u.pathname==='/education/app.js')return new Response(client,{headers:{...privateHeaders,'content-type':'text/javascript; charset=utf-8','x-content-type-options':'nosniff'}});
  if(u.pathname!=='/api/education-bridge')return json({error:'Méthode non autorisée.'},405);
  // Two explicit gates, both off until real security and institutional provisioning checks.
  if(env.ANGEL_EDUCATION_BRIDGE_ENABLED!=='1'||env.ANGEL_EDUCATION_ACCESS_VERIFIED!=='1'){
   if(request.method==='GET')return json({demo:true,enrollments:[],groups:[],works:[],approvals:[],transfers:[],reviewTransfers:[],reviewPublications:[]});
   return json({error:'Les actions institutionnelles ne sont pas encore activées. Aucun transfert effectué.'},403);
  }
  try{return await angelEducationApi(request,env,u,account)}catch{return json({error:'Opération refusée ou dossier indisponible.'},409)};
 };
})();
