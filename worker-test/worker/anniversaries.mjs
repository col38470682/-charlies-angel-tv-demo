const anniversaryStatusDuration = 24 * 60 * 60 * 1000;

function latestAnniversary(createdAt, now) {
  const created = new Date(createdAt);
  const month = created.getUTCMonth();
  const day = created.getUTCDate();
  const dateIn = year => Date.UTC(year, month, Math.min(day, new Date(Date.UTC(year, month + 1, 0)).getUTCDate()));
  const year = new Date(now).getUTCFullYear();
  const cycle = now >= dateIn(year) ? year : year - 1;
  const years = cycle - created.getUTCFullYear();
  return years >= 1 ? { cycle, years, anniversary: dateIn(cycle) } : null;
}

async function publicationAnniversaries(request, db, url) {
  const account = request.headers.get('oai-authenticated-user-id');
  if (!account) return json({error:'Connexion requise.'},401);
  const now = Date.now();
  if (request.method === 'GET') {
    const {results: posts} = await db.prepare(
      'SELECT id, media_type, caption, created_at FROM publications WHERE account_id = ? AND created_at <= ?'
    ).bind(account, now).all();
    const {results: actions} = await db.prepare(
      `SELECT a.post_id, a.cycle, a.kind, a.selected_at
       FROM publication_anniversary_actions a JOIN publications p ON p.id = a.post_id
       WHERE p.account_id = ? ORDER BY a.selected_at DESC, a.post_id DESC, a.cycle DESC`
    ).bind(account).all();
    const seen = new Set(actions.map(action => action.post_id + ':' + action.cycle));
    const reminders = posts.flatMap(post => {
      const cycle = latestAnniversary(post.created_at, now);
      return cycle && !seen.has(post.id + ':' + cycle.cycle) ? [{...post, ...cycle}] : [];
    }).sort((a,b) => b.anniversary - a.anniversary).slice(0, 50);
    const byId = new Map(posts.map(post => [post.id, post]));
    const featured = actions.find(action => action.kind === 'featured');
    const status = actions.find(action => action.kind === 'status' && now - action.selected_at < anniversaryStatusDuration);
    return json({reminders,featured:byId.get(featured?.post_id) ?? null,status:byId.get(status?.post_id) ?? null});
  }
  if (request.method !== 'POST') return json({error:'Méthode non autorisée.'},405);
  if (request.headers.get('origin') !== url.origin) return json({error:'Origine refusée.'},403);
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return json({error:'Format JSON requis.'},415);
  const input = await readMessageInput(request);
  if (typeof input?.id !== 'string' || !publicationId.test(input.id) || !['featured','status'].includes(input.kind)) {
    return json({error:'Choix invalide.'},400);
  }
  const post = await db.prepare('SELECT created_at FROM publications WHERE id = ? AND account_id = ?').bind(input.id, account).first();
  if (!post) return json({error:'Publication introuvable.'},404);
  const cycle = latestAnniversary(post.created_at, now);
  if (!cycle || input.cycle !== cycle.cycle) return json({error:'Cette alerte a changé. Actualise la page.'},409);
  const inserted = await db.prepare(
    'INSERT INTO publication_anniversary_actions (post_id,cycle,kind,selected_at) VALUES (?,?,?,?) ON CONFLICT DO NOTHING RETURNING kind'
  ).bind(input.id, cycle.cycle, input.kind, now).first();
  const action = inserted ?? await db.prepare('SELECT kind FROM publication_anniversary_actions WHERE post_id = ? AND cycle = ?')
    .bind(input.id,cycle.cycle).first();
  if (action?.kind !== input.kind) return json({error:'Une action a déjà été choisie pour cet anniversaire.'},409);
  return json({saved:true});
}
