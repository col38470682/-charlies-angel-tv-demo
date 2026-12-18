function angelReportValue(value){return value===null||value===undefined?'Indisponible':Number(value).toLocaleString('fr-FR')}
function angelReportDuration(ms){if(ms===null||ms===undefined)return 'Indisponible';const sec=Math.floor(ms/1000);return Math.floor(sec/3600)+' h '+Math.floor(sec%3600/60)+' min '+sec%60+' s'}
function angelReportDate(ms){return ms===null||ms===undefined?'Date non enregistrée':new Date(ms).toLocaleString('fr-FR')}
async function angelReportRequest(action,params={}){
 const res=await fetch('/api/live?angel-live-report=1',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...params}),cache:'no-store'});
 const data=await res.json();if(!res.ok)throw Error(data.error||'Bilan indisponible.');return data;
}
function angelOpenLiveReport(initialRoom){
 if(document.getElementById('live-session-activity-dialog')?.open)return;
 const d=document.createElement('dialog');d.id='live-session-activity-dialog';d.className='angel-live-report-v13';d.setAttribute('aria-labelledby','angel-report-title');
 d.innerHTML='<form method="dialog"><button class="pill">Fermer</button></form><h2 id="angel-report-title">Bilan du Live</h2><div class="live-controls"><button class="pill" type="button" data-report-history>Historique</button><button class="pill" type="button" data-report-refresh>Actualiser</button></div><div data-report-content aria-live="polite"></div>';
 document.body.append(d);d.addEventListener('close',()=>d.remove(),{once:true});d.showModal();
 const content=d.querySelector('[data-report-content]');let currentRoom=initialRoom||null,seq=0,mode='report',lastCursor=null;
 const cell=(label,value)=>'<div class="angel-report-metric"><span>'+escapeHTML(label)+'</span><strong>'+escapeHTML(value)+'</strong></div>';
 const shareText=r=>['Charlie’s Angel TV — Bilan du Live','Durée enregistrée : '+angelReportDuration(r.durationMs),'Spectateurs uniques (observés) : '+angelReportValue(r.uniqueViewers),'Pic de présence estimé : '+angelReportValue(r.peakViewers),'Réactions : '+angelReportValue(r.reactions),'Commentaires : '+angelReportValue(r.comments),'Partages enregistrés : '+angelReportValue(r.shares),'Nouveaux abonnés observés : '+angelReportValue(r.newFollowers)].join('\n');
 function showError(e){content.textContent=e.message||'Bilan indisponible.'}
 async function loadReport(room=currentRoom){
   mode='report';const attempt=++seq;content.textContent='Chargement…';
   try{
    const r=await angelReportRequest('report',room?{room}:{});if(!d.open||attempt!==seq)return;
    if(r.empty){content.textContent='Aucun Live terminé.';return;}
    currentRoom=r.room;
    content.innerHTML='<p class="muted">'+escapeHTML(angelReportDate(r.startedAt))+'</p>'+
      '<p role="status">'+escapeHTML(r.closure==='closed'?'Fin confirmée':r.closure==='unknown'?'Fermeture historique non vérifiée':'Bilan provisoire — fermeture des flux en vérification')+'</p>'+
      '<div class="angel-report-grid">'+cell('Durée enregistrée',angelReportDuration(r.durationMs))+cell('Spectateurs uniques observés',angelReportValue(r.uniqueViewers))+cell('Pic de présence estimé',angelReportValue(r.peakViewers))+cell('Réactions',angelReportValue(r.reactions))+cell('Commentaires',angelReportValue(r.comments))+cell('Partages enregistrés',angelReportValue(r.shares))+cell('Nouveaux abonnés observés',angelReportValue(r.newFollowers))+cell('Cadeaux enregistrés',angelReportValue(r.gifts))+cell('Jetons de test débités',angelReportValue(r.testTokens))+cell('Revenus réels validés','Indisponibles')+'</div>'+
      '<p class="muted">L’audience repose sur les présences déclarées par les lecteurs et renouvelées ; le pic est estimé sur 45 secondes. Les abonnements sont des confirmations observées pendant la présence, sans preuve de causalité. Les jetons de test ne sont pas des revenus.</p>'+
      '<h3>Intégrité et restrictions</h3><p>Statut des sanctions du créateur : indisponible. Les signalements ne sont pas des sanctions.</p>'+
      '<div class="live-controls"><button type="button" class="solid" data-share-report '+(r.closure==='closing'||r.closure==='verifying'?'disabled':'')+'>Partager le résumé</button><button type="button" class="pill" data-report-details>Détail des interactions</button></div><p role="status" data-share-result></p>';
    content.querySelector('[data-share-report]').onclick=async()=>{
     const msg=shareText(r),status=content.querySelector('[data-share-result]');
     try{if(navigator.share){await navigator.share({title:'Bilan du Live',text:msg});status.textContent='Résumé partagé.'}else if(navigator.clipboard){await navigator.clipboard.writeText(msg);status.textContent='Résumé copié.'}else{const t=document.createElement('textarea');t.readOnly=true;t.value=msg;status.replaceChildren(t);t.select()}}catch(e){if(e.name!=='AbortError')status.textContent='Partage indisponible.'}
    };
    content.querySelector('[data-report-details]').onclick=()=>{const b=content.querySelector('[data-report-details]');const old=content.querySelector('[data-report-breakdown]');if(old){old.remove();b.textContent='Détail des interactions';return}const sub=document.createElement('p');sub.dataset.reportBreakdown='';sub.textContent='Cœurs : '+angelReportValue(r.hearts)+' · Autres réactions : '+angelReportValue(r.otherReactions)+' · Copies de codes : '+angelReportValue(r.codeCopies);b.after(sub);b.textContent='Masquer le détail'};
   }catch(e){if(attempt===seq&&d.open)showError(e)}
 }
 async function loadHistory(cursor=null){
   mode='history';const attempt=++seq;content.textContent='Chargement…';
   try{
    const data=await angelReportRequest('history',cursor?{cursor}:{});if(!d.open||attempt!==seq)return;
    lastCursor=cursor;content.replaceChildren();
    if(!data.items.length){content.textContent='Aucun Live terminé.';return}
    for(const item of data.items){const b=document.createElement('button');b.type='button';b.className='pill angel-report-history-row';b.textContent=angelReportDate(item.startedAt??item.endedAt)+' · '+(item.closure==='closed'?'Terminé':item.closure==='unknown'?'Historique':'Vérification en cours');b.onclick=()=>void loadReport(item.room);content.append(b)}
    if(data.next){const b=document.createElement('button');b.type='button';b.className='pill';b.textContent='Lives précédents';b.onclick=()=>void loadHistory(data.next);content.append(b)}
    if(cursor){const b=document.createElement('button');b.type='button';b.className='pill';b.textContent='Retour aux plus récents';b.onclick=()=>void loadHistory();content.append(b)}
   }catch(e){if(attempt===seq&&d.open)showError(e)}
 }
 d.querySelector('[data-report-history]').onclick=()=>void loadHistory();
 d.querySelector('[data-report-refresh]').onclick=()=>mode==='history'?void loadHistory(lastCursor):void loadReport();
 d.addEventListener('angel-report-final',e=>{if(mode==='report'&&currentRoom===e.detail)void loadReport()});
 void loadReport();
}
