// Dedicated access inside the right creation-tool rail.
const animalCaptureStates=new WeakMap();
function hideCaptureAnimal(stage){
 const panel=stage?.querySelector('[data-camera-animal-panel]');
 const toggle=stage?.querySelector('[data-camera-animal-toggle]');
 if(panel)panel.hidden=true;if(toggle)toggle.setAttribute('aria-expanded','false');
}
document.addEventListener('click',async event=>{
 const target=event.target;
 if(!target?.closest)return;
 const stage=target.closest('.studio-capture');
 if(!stage)return;
 if(target.closest('#capture-creation-tools > summary,[data-camera-quick-toggle]')){hideCaptureAnimal(stage);return;}
 const toggle=target.closest('[data-camera-animal-toggle]');
 if(!toggle)return;
 const panel=stage.querySelector('[data-camera-animal-panel]');
 if(!panel||stage.hasAttribute('data-recording')||studioCamera.recorder)return;
 const quick=stage.querySelector('[data-camera-quick-panel]');
 if(quick)quick.hidden=true;
 stage.querySelector('[data-camera-quick-toggle]')?.setAttribute('aria-expanded','false');
 const drawer=stage.querySelector('#capture-creation-tools');
 const open=panel.hidden;
 panel.hidden=!open;toggle.setAttribute('aria-expanded',String(open));
 if(!open)return;
 if(drawer)drawer.open=false;
 const finish=()=>{hideCaptureAnimal(stage);drawer?.querySelector('summary')?.focus({preventScroll:true});};
 let state=animalCaptureStates.get(stage);
 if(state){if(look?.composite!==state.renderer)state.settings=null;state.menu?.sync(state.settings);return;}
 const status=panel.querySelector('[data-camera-animal-status]');
 if(panel.dataset.loading)return;
 panel.dataset.loading='true';status.textContent='Chargement des masques…';
 try{
  const module=await import('/studio/maquillage-direct.mjs');
  if(!stage.isConnected)return;
  const renderer=module.creerRenduMasque();
  state={settings:null,menu:null,renderer};animalCaptureStates.set(stage,state);
  state.menu=module.monterMasques(panel.querySelector('[data-camera-animal-list]'),{
   initial:state.settings,finish,
   choose:async settings=>{
    if(studioCamera.recorder||stage.hasAttribute('data-recording'))throw Error('Termine l’enregistrement pour changer de masque.');
    pendingLook=confirmedLook=null;
    renderer.pick(settings);
    if(!settings?.intensity){clear();cameraStatus('');}
    else{
     if(!studioCamera.stream&&!studioCamera.opening)await openStudioCamera(captureMode==='photo');
     if(!stage.isConnected)return;
     await apply({id:'express',intensity:100,composite:renderer},null,cameraStatus);
    }
    state.settings=settings;
   }
  });
  status.textContent='';
 }catch{
  animalCaptureStates.delete(stage);
  status.textContent='Impossible de charger les masques. Referme puis réessaie.';
 }finally{delete panel.dataset.loading;}
});
