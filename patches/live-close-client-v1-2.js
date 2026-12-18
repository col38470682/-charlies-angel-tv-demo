let angelLiveStartedCode=null,angelLiveFinishBusy=false,angelLivePendingTimer=null,angelLivePendingBusy=false;
const angelLivePendingKey='catv-live-close-v12';let angelPendingMemory=null;
function angelReadPending(){try{const p=JSON.parse(sessionStorage.getItem(angelLivePendingKey)||'null');return p&&/^tv-[a-f0-9]{32}$/.test(p.room)?p:angelPendingMemory}catch{return angelPendingMemory}}
function angelSavePending(p){angelPendingMemory=p;try{if(p)sessionStorage.setItem(angelLivePendingKey,JSON.stringify(p));else sessionStorage.removeItem(angelLivePendingKey)}catch{}}
async function angelCloseRequest(room,action){
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),16000);
  try{
    const res=await fetch('/api/live?angel-live-close=1',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({room,action}),signal:ctrl.signal,keepalive:true});
    const data=await res.json();
    if(!res.ok)throw Object.assign(Error(data.error||'Clôture indisponible.'),{status:res.status});
    return data;
  }finally{clearTimeout(timer)}
}
function angelCloseReport(p,final){
  const panel=document.getElementById('angel-live-close-progress');
  if(panel?.open)panel.close();
  const existing=document.getElementById('live-session-activity-dialog');
  if(existing?.open&&existing.dataset.angelCloseRoom!==p.room)return false;
  if(!existing?.open)openLiveSessionActivity('interactions',p.room);
  const report=document.getElementById('live-session-activity-dialog');
  if(!report)return false;
  report.dataset.angelCloseRoom=p.room;
  let note=report.querySelector('[data-angel-close-state]');
  if(!note){note=document.createElement('p');note.dataset.angelCloseState='';note.setAttribute('role','status');report.querySelector('h2')?.after(note)}
  note.textContent=final?'Direct terminé. Fermeture des salles média confirmée.':'Direct arrêté côté serveur. Vérification finale des flux en cours — bilan provisoire.';
  if(studioDockMode&&!report.dataset.angelCloseStudio){report.dataset.angelCloseStudio='1';report.addEventListener('close',()=>reportStudioDock('studio-dock-closed'),{once:true})}
  return true;
}
function angelCloseProgress(p,message){
  let d=document.getElementById('angel-live-close-progress');
  if(!d){d=document.createElement('dialog');d.id='angel-live-close-progress';d.innerHTML='<h2>Fin du direct</h2><p role="status"></p><div class="live-controls"><button type="button" class="solid" data-retry>Réessayer</button><button type="button" class="pill" data-later>Plus tard</button></div>';
    document.body.append(d);d.querySelector('[data-retry]').onclick=()=>void angelRetryClose(true);d.querySelector('[data-later]').onclick=()=>{const pending=angelReadPending();if(pending){pending.deferred=true;angelSavePending(pending)}d.close();if(studioDockMode)reportStudioDock('studio-dock-closed')};d.addEventListener('cancel',e=>{e.preventDefault();const pending=angelReadPending();if(pending){pending.deferred=true;angelSavePending(pending)}d.close();if(studioDockMode)reportStudioDock('studio-dock-closed')});
  }
  d.querySelector('[role=status]').textContent=message;
  if(!d.open&&!document.getElementById('live-session-activity-dialog')?.open)d.showModal();
}
function angelScheduleClose(){clearTimeout(angelLivePendingTimer);if(angelReadPending())angelLivePendingTimer=setTimeout(()=>void angelRetryClose(false),8000)}
async function angelRetryClose(force=false){
  const p=angelReadPending();if(!p||angelLivePendingBusy)return;angelLivePendingBusy=true;
  try{
    const data=await angelCloseRequest(p.room,p.sent?'status':'close');
    p.sent=true;
    if(data.state==='closed'){
      angelSavePending(null);
      if(!p.deferred&&(!p.reported||force||document.getElementById('live-session-activity-dialog')?.dataset.angelCloseRoom===p.room))angelCloseReport(p,true);
    }else if(data.state==='verifying'){
      if(!p.deferred&&(!p.reported||force))p.reported=angelCloseReport(p,false);
      angelSavePending(p);
    }else{
      angelSavePending(p);
      if(!p.deferred&&(!p.reported||force))angelCloseProgress(p,'Arrêt enregistré. La fermeture des flux distants est encore en cours. Réessai automatique.');
    }
  }catch(e){
    if(e.status===404||e.status===403){angelSavePending(null);const panel=document.getElementById('angel-live-close-progress');if(panel?.open)panel.close();announce('Clôture indisponible pour ce compte. Consulte le dernier bilan.');return}
    if(!p.deferred&&(!p.reported||force))angelCloseProgress(p,'Connexion interrompue. Les caméras locales sont arrêtées, mais la fermeture serveur reste à confirmer.');
  }finally{angelLivePendingBusy=false;angelScheduleClose()}
}
async function angelFinishHostedLive(trigger,alreadyConfirmed=false){
  if(angelLiveFinishBusy)return;
  angelLiveFinishBusy=true;
  try{
    const code=broadcast.code;
    if(!code||(!alreadyConfirmed&&!await confirmHostedLiveExit(trigger))||broadcast.code!==code)return;
    const p={room:code,sent:false,reported:false};
    angelSavePending(p);
    // Stop local publication immediately; suppress the legacy silent end request.
    const stopping=stopLive('angel-secure-local');
    angelLiveStartedCode=null;
    if(state.page==='live')render();
    angelCloseProgress(p,'Arrêt des médias locaux et confirmation serveur…');
    void stopping.catch(()=>{});
    await angelRetryClose(true);
  }finally{angelLiveFinishBusy=false}
}
window.addEventListener('online',()=>void angelRetryClose(false));
window.addEventListener('pageshow',()=>{if(angelReadPending())void angelRetryClose(false)});
setTimeout(()=>{if(angelReadPending())void angelRetryClose(false)},1000);
