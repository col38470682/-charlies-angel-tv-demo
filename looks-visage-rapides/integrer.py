"""Ajoute les looks complets dans la caméra de publication et avant le direct."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent / 'studio-photo-video-test'))
try:
    from integrer_studio_photo import extract, replace_once
except ModuleNotFoundError:
    sys.path.insert(0, str(Path('.reprise-worker/studio-deploiement').resolve()))
    from integrer_studio_photo import extract, replace_once

BASE_SHA = 'd3e20a4a30775a0b8b5bb46ff6e3bee387d354349516f1d5e877442bd989fd12'

CSS = """
.quick-look-panel{
  position:absolute;z-index:5;left:50%;transform:translateX(-50%);box-sizing:border-box;
  width:min(31rem,calc(100% - 1.2rem));max-height:min(45dvh,28rem);overflow:auto;
  padding:.65rem;background:#191823f5;color:#fff7eb;border:1px solid #705e77;border-radius:1rem;text-align:left
}
.quick-look-panel h3{margin:0 0 .35rem;font-size:1rem;color:inherit}
.quick-look-panel p:empty{display:none}
.quick-look-panel p{margin:.35rem 0}
.quick-look-strip{display:grid;grid-template-columns:repeat(auto-fit,minmax(4.75rem,1fr));gap:.38rem}
.quick-look-card{
  display:grid;justify-items:center;align-content:start;gap:.25rem;
  min-width:0;padding:.3rem;border:1px solid #746479;border-radius:.65rem;
  color:#fff7eb;background:#2b2432;font:inherit;font-size:.72rem;line-height:1.15
}
.quick-look-card[aria-pressed=true]{border:2px solid #f4c76a;color:#ffe7a6}
.quick-look-portrait{
  width:100%;max-width:4.5rem;aspect-ratio:1;display:grid;place-items:center;border-radius:.38rem;
  background-color:#3b2f46;background-repeat:no-repeat;background-size:300% 300%;font-size:1.75rem
}
.quick-look-panel details{margin-top:.5rem}
.quick-look-panel fieldset{min-width:0;padding:.45rem;margin:.35rem 0;border-radius:.5rem}
.quick-look-panel select{max-width:100%}
.quick-look-panel .ajout,.quick-look-panel li{display:flex;align-items:center;flex-wrap:wrap;gap:.4rem}
.live-camera-preview .quick-look-panel{bottom:calc(var(--prelive-bottom) + 9rem)}
.live-preparation-main .quick-look-actions{display:flex;flex-wrap:wrap;justify-content:center;gap:.35rem}
.studio-capture #capture-creation-tools>summary{left:calc(50% - .2rem);transform:translateX(-100%);max-width:calc(50% - .6rem)}
.studio-capture [data-camera-quick-toggle]{position:absolute;z-index:5;left:calc(50% + .2rem);bottom:var(--capture-edge-bottom)}
.studio-capture [data-camera-quick-panel]{bottom:calc(var(--capture-edge-bottom) + 9.4rem)}
.studio-capture[data-recording] :is([data-camera-quick-toggle],[data-camera-quick-panel]){display:none}
@media(max-height:480px) and (orientation:landscape){
  .live-camera-preview .quick-look-panel,.studio-capture [data-camera-quick-panel]{bottom:calc(var(--capture-edge-bottom,var(--prelive-bottom)) + 3.3rem);left:auto;right:.6rem;transform:none;width:min(18rem,42%);max-height:75dvh}
}
"""

LIVE_BUTTON = """      '<div class="quick-look-actions"><button type="button" class="pill" data-prelive-tools-toggle aria-expanded="false" aria-controls="live-preparation-left live-preparation-right">Outils du direct</button>'+
      '<button type="button" class="pill" data-live-quick-toggle aria-expanded="false" aria-controls="live-quick-panel" hidden>Looks visage</button></div></div>'+
      '<section class="quick-look-panel" id="live-quick-panel" aria-label="Looks visage" hidden><h3>Looks visage</h3><p data-live-quick-status role="status"></p><div data-live-quick-list></div></section>'+
"""

LIVE_SCRIPT = """
  const quickToggle=query('[data-live-quick-toggle]');
  const quickPanel=query('#live-quick-panel');
  function showQuick(open){
    quickPanel.hidden=!open;
    quickToggle.setAttribute('aria-expanded',String(open));
  }
  quickToggle.onclick=async()=>{
    const open=quickPanel.hidden;
    showTools(false);
    showQuick(open);
    if(!open||quickPanel.dataset.loaded)return;
    const feedback=query('[data-live-quick-status]');
    quickPanel.dataset.loaded='true';
    feedback.textContent='Chargement des looks…';
    try{
      const studio=await import('/studio/maquillage-direct.mjs');
      if(closed)return;
      const cards=studio.monterLooksRapides(query('[data-live-quick-list]'),async id=>{
        if(mode!=='video'||!track||confirmed)return;
        ensureMakeup(studio);
        await applyMakeup.pick(id);
        if(closed||mode!=='video'||!track||confirmed)return;
        if(id)void connectMakeup(track);
        showQuick(false);
        quickToggle.focus({preventScroll:true});
      },()=>{
        showQuick(false);
        showTools(true);
        if(makeupPanel.hidden)makeupToggle.click();
        makeupToggle.focus({preventScroll:true});
      });
      query('[data-live-makeup-look]').addEventListener('change',event=>cards.select(event.target.value));
      feedback.textContent='';
    }catch{
      delete quickPanel.dataset.loaded;
      feedback.textContent='Impossible de charger les looks. Referme le panneau, puis réessaie.';
    }
  };
"""

CAMERA_MARKUP = """      '<button type="button" class="pill" data-camera-quick-toggle aria-expanded="false" aria-controls="camera-quick-panel">Looks visage</button>'+
      '<section class="quick-look-panel" id="camera-quick-panel" data-camera-quick-panel aria-label="Looks visage" hidden>'+
      '<h3>Looks visage</h3><p data-camera-quick-status role="status"></p><div data-camera-quick-list></div>'+
      '<details data-camera-quick-custom><summary>Ajuster par zone</summary><div data-camera-quick-zones></div></details></section>'+
"""


def integrate(source):
    looks = json.loads((ROOT / 'looks.json').read_text())
    studio = re.search(r'^const studioPhotoVideoPage = (".*");$', source, re.M)
    html = json.loads(studio[1])
    data = json.loads(re.search(r'^const catalogue=(.+);$', html, re.M)[1])
    options = {option['id']:option['zone'] for option in data['options']}
    assert len({look['id'] for look in looks + data['looks']}) == len(looks) + len(data['looks'])
    assert all(options.get(option) == zone for look in looks for zone, option in look['zones'].items())
    header = json.dumps(looks,ensure_ascii=True,separators=(',',':'))
    camera = re.search(r'^const cameraMakeupScript = (".*");$', source, re.M)
    camera_script = json.loads(camera[1])
    camera_script = replace_once(camera_script, '  if (!Array.isArray(look)) {',
        '  if (look.composite){look.composite.paint(ctx,landmarks,x,y,w,h);return;}\n  if (!Array.isArray(look)) {')
    begin = camera_script.index('async function apply(values,source)')
    end = camera_script.index("\nwindow.addEventListener('message'", begin)
    apply = camera_script[begin:end].replace('reply(source,','report(').replace(
        'async function apply(values,source)', 'async function apply(values,source,report=message=>reply(source,message))')
    camera_script = camera_script[:begin] + apply + camera_script[end:]
    camera_script = replace_once(camera_script, '  active:()=>Boolean(video && (Array.isArray(look) ? look.length : look.intensity)),',
        '  active:()=>Boolean(video && (look.composite ? look.composite.active() : Array.isArray(look) ? look.length : look.intensity)),')
    camera_script += '\n'+(ROOT/'camera-rapide.js').read_text()
    source = source[:camera.start(1)]+json.dumps(camera_script,ensure_ascii=True)+source[camera.end(1):]

    script = re.search(r'^const liveMakeupCamera = (".*");$', source, re.M)
    live = json.loads(script[1])
    live = replace_once(live, '  return async track => {','  const apply = async track => {')
    live = replace_once(live, '  };\n}\n', '  };\n  return Object.assign(apply,{pick:composer.pick});\n}\n')
    live += '\n'+(ROOT/'express.mjs').read_text()
    source = source[:script.start(1)]+json.dumps(live,ensure_ascii=True)+source[script.end(1):]
    source = replace_once(source, '  return renderer+', r'''  const portraits = makeupCatalogPage.match(/data:image\/webp;base64,[A-Za-z0-9+/=]+/)[0];
  const express='const portraitsExpress='+JSON.stringify(portraits)+';\n'+
    'catalogue.looks.unshift(...'+JSON.stringify(expressLooks)+');\n';
  return renderer+''')
    source = replace_once(source, 'function liveMakeupModule() {', 'const expressLooks = '+header+';\nfunction liveMakeupModule() {')
    source = replace_once(source, '    liveMakeupCamera;\n}', '    express+liveMakeupCamera;\n}')
    source = replace_once(source, "  const portraits = makeupCatalogPage.match", r"""  const pick = 'async id=>{for(const button of controls.querySelectorAll("li button"))button.click();for(const item of state.values())item.base=true;for(const input of controls.querySelectorAll("input[type=checkbox]"))input.checked=true;picker.value=id;await reload();}';
  const portraits = makeupCatalogPage.match""")
    source = replace_once(source, 'return {layers:()=>layers};}', "return {layers:()=>layers,pick:'+pick+'};}")
    source = replace_once(source, '.live-camera-preview-panel h2{', CSS+'.live-camera-preview-panel h2{')

    start = source.index('function openLivePreparation(')
    end = source.index('\nasync function startLive(', start)
    prep = source[start:end]
    old = next(line for line in prep.splitlines(keepends=True) if "aria-controls=\"live-preparation-left live-preparation-right\"" in line)
    prep = replace_once(prep, old, LIVE_BUTTON)
    prep = replace_once(prep, '  toolsToggle.onclick=()=>showTools(!toolsOpen);',
        "  toolsToggle.onclick=()=>{showQuick(false);showTools(!toolsOpen);};\n"+LIVE_SCRIPT)
    prep = replace_once(prep, '  let applyMakeup, makeupLoading;', """  let applyMakeup, makeupLoading;
  function ensureMakeup(studio){
    applyMakeup??=studio.ouvrirMaquillage(query('[data-live-makeup-look]'),
      query('[data-live-makeup-zones]'),makeupMessage);
  }""")
    prep = replace_once(prep, """        applyMakeup=studio.ouvrirMaquillage(query('[data-live-makeup-look]'),
          query('[data-live-makeup-zones]'),makeupMessage);""", '        ensureMakeup(studio);')
    prep = replace_once(prep, "    if(mode!=='video')showMakeup(false);",
        """    quickToggle.hidden=mode!=='video';
    quickToggle.disabled=!track;
    if(mode!=='video'){showQuick(false);showMakeup(false);}""")
    prep = replace_once(prep, "    if(toolsOpen){showTools(false);toolsToggle.focus({preventScroll:true});}",
        """    if(!quickPanel.hidden){showQuick(false);quickToggle.focus({preventScroll:true});}
    else if(toolsOpen){showTools(false);toolsToggle.focus({preventScroll:true});}""")
    source = source[:start]+prep+source[end:]
    photo = """      '<details id="capture-creation-tools"><summary class="pill">Outils de création</summary>'+"""
    source = replace_once(source, photo, CAMERA_MARKUP+photo)
    source = replace_once(source, """    const drawer=$('capture-creation-tools');
    if(drawer?.open)""", """    const panel=$('camera-quick-panel');
    if(panel&&!panel.hidden){
      panel.hidden=true;
      const quick=event.target.closest('.studio-capture').querySelector('[data-camera-quick-toggle]');
      quick.setAttribute('aria-expanded','false');
      quick.focus({preventScroll:true});
      return;
    }
    const drawer=$('capture-creation-tools');
    if(drawer?.open)""")
    return source


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    for name in ('response','headers','output'):
        parser.add_argument(name,type=Path)
    args = parser.parse_args()
    original = extract(args.response.read_bytes(),args.headers.read_bytes())
    if hashlib.sha256(original).hexdigest()!=BASE_SHA:
        raise ValueError('Le code du Worker a changé depuis sa vérification.')
    args.output.write_text(integrate(original.decode()))
