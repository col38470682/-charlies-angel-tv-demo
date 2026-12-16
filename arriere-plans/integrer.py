from pathlib import Path
import sys,json,base64,gzip,importlib.util
ROOT=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('basepatch',ROOT.parent/'pays-drapeaux/integrer.py');bp=importlib.util.module_from_spec(spec);spec.loader.exec_module(bp)
once=bp.once
ROUTES=bp.ROUTES
IMPORT="import {creerArrierePlan,ouvrirMenuArrierePlans,activeBackground} from '/studio/arriere-plans.mjs';\n"
def shared(s):
 s=once(s,'  ctx.drawImage(source,0,0,width,height);','  if(!textures?.baseDrawn)ctx.drawImage(source,0,0,width,height);')
 s=once(s,'  let animalLook=null;','  let animalLook=null,backgroundLook=null;\n  const backgrounds=new Set();\n  function setBackground(value){backgroundLook=value;for(const renderer of backgrounds)renderer.set(value);}')
 s=once(s,"    let renderFailure = false, loadingDetector=false;","    let renderFailure = false, loadingDetector=false;\n    const background=creerArrierePlan(say);")
 s=once(s,'        detector = screenMask(animalLook)?null:await initDetector();','        detector = null;\n        backgrounds.add(background);background.set(backgroundLook);')
 s=once(s,'        canvas.height = Math.round(height*ratio);','        canvas.height = Math.round(height*ratio);\n        ctx.fillStyle="#171822";ctx.fillRect(0,0,canvas.width,canvas.height);')
 s=once(s,'        cancelAnimationFrame(frame);\n        points = undefined;','        cancelAnimationFrame(frame);\n        background.reset();backgrounds.delete(background);\n        points = undefined;')
 s=once(s,'        dessinerCadre(ctx, video, points, mesh, animalLook?.intensity?[]:layers, {yeux});','        const baseDrawn=background.paint(ctx,video,now);\n        dessinerCadre(ctx, video, points, mesh, animalLook?.intensity?[]:layers, {yeux,baseDrawn});')
 s=once(s,'        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);','        if(!background.paint(ctx,video,now))ctx.drawImage(video, 0, 0, canvas.width, canvas.height);')
 s=once(s,'getAnimal:()=>animalLook});','getAnimal:()=>animalLook,setBackground,getBackground:()=>backgroundLook});')
 return IMPORT+s
def photo(s):
 s=once(s,'  ctx.drawImage(source,0,0,width,height);','  if(!textures?.baseDrawn)ctx.drawImage(source,0,0,width,height);')
 s=once(s,'<button id="studio-animals-toggle"','<button id="studio-background-toggle" type="button">Arrière-plans</button>\n<button id="studio-animals-toggle"')
 s=once(s,'  let masks, animalRenderer, maskLoading=false;','''  let masks, animalRenderer, maskLoading=false,background;
  const backgroundButton=get('studio-background-toggle');
  backgroundButton.onclick=async()=>{
    if(recorder)return;
    try{
      const module=await import('/studio/arriere-plans.mjs');
      background??=module.creerArrierePlan(say);
      module.ouvrirMenuArrierePlans({initial:background.get(),choose:async value=>{
        if(recorder)throw Error('Termine l’enregistrement avant ce changement.');
        background.set(value);backgroundButton.setAttribute('aria-pressed',String(background.active()));
      }});
    }catch{say('Impossible de charger les arrière-plans.');}
  };''')
 s=once(s,'    maskButton.disabled=Boolean(recorder);','    maskButton.disabled=backgroundButton.disabled=Boolean(recorder);')
 s=once(s,'    cancelAnimationFrame(raf);\n    source?.getTracks()','    cancelAnimationFrame(raf);\n    background?.reset();\n    source?.getTracks()')
 s=once(s,'        dessinerCadre(ctx,video,points,mesh,animalRenderer?.active()?[]:layers,{yeux:eyeSurface});','        const baseDrawn=background?.paint(ctx,video,now);\n        dessinerCadre(ctx,video,points,mesh,animalRenderer?.active()?[]:layers,{yeux:eyeSurface,baseDrawn});')
 s=once(s,'      if(!animalRenderer?.screenOnly?.())await initDetector();','      // Load face tracking lazily; background-only capture does not need it.')
 s=once(s,'        if(animalRenderer?.screenOnly?.())points=undefined;','        if(animalRenderer?.screenOnly?.()||(!animalRenderer?.active()&&!layers.length))points=undefined;')
 return s
