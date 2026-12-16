// Studio uses the existing LiveKit processor. Raw camera capture is never opened here.
function studioMaskControl(preview,status,{scope='',recording=()=>false}={}){
  const root=document.createElement('div');root.className='studio-mask-controls';
  const style=document.createElement('style');style.textContent='.studio-mask-controls{margin:.45rem 0}.studio-mask-controls .animal-mask-panel{max-height:40dvh;overflow:auto;background:#191823;color:#fff7eb;border:1px solid #705e77;border-radius:.8rem;padding:.5rem}.studio-mask-controls [hidden]{display:none!important}.studio-mask-controls .animal-mask-strip{display:grid;grid-template-columns:repeat(auto-fit,minmax(4.5rem,1fr));gap:.35rem;margin:.5rem 0}.studio-mask-controls .animal-mask-card{display:grid;justify-items:center;font-size:.72rem;padding:.3rem}.studio-mask-controls .animal-mask-thumb{display:block;max-width:5rem;width:100%;height:auto}.studio-mask-controls .animal-mask-card[aria-pressed=true]{border:2px solid #f4c76a}.studio-mask-controls .animal-mask-editor{display:flex;flex-wrap:wrap;gap:.35rem;align-items:center}.studio-mask-controls .animal-mask-editor label{display:grid;font-size:.75rem}.studio-mask-controls .animal-mask-editor input[type=color]{width:3rem;height:2rem}';root.append(style);
  const toggle=document.createElement('button');toggle.type='button';toggle.textContent='Masques animaux';toggle.className='pill';toggle.setAttribute('aria-expanded','false');
  const panel=document.createElement('section');panel.className='animal-mask-panel';panel.setAttribute('aria-label','Masques animaux');panel.hidden=true;
  const feedback=document.createElement('p');feedback.setAttribute('role','status');
  const list=document.createElement('div');panel.append(feedback,list);root.append(toggle,panel);
  const key=scope&&/^[0-9a-f-]{36}$/i.test(scope)?'catv-studio-animal:'+scope:'';
  let current=null,menu,applyMakeup,rawStream,activeTrack,ownedProcessor,rawWrapper,settings=null;
  let epoch=0,loading=false,queue=Promise.resolve();
  if(key)try{const saved=JSON.parse(localStorage.getItem(key)||'null');if(saved&&Date.now()-saved.at<3600000)settings=saved.settings;}catch{}
  function show(open){panel.hidden=!open;toggle.setAttribute('aria-expanded',String(open));}
  function finish(){show(false);toggle.focus({preventScroll:true});}
  function persist(){if(key)try{if(settings?.intensity)localStorage.setItem(key,JSON.stringify({settings,at:Date.now()}));else localStorage.removeItem(key);}catch{}}
  async function setup(){
    const studio=await import('/studio/maquillage-direct.mjs');
    if(!applyMakeup){
      const picker=document.createElement('select'),controls=document.createElement('div');
      applyMakeup=studio.ouvrirMaquillage(picker,controls,message=>{feedback.textContent=message;});
    }
    return studio;
  }
  async function stopOwned(track,processor){
    if(track&&processor&&track.getProcessor?.()===processor)await track.stopProcessor().catch(()=>{});
  }
  function refreshPreview(){
    if(!rawStream)return;
    const processed=ownedProcessor?.processedTrack;
    preview.srcObject=processed?.readyState==='live'?new MediaStream([processed,...rawStream.getAudioTracks()]):rawStream;
  }
  // Serialized changes: stop only our own processor, never another tool's processor.
  function schedule(){
    const ticket=++epoch;
    queue=queue.catch(()=>{}).then(async()=>{
      if(ticket!==epoch)return;
      if(activeTrack!==current){
        await stopOwned(activeTrack,ownedProcessor);
        activeTrack=current;ownedProcessor=null;
      }
      if(!activeTrack)return;
      if(!settings?.intensity){await stopOwned(activeTrack,ownedProcessor);ownedProcessor=null;refreshPreview();return;}
      const target=activeTrack;
      if(target.mediaStreamTrack?.readyState==='ended')return;
      await setup();
      await applyMakeup.pickAnimal(settings);
      if(ticket!==epoch||current!==target)return;
      if(!ownedProcessor){
        if(target.getProcessor?.())throw Error('Un autre effet vidéo est actif sur cette caméra.');
        await applyMakeup(target);
        ownedProcessor=target.getProcessor?.();
        if(!ownedProcessor)throw Error('Le masque n’a pas pu être appliqué.');
      }
      if(ticket!==epoch||current!==target){await stopOwned(target,ownedProcessor);ownedProcessor=null;return;}
      if(rawStream)refreshPreview();else target.attach(preview);
    });
    return queue;
  }
  toggle.onclick=async()=>{
    if(recording()||loading)return;
    if(!panel.hidden){finish();return;}
    show(true);
    if(menu){menu.sync(settings);return;}
    loading=true;feedback.textContent='Chargement des masques…';
    try{
      const studio=await setup();
      menu=studio.monterMasques(list,{initial:settings,finish,choose:async next=>{
        if(recording())throw Error('Termine l’enregistrement pour changer de masque.');
        const previous=settings;settings=next;
        try{await schedule();persist();}
        catch(error){settings=previous;await schedule().catch(()=>{});throw error;}
      }});
      feedback.textContent='';
    }catch{feedback.textContent='Impossible de charger les masques. Ferme puis réessaie.';}
    finally{loading=false;}
  };
  panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();finish();}});
  function setStream(stream){
    const raw=stream?.getVideoTracks()[0];
    if(rawStream===stream&&current)return;
    rawStream=stream||null;
    rawWrapper=raw?new LivekitClient.LocalVideoTrack(raw,undefined,true):null;
    current=rawWrapper;
    if(!stream){preview.srcObject=null;show(false);}
    void schedule().catch(error=>{feedback.textContent=error.message||'Effet indisponible.';});
  }
  function setTrack(track){
    rawStream=null;rawWrapper=null;current=track||null;
    if(!track)show(false);
    void schedule().catch(error=>{feedback.textContent=error.message||'Effet indisponible.';});
  }
  function recordStream(original){
    if(!settings?.intensity)return original;
    const processed=ownedProcessor?.processedTrack;
    if(!processed||processed.readyState!=='live')throw Error('Attends que le masque soit appliqué avant d’enregistrer.');
    return new MediaStream([processed,...original.getAudioTracks()]);
  }
  return {root,setStream,setTrack,recordStream};
}
