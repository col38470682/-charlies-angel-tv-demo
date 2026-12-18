/* Read-only audit: all writes are to a fresh SQLite fixture; no live accounts. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {DatabaseSync}=require('node:sqlite');
const source=fs.readFileSync(process.env.CATV_WORKER_SOURCE||process.argv[2],'utf8');
const db=new DatabaseSync(':memory:');
db.exec(`
PRAGMA foreign_keys=ON;
CREATE TABLE private_lives(room TEXT PRIMARY KEY,host_id TEXT NOT NULL,expires_at INTEGER NOT NULL,ended INTEGER DEFAULT 0,started INTEGER DEFAULT 0,public_capacity INTEGER,interaction_options TEXT DEFAULT '{}',heart_count INTEGER DEFAULT 0);
CREATE TABLE live_invitations(room TEXT,account_id TEXT,state TEXT,revoked INTEGER DEFAULT 0,PRIMARY KEY(room,account_id));
CREATE TABLE profiles(account_id TEXT PRIMARY KEY,name TEXT);
CREATE TABLE blocked_contact_pairs(viewer_id TEXT,peer_id TEXT);
CREATE TABLE live_individual_codes(room TEXT,account_id TEXT,code TEXT,PRIMARY KEY(room,account_id));
CREATE TABLE live_interactions(id TEXT PRIMARY KEY,room TEXT NOT NULL REFERENCES private_lives(room),account_id TEXT NOT NULL,kind TEXT NOT NULL CHECK(kind IN ('comment','reaction','gift')),body TEXT NOT NULL,created_at INTEGER NOT NULL,test_cost INTEGER NOT NULL DEFAULT 0);
CREATE TABLE live_session_activity(room TEXT NOT NULL REFERENCES private_lives(room) ON DELETE CASCADE,account_id TEXT NOT NULL,category TEXT NOT NULL CHECK(category IN ('sharing','interactions','gifts')),detail TEXT NOT NULL,total INTEGER NOT NULL,last_at INTEGER NOT NULL,PRIMARY KEY(room,account_id,category,detail));
-- Reproduced from the D1 test schema observed 2026-12-18.
CREATE TRIGGER live_count_hearts AFTER INSERT ON live_interactions WHEN NEW.kind='reaction' AND (NEW.body='❤️' OR NEW.body LIKE '❤️ × %') BEGIN UPDATE private_lives SET heart_count=heart_count+CASE WHEN NEW.body='❤️' THEN 1 ELSE CAST(substr(NEW.body,length('❤️ × ')+1) AS INTEGER) END WHERE room=NEW.room; END;
CREATE TRIGGER live_session_activity_add AFTER INSERT ON live_interactions BEGIN INSERT INTO live_session_activity(room,account_id,category,detail,total,last_at) VALUES (NEW.room,NEW.account_id,CASE WHEN NEW.kind='gift' THEN 'gifts' ELSE 'interactions' END,CASE WHEN NEW.kind='gift' THEN NEW.body WHEN NEW.kind='comment' THEN 'comment' WHEN NEW.body='❤️' OR NEW.body LIKE '❤️ × %' THEN 'heart' ELSE NEW.body END,CASE WHEN NEW.kind='reaction' AND NEW.body LIKE '❤️ × %' THEN CAST(substr(NEW.body,length('❤️ × ')+1) AS INTEGER) ELSE 1 END,NEW.created_at) ON CONFLICT(room,account_id,category,detail) DO UPDATE SET total=total+excluded.total,last_at=max(last_at,excluded.last_at); END;
INSERT INTO private_lives VALUES('roomA','host',1000000,0,1,0,'{"share":true}',0);
INSERT INTO private_lives VALUES('roomB','otherhost',1000000,0,1,0,'{"share":true}',0);
INSERT INTO live_invitations VALUES('roomA','guest','joined',0),('roomA','guest2','joined',0),('roomA','blocked','joined',0),('roomA','revoked','joined',1);
INSERT INTO blocked_contact_pairs VALUES('blocked','host');
`);
const put=db.prepare('INSERT OR IGNORE INTO live_interactions VALUES(?,?,?,?,?,?,0)');
put.run('a','roomA','guest','reaction','❤️ × 5',1);
put.run('a','roomA','guest','reaction','❤️ × 5',1); // retry while raw ID retained
put.run('b','roomA','guest','reaction','👏',2);
put.run('c','roomA','guest2','comment','hello',3);
put.run('d','roomA','guest2','gift','fixture-gift',4);
assert.equal(db.prepare("SELECT heart_count FROM private_lives WHERE room='roomA'").get().heart_count,5);
const aggregate=()=>db.prepare('SELECT category,detail,total FROM live_session_activity ORDER BY category,detail').all().map(x=>({...x}));
const before=aggregate();
assert.deepEqual(before,[{category:'gifts',detail:'fixture-gift',total:1},{category:'interactions',detail:'comment',total:1},{category:'interactions',detail:'heart',total:5},{category:'interactions',detail:'👏',total:1}]);
db.exec('DELETE FROM live_interactions');
assert.deepEqual(aggregate(),before,'raw row deletion preserves totals');
console.log('PASS: cumulative activity survives raw cleanup; duplicate ID ignored while retained');
// Demonstrate a known retention gap rather than claiming permanent deduplication.
put.run('a','roomA','guest','reaction','❤️ × 5',5);
assert.equal(db.prepare("SELECT heart_count FROM private_lives WHERE room='roomA'").get().heart_count,10);
console.log('GAP: old ID can be reused once raw event is deleted; durable dedup required');
const match=source.match(/async function liveSessionActivity\(db, account, input, time\) \{[\s\S]*?\n\}(?=\n__name\(liveSessionActivity)/);
assert(match,'actual worker handler missing');
const share=source.match(/async function recordLiveSharing\(db, room, account, detail, time\) \{[\s\S]*?\n\}(?=\n__name\(recordLiveSharing)/);
assert(share);
const ctx=vm.createContext({json:(body,status=200)=>({status,body}),liveRoom:/^room[A-Z]$/,contactPairView:(table,v,p)=>`EXISTS (SELECT 1 FROM ${table} WHERE viewer_id=${v} AND peer_id=${p})`});
vm.runInContext(share[0]+'\n'+match[0],ctx);
const d1={prepare(sql){const stmt=db.prepare(sql);return {bind(...args){const params={};for(let i=0;i<args.length;i++)params[String(i+1)]=args[i];const numbered=/\?\d/.test(sql);const bindings=numbered?[params]:args;return {first:async()=>stmt.get(...bindings),all:async()=>({results:stmt.all(...bindings)}),run:async()=>({meta:stmt.run(...bindings)})}}}}};
async function main(){
const get=(account,category='interactions',room='roomA')=>ctx.liveSessionActivity(d1,account,{action:'session-activity',room,category},10);
assert.equal((await get('otherhost')).status,404);
assert.equal((await get('blocked')).status,404);
assert.equal((await get('revoked')).status,404);
assert.equal((await get('outsider')).status,404);
let guest=await get('guest');assert.equal(guest.status,200);assert(guest.body.entries.every(x=>x.detail!=='comment'));
assert.equal((await get('host')).body.entries.length,3);
db.exec("UPDATE private_lives SET ended=1 WHERE room='roomA'");
assert.equal((await get('guest')).status,404);
assert.equal((await get('host')).body.ended,true);
assert.equal((await get('host','gifts')).body.entries.length,1);
assert.equal((await ctx.liveSessionActivity(d1,'host',{action:'session-share',room:'roomA'},10)).status,403);
for(let i=0;i<151;i++)db.prepare("INSERT INTO live_session_activity VALUES('roomA',?,'sharing','live-link',1,?)").run('synthetic'+i,i);
assert.equal((await get('host','sharing')).body.entries.length,150);
assert.equal(db.prepare("SELECT SUM(total) n FROM live_session_activity WHERE room='roomA' AND category='sharing'").get().n,151);
console.log('PASS: host ownership, guest self-only, blocked/revoked/outsider denial, ended access, share closed');
console.log('GAP: 150-row activity list truncates the full total, dedicated aggregate needed');
}
main().catch(e=>{console.error(e);process.exitCode=1});
