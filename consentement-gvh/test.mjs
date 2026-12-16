import assert from 'node:assert/strict';
import {createConsentPreview,registerConsentPreview} from './consentement.mjs';
const first=createConsentPreview(),second=createConsentPreview();
assert.equal(first.accepted,false);
assert.equal(first.allowTrainingCollection,false);
assert.equal(first.choose('true'),false);
assert.equal(first.choose(true),true);
assert.equal(first.allowTrainingCollection,false);
assert.equal(second.accepted,false);
assert.equal(first.choose(false),false);
assert.equal(first.choose(true),true);
first.reset();
assert.equal(first.accepted,false);
class Element{
 constructor(tag){this.tag=tag;this.children=[];this.events={};this.attrs={};}
 append(...nodes){this.children.push(...nodes);}
 setAttribute(k,v){this.attrs[k]=v;}
 addEventListener(k,f){this.events[k]=f;}
 attachShadow(){return this.shadowRoot=new Element('shadow');}
}
let Registered;
const env={document:{createElement:t=>new Element(t)},HTMLElement:Element,customElements:{get:()=>Registered,define:(_n,c)=>{Registered=c;}}};
registerConsentPreview(env);
const widget=new Registered();widget.connectedCallback();
const find=(node,fn)=>fn(node)?node:node.children.map(c=>find(c,fn)).find(Boolean);
const check=find(widget.shadowRoot,n=>n.tag==='input'),status=find(widget.shadowRoot,n=>n.attrs.role==='status');
assert.equal(check.checked,false);
assert.match(status.textContent,/non autorisée/);
check.checked=true;check.events.change();assert.equal(widget.preference.accepted,true);assert.match(status.textContent,/souhaitée/);assert.equal(widget.preference.allowTrainingCollection,false);
check.checked=false;check.events.change();assert.equal(widget.preference.accepted,false);assert.match(status.textContent,/non autorisée/);
check.checked=true;check.events.change();widget.disconnectedCallback();widget.connectedCallback();assert.equal(check.checked,false);
console.log('PASS: no opt-in by default, strict boolean, independent widgets, immediate revocation, reset, collection disabled even if checked.');
