async function angelRecordingRequest(action,room,fields={}){
 const response=await fetch('/api/live?angel-multi-recording=1',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,room,...fields}),cache:'no-store'});
 const result=await response.json();if(!response.ok)throw Error(result.error||'Autorisation indisponible.');return result;
}
function angelRecordingSourceLabel(s){return s==='program'?'Programme public':'Caméra '+s.slice(3)}
function angelOpenRecordingPolicy(){
 const room=broadcast.code,owner=broadcast.role==='host';
 if(!room||broadcast.callMode||broadcast.monitor||document.getElementById('angel-recording-policy'))return;
 const d=document.createElement('dialog');d.id='angel-recording-policy';d.setAttribute('aria-labelledby','angel-recording-title');
 d.innerHTML='<form method="dialog"><button class="pill">Fermer</button></form><h2 id="angel-recording-title">Autorisations d’enregistrement</h2><p class="muted">Préparation des droits uniquement. Aucun enregistrement ni stockage n’est actif pour cette version.</p><div data-recording-target></div><div data-recording-config></div><p data-recording-message role="status"></p><button type="button" class="pill" data-recording-reload>Actualiser</button>';
 document.body.append(d);d.addEventListener('close',()=>d.remove(),{once:true});d.showModal();
 const targetBox=d.querySelector('[data-recording-target]'),configBox=d.querySelector('[data-recording-config]'),status=d.querySelector('[data-recording-message]');
 let target=null,seq=0,busy=false;
 const current=()=>d.open&&broadcast.code===room&&!broadcast.callMode;
 const msg=(text)=>status.textContent=text;
 const fail=e=>{msg(e.message||'Commande indisponible.');};
 const stateText={pending:'En attente d’acceptation',accepted:'Acceptée — capture non activée',declined:'Refusée',revoked:'Révoquée',ended:'Live terminé'};
 const control=(label,fn)=>{const b=document.createElement('button');b.type='button';b.className='pill';b.textContent=label;b.onclick=fn;return b};
 async function mutate(action,fields){
   if(busy||!current())return;busy=true;
   try{await angelRecordingRequest(action,room,fields);if(current()){msg('Modification enregistrée.');await loadPolicy()}}catch(e){if(current())fail(e)}finally{busy=false}
 }
 async function loadPolicy(){
   const attempt=++seq;configBox.textContent='Chargement…';
   try{
    const data=await angelRecordingRequest('policy',room,target?{target}:{});
    if(!current()||attempt!==seq)return;
    const grant=data.grant;configBox.replaceChildren();
    const caption=document.createElement('p');caption.textContent=grant?'État : '+stateText[grant.state]:'Aucun droit d’enregistrement accordé.';configBox.append(caption);
    if(!data.owner){
      if(grant){
        const p=document.createElement('p');p.textContent='Sources demandées : '+grant.sources.map(angelRecordingSourceLabel).join(', ')+'. Audio commun : '+(grant.audio?'oui':'non')+'. Conservation : '+grant.retentionDays+' j. Téléchargement : '+(grant.download?'oui':'non')+'. Partage : '+(grant.share?'oui':'non')+'.';configBox.append(p);
        if(grant.state==='pending'){configBox.append(control('Accepter les droits',()=>void mutate('accept',{revision:grant.revision})),control('Refuser',()=>void mutate('decline',{revision:grant.revision})))}
        const available=document.createElement('p');available.textContent='Sources actuellement accessibles : '+data.allowedSources.map(angelRecordingSourceLabel).join(', ');configBox.append(available);
      }
      return;
    }
    if(!target)return;
    const form=document.createElement('form');form.innerHTML='<fieldset><legend>Sources accessibles à cette personne</legend><div data-source-list></div></fieldset><label>Mode<select name="mode"><option value="personal">Vue personnelle</option><option value="program">Programme public</option><option value="selected">Caméras sélectionnées</option><option value="separate">Rushes multicaméra séparés</option></select></label><label><input type="checkbox" name="audio"> Piste audio commune autorisée</label><label><input type="checkbox" name="download"> Téléchargement autorisé</label><label><input type="checkbox" name="share"> Partage autorisé</label><label>Conservation prévue<select name="retention"><option value="1">24 heures</option><option value="7">7 jours</option><option value="30">30 jours</option><option value="90">90 jours</option></select></label><button class="solid" type="submit">Accorder les droits</button>';
    const listing=form.querySelector('[data-source-list]'),initial=grant?.sources||[];
    for(const source of ['program','cam1','cam2','cam3','cam4']){
      const label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.name='source';check.value=source;check.disabled=!data.allowedSources.includes(source);check.checked=!check.disabled&&initial.includes(source);label.append(check,document.createTextNode(' '+angelRecordingSourceLabel(source)+(check.disabled?' — indisponible':'')));listing.append(label);
    }
    form.elements.mode.value=grant?.mode||'personal';form.elements.audio.checked=Boolean(grant?.audio);form.elements.download.checked=Boolean(grant?.download);form.elements.share.checked=Boolean(grant?.share);form.elements.retention.value=String(grant?.retentionDays||7);
    form.onsubmit=e=>{e.preventDefault();const sources=Array.from(form.querySelectorAll('input[name=source]:checked:not(:disabled)')).map(c=>c.value);if(!sources.length){msg('Choisis une source autorisée.');return}void mutate('grant',{target,revision:grant?.revision||0,sources,mode:form.elements.mode.value,audio:form.elements.audio.checked,download:form.elements.download.checked,share:form.elements.share.checked,retentionDays:Number(form.elements.retention.value)})};
    configBox.append(form);
    if(grant&&['pending','accepted','declined'].includes(grant.state))configBox.append(control('Révoquer les droits',()=>void mutate('revoke',{target,revision:grant.revision})));
    if(grant?.state==='pending'&&targetBox.querySelector('select')?.selectedIndex===0)configBox.append(control('Accepter mes droits',()=>void mutate('accept',{revision:grant.revision})));
    if(targetBox.querySelector('select')?.selectedIndex===0){const note=document.createElement('p');note.textContent='Rushes séparés : caméras synchronisées et piste audio commune indépendante des micros de chaque caméra. Le montage final destiné aux étudiants reste indépendant des rushes. Capture, montage et suppression à venir.';configBox.append(note)}
   }catch(e){if(current()&&attempt===seq){configBox.replaceChildren();fail(e)}}
 }
 async function refresh(){
   if(!current())return;
   if(!owner){await loadPolicy();return}
   try{const data=await angelRecordingRequest('list',room);if(!current())return;
    const select=document.createElement('select');select.setAttribute('aria-label','Choisir une personne');
    for(const p of data.participants){const opt=document.createElement('option');opt.value=p.account;opt.textContent=p.name;select.append(opt)}
    if(target&&data.participants.some(p=>p.account===target))select.value=target;
    target=select.value;select.onchange=()=>{if(busy){select.value=target;return}target=select.value;void loadPolicy()};
    targetBox.replaceChildren(select);await loadPolicy();
   }catch(e){if(current())fail(e)}
 }
 d.querySelector('[data-recording-reload]').onclick=()=>{if(!busy)void refresh()};
 void refresh();
}
$('screen').addEventListener('click',e=>{if(e.target.closest('[data-recording-policy]'))angelOpenRecordingPolicy()});
