const liveRoom = /^tv-[a-f0-9]{32}$/;

function liveConfiguration(env) {
  const rawUrl = env.LIVEKIT_TV_URL?.trim();
  const key = env.LIVEKIT_TV_API_KEY?.trim();
  const secret = env.LIVEKIT_TV_API_SECRET?.trim();
  const issues = [];
  if (!rawUrl) issues.push('missing-url');
  if (!key) issues.push('missing-key');
  if (!secret) issues.push('missing-secret');
  let url;
  try {
    if (rawUrl) url = new URL(rawUrl);
  } catch {
    // A malformed value is reported without returning its contents.
  }
  if (rawUrl && (!url || url.protocol !== 'wss:' || url.username || url.password || url.search || url.hash || url.pathname !== '/')) {
    issues.push('invalid-url');
  }
  return { config: issues.length ? null : { url: url.origin, key, secret }, issues };
}

async function verifyLiveConfiguration(config) {
  try {
    const now = Math.floor(Date.now() / 1000);
    const token = await signLiveToken(config, {
      iss: config.key, nbf: now - 5, exp: now + 30, video: { roomList: true }
    });
    const response = await fetch('https://' + new URL(config.url).host + '/twirp/livekit.RoomService/ListRooms', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ names: ['tv-' + crypto.randomUUID().replaceAll('-', '')] }),
      redirect: 'manual',
      signal: AbortSignal.timeout(5000)
    });
    const providerStatus = response.status;
    let verification;
    if (providerStatus === 401 || providerStatus === 403) verification = 'credentials-rejected';
    else if (providerStatus >= 300 && providerStatus < 400) verification = 'project-redirect';
    else if (providerStatus === 404) verification = 'project-not-found';
    else if (providerStatus === 429) verification = 'provider-busy';
    else if (response.ok) {
      const result = await response.json().catch(() => null);
      verification = result && typeof result === 'object' && !Array.isArray(result) &&
        (Array.isArray(result.rooms) || Object.keys(result).length === 0) ? 'verified' : 'unexpected-reply';
      return { verification, providerStatus };
    } else verification = 'provider-error';
    // Discard the provider body on errors. Only the numeric status is shared.
    void response.body?.cancel().catch(() => {});
    return { verification, providerStatus };
  } catch (error) {
    const timedOut = error?.name === 'TimeoutError' || error?.name === 'AbortError';
    return { verification: timedOut ? 'provider-timeout' : 'provider-unreachable' };
  }
}

