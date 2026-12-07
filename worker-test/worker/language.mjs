const tvLanguages = ['fr', 'ht', 'en', 'es', 'de', 'it', 'pt'];

async function languageEndpoint(request, env, url) {
  const account = request.headers.get('oai-authenticated-user-id');
  if (!account) return json({ error: 'sign-in' }, 401);
  const db = env.DB;
  const preferences = url.pathname === '/api/language';
  if (preferences && request.method === 'GET') {
    const row = await db.prepare('SELECT language FROM language_preferences WHERE account_id = ?').bind(account).first();
    return json({ language: row?.language ?? null });
  }
  if (request.method !== (preferences ? 'PUT' : 'POST')) return json({ error: 'method' }, 405);
  if (request.headers.get('origin') !== url.origin) return json({ error: 'origin' }, 403);
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return json({ error: 'format' }, 415);
  const input = await readMessageInput(request);
  if (preferences && input?.language === null) {
    await db.prepare('DELETE FROM language_preferences WHERE account_id = ?').bind(account).run();
    return json({ language: null });
  }
  if (!tvLanguages.includes(input?.language)) return json({ error: 'language' }, 400);
  if (preferences) {
    await db.prepare('INSERT INTO language_preferences VALUES (?, ?) ON CONFLICT(account_id) DO UPDATE SET language = excluded.language')
      .bind(account, input.language).run();
    return json({ language: input.language });
  }
  if (typeof input.id !== 'string' || !publicationId.test(input.id)) return json({ error: 'publication' }, 404);
  const post = await publicationAccess(db,input.id,account);
  if (!post?.caption) return json({ error: 'publication' }, 404);
  const cached = await db.prepare('SELECT translated, source FROM caption_translations WHERE post_id = ? AND language = ? AND original = ?')
    .bind(input.id, input.language, post.caption).first();
  if (cached) return json(cached);
  if (!env.GOOGLE_TRANSLATE_API_KEY) return json({ error: 'translation-not-configured' }, 503);
  const response = await fetch('https://translation.googleapis.com/language/translate/v2', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': env.GOOGLE_TRANSLATE_API_KEY },
    body: JSON.stringify({ q: post.caption, target: input.language, format: 'text' })
  });
  if (!response.ok) return json({ error: 'translation-unavailable' }, 503);
  const [result] = (await response.json()).data?.translations ?? [];
  if (typeof result?.translatedText !== 'string') return json({ error: 'translation-unavailable' }, 503);
  const translated = result.translatedText;
  const source = result.detectedSourceLanguage ?? null;
  await db.prepare(`INSERT INTO caption_translations VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(post_id, language) DO UPDATE SET original = excluded.original, translated = excluded.translated, source = excluded.source`)
    .bind(input.id, input.language, post.caption, translated, source).run();
  return json({ translated, source });
}
