// Publisher-side subscription policy. Start before publishing any media.
export function createIndividualShield({room, fetchAllowed, intervalMs=2500, onError=()=>{}}) {
  let stopped=false, busy=false, pending=false, timer;
  const participant=room.localParticipant;
  const deny=()=>participant.setTrackSubscriptionPermissions(false,[]);
  const update=async()=>{
    if(stopped)return;
    if(busy){pending=true;return;}
    busy=true;
    try {
      await deny();
      const response=await fetchAllowed();
      if(stopped)return;
      if(!Array.isArray(response)||response.some(x=>typeof x!=='string'||!x))throw new Error('Invalid shield policy');
      const connected=new Set([...room.remoteParticipants.values()].map(p=>p.identity));
      await participant.setTrackSubscriptionPermissions(false,[...new Set(response)].filter(x=>connected.has(x)).map(participantIdentity=>({participantIdentity,allowAll:true})));
    } catch(error) {
      try {await deny();} catch {}
      onError(error);
    } finally {
      if(stopped){try{await deny();}catch{}}
      busy=false;
      if(pending&&!stopped){pending=false;void update();}
    }
  };
  const changed=()=>{void update();};
  return {
    async start(){
      if(stopped)throw new Error('Shield stopped');
      await deny();
      room.on('participantConnected',changed);
      room.on('participantDisconnected',changed);
      room.on('reconnected',changed);
      await update();
      if(!stopped)timer=setInterval(changed,intervalMs);
    },
    refresh:update,
    async stop(){
      stopped=true;
      clearInterval(timer);
      room.off('participantConnected',changed);
      room.off('participantDisconnected',changed);
      room.off('reconnected',changed);
      await deny();
    }
  };
}
