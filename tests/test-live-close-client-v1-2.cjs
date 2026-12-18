const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const path=require('node:path');
const src=fs.readFileSync(path.join(fs.existsSync(__dirname+'/../patches/live-close-client-v1-2.js')?__dirname+'/../patches':__dirname,'live-close-client-v1-2.js'),'utf8');
const room='tv-'+'a'.repeat(32);
const elements=new Map(),storage=new Map(),listeners=new Map(),requests=[],events=[];
let confirmation=false,answer='network',stops=0,rendered=0,reportCount=0;
function el(){
 const children=new Map(),handlers=new Map();
 return {id:'',dataset:{},open:false,textContent:'',setAttribute(){},querySelector(q){if(!children.has(q))children.set(q,el());return children.get(q)},after(n){children.set('[data-angel-close-state]',n)},addEventListener(n,fn){handlers.set(n,fn)},showModal(){this.open=true},close(){this.open=false;handlers.get('close')?.()}};
}
const document={getElementById:id=>elements.get(id)||null,createElement:el,body:{append(d){elements.set(d.id,d)}}};
const ctx=vm.createContext({document,window:{addEventListener(n,f){listeners.set(n,f)}},sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},setTimeout:()=>1,clearTimeout(){},AbortController,fetch:async(url,opts)=>{requests.push(JSON.parse(opts.body));if(answer==='network')throw Error('offline');return {ok:true,json:async()=>({serverEnded:true,state:answer})}},broadcast:{code:room},state:{page:'live'},studioDockMode:true,confirmHostedLiveExit:async()=>confirmation,stopLive:async(reason)=>{assert.equal(reason,'angel-secure-local');stops++;ctx.broadcast.code=''},render:()=>{rendered++},openLiveSessionActivity:(_tab,id)=>{assert.equal(id,room);reportCount++;const d=el();d.id='live-session-activity-dialog';document.body.append(d);d.showModal()},reportStudioDock:event=>events.push(event),announce:event=>events.push(event)});
vm.runInContext(src,ctx);
(async()=>{
 await ctx.angelFinishHostedLive(null);
 assert.equal(stops,0);assert.equal(requests.length,0);assert.equal(ctx.angelReadPending(),null);
 confirmation=true;await ctx.angelFinishHostedLive(null);
 assert.equal(stops,1);assert.equal(rendered,1);assert.equal(requests[0].action,'close');assert(ctx.angelReadPending());assert.equal(reportCount,0);
 const progress=document.getElementById('angel-live-close-progress');assert(progress.open);assert.match(progress.querySelector('[role=status]').textContent,/Connexion interrompue/);
 answer='verifying';await ctx.angelRetryClose();
 assert.equal(requests[1].action,'close');assert.equal(reportCount,1);assert(!progress.open);assert(ctx.angelReadPending().sent);
 answer='closed';await ctx.angelRetryClose();
 assert.equal(requests[2].action,'status');assert.equal(ctx.angelReadPending(),null);assert.equal(reportCount,1);
 const d=document.getElementById('live-session-activity-dialog');assert.equal(d.dataset.angelCloseRoom,room);d.close();assert.deepEqual(events,['studio-dock-closed']);
 assert(listeners.has('online')&&listeners.has('pageshow'));
 console.log('PASS: cancel leaves live untouched; confirmation stops once, retains pending on network failure, retry closes, opens one report, final acknowledgement clears pending, Studio close notification, online/pageshow hooks.');
})().catch(e=>{console.error(e);process.exitCode=1});
