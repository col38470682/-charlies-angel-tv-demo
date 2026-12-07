function stripeTestKey(env) {
  return /^(sk|rk)_test_\S+$/.test(env.STRIPE_TEST_SECRET_KEY ?? '') ? env.STRIPE_TEST_SECRET_KEY : null;
}

async function stripeTestSession(key, sessionId, params, idempotency) {
  const headers = { Authorization: 'Bearer ' + key };
  if (params) headers['Idempotency-Key'] = idempotency;
  const response = await fetch('https://api.stripe.com/v1/checkout/sessions' +
    (sessionId ? '/' + encodeURIComponent(sessionId) : ''), params ? { method: 'POST', headers, body: params } : { headers });
  if (!response.ok) throw new Error('Stripe Checkout request failed');
  const session = await response.json();
  if (session.livemode !== false || !session.id?.startsWith('cs_test_')) throw new Error('Expected test Checkout Session');
  return session;
}

async function stripeTestCheckout(request, env, url) {
  const account = request.headers.get('oai-authenticated-user-id');
  if (!account) return json({ error: 'Connexion requise.' }, 401);
  if (request.method !== 'POST') return json({ error: 'Méthode non autorisée.' }, 405);
  if (request.headers.get('origin') !== url.origin) return json({ error: 'Origine refusée.' }, 403);
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return json({ error: 'Format JSON requis.' }, 415);
  const key = stripeTestKey(env);
  if (!key) return json({ error: 'Clé Stripe de test à configurer.' }, 503);
  const input = await readMessageInput(request);
  if (typeof input?.id !== 'string' || !publicationId.test(input.id)) return json({ error: 'Commande invalide.' }, 400);
  const db = env.DB;
  const loadOrder = () => db.prepare('SELECT * FROM stripe_test_orders WHERE id = ? AND account_id = ?')
    .bind(input.id, account).first();
  if (input.action === 'create') {
    const existing = await loadOrder();
    const cents = existing?.cents ?? eligiblePackPrice('stripe', input.tokens);
    if (cents === null || (input.quotedPrice !== undefined && input.quotedPrice !== cents)) {
      return json({ error: 'Pack indisponible ou prix modifié. Rouvre le récapitulatif.' }, 409);
    }
    await db.prepare('INSERT INTO stripe_test_orders (id, account_id, tokens, cents, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING')
      .bind(input.id, account, input.tokens, cents, Date.now()).run();
    const order = await loadOrder();
    if (!order || order.tokens !== input.tokens || order.cents !== cents) return json({ error: 'Commande incompatible.' }, 409);
    const returnUrl = new URL('/', url.origin);
    returnUrl.searchParams.set('stripe_test_order', order.id);
    const cancelUrl = new URL(returnUrl);
    cancelUrl.searchParams.set('stripe_test_cancel', '1');
    const params = new URLSearchParams({
      mode: 'payment',
      'payment_method_types[0]': 'card',
      'line_items[0][quantity]': '1',
      'line_items[0][price_data][currency]': 'usd',
      'line_items[0][price_data][unit_amount]': String(order.cents),
      'line_items[0][price_data][product_data][name]': order.tokens + ' jetons de test',
      client_reference_id: order.id,
      success_url: returnUrl.href,
      cancel_url: cancelUrl.href
    });
    const session = await stripeTestSession(key, order.session_id, order.session_id ? null : params, 'tv-test-' + order.id);
    if (!order.session_id) {
      await db.prepare('UPDATE stripe_test_orders SET session_id = ? WHERE id = ? AND session_id IS NULL')
        .bind(session.id, order.id).run();
    }
    if (session.status !== 'open' || !session.url) return json({ error: 'Cette page de paiement est fermée. Lance une nouvelle recharge.' }, 409);
    const checkoutUrl = new URL(session.url);
    if (checkoutUrl.origin !== 'https://checkout.stripe.com') throw new Error('Invalid Checkout URL');
    return json({ url: checkoutUrl.href });
  }
  if (input.action !== 'confirm') return json({ error: 'Action invalide.' }, 400);
  const order = await loadOrder();
  if (!order?.session_id) return json({ error: 'Commande introuvable.' }, 404);
  const session = await stripeTestSession(key, order.session_id);
  if (session.id !== order.session_id || session.client_reference_id !== order.id ||
      session.mode !== 'payment' || session.currency !== 'usd' || session.amount_total !== order.cents) {
    return json({ error: 'Le paiement ne correspond pas à la commande.' }, 409);
  }
  if (session.status !== 'complete' || session.payment_status !== 'paid') return json({ paid: false });
  const creditId = 'stripe:' + order.id;
  await db.prepare(`
    INSERT INTO test_wallet_entries (id, account_id, delta, context, created_at)
    VALUES (?, ?, ?, 'recharge', ?) ON CONFLICT(id) DO NOTHING
  `).bind(creditId, account, order.tokens, Date.now()).run();
  const credit = await db.prepare("SELECT id FROM test_wallet_entries WHERE id = ? AND account_id = ? AND delta = ? AND context = 'recharge'")
    .bind(creditId, account, order.tokens).first();
  return credit ? json({ paid: true, tokens: order.tokens }) : json({ error: 'Crédit de test indisponible.' }, 409);
}
