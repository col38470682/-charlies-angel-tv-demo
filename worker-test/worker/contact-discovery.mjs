function contactSearchKey(value) {
  return value.trim().normalize('NFC').toLowerCase().normalize('NFC');
}

const contactSearchFields = {
  name: 'p.contact_name_key',
  pseudonym: 'd.pseudonym_key',
  phone: 'd.phone',
  email: 'd.email_key'
};

function contactSearchValue(field, raw) {
  if (typeof raw !== 'string' || raw.length > 254) return null;
  const value = raw.trim();
  if (field === 'phone') {
    const phone = value.replace(/[ .()-]/g, '');
    return /^\+[1-9][0-9]{6,14}$/.test(phone) ? phone : null;
  }
  if (field === 'pseudonym') {
    const pseudo = value.replace(/^@/, '');
    return /^[\p{L}\p{N}\p{M}_.-]{2,40}$/u.test(pseudo) ? contactSearchKey(pseudo) : null;
  }
  if (field === 'email') return /^[^\s@]+@[^\s@]+$/.test(value) ? contactSearchKey(value) : null;
  return value && value.length <= 40 ? contactSearchKey(value) : null;
}

async function contactEmailKey(value) {
  const digest = await crypto.subtle.digest('SHA-256',new TextEncoder().encode('contact-discovery-email:'+value));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

function contactDiscoverable(field) {
  return `d.private=0 AND ${contactSearchFields[field]} IS NOT NULL${field === 'name' ? ' AND d.by_name=1' : ''}`;
}

async function contactDiscovery(request, db, url) {
  const account = request.headers.get('oai-authenticated-user-id');
  if (!account) return json({error:'Connexion requise.'},401);
  if (request.headers.get('x-tv-account-scope') !== await accountPageScope(account)) {
    return json({error:'Actualise la page pour utiliser le compte connecté.'},409);
  }
  const finding = url.pathname.endsWith('/search');
  const loginEmail = request.headers.get('oai-authenticated-user-provider') === 'cloudflare-access'
    ? contactSearchValue('email', request.headers.get('oai-authenticated-user-email')) : null;

  const email = !finding && loginEmail ? await contactEmailKey(loginEmail) : null;

  if (!finding && request.method === 'GET') {
    const stored = await db.prepare('SELECT private,by_name,pseudonym,phone,email_key FROM contact_discovery WHERE account_id=?')
      .bind(account).first();
    const [visibility, profile] = await Promise.all([
      accountPrivacy(db, account),
      db.prepare('SELECT 1 FROM profiles WHERE account_id=?').bind(account).first()
    ]);
    return json({private: stored ? Boolean(stored.private) : true, profilePrivate: visibility?.mode === 'private',
      hasProfile: Boolean(profile),
      byName: Boolean(stored?.by_name), pseudonym: stored?.pseudonym ?? '', phone: stored?.phone ?? '',
      byEmail: Boolean(email && stored?.email_key === email), emailAvailable: Boolean(email)});
  }

  if (request.method !== (finding ? 'POST' : 'PUT')) return json({error:'Méthode non autorisée.'},405);
  const input = await privacyInput(request, url);
  if (!input) return json({error:'Requête invalide.'},400);

  if (finding) {
    const {field, query} = input;
    if (typeof field !== 'string' || !Object.hasOwn(contactSearchFields,field)) return json({error:'Critère de recherche invalide.'},400);
    const value = contactSearchValue(field, query);
    if (!value) return json({error:'Vérifie le critère et la valeur saisis.'},400);
    const window = Math.floor(Date.now() / 60000);
    const allowance = await db.prepare(`
      INSERT INTO contact_discovery_limits VALUES (?1,?2,1)
      ON CONFLICT(account_id) DO UPDATE SET window=excluded.window,
        attempts=CASE WHEN contact_discovery_limits.window=excluded.window THEN attempts+1 ELSE 1 END
      WHERE contact_discovery_limits.window<>excluded.window OR attempts<30
      RETURNING attempts
    `).bind(account,window).first();
    if (!allowance) return json({error:'Patiente une minute avant de lancer une nouvelle recherche.'},429);
    const key = field === 'email' ? await contactEmailKey(value) : value;
    const {results} = await db.prepare(`
      SELECT p.account_id,p.name,link.slug FROM contact_discovery d
      JOIN profiles p ON p.account_id=d.account_id
      LEFT JOIN account_privacy v ON v.account_id=d.account_id
      LEFT JOIN public_profile_links link ON link.account_id=d.account_id
      WHERE ${contactDiscoverable(field)} AND ${contactSearchFields[field]}=?2
        AND d.account_id<>?1 AND coalesce(v.mode,'public')='public'
        AND NOT ${contactPairView('blocked_contact_pairs','?1','d.account_id')}
      ORDER BY p.name,p.account_id LIMIT 15
    `).bind(account,key).all();
    return json({contacts:await Promise.all(results.map(async row=>({
      name:row.name,slug:row.slug??await ensurePublicProfileLink(db,row.account_id)
    })))});
  }

  if (typeof input.private !== 'boolean') return json({error:'Réglages invalides.'},400);
  if (input.private) {
    await db.prepare(`INSERT INTO contact_discovery VALUES (?,1,0,NULL,NULL,NULL,NULL)
      ON CONFLICT(account_id) DO UPDATE SET private=1,by_name=0,pseudonym=NULL,pseudonym_key=NULL,phone=NULL,email_key=NULL`)
      .bind(account).run();
    return json({ok:true});
  }
  if (typeof input.byName !== 'boolean' || typeof input.byEmail !== 'boolean') {
    return json({error:'Réglages invalides.'},400);
  }
  const pseudonym = input.pseudonym === null ? null : contactSearchValue('pseudonym',input.pseudonym);
  const phone = input.phone === null ? null : contactSearchValue('phone',input.phone);
  if (input.pseudonym !== null && !pseudonym) return json({error:'Saisis un pseudo de 2 à 40 caractères (lettres, chiffres, point, tiret ou tiret bas).'},400);
  if (input.phone !== null && !phone) return json({error:'Saisis ton numéro au format international, avec le + et l’indicatif.'},400);
  if (input.byEmail && !email) return json({error:'L’adresse de connexion est indisponible pour ce compte.'},400);
  if (!input.byName && !pseudonym && !phone && !input.byEmail) return json({error:'Choisis au moins un critère ou active le mode privé.'},400);
  const profile = await db.prepare('SELECT name FROM profiles WHERE account_id=?').bind(account).first();
  const profileName = typeof input.profileName === 'string' ? input.profileName.trim() : '';
  if (!profile && (!profileName || profileName.length > 40)) {
    return json({error:'Saisis un nom de profil de 1 à 40 caractères pour enregistrer tes permissions.'},400);
  }
  const updateProfile = profile
    ? db.prepare('UPDATE profiles SET contact_name_key=? WHERE account_id=? AND name=?')
      .bind(contactSearchKey(profile.name),account,profile.name)
    : db.prepare(`INSERT INTO profiles (account_id,name,bio,contact_name_key) VALUES (?,?,'',?)
        ON CONFLICT(account_id) DO NOTHING`).bind(account,profileName,contactSearchKey(profileName));
  await db.batch([
    updateProfile,
    db.prepare(`INSERT INTO contact_discovery VALUES (?,0,?,?,?,?,?)
      ON CONFLICT(account_id) DO UPDATE SET private=0,by_name=excluded.by_name,pseudonym=excluded.pseudonym,
        pseudonym_key=excluded.pseudonym_key,phone=excluded.phone,email_key=excluded.email_key`)
      .bind(account,Number(input.byName),pseudonym ? input.pseudonym.trim().replace(/^@/,'') : null,pseudonym,phone,input.byEmail ? email : null)
  ]);
  return json({ok:true,refreshProfile:!profile});
}
