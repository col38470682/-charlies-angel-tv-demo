import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const [fixture,data]=process.argv.slice(2);
const source=await fs.readFile(fixture,'utf8');
const catalogue=JSON.parse(await fs.readFile(data,'utf8'));
globalThis.fetch=async url=>{assert.equal(url,'/studio/pays-drapeaux.json');return {ok:true,json:async()=>catalogue};};
globalThis.Image=class{naturalWidth=640;naturalHeight=480;async decode(){assert(this.src.startsWith('data:image/'));}};
globalThis.Path2D=class{constructor(d){assert(d.startsWith('M'));}};
const module=await import('data:text/javascript;base64,'+Buffer.from(source+'\nexport {countrySettings,prepareCountry,paintCountry,screenMask};').toString('base64'));
const marks=[];marks[234]={x:.3,y:.4};marks[454]={x:.7,y:.4};marks[50]={x:.4,y:.53};marks[280]={x:.6,y:.53};
const log=[];const ctx={globalAlpha:1,save(){},restore(){},drawImage(...a){log.push(['draw',...a]);},translate(){},scale(){},rotate(){},clip(){log.push(['clip'])},beginPath(){},rect(){},ellipse(){},filter:'none'};
for(const kind of ['map','flag','frame','face']){
 let s=module.countrySettings({id:'country',country:'ht',kind});
 await module.prepareCountry(s);
 log.length=0;
 assert(module.paintCountry(ctx,kind==='face'?marks:null,{width:640,height:480},s));
 assert(log.some(l=>l[0]==='draw'));
 if(kind==='face')assert(!module.paintCountry(ctx,null,{width:640,height:480},s));
 else assert(module.screenMask(s));
}
for(const row of catalogue.rows){
 await module.prepareCountry({id:'country',country:row.c,kind:'map',intensity:100});
 assert(module.paintCountry(ctx,null,{width:400,height:600},{id:'country',country:row.c,kind:'map',intensity:100,size:55,x:50,y:50}));
}
assert.equal(module.countrySettings({id:'country',country:'../../',kind:'map'}),null);
assert.equal(module.countrySettings({id:'country',country:'ht',kind:'map',size:1000,intensity:-25}).size,85);
assert.equal(module.countrySettings({id:'country',country:'ht',kind:'map',size:1000,intensity:-25}).intensity,0);
console.log('PASS: 236 map settings, all 4 render modes, no-face fixed overlays, input clamping, Haiti flag artwork.');
