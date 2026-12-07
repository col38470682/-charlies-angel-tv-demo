function tranzakTestKey(env) {
  return /^tk_test_\S+$/.test(env.TRANZAK_TEST_API_KEY ?? '') ? env.TRANZAK_TEST_API_KEY : null;
}

async function tranzakTestCall(key, suffix, body) {
  const response = await fetch('https://api.tranzak.co/api/gateway/v1/payments' + suffix, body ? {
    method: 'POST', headers: {'X-Api-Key': key, 'Content-Type': 'application/json'}, body: JSON.stringify(body)
  } : { headers: {'X-Api-Key': key} });
  if (!response.ok) throw new Error('Tranzak test request failed');
  const result = await response.json();
  if (result.success !== true) throw new Error('Unexpected Tranzak response');
  return result.data ?? result;
}

async function tranzakTestOrder(env, account, input) {
  const key = tranzakTestKey(env);
  if (!key) return json({ error: 'Clé Tranzak de test à configurer.' }, 503);
  const db = env.DB;
  const loadOrder = () => db.prepare('SELECT * FROM tranzak_test_orders WHERE id = ? AND account_id = ?').bind(input.id, account).first();
  const reference = 'tv-' + input.id;
  if (input.action === 'create') {
    if (!['moncash', 'natcash'].includes(input.network)) return json({ error: 'Réseau invalide.' }, 400);
    const existing = await loadOrder();
    const amount = existing?.amount ?? eligiblePackPrice('tranzak', input.tokens);
    if (amount === null || (input.quotedPrice !== undefined && input.quotedPrice !== amount)) {
      return json({ error: 'Pack indisponible ou prix modifié. Rouvre le récapitulatif.' }, 409);
    }
    const inserted = await db.prepare(`
      INSERT INTO tranzak_test_orders (id, account_id, network, tokens, amount, created_at)
      VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING RETURNING id
    `).bind(input.id, account, input.network, input.tokens, amount, Date.now()).first();
    if (!inserted) {
      const order = await loadOrder();
      return order?.network === input.network && order.tokens === input.tokens && order.amount === amount && order.payment_url
        ? json({ url: order.payment_url })
        : json({ error: 'Commande déjà enregistrée. Vérifie-la dans Mes jetons.' }, 409);
    }
    const payment = await tranzakTestCall(key, '', {
      reference, amount, currency: 'HTG', payment_method: input.network, customer_name: 'Compte de test TV'
    });
    if (Number(payment.amount) !== amount || payment.currency !== 'HTG') {
      return json({ error: 'Le montant Tranzak ne correspond pas au récapitulatif.' }, 409);
    }
    const checkout = new URL(payment.payment_url);
    if (checkout.protocol !== 'https:' || checkout.username || checkout.password || !payment.transaction_id) throw new Error('Invalid payment URL');
    await db.prepare('UPDATE tranzak_test_orders SET txn_id = ?, payment_url = ? WHERE id = ?')
      .bind(String(payment.transaction_id), checkout.href, input.id).run();
    return json({ url: checkout.href });
  }
  if (input.action !== 'confirm') return json({ error: 'Action invalide.' }, 400);
  const order = await loadOrder();
  if (!order) return json({ error: 'Commande introuvable.' }, 404);
  const payment = await tranzakTestCall(key, order.txn_id ? '/' + encodeURIComponent(order.txn_id) : '/reference/' + reference);
  if ((order.txn_id && String(payment.transaction_id) !== order.txn_id) || payment.reference !== reference ||
      payment.currency !== 'HTG' || Number(payment.amount) !== order.amount || payment.payment_method !== order.network) {
    return json({ error: 'Le paiement ne correspond pas à la commande.' }, 409);
  }
  if (payment.status !== 'completed') return json({ paid: false, status: payment.status });
  await db.prepare(`
    INSERT INTO test_wallet_entries (id, account_id, delta, context, created_at)
    VALUES (?, ?, ?, 'recharge', ?) ON CONFLICT(id) DO NOTHING
  `).bind('tranzak:' + order.id, account, order.tokens, Date.now()).run();
  return json({ paid: true, tokens: order.tokens });
}

const payoutTestBalances = {HTG: 15000, USD: 10000};

function payoutTestDay() {
  const parts = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Port-au-Prince', year: 'numeric', month: '2-digit', day: '2-digit'})
    .formatToParts(new Date());
  return ['year', 'month', 'day'].map(type => parts.find(part => part.type === type).value).join('-');
}