function jwtSegment(bytes) {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

const liveLease = 120_000;

const liveCapacityFormats={
  public:{audience:[null,300],stage:8},
  private:{audience:[50,100],stage:8},
  paid:{audience:[100,300],stage:8},
  course:{audience:[20,30],stage:6},
  workshop:{audience:[8,12],stage:12},
  conference:{audience:[50,100],stage:8},
  group:{audience:[12,24],stage:12},
  family:{audience:[8,16],stage:16},
  direct:{audience:[1,1],stage:1}
};
function liveCapacityFor(format,value,stage){
  if(!Object.hasOwn(liveCapacityFormats,format))return null;
  const {audience:[fallback,max],stage:stageMax}=liveCapacityFormats[format];
  const audienceLimit=value===undefined?fallback:value;
  if(audienceLimit===null?format!=='public':!Number.isInteger(audienceLimit)||audienceLimit<1||audienceLimit>max)return null;
  return {audienceLimit,stageLimit:Math.min(stage??stageMax,stageMax,audienceLimit??stageMax)};
}

function liveShieldAccessSql(shield,account,installation) {
  if(shield===null)return '1';
  return `((l.public_capacity IS NULL AND COALESCE(json_type(l.interaction_options,'$.call'),'')='object') OR l.host_id=${account} OR (NOT EXISTS (SELECT 1 FROM angel_shield_directional_pairs sp WHERE COALESCE((SELECT p.owner_id FROM account_pages p WHERE p.actor_id=sp.blocker_id),sp.blocker_id)=COALESCE((SELECT p.owner_id FROM account_pages p WHERE p.actor_id=l.host_id),l.host_id) AND sp.blocked_id=${account}) AND NOT EXISTS (SELECT 1 FROM angel_shield_active_device_restrictions sr WHERE COALESCE((SELECT p.owner_id FROM account_pages p WHERE p.actor_id=sr.blocker_id),sr.blocker_id)=COALESCE((SELECT p.owner_id FROM account_pages p WHERE p.actor_id=l.host_id),l.host_id) AND sr.device_key=${installation})))`;
}
async function liveShieldDenied(db,room,account,shield) {
  if(shield===null)return false;
  return Boolean(await db.prepare(`SELECT 1 FROM private_lives l WHERE l.room=?1 AND NOT ${liveShieldAccessSql(shield,'?2','?3')}`).bind(room,account,shield).first());
}

async function reserveLiveAdmission(db,room,account,device,transfer,time,shield=null){
  if(!publicationId.test(device??''))return json({error:'Session de cet appareil invalide.'},400);
  const tokenUntil=time+60000;
  const seat=await db.prepare(`
    UPDATE live_invitations SET admission_device=?3,admission_until=?5,admission_token_until=?6,
      stage_seat=CASE WHEN admission_until<=?4 OR admission_device<>?3 THEN 0 ELSE stage_seat END
    WHERE room=?1 AND account_id=?2 AND revoked=0 AND state IN ('accepted','joined')
      AND (admission_until<=?4 OR admission_device=?3 OR ?7=1)
      AND EXISTS (SELECT 1 FROM private_lives l WHERE l.room=?1 AND l.started=1 AND l.ended=0 AND l.expires_at>?4
        AND ${liveShieldAccessSql(shield,'?2','?8')}
        AND (l.audience_limit IS NULL OR (SELECT count(*) FROM live_invitations seats
          WHERE seats.room=?1 AND seats.account_id<>?2 AND seats.revoked=0 AND seats.admission_until>?4)<l.audience_limit))
    RETURNING account_id
  `).bind(room,account,device,time,time+liveLease,tokenUntil,Number(transfer===true),...(shield===null?[]:[shield])).first();
  if(seat)return null;
  if(await liveShieldDenied(db,room,account,shield))return json({error:'Direct introuvable.'},404);
  const current=await db.prepare('SELECT admission_device,admission_until,revoked FROM live_invitations WHERE room=? AND account_id=?')
    .bind(room,account).first();
  if(current&&!current.revoked&&current.admission_until>time&&current.admission_device!==device&&transfer!==true)
    return json({code:'device-active',error:'Ce compte utilise déjà une place sur un autre appareil.'},409);
  return json({code:'audience-full',error:'Toutes les places sont occupées. Réessaie quand une place se libère.'},409);
}
async function maintainLiveAdmission(db,room,account,input,time,shield=null){
  if(!publicationId.test(input.device??''))return json({error:'Session de cet appareil invalide.'},400);
  if(input.action==='audience-leave'){
    await db.prepare(`UPDATE live_invitations SET admission_until=max(?4,admission_token_until),stage_seat=0
      WHERE room=?1 AND account_id=?2 AND admission_device=?3`).bind(room,account,input.device,time).run();
    return json({ok:true});
  }
  const result=await db.prepare(`
    UPDATE live_invitations SET admission_until=?5
    WHERE room=?1 AND account_id=?2 AND admission_device=?3 AND admission_until>?4 AND revoked=0
      AND EXISTS(SELECT 1 FROM private_lives l WHERE l.room=?1 AND l.started=1 AND l.ended=0 AND l.expires_at>?4
        AND ${liveShieldAccessSql(shield,'?2','?6')}
        AND NOT ${contactPairView('blocked_contact_pairs','?2','l.host_id')}
        AND (l.public_capacity IS NULL OR ${liveAudienceAccess})
        AND (json_extract(l.interaction_options,'$.call.group') IS NULL OR EXISTS(
          SELECT 1 FROM chat_groups g WHERE g.id=json_extract(l.interaction_options,'$.call.group')
            AND (g.admin_id=?2 OR EXISTS(SELECT 1 FROM group_requests r
              WHERE r.group_id=g.id AND r.account_id=?2 AND r.state='approved')))))
  `).bind(room,account,input.device,time,time+liveLease,...(shield===null?[]:[shield])).run();
  return result.meta.changes?json({ok:true}):json({error:'Cette place a expiré ou a été transférée.'},409);
}

async function listLiveInvitations(db, account, now, shield=null) {
  const { results: invitations } = await db.prepare(`
    SELECT i.room, i.state, l.started,json_extract(l.interaction_options,'$.call.mode') AS callMode, COALESCE(p.name, 'Hôte') AS host
    FROM live_invitations i JOIN private_lives l ON l.room = i.room
    LEFT JOIN profiles p ON p.account_id = l.host_id
    WHERE i.account_id = ?1 AND i.revoked = 0 AND i.state IN ('pending','accepted')
      AND NOT ${contactPairView('blocked_contact_pairs','i.account_id','l.host_id')}
      AND l.public_capacity IS NULL AND l.ended = 0 AND l.expires_at > ?2
    AND ${liveShieldAccessSql(shield,'?1','?3')}
    ORDER BY l.expires_at DESC`).bind(account, now,...(shield===null?[]:[shield])).all();
  return Promise.all(invitations.map(async invite => {
    const { results } = await db.prepare(`
      SELECT COALESCE(p.name, 'Invité') AS name
      FROM live_invitations i
      LEFT JOIN profiles p ON p.account_id = i.account_id
      WHERE i.room = ? AND i.revoked = 0 AND i.account_id <> ? ORDER BY name`).bind(invite.room, account).all();
    return { ...invite, guests: results.map(guest => guest.name) };
  }));
}

function liveOptions(input, isPublic) {
  return {
    comment: input?.comment === true,
    reaction: input?.reaction === true,
    gift: input?.gift === true,
    stageRequests: input?.stageRequests === true,
    share: isPublic && input?.share === true,
    match: isPublic && input?.match === true,
    audioOnly: isPublic && input?.audioOnly === true
  };
}

async function liveInteraction(db, account, room, input, time) {
  const access = await db.prepare(`
    SELECT l.host_id, l.interaction_options,l.heart_count, COALESCE(p.name, 'Hôte') AS host_name
    FROM private_lives l LEFT JOIN profiles p ON p.account_id = l.host_id
    WHERE l.room = ? AND l.started = 1 AND l.ended = 0 AND l.expires_at > ?
      AND (l.host_id = ? OR EXISTS (
        SELECT 1 FROM live_invitations i WHERE i.room = l.room AND i.account_id = ?
          AND i.revoked = 0 AND i.state = 'joined'
      ))
  `).bind(room, time, account, account).first();
  if (!access) return json({ error: 'Direct terminé ou accès retiré.' }, 403);

  const options = JSON.parse(access.interaction_options);
  const goal = options.giftGoal;
  if (input.action === 'pin-message') {
    if (access.host_id !== account || !options.comment) return json({ error: 'Action réservée à l’hôte avec les commentaires activés.' }, 403);
    if (typeof input.message !== 'string' || input.message.length > 280) return json({ error: 'Le message est limité à 280 caractères.' }, 400);
    const result = await db.prepare(`
      UPDATE private_lives SET interaction_options = json_set(interaction_options, '$.pinnedMessage', ?)
      WHERE room = ? AND host_id = ? AND started = 1 AND ended = 0 AND expires_at > ?
    `).bind(input.message.trim(), room, account, time).run();
    return result.meta.changes ? json({ ok: true }) : json({ error: 'Direct terminé.' }, 404);
  }
  if (input.action === 'goal-start' || input.action === 'goal-stop') {
    if (access.host_id !== account || !options.gift) return json({ error: 'Action réservée à l’hôte avec les cadeaux activés.' }, 403);
    const start = input.action === 'goal-start';
    const targets = input.targets;
    const minutes = input.minutes;
    if (start && (!Array.isArray(targets) || targets.length < 1 || targets.length > 3 ||
        targets.some(target => !target || !validGift({ simulated: true }, target.body) ||
          !Number.isInteger(target.total) || target.total < 1 || target.total > 1000) ||
        new Set(targets.map(target => target.body)).size !== targets.length ||
        !Number.isInteger(minutes) || minutes < 1 || minutes > 240)) {
      return json({ error: 'Choisis 1 à 3 cadeaux distincts, une quantité par cadeau et une durée valide.' }, 400);
    }
    if (!start && (!goal || goal.ends <= time)) return json({ error: 'Aucun objectif en cours.' }, 409);
    const update = start ? {
      starts: time, ends: time + minutes * 60000,
      targets: targets.map(({body,total}) => ({body,total}))
    } : { ...goal, ends: time, stopped: true };
    const result = await db.prepare(`UPDATE private_lives
      SET interaction_options = json_set(interaction_options, '$.giftGoal', json(?))
      WHERE room = ? AND host_id = ? AND started = 1 AND ended = 0 AND expires_at > ?
        AND interaction_options = ?`)
      .bind(JSON.stringify(update), room, account, time, access.interaction_options).run();
    return result.meta.changes ? json({ ok: true }) : json({ error: 'L’objectif a changé. Réessaie.' }, 409);
  }

  if (input.action === 'interaction-feed') {
    const { results } = await db.prepare(`
      SELECT e.id, e.kind, e.body, e.test_cost, COALESCE(p.name, 'Spectateur') AS name
      FROM live_interactions e LEFT JOIN profiles p ON p.account_id = e.account_id
      WHERE e.room = ? AND e.created_at > ?
      ORDER BY e.created_at DESC, e.id DESC LIMIT 40
    `).bind(room, time - 600_000).all();
    let giftGoal = null;
    if (goal) {
      const { results: counts } = await db.prepare(`SELECT body, COUNT(*) AS received
        FROM live_interactions WHERE room = ? AND kind = 'gift' AND created_at >= ? AND created_at < ?
        GROUP BY body`).bind(room, goal.starts, goal.ends).all();
      giftGoal = { ...goal, targets: goal.targets.map(target => ({
        ...target, received: Math.min(target.total, counts.find(row => row.body === target.body)?.received ?? 0)
      })) };
    }
    return json({ events: results.reverse(), heartCount: options.reaction ? access.heart_count : null, pinnedMessage: options.comment ? options.pinnedMessage ?? '' : '', giftGoal, giftRecipient: access.host_name, recipientLevel: options.gift
      ? (await giftProgress(db, access.host_id, 'receive')).level : null });
  }

  if (input.action === 'interaction-delete') {
    if (access.host_id !== account) return json({ error: 'Cette action est réservée à l’hôte.' }, 403);
    await db.prepare("DELETE FROM live_interactions WHERE room = ? AND id = ? AND kind = 'comment'")
      .bind(room, typeof input.id === 'string' ? input.id : '').run();
    return json({ ok: true });
  }

  const { kind, id } = input;
  const body = typeof input.body === 'string' ? input.body.trim() : '';
  const valid = kind === 'comment' ? body.length > 0 && body.length <= 280
    : kind === 'reaction' ? ['❤️', '👏', '🔥'].includes(body)
    : kind === 'gift' && validGift(input, body);
  const { count } = input;
  const validCount = count === undefined ||
    (kind === 'reaction' && body === '❤️' && Number.isInteger(count) && count >= 1 && count <= 20);
  if (!valid || !validCount || typeof id !== 'string' || !publicationId.test(id)) {
    return json({ error: 'Interaction invalide.' }, 400);
  }
  if (access.host_id === account || !JSON.parse(access.interaction_options)[kind]) {
    return json({ error: 'Cette interaction est désactivée.' }, 403);
  }
  const storedBody = count > 1 ? `❤️ × ${count}` : body;
  const cost = kind === 'gift' ? giftTestCost(input, body) : 0;
  if (cost && await priorTestGift(db, account, id, 'live', room, body)) return json({ ok: true });
  if (kind === 'gift') {
    const locked = await giftLevelRestriction(db, account, access.host_id, body);
    if (locked) return locked;
  }
  const result = await db.prepare(`
    INSERT INTO live_interactions (id, room, account_id, kind, body, created_at, test_cost)
    SELECT ?, l.room, ?, ?, ?, ?, ? FROM private_lives l
    JOIN live_invitations i ON i.room = l.room AND i.account_id = ?
    WHERE l.room = ? AND l.started = 1 AND l.ended = 0 AND l.expires_at > ?
      AND i.revoked = 0 AND i.state = 'joined'
      AND (? = 0 OR (
        COALESCE((SELECT SUM(delta) FROM test_wallet_entries WHERE account_id = ?), 0) >= ?
        AND NOT EXISTS (SELECT 1 FROM test_wallet_entries WHERE id = ?)
      ))
      AND NOT EXISTS (
        SELECT 1 FROM live_interactions WHERE room = l.room AND account_id = ? AND created_at > ?
      )
    ON CONFLICT(id) DO NOTHING
  `).bind(id, account, kind, storedBody, time, cost, account, room, time, cost, account, cost, id, account, time - 2000).run();
  if (result.meta.changes) return json({ ok: true });
  const retry = await db.prepare('SELECT id FROM live_interactions WHERE id = ? AND room = ? AND account_id = ? AND kind = ? AND body = ? AND test_cost = ?')
    .bind(id, room, account, kind, storedBody, cost).first();
  if (retry) return json({ ok: true });
  if (cost && await testWalletBalance(db, account) < cost) return json({ error: 'Solde insuffisant. Simule une recharge pour continuer.' }, 409);
  return json({ error: 'Patiente deux secondes avant de réessayer.' }, 429);
}

// All callers bind the viewer account as parameter 2.
const liveAudienceAccess = `(
  NOT ${contactPairView('blocked_contact_pairs','?2','l.host_id')}
  AND (
    COALESCE(json_extract(l.interaction_options, '$.audience'), 'public') = 'public'
    OR (json_extract(l.interaction_options, '$.audience') = 'followers'
      AND EXISTS (SELECT 1 FROM account_follows WHERE follower_id=?2 AND followed_id=l.host_id))
    OR (json_extract(l.interaction_options, '$.audience') = 'friends'
      AND EXISTS (SELECT 1 FROM account_friendships f WHERE f.accepted=1
        AND ((f.sender_id=?2 AND f.recipient_id=l.host_id) OR (f.sender_id=l.host_id AND f.recipient_id=?2))))
  )
)`;

async function liveHostCard(db, account, room, action, time, input) {
  const host = db.prepare(`
    SELECT l.host_id, COALESCE(p.name, 'Hôte') AS name, p.bio,
      COALESCE(v.mode, 'public') = 'private' AS private,
      EXISTS(SELECT 1 FROM account_follows f WHERE f.follower_id = ?2 AND f.followed_id = l.host_id) AS following,
      EXISTS(SELECT 1 FROM account_follow_requests r WHERE r.follower_id = ?2 AND r.followed_id = l.host_id) AS requested
    FROM private_lives l JOIN live_invitations i ON i.room = l.room AND i.account_id = ?2
    LEFT JOIN profiles p ON p.account_id = l.host_id
    LEFT JOIN account_privacy v ON v.account_id = l.host_id
    WHERE l.room = ?1 AND l.host_id <> ?2 AND l.started = 1 AND l.ended = 0 AND l.expires_at > ?3
      AND i.revoked = 0 AND i.state = 'joined'
      AND NOT ${contactPairView('blocked_contact_pairs','?2','l.host_id')}
      AND (l.public_capacity IS NULL OR ${liveAudienceAccess})
  `).bind(room, account, time);
  let profile = await host.first();
  if (!profile) return json({ error: 'La fiche de l’hôte est indisponible.' }, 404);
  if (action === 'host-card-suggestions') return hostSuggestionResponse(db, account, profile);
  if (action === 'host-card-update') {
    const error = await updateHostConnection(db, account, profile.host_id, input);
    if (error) return error;
    profile = await host.first();
    if (!profile) return json({ error: 'La fiche de l’hôte est indisponible.' }, 404);
  }
  if (action === 'host-card-follow') {
    await setAccountFollow(db, account, profile.host_id, true);
    profile = await host.first();
    if (!profile) return json({ error: 'La fiche de l’hôte est indisponible.' }, 404);
  }
  return json(await hostProfileData(db, profile, account, action !== 'host-card' && action !== 'host-card-follow'));
}

async function sharedHostProfile(db, slug, account, input = null, suggestions = false, discoverBy = null) {
  if (discoverBy !== null && !Object.hasOwn(contactSearchFields,discoverBy)) return json({error:'Profil indisponible.'},404);
  if (!publicationId.test(slug)) return json({ error: 'Profil indisponible.' }, 404);
  const query = db.prepare(`
    SELECT link.account_id AS host_id, COALESCE(p.name, 'Hôte') AS name, p.bio, 0 AS private,
      EXISTS(SELECT 1 FROM account_follows f WHERE f.follower_id = ?2 AND f.followed_id = link.account_id) AS following,
      EXISTS(SELECT 1 FROM account_follow_requests r WHERE r.follower_id = ?2 AND r.followed_id = link.account_id) AS requested
    FROM public_profile_links link LEFT JOIN profiles p ON p.account_id = link.account_id
    LEFT JOIN account_privacy v ON v.account_id = link.account_id
    ${discoverBy === null ? '' : 'JOIN contact_discovery d ON d.account_id=link.account_id'}
    WHERE link.slug = ?1
      ${discoverBy === null ? '' : 'AND '+contactDiscoverable(discoverBy)} AND COALESCE(v.mode, 'public') <> 'private'
      AND NOT ${contactPairView('blocked_contact_pairs','?2','link.account_id')}
  `).bind(slug, account);
  let profile = await query.first();
  if (!profile) return json({ error: 'Profil indisponible.' }, 404);
  if (suggestions) return hostSuggestionResponse(db, account, profile);
  if (input) {
    const error = await updateHostConnection(db, account, profile.host_id, input);
    if (error) return error;
    profile = await query.first();
    if (!profile) return json({ error: 'Profil indisponible.' }, 404);
  }
  return json(await hostProfileData(db, profile, account, true, slug));
}

async function followerNotificationProfile(db, notificationId, account, input=null) {
  const id=Number(notificationId);
  if(!Number.isSafeInteger(id)||id<1)return json({error:'Profil indisponible.'},404);
  const query=db.prepare(`
    SELECT n.follower_id AS host_id,coalesce(nullif(p.name,''),'Membre TV') AS name,p.bio,
      coalesce(v.mode,'public')='private' AS private,
      EXISTS(SELECT 1 FROM account_follows WHERE follower_id=?1 AND followed_id=n.follower_id) AS following,
      EXISTS(SELECT 1 FROM account_follow_requests WHERE follower_id=?1 AND followed_id=n.follower_id) AS requested
    FROM follower_notifications n
    LEFT JOIN profiles p ON p.account_id=n.follower_id
    LEFT JOIN account_privacy v ON v.account_id=n.follower_id
    WHERE n.recipient_id=?1 AND n.id=?2
      AND NOT ${contactPairView('blocked_contact_pairs','?1','n.follower_id')}
  `).bind(account,id);
  let profile=await query.first();
  if(!profile)return json({error:'Profil indisponible.'},404);
  if(input){
    const error=await updateHostConnection(db,account,profile.host_id,input);
    if(error)return error;
    profile=await query.first();
    if(!profile)return json({error:'Profil indisponible.'},404);
  }
  return json(await hostProfileData(db,profile,account,true,null,true));
}

async function hostProfileData(db, profile, account, includePosts, slug = null, fromNotification = false) {
  const visible = !profile.private || profile.following;
  // A notification proves access to the profile shell. Other sections can be unavailable independently.
  async function profileSection(load, section){
    if(!fromNotification)return load();
    try{return await load();}
    catch{
      console.warn('Follower profile section unavailable: '+section);
      return null;
    }
  }
  const counts = visible ? await profileSection(()=>db.prepare(`
    SELECT (SELECT COUNT(*) FROM account_follows WHERE followed_id = ?1) AS followers,
           (SELECT COUNT(*) FROM account_follows WHERE follower_id = ?1) AS following
  `).bind(profile.host_id).first(),'counts') : null;
  const posts = includePosts && visible ? await profileSection(async ()=>(await db.prepare(`
    SELECT p.id, p.media_type, p.caption
    FROM publications p LEFT JOIN publication_privacy pp ON pp.post_id = p.id
    WHERE p.account_id = ?1 AND (?1 = ?2 OR
      COALESCE(pp.audience, CASE WHEN p.gifts_shared THEN 'public' ELSE 'only_me' END) = 'public'
      OR (pp.audience = 'followers' AND ?3 = 1)
      OR (pp.audience = 'following' AND EXISTS (
        SELECT 1 FROM account_follows WHERE follower_id = ?1 AND followed_id = ?2
      ))
    )
    ORDER BY p.created_at DESC, p.id DESC LIMIT 24
  `).bind(profile.host_id, account, Number(profile.following)).all()).results,'posts') : [];
  if (includePosts && counts) {
    const likes = await profileSection(()=>db.prepare(`
      SELECT COUNT(*) AS total FROM publications p
      JOIN publication_reactions r ON r.post_id = p.id AND r.kind = 'like'
      WHERE p.account_id = ?
    `).bind(profile.host_id).first(),'likes');
    if(likes)counts.likes=likes.total;
  }
  if (includePosts && !profile.private && !slug) {
    slug=await profileSection(()=>ensurePublicProfileLink(db,profile.host_id),'share link');
  }
  const connection = includePosts && profile.host_id !== account
    ? await profileSection(()=>hostConnection(db,account,profile.host_id),'relationship') : null;
  const reposts=includePosts&&visible
    ? await profileSection(()=>visiblePublicationReposts(db,profile.host_id,account),'reposts') : [];
  return {
    name: profile.name,
    bio: visible ? profile.bio ?? '' : '',
    counts,
    private: Boolean(profile.private),
    following: Boolean(profile.following),
    requested: Boolean(profile.requested),
    ...(includePosts ? { posts:posts??[], reposts:reposts??[], slug, connection, ...(posts===null?{postsUnavailable:true}:{}) } : {})
  };
}

async function ensurePublicProfileLink(db, peer) {
  const existing = await db.prepare('SELECT slug FROM public_profile_links WHERE account_id=?').bind(peer).first();
  if (existing) return existing.slug;
  await db.prepare('INSERT INTO public_profile_links VALUES (?,?) ON CONFLICT(account_id) DO NOTHING')
    .bind(peer, crypto.randomUUID()).run();
  return (await db.prepare('SELECT slug FROM public_profile_links WHERE account_id=?').bind(peer).first()).slug;
}

async function hostConnection(db, viewer, peer) {
  return db.prepare(`
    SELECT coalesce(n.nickname,'') AS nickname,
      EXISTS(SELECT 1 FROM account_friendships f WHERE f.accepted=1 AND
        ((f.sender_id=?1 AND f.recipient_id=?2) OR (f.sender_id=?2 AND f.recipient_id=?1))) AS friends,
      (SELECT c.account_id FROM message_contacts c WHERE c.account_id=?2
        AND EXISTS(SELECT 1 FROM message_contacts self WHERE self.account_id=?1)
        AND NOT ${contactPairView('blocked_contact_pairs','?1','?2')}
        AND NOT ${contactPairView('verified_contact_pairs','?1','?2')}
        AND EXISTS(SELECT 1 FROM (${invitationContactPeers}) WHERE id=?2)) AS inviteRecipient,
      (SELECT c.code FROM message_contacts c WHERE c.account_id=?2
        AND NOT ${contactPairView('blocked_contact_pairs','?1','?2')}
        AND (
          EXISTS(SELECT 1 FROM (${inboxContactPeers}) WHERE id=?2)
          OR ${contactPairView('verified_contact_pairs','?1','?2')}
        )) AS messageCode
    FROM (SELECT 1) LEFT JOIN account_contact_nicknames n ON n.owner_id=?1 AND n.peer_id=?2
  `).bind(viewer,peer).first();
}

async function updateHostConnection(db, viewer, peer, input) {
  if (viewer === peer || await db.prepare(
    'SELECT 1 FROM blocked_contact_pairs WHERE viewer_id=? AND peer_id=?'
  ).bind(viewer,peer).first()) return json({error:'Profil indisponible.'},404);
  if (input.change === 'follow' || input.change === 'unfollow') {
    await setAccountFollow(db,viewer,peer,input.change === 'follow');
  } else if (input.change === 'nickname' && typeof input.nickname === 'string') {
    const nickname=input.nickname.trim();
    if (nickname.length>60 || /[\u0000-\u001f\u007f]/.test(nickname)) {
      return json({error:'Saisis un surnom de 60 caractères maximum.'},400);
    }
    if (nickname) {
      await db.prepare(`INSERT INTO account_contact_nicknames VALUES (?,?,?)
        ON CONFLICT(owner_id,peer_id) DO UPDATE SET nickname=excluded.nickname`).bind(viewer,peer,nickname).run();
    } else {
      await db.prepare('DELETE FROM account_contact_nicknames WHERE owner_id=? AND peer_id=?').bind(viewer,peer).run();
    }
  } else return json({error:'Action indisponible.'},400);
  return null;
}

async function suggestedProfileContacts(request, db, url) {
  const viewer=request.headers.get('oai-authenticated-user-id');
  if(!viewer)return json({error:'Connexion requise.'},401);
  if(request.method!=='GET')return json({error:'Méthode non autorisée.'},405);
  return sharedHostProfile(db,url.searchParams.get('profile')??'',viewer,null,true);
}

async function hostSuggestionResponse(db, viewer, host) {
  if(host.private&&!host.following)return json({contacts:[]});
  const {results}=await db.prepare(`
    WITH host_topics AS (
      SELECT j.value FROM account_interests i, json_each(i.interests) j WHERE i.account_id=?2
    ),
    overlaps AS (
      SELECT i.account_id,COUNT(DISTINCT topic.value) AS common_interests
      FROM account_interests i JOIN json_each(i.interests) topic
      JOIN host_topics host ON host.value=topic.value
      WHERE i.account_id NOT IN (?1,?2)
      GROUP BY i.account_id
    )
    SELECT p.account_id, p.name, link.slug,
      (SELECT COUNT(*) FROM account_follows WHERE followed_id=p.account_id) AS followers
    FROM overlaps o JOIN profiles p ON p.account_id=o.account_id
    LEFT JOIN account_privacy v ON v.account_id=p.account_id
    LEFT JOIN public_profile_links link ON link.account_id=p.account_id
    WHERE p.name<>''
      AND NOT EXISTS(SELECT 1 FROM contact_discovery d WHERE d.account_id=p.account_id AND d.private=1)
      AND coalesce(v.mode,'public')='public'
      AND NOT ${contactPairView('blocked_contact_pairs','?1','p.account_id')}
      AND NOT EXISTS(SELECT 1 FROM account_follows f WHERE f.follower_id=?1 AND f.followed_id=p.account_id)
      AND NOT EXISTS(SELECT 1 FROM account_follow_requests f WHERE f.follower_id=?1 AND f.followed_id=p.account_id)
      AND NOT EXISTS(SELECT 1 FROM saved_contacts s WHERE s.owner_id=?1 AND s.contact_id=p.account_id)
      AND NOT EXISTS(SELECT 1 FROM account_friendships f WHERE f.accepted=1 AND
        ((f.sender_id=?1 AND f.recipient_id=p.account_id) OR (f.sender_id=p.account_id AND f.recipient_id=?1)))
    ORDER BY o.common_interests DESC, followers DESC, p.account_id LIMIT 12
  `).bind(viewer,host.host_id).all();
  return json({contacts:await Promise.all(results.map(async row=>({
    name:row.name, followers:row.followers, slug:row.slug??await ensurePublicProfileLink(db,row.account_id)
  })))});
}

async function liveStageRequest(db, config, account, room, input, time) {
  const live = await db.prepare(`
    SELECT l.host_id, i.stage_seat, l.stage_limit, l.interaction_options,
      (SELECT count(*) FROM live_invitations seats WHERE seats.room=l.room AND seats.stage_seat=1 AND seats.revoked=0
        AND (seats.admission_device IS NULL OR seats.admission_until>?3)) AS on_stage
    FROM private_lives l LEFT JOIN live_invitations i ON i.room = l.room AND i.account_id = ?2
    WHERE l.room = ?1 AND l.started = 1 AND l.ended = 0 AND l.expires_at > ?3
      AND COALESCE(l.public_capacity, 1) > 0
      AND json_extract(l.interaction_options, '$.stageRequests') = 1
      AND (l.host_id = ?2 OR (
        i.state = 'joined' AND i.revoked = 0
        AND (l.public_capacity IS NULL OR ${liveAudienceAccess})
        AND NOT ${contactPairView('blocked_contact_pairs','?2','l.host_id')}
      ))
  `).bind(room, account, time).first();
  if (!live) return json({ error: 'Les demandes de participation sont indisponibles.' }, 403);

  const host = live.host_id === account;
  if (input.action === 'stage-request-status') {
    if (host) {
      const { results } = await db.prepare(`
        SELECT r.account_id AS identity, r.mode FROM live_stage_requests r
        JOIN live_invitations i ON i.room = r.room AND i.account_id = r.account_id
        WHERE r.room = ? AND i.revoked = 0 AND i.state = 'joined'
          AND (r.status = 'pending' OR (r.status = 'approving' AND r.updated_at <= ?))
        ORDER BY r.updated_at LIMIT 100
      `).bind(room, time - 30000).all();
      return json({ requests: results });
    }
    const request = await db.prepare('SELECT status FROM live_stage_requests WHERE room = ? AND account_id = ?')
      .bind(room, account).first();
    return json({ status: request?.status === 'approving' ? 'pending' : request?.status ?? null,
      full:live.stage_limit!==null&&live.on_stage>=live.stage_limit });
  }

  if (input.action === 'stage-request-send') {
    const options=JSON.parse(live.interaction_options);
    const call=options.call;
    if (host || live.stage_seat || !['microphone', 'camera'].includes(input.mode)|| (call && !call[input.mode]) ||
        (options.audioOnly && input.mode==='camera')) {
      return json({ error: 'Demande de participation invalide.' }, 400);
    }
    const result = await db.prepare(`
      INSERT INTO live_stage_requests (room, account_id, mode, updated_at) VALUES (?, ?, ?, ?)
      ON CONFLICT (room, account_id) DO UPDATE SET status='pending',mode=excluded.mode,updated_at=excluded.updated_at
      WHERE live_stage_requests.status='accepted'
    `).bind(room, account, input.mode, time).run();
    return result.meta.changes ? json({ status: 'pending' }) : json({ error: 'Tu as déjà envoyé une demande pour ce direct.' }, 409);
  }

  const { identity, accept } = input;
  if (!host) return json({ error: 'Action réservée à l’hôte.' }, 403);
  if (typeof identity !== 'string' || !identity || identity.length > 256 || typeof accept !== 'boolean') {
    return json({ error: 'Réponse invalide.' }, 400);
  }
  const claimed = await db.prepare(`
    UPDATE live_stage_requests SET status = ?1, updated_at = ?2
    WHERE room = ?3 AND account_id = ?4
      AND (status = 'pending' OR (status = 'approving' AND updated_at <= ?5))
      AND EXISTS (SELECT 1 FROM live_invitations i
        WHERE i.room = live_stage_requests.room AND i.account_id = live_stage_requests.account_id
          AND i.revoked = 0 AND i.state = 'joined'
          AND NOT ${contactPairView('blocked_contact_pairs','i.account_id','?6')})
    RETURNING mode
  `).bind(accept ? 'approving' : 'refused', time, room, identity, time - 30000, account).first();
  if (!claimed) return json({ error: 'Cette demande n’est plus disponible.' }, 409);
  if (!accept) return json({ ok: true });

  let result;
  try {
    const call=JSON.parse(live.interaction_options).call;
    result = await moderateLive(db, config, account, room, {
      action: 'permissions', identity, camera: claimed.mode === 'camera', microphone: !call||call.microphone
    }, time);
  } catch {
    result = json({ error: 'Impossible de vérifier les droits LiveKit. Réessaie.' }, 502);
  }
  await db.prepare(`
    UPDATE live_stage_requests SET status = ?, updated_at = ?
    WHERE room = ? AND account_id = ? AND status = 'approving' AND updated_at = ?
  `).bind(result.ok ? 'accepted' : 'pending', Date.now(), room, identity, time).run();
  return result;
}

async function recordLiveSharing(db,room,account,detail,time){
  await db.prepare(`
    INSERT INTO live_session_activity(room,account_id,category,detail,total,last_at)
    VALUES (?,?,'sharing',?,1,?)
    ON CONFLICT(room,account_id,category,detail) DO UPDATE SET total=total+1,last_at=max(last_at,excluded.last_at)
  `).bind(room,account,detail,time).run();
}

async function resolveIndividualLiveCode(db,account,input,time,shield=null){
  if(typeof input.code!=='string'||!publicationId.test(input.code))return json({error:'Invitation indisponible.'},404);
  const invite=await db.prepare(`
    SELECT k.room,k.account_id,i.state FROM live_individual_codes k
    JOIN live_invitations i ON i.room=k.room AND i.account_id=k.account_id
    JOIN private_lives l ON l.room=i.room
    WHERE k.code=?1 AND l.started=1 AND l.ended=0 AND l.expires_at>?2 AND i.revoked=0
      AND NOT ${contactPairView('blocked_contact_pairs','i.account_id','l.host_id')}
  `).bind(input.code,time).first();
  if(!invite)return json({error:'Invitation indisponible.'},404);
  if(invite.account_id!==account){
    await recordLiveSharing(db,invite.room,invite.account_id,'individual-other-account',time);
    return json({error:'Invitation indisponible.'},404);
  }
  if(await liveShieldDenied(db,invite.room,account,shield))return json({error:'Invitation introuvable.'},404);
  return json({room:invite.room,state:invite.state});
}

async function liveSessionActivity(db,account,input,time,shield=null){
  const {action,category}=input;
  let room=input.room;
  if(action==='session-activity'&&room===undefined){
    const recent=await db.prepare(`
      SELECT room FROM private_lives WHERE host_id=?1 AND started=1 AND (ended=1 OR expires_at<=?2)
      ORDER BY expires_at DESC LIMIT 1
    `).bind(account,time).first();
    if(!recent)return json({empty:true});
    room=recent.room;
  }
  if(typeof room!=='string'||!liveRoom.test(room))return json({error:'Séance indisponible.'},404);
  if(await liveShieldDenied(db,room,account,shield))return json({error:'Séance indisponible.'},404);
  const access=await db.prepare(`
    SELECT l.host_id=?2 AS hosting,(l.ended=1 OR l.expires_at<=?3) AS ended,
      json_extract(l.interaction_options,'$.share') AS share,l.public_capacity
    FROM private_lives l WHERE l.room=?1 AND l.started=1 AND (
      l.host_id=?2 OR (l.ended=0 AND l.expires_at>?3 AND EXISTS (
        SELECT 1 FROM live_invitations i WHERE i.room=l.room AND i.account_id=?2
        AND i.state='joined' AND i.revoked=0
      ) AND NOT ${contactPairView('blocked_contact_pairs','?2','l.host_id')})
    )
  `).bind(room,account,time).first();
  if(!access)return json({error:'Séance indisponible.'},404);
  if(action==='session-share'){
    if(access.ended||!access.share)return json({error:'Le partage est indisponible pour cette séance.'},403);
    await recordLiveSharing(db,room,account,'live-link',time);
    return json({ok:true});
  }
  if(action==='session-individual-code'||action==='session-individual-copy'){
    if(access.ended||access.hosting||access.public_capacity!==null)return json({error:'Code individuel indisponible.'},403);
    if(action==='session-individual-code'){
      await db.prepare('INSERT INTO live_individual_codes VALUES (?,?,?) ON CONFLICT(room,account_id) DO NOTHING')
        .bind(room,account,crypto.randomUUID()).run();
    }
    const own=await db.prepare('SELECT code FROM live_individual_codes WHERE room=? AND account_id=?').bind(room,account).first();
    if(!own)return json({error:'Code individuel indisponible.'},404);
    if(action==='session-individual-copy')await recordLiveSharing(db,room,account,'individual-copy',time);
    return json({code:own.code});
  }
  if(!['sharing','interactions','gifts'].includes(category))return json({error:'Activité inconnue.'},400);
  const {results}=await db.prepare(`
    SELECT a.detail,a.total,coalesce(p.name,'Membre TV') AS name,
      CASE WHEN a.detail LIKE 'individual-%' THEN k.code END AS code
    FROM live_session_activity a LEFT JOIN profiles p ON p.account_id=a.account_id
    LEFT JOIN live_individual_codes k ON k.room=a.room AND k.account_id=a.account_id
    WHERE a.room=?1 AND a.category=?2 AND (?3=1 OR a.account_id=?4)
    ORDER BY a.last_at DESC,a.account_id,a.detail LIMIT 150
  `).bind(room,category,access.hosting,account).all();
  return json({room,hosting:Boolean(access.hosting),ended:Boolean(access.ended),entries:results,
    shareCode:access.hosting&&access.share?room:null,individualCodeAvailable:!access.hosting&&!access.ended&&access.public_capacity===null});
}

async function liveCallContacts(db,account,call){
  if(typeof call.group==='string'&&publicationId.test(call.group)){
    const access=await groupAccess(db,call.group,account);
    if(!access?.admin&&access?.state!=='approved')return [];
    const {results}=await db.prepare(`
      WITH members AS (
        SELECT admin_id AS id FROM chat_groups WHERE id=?1
        UNION SELECT account_id FROM group_requests WHERE group_id=?1 AND state='approved'
      )
      SELECT id AS contact_id FROM members WHERE id<>?2
        AND NOT ${contactPairView('blocked_contact_pairs','?2','id')}
    `).bind(call.group,account).all();
    return results;
  }
  if(typeof call.contact!=='string'||!publicationId.test(call.contact))return [];
  const contact=await db.prepare(`
    SELECT c.account_id AS contact_id FROM message_contacts c
    WHERE c.code=?1 AND c.account_id<>?2 AND NOT ${contactPairView('blocked_contact_pairs','?2','c.account_id')}
      AND (EXISTS(SELECT 1 FROM saved_contacts s WHERE s.owner_id=?2 AND s.contact_id=c.account_id)
        OR EXISTS(SELECT 1 FROM messages m WHERE (m.sender=?2 AND m.recipient=c.account_id)
          OR (m.sender=c.account_id AND m.recipient=?2)))
  `).bind(call.contact,account).first();
  return contact?[contact]:[];
}

// Option B: directional, publisher-specific subscription permissions.
async function liveShieldAllowedIdentities(db, room, publisher, now) {
  const result = await db.prepare(`
    SELECT DISTINCT candidate.identity
    FROM angel_shield_live_identities candidate
    WHERE candidate.room = ?1
      AND NOT EXISTS (
        SELECT 1 FROM angel_shield_live_identities viewer
        WHERE viewer.room = candidate.room AND viewer.identity = candidate.identity
          AND (
            EXISTS (
              SELECT 1 FROM angel_shield_directional_pairs p
              WHERE p.shield_live_visible = 0
                AND (p.blocker_id = ?2 OR
                  COALESCE((SELECT owner_id FROM account_pages WHERE actor_id=p.blocker_id),p.blocker_id)
                  = COALESCE((SELECT owner_id FROM account_pages WHERE actor_id=?2),?2))
                AND p.blocked_id = viewer.account_id
            ) OR EXISTS (
              SELECT 1 FROM angel_shield_active_device_restrictions d
              JOIN direct_message_options o ON o.account_id=d.blocker_id AND o.peer_id=d.original_peer_id
              WHERE o.shield_live_visible = 0 AND viewer.installation_key <> ''
                AND d.device_key = viewer.installation_key
                AND (d.blocker_id = ?2 OR
                  COALESCE((SELECT owner_id FROM account_pages WHERE actor_id=d.blocker_id),d.blocker_id)
                  = COALESCE((SELECT owner_id FROM account_pages WHERE actor_id=?2),?2))
            )
          )
      )
      AND EXISTS (SELECT 1 FROM private_lives l WHERE l.room=?1
        AND l.ended=0 AND l.expires_at > ?3
        AND NOT (l.public_capacity IS NULL AND COALESCE(json_type(l.interaction_options,'$.call'),'')='object'))
    ORDER BY candidate.identity
  `).bind(room, publisher, now).all();
  return (result.results || []).map(row => row.identity);
}

async function liveShieldRegisterIdentity(db, room, identity, account, installation, now) {
  await db.prepare(`INSERT INTO angel_shield_live_identities
    (room,identity,account_id,installation_key,registered_at)
    VALUES (?,?,?,?,?) ON CONFLICT(room,identity,installation_key)
    DO UPDATE SET registered_at=excluded.registered_at`)
    .bind(room,identity,account,installation || '',now).run();
}

async function live(request, env, url) {
  const shield=env.ANGEL_SHIELD_INSTALLATION==='on'?(request.headers.get('x-angel-shield-installation')??''):null;
  const account = request.headers.get('oai-authenticated-user-id');
  if (!account) return json({ error: 'Connexion requise.' }, 401);
  const { config, issues } = liveConfiguration(env);
  const db = env.DB;
  const time = Date.now();
  if (request.method === 'GET') {
    if (url.searchParams.get('verify') === '1') {
      const result = config ? await verifyLiveConfiguration(config) : { verification: 'not-configured' };
      return json({ available: result.verification === 'verified', issues, ...result });
    }
    const { results: publicLives } = await db.prepare(`
      SELECT l.room, COALESCE(p.name, 'Hôte') AS host, COALESCE(l.stage_limit,CASE WHEN json_extract(l.interaction_options, '$.match') = 1 THEN 3 ELSE l.public_capacity END) AS capacity,
        l.audience_limit AS audience_limit,
        COALESCE(json_extract(l.interaction_options, '$.match'), 0) AS match_mode,
        COALESCE(json_extract(l.interaction_options, '$.audience'), 'public') AS audience,
        (SELECT link.slug FROM public_profile_links link WHERE link.account_id = l.host_id
          AND NOT EXISTS (SELECT 1 FROM account_privacy v WHERE v.account_id = l.host_id AND v.mode = 'private')) AS profile_slug,
        EXISTS (SELECT 1 FROM account_follows WHERE follower_id=?2 AND followed_id=l.host_id) AS followed_host,
        (SELECT json_group_array(name) FROM (
          SELECT COALESCE(guest.name, 'Invité') AS name
          FROM live_invitations seat LEFT JOIN profiles guest ON guest.account_id=seat.account_id
          JOIN account_follows f ON f.follower_id=?2 AND f.followed_id=seat.account_id
          WHERE seat.room=l.room AND seat.stage_seat=1 AND seat.state='joined' AND seat.revoked=0
            AND seat.account_id<>l.host_id ORDER BY seat.account_id LIMIT 2
        )) AS followed_guests
      FROM private_lives l LEFT JOIN profiles p ON p.account_id = l.host_id
      WHERE l.public_capacity IS NOT NULL AND l.started = 1 AND l.ended = 0 AND l.expires_at > ?1 AND l.host_id <> ?2
        AND ${liveAudienceAccess}
        AND ${liveShieldAccessSql(shield,'?2','?3')}
        AND NOT EXISTS (SELECT 1 FROM live_invitations i WHERE i.room = l.room AND i.account_id = ?2 AND i.revoked = 1)
      ORDER BY l.expires_at DESC LIMIT 50
    `).bind(time, account,...(shield===null?[]:[shield])).all();
    const {results: ownLives}=await db.prepare(`
      SELECT room FROM private_lives WHERE host_id=? AND started=1 AND ended=0 AND expires_at>?
        AND json_extract(interaction_options,'$.call') IS NULL
      ORDER BY expires_at DESC LIMIT 10
    `).bind(account,time).all();
    return json({ available: Boolean(config), issues, setupMessage: config ? '' :
      'LiveKit TV doit être configuré sur le Worker.', publicLives, ownLives, invitations: await listLiveInvitations(db, account, time,shield) });
  }
  if (request.method !== 'POST') return json({ error: 'Méthode non autorisée.' }, 405);
  if (request.headers.get('origin') !== url.origin) return json({ error: 'Origine refusée.' }, 403);
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return json({ error: 'Format JSON requis.' }, 415);
  const input = await readMessageInput(request);
  if(input?.action==='session-resolve-individual')return resolveIndividualLiveCode(db,account,input,time,shield);
  if(['session-activity','session-share','session-individual-code','session-individual-copy'].includes(input?.action))return liveSessionActivity(db,account,input,time,shield);
  const host = input?.role === 'host';
  const room = host ? 'tv-' + crypto.randomUUID().replaceAll('-', '') : input?.room;
  if (typeof room !== 'string' || !liveRoom.test(room)) return json({ error: 'Direct introuvable.' }, 404);
  if(!host&&!['audience-leave','decline'].includes(input?.action)&&await liveShieldDenied(db,room,account,shield))return json({error:'Direct introuvable.'},404);
    if(input?.action==='shield-individual'){
      if(env.ANGEL_SHIELD_INSTALLATION!=='on'||env.ANGEL_SHIELD_INDIVIDUAL!=='on')
        return json({error:'Protection individuelle inactive.'},503);
      const member=await db.prepare(`SELECT 1 FROM angel_shield_live_identities i
        JOIN private_lives l ON l.room=i.room
        WHERE i.room=? AND i.account_id=? AND i.installation_key=?
          AND l.ended=0 AND l.expires_at>?
          AND NOT (l.public_capacity IS NULL AND COALESCE(json_type(l.interaction_options,'$.call'),'')='object') LIMIT 1`)
        .bind(room,account,shield||'',Date.now()).first();
      if(!member)return json({error:'Direct introuvable.'},404);
      return json({allowedIdentities:await liveShieldAllowedIdentities(db,room,account,Date.now())});
    }

  if (['host-card', 'host-card-follow', 'host-card-page', 'host-card-update', 'host-card-suggestions'].includes(input.action)) {
    return liveHostCard(db, account, room, input.action, time, input);
  }
  if (['stage-request-status', 'stage-request-send', 'stage-request-decide'].includes(input.action)) {
    return liveStageRequest(db, config, account, room, input, time);
  }
  if (['interaction-feed', 'interaction-send', 'interaction-delete', 'goal-start', 'goal-stop', 'pin-message'].includes(input.action)) {
    return liveInteraction(db, account, room, input, time);
  }
  if (['permissions', 'remove'].includes(input.action)) return moderateLive(db, config, account, room, input, time);
  if (['audience-renew','audience-leave'].includes(input.action))return maintainLiveAdmission(db,room,account,input,time,shield);
  if (input.action === 'end' || input.action === 'heartbeat') {
    const result = input.action === 'end'
      ? await db.prepare('UPDATE private_lives SET ended = 1 WHERE room = ? AND host_id = ?').bind(room, account).run()
      : await db.prepare('UPDATE private_lives SET started = 1, expires_at = ? WHERE room = ? AND host_id = ? AND ended = 0 AND expires_at > ?')
        .bind(time + liveLease, room, account, time).run();
    if (result.meta.changes && input.action === 'heartbeat') {
      await db.prepare(`DELETE FROM live_interactions WHERE id IN (
        SELECT e.id FROM live_interactions e JOIN private_lives l ON l.room = e.room
        WHERE e.room = ? AND e.created_at <= ?
          AND (e.kind <> 'gift' OR e.created_at < COALESCE(json_extract(l.interaction_options, '$.giftGoal.starts'), 9223372036854775807))
        LIMIT 200
      )`).bind(room, time - 600_000).run();
    }
    if (result.meta.changes && input.action==='end' && config) {
      const studio=await db.prepare('SELECT id FROM studios WHERE live=? AND closed=0').bind(room).first();
      if (studio) await studioClose(db,config,studio.id);
    }
    return result.meta.changes ? json({ ok: true }) : json({ error: 'Direct terminé ou introuvable.' }, 404);
  }
  if (['accept','decline','joined'].includes(input.action)) {
    const next = { accept:'accepted', decline:'declined', joined:'joined' }[input.action];
    const states = input.action === 'joined' ? "('accepted','joined')" : "('pending','accepted')";
    const result = await db.prepare(`
      UPDATE live_invitations SET state = ? WHERE room = ? AND account_id = ? AND revoked = 0 AND state IN ${states}
        AND EXISTS (SELECT 1 FROM private_lives l WHERE room = ? AND ended = 0 AND expires_at > ?
          AND NOT ${contactPairView('blocked_contact_pairs','live_invitations.account_id','l.host_id')})
    `).bind(next, room, account, room, time).run();
    return result.meta.changes ? json({ ok:true }) : json({ error:'Invitation indisponible.' }, 404);
  }
  let capacity, limits;
  let sessionCall=null;
  let callMode=null;
  let publishSources=[];
  let hostIdentity = account;
  let options = liveOptions(input.options, host && input.capacity !== undefined);
  const monitor=input.role==='viewer'&&input.monitor===true;
  let identity=account;
  if(monitor){
    if(!config)return json({error:'LiveKit TV doit encore être configuré.'},503);
    if(typeof input.device!=='string'||!/^[a-f0-9-]{36}$/.test(input.device))return json({error:'Appareil invalide.'},400);
    const own=await db.prepare(`
      SELECT interaction_options,audience_limit,stage_limit FROM private_lives
      WHERE room=? AND host_id=? AND started=1 AND ended=0 AND expires_at>?
        AND json_extract(interaction_options,'$.call') IS NULL
    `).bind(room,account,time).first();
    if(!own)return json({error:'Ce direct est indisponible sur ce compte.'},403);
    identity='monitor:'+account+':'+input.device;
    const settings=JSON.parse(own.interaction_options);
    options=liveOptions({audioOnly:settings.audioOnly,match:settings.match},true);
    limits={audienceLimit:own.audience_limit,stageLimit:own.stage_limit};
  }else if(host&&input.call){
    if(await db.prepare('SELECT 1 FROM temporary_call_restrictions WHERE account_id=? AND blocked_until>?').bind(account,time).first()){
      return json({error:'Les appels privés sont suspendus pour ce compte.'},403);
    }
    if(!config)return json({error:'Les appels nécessitent la configuration LiveKit TV.'},503);
    const call=input.call;
    if(input.capacity!==undefined||!['audio','video'].includes(call.mode)||
      typeof call.camera!=='boolean'||typeof call.microphone!=='boolean'||
      (typeof call.group==='string')===(typeof call.contact==='string')){
      return json({error:'Choisis un mode d’appel et une conversation.'},400);
    }
    const format=call.contact?'direct':call.format??'group';
    if(!(call.contact?format==='direct':['group','family','course','workshop','conference'].includes(format)))
      return json({error:'Format d’appel invalide.'},400);
    limits=liveCapacityFor(format,call.audienceLimit);
    if(!limits)return json({error:'Plafond incompatible avec le format d’appel.'},400);
    const participants=await liveCallContacts(db,account,call);
    if(!participants.length)return json({error:'Cet appel exige au moins un invité autorisé.'},403);
    callMode=call.mode;
    sessionCall={mode:call.mode,camera:call.camera,microphone:call.microphone,group:call.group??null};
    options={...liveOptions({reaction:call.reaction===true,gift:call.gift===true,
      stageRequests:(call.camera||call.microphone)&&limits.stageLimit<limits.audienceLimit},false),call:sessionCall};
    await db.batch([
      db.prepare('INSERT INTO private_lives (room,host_id,expires_at,interaction_options,audience_limit,stage_limit) VALUES (?,?,?,?,?,?)')
        .bind(room,account,time+liveLease,JSON.stringify(options),limits.audienceLimit,limits.stageLimit),
      db.prepare(`INSERT INTO live_invitations(room,account_id) SELECT ?1,value FROM json_each(?2)`)
        .bind(room,JSON.stringify(participants.map(({contact_id})=>contact_id)))
    ]);
  }else if (host && input.capacity !== undefined) {
    if (!config) return json({ error: 'LiveKit TV doit encore être configuré.' }, 503);
    capacity = input.capacity;
    options.audience = input.options?.audience ?? 'public';
    if (!['public', 'followers', 'friends'].includes(options.audience)) return json({ error: 'Audience invalide.' }, 400);
    if (options.audience !== 'public') options.share = false;
    if (options.match ? capacity !== 4 : !Number.isInteger(capacity) || capacity < 0 || capacity > 8) return json({ error: 'Nombre de places invalide.' }, 400);
    const format=input.options?.format??'public';
    if(!['public','paid','course','workshop','conference'].includes(format)||options.match&&format!=='public')
      return json({error:'Ce format est incompatible avec le Live Match.'},400);
    limits=liveCapacityFor(format,input.options?.audienceLimit,options.match?3:format==='public'||format==='paid'?capacity:undefined);
    if(!limits)return json({error:'Plafond incompatible avec le format du live.'},400);
    if(format==='paid'||input.options?.paid===true)return json({error:'La vente et la vérification des billets doivent être activées avant de lancer ce live.'},409);
    options.stageRequests=limits.stageLimit>0&&(options.stageRequests||format!=='public');
    // Keep the legacy even-valued column compatible with databases already deployed.
    const legacyCapacity=capacity+capacity%2;
    await db.prepare('INSERT INTO private_lives (room,host_id,expires_at,public_capacity,interaction_options,audience_limit,stage_limit) VALUES (?,?,?,?,?,?,?)')
      .bind(room, account, time + liveLease, legacyCapacity, JSON.stringify(options),limits.audienceLimit,limits.stageLimit).run();
  } else if (host) {
    if (!config) return json({ error: 'LiveKit TV doit encore être configuré.' }, 503);
    limits=liveCapacityFor('private',input.options?.audienceLimit);
    if(!limits)return json({error:'Plafond du live privé invalide.'},400);
    if(input.options?.paid===true)return json({error:'La billetterie est indisponible.'},409);
    const codes = input.contacts;
    if (!Array.isArray(codes) || !codes.length || codes.length > limits.audienceLimit || codes.some(code => typeof code !== 'string' || code.length > 36)) {
      return json({ error: `Choisis de 1 à ${limits.audienceLimit} contacts.` }, 400);
    }
    const unique = [...new Set(codes)];
    const { results: contacts } = await db.prepare(`
      SELECT s.contact_id FROM saved_contacts s JOIN message_contacts c ON c.account_id = s.contact_id
      WHERE s.owner_id = ? AND NOT ${contactPairView('blocked_contact_pairs','s.owner_id','s.contact_id')}
        AND c.code IN (SELECT value FROM json_each(?2))
    `).bind(account, JSON.stringify(unique)).all();
    if (contacts.length !== unique.length) return json({ error: 'Un contact sélectionné est indisponible.' }, 400);
    await db.batch([
      db.prepare('INSERT INTO private_lives (room, host_id, expires_at, interaction_options,audience_limit,stage_limit) VALUES (?,?,?,?,?,?)')
        .bind(room,account,time+liveLease,JSON.stringify(options),limits.audienceLimit,limits.stageLimit),
      db.prepare(`INSERT INTO live_invitations(room,account_id) SELECT ?1,value FROM json_each(?2)
        WHERE NOT ${contactPairView('blocked_contact_pairs','?3','value')}`)
        .bind(room,JSON.stringify(contacts.map(contact=>contact.contact_id)),account)
    ]);
  } else {
    if (input.role === 'viewer' && config) {
      await db.prepare(`
        INSERT INTO live_invitations (room, account_id, state)
        SELECT l.room, ?2, 'accepted' FROM private_lives l
        WHERE l.room = ?1 AND l.host_id <> ?2 AND l.public_capacity IS NOT NULL
          AND l.started = 1 AND l.ended = 0 AND l.expires_at > ?3 AND ${liveAudienceAccess}
          AND (?4 = 0 OR json_extract(l.interaction_options, '$.share') = 1)
        AND ${liveShieldAccessSql(shield,'?2','?5')}
        ON CONFLICT(room, account_id) DO NOTHING
      `).bind(room, account, time, Number(input.shared === true),...(shield===null?[]:[shield])).run();
    }
    const invite = input.role === 'viewer' && await db.prepare(`
      SELECT i.state, l.interaction_options, l.public_capacity, l.host_id,l.audience_limit,l.stage_limit FROM live_invitations i JOIN private_lives l ON l.room = i.room
      WHERE i.room = ?1 AND i.account_id = ?2 AND i.revoked = 0 AND i.state IN ('accepted','joined')
        AND l.started = 1 AND l.ended = 0 AND l.expires_at > ?3
        AND NOT ${contactPairView('blocked_contact_pairs','?2','l.host_id')}
        AND (l.public_capacity IS NULL OR ${liveAudienceAccess})
      AND ${liveShieldAccessSql(shield,'?2','?4')}
    `).bind(room, account, time,...(shield===null?[]:[shield])).first();
    options = liveOptions(invite && JSON.parse(invite.interaction_options), invite?.public_capacity != null);
    if (input.shared === true && !options.share) return json({ error: 'Ce lien de direct est indisponible.' }, 403);
    if (!invite) return json({ error: 'Ce direct est réservé aux comptes invités qui ont accepté.' }, 403);
    if (!config) return json({ error: 'LiveKit TV doit encore être configuré.' }, 503);
    limits={audienceLimit:invite.audience_limit,stageLimit:invite.stage_limit};
    const call=invite.public_capacity==null?JSON.parse(invite.interaction_options).call:null;
    if(call){
      if(await db.prepare('SELECT 1 FROM temporary_call_restrictions WHERE account_id=? AND blocked_until>?').bind(account,time).first()){
        return json({error:'Les appels privés sont suspendus pour ce compte.'},403);
      }
      if(call.group){
        const group=await groupAccess(db,call.group,account);
        if(!group?.admin&&group?.state!=='approved')return json({error:'Cet appel est réservé aux membres du groupe.'},403);
      }
      callMode=call.mode;
      sessionCall=call;
      if(invite.stage_limit===null||invite.stage_limit>=invite.audience_limit)
        publishSources=['camera','microphone'].filter(source=>call[source]===true);
    }
    const refused=await reserveLiveAdmission(db,room,account,input.device,input.transfer,time,shield);
    if(refused)return refused;
    hostIdentity = invite.host_id;
  }
  const now = Math.floor(Date.now() / 1000);
  const profile = await db.prepare('SELECT name FROM profiles WHERE account_id = ?').bind(account).first();
  const claims = {
    iss: config.key, sub: identity, name: profile?.name || (host ? 'Hôte' : 'Invité'), nbf: now - 5, exp: now + 60,
    video: { roomJoin: true, room, canPublish: host||publishSources.length>0, canSubscribe: true, canPublishData: false,
      ...(host ? { canPublishSources: options.audioOnly?['microphone']:['camera','microphone'], canUpdateOwnMetadata: true } :
        publishSources.length?{canPublishSources:publishSources}:{}) }
  };
  const studioActive=!host&&!callMode&&Boolean(await db.prepare('SELECT id FROM studios WHERE live=? AND closed=0').bind(room).first());
  if(!host&&await liveShieldDenied(db,room,account,shield))return json({error:'Direct introuvable.'},404);
  if(env.ANGEL_SHIELD_INSTALLATION==='on'&&env.ANGEL_SHIELD_INDIVIDUAL==='on'&&!callMode)
      await liveShieldRegisterIdentity(db,room,identity,account,shield,Date.now());
    return json({ url: config.url, room, options, hostIdentity, callMode, sessionCall, limits, studioActive, monitor, token: await signLiveToken(config, claims) });
}


async function signLiveToken(config, claims) {
  const encoder = new TextEncoder();
  const serialize = value => jwtSegment(encoder.encode(JSON.stringify(value)));
  const payload = serialize({ alg: 'HS256', typ: 'JWT' }) + '.' + serialize(claims);
  const key = await crypto.subtle.importKey('raw', encoder.encode(config.secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(payload)));
  return payload + '.' + jwtSegment(signature);
}

async function moderateLive(db, config, account, room, input, time) {
  const identity = input.identity;
  const remove = input.action === 'remove';
  if (typeof identity !== 'string' || identity.length > 256 || identity === account ||
      (!remove && (typeof input.camera !== 'boolean' || typeof input.microphone !== 'boolean'))) {
    return json({ error: 'Action invalide.' }, 400);
  }
  const invitation = await db.prepare(`
    SELECT i.revoked, i.stage_seat,i.state,l.interaction_options,
      COALESCE(json_extract(l.interaction_options, '$.match'), 0) AS match_mode,
      COALESCE(l.stage_limit,CASE WHEN json_extract(l.interaction_options, '$.match') = 1 THEN 3 ELSE l.public_capacity END) AS stage_limit
    FROM live_invitations i JOIN private_lives l ON l.room = i.room
    WHERE i.room = ? AND i.account_id = ? AND l.host_id = ?
      AND l.started = 1 AND l.ended = 0 AND l.expires_at > ?
  `).bind(room, identity, account, time).first();
  if (!invitation || (!remove && invitation.revoked)) return json({ error: 'Cette action est réservée à l’hôte du direct.' }, 403);
  if (!config) return json({ error: 'LiveKit TV doit encore être configuré.' }, 503);
  const options=JSON.parse(invitation.interaction_options);
  const call=options.call;
  if(!remove&&options.audioOnly&&input.camera)
    return json({error:'Ce direct permet la participation au micro uniquement.'},403);
  if(!remove&&call&&((input.camera&&!call.camera)||(input.microphone&&!call.microphone)))
    return json({error:'Cet appareil est désactivé pour les invités de cet appel.'},403);
  if (remove) {
    await db.prepare('UPDATE live_invitations SET revoked = 1 WHERE room = ? AND account_id = ?')
      .bind(room, identity).run();
  }

  const wantsSeat = !remove && (input.camera || input.microphone);
  let reserved = false;
  if (wantsSeat && invitation.stage_limit !== null && !invitation.stage_seat &&
      !(call&&!JSON.parse(invitation.interaction_options).stageRequests)) {
    const result = await db.prepare(`
      UPDATE live_invitations SET stage_seat = 1 WHERE room = ? AND account_id = ?
        AND revoked = 0 AND state='joined' AND (stage_seat = 1 OR
          (SELECT COUNT(*) FROM live_invitations WHERE room = ? AND stage_seat = 1 AND revoked=0
            AND (admission_device IS NULL OR admission_until>?)) < ?)
    `).bind(room, identity, room, time, invitation.stage_limit).run();
    if (!result.meta.changes) return json({ error: 'Toutes les places à l’écran sont occupées ou ce direct est en solo.' }, 409);
    reserved = true;
  }

  const now = Math.floor(Date.now() / 1000);
  const token = await signLiveToken(config, {
    iss: config.key, nbf: now - 5, exp: now + 30, video: { roomAdmin: true, room }
  });
  const body = { room, identity };
  if (!remove) {
    const sources = [];
    if (input.camera) sources.push(1);
    if (input.microphone) sources.push(2);
    body.permission = { can_publish: sources.length > 0, can_publish_sources: sources, can_subscribe: true, can_publish_data: false, can_update_metadata: Boolean(invitation.match_mode && wantsSeat) };
  }
  const method = remove ? 'RemoveParticipant' : 'UpdateParticipant';
  const response = await fetch('https://' + new URL(config.url).host + '/twirp/livekit.RoomService/' + method, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(7000)
  });
  const missing = response.status === 404 && (await response.json().catch(() => null))?.code === 'not_found';
  if (response.ok || (remove && missing) || (!wantsSeat && missing)) {
    if (!wantsSeat) await db.batch([
      db.prepare('UPDATE live_invitations SET stage_seat = 0 WHERE room = ? AND account_id = ?').bind(room,identity),
      db.prepare("DELETE FROM live_stage_requests WHERE room=? AND account_id=? AND status='accepted'").bind(room,identity)
    ]);
    return json({ ok: true });
  }
  if (reserved && response.status < 500) await db.prepare('UPDATE live_invitations SET stage_seat = 0 WHERE room = ? AND account_id = ? AND revoked = 0')
    .bind(room, identity).run();
  return json({ error: remove ? 'Le retour est bloqué. Réessaie pour déconnecter l’invité.' : 'LiveKit n’a pas confirmé le changement de droits.' }, 502);
}
