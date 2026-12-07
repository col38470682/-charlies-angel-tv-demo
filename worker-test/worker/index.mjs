const privateHeaders = { 'cache-control': 'private, no-store' };

function json(data, status = 200) {
  return Response.json(data, { status, headers: privateHeaders });
}

async function accountPageScope(accountId) {
  if (!accountId) return '';
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('tv-notices:' + accountId));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

async function profile(request, db, url) {
  const accountId = request.headers.get('oai-authenticated-user-id');
  if (!accountId) return json({ error: 'Connexion requise.' }, 401);
  const pageScope = request.headers.get('x-tv-account-scope');
  if ((pageScope !== null || request.method === 'PUT') && pageScope !== await accountPageScope(accountId)) {
    return json({ error: 'Le compte connecté a changé. Actualise la page avant de modifier le profil.' }, 409);
  }
  if(url.searchParams.has('follower')){
    const id=url.searchParams.get('follower');
    if(request.method==='GET')return followerNotificationProfile(db,id,accountId);
    if(request.method!=='POST')return json({error:'Méthode non autorisée.'},405);
    const input=await privacyInput(request,url);
    if(!input)return json({error:'Requête invalide.'},400);
    return followerNotificationProfile(db,id,accountId,input);
  }
  if (request.method === 'POST' && url.searchParams.has('shared')) {
    const input=await privacyInput(request,url);
    if(!input)return json({error:'Requête invalide.'},400);
    return sharedHostProfile(db,url.searchParams.get('shared'),accountId,input,false,url.searchParams.get('contact'));
  }
  if (request.method === 'GET') {
    if (url.searchParams.has('shared')) return sharedHostProfile(db,url.searchParams.get('shared'),accountId,null,false,url.searchParams.get('contact'));
    const record = await db.prepare('SELECT name, bio FROM profiles WHERE account_id = ?')
      .bind(accountId).first();
    const access = request.headers.get('oai-authenticated-user-provider') === 'cloudflare-access';
    const account = access ? { email: request.headers.get('oai-authenticated-user-email') } : null;
    return json({ profile: record ?? null, account });
  }
  if (request.method !== 'PUT') return json({ error: 'Méthode non autorisée.' }, 405);
  if (request.headers.get('origin') !== url.origin) {
    return json({ error: 'Origine refusée.' }, 403);
  }
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') {
    return json({ error: 'Format JSON requis.' }, 415);
  }
  const reader = request.body?.getReader();
  if (!reader) return json({ error: 'Profil manquant.' }, 400);
  const chunks = [];
  let length = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > 4096) {
      await reader.cancel();
      return json({ error: 'Profil trop volumineux.' }, 413);
    }
    chunks.push(value);
  }
  let input;
  try {
    input = JSON.parse(await new Blob(chunks).text());
  } catch {
    return json({ error: 'Profil invalide.' }, 400);
  }
  const name = typeof input?.name === 'string' ? input.name.trim() : '';
  const bio = typeof input?.bio === 'string' ? input.bio.trim() : null;
  if (!name || name.length > 40 || bio === null || bio.length > 100) {
    return json({ error: 'Vérifie le nom et la bio.' }, 400);
  }
  await db.prepare(
    'INSERT INTO profiles (account_id,name,bio,contact_name_key) VALUES (?,?,?,?) ON CONFLICT(account_id) DO UPDATE SET name=excluded.name,bio=excluded.bio,contact_name_key=excluded.contact_name_key'
  ).bind(accountId,name,bio,contactSearchKey(name)).run();
  return json({ profile: { name, bio } });
}