def camera(s):
 return s+'''
// Independent background layer for Créer and the Messages camera.
let captureBackground=null,captureBackgroundVideo=null,captureBackgroundCanvas=null,captureBackgroundFrame=0;
function clearCaptureBackground(){
 cancelAnimationFrame(captureBackgroundFrame);captureBackgroundFrame=0;
 captureBackground?.set(null);captureBackgroundCanvas?.remove();captureBackgroundCanvas=null;captureBackgroundVideo=null;
}
window.cameraBackground={
 clear:clearCaptureBackground,
 active:()=>Boolean(captureBackground?.active()),
 paint(ctx,source,x,y,w,h){if(!captureBackground?.active())return false;if(source!==captureBackgroundVideo){ctx.fillStyle='#171822';ctx.fillRect(x,y,w,h);return true;}return captureBackground.paint(ctx,source,performance.now(),x,y,w,h);}
};
document.addEventListener('click',async event=>{
 const toggle=event.target.closest?.('[data-camera-background-toggle]');
 if(!toggle||studioCamera.recorder||studioCamera.opening)return;
 const stage=toggle.closest('.message-camera-dialog,.studio-capture');
 if(!stage)return;
 try{
  const module=await import('/studio/arriere-plans.mjs');
  captureBackground??=module.creerArrierePlan(cameraStatus);
  module.ouvrirMenuArrierePlans({initial:captureBackground.get(),choose:async value=>{
   if(!stage.isConnected||studioCamera.recorder)throw Error('La caméra est occupée.');
   if(!value){clearCaptureBackground();toggle.setAttribute('aria-pressed','false');return;}
   if(cameraFacing==='both')throw Error('Choisis une seule caméra pour appliquer cet arrière-plan.');
   if(!studioCamera.stream&&!studioCamera.opening)await openStudioCamera(captureMode==='photo');
   const preview=stage.querySelector('#studio-preview');
   if(!preview?.srcObject||preview.hidden)throw Error('Ouvre la caméra pour appliquer cet arrière-plan.');
   cancelAnimationFrame(captureBackgroundFrame);captureBackgroundCanvas?.remove();
   captureBackgroundVideo=preview;
   const canvas=document.createElement('canvas');captureBackgroundCanvas=canvas;
   canvas.className='studio-makeup-overlay catv-background-overlay';canvas.setAttribute('aria-hidden','true');
   preview.after(canvas);
   captureBackground.set(value);toggle.setAttribute('aria-pressed','true');
   const ctx=canvas.getContext('2d');
   const tick=now=>{
    if(!preview.isConnected||!preview.srcObject||preview.hidden){clearCaptureBackground();return;}
    const width=preview.clientWidth,height=preview.clientHeight;
    if(width&&height&&preview.videoWidth){
      if(canvas.width!==width)canvas.width=width;if(canvas.height!==height)canvas.height=height;
      canvas.style.left=preview.offsetLeft+'px';canvas.style.top=preview.offsetTop+'px';
      canvas.style.right='auto';canvas.style.bottom='auto';canvas.style.width=width+'px';canvas.style.height=height+'px';
      ctx.fillStyle='#171822';ctx.fillRect(0,0,width,height);
      const contain=stage.matches('.message-camera-dialog')&&stage.hasAttribute('data-native-video');
      const scale=(contain?Math.min:Math.max)(width/preview.videoWidth,height/preview.videoHeight);
      const w=preview.videoWidth*scale,h=preview.videoHeight*scale;
      captureBackground.paint(ctx,preview,now,(width-w)/2,(height-h)/2,w,h);
    }
    captureBackgroundFrame=requestAnimationFrame(tick);
   };
   tick(performance.now());
  }});
 }catch{cameraStatus('Impossible de charger les arrière-plans.');}
});
'''
def remote(s):
 s=once(s,'  let epoch=0,loading=false,queue=Promise.resolve();','  let epoch=0,loading=false,queue=Promise.resolve(),background=null;\n  const hasBackground=()=>Boolean(background);')
 s=once(s,'  root.append(toggle,panel);','  root.append(toggle,panel);') if '  root.append(toggle,panel);' in s else s
 s=once(s,'panel.append(feedback,list);root.append(toggle,panel);','''panel.append(feedback,list);root.append(toggle,panel);
  const backgroundToggle=document.createElement('button');backgroundToggle.type='button';backgroundToggle.textContent='Arrière-plans';backgroundToggle.className='pill';root.insertBefore(backgroundToggle,panel);
  backgroundToggle.onclick=async()=>{
    if(recording())return;
    try{
      const module=await import('/studio/arriere-plans.mjs');
      module.ouvrirMenuArrierePlans({initial:background,choose:async value=>{
        if(recording())throw Error('Termine l’enregistrement avant ce changement.');
        const old=background;background=value;
        try{await schedule();backgroundToggle.setAttribute('aria-pressed',String(hasBackground()));}
        catch(error){background=old;await schedule().catch(()=>{});throw error;}
      }});
    }catch{feedback.textContent='Impossible de charger les arrière-plans.';}
  };''')
 s=once(s,'      if(!settings?.intensity){await stopOwned','      if(!settings?.intensity&&!hasBackground()){await stopOwned')
 s=once(s,'      await applyMakeup.pickAnimal(settings);','      await applyMakeup.pickAnimal(settings);\n      applyMakeup.setBackground(background);')
 s=once(s,'    if(!settings?.intensity)return original;','    if(!settings?.intensity&&!hasBackground())return original;')
 return s
