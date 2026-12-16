// Keep one video processor per track, without replacing a processor owned by another tool.
const pendingVideoProcessors=new WeakMap();
export function createProcessorOwner(makeProcessor){
 const owned=new WeakMap();
 const owns=track=>Boolean(track&&owned.has(track)&&track.getProcessor()===owned.get(track));
 function ensure(track){
  if(!track)return Promise.reject(Error('La caméra est indisponible.'));
  const pending=pendingVideoProcessors.get(track);
  if(pending)return pending.owner===ensure?pending.promise:Promise.reject(Error('Un autre effet vidéo est en cours de chargement.'));
  if(owns(track))return Promise.resolve(owned.get(track));
  if(track.getProcessor())return Promise.reject(Error('Un autre outil utilise actuellement cette caméra.'));
  const promise=Promise.resolve().then(async()=>{
   if(track.getProcessor())throw Error('Un autre outil utilise actuellement cette caméra.');
   const original=track.mediaStreamTrack;
   if(original?.readyState==='ended')throw Error('La caméra a été fermée.');
   const processor=makeProcessor();
   try{
    await track.setProcessor(processor);
    if(track.getProcessor()!==processor)throw Error('Le processeur vidéo n’a pas été installé.');
    if(original?.readyState==='ended')throw Error('La caméra a été fermée.');
    owned.set(track,processor);
    return processor;
   }catch(error){
    if(track.getProcessor()===processor){
     try{await track.stopProcessor();}catch{await processor.destroy().catch(()=>{});}
    }else await processor.destroy().catch(()=>{});
    throw error;
   }
  }).finally(()=>{if(pendingVideoProcessors.get(track)?.promise===promise)pendingVideoProcessors.delete(track);});
  pendingVideoProcessors.set(track,{owner:ensure,promise});
  return promise;
 }
 return {ensure,owns};
}
