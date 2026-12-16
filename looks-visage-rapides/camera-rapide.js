document.addEventListener('click',async event=>{
  const button=event.target.closest?.('.studio-capture [data-camera-quick-toggle]');
  const summary=event.target.closest?.('.studio-capture #capture-creation-tools > summary');
  if(summary){
    const stage=summary.closest('.studio-capture');
    stage.querySelector('[data-camera-quick-panel]').hidden=true;
    stage.querySelector('[data-camera-quick-toggle]').setAttribute('aria-expanded','false');
    return;
  }
  if(!button)return;
  const stage=button.closest('.studio-capture');
  const panel=stage.querySelector('[data-camera-quick-panel]');
  const setOpen=open=>{
    panel.hidden=!open;
    button.setAttribute('aria-expanded',String(open));
  };
  const open=panel.hidden;
  if(open)stage.querySelector('#capture-creation-tools').open=false;
  setOpen(open);
  if(!open||panel.dataset.loaded)return;
  const status=panel.querySelector('[data-camera-quick-status]');
  panel.dataset.loaded='true';
  status.textContent='Chargement des looks…';
  try{
    const module=await import('/studio/maquillage-direct.mjs');
    if(!stage.isConnected)return;
    const current=module.creerRenduExpress(panel.querySelector('[data-camera-quick-zones]'),cameraStatus);
    module.monterLooksRapides(panel.querySelector('[data-camera-quick-list]'),async id=>{
      if(studioCamera.recorder)throw Error('Termine l’enregistrement pour changer de look.');
      pendingLook=confirmedLook=null;
      await current.pick(id);
      if(!stage.isConnected)return;
      if(!id){
        clear();
        cameraStatus('');
      }else{
        if(!studioCamera.stream&&!studioCamera.opening)await openStudioCamera(captureMode==='photo');
        if(!stage.isConnected)return;
        void apply({id:'express',intensity:100,composite:current},null,cameraStatus);
      }
      if(!stage.querySelector('[data-camera-quick-custom]').open){
        setOpen(false);
        button.focus({preventScroll:true});
      }
    });
    status.textContent='';
  }catch{
    delete panel.dataset.loaded;
    status.textContent='Impossible de charger les looks. Referme le panneau, puis réessaie.';
  }
});
