// Optional, draft preference only. This module has no transport, storage, camera or training access.
export function createConsentPreview(){
 let choice=false;
 return Object.freeze({
  get accepted(){return choice;},
  choose(value){choice=value===true;return choice;},
  reset(){choice=false;},
  // Fail closed until authenticated, versioned consent and a reviewed data policy exist.
  get allowTrainingCollection(){return false;}
 });
}
const heading='Participation volontaire à l’amélioration de GVH';
const explanation='Tes mouvements sont analysés sur ton appareil pour appliquer les effets. Cette utilisation normale est indépendante de ton choix ci-dessous.';
const label='J’accepte de participer à l’entraînement du suivi GVH avec mes mouvements.';
const notice='Aperçu de consentement : aucun mouvement n’est enregistré ni envoyé pour l’entraînement, même si tu coches cette case. Une autorisation détaillée sera demandée avant d’activer une future collecte.';
const guarantee='Tu gardes le même accès aux outils, que tu acceptes ou non. Décoche la case à tout moment. Ce choix de test reste sur cette page et est réinitialisé au rechargement.';
export function registerConsentPreview(env=globalThis){
 if(!env.customElements||!env.HTMLElement||env.customElements.get('catv-gvh-consent'))return;
 class ConsentElement extends env.HTMLElement{
  constructor(){
   super();
   this.preference=createConsentPreview();
   const shadow=this.attachShadow({mode:'open'});
   const make=(tag,text)=>{const node=env.document.createElement(tag);if(text)node.textContent=text;return node;};
   const style=make('style',`
    :host{display:block;margin:.65rem 0;color:inherit;font:inherit}
    .panel{border:1px solid #756a58;border-radius:.75rem;padding:.85rem;background:rgba(130,111,71,.09);display:grid;gap:.6rem;line-height:1.45}
    h3{font-size:1rem;color:inherit;line-height:1.25;margin:0;font-weight:700}
    p{font-size:.88rem;margin:0;color:inherit;opacity:.9}
    label{display:flex;align-items:flex-start;gap:.65rem;cursor:pointer;font-size:.95rem;font-weight:600;line-height:1.35}
    input{accent-color:#e3bd67;flex:0 0 auto;inline-size:1.25rem;block-size:1.25rem;margin:.12rem 0 0}
    input:focus-visible{outline:2px solid #e3bd67;outline-offset:3px}
    .status{font-size:.83rem;font-weight:600}
    .notice{border-top:1px solid #756a58;padding-top:.55rem}
   `);
   const panel=make('section');panel.className='panel';panel.setAttribute('aria-label','Consentement facultatif GVH');
   const title=make('h3',heading),desc=make('p',explanation);
   const field=make('label'),input=make('input');input.type='checkbox';input.checked=false;input.setAttribute('aria-describedby','gvh-info gvh-guarantee');
   field.append(input,make('span',label));
   const status=make('p');status.className='status';status.setAttribute('role','status');
   const note=make('p',notice);note.className='notice';note.id='gvh-info';
   const rights=make('p',guarantee);rights.id='gvh-guarantee';
   const render=()=>{input.checked=this.preference.accepted;status.textContent=input.checked?'Participation souhaitée (test).':'Participation non autorisée (test).';};
   input.addEventListener('change',()=>{this.preference.choose(input.checked);render();});
   this.resetConsent=()=>{this.preference.reset();render();};
   panel.append(title,desc,field,status,note,rights);shadow.append(style,panel);render();
  }
  connectedCallback(){this.resetConsent();}
  disconnectedCallback(){this.resetConsent();}
 }
 env.customElements.define('catv-gvh-consent',ConsentElement);
}
registerConsentPreview();
