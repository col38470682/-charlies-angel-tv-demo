const COOKIE = '__Host-angel-installation';
const LIFETIME = 90 * 86400;
const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
const hash = async value => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))));

export async function bindShieldInstallation(request, env, ownerId, now = Math.floor(Date.now() / 1000)) {
  if (env.ANGEL_SHIELD_INSTALLATION !== 'on' || !ownerId || !new URL(request.url).pathname.startsWith('/api/') || request.headers.get('Upgrade')) return {};
  const candidates = (request.headers.get('Cookie') || '').split(';').map(x => x.trim()).filter(x => x.startsWith(COOKIE + '='));
  let token = candidates.length === 1 ? candidates[0].slice(COOKIE.length + 1) : '';
  let key = /^[a-f0-9]{64}$/.test(token) ? await hash(token) : null;
  let issuance = key && await env.DB.prepare('SELECT device_key,expires_at FROM angel_shield_installations WHERE device_key=? AND revoked_at IS NULL AND expires_at>?').bind(key, now).first();
  let cookie;
  if (!issuance) {
    token = hex(crypto.getRandomValues(new Uint8Array(32)));
    key = await hash(token);
    await env.DB.prepare('INSERT INTO angel_shield_installations(device_key,issued_at,expires_at) VALUES(?,?,?)').bind(key, now, now + LIFETIME).run();
    cookie = COOKIE + '=' + token + '; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=' + LIFETIME;
  } else if (issuance.expires_at - now <= 45 * 86400) {
    await env.DB.prepare('UPDATE angel_shield_installations SET expires_at=? WHERE device_key=? AND revoked_at IS NULL').bind(now + LIFETIME, key).run();
    cookie = COOKIE + '=' + token + '; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=' + LIFETIME;
  }
  await env.DB.prepare('INSERT OR IGNORE INTO angel_shield_verified_devices(owner_id,device_key,verified_at) VALUES(?,?,?)').bind(ownerId, key, now).run();
  return { key, cookie };
}

export async function isInstallationRestricted(env, blockerId, key, now = Math.floor(Date.now()/1000)) {
  if (!blockerId || !key) return false;
  return !!await env.DB.prepare('SELECT 1 FROM angel_shield_active_device_restrictions WHERE blocker_id=? AND device_key=? AND expires_at>? LIMIT 1').bind(blockerId,key,now).first();
}
