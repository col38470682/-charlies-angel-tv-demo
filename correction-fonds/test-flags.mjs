import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const code=(await readFile(new URL('./country-effects.mjs',import.meta.url),'utf8')).replace('export function monterMasques','function monterMasques')+'\nthis.api={countrySettings,paintCountry,prepareCountry,screenMask};';
let t=0;
const row={c:'ht',n:'Haïti',e:'Haiti',f:'s<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480"></svg>',p:'M0 0L100 0L100 50Z',w:100,h:50};
const sandbox={fetch:async()=>({ok:true,json:async()=>({rows:[row]})}),Image:class{constructor(){this.naturalWidth=640;this.naturalHeight=480;}async decode(){}},Path2D:class{},Date:{now:()=>t},maskAPI:{},console};
vm.createContext(sandbox);vm.runInContext(code,sandbox);const {countrySettings,paintCountry,prepareCountry,screenMask}=sandbox.api;
const events=[];const ctx={globalAlpha:1,save(){},restore(){},translate(...a){events.push(['translate',...a]);},rotate(){},beginPath(){},ellipse(){},clip(){},rect(){},scale(){},drawImage(...a){events.push(['image',...a.slice(1)]);}};
const points=[];points[234]={x:.3,y:.5};points[454]={x:.7,y:.5};points[50]={x:.4,y:.6};points[280]={x:.6,y:.6};points[151]={x:.5,y:.3};
for(const facePlace of ['cheeks','left','right','forehead']){
 const s=countrySettings({id:'country',country:'ht',kind:'face',facePlace});await prepareCountry(s);events.length=0;assert.equal(paintCountry(ctx,points,{width:640,height:360},s),true);assert.equal(events.filter(x=>x[0]==='image').length,facePlace==='cheeks'?2:1);assert.equal(screenMask(s),false);
}
const flag=countrySettings({id:'country',country:'ht',kind:'flag',x:100,y:0,wave:true});await prepareCountry(flag);
events.length=0;t=0;paintCountry(ctx,null,{width:640,height:360},flag);const before=events.filter(x=>x[0]==='image').map(x=>x[6]);
events.length=0;t=1000;paintCountry(ctx,null,{width:640,height:360},flag);const after=events.filter(x=>x[0]==='image').map(x=>x[6]);assert.notDeepEqual(before,after);
const fixed={...flag,wave:false};events.length=0;t=0;paintCountry(ctx,null,{width:640,height:360},fixed);const fixedBefore=JSON.stringify(events);events.length=0;t=1000;paintCountry(ctx,null,{width:640,height:360},fixed);assert.equal(JSON.stringify(events),fixedBefore);
const map=countrySettings({id:'country',country:'ht',kind:'map',x:0,y:100});await prepareCountry(map);assert.equal(paintCountry(ctx,null,{width:640,height:360},map),true);
console.log('PASS: four face placements, fixed/waving flag, positioning and map.');