const interestOptions = [
  ['art', 'Art'], ['music', 'Musique'], ['sports', 'Sport'], ['tv', 'TV et divertissement'],
  ['games', 'Jeux'], ['challenges', 'Challenges'], ['culture', 'Culture et voyages'],
  ['cooking', 'Cuisine'], ['science', 'Sciences et technologie'], ['learning', 'Formation'],
  ["soccer", "Football"], ["basketball", "Basketball"], ["american-football", "Football américain"],
  ["hockey", "Hockey"], ["tennis", "Tennis"], ["rugby", "Rugby"],
  ["golf", "Golf"], ["cycling", "Cyclisme"], ["cricket", "Cricket"],
  ["olympics", "Jeux olympiques"], ["winter-sports", "Sports d’hiver"], ["combat-sports", "Sports de combat"],
  ["motorsports", "Sports automobiles"], ["motorcycles", "Motos"], ["esports", "Esport"],
  ["news", "Actualité"], ["politics", "Politique"], ["elections", "Élections"],
  ["economy", "Économie"], ["business", "Entrepreneuriat"], ["personal-finance", "Finances personnelles"],
  ["crypto", "Cryptomonnaies"], ["startups", "Startups"], ["real-estate", "Immobilier"],
  ["ai", "Intelligence artificielle"], ["software", "Développement logiciel"], ["robotics", "Robotique"],
  ["space", "Espace"], ["biotech", "Biotechnologie"], ["design", "Design"],
  ["digital-art", "Art numérique"], ["photography", "Photographie"], ["cinema", "Cinéma et séries"],
  ["anime", "Anime"], ["dance", "Danse"], ["concerts", "Concerts"],
  ["hip-hop", "Hip-hop"], ["jazz", "Jazz"], ["rock", "Rock"],
  ["pop", "Pop"], ["k-pop", "K-pop"], ["j-pop", "J-pop"],
  ["country", "Musique country"], ["electronic", "Musique électronique"], ["podcasts", "Podcasts"],
  ["fashion", "Mode"], ["family", "Famille et relations"], ["mental-health", "Santé mentale"],
  ["fitness", "Santé et fitness"], ["nature", "Nature et plein air"]
];

async function accountInterests(request, db, url) {
  const accountId = request.headers.get('oai-authenticated-user-id');
  if (!accountId) return json({ error: 'Connexion requise.' }, 401);
  if (request.method === 'GET') {
    const row = await db.prepare('SELECT interests FROM account_interests WHERE account_id = ?').bind(accountId).first();
    return json({ options: interestOptions, interests: row ? JSON.parse(row.interests) : null });
  }
  if (request.method !== 'PUT') return json({ error: 'Méthode non autorisée.' }, 405);
  if (request.headers.get('origin') !== url.origin) return json({ error: 'Origine refusée.' }, 403);
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return json({ error: 'Format JSON requis.' }, 415);
  const input = await request.json().catch(() => null);
  const valid = new Set(interestOptions.map(([id]) => id));
  if (!Array.isArray(input?.interests) || input.interests.length > valid.size || input.interests.some(id => !valid.has(id))) {
    return json({ error: 'Centres d’intérêt invalides.' }, 400);
  }
  const interests = [...new Set(input.interests)];
  await db.prepare('INSERT INTO account_interests (account_id, interests) VALUES (?, ?) ON CONFLICT(account_id) DO UPDATE SET interests = excluded.interests')
    .bind(accountId, JSON.stringify(interests)).run();
  return json({ interests });
}

const accountPageApi=/^\/api\/(?:profile$|publications$|media\/|publication-settings\/|publication-sound\/|comments\/|reactions\/|privacy$|live$)/;

