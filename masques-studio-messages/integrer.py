"""Patch local source only; never downloads or deploys Cloudflare code."""
import argparse
import json
import re
from pathlib import Path

ROOT=Path(__file__).resolve().parent

def read(name):return (ROOT/name).read_text()

def once(source,old,new):
    if source.count(old)!=1:raise ValueError("Point d’intégration inattendu : "+old[:90])
    return source.replace(old,new,1)

def update_literal(source,name,transform):
    parts=list(re.finditer(r'^const '+name+r' = (".*");$',source,re.M))
    if len(parts)!=1:raise ValueError("Module absent ou ambigu : "+name)
    m=parts[0]
    return source[:m.start(1)]+json.dumps(transform(json.loads(m[1])),ensure_ascii=True)+source[m.end(1):]

def standalone(html):
    if 'studio-animals-toggle' in html:raise ValueError('Studio photo/vidéo déjà modifié.')
    html=once(html,'</style>',read('standalone.css')+'\n</style>')
    html=once(html,'<label><input type="checkbox" id="micro"> Inclure le son</label>',
      '<label><input type="checkbox" id="micro"> Inclure le son</label>\n'
      '<button id="studio-animals-toggle" type="button" aria-expanded="false" aria-controls="studio-animals-panel">Masques animaux</button>')
    html=once(html,'<p id="message" role="status"></p>',
      '<section id="studio-animals-panel" class="animal-mask-panel" aria-label="Masques animaux" hidden><h2>Masques animaux</h2><p id="studio-animals-status" role="status"></p><div id="studio-animals-list"></div></section>\n<p id="message" role="status"></p>')
    html=once(html,'  function refresher(){',
      read('standalone.js')+'\n  function refresher(){')
    html=once(html,'        dessinerCadre(ctx,video,points,mesh,layers,{yeux:eyeSurface});',
      '        dessinerCadre(ctx,video,points,mesh,animalRenderer?.active()?[]:layers,{yeux:eyeSurface});\n'
      '        if(points&&animalRenderer?.active())animalRenderer.paint(ctx,points,0,0,canvas.width,canvas.height);')
    html=once(html,"    buttonVideo.textContent=recorder?'Arrêter la vidéo':'Enregistrer une vidéo';",
      "    buttonVideo.textContent=recorder?'Arrêter la vidéo':'Enregistrer une vidéo';\n    maskButton.disabled=Boolean(recorder);\n    if(recorder&&!maskPanel.hidden)showMasks(false);")
    return html

def message_markup(source):
    if 'data-message-animal-toggle' in source:raise ValueError('Caméra Messages déjà modifiée.')
    # renderCameraControls is called for Messages only, and regenerated on photo/video mode changes.
    anchor='  updateMessageTorch();\n}\nfunction handleCameraAdjustment('
    new='''  controls.insertAdjacentHTML('afterend',
    '<button type="button" class="pill" data-message-animal-toggle aria-expanded="false" aria-controls="message-animal-panel">Masques animaux</button>'+
    '<section class="message-mask-panel" id="message-animal-panel" data-message-animal-panel aria-label="Masques animaux" hidden>'+
    '<h3>Masques animaux</h3><p data-message-animal-status role="status"></p><div data-message-animal-list></div></section>');
  updateMessageTorch();
}
function handleCameraAdjustment('''
    return once(source,anchor,new)

def messages(source):
    source=message_markup(source)
    source=once(source,'.live-camera-preview-panel h2{',read('messages.css')+'\n.live-camera-preview-panel h2{')
    def camera(script):
        for marker in ('look.composite.paint','cameraMakeup','creerRenduMasque'):
            if marker not in script:raise ValueError('Compositing caméra actuel absent : '+marker)
        # The previous compositor only found the immersive publication camera.
        # Prefer the open Messages dialog and respect its contained aspect ratio.
        script=once(script,"  const preview=document.querySelector('.studio-capture #studio-preview');",
          "  const messagePreview=document.querySelector('.message-camera-dialog[open] #studio-preview');\n"
          "  const preview=messagePreview||document.querySelector('.studio-capture #studio-preview');")
        script=once(script,"  if(document.querySelector('.studio-capture .studio-views[data-dual=\"true\"]')){",
          "  if(preview.closest('.studio-views')?.dataset.dual==='true'){")
        script=once(script,"        const scale=Math.max(width/video.videoWidth,height/video.videoHeight);",
          "        if(messagePreview){overlay.style.left=video.offsetLeft+'px';overlay.style.top=video.offsetTop+'px';overlay.style.right='auto';overlay.style.bottom='auto';overlay.style.width=width+'px';overlay.style.height=height+'px';}\n"
          "        const scale=(messagePreview?Math.min:Math.max)(width/video.videoWidth,height/video.videoHeight);")
        return script+'\n'+read('messages.js')
    return update_literal(source,'cameraMakeupScript',camera)

def inherit_studio_mask(source):
    start=source.index('function openLivePreparation(')
    end=source.index('\nasync function startLive(',start)
    prep=source[start:end]
    anchor="  let animalMenu, animalLoading=false;"
    restore="""
  let studioMaskRestoreAttempted=false;
  async function restoreStudioMask(camera){
    if(studioMaskRestoreAttempted)return;
    studioMaskRestoreAttempted=true;
    const id=smartStudio?.id??studioDraft?.id;
    if(!id||!/^[0-9a-f-]{36}$/i.test(id))return;
    try{
      const saved=JSON.parse(localStorage.getItem('catv-studio-animal:'+id)||'null');
      if(!saved?.settings?.intensity||!(Date.now()-saved.at<3600000))return;
      const studio=await import('/studio/maquillage-direct.mjs');
      if(closed||track!==camera||signal.aborted||mode!=='video')return;
      ensureMakeup(studio);
      await applyMakeup.pickAnimal(saved.settings);
      if(closed||track!==camera||signal.aborted||mode!=='video')return;
      await connectMakeup(camera);
    }catch{makeupMessage('Le masque du Studio n’a pas été chargé. Sélectionne-le dans Masques animaux.');}
  }
"""
    prep=once(prep,anchor,anchor+restore)
    prep=once(prep,'      track=candidate;\n      if(applyMakeup)void connectMakeup(candidate);',
      '      track=candidate;\n      if(applyMakeup)void connectMakeup(candidate);\n      else await restoreStudioMask(candidate);\n      if(closed||signal.aborted||track!==candidate)return;')
    return source[:start]+prep+source[end:]

def integrate(source):
    if 'data-camera-animal-toggle' not in source or 'data-live-animal-toggle' not in source:
        raise ValueError('La version de test avec les masques de base est requise.')
    source=update_literal(source,'studioPhotoVideoPage',standalone)
    source=messages(source)
    # Multicamera integration follows the source-specific studio patch.
    from multicamera import integrate_multicamera
    return inherit_studio_mask(integrate_multicamera(source))

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source',type=Path)
    parser.add_argument('output',type=Path)
    args=parser.parse_args()
    if args.source.resolve()==args.output.resolve():raise SystemExit('Écrire un nouveau fichier afin de conserver la sauvegarde.')
    patched=integrate(args.source.read_text())
    args.output.write_text(patched)
    print('Correctif construit localement ; aucun déploiement effectué.')
