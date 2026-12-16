"""Déplace les commandes secondaires de la caméra de publication sur les côtés."""

import argparse
import hashlib
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'studio-photo-video-test'))
try:
    from integrer_studio_photo import extract, replace_once
except ModuleNotFoundError:
    sys.path.insert(0, str(Path('.reprise-worker/studio-deploiement').resolve()))
    from integrer_studio_photo import extract, replace_once

BASE_SHA = 'cc816a2f38966382a1186f586a4f8e1a10835d844ab2ac1b746551b412039dbc'

LAYOUT = r"""
.studio-capture.studio-camera{
  --capture-edge-left:max(.55rem,env(safe-area-inset-left));
  --capture-edge-right:max(.55rem,env(safe-area-inset-right));
  --capture-edge-top:max(.65rem,env(safe-area-inset-top));
  --capture-edge-bottom:max(.65rem,env(safe-area-inset-bottom));
  display:block;
}
section.studio-capture.studio-camera:has(#capture-creation-tools)>.studio-views{inset:0;height:auto;width:auto}
.studio-capture>.studio-capture-controls{
  position:absolute;inset:auto 0 calc(var(--capture-edge-bottom) + 3.25rem);margin-inline:auto;
  width:min(calc(100% - 1.1rem),28rem);justify-items:center;pointer-events:none
}
.studio-capture-controls>:not([hidden]){pointer-events:auto}
.studio-capture .studio-capture-actions{display:grid;grid-template-columns:auto}
.studio-capture:not([data-recording]) .studio-video-progress{display:none}
.studio-capture .studio-video-progress{width:min(100%,17rem);box-sizing:border-box}
.studio-capture[data-recording]>.studio-capture-controls{bottom:var(--capture-edge-bottom)}
.studio-capture #capture-creation-tools>summary{
  position:absolute;z-index:5;left:50%;transform:translateX(-50%);
  bottom:var(--capture-edge-bottom);max-width:calc(100% - 1.1rem);white-space:nowrap
}
.studio-capture #capture-creation-tools:not([open])>.studio-capture-rail{display:none}
.studio-capture #capture-creation-tools>.studio-capture-rail{
  position:absolute;z-index:3;top:var(--capture-edge-top);
  bottom:calc(var(--capture-edge-bottom) + 9rem);
  margin:0;min-height:0;max-height:none;
  display:flex;flex-direction:column;align-items:start;gap:.35rem;
  overflow:auto;overscroll-behavior:contain;scrollbar-width:thin
}
.studio-capture #capture-creation-tools>.studio-capture-left{
  left:var(--capture-edge-left);width:min(15rem,38%)
}
.studio-capture #capture-creation-tools>.studio-capture-tools{
  right:var(--capture-edge-right);width:min(16rem,44%);align-items:end
}
.studio-capture #capture-creation-tools>.studio-capture-tools:has(#studio-makeup-filter[open]){
  width:min(24rem,calc(100% - 4rem));z-index:4
}
.studio-capture-rail>.icon-button{min-width:44px}
.studio-capture-rail .studio-capture-shortcuts{justify-items:end}
.studio-capture-rail .studio-capture-creation-content{padding:.5rem;max-height:none}
.studio-capture-rail .studio-capture-creation-content .studio-quick-list{max-width:100%}
.studio-capture-rail .studio-capture-creation-content .studio-quick-list button{flex-basis:100%}
.studio-capture-rail .studio-capture-creation-content .live-controls{display:grid}
.studio-capture-rail :is(summary,button){max-width:100%;white-space:normal;overflow-wrap:anywhere}
.studio-capture-rail>.studio-capture-more[open]{width:100%}
.studio-capture .studio-capture-tools .studio-makeup-frame{max-width:100%;width:100%}
@media(max-height:480px) and (orientation:landscape){
  .studio-capture #capture-creation-tools>.studio-capture-rail{bottom:calc(var(--capture-edge-bottom) + 3rem);width:min(13rem,29%)}
  .studio-capture #capture-creation-tools>.studio-capture-tools:has(#studio-makeup-filter[open]){width:min(20rem,48%)}
}
"""

