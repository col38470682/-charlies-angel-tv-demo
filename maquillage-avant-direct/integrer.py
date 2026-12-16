"""Rend le catalogue du studio accessible dans la préparation d’un direct vidéo."""

import argparse
import hashlib
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'studio-photo-video-test'))
try:
    from integrer_studio_photo import extract, replace_once
except ModuleNotFoundError:
    sys.path.insert(0, str(Path('.reprise-worker/studio-deploiement').resolve()))
    from integrer_studio_photo import extract, replace_once

BASE_SHA = 'e099f479f8170ed6f986555acf9f9c6d9d915a379b940363b6c5cbd37586e1f6'
MODULE = '/studio/maquillage-direct.mjs'

# The photo studio already embeds the textures. Build the live module from
# the shared catalogue and renderer, without adding a second copy to the Worker.
LIVE_MODULE = r'''function liveMakeupModule() {
  const studio = studioPhotoVideoPage.split('<script type="module">')[1].split('</script>')[0];
  const slice = (from,to) => studio.slice(studio.indexOf(from),studio.indexOf(to));
  const renderer = slice('function appliquerMaquillage(', 'function formatVideo(');
  const setup = slice('  const extraOptions=', '  function result(')
    .replace('  const eyeSurface=document.createElement(\'canvas\');\n','')
    .replace('  let layers=[], loadVersion=0, cameraVersion=0, source, detector, raf, recorder;',
      '  let layers=[], loadVersion=0;')
    .replace('  let lastTimestamp, lastVideoTime, points, hasFrame=false, resultUrl, busy=false;\n','')
    .replace('  const say=message=>{status.textContent=message;};\n','');
  return renderer+'function choixMaquillage(catalogue,mesh,assets,picker,controls,say){\n'+
    setup+'picker.addEventListener("change",reload); return {layers:()=>layers};}\n'+
    'function creerDetecteur(){let detector;\n'+slice('  async function initDetector(', '  function tracer(')+
    'return {initDetector};}\n'+slice('const catalogue=', 'lancerStudio(catalogue,mesh,assets);')+
    liveMakeupCamera;
}
'''
CSS = '''
.live-makeup-settings{margin:.6rem auto;max-width:34rem;text-align:left}
.live-makeup-settings fieldset{min-width:0;margin:.4rem 0;padding:.55rem;border:1px solid #59485a;border-radius:.55rem}
.live-makeup-settings .ajout,.live-makeup-settings li{display:flex;align-items:center;flex-wrap:wrap;gap:.45rem}
.live-makeup-settings ul{margin:0;padding:0;list-style:none}
.live-makeup-settings li span{width:100%}
.live-makeup-settings select{max-width:100%;color:inherit;background:#211c2a}
.live-makeup-settings button{font:inherit;color:inherit;background:#2e2636;border:1px solid #776481;border-radius:.45rem;padding:.3rem .55rem}
.live-makeup-settings button:disabled{opacity:.55}
.live-makeup-settings input[type=range]{max-width:8rem;accent-color:#f4c76a}
.live-makeup-settings [role=status]:empty{display:none}
'''

SETUP = '''
  const makeupToggle=query('[data-live-makeup-toggle]');
  const makeupPanel=query('.live-makeup-settings');
  const makeupFeedback=query('[data-live-makeup-feedback]');
  let applyMakeup, makeupLoading;
  const makeupMessage=message=>{
    if(!closed)makeupFeedback.textContent=message;
    else if(!signal.aborted&&broadcast.room&&broadcast.role==='host')liveStatus(message);
  };
  function showMakeup(open){
    makeupPanel.hidden=!open;
    makeupToggle.setAttribute('aria-expanded',String(open));
    makeupToggle.textContent=open?'Fermer le maquillage':'Maquillage';
  }
  async function connectMakeup(camera){
    if(makeupLoading===camera||camera.getProcessor())return;
    makeupLoading=camera;
    makeupMessage('Chargement du maquillage…');
    update();
    try{
      if(!applyMakeup){
        const studio=await import('/studio/maquillage-direct.mjs');
        if(closed||camera!==track)return;
        applyMakeup=studio.ouvrirMaquillage(query('[data-live-makeup-look]'),
          query('[data-live-makeup-zones]'),makeupMessage);
      }
      await applyMakeup(camera);
      if(!closed&&camera===track)makeupMessage('');
    }catch{
      if(!closed&&camera===track)makeupMessage('Maquillage indisponible. Tu peux réessayer ou lancer le direct avec la caméra seule.');
    }finally{
      if(makeupLoading===camera)makeupLoading=null;
      if(!closed)update();
    }
  }
  makeupToggle.onclick=()=>{
    if(mode!=='video'||!track||closed||confirmed)return;
    const opened=makeupPanel.hidden;
    showMakeup(opened);
    if(opened)void connectMakeup(track);
  };
'''