async function paypalSandboxPayout(env, id, cents) {
  const root = 'https://api-m.sandbox.paypal.com';
  const auth = await fetch(root + '/v1/oauth2/token', {
    method: 'POST',
    headers: {Authorization: 'Basic ' + btoa(env.PAYPAL_SANDBOX_CLIENT_ID + ':' + env.PAYPAL_SANDBOX_SECRET)},
    body: new URLSearchParams({grant_type: 'client_credentials'})
  });
  if (!auth.ok) throw new Error('PayPal Sandbox credentials unavailable');
  const {access_token} = await auth.json();
  const response = await fetch(root + '/v1/payments/payouts', {
    method: 'POST', headers: {Authorization: 'Bearer ' + access_token, 'Content-Type': 'application/json'},
    body: JSON.stringify({
      sender_batch_header: {sender_batch_id: id, email_subject: 'Versement de test Charlie’s Angel TV'},
      items: [{recipient_type: 'EMAIL', receiver: env.PAYPAL_SANDBOX_RECIPIENT, sender_item_id: id,
        amount: {value: (cents / 100).toFixed(2), currency: 'USD'}}]
    })
  });
  const result = await response.json();
  const batch = response.ok ? result.batch_header?.payout_batch_id :
    result.name === 'DUPLICATE_BATCH_ID' ? result.links?.find(link => link.rel === 'self')?.href.split('/').pop() : null;
  if (!batch || !/^[A-Z0-9]+$/.test(batch)) throw new Error('PayPal Sandbox payout failed');
  return batch;
}

function paypalSandboxReady(env) {
  return Boolean(env.PAYPAL_SANDBOX_CLIENT_ID && env.PAYPAL_SANDBOX_SECRET && env.PAYPAL_SANDBOX_RECIPIENT);
}

async function testPayouts(env, account, input) {
  const db = env.DB;
  if (!input) {
    const {results: requests} = await db.prepare(`
      SELECT id, method, amount, fee, created_at, paypal_batch
      FROM test_payout_requests WHERE account_id = ? ORDER BY created_at DESC LIMIT 100
    `).bind(account).all();
    const totals = await db.prepare(`
      SELECT COALESCE(SUM(CASE WHEN method = 'paypal' THEN amount + fee END), 0) AS usd,
        COALESCE(SUM(CASE WHEN method <> 'paypal' THEN amount + fee END), 0) AS htg
      FROM test_payout_requests WHERE account_id = ?
    `).bind(account).first();
    return json({ balances: {HTG: payoutTestBalances.HTG - totals.htg, USD: payoutTestBalances.USD - totals.usd},
      requests, paypalReady: paypalSandboxReady(env) });
  }
  const {id, method, amount} = input;
  if (!['moncash', 'natcash', 'paypal'].includes(method) || !Number.isInteger(amount) || amount < 1 || amount > 10000) {
    return json({ error: 'Montant ou moyen de versement invalide.' }, 400);
  }
  const paypal = method === 'paypal';
  const fee = paypal ? 0 : Math.ceil(amount * 0.035);
  const day = payoutTestDay();
  await db.prepare(`
    INSERT INTO test_payout_requests (id, account_id, method, amount, fee, local_day, created_at)
    SELECT ?, ?, ?, ?, ?, ?, ?
    WHERE (SELECT COALESCE(SUM(amount + fee), 0) FROM test_payout_requests WHERE account_id = ? AND (method = 'paypal') = ?) + ? <= ?
      AND (? = 1 OR (
        SELECT COUNT(*) < 2 AND COALESCE(SUM(amount), 0) + ? <= 10000
        FROM test_payout_requests WHERE account_id = ? AND method <> 'paypal' AND local_day = ?
      ))
    ON CONFLICT(id) DO NOTHING
  `).bind(id, account, method, amount, fee, day, Date.now(), account, Number(paypal), amount + fee,
    paypal ? payoutTestBalances.USD : payoutTestBalances.HTG, Number(paypal), amount, account, day).run();
  const row = await db.prepare('SELECT paypal_batch FROM test_payout_requests WHERE id = ? AND account_id = ? AND method = ? AND amount = ?')
    .bind(id, account, method, amount).first();
  if (!row) return json({ error: 'Solde de démonstration ou plafond quotidien insuffisant.' }, 409);
  let batch = row.paypal_batch;
  if (paypal && paypalSandboxReady(env) && !batch) {
    batch = await paypalSandboxPayout(env, id, amount);
    await db.prepare('UPDATE test_payout_requests SET paypal_batch = ? WHERE id = ?').bind(batch, id).run();
  }
  return json({ recorded: true, batch });
}

async function paymentTests(request, env, url) {
  const account = request.headers.get('oai-authenticated-user-id');
  if (!account) return json({ error: 'Connexion requise.' }, 401);
  const payouts = url.pathname === '/api/test-payouts';
  if (payouts && request.method === 'GET') return testPayouts(env, account);
  if (request.method !== 'POST') return json({ error: 'Méthode non autorisée.' }, 405);
  if (request.headers.get('origin') !== url.origin) return json({ error: 'Origine refusée.' }, 403);
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return json({ error: 'Format JSON requis.' }, 415);
  const input = await readMessageInput(request);
  if (typeof input?.id !== 'string' || !publicationId.test(input.id)) return json({ error: 'Identifiant invalide.' }, 400);
  return payouts ? testPayouts(env, account, input) : tranzakTestOrder(env, account, input);
}
