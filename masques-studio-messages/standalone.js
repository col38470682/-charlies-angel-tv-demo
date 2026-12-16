/* Studio photo/video: share the same renderer as the TV creation tools. */
  const maskButton=get('studio-animals-toggle'), maskPanel=get('studio-animals-panel');
  let masks, animalRenderer, maskLoading=false;
  const showMasks=open=>{
    maskPanel.hidden=!open;maskButton.setAttribute('aria-expanded',String(open));
  };
  const finishMasks=()=>{showMasks(false);maskButton.focus({preventScroll:true});};
  maskButton.addEventListener('click',async()=>{
    if(recorder||maskLoading)return;
    if(!maskPanel.hidden){finishMasks();return;}
    showMasks(true);
    if(masks)return;
    maskLoading=true;
    const feedback=get('studio-animals-status');
    feedback.textContent='Chargement des masques…';
    try{
      const module=await import('/studio/maquillage-direct.mjs');
      animalRenderer=module.creerRenduMasque();
      masks=module.monterMasques(get('studio-animals-list'),{
        finish:finishMasks,choose:async settings=>{
          if(recorder)throw Error('Termine l’enregistrement avant de changer de masque.');
          animalRenderer.pick(settings);
        }
      });
      feedback.textContent='';
    }catch{
      feedback.textContent='Impossible de charger les masques. Ferme puis réessaie.';
    }finally{maskLoading=false;}
  });
  function disableAnimalForMakeup(){
    if(animalRenderer?.active()){animalRenderer.pick(null);masks?.sync(null);}
  }
  picker.addEventListener('change',disableAnimalForMakeup);
  controls.addEventListener('input',disableAnimalForMakeup);
  controls.addEventListener('click',event=>{if(event.target.closest?.('button'))disableAnimalForMakeup();});
  maskPanel.addEventListener('keydown',event=>{if(event.key==='Escape'){event.stopPropagation();finishMasks();}});