def integrate(source):
    camera = Path(__file__).with_name('camera.mjs').read_text()
    route = "  if (url.pathname === '/studio/maquillage-photo-video') {"
    source = replace_once(source, 'async function remoteStudio(request, env, url) {',
        'const liveMakeupCamera = '+json.dumps(camera, ensure_ascii=True)+';\n'+LIVE_MODULE+
        'async function remoteStudio(request, env, url) {')
    source = replace_once(source, route, f"""  if (url.pathname === '{MODULE}') {{
    if (request.method !== 'GET') return new Response(null, {{status:405,headers:{{Allow:'GET'}}}});
    return new Response(liveMakeupModule(), {{
      headers:{{'content-type':'text/javascript; charset=utf-8','cache-control':'private, no-store',
                'x-content-type-options':'nosniff'}}
    }});
  }}
""" + route)
    source = replace_once(source, '"/studio/maquillage-photo-video", "/api/studio/maquillage/favoris"',
        f'"/studio/maquillage-photo-video", "{MODULE}", "/api/studio/maquillage/favoris"')
    source = replace_once(source, '.live-camera-preview-panel h2{', CSS+'.live-camera-preview-panel h2{')
    start = source.index('function openLivePreparation(')
    end = source.index('\nasync function startLive(', start)
    prep = source[start:end]
    prep = replace_once(prep, '''      '<div class="live-camera-preview-fields" data-mode-fields hidden>'+''', '''      '<div class="live-camera-preview-actions" data-live-makeup-action hidden><button type="button" class="pill" data-live-makeup-toggle aria-expanded="false" aria-controls="live-makeup-settings">Maquillage</button></div>'+
      '<section id="live-makeup-settings" class="live-makeup-settings" hidden aria-label="Maquillage du direct">'+
      '<p data-live-makeup-feedback role="status"></p>'+
      '<label>Look de base <select data-live-makeup-look><option value="">Aucun</option></select></label>'+
      '<div data-live-makeup-zones></div></section>'+
      '<div class="live-camera-preview-fields" data-mode-fields hidden>'+''')
    prep = replace_once(prep, '  duration.value=String(seconds);', SETUP+'  duration.value=String(seconds);')
    prep = replace_once(prep, "    audio.hidden=mode!=='audio';", """    audio.hidden=mode!=='audio';
    query('[data-live-makeup-action]').hidden=mode!=='video';
    makeupToggle.disabled=!track;
    if(mode!=='video')showMakeup(false);""")
    prep = replace_once(prep, "launch.disabled=loading||", "launch.disabled=loading||(track&&track===makeupLoading)||")
    prep = replace_once(prep, '      track=candidate;', '      track=candidate;\n      if(applyMakeup)void connectMakeup(candidate);')
    prep = replace_once(prep, 'resolve({camera:track,microphone:microphone.checked,mode,audience:audience?.value});',
        'resolve({camera:track,microphone:microphone.checked,mode,audience:audience?.value,\n'+
        '              makeup:track?.getProcessor()?applyMakeup:null});')
    source = source[:start]+prep+source[end:]
    source = replace_once(source, "      if(selection.camera)stagedTracks.push(selection.camera);",
        "      if(selection.camera)stagedTracks.push(selection.camera);\n      preLive.makeup=selection.makeup;")
    source = replace_once(source, '            for(const track of tracks){\n              await room.localParticipant.publishTrack(track);',
        '''            const cameraTrack=tracks.find(track=>track.kind==='video');
            let makeupRestored=true;
            if(cameraTrack&&preLive?.makeup){
              try{await preLive.makeup(cameraTrack);}
              catch{makeupRestored=false;}
            }
            if(attempt!==broadcast.attempt){tracks.forEach(track=>track.stop());return;}
            for(const track of tracks){
              await room.localParticipant.publishTrack(track);''')
    source = replace_once(source, "liveStatus('Segment payant de test en cours.');",
        "liveStatus(makeupRestored?'Segment payant de test en cours.':'Segment payant de test en cours. Maquillage indisponible.');")
    return source


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    for name in ('response','headers','output'):
        parser.add_argument(name,type=Path)
    args=parser.parse_args()
    original=extract(args.response.read_bytes(),args.headers.read_bytes())
    if hashlib.sha256(original).hexdigest()!=BASE_SHA:
        raise ValueError('Le code du Worker a changé depuis sa vérification.')
    args.output.write_text(integrate(original.decode()))
