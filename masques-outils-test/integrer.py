"""Add the animal-mask rail shortcut to the currently deployed TEST Worker.
Fail closed if any known integration point from the quick-look release is absent.
"""
import argparse
import json
from pathlib import Path
import re
import sys

ROOT=Path(__file__).resolve().parent
REPO=ROOT.parent
sys.path.insert(0,str(REPO/'studio-photo-video-test'))
from integrer_studio_photo import extract,replace_once

CSS="""
.animal-mask-panel{z-index:6}
.studio-capture [data-camera-animal-panel]{bottom:calc(var(--capture-edge-bottom) + 9.4rem)}
.studio-capture[data-recording] :is([data-camera-animal-toggle],[data-camera-animal-panel]){display:none!important}
.live-camera-preview .animal-mask-panel{bottom:calc(var(--prelive-bottom) + 9rem)}
.animal-mask-panel[hidden],.animal-mask-card[hidden],.animal-mask-panel details[hidden]{display:none!important}
.animal-mask-strip{margin:.4rem 0}
.animal-mask-card .animal-mask-thumb{display:block;width:100%;max-width:5rem;height:auto;border-radius:.4rem}
.animal-mask-panel select{width:100%;min-height:2.2rem;color:#fff7eb;background:#211c2a}
.animal-mask-panel .animal-mask-editor{display:flex;align-items:center;flex-wrap:wrap;gap:.45rem;margin:.4rem 0}
.animal-mask-editor label{display:grid;gap:.25rem;font-size:.76rem;min-width:3rem}
.animal-mask-editor input[type=color]{width:3rem;height:2.25rem}
.animal-mask-editor input[type=range]{max-width:7.5rem;accent-color:#f4c76a}
.animal-mask-editor output{color:#f4c76a}
@media(max-height:480px) and (orientation:landscape){
 .live-camera-preview .animal-mask-panel,.studio-capture [data-camera-animal-panel]{bottom:calc(var(--capture-edge-bottom,var(--prelive-bottom)) + 3.3rem);left:auto;right:.6rem;transform:none;width:min(18rem,42%);max-height:75dvh}
}
"""
CAMERA_BUTTON="""      '<button type="button" class="pill" data-camera-animal-toggle aria-expanded="false" aria-controls="camera-animal-panel">Masques animaux</button>'+\n"""
CAMERA_PANEL="""      '<section class="quick-look-panel animal-mask-panel" id="camera-animal-panel" data-camera-animal-panel aria-label="Masques animaux" hidden>'+\n      '<h3>Masques animaux</h3><p data-camera-animal-status role="status"></p><div data-camera-animal-list></div></section>'+\n"""
LIVE_PANEL="""      '<section class="quick-look-panel animal-mask-panel" id="live-animal-panel" aria-label="Masques animaux" hidden><h3>Masques animaux</h3><p data-live-animal-status role="status"></p><div data-live-animal-list></div></section>'+\n"""
LIVE_OLD = """data-live-makeup-toggle aria-expanded="false" aria-controls="live-makeup-settings">Maquillage</button></div>"""
LIVE_NEW = """data-live-makeup-toggle aria-expanded="false" aria-controls="live-makeup-settings">Maquillage</button><button type="button" class="pill" data-live-animal-toggle aria-expanded="false" aria-controls="live-animal-panel">Masques animaux</button></div>"""

def update_literal(source,name,transform):
 pattern=re.compile(r'^const '+name+r' = (".*");$',re.M)
 matches=list(pattern.finditer(source))
 if len(matches)!=1:raise ValueError('Module attendu introuvable : '+name)
 match=matches[0]
 new=transform(json.loads(match[1]))
 return source[:match.start(1)]+json.dumps(new,ensure_ascii=True)+source[match.end(1):]

def mask_bundle():
 model=(REPO/'maquillage-artistique/apercu/animal-masks.mjs').read_text()
 model=re.sub(r'^export (?=const |function )','',model,flags=re.M)
 return "\nconst maskAPI=(()=>{\n"+model+"\nreturn {animalPresets,animalSettings,paintAnimalMask,animalThumbnail};\n})();\n"+(ROOT/'menu.mjs').read_text()

