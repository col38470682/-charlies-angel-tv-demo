"""Dégage la caméra pendant la préparation du direct."""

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

BASE_SHA = '35e8dea7d47e0c2a44460dde12167a416495b837e670d8219c5866c715e59b2b'

STYLES = """
.live-camera-preview{
  --prelive-left:max(.6rem,env(safe-area-inset-left));
  --prelive-right:max(.6rem,env(safe-area-inset-right));
  --prelive-top:max(.65rem,env(safe-area-inset-top));
  --prelive-bottom:max(.65rem,env(safe-area-inset-bottom));
}
.live-preparation-main{
  position:absolute;z-index:3;inset:auto 0 var(--prelive-bottom);width:max-content;
  max-width:calc(100% - 1.2rem);margin-inline:auto;
  display:grid;justify-items:center;gap:.35rem;pointer-events:none
}
.live-preparation-main>*{pointer-events:auto}
.live-preparation-main h2,.live-preparation-main [role=status]{
  margin:0;padding:.38rem .65rem;border-radius:.7rem;background:#0c131fe8;color:#fff
}
.live-camera-preview[data-live-mode] #live-camera-settings-title{
  position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;padding:0
}
.live-preparation-main .live-camera-preview-actions{margin:0;gap:.35rem}
.live-preparation-main [data-countdown-start],.live-camera-preview [data-prelive-tools-toggle]{min-height:44px}
.live-preparation-main .pill,[data-prelive-cancel-area] .pill{background:#111a28e8;color:#fff8e8}
.live-preparation-rail{
  position:absolute;z-index:2;top:var(--prelive-top);
  bottom:calc(var(--prelive-bottom) + 9.5rem);
  display:flex;flex-direction:column;align-items:start;gap:.4rem;
  overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;
  text-align:left
}
#live-preparation-left{left:var(--prelive-left);width:min(12.5rem,42%)}
#live-preparation-right{right:var(--prelive-right);width:min(13rem,44%);align-items:end}
#live-preparation-right:has(.live-makeup-settings:not([hidden])){width:min(23rem,calc(100% - 5rem))}
.live-preparation-rail :is(button,select){max-width:100%}
.live-preparation-rail .live-camera-preview-fields{
  display:grid;justify-items:start;gap:.55rem;margin:0;padding:.55rem;
  border-radius:.7rem;background:#0c131fe8;color:#fff
}
.live-preparation-rail .live-camera-preview-fields label{display:block;max-width:100%}
.live-preparation-rail select{font:inherit;max-width:100%}
.live-preparation-rail .live-camera-preview-actions{margin:0}
.live-preparation-rail .live-makeup-settings{
  box-sizing:border-box;width:100%;margin:0;padding:.5rem;border-radius:.8rem;background:#0c131fe8;color:#fff
}
.live-preparation-rail .live-makeup-settings fieldset{margin-inline:0}
[data-prelive-cancel-area]{display:none}
.live-camera-preview[data-live-counting]>[data-prelive-cancel-area]{
  display:block;position:absolute;z-index:3;bottom:var(--prelive-bottom);left:50%;transform:translateX(-50%);
  width:max-content;max-width:calc(100% - 1.2rem)
}
@media(max-height:480px) and (orientation:landscape){
  .live-preparation-rail{bottom:calc(var(--prelive-bottom) + 1rem)}
  #live-preparation-left{width:min(11rem,27%)}
  #live-preparation-right{width:min(11rem,27%)}
  #live-preparation-right:has(.live-makeup-settings:not([hidden])){width:min(18rem,36%)}
}
"""


def integrate(source):
    source = replace_once(source, '.live-camera-preview-panel h2{', STYLES + '.live-camera-preview-panel h2{')
    start = source.index('function openLivePreparation(')
    end = source.index('\nasync function startLive(', start)
    prep = source[start:end]
    main_start = prep.index("    '<section class=\"live-camera-preview-panel\"")
    makeup_start = prep.index("      '<div class=\"live-camera-preview-actions\" data-live-makeup-action")
    fields_start = prep.index("      '<div class=\"live-camera-preview-fields\" data-mode-fields")
    launch_start = prep.index("      '<div class=\"live-camera-preview-actions\"><button type=\"button\" class=\"solid\"")
    countdown_start = prep.index("    '<div class=\"live-countdown-board\"", launch_start)
    main = prep[main_start:makeup_start].replace(
        "'<section class=\"live-camera-preview-panel\"><div data-camera-settings>'",
        "'<section data-camera-settings><div class=\"live-preparation-main\">'")
    makeup = prep[makeup_start:fields_start]
    fields = prep[fields_start:launch_start]
    studio_link = next(line.strip().split("+'</div>")[0] for line in prep[launch_start:countdown_start].splitlines()
                       if "liveStudioLink(" in line)
    layout = main + """      '<button type="button" class="solid" data-countdown-start hidden>Confirmer et lancer</button>'+
      '<button type="button" class="pill" data-prelive-tools-toggle aria-expanded="false" aria-controls="live-preparation-left live-preparation-right">Outils du direct</button></div>'+
      '<aside class="live-preparation-rail" id="live-preparation-left" aria-label="Réglages du direct" hidden>'+
""" + fields + """      '<button type="button" class="pill" data-countdown-cancel>Annuler le lancement</button></aside>'+
      '<aside class="live-preparation-rail" id="live-preparation-right" aria-label="Outils vidéo du direct" hidden>'+
""" + makeup + '      ' + studio_link + """+'</aside></section>'+
    '<div data-prelive-cancel-area></div>'+
"""
    prep = prep[:main_start] + layout + prep[countdown_start:]
    prep = replace_once(prep, "  const makeupToggle=query('[data-live-makeup-toggle]');", """  const toolsToggle=query('[data-prelive-tools-toggle]');
  const leftTools=query('#live-preparation-left');
  const rightTools=query('#live-preparation-right');
  const cancelButton=query('[data-countdown-cancel]');
  let toolsOpen=false;
  function showTools(open){
    toolsOpen=open;
    toolsToggle.setAttribute('aria-expanded',String(open));
    leftTools.hidden=!open;
    rightTools.hidden=!open;
  }
  toolsToggle.onclick=()=>showTools(!toolsOpen);
  const makeupToggle=query('[data-live-makeup-toggle]');""")
    prep = replace_once(prep, """  dialog.addEventListener('cancel',event=>{event.preventDefault();cancel();});
  query('[data-countdown-cancel]').onclick=cancel;""", """  dialog.addEventListener('cancel',event=>{
    event.preventDefault();
    if(toolsOpen){showTools(false);toolsToggle.focus({preventScroll:true});}
    else cancel();
  });
  cancelButton.onclick=cancel;""")
    prep = replace_once(prep, "      query('[data-camera-settings]').hidden=true;", """      showTools(false);
      dialog.setAttribute('data-live-counting','');
      query('[data-prelive-cancel-area]').append(cancelButton);
      query('[data-camera-settings]').hidden=true;""")
    return source[:start] + prep + source[end:]


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    for name in ('response', 'headers', 'output'):
        parser.add_argument(name, type=Path)
    args = parser.parse_args()
    original = extract(args.response.read_bytes(), args.headers.read_bytes())
    if hashlib.sha256(original).hexdigest() != BASE_SHA:
        raise ValueError('Le code du Worker a changé depuis sa vérification.')
    args.output.write_text(integrate(original.decode()))
