async function remoteStudio(request, env, url) {
  const account=request.headers.get('oai-authenticated-user-id');
  if (!account) return json({error:'Connexion requise.'},401);
  if (url.pathname === '/api/studio-distant') return studioAPI(request,env,url,account);
  if (url.pathname === '/api/studio-confirm') return studioConfirm(request,env,url,account);
  if (request.method !== 'GET') return json({error:'Méthode invalide.'},405);
  const script = url.pathname.endsWith('.js');
  return new Response(script?remoteStudioScript:remoteStudioPage,{
    headers:{'content-type':script?'text/javascript; charset=utf-8':'text/html; charset=utf-8',
      'cache-control':'no-store','referrer-policy':'no-referrer'}
  });
}
