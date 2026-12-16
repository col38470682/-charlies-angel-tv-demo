// Add masks to the independent Messages capture dialog, retaining native picker,
// photos, video durations and existing studio compositing.
const messageAnimalStates=new WeakMap();
document.addEventListener('click',async event=>{
  const toggle=event.target.closest?.('[data-message-animal-toggle]');
  if(!toggle)return;
  const stage=toggle.closest('.message-camera-dialog');
  if(!stage||!stage.open||studioCamera.recorder||studioCamera.opening)return;
  const panel=stage.querySelector('[data-message-animal-panel]');
  if(!panel)return;
  const finish=()=>{panel.hidden=true;toggle.setAttribute('aria-expanded','false');toggle.focus({preventScroll:true});};
  const open=panel.hidden;
  panel.hidden=!open;toggle.setAttribute('aria-expanded',String(open));
  if(!open)return;
  for(const detail of stage.querySelectorAll('details[open]'))if(!panel.contains(detail))detail.open=false;
  let state=messageAnimalStates.get(panel);
  if(state){if(look?.composite!==state.renderer)state.settings=null;state.menu?.sync(state.settings);return;}
  if(panel.dataset.loading)return;
  panel.dataset.loading='true';
  const status=panel.querySelector('[data-message-animal-status]');
  status.textContent='Chargement des masques…';
  try{
    const module=await import('/studio/maquillage-direct.mjs');
    if(!panel.isConnected||!stage.open)return;
    const renderer=module.creerRenduMasque();
    state={renderer,settings:null,menu:null};
    messageAnimalStates.set(panel,state);
    state.menu=module.monterMasques(panel.querySelector('[data-message-animal-list]'),{
      finish,choose:async settings=>{
        if(!stage.open||!panel.isConnected||studioCamera.recorder||studioCamera.opening)throw Error('La caméra est occupée.');
        if(settings?.intensity&&!studioCamera.stream){
          await openStudioCamera(captureMode==='photo');
          if(!stage.open||!panel.isConnected||!studioCamera.stream)throw Error('Ouvre la caméra pour appliquer un masque.');
        }
        pendingLook=confirmedLook=null;
        renderer.pick(settings);
        if(!settings?.intensity){clear();cameraStatus('');}
        else {
          await apply({id:'express',intensity:100,composite:renderer},null,cameraStatus);
          if(!window.cameraMakeup?.active())throw Error('Le suivi du visage est indisponible.');
        }
        state.settings=settings;
      }
    });
    status.textContent='';
  }catch{
    messageAnimalStates.delete(panel);
    status.textContent='Impossible de charger les masques. Ferme puis réessaie.';
  }finally{delete panel.dataset.loading;}
});
document.addEventListener('keydown',event=>{
  if(event.key!=='Escape')return;
  const panel=document.querySelector('.message-camera-dialog[open] [data-message-animal-panel]:not([hidden])');
  if(!panel)return;
  event.preventDefault();event.stopImmediatePropagation();
  panel.hidden=true;
  const toggle=panel.closest('.message-camera-dialog').querySelector('[data-message-animal-toggle]');
  toggle?.setAttribute('aria-expanded','false');toggle?.focus({preventScroll:true});
},true);
