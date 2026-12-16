  const animalToggle=query('[data-live-animal-toggle]');
  const animalPanel=query('#live-animal-panel');
  let animalMenu, animalLoading=false;
  function showAnimal(open){
    animalPanel.hidden=!open;
    animalToggle.setAttribute('aria-expanded',String(open));
  }
  function finishAnimal(){
    showAnimal(false);toolsToggle.focus({preventScroll:true});
  }
  animalToggle.onclick=async()=>{
    if(mode!=='video'||!track||closed||confirmed)return;
    const open=animalPanel.hidden;
    showQuick(false);showMakeup(false);showTools(false);showAnimal(open);
    if(!open)return;
    if(animalMenu){animalMenu.sync(applyMakeup?.getAnimal());return;}
    if(animalLoading)return;
    animalLoading=true;
    const status=query('[data-live-animal-status]');
    status.textContent='Chargement des masques…';
    try{
      const studio=await import('/studio/maquillage-direct.mjs');
      if(closed||mode!=='video')return;
      ensureMakeup(studio);
      animalMenu=studio.monterMasques(query('[data-live-animal-list]'),{
        initial:applyMakeup.getAnimal(),finish:finishAnimal,
        choose:async settings=>{
          if(closed||mode!=='video'||!track||confirmed)throw Error('La caméra est indisponible.');
          await applyMakeup.pickAnimal(settings);
          if(closed||mode!=='video'||!track||confirmed)return;
          if(settings?.intensity)void connectMakeup(track);
        }
      });
      status.textContent='';
    }catch{status.textContent='Impossible de charger les masques. Referme puis réessaie.';}
    finally{animalLoading=false;}
  };
