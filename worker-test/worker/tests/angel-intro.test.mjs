import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {injectAngelIntro} from '../angel-intro-build.mjs';
const html='<!doctype html><html><head></head><body class="app"><main id="actual-home">Accueil réel</main><script>window.appLoaded=true;</script></body></html>';
const result=injectAngelIntro(html);
const code=result.match(/<script id="angel-intro-launch">([\s\S]*?)<\/script>/)[1];
test('injection unique avant le vrai contenu, ressources locales intégrées',()=>{
 assert.ok(result.indexOf('angel-intro-launch')<result.indexOf('actual-home'));
 assert.ok(result.includes('<main id="actual-home">Accueil réel</main>'));
 assert.equal(injectAngelIntro(result),result);
 assert.equal((code.match(/data:image\/webp;base64,/g)||[]).length,10);
 assert.doesNotThrow(()=>new vm.Script(code));
 assert.throws(()=>injectAngelIntro('<html/>'),/body/);
});
async function harness({reduced=false,fail=false}={}){
 const frame=[],timers=new Map(),listeners=new Map(),button={},draws=[];
 let serial=0,removed=false;
 const grad={addColorStop(){}}, ctx=new Proxy({createLinearGradient:()=>grad,createRadialGradient:()=>grad,drawImage(img){draws.push(img.src)}},{get:(t,k)=>k in t?t[k]:()=>{}});
 const canvas={getContext:()=>ctx};
 const shadow={querySelector:n=>n==='canvas'?canvas:{addEventListener:(k,f)=>button[k]=f}};
 const host={style:{},attachShadow:()=>shadow,remove:()=>{removed=true}};
 const document={body:{append(){}},createElement:()=>host,addEventListener:(k,f)=>listeners.set(k,f),removeEventListener:k=>listeners.delete(k),hidden:false};
 class Image{set src(s){this._src=s;queueMicrotask(()=>fail?this.onerror():this.onload())}get src(){return this._src}}
 const window={devicePixelRatio:1,matchMedia:()=>({matches:reduced})};
 const context={window,document,Image,performance:{now:()=>0},requestAnimationFrame:f=>(frame.push(f),++serial),cancelAnimationFrame(){},setTimeout:(f,ms)=>(timers.set(++serial,{f,ms}),serial),clearTimeout:id=>timers.delete(id)};
 vm.runInNewContext(code,context);
 await new Promise(r=>setImmediate(r));
 return {frame,timers,draws,button,window,document,listeners,isRemoved:()=>removed,step(t){let f=frame.shift();if(f)f(t)},finishTimers(){for(const {f} of [...timers.values()])f()}};
}
test('séquence normale: animation, étoile finale puis disparition',async()=>{
 const h=await harness();h.step(300);h.step(900);h.step(2200);const count=h.draws.length;h.step(2600);assert.ok(h.draws.length>count);h.step(3000);
 h.finishTimers();assert.ok(h.isRemoved());assert.equal(h.listeners.size,0);
});
test('passer et retour app en arrière-plan',async()=>{
 const h=await harness();h.button.click();assert.ok(h.isRemoved());const q=await harness();q.document.hidden=true;q.listeners.get('visibilitychange')();assert.ok(q.isRemoved());
});
test('accessibilité et échec de chargement ne bloquent jamais l’application',async()=>{
 const h=await harness({reduced:true});h.step(850);assert.ok(h.isRemoved());
 const q=await harness({fail:true});assert.ok(q.isRemoved());
});