def tv(s):
 # Both creation and messages, including canvas photo/recording output.
 s=once(s,'  window.cameraMakeup?.clear();\n  captureRequest++;','  window.cameraMakeup?.clear();\n  window.cameraBackground?.clear();\n  captureRequest++;')
 s=once(s,'window.cameraMakeup?.active()))','window.cameraMakeup?.active()||window.cameraBackground?.active()))')
 s=once(s,'if(secondary||window.cameraMakeup?.active()||','if(secondary||window.cameraMakeup?.active()||window.cameraBackground?.active()||')
 s=once(s,'      ctx.drawImage(preview,x,y,width,height);\n      window.cameraMakeup?.paint','      if(!window.cameraBackground?.paint(ctx,preview,x,y,width,height))ctx.drawImage(preview,x,y,width,height);\n      window.cameraMakeup?.paint')
 s=once(s,'      \'<button type="button" class="pill" data-camera-animal-toggle','      \'<button type="button" class="pill" data-camera-background-toggle aria-pressed="false">Arrière-plans</button>\'+\n      \'<button type="button" class="pill" data-camera-animal-toggle')
 s=once(s,'    \'<button type="button" class="pill" data-message-animal-toggle','    \'<button type="button" class="pill" data-camera-background-toggle aria-pressed="false">Arrière-plans</button>\'+\n    \'<button type="button" class="pill" data-message-animal-toggle')
 s=once(s,'.studio-makeup-overlay{position:absolute;', '.catv-background-overlay{z-index:1}.studio-makeup-overlay:not(.catv-background-overlay){z-index:2}.studio-capture[data-recording] [data-camera-background-toggle]{display:none!important}.studio-makeup-overlay{position:absolute;')
 # Prelive: new separate menu and existing LiveKit compositor.
 s=once(s,'Masques et drapeaux</button></div>\'+\n      \'<section id="live-makeup-settings"','Masques et drapeaux</button><button type="button" class="pill" data-live-background-toggle aria-pressed="false">Arrière-plans</button></div>\'+\n      \'<section id="live-makeup-settings"')
 s=once(s,'  let applyMakeup, makeupLoading;','''  let applyMakeup, makeupLoading;
  const backgroundToggle=query('[data-live-background-toggle]');
  backgroundToggle.onclick=async()=>{
    if(closed||confirmed||mode!=='video'||!track)return;
    try{
      const module=await import('/studio/arriere-plans.mjs');
      const studio=await import('/studio/maquillage-direct.mjs');
      if(closed||confirmed)return;
      ensureMakeup(studio);
      module.ouvrirMenuArrierePlans({initial:applyMakeup.getBackground(),choose:async value=>{
        if(closed||confirmed||!track||mode!=='video')throw Error('Ouvre la caméra.');
        const before=applyMakeup.getBackground();
        applyMakeup.setBackground(value);
        await connectMakeup(track);
        if(value&&!track.getProcessor()){applyMakeup.setBackground(before);throw Error('Impossible d’appliquer cet arrière-plan.');}
        backgroundToggle.setAttribute('aria-pressed',String(Boolean(value)));
      }});
    }catch{makeupMessage('Arrière-plans indisponibles.');}
  };''')
 s=once(s,'    animalToggle.disabled=!track;','    animalToggle.disabled=backgroundToggle.disabled=!track;')
 # Store the exact same processor controller for the running broadcast and paid transition.
 s=once(s,'      broadcast.camera=cameraEnabled;','      broadcast.backgroundComposer=preLive?.makeup||null;\n      broadcast.camera=cameraEnabled;')
 s=once(s,'if(cameraTrack&&preLive?.makeup){\n              try{await preLive.makeup(cameraTrack);}\n              catch{makeupRestored=false;}','if(cameraTrack&&broadcast.backgroundComposer){\n              try{await broadcast.backgroundComposer(cameraTrack);}\n              catch(error){if(broadcast.backgroundComposer.getBackground?.())throw error;makeupRestored=false;}')
 s=once(s,"        (studioId&&sourceRoom?gameScreenControl(cameraEnabled):'')+","        (!info.callMode&&!broadcast.audioOnly?'<button type=\"button\" class=\"pill\" data-live=\"background\" aria-haspopup=\"dialog\">Arrière-plans</button>':'')+\n        (studioId&&sourceRoom?gameScreenControl(cameraEnabled):'')+")
 s=once(s,'  cancelGameScreen();\n  stopWatchingLiveSources','  broadcast.backgroundDialog?.close();broadcast.backgroundDialog=null;broadcast.backgroundComposer=null;\n  cancelGameScreen();\n  stopWatchingLiveSources')
 s=once(s,"    if(action==='game-screen'){await toggleGameScreen(room);return;}","""    if(action==='background'){
      if(broadcast.role!=='host'||broadcast.audioOnly||broadcast.callMode||gameScreen)return;
      if(!broadcast.camera){announce('Ouvre ta caméra pour changer l’arrière-plan.');return;}
      const module=await import('/studio/arriere-plans.mjs');
      const studio=await import('/studio/maquillage-direct.mjs');
      if(broadcast.room!==room)return;
      broadcast.backgroundComposer??=studio.ouvrirMaquillage(document.createElement('select'),document.createElement('div'),liveStatus);
      const composer=broadcast.backgroundComposer;
      broadcast.backgroundDialog=module.ouvrirMenuArrierePlans({initial:composer.getBackground(),finish:()=>{broadcast.backgroundDialog=null;},choose:async value=>{
        if(broadcast.room!==room||!broadcast.camera||gameScreen)throw Error('La caméra est indisponible.');
        const source=studioConnection&&studioCameraRoom?studioCameraRoom:room;
        const track=[...source.localParticipant.videoTrackPublications.values()].find(p=>p.source==='camera')?.track;
        if(!track)throw Error('Ouvre ta caméra.');
        const before=composer.getBackground();composer.setBackground(value);
        try{if(!track.getProcessor()){if(value)await composer(track);}else if(!before&&!value)return;}
        catch(error){composer.setBackground(before);throw error;}
        if(broadcast.room!==room)throw Error('Le direct a pris fin.');
        liveStatus(value?'Arrière-plan du direct sélectionné.':'Fond naturel rétabli.');
      }});
      return;
    }
    if(action==='game-screen'){await toggleGameScreen(room);return;}""")
 # Ensure a new track on camera re-enable is processed before publish, where possible.
 s=once(s,'  const publication=await source.localParticipant.setCameraEnabled(enabled,options);','''  let publication;
  const composer=broadcast.backgroundComposer;
  const existing=[...source.localParticipant.videoTrackPublications.values()].find(p=>p.source==='camera')?.track;
  if(enabled&&composer?.getBackground?.()&&!existing){
    const sdk=await loadLiveKit();const track=await sdk.createLocalVideoTrack(options);
    try{await composer(track);if(broadcast.room!==room)throw Error('Direct terminé.');publication=await source.localParticipant.publishTrack(track);}
    catch(error){track.stop();throw error;}
  }else publication=await source.localParticipant.setCameraEnabled(enabled,options);''')
 return s
