import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../worker/live.mjs',import.meta.url),'utf8');
const helper=source.slice(source.indexOf('function liveShieldAccessSql('),source.indexOf('async function reserveLiveAdmission'));
const {liveShieldDenied}=vm.runInNewContext(helper+'\n({liveShieldDenied})');
function fixture(){
 const db=new DatabaseSync(':memory:');
 db.exec(`CREATE TABLE direct_message_options(account_id TEXT,peer_id TEXT,blocked INTEGER NOT NULL,PRIMARY KEY(account_id,peer_id));
 CREATE TABLE account_pages(id TEXT PRIMARY KEY,owner_id TEXT NOT NULL,actor_id TEXT UNIQUE NOT NULL);
 CREATE TABLE private_lives(room TEXT,host_id TEXT,interaction_options TEXT,public_capacity INTEGER);`);
 db.exec(readFileSync(new URL('../drizzle/0070_angel_shield_policy.sql',import.meta.url),'utf8'));
 db.exec(`INSERT INTO account_pages VALUES('page','blocked','page-actor'),('hostpage','host','host-actor');
 INSERT INTO angel_shield_verified_devices(owner_id,device_key,verified_at) VALUES('blocked','device',unixepoch());
 INSERT INTO direct_message_options(account_id,peer_id,blocked) VALUES('host','blocked',1);
 INSERT INTO private_lives VALUES('live','host','{}',100),('other','other-host','{}',100),('page-live','host-actor','{}',100),('call','host','{"call":{}}',NULL),('fake-call','host','{"call":{}}',100);`);
 const adapter={prepare(sql){return {bind(...args){return {first(){return db.prepare(sql).get(Object.fromEntries(args.map((a,i)=>['?'+(i+1),a])));}};}};}};
 return {db,denied:(room,account,device='')=>liveShieldDenied(adapter,room,account,device)};
}
test('direct live denies blocked account and associated pages, including host page',async()=>{
 const {db,denied}=fixture();
 try{
 assert.equal(await denied('live','blocked'),true);
 assert.equal(await denied('live','page-actor'),true);
 db.exec("INSERT INTO account_pages VALUES('newpage','blocked','new-page-actor')");
 assert.equal(await denied('live','new-page-actor'),true);
 assert.equal(await denied('page-live','blocked'),true);
 assert.equal(await denied('live','host'),false);
 }finally{db.close();}
});
test('new account on known installation restricted only for blocker and linked pages',async()=>{
 const {db,denied}=fixture();
 try{
 assert.equal(await denied('live','new-user','device'),true);
 assert.equal(await denied('page-live','new-user','device'),true);
 assert.equal(await denied('other','new-user','device'),false);
 assert.equal(await denied('live','new-user','other-device'),false);
 }finally{db.close();}
});
test('device restriction expires without removing account block',async()=>{
 const {db,denied}=fixture();
 try{
 db.exec('UPDATE angel_shield_device_restrictions SET created_at=unixepoch()-2592001, expires_at=unixepoch()-1');
 assert.equal(await denied('live','new-user','device'),false);
 assert.equal(await denied('live','blocked','device'),true);
 }finally{db.close();}
});
test('unblock removes restrictions; ordinary third-party room remains accessible',async()=>{
 const {db,denied}=fixture();
 try{
 assert.equal(await denied('other','blocked','device'),false);
 db.exec("UPDATE direct_message_options SET blocked=0 WHERE account_id='host' AND peer_id='blocked'");
 assert.equal(await denied('live','blocked','device'),false);
 assert.equal(await denied('live','new-user','device'),false);
 }finally{db.close();}
});
test('private calls preserve call rules; public room cannot claim call exemption; flag off',async()=>{
 const {db,denied}=fixture();
 try{
 assert.equal(await denied('call','blocked'),false);
 assert.equal(await denied('fake-call','blocked'),true);
 assert.equal(await denied('live','blocked',null),false);
 }finally{db.close();}
});