async function managedAccountPages(request, db, url, account) {
  if (!account) return json({error:'Connexion requise.'},401);
  if (request.method==='GET') {
    const {results}=await db.prepare(`
      SELECT a.id, p.name FROM account_pages a JOIN profiles p ON p.account_id=a.actor_id
      WHERE a.owner_id=? ORDER BY p.name,a.id
    `).bind(account).all();
    return json({pages:results});
  }
  if (request.method!=='POST') return json({error:'Méthode non autorisée.'},405);
  const input=await privacyInput(request,url);
  const name=typeof input?.name==='string'?input.name.trim():'';
  const bio=typeof input?.bio==='string'?input.bio.trim():'';
  if(!name||name.length>40||bio.length>100)return json({error:'Vérifie le nom et la bio.'},400);
  const id=crypto.randomUUID();
  const actor='tv-page:'+id;
  await db.batch([
    db.prepare('INSERT INTO profiles (account_id,name,bio) VALUES (?,?,?)').bind(actor,name,bio),
    db.prepare('INSERT INTO account_pages (id,owner_id,actor_id) VALUES (?,?,?)').bind(id,account,actor)
  ]);
  return json({page:{id,name}},201);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const selectedPage=url.searchParams.get('identite');
    const owner=request.headers.get('oai-authenticated-user-id');
    if(url.pathname==='/api/account-pages'){
      try{return await managedAccountPages(request,env.DB,url,owner);}
      catch{return json({error:'Gestion des pages temporairement indisponible.'},503);}
    }
    const scopedProfile=url.pathname==='/api/profile'&&!url.searchParams.has('shared')&&!url.searchParams.has('follower');
    const scopedRoute=accountPageApi.test(url.pathname)&&(url.pathname!=='/api/profile'||scopedProfile);
    if(selectedPage&&(url.pathname==='/'||scopedRoute)){
      if(!owner||!publicationId.test(selectedPage))return json({error:'Page inaccessible.'},403);
      try{
        const identity=await env.DB.prepare('SELECT actor_id FROM account_pages WHERE id=? AND owner_id=?').bind(selectedPage,owner).first();
        if(!identity)return json({error:'Page inaccessible.'},403);
        if(scopedRoute){
          const headers=new Headers(request.headers);
          if(scopedProfile&&(headers.has('x-tv-account-scope')||request.method==='PUT')){
            if(headers.get('x-tv-account-scope')!==await accountPageScope(owner)){
              return json({error:'Le compte connecté a changé. Actualise la page.'},409);
            }
            headers.set('x-tv-account-scope',await accountPageScope(identity.actor_id));
          }
          headers.set('oai-authenticated-user-id',identity.actor_id);
          request=new Request(request,{headers});
        }
      }catch{return json({error:'Page temporairement indisponible.'},503);}
    }

    if(url.pathname.startsWith('/api/starter-sounds/')){
      if(!request.headers.get('oai-authenticated-user-id'))return json({error:'Connexion requise.'},401);
      if(request.method!=='GET')return json({error:'Méthode non autorisée.'},405);
      const track=starterTrackFor(url.pathname.slice('/api/starter-sounds/'.length));
      return track?starterSoundMedia(request,track):new Response(null,{status:404});
    }
    const mediaId = url.pathname.startsWith('/api/media/') ? url.pathname.slice('/api/media/'.length) : null;
    if (url.pathname === '/api/publications' || mediaId !== null) {
      const accountId = request.headers.get('oai-authenticated-user-id');
      if (!accountId) return json({ error: 'Connexion requise.' }, 401);
      try {
        if (mediaId === null) return await publications(request, env, url, accountId);
        if (request.method === 'GET' && publicationId.test(mediaId)) {
          return await publicationMedia(request, env, accountId, mediaId);
        }
        return new Response(null, { status: 404 });
      } catch {
        return json({ error: 'Stockage des publications indisponible.' }, 503);
      }
    }
    if (request.method === 'GET' && url.pathname === '/api/official-updates') {
      if (!request.headers.get('oai-authenticated-user-id')) return json({error:'Connexion requise.'},401);
      return json({items:officialReleases.filter(item=>Date.parse(item.publishedAt)<=Date.now())});
    }
    if(url.pathname==='/api/signup-source'||url.pathname==='/statistiques/inscriptions'){
      const account=request.headers.get('oai-authenticated-user-id');
      if(!account&&url.pathname==='/api/signup-source')return json({error:'Connexion requise.'},401);
      try{
        if(url.pathname==='/api/signup-source')return await signupSource(request,env.DB,url,account);
        return await signupSourceStats(request,env,account);
      }catch{return json({error:'Statistiques d’inscription indisponibles.'},503);}
    }
    if(url.pathname==='/api/status-mutes'){
      const account=request.headers.get('oai-authenticated-user-id');
      if(!account)return json({error:'Connexion requise.'},401);
      try{return await statusMutes(request,env.DB,url,account);}
      catch{return json({error:'Réglages des statuts indisponibles.'},503);}
    }
    const statusRoute=url.pathname.match(/^\/api\/statuses\/([a-f0-9-]{36})(?:\/(media|interactions|sound|sound-info))?$/);
    if (url.pathname === '/api/statuses'||statusRoute) {
      const account = request.headers.get('oai-authenticated-user-id');
      if (!account) return json({error:'Connexion requise.'},401);
      try { return await statuses(request,env.DB,url,account,env.BUCKET,statusRoute?.[1]??null,statusRoute?.[2]); }
      catch { return json({error:'Statuts indisponibles pour le moment.'},503); }
    }
    if(url.pathname==='/api/reposts'||url.pathname.startsWith('/api/reposts/')){
      const account=request.headers.get('oai-authenticated-user-id');
      if(!account)return json({error:'Connexion requise.'},401);
      const id=url.pathname==='/api/reposts'?null:url.pathname.slice('/api/reposts/'.length);
      if(id!==null&&!publicationId.test(id))return json({error:'Publication indisponible.'},404);
      try{return await publicationRepost(request,env.DB,url,account,id);}
      catch{return json({error:'Republications temporairement indisponibles.'},503);}
    }
    if(url.pathname==='/api/safety-reports'||url.pathname==='/api/safety-review'){
      const account=request.headers.get('oai-authenticated-user-id');
      if(!account)return json({error:'Connexion requise.'},401);
      try{return await safetyReportEndpoint(request,env,url,account,url.pathname==='/api/safety-review');}
      catch{return json({error:'Service de signalement temporairement indisponible.'},503);}
    }
    const libraryRoute=url.pathname.match(/^\/api\/publication-library(?:\/([a-f0-9-]{36}))?$/);
    if(libraryRoute){
      const account=request.headers.get('oai-authenticated-user-id');
      if(!account)return json({error:'Connexion requise.'},401);
      const id=libraryRoute[1]??null;
      if(id&&!publicationId.test(id))return json({error:'Publication indisponible.'},404);
      try{return await publicationLibrary(request,env.DB,url,account,id);}
      catch{return json({error:'Bibliothèque temporairement indisponible.'},503);}
    }
    const copyReportRoute=url.pathname.match(/^\/api\/publication-copy-reports\/([a-f0-9-]{36})$/);
    if(copyReportRoute){
      const account=request.headers.get('oai-authenticated-user-id');
      if(!account)return json({error:'Connexion requise.'},401);
      const id=copyReportRoute[1];
      if(!publicationId.test(id))return json({error:'Publication indisponible.'},404);
      try{return await reportPublicationCopy(request,env.DB,url,account,id);}
      catch{return json({error:'Signalement temporairement indisponible.'},503);}
    }
    if(url.pathname==='/api/publication-sounds'){
      const account=request.headers.get('oai-authenticated-user-id');
      if(!account)return json({error:'Connexion requise.'},401);
      try{return await publicationSoundCatalog(request,env.DB,url,account);}
      catch{return json({error:'Catalogue de sons indisponible.'},503);}
    }
    const soundRoute=url.pathname.match(/^\/api\/publication-sound\/([a-f0-9-]{36})(\/media)?$/);
    if(soundRoute){
      const account=request.headers.get('oai-authenticated-user-id');
      if(!account)return json({error:'Connexion requise.'},401);
      const [,id,media]=soundRoute;
      if(!publicationId.test(id))return json({error:'Son indisponible.'},404);
      try{return await publicationSound(request,env,url,account,id,Boolean(media));}
      catch{return json({error:'Son temporairement indisponible.'},503);}
    }
    if (url.pathname === '/api/privacy' || url.pathname.startsWith('/api/publication-settings/')) {
      const account = request.headers.get('oai-authenticated-user-id');
      if (!account) return json({error:'Connexion requise.'},401);
      try{
        if(url.pathname==='/api/privacy')return await privacySettings(request,env.DB,url,account);
        const id=url.pathname.slice('/api/publication-settings/'.length);
        if(!publicationId.test(id))return json({error:'Publication indisponible.'},404);
        return await publicationSettings(request,env.DB,url,id,account);
      }catch{return json({error:'Réglages temporairement indisponibles.'},503);}
    }
    if (url.pathname === '/api/channels') {
      try { return await channels(request,env.DB,url); }
      catch { return json({error:'Chaînes temporairement indisponibles.'},503); }
    }
    if (url.pathname === '/api/groups/media') {
      try { return await groupMessageMedia(request,env,url); }
      catch { return json({error:'Média temporairement indisponible.'},503); }
    }
    if (url.pathname === '/api/groups') {
      try { return await groups(request,env.DB,url); }
      catch { return json({error:'Groupes temporairement indisponibles.'},503); }
    }
    if (url.pathname === '/api/anniversaries') {
      try { return await publicationAnniversaries(request, env.DB, url); }
      catch { return json({error:'Souvenirs temporairement indisponibles.'},503); }
    }
    if (url.pathname === '/api/promotion') {
      try { return await promotion(request, env); }
      catch { return json({ available: false }); }
    }
    if (url.pathname === '/api/tranzak-test' || url.pathname === '/api/test-payouts') {
      try { return await paymentTests(request, env, url); }
      catch { return json({ error: 'Service de test temporairement indisponible.' }, 503); }
    }
    if (url.pathname === '/api/stripe-test') {
      try { return await stripeTestCheckout(request, env, url); }
      catch { return json({ error: 'Stripe test est temporairement indisponible.' }, 503); }
    }
    if (url.pathname === '/api/language-pack') {
      if (request.method !== 'GET') return json({ error: 'method' }, 405);
      const language = url.searchParams.get('language');
      if (!Object.hasOwn(languagePacks, language)) return json({ error: 'language' }, 404);
      return json({ language, texts: languagePacks[language] });
    }
    if (url.pathname === '/api/language' || url.pathname === '/api/caption-translation') {
      try { return await languageEndpoint(request, env, url); }
      catch { return json({ error: 'language-unavailable' }, 503); }
    }
    if (url.pathname === '/api/test-wallet') {
      try { return await testWallet(request, env.DB, url, env); }
      catch { return json({ error: 'Portefeuille de test indisponible.' }, 503); }
    }
    if (url.pathname.startsWith('/api/gifts/')) {
      const id = url.pathname.slice('/api/gifts/'.length);
      if (!publicationId.test(id)) return json({ error: 'Publication introuvable.' }, 404);
      try { return await publicationGifts(request, env.DB, url, id); }
      catch { return json({ error: 'Cadeaux temporairement indisponibles.' }, 503); }
    }
    if (url.pathname.startsWith('/api/reactions/')) {
      const id=url.pathname.slice('/api/reactions/'.length);
      if (!publicationId.test(id)) return json({error:'Publication introuvable.'},404);
      try { return await publicationReactions(request,env.DB,url,id); }
      catch { return json({error:'Statistiques indisponibles.'},503); }
    }
    if (url.pathname.startsWith('/api/comments/')) {
      const id = url.pathname.slice('/api/comments/'.length);
      if (!publicationId.test(id)) return json({ error: 'Publication introuvable.' }, 404);
      try {
        return await postComments(request, env.DB, url, id);
      } catch {
        return json({ error: 'Commentaires temporairement indisponibles.' }, 503);
      }
    }
    if (['/studio-distant','/studio-distant.js','/api/studio-distant','/api/studio-confirm'].includes(url.pathname)) {
      try { return await remoteStudio(request, env, url); }
      catch { return json({error:'Régie indisponible.'},503); }
    }
    if (url.pathname === '/api/live') {
      try {
        return await live(request, env, url);
      } catch {
        return json({ error: 'Impossible de préparer le direct.' }, 503);
      }
    }
    if (request.method === 'GET' && url.pathname === '/livekit-client.js') {
      return new Response(livekitClient, {
        headers: { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'private, max-age=3600' }
      });
    }
    if(url.pathname==='/api/contacts/discovery'||url.pathname==='/api/contacts/discovery/search'){
      try{return await contactDiscovery(request,env.DB,url);}
      catch{return json({error:'Recherche de contacts temporairement indisponible.'},503);}
    }
    if(url.pathname==='/api/profile/suggestions'){
      try{return await suggestedProfileContacts(request,env.DB,url);}
      catch{return json({error:'Suggestions temporairement indisponibles.'},503);}
    }
    if(url.pathname==='/api/contacts/relationships'||url.pathname==='/api/contacts/photo'){
      try{
        const handler=url.pathname.endsWith('/photo')?contactProfilePhoto:accountRelationships;
        return await handler(request,env.DB,url);
      }catch{return json({error:'Relations temporairement indisponibles.'},503);}
    }
    if(url.pathname==='/api/inbox/temporary-proof'||url.pathname==='/api/inbox/temporary-proof/review'){
      try{return await temporaryCallProof(request,env,url);}
      catch{return json({error:'Vérification des justificatifs temporairement indisponible.'},503);}
    }
    if(url.pathname==='/api/inbox/temporary-call'){
      try{return await temporaryCallDraft(request,env.DB,url);}
      catch{return json({error:'Dossier d’appel temporairement indisponible.'},503);}
    }
    if(url.pathname==='/api/inbox/contact-invitations'){
      try{return await inboxContactInvitations(request,env.DB,url);}
      catch{return json({error:'Invitations de contact temporairement indisponibles.'},503);}
    }
    if(url.pathname==='/api/inbox/follower-notifications'){
      try{return await inboxFollowerNotifications(request,env.DB,url);}
      catch{return json({error:'Notifications d’abonnés indisponibles.'},503);}
    }
    if(url.pathname==='/api/inbox/capture-preferences'){
      try{return await messageCapturePreferences(request,env.DB,url);}
      catch{return json({error:'Réglage des captures temporairement indisponible.'},503);}
    }
    if(url.pathname==='/api/inbox/search'||url.pathname==='/api/inbox/activity'){
      try{return await (url.pathname.endsWith('/search')?inboxSearch:inboxActivity)(request,env.DB,url);}
      catch{return json({error:'Service de messagerie indisponible.'},503);}
    }
    if(url.pathname==='/api/inbox/options'){
      const account=request.headers.get('oai-authenticated-user-id');
      if(!account)return json({error:'Connexion requise.'},401);
      try{return await directMessageOptions(request,env.DB,url,account);}
      catch{return json({error:'Options indisponibles.'},503);}
    }
    if(url.pathname==='/api/inbox/archives'){
      const account=request.headers.get('oai-authenticated-user-id');
      if(!account)return json({error:'Connexion requise.'},401);
      try{return await inboxArchives(request,env.DB,url,account);}
      catch{return json({error:'Archives indisponibles.'},503);}
    }
    if (url.pathname === '/api/inbox/read' && request.method === 'POST') {
      try { return await markInboxMessageRead(request,env.DB,url); }
      catch { return json({error:'État de lecture indisponible.'},503); }
    }
    if (url.pathname === '/api/inbox/media') {
      try { return await directMessageMedia(request, env, url); }
      catch { return json({error:'Média temporairement indisponible.'},503); }
    }
    if (url.pathname === '/api/inbox' || url.pathname === '/api/inbox/contacts') {
      try {
        if (url.pathname.endsWith('/contacts')) return await saveInboxContact(request, env.DB, url);
        return await inbox(request, env.DB, url);
      } catch {
        return json({ error: 'Messagerie temporairement indisponible.' }, 503);
      }
    }
    if (url.pathname === '/api/interests') {
      try { return await accountInterests(request, env.DB, url); }
      catch { return json({ error: 'Centres d’intérêt temporairement indisponibles.' }, 503); }
    }
    if (url.pathname === '/api/profile') {
      try {
        return await profile(request, env.DB, url);
      } catch {
        return json({ error: 'Impossible de joindre le stockage des profils.' }, 503);
      }
    }
    const gamePage = new Map([['/jeux/domino', dominoPage], ['/jeux/saut-a-la-corde', ropePage], ['/jeux/duel-a-deux-choix', duelPage], ['/jeux/cible-renversee', targetPage], ['/jeux/relais-a-cinq', relayPage], ['/jeux/carres-retournes', squaresPage], ['/jeux/stop-chrono', stopPage], ['/jeux/contour-de-precision', contourPage], ['/jeux/synchronisation-equipe', syncPage], ['/jeux/billes-de-precision', marblesPage], ['/jeux/parcours-memoire', memoryPage], ['/jeux/capture-de-zone', capturePage], ['/jeux/points-ou-mission', missionPage], ['/jeux/cinq-jetons', tokensPage], ['/jeux/toupie-chrono', topPage], ['/jeux/jongles-au-pied', jugglingPage], ['/jeux/groupes-express', expressPage], ['/jeux/echecs', chessPage], ['/jeux/cartes', cardsPage], ['/jeux/dames', damesPage], ['/jeux/awale', awalePage], ['/jeux/belote', belotePage], ['/jeux/checklist-organisateur', checklistPage], ['/jeux/contester-un-resultat', appealPage]]).get(url.pathname);
    if (request.method === 'GET' && url.pathname === '/jeux/moteur-echecs.js') {
      if (!request.headers.get('oai-authenticated-user-id')) return json({ error: 'Connexion requise.' }, 401);
      return new Response(chessEngine, {
        headers: { ...privateHeaders, 'content-type': 'text/javascript; charset=utf-8' }
      });
    }
    if (request.method === 'GET' && gamePage) {
      if (!request.headers.get('oai-authenticated-user-id')) return json({ error: 'Connexion requise.' }, 401);
      const headers = { ...privateHeaders, 'content-type': 'text/html; charset=utf-8' };
      return new Response(gamePage, { headers });
    }
    if (request.method === 'GET' && url.pathname === '/') {
      const account = request.headers.get('oai-authenticated-user-id');
      if (account && ctx) {
        ctx.waitUntil(recordTvMember(env.DB, account).catch(() => console.error('Impossible de compter le compte TV.')));
      }
      const scope = await accountPageScope(account);
      return new Response(page.replace('name="tv-notification-scope" content=""', 'name="tv-notification-scope" content="' + scope + '"')
        .replace('name="tv-active-page" content=""','name="tv-active-page" content="'+(selectedPage||'')+'"'), {
        headers: { ...privateHeaders, 'content-type': 'text/html; charset=utf-8' }
      });
    }
    if (request.method === 'GET' && url.pathname === '/visuels.jpg') {
      return new Response(Uint8Array.from(atob(image), char => char.charCodeAt(0)), {
        headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=86400' }
      });
    }
    return new Response('Page introuvable.', { status: 404 });
  }
};