def build(fixtures,out):
 transforms={'tv':tv,'photo-video':photo,'message-masks':camera,'remote-studio':remote,'shared-masks':shared}
 patches={}
 for name,route in ROUTES.items():
  a=(fixtures/f'actual-{name}.generated').read_text();b=transforms[name](a);patches[route]=bp.edit_pairs(a,b)
  (out/f'expected-{name}.generated').write_text(b);print(name,len(patches[route]))
 assets={'/studio/arriere-plans.mjs':['text/javascript; charset=utf-8',(ROOT/'backgrounds.mjs').read_text()]}
 for f in sorted((ROOT/'fonds').glob('*.webp')):assets['/studio/fonds/'+f.name]=['image/webp',base64.b64encode(f.read_bytes()).decode()]
 patch='\n\n// CATV — Arrière-plans locaux (version test).\n(()=>{\nconst assets={\n'
 for route,(mime,data) in assets.items():
  chunks=[data[i:i+10000] for i in range(0,len(data),10000)]
  patch+=json.dumps(route)+':['+json.dumps(mime)+',[\n'+',\n'.join(json.dumps(c,ensure_ascii=True) for c in chunks)+'].join("")],\n'
 patch+='};\nconst edits={\n'+',\n'.join(json.dumps(k)+':['+',\n'.join(json.dumps(x,ensure_ascii=True,separators=(',',':')) for x in v)+']' for k,v in patches.items())+'};\n'
 patch+='''
const prev=cloudflare_entry_default.fetch.bind(cloudflare_entry_default);
cloudflare_entry_default.fetch=async function(request,env,ctx){
 const path=new URL(request.url).pathname,asset=assets[path];
 if(asset){
  if(request.method!=='GET')return new Response(null,{status:405,headers:{Allow:'GET'}});
  return new Response(asset[0]==='image/webp'?Uint8Array.from(atob(asset[1]),c=>c.charCodeAt(0)):asset[1],{headers:{'content-type':asset[0],'cache-control':'public, max-age=86400','x-content-type-options':'nosniff'}});
 }
 const response=await prev(request,env,ctx),pairs=edits[path];
 if(request.method!=='GET'||!Array.isArray(pairs)||!response.ok||!/text\\/(html|javascript)/i.test(response.headers.get('content-type')||''))return response;
 let body=await response.clone().text();
 for(const [a,b] of pairs){const i=body.indexOf(a);if(i<0||body.indexOf(a,i+a.length)!==-1)return response;body=body.slice(0,i)+b+body.slice(i+a.length);}
 const headers=new Headers(response.headers);headers.delete('content-length');headers.delete('etag');headers.delete('content-encoding');
 return new Response(body,{status:response.status,headers});
};
})();
'''
 (out/'append-background.js').write_text(patch)
 base=(fixtures/'cloudflare-entry-pays-licensed.js').read_bytes();combined=base+patch.encode();(out/'cloudflare-entry-background.js').write_bytes(combined)
 print('patch:',len(patch),'gzip total:',len(gzip.compress(combined,compresslevel=9)))
if __name__=='__main__':build(Path(sys.argv[1]),Path(sys.argv[2]))
