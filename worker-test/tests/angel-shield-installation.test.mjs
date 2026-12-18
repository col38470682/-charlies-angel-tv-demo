import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {bindShieldInstallation,isInstallationRestricted} from '../angel-shield-installation.mjs';

function setup() {
  const db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE direct_message_options(account_id TEXT,peer_id TEXT,blocked INTEGER NOT NULL,PRIMARY KEY(account_id,peer_id));
    CREATE TABLE account_pages(id TEXT PRIMARY KEY,owner_id TEXT NOT NULL,actor_id TEXT UNIQUE NOT NULL);
    CREATE VIEW blocked_contact_pairs AS SELECT account_id viewer_id,peer_id FROM direct_message_options WHERE blocked=1;
    INSERT INTO account_pages VALUES('1','B','B1'),('2','B','B2'),('3','A','A1');`);
  for (const m of ['0069_angel_shield_linked_pages.sql','0070_angel_shield_policy.sql','0071_angel_shield_installations.sql']) db.exec(readFileSync(new URL('../drizzle/'+m,import.meta.url),'utf8'));
  const env = {ANGEL_SHIELD_INSTALLATION:'on',DB:{prepare(sql){return {bind(...args){return {first:async()=>db.prepare(sql).get(...args),run:async()=>db.prepare(sql).run(...args)}}}}}};
  return {db,env};
}
const now = Math.floor(Date.now()/1000);
const req = (cookie='')=>new Request('https://example.test/api/live',{headers:{Cookie:cookie}});
const pair = x=>x.cookie.split(';')[0];
test('feature flag off and non-API paths do not issue identity',async()=>{
  const {env}=setup();
  assert.deepEqual(await bindShieldInstallation(req(),{...env,ANGEL_SHIELD_INSTALLATION:'off'},'A',now),{});
  assert.deepEqual(await bindShieldInstallation(new Request('https://example.test/'),env,'A',now),{});
});
test('server issues secure random cookie, stores hash, rejects invented cookies',async()=>{
  const {db,env}=setup();
  const a=await bindShieldInstallation(req(),env,'B',now);
  assert.match(a.cookie,/Secure; HttpOnly; SameSite=Lax/);
  assert.notEqual(pair(a).split('=')[1],a.key);
  assert.equal(db.prepare('SELECT device_key FROM angel_shield_installations').get().device_key,a.key);
  assert.equal((await bindShieldInstallation(req(pair(a)),env,'B',now)).key,a.key);
  assert.notEqual((await bindShieldInstallation(req('__Host-angel-installation='+'a'.repeat(64)),env,'B',now)).key,'a'.repeat(64));
  assert.notEqual((await bindShieldInstallation(req(pair(a)+'; '+pair(a)),env,'B',now)).key,a.key);
});
test('new account on same installation remains restricted only by relevant blocker',async()=>{
  const {db,env}=setup();
  const a=await bindShieldInstallation(req(),env,'B',now);
  db.prepare('INSERT INTO direct_message_options(account_id,peer_id,blocked) VALUES(?,?,1)').run('A','B');
  const newcomer=await bindShieldInstallation(req(pair(a)),env,'C',now);
  assert.equal(newcomer.key,a.key);
  assert.equal(await isInstallationRestricted(env,'A',newcomer.key,now),true);
  assert.equal(await isInstallationRestricted(env,'D',newcomer.key,now),false);
  db.prepare('UPDATE angel_shield_verified_devices SET revoked_at=? WHERE owner_id=? AND device_key=?').run(now,'C',a.key);
  assert.equal((await bindShieldInstallation(req(pair(a)),env,'C',now)).key,a.key);
  assert.equal(await isInstallationRestricted(env,'A',a.key,now+2592001),false);
  db.prepare('UPDATE direct_message_options SET blocked=0 WHERE account_id=? AND peer_id=?').run('A','B');
  assert.equal(await isInstallationRestricted(env,'A',a.key,now),false);
});
test('renewal keeps same identity without extending a restriction',async()=>{
  const {db,env}=setup();
  const a=await bindShieldInstallation(req(),env,'B',now);
  db.prepare('INSERT INTO direct_message_options(account_id,peer_id,blocked) VALUES(?,?,1)').run('A','B');
  const b=await bindShieldInstallation(req(pair(a)),env,'B',now+46*86400);
  assert.equal(b.key,a.key);
  assert.equal(pair(b),pair(a));
  assert.equal(await isInstallationRestricted(env,'A',a.key,now+46*86400),false);
  assert.equal(db.prepare('SELECT expires_at FROM angel_shield_installations').get().expires_at,now+136*86400);
});
