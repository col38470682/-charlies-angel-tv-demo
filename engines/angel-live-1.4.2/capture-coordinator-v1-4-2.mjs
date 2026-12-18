// Durable coordinator contract. Store methods must be atomic and use a single
// room lease (e.g. Durable Object). The production implementation is pending.
import {shouldStop} from './angel-capture-v1-4-2.mjs';
export async function startReservedSegment({store,provider,verify,key,now=Date.now}){
  // Atomically reserve a single attempt. The persisted intent predates RPC.
  const intent=await store.claimReserved(key);
  if(!intent)return {state:'not-claimed'};
  try{
    const snapshot=await verify(intent);
    if(shouldStop(intent,snapshot,now())){
      await store.transition(key,'starting','stop_requested');
      return {state:'stop_requested'};
    }
    const info=await provider.start(intent);
    const id=info.egress_id??info.egressId;
    if(typeof id!=='string'||!id)throw Error('Missing provider identity');
    // Must never overwrite stop_requested when cancellation raced with start.
    await store.attachProviderId(key,id);
    if(shouldStop(intent,await verify(intent),now())||await store.isStopRequested(key)){
      await store.requestStop(key);
      await provider.stop(id);
      return {state:'stop_requested'};
    }
    await store.transition(key,'starting','active');
    return {state:'active'};
  }catch{
    // RPC may have succeeded before connection failed. Preserve intent and
    // suppress retry until a trusted provider reconciliation is complete.
    await store.markUncertain(key);
    return {state:'reconciling'};
  }
}
export async function serviceSegment({store,provider,verify,key,now=Date.now}){
  const intent=await store.get(key);
  if(!intent||['complete','failed'].includes(intent.state))return {state:intent?.state??'missing'};
  let stop=intent.state==='stop_requested'||intent.state==='reconciling'||intent.state==='starting';
  try{stop ||= shouldStop(intent,await verify(intent),now())}catch{stop=true}
  if(!stop)return {state:intent.state};
  await store.requestStop(key);
  // A trusted list function must match the exact persisted output key and room.
  // No broad stop of another live, no guessing and no retry of an ambiguous start.
  try{
    const matches=await provider.findByIntent(intent);
    if(!Array.isArray(matches)||matches.length!==1)return {state:'reconciling'};
    const info=matches[0];
    if(info.room!==intent.room||info.key!==intent.key||!info.id||(intent.egressId&&intent.egressId!==info.id))return {state:'reconciling'};
    await store.attachProviderId(key,info.id);
    if(['complete','failed','aborted','limit_reached'].includes(info.status)){
      // Terminal status does not certify data: separately inspect private object.
      await store.markProviderTerminal(key,info.status);
      return {state:'provider-terminal',verified:false};
    }
    await provider.stop(info.id);
    return {state:'stop_requested'};
  }catch{return {state:'reconciling'}}
}
