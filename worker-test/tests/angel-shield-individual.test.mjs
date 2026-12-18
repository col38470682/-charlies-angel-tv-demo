import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import vm from 'node:vm';
import {createIndividualShield} from '../angel-shield-live-client.mjs';
const source=readFileSync(new URL('../worker/live.mjs',import.meta.url),'utf8');
const helper=source.slice(source.indexOf('async function liveShieldAllowedIdentities('),source.indexOf('async function live(request, env, url)'));
const {liveShieldAllowedIdentities,liveShieldRegisterIdentity}=vm.runInNewContext(helper+'\n({liveShieldAllowedIdentities,liveShieldRegisterIdentity})');
function fixture(){
 const db=new DatabaseSync(':memory:');
 db.exec(`CREATE TABLE direct_message_options(account_id TEXT,peer_id TEXT,blocked INTEGER NOT NULL,PRIMARY KEY(account_id,peer_id));
 CREATE TABLE account_pages(id TEXT PRIMARY KEY,owner_id TEXT NOT NULL,actor_id TEXT UNIQUE NOT NULL);
 CREATE TABLE private_lives(room TEXT,host_id TEXT,interaction_options TEXT,public_capacity INTEGER,started INTEGER,ended INTEGER,expires_at INTEGER);`);
 for(const f of ['0070_angel_shield_policy.sql','0072_angel_shield_individual.sql'])db.exec(readFileSync(new URL('../drizzle/'+f,import.meta.url),'utf8'));
 const d1={prepare(sql){return {bind(...args){return {async all(){return {results:db.prepare(sql).all(Object.fromEntries(args.map((a,i)=>['?'+(i+1),a]))) };},async run(){return db.prepare(sql).run(...args);}};}};}};
 return {db,d1};
}
test('individual policy is directional, preserves third-party access, respects visibility toggle',async()=>{
 const {db,d1}=fixture();
 const now=Date.now();
 db.prepare('INSERT INTO private_lives VALUES(?,?,?,?,?,?,?)').run('room','host','{}',10,1,0,now+60000);
 for(const person of ['publisher','blocked','guest','host'])await liveShieldRegisterIdentity(d1,'room',person,person,'',now);
 db.exec("INSERT INTO direct_message_options(account_id,peer_id,blocked) VALUES('publisher','blocked',1)");
 let allowed=await liveShieldAllowedIdentities(d1,'room','publisher',now);
 assert.deepEqual([...allowed].sort(),['guest','host','publisher']);
 assert.ok((await liveShieldAllowedIdentities(d1,'room','blocked',now)).includes('publisher'));
 db.exec("UPDATE direct_message_options SET shield_live_visible=1");
 assert.ok((await liveShieldAllowedIdentities(d1,'room','publisher',now)).includes('blocked'));
 db.exec("UPDATE private_lives SET ended=1");
 assert.equal((await liveShieldAllowedIdentities(d1,'room','publisher',now)).length,0);
 db.close();
});
test('publisher defaults to deny, only permits known eligible peers and denies on errors',async()=>{
 const calls=[];
 const room={localParticipant:{setTrackSubscriptionPermissions(...args){calls.push(args);}},remoteParticipants:new Map([['1',{identity:'guest'}],['2',{identity:'blocked'}]]),on(){},off(){}};
 let fail=false;
 const shield=createIndividualShield({room,fetchAllowed:async()=>{if(fail)throw Error('offline');return ['guest','unknown'];},intervalMs:60000});
 await shield.start();
 assert.deepEqual(calls[0],[false,[]]);
 assert.deepEqual(calls.at(-1),[false,[{participantIdentity:'guest',allowAll:true}]]);
 fail=true;
 await shield.refresh();
 assert.deepEqual(calls.at(-1),[false,[]]);
 await shield.stop();
});