MARKUP = r"""    if(immersive)return '<section class="studio-camera studio-capture" aria-label="Caméra de publication" data-capture-ticket="'+captureRequest+'">'+
      views+'<div class="studio-capture-controls">'+
      '<small class="studio-capture-note" id="studio-camera-status" role="status"></small>'+
      '<button type="button" class="pill" id="choose-gallery" hidden>Confirmer et ouvrir la galerie</button>'+
      (photo?'':'<button type="button" class="pill" id="open-native-studio-video" hidden>Caméra du téléphone</button><input type="file" id="studio-native-video" accept="video/*" capture="environment" hidden>')+
      publicationTabs+videoProgress+'<div class="studio-capture-actions">'+shutter+'</div></div>'+
      '<details id="capture-creation-tools"><summary class="pill">Outils de création</summary>'+
      '<aside class="studio-capture-rail studio-capture-left" aria-label="Outils de création à gauche">'+
      iconButton('close','Fermer la caméra','data-exit-studio-camera')+
      '<button type="button" class="pill" data-sound-catalog="studio">'+buttonLabel('music',draft.sound?'Changer le son':'Choisir un son')+'</button>'+
      iconButton('imageStatus','Galerie','id="new-publication"')+studioCreationTools(locked)+'</aside>'+
      '<aside class="studio-capture-rail studio-capture-tools" aria-label="Outils de création à droite">'+flip+tools+
      '<div class="studio-capture-shortcuts"><button type="button" class="pill" data-open-studio-text>Texte</button>'+
      '<button type="button" class="pill" data-studio-mode="live">En direct</button>'+
      '<button type="button" class="pill" data-studio-mode="live-studio">Studio</button></div></aside></details>'+
      studioGalleryInput(locked)+
      (homeCreateCamera?'<input type="file" id="create-native-camera" accept="image/*" capture="environment" hidden>':'')+'</section>';
"""


def integrate(source):
    start = source.index("    if(immersive)return '<section")
    end = source.index("    return '<div", start)
    source = source[:start] + MARKUP + source[end:]
    source = replace_once(source, '.studio-photo-step[open]{', LAYOUT + '.studio-photo-step[open]{')
    old_tools = '<details id="capture-creation-tools"><summary class="pill">Outils de cr'+chr(92)+'xE9ation</summary>'
    source = replace_once(source, old_tools,
        '<details class="studio-capture-more"><summary class="pill">Plus d’options</summary>')
    source = replace_once(source, '''    text.open=true;
    text.querySelector('textarea').focus();''',
        '''    text.closest('.studio-capture-more').open=true;
    text.open=true;
    text.querySelector('textarea').focus();''')
    source = replace_once(source, '''  if(target instanceof HTMLDetailsElement)target.open=true;''',
        '''  if(target instanceof HTMLDetailsElement){
    const drawer=target.closest('#capture-creation-tools');
    if(drawer)drawer.open=true;
    target.open=true;
  }''')
    source = replace_once(source, '''  $('screen').querySelector('[data-exit-studio-camera]')?.focus({preventScroll:true});''',
        '''  $('screen').querySelector('#capture-creation-tools > summary')?.focus({preventScroll:true});''')
    source = replace_once(source, '''    event.preventDefault();
    exitPublicationCamera();''',
        '''    event.preventDefault();
    const drawer=$('capture-creation-tools');
    if(drawer?.open){drawer.open=false;drawer.querySelector('summary').focus({preventScroll:true});return;}
    exitPublicationCamera();''')
    source = replace_once(source, '''    if(tools)tools.open=true;
    $('studio-media-access').querySelector('input:checked')?.focus();''',
        '''    if(tools){
      tools.open=true;
      tools.querySelector('.studio-capture-more').open=true;
    }
    $('studio-media-access').querySelector('input:checked')?.focus();''')
    source = replace_once(source, '''      if(tools)tools.open=true;
      $('studio-media-access').open=true;''',
        '''      if(tools){
        tools.open=true;
        tools.querySelector('.studio-capture-more').open=true;
      }
      $('studio-media-access').open=true;''')
    return source


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    for name in ('response', 'headers', 'output'):
        parser.add_argument(name, type=Path)
    args = parser.parse_args()
    original = extract(args.response.read_bytes(), args.headers.read_bytes())
    if hashlib.sha256(original).hexdigest() != BASE_SHA:
        raise ValueError('Le code du Worker a changé depuis sa vérification.')
    args.output.write_text(integrate(original.decode()))
