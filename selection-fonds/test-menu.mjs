import assert from 'node:assert/strict';
import {monterArrierePlans,CATALOGUE} from './backgrounds.mjs';
class Node {
 constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.style={};this._value='';this.checked=false;this.hidden=false;this.disabled=false;}
 append(...items){this.children.push(...items);}
 setAttribute(k,v){this.attrs[k]=v;}
 replaceChildren(...items){this.children=items;this._value=items[0]?.value||'';}
 get value(){return String(this._value)} set value(v){this._value=v}
 click(){if(!this.disabled)this.onclick?.();}
 get text(){return [this.textContent||'',...this.children.map(c=>typeof c==='string'?c:c.text)].join('')}
}
globalThis.document={createElement:t=>new Node(t)};
globalThis.Image=class {constructor(){this.naturalWidth=800;this.naturalHeight=600;}async decode(){}};
globalThis.Option=class extends Node {constructor(text,value){super('option');this.textContent=text;this.value=value;}};
globalThis.fetch=async()=>({ok:true,json:async()=>({rows:[{c:'ht',n:'Haïti',e:'Haiti',f:'wYWJj'},{c:'fr',n:'France',e:'France',f:'wYWJj'}]})});
function setup(initial=null,fail=false){
 const host=new Node('host'),calls=[];let finished=0,attempts=0;
 const menu=monterArrierePlans(host,{initial,choose:async v=>{attempts++;if(fail)throw Error('Refus du moteur');calls.push(v);},finish:()=>finished++});
 const get=(predicate)=>{const stack=[host];while(stack.length){const n=stack.shift();if(predicate(n))return n;stack.push(...n.children.filter(c=>typeof c!=='string'));}throw Error('element missing');};
 const button=name=>get(n=>n.tag==='button'&&n.text===name);
 const input=type=>get(n=>n.tag==='input'&&n.type===type);
 return {calls,menu,button,input,get,finished:()=>finished,attempts:()=>attempts};
}
const idle=()=>new Promise(r=>setImmediate(r));
const initial={kind:'color',id:'bleu',color:'#283e6b'};
for(const [label,id] of [...CATALOGUE.map(c=>[c.name,c.id]),['Fond flou','blur'],['Fond naturel',null],['Noir','noir'],['Bleu studio','bleu'],['Or','or']]){
  const t=setup(initial);t.button(label).click();
  assert.equal(t.calls.length,0,label+' must remain pending');
  assert.equal(t.menu.getApplied(),initial);
  t.button('Appliquer').click();await idle();
  assert.equal(t.calls.length,1);assert.equal(t.calls[0]?.id??null,id);
  assert.equal(t.finished(),1);
}
{
 const t=setup(initial);t.button('Ma galerie').click();const file=t.input('file');
 const photo=new Blob(['x'],{type:'image/jpeg'});photo.name='photo.jpg';file.files=[photo];file.onchange();
 assert.equal(t.calls.length,0);t.button('Appliquer').click();await idle();assert.equal(t.calls[0].id,'galerie');
}
{
 const t=setup(initial);t.button('Drapeau de pays').click();await idle();
 const select=t.get(n=>n.tag==='select');select.value='fr';select.onchange();
 assert.equal(t.calls.length,0);t.button('Appliquer').click();await idle();assert.equal(t.calls[0].country,'fr');
}
{
 const t=setup(initial);t.button('Plateau TV').click();const zoom=t.input('range');zoom.value='92';zoom.oninput();const title=t.input('text');title.value='Journal du soir';
 assert.equal(t.calls.length,0);t.button('Appliquer').click();await idle();assert.equal(t.calls[0].zoom,.92);assert.equal(t.calls[0].title,'Journal du soir');
}
{
 const t=setup(initial);t.button('Plateau TV').click();t.input('range').value='92';t.button('Fond flou').click();t.button('Plateau TV').click();assert.equal(t.input('range').value,'92');t.button('Annuler').click();await idle();assert.equal(t.calls.length,0);assert.equal(t.menu.getApplied(),initial);assert.equal(t.finished(),1);
}
{
 const t=setup(initial,true);t.button('Fond flou').click();t.button('Appliquer').click();await idle();assert.equal(t.attempts(),1);assert.equal(t.calls.length,0);assert.equal(t.finished(),0);assert.equal(t.menu.getApplied(),initial);assert.equal(t.button('Appliquer').disabled,false);
}
{
 const t=setup(initial);t.button('Drapeau de pays').click();t.button('Noir').click();await idle();assert.equal(t.calls.length,0);t.button('Appliquer').click();await idle();assert.equal(t.calls[0].id,'noir');
}
console.log('PASS: all 6 catalogue backgrounds, natural, blur, colors, gallery, country, studio settings, cancel, async race, retry.');