def update_live(script):
 script=replace_once(script,'  const {initDetector} = creerDetecteur();','''  const {initDetector} = creerDetecteur();
  let animalLook=null;
  picker.addEventListener('change',()=>{animalLook=null;});
  controls.addEventListener('input',()=>{animalLook=null;});
  controls.addEventListener('click',event=>{if(event.target.closest?.('button'))animalLook=null;});
  async function pickAnimal(settings){
    await composer.pick('');
    animalLook=settings?maskAPI.animalSettings(settings.id,settings):null;
  }
  async function pickRegular(id){
    animalLook=null;
    await composer.pick(id);
  }''')
 script=replace_once(script,'        if (!layers.length) points = undefined;','        if (!layers.length && !animalLook?.intensity) points = undefined;')
 script=replace_once(script,'        dessinerCadre(ctx, video, points, mesh, layers, {yeux});',
     '''        dessinerCadre(ctx, video, points, mesh, animalLook?.intensity?[]:layers, {yeux});
        if(animalLook?.intensity&&points)maskAPI.paintAnimalMask(ctx,points,{width:canvas.width,height:canvas.height},animalLook);''')
 script=replace_once(script,'return Object.assign(apply,{pick:composer.pick});',
     'return Object.assign(apply,{pick:pickRegular,pickAnimal,getAnimal:()=>animalLook});')
 return script+mask_bundle()

def integrate(source):
 if 'data-camera-animal-toggle' in source or 'data-live-animal-toggle' in source:
  raise ValueError('Les accès masques sont déjà présents ; vérifier le déploiement existant.')
 if 'const expressLooks = ' not in source:
  raise ValueError('Version de base des looks rapides non retrouvée.')
 source=update_literal(source,'liveMakeupCamera',update_live)
 def camera(script):
  if 'look.composite.paint' not in script or 'creerRenduExpress' not in script:
   raise ValueError('La composition caméra des looks rapides est introuvable.')
  return script+'\n'+(ROOT/'camera.js').read_text()
 source=update_literal(source,'cameraMakeupScript',camera)
 source=replace_once(source,'.live-camera-preview-panel h2{',CSS+'.live-camera-preview-panel h2{')
 # Button placed in right rail, directly after the existing makeup/filter tools.
 anchor="""      '<div class="studio-capture-shortcuts"><button type="button" class="pill" data-open-studio-text>Texte</button>'+"""
 source=replace_once(source,anchor,CAMERA_BUTTON+anchor)
 # Quick panels stay outside the hidden tool drawer.
 anchor="""      '<details id="capture-creation-tools"><summary class="pill">Outils de création</summary>'+"""
 source=replace_once(source,anchor,CAMERA_PANEL+anchor)
 start=source.index('function openLivePreparation(')
 end=source.index('\nasync function startLive(',start)
 prep=source[start:end]
 prep=replace_once(prep,LIVE_OLD,LIVE_NEW)
 anchor=next(line for line in prep.splitlines(keepends=True) if 'id="live-quick-panel"' in line)
 prep=replace_once(prep,anchor,anchor+LIVE_PANEL)
 anchor="  const quickPanel=query('#live-quick-panel');"
 prep=replace_once(prep,anchor,anchor+'\n'+(ROOT/'live-setup.js').read_text())
 prep=replace_once(prep,'  toolsToggle.onclick=()=>{showQuick(false);showTools(!toolsOpen);};',
   '  toolsToggle.onclick=()=>{showAnimal(false);showQuick(false);showTools(!toolsOpen);};')
 prep=replace_once(prep,"    const open=quickPanel.hidden;\n    showTools(false);","    const open=quickPanel.hidden;\n    showAnimal(false);\n    showTools(false);")
 prep=replace_once(prep,"    if(mode!=='video'){showQuick(false);showMakeup(false);}","    animalToggle.disabled=!track;\n    if(mode!=='video'){showAnimal(false);showQuick(false);showMakeup(false);}")
 prep=replace_once(prep,"    if(!quickPanel.hidden){showQuick(false);quickToggle.focus({preventScroll:true});}","    if(!animalPanel.hidden){finishAnimal();}\n    else if(!quickPanel.hidden){showQuick(false);quickToggle.focus({preventScroll:true});}")
 source=source[:start]+prep+source[end:]
 source=replace_once(source,"""    const panel=$('camera-quick-panel');
    if(panel&&!panel.hidden){""","""    const animalPanel=$('camera-animal-panel');
    if(animalPanel&&!animalPanel.hidden){
      animalPanel.hidden=true;
      const button=$('screen').querySelector('[data-camera-animal-toggle]');
      button?.setAttribute('aria-expanded','false');
      $('capture-creation-tools')?.querySelector('summary')?.focus({preventScroll:true});
      return;
    }
    const panel=$('camera-quick-panel');
    if(panel&&!panel.hidden){""")
 return source

if __name__=='__main__':
 parser=argparse.ArgumentParser()
 for n in ('response','headers','output'):parser.add_argument(n,type=Path)
 a=parser.parse_args()
 original=extract(a.response.read_bytes(),a.headers.read_bytes())
 a.output.write_text(integrate(original.decode()))
