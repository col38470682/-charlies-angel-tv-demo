async function signupSource(request,db,url,account){
  if(request.method!=='PUT')return json({error:'Méthode non autorisée.'},405);
  const input=await privacyInput(request,url);
  if(!signupSources.some(([source])=>source===input?.source))return json({error:'Source invalide.'},400);
  await db.prepare('INSERT INTO signup_sources VALUES (?,?) ON CONFLICT(account_id) DO NOTHING')
    .bind(account,input.source).run();
  return json({ok:true});
}

async function signupSourceStats(request,env,account){
  const email=request.headers.get('oai-authenticated-user-email')?.trim().toLowerCase();
  const ownerEmail=env.TV_STATS_OWNER_EMAIL?.trim().toLowerCase();
  if(!account||!ownerEmail||email!==ownerEmail){
    return new Response('<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Accès réservé</title><main style="max-width:40rem;margin:2rem auto;padding:1rem;font:1rem system-ui"><h1>Accès réservé</h1><p>Ouvre Charlie’s Angel TV avec le compte propriétaire pour consulter ces statistiques.</p><a href="/">Retour à Charlie’s Angel TV</a></main></html>',
      {status:403,headers:{...privateHeaders,'content-type':'text/html; charset=utf-8'}});
  }
  if(request.method!=='GET')return json({error:'Méthode non autorisée.'},405);
  const {results}=await env.DB.prepare('SELECT source,count(*) AS total FROM signup_sources GROUP BY source').all();
  const counts=new Map(results.map(row=>[row.source,Number(row.total)]));
  const total=signupSources.reduce((sum,[key])=>sum+(counts.get(key)??0),0);
  const percent=new Intl.NumberFormat('fr',{style:'percent',maximumFractionDigits:1});
  const rows=signupSources.map(([key,label])=>{
    const count=counts.get(key)??0;
    return '<tr><th scope="row">'+label+'</th><td>'+count+'</td><td>'+percent.format(total?count/total:0)+'</td></tr>';
  }).join('');
  return new Response('<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Sources de découverte</title>'+
    '<style>body{font:1rem system-ui;background:#0e1625;color:#fff8e7;margin:0}main{max-width:45rem;margin:auto;padding:1.25rem}a{color:#f5cb70}table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:.55rem;border-bottom:1px solid #3a475a}thead th{color:#f5cb70}</style>'+
    '<main><a href="/">Retour à Charlie’s Angel TV</a><h1>Sources de découverte</h1><p>Réponses reçues · <strong>'+total+'</strong></p><p>Les pourcentages portent sur les comptes qui ont répondu à la question facultative.</p>'+
    '<table><thead><tr><th scope="col">Source</th><th scope="col">Réponses</th><th scope="col">Part</th></tr></thead><tbody>'+rows+'</tbody></table></main></html>',
    {headers:{...privateHeaders,'content-type':'text/html; charset=utf-8'}});
}
