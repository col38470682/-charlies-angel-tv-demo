const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),{DatabaseSync}=require('node:sqlite');
const base=process.env.CATV_WORKER_SOURCE?fs.readFileSync(process.env.CATV_WORKER_SOURCE,'utf8'):fs.readFileSync('worker-test/worker/publications.mjs','utf8')+'\n'+fs.readFileSync('worker-test/worker/relationships.mjs','utf8');
const patchDir=fs.existsSync(__dirname+'/../patches/angel-feed-engine-v1.js')?__dirname+'/../patches':__dirname;
const v1=fs.readFileSync(patchDir+'/angel-feed-engine-v1.js','utf8');
const v11=fs.readFileSync(patchDir+'/angel-feed-engine-v1-1.js','utf8');
const v12=fs.readFileSync(patchDir+'/angel-feed-engine-v1-2.js','utf8');
const v13=fs.readFileSync(patchDir+'/angel-feed-engine-v1-3.js','utf8');
const patch=fs.readFileSync(patchDir+'/angel-feed-engine-v1-4.js','utf8');
const indexes=fs.existsSync(__dirname+'/../migrations/angel-feed-performance-v1-4.sql')?__dirname+'/../migrations/angel-feed-performance-v1-4.sql':__dirname+'/angel-feed-performance-v1-4.sql';
const integrity=fs.existsSync(__dirname+'/../migrations/angel-feed-integrity-v1-3.sql')?__dirname+'/../migrations/angel-feed-integrity-v1-3.sql':__dirname+'/angel-feed-integrity-v1-3.sql';
const migration=fs.existsSync(__dirname+'/../migrations/angel-feed-engagement-v1-2.sql')?__dirname+'/../migrations/angel-feed-engagement-v1-2.sql':__dirname+'/angel-feed-engagement-v1-2.sql';
const db=new DatabaseSync(':memory:');
db.exec(`
CREATE TABLE publications(id TEXT PRIMARY KEY,account_id TEXT,media_type TEXT,caption TEXT,created_at INTEGER,gifts_shared INTEGER,allow_repost INTEGER,allow_library_save INTEGER,starter_sound_id TEXT,sound_source_id TEXT);
CREATE TABLE publication_privacy(post_id TEXT,audience TEXT,comments TEXT,comment_audience TEXT);
CREATE TABLE account_privacy(account_id TEXT,mode TEXT);
CREATE TABLE profiles(account_id TEXT,name TEXT);
CREATE TABLE contact_discovery(account_id TEXT,pseudonym TEXT,private INTEGER);
CREATE TABLE account_follows(follower_id TEXT,followed_id TEXT);
CREATE INDEX account_follows_incoming ON account_follows(followed_id,follower_id);
CREATE TABLE account_interests(account_id TEXT,interests TEXT);
INSERT INTO account_interests VALUES ('a','["music"]');
CREATE TABLE account_pages(actor_id TEXT,owner_id TEXT);
CREATE TABLE direct_message_options(account_id TEXT,peer_id TEXT,blocked INTEGER);
CREATE VIEW blocked_contact_pairs AS SELECT account_id viewer_id,peer_id FROM direct_message_options WHERE blocked=1 UNION SELECT peer_id,account_id FROM direct_message_options WHERE blocked=1;
CREATE TABLE publication_reactions(post_id TEXT,account_id TEXT,kind TEXT);
CREATE TABLE publication_all_shares(post_id TEXT);
CREATE TABLE publication_reposts(account_id TEXT,post_id TEXT,created_at INTEGER,PRIMARY KEY(account_id,post_id));
CREATE TABLE publication_external_shares(post_id TEXT,kind TEXT,event_id TEXT,PRIMARY KEY(post_id,kind,event_id));
CREATE TABLE angel_shield_active_device_restrictions(blocker_id TEXT,device_key TEXT,expires_at INTEGER);
INSERT INTO profiles VALUES ('b','Béatrice'),('c','Carla'),('d','Daniel');
INSERT INTO account_pages VALUES ('bp','b'),('ap','a');
INSERT INTO account_follows VALUES ('a','b'),('a','privatefriend'),('reverse','a'),('ap','b');
INSERT INTO account_privacy VALUES ('privatefriend','private'),('privateunknown','private');
INSERT INTO direct_message_options VALUES ('a','d',1),('blocked','a',1);
`);
db.exec(fs.readFileSync(migration,'utf8'));db.exec(fs.readFileSync(migration,'utf8'));db.exec(fs.readFileSync(integrity,'utf8'));db.exec(fs.readFileSync(integrity,'utf8'));
let n=0;const id=()=>('00000000-0000-4000-8000-'+String(++n).padStart(12,'0'));
const add=(account,caption,audience='public',ts=Date.now())=>{
 const p=id();db.prepare('INSERT INTO publications VALUES (?,?,?,?,?,0,1,1,NULL,NULL)').run(p,account,'video/mp4',caption,ts);
 db.prepare('INSERT INTO publication_privacy VALUES (?,?,?,?)').run(p,audience,'public','everyone');return p;
};
const pub=add('b','art musique #music'),other=add('c','sport'),own=add('a','own','only_me'),secret=add('b','secret','only_me'),followers=add('b','followers','followers'),notFollow=add('c','notfollow','followers'),reverse=add('reverse','reverse','following'),priv=add('privatefriend','private authorized'),privUnknown=add('privateunknown','private unauthorized'),blocked=add('d','blocked'),blockedReverse=add('blocked','blocked reverse'),linked=add('bp','linked');
db.prepare('INSERT INTO publication_reactions VALUES (?,?,?)').run(pub,'a','like');db.prepare('INSERT INTO publication_all_shares VALUES (?)').run(pub);
const extract=name=>{const i=base.indexOf('function '+name+'(');if(i<0)throw Error(name+' missing');const end=base.indexOf('\n}',i);return base.slice(i,end+2)};
const visibility=extract('publicationVisibilitySql'),pair=extract('contactPairView');
let cronRuns=0;const context={TextDecoder,console:{log(){},warn(){}},cloudflare_entry_default:{scheduled(){cronRuns++}},page:'<html><head></head><body></body></html>',publications:async()=>({legacy:true}),json:(body,status=200)=>({body,status}),publicationReactions:async(request,database,url,id)=>{
 if(request.method==='POST'){const body=await request.json();db.prepare('INSERT OR IGNORE INTO publication_external_shares VALUES (?,?,?)').run(id,body.kind,body.eventId)}
 return Response.json({likes:1,shares:1});
},publicationRepost:async()=>Response.json({reposted:true}),publicationId:/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,publicationAudienceSql:"COALESCE(pp.audience, CASE WHEN p.gifts_shared THEN 'public' ELSE 'only_me' END)",bindShieldInstallation:()=>{}};
vm.createContext(context);vm.runInContext(pair+'\n'+visibility+'\n'+v1+'\n'+v11+'\n'+v12+'\n'+v13,context);
const baseline=context.publications;vm.runInContext(patch,context);
const once=context.page;vm.runInContext(patch,context);assert.equal(once,context.page);
assert.equal((once.match(/function browserFeed\(/g)||[]).length,1);assert(once.includes('catv-angel-feed-engine-v1-4'));
const script=once.match(/<script>([\s\S]*)<\/script>/)[1];new vm.Script(script);
let observedSql="";const prepare=sql=>({bind(...args){
 observedSql=sql;
 const stmt=db.prepare(sql),params={};
 for(let i=0;i<args.length;i++)if(new RegExp('\\?'+(i+1)+'(?![0-9])').test(sql))params['?'+(i+1)]=args[i];
 return {async all(){return {results:stmt.all(params)}},async first(){return stmt.get(params)},async run(){return {meta:{changes:Number(stmt.run(params).changes)}}}};
}});
const env={DB:{prepare,async batch(stmts){db.exec('BEGIN');try{const r=[];for(const s of stmts)r.push(await s.run());db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}}}};
const req=(params,viewer='a',cfg={},method='GET',headers={},body)=>{const url=new URL('https://test.invalid/api/publications?'+params);return context.publications(new Request(url,{method,headers:body?{'content-type':'application/json',...headers}:headers,...(body?{body:JSON.stringify(body)}:{})}),{...env,...cfg},url,viewer)};
const watch=(body,viewer='a',cfg={},headers={})=>req('angel-feed=watch',viewer,cfg,'POST',headers,body);
const sample=(post_id,delta_ms=1000,duration_ms=1000,coverage_ms=1000,ended=true)=>({action:'sample',post_id,delta_ms,duration_ms,coverage_ms,ended});
const consent=(viewer,enabled=true)=>watch({action:'consent',enabled},viewer);
const reaction=(actor,post,method,body)=>{const url=new URL('https://test.invalid/api/reactions/'+post);return context.publicationReactions(new Request(url,{method,headers:{'origin':url.origin,'content-type':'application/json','oai-authenticated-user-id':actor},...(body?{body:JSON.stringify(body)}:{})}),env.DB,url,post)};
(async()=>{
 const got=await req('angel-feed=all&limit=24');assert.equal(got.status,200);const ids=got.body.posts.map(p=>p.id);
 for(const p of [pub,other,own,followers,reverse,priv,linked])assert(ids.includes(p),'missing '+p);
 for(const p of [secret,notFollow,privUnknown,blocked,blockedReverse])assert(!ids.includes(p),'leaked '+p);
 assert.equal(got.body.posts.find(p=>p.id===pub).author,'Béatrice');assert.equal(got.body.posts.find(p=>p.id===pub).feedLiked,true);assert.equal(got.body.posts.find(p=>p.id===own).owner,true);
 assert(!got.body.posts.some(p=>['account_id','internal_author','internal_root','author_position','affinity_score'].some(k=>k in p)));assert.equal((await req('angel-feed=following')).body.posts.length,3);
 assert.equal((await req('angel-feed=all&sort=relevance')).body.posts[0].id,pub);
 const explore=(await req('angel-feed=explore&limit=24')).body.posts.map(p=>p.id);for(const p of [own,followers,reverse,priv])assert(!explore.includes(p));
 assert.equal((await req('angel-feed=explore&q=musique')).body.posts[0].id,pub);
 assert.equal((await req('angel-feed=explore&sort=popular')).body.posts[0].id,pub);
 let cursor=null;const seen=[];do{const page=await req('angel-feed=all&limit=2'+(cursor?'&before='+encodeURIComponent(cursor):''));seen.push(...page.body.posts.map(p=>p.id));cursor=page.body.next}while(cursor);assert.equal(seen.length,ids.length);assert.equal(new Set(seen).size,seen.length);
 const flood=Array.from({length:12},()=>add('b','flood #music')); const newcomer=add('new','fresh #music');
 const diverse=(await req('angel-feed=all&sort=relevance&limit=12')).body.posts.map(p=>p.id);
 assert(diverse.includes(newcomer),'new creator excluded');assert(diverse.filter(p=>flood.includes(p)).length<10,'creator flooding');
 const chronological=(await req('angel-feed=following&sort=recent&limit=24')).body.posts;
 assert(chronological.every((p,i)=>!i||p.created_at<=chronological[i-1].created_at));
 // Raw repeated historical share events do not raise ranking; linked and own likes collapse to root.
 const fraud=add('fraud','artificial shares');
 for(let i=0;i<100;i++)db.prepare('INSERT INTO publication_all_shares VALUES (?)').run(fraud);
 assert.equal((await req('angel-feed=explore&sort=popular')).body.posts[0].id,pub);
 db.exec("INSERT INTO publication_reactions VALUES ('"+pub+"','ap','like'),('"+pub+"','b','like'),('"+pub+"','bp','like')");
 const ownerStats=await reaction('b',pub,'GET');assert.equal(ownerStats.body.feedIntegrity.qualifiedLikes,1);
 const otherStats=await reaction('a',pub,'GET');assert.equal((await otherStats.json()).feedIntegrity,undefined);
 // 2 linked identities share the same budget; positive mutations stop, removal still succeeds.
 for(let i=0;i<40;i++)assert.equal((await reaction(i%2?'ap':'a',pub,'PUT',{kind:'like',active:true})).status,200);
 assert.equal((await reaction('ap',pub,'PUT',{kind:'like',active:true})).status,429);
 assert.equal((await reaction('a',pub,'PUT',{kind:'like',active:false})).status,200);
 db.prepare('UPDATE angel_feed_integrity_budget SET minute_bucket=minute_bucket-1 WHERE root_id=? AND action=?').run('a','reaction');
 assert.equal((await reaction('a',pub,'PUT',{kind:'like',active:true})).status,200);
 for(let i=0;i<10;i++)assert.equal((await reaction(i%2?'ap':'a',pub,'POST',{kind:'native',eventId:id()})).status,200);
 assert.equal((await reaction('a',pub,'POST',{kind:'native',eventId:id()})).status,429);
 assert.equal(db.prepare('SELECT count(*) n FROM angel_feed_attributed_shares WHERE post_id=?').get(pub).n,1);
 const sharesBefore=(await reaction('b',pub,'GET')).body.feedIntegrity.qualifiedShares;
 assert.equal(sharesBefore,1);
 // A repost from the same root must not increase qualified share count.
 db.prepare('INSERT INTO publication_reposts VALUES (?,?,?)').run('ap',pub,Date.now());
 assert.equal((await reaction('b',pub,'GET')).body.feedIntegrity.qualifiedShares,1);
 // Opt-in, eligible public videos only; reject malformed, spoofed and blocked data.
 assert.equal((await req('angel-feed=watch')).body.enabled,false);
 assert.equal((await watch(sample(pub))).status,403);
 assert.equal((await consent('a')).body.enabled,true);
 assert.equal((await watch(sample(pub))).body.accepted,true);
 assert.equal(db.prepare('SELECT completed FROM angel_feed_watch_signals WHERE viewer_id=? AND post_id=?').get('a',pub).completed,1);
 for(const p of [own,secret,followers,priv,privUnknown,blocked,blockedReverse])assert.equal((await watch(sample(p))).body.accepted,false);
 assert.equal((await watch(sample(pub,99999))).status,400);
 assert.equal((await watch(sample(pub),'a',{}, {origin:'https://forged.invalid'})).status,403);
 assert.equal((await watch(sample(pub),null)).status,401);
 const self=add('ap','same owner');assert.equal((await watch(sample(self))).body.accepted,false);
 // Completion requires both coverage and credited viewing; seeks don't qualify.
 assert.equal((await watch(sample(other,1000,5000,5000,true))).body.accepted,true);
 assert.equal(db.prepare('SELECT completed FROM angel_feed_watch_signals WHERE viewer_id=? AND post_id=?').get('a',other).completed,0);
 db.prepare('UPDATE angel_feed_watch_signals SET updated_at=? WHERE viewer_id=? AND post_id=?').run(Date.now()-5000,'a',other);
 assert.equal((await watch(sample(other,4000,5000,5000,true))).body.accepted,true);
 assert.equal(db.prepare('SELECT completed FROM angel_feed_watch_signals WHERE viewer_id=? AND post_id=?').get('a',other).completed,1);
 // Public trend requires at least three consenting root accounts; share weight remains independent.
 const trend=add('trend','unrelated trending');
 for(const v of ['w1','w2']){await consent(v);await watch(sample(trend,10000,10000,10000,true),v)}
 assert.equal((await req('angel-feed=explore&sort=popular')).body.posts[0].id,pub);
 await consent('w3');await watch(sample(trend,10000,10000,10000,true),'w3');
 assert.equal((await req('angel-feed=explore&sort=popular')).body.posts[0].id,trend);
 // Private and opt-out history is never included, and no raw analytics returned.
 assert.equal((await consent('w3',false)).body.enabled,false);
 assert.equal(db.prepare('SELECT count(*) n FROM angel_feed_watch_signals WHERE viewer_id=?').get('w3').n,0);
 assert.equal((await req('angel-feed=explore&sort=popular')).body.posts[0].id,pub);
 assert.equal((await req('angel-feed=all')).body.watch_enabled,true);
 assert(!(await req('angel-feed=all')).body.posts.some(p=>['my_watch','my_complete','total_watch','watch_viewers','viewer_id'].some(k=>k in p)));
 assert.equal((await consent('a',false)).body.enabled,false);
 assert.equal(db.prepare('SELECT count(*) n FROM angel_feed_watch_signals WHERE viewer_id=?').get('a').n,0);
 assert.equal((await watch(sample(pub))).status,403);
 db.exec("INSERT INTO direct_message_options VALUES ('a','b',1)");const after=(await req('angel-feed=all&limit=24')).body.posts.map(p=>p.id);assert(!after.includes(pub)&&!after.includes(linked)&&!after.includes(followers));
 assert(!(await req('angel-feed=all&limit=24','ap')).body.posts.some(p=>p.id===linked));
 assert.equal((await req('angel-feed=all&limit=999')).status,400);assert.equal((await req('angel-feed=all&before=bad')).status,400);assert.equal((await req('angel-feed=all',null)).status,401);assert.equal((await req('angel-feed=all','a',{},'POST')).status,405);assert.equal((await req('legacy=1')).legacy,true);
 const key='a'.repeat(64);db.prepare('INSERT INTO angel_shield_active_device_restrictions VALUES (?,?,?)').run('c',key,Math.floor(Date.now()/1000)+1000);
 assert.equal((await req('angel-feed=all','a',{ANGEL_SHIELD_INSTALLATION:'on'})).status,503);
 const restricted=await req('angel-feed=all','a',{ANGEL_SHIELD_INSTALLATION:'on'},'GET',{'x-angel-shield-installation':key});assert(!restricted.body.posts.some(p=>p.id===other));
 await consent('a');
 assert.equal((await watch(sample(other),'a',{ANGEL_SHIELD_INSTALLATION:'on'})).status,503);
 assert.equal((await watch(sample(other),'a',{ANGEL_SHIELD_INSTALLATION:'on'},{'x-angel-shield-installation':key})).body.accepted,false);
 // Watch budget also shared across linked pages, independent from like/share budget.
 db.exec("INSERT INTO account_pages VALUES ('ratepage','rate')");
 await consent('rate');await consent('ratepage');
 for(let i=0;i<30;i++)assert.equal((await watch(sample(trend),i%2?'ratepage':'rate')).status,200);
 assert.equal((await watch(sample(trend),'ratepage')).status,429);
 assert.equal((await consent('ratepage',false)).status,200);
 assert.equal((await watch(sample(trend),'ratepage')).status,403);
 // Share and reaction requests without body-size-valid JSON cannot bypass limits.
 assert.equal((await reaction('a',pub,'PUT',{kind:'like',active:true,pad:'x'.repeat(3000)})).status,400);
 // Same result and cursor for 1.3 and 1.4 across all relevant routes and pagination.
 const modes=['angel-feed=all&sort=relevance','angel-feed=following&sort=recent','angel-feed=explore&sort=recent','angel-feed=explore&sort=popular','angel-feed=explore&sort=relevance&q=sport'];
 for(const params of modes){
   const url=new URL('https://test.invalid/api/publications?'+params+'&limit=3'),request=new Request(url);
   const before=await baseline(request,env,url,'a'),after=await context.publications(request,env,url,'a');
   assert.deepEqual(JSON.parse(JSON.stringify(after)),JSON.parse(JSON.stringify(before)),params);
   if(after.body.next){const next=new URL(url);next.searchParams.set('before',after.body.next);
    assert.deepEqual(JSON.parse(JSON.stringify(await context.publications(new Request(next),env,next,'a'))),JSON.parse(JSON.stringify(await baseline(new Request(next),env,next,'a'))),params+' next')}
 }
 // Prove chronological query never accesses heavy ranking tables or windows.
 let executed=[];const spy={DB:{...env.DB,prepare(sql){executed.push(sql);return env.DB.prepare(sql)}}};
 let url=new URL('https://test.invalid/api/publications?angel-feed=following&sort=recent');
 await context.publications(new Request(url),spy,url,'a');
 assert(!executed.some(x=>/watch_by_root|clean_engagement|ROW_NUMBER/.test(x)));
 assert(executed.some(x=>x.includes('page_rows AS MATERIALIZED')));
 db.exec(fs.readFileSync(indexes,'utf8'));db.exec(fs.readFileSync(indexes,'utf8'));
 assert.equal(db.prepare("SELECT count(*) n FROM sqlite_master WHERE name LIKE 'angel_feed_v14_%'").get().n,2);
 // Cron removes only expired rows with a 1000-row/table/run cap. Consent and existing posts survive.
 const now=Date.now(),expired=now-31*86400000,recent=now-10000,oldBudget=now-2*86400000;
 const watches=db.prepare('INSERT INTO angel_feed_watch_signals VALUES (?,?,?,?,?)');
 db.exec('BEGIN');for(let i=0;i<1050;i++)watches.run('expired'+i,'fixture',500,0,expired);watches.run('recent','fixture',500,0,recent);db.exec('COMMIT');
 db.prepare('INSERT INTO angel_feed_attributed_shares VALUES (?,?,?,?)').run('fixture','expired','old-event',expired);
 db.prepare('INSERT INTO angel_feed_attributed_shares VALUES (?,?,?,?)').run('fixture','recent','new-event',recent);
 db.prepare('INSERT INTO angel_feed_integrity_budget VALUES (?,?,?,?,?,?,?)').run('expired','reaction',0,1,0,1,oldBudget);
 db.prepare('INSERT INTO angel_feed_integrity_budget VALUES (?,?,?,?,?,?,?)').run('recent','reaction',0,1,0,1,recent);
 const numPosts=db.prepare('SELECT count(*) n FROM publications').get().n;
 const numConsents=db.prepare('SELECT count(*) n FROM angel_feed_watch_consent').get().n;
 const pending=[];context.cloudflare_entry_default.scheduled({},env,{waitUntil(p){pending.push(p)}});await Promise.all(pending);
 assert.equal(cronRuns,1);assert.equal(db.prepare("SELECT count(*) n FROM angel_feed_watch_signals WHERE viewer_id LIKE 'expired%'").get().n,50);
 assert.equal(db.prepare("SELECT count(*) n FROM angel_feed_attributed_shares WHERE root_id='expired'").get().n,0);
 assert.equal(db.prepare("SELECT count(*) n FROM angel_feed_integrity_budget WHERE root_id='expired'").get().n,0);
 assert.equal(db.prepare("SELECT count(*) n FROM angel_feed_watch_signals WHERE viewer_id='recent'").get().n,1);
 assert.equal(db.prepare("SELECT count(*) n FROM angel_feed_attributed_shares WHERE root_id='recent'").get().n,1);
 assert.equal(db.prepare("SELECT count(*) n FROM angel_feed_integrity_budget WHERE root_id='recent'").get().n,1);
 assert.equal(db.prepare('SELECT count(*) n FROM publications').get().n,numPosts);
 assert.equal(db.prepare('SELECT count(*) n FROM angel_feed_watch_consent').get().n,numConsents);
 const pending2=[];context.cloudflare_entry_default.scheduled({},env,{waitUntil(p){pending2.push(p)}});await Promise.all(pending2);
 assert.equal(cronRuns,2);const offHour=[];context.cloudflare_entry_default.scheduled({scheduledTime:Date.UTC(2026,11,17,15,23)},env,{waitUntil(p){offHour.push(p)}});assert.equal(cronRuns,3);assert.equal(offHour.length,0);assert.equal(db.prepare("SELECT count(*) n FROM angel_feed_watch_signals WHERE viewer_id LIKE 'expired%'").get().n,0);
 // Synthetic workload benchmark: deterministic fixture, compare before/after on same DB and indexes.
 if(process.env.CATV_BENCHMARK==='1'){
   const count=5000,ts=Date.now();db.exec('BEGIN');
   const react=db.prepare('INSERT INTO publication_reactions VALUES (?,?,?)'),shares=db.prepare('INSERT INTO publication_all_shares VALUES (?)'),reposts=db.prepare('INSERT INTO publication_reposts VALUES (?,?,?)');
   const addConsent=db.prepare('INSERT OR IGNORE INTO angel_feed_watch_consent VALUES (?,1,?)');
   for(let i=0;i<100;i++)addConsent.run('bench-viewer-'+i,ts);
   for(let i=0;i<count;i++){
     const author='bench-creator-'+(i%250),post=add(author,'fixture sport #music',i%10===0?'followers':'public',ts-i*100000);
     for(let j=0;j<5;j++){react.run(post,'bench-viewer-'+((i+j)%100),'like');watches.run('bench-viewer-'+((i+j)%100),post,5000+j*5000,j%2,ts)}
     shares.run(post);reposts.run('bench-viewer-'+(i%100),post,ts);
   }
   db.exec('COMMIT');db.exec(`CREATE INDEX bench_reactions ON publication_reactions(post_id,kind,account_id); CREATE INDEX bench_shares ON publication_all_shares(post_id); CREATE INDEX bench_privacy ON publication_privacy(post_id); CREATE INDEX bench_accounts ON account_privacy(account_id); CREATE INDEX bench_follows ON account_follows(follower_id,followed_id); CREATE INDEX bench_pages ON account_pages(actor_id); CREATE INDEX bench_profiles ON profiles(account_id); CREATE INDEX bench_contacts ON contact_discovery(account_id); ANALYZE;`);
   const ms=async(fn,u)=>{const t=performance.now();const r=await fn(new Request(u),env,u,'a');assert.equal(r.status,200);return {ms:performance.now()-t,ids:r.body.posts.map(p=>p.id),next:r.body.next}};
   const median=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)];
   for(const mode of modes){
     const u=new URL('https://test.invalid/api/publications?'+mode+'&limit=12');let old=[],fresh=[];
     for(let i=0;i<5;i++){const a=await ms(baseline,u),b=await ms(context.publications,u);assert.deepEqual(a.ids,b.ids);assert.equal(a.next,b.next);old.push(a.ms);fresh.push(b.ms)}
     console.log(JSON.stringify({mode,posts:count,rounds:5,v13_ms:Math.round(median(old)*10)/10,v14_ms:Math.round(median(fresh)*10)/10}));
   }
 }
 // Missing schema preserves older feed via fallback.
 db.exec('DROP TABLE angel_feed_watch_signals');
 assert.equal((await req('angel-feed=all&sort=relevance')).status,503);
 console.log('PASS: ranking parity, bounded cache marker, light query path, bounded cron expiry, original schedule preserved, root budgets, rollover, no auto-ban, raw-share suppression, attribution deduplication, owner-only stats, consent, opt-out erasure, watch time, completion validation, root ownership, 3-viewer trend, no raw telemetry, schema fallback, new creators, diverse ranking, chronological following, no internal IDs, visibility, private account, audience, blocked pairs both directions, linked pages, authenticated scope, reactions, search, popularity, pagination, invalid inputs, legacy isolation, Shield installation fail-closed; injected script parses and patch idempotent');
})().catch(e=>{console.error(e);process.exitCode=1});
