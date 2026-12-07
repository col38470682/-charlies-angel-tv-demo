const promotionThreshold = 10000;

async function recordTvMember(db, account) {
  await db.prepare('INSERT INTO tv_members (account_id) VALUES (?) ON CONFLICT DO NOTHING')
    .bind(account).run();
}

async function promotion(request, env) {
  const account = request.headers.get('oai-authenticated-user-id');
  if (!account) return json({ error: 'Connexion requise.' }, 401);
  if (request.method !== 'GET') return json({ error: 'Méthode non autorisée.' }, 405);
  let config;
  try { config = JSON.parse(env.TV_PROMOTION_CONFIG ?? '{}'); }
  catch { return json({ available: false }); }
  const creator = config?.creators?.[account];
  const plan = creator?.verified === true && typeof creator.plan === 'string' ? config?.plans?.[creator.plan] : null;
  if (plan?.promotion !== true || typeof plan.name !== 'string' || !plan.name.trim() ||
      typeof plan.priceLabel !== 'string' || !plan.priceLabel.trim()) return json({ available: false });

  const count = await env.DB.prepare(
    `SELECT COUNT(*) AS total FROM (
       SELECT account_id FROM tv_members UNION SELECT account_id FROM profiles
       UNION SELECT account_id FROM message_contacts UNION SELECT account_id FROM publications
     )`
  ).first();
  if (count?.total < promotionThreshold || !Number.isSafeInteger(count?.total)) return json({ available: false });
  return json({ available: true, plan: { name: plan.name, priceLabel: plan.priceLabel } });
}
