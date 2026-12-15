import argparse
from email import policy
from email.parser import BytesParser
import hashlib
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parent
MODULE = 'cloudflare-entry.js'
BASE_SHA = '59072ab2e8529dcec2614ab2fbe01d5bae19959fcb06f745cff8be6346bb345a'


def replace(source, old, new):
    if source.count(old) != 1:
        raise ValueError('Point d’intégration inattendu : ' + old.splitlines()[0][:80])
    return source.replace(old, new, 1)


def bundle_renderer():
    renderer = (ROOT / 'effets.mjs').read_text()
    renderer = re.sub(r'^export ', '', renderer, flags=re.M)
    return ('const artisticMakeup = (() => {\n' + renderer +
            '\nreturn { effects, effectSettings, paintMakeup, oval };\n})();\n')


def update_catalog(html, renderer):
    html = replace(html, '</style>', (ROOT / 'catalogue.css').read_text() + '</style>')
    html = replace(html, '<script>\n', '<script>\n' + renderer)
    html = replace(html, 'const colorsFor=',
                   (ROOT / 'catalogue.js').read_text() + '\nconst colorsFor=')
    html = replace(html, '      restoreColors(event.data.values);',
                   '''      if (Array.isArray(event.data.values)) restoreColors(event.data.values);
      else showArtisticLook(event.data.values, false);''')
    html = replace(html, '''  const colors=colorsFor();
  const key=JSON.stringify(colors);''', '''  const colors=artisticLook ?? colorsFor();
  const key=JSON.stringify(colors);''')
    html = replace(html, 'function restoreColors(colors){',
                   'function restoreColors(colors){\n  showArtisticLook(null, false);')
    html = replace(html, 'colors.some(([,amount])=>amount)?',
                   'makeupEnabled(colors)?')
    html = replace(html, '''applyLook.addEventListener('click',async()=>{
  const colors=colorsFor();''', '''applyLook.addEventListener('click',async()=>{
  const colors=artisticLook ?? colorsFor();''')
    html = replace(html, 'if(colors.some(([,amount])=>amount))await favoritesRequest',
                   'if(makeupEnabled(colors))await favoritesRequest')
    html = replace(html, '''function showFavoriteChoices(favorites){''',
                   '''function showFavoriteChoices(favorites, builtIn = []){
  const choices = [...builtIn, ...favorites];
  const stock = new Set(builtIn);''')
    html = replace(html, 'favoritesStatus.textContent=favorites.length?',
                   'favoritesStatus.textContent=choices.length?')
    html = replace(html, '''  const items=favorites.map((colors,index)=>{
    const item=button(sharedView?'Effet '+(index+1):'Favori '+(favorites.length-index),'favorite-look');''',
                   '''  const items=choices.map((colors,index)=>{
    const art = !Array.isArray(colors);
    const name = art ? artisticMakeup.effects.find(effect => effect.id === colors.id)?.name : null;
    const builtInEffect = stock.has(colors);
    const item=button(name ?? (sharedView?'Effet '+(index+1):'Favori '+(favorites.length-index)), 'favorite-look');''')
    html = replace(html, 'for(const [shade,amount] of colors)', 'for(const [shade,amount] of (art ? [] : colors))')
    html = replace(html, '    item.append(label,palette);', '''    if (art) item.append(artisticThumbnail(colors), label);
    else item.append(label, palette);
    if (builtInEffect) {
      const action = document.createElement('span');
      action.className = 'use-artistic-effect';
      action.textContent = 'Utiliser cet effet';
      item.append(action);
      item.setAttribute('aria-label', action.textContent + ' · ' + name);
      item.addEventListener('click', () => {
        closeFavorites(false);
        showArtisticLook(colors);
        showView('makeup');
        artColors[0].focus({preventScroll:true});
      });
      return item;
    }''')
    html = replace(html, '''  try{
    const response=await favoritesRequest(null,category);
    if(request===listing)showFavoriteChoices(response.effects);
  }catch{
    if(request===listing)favoritesStatus.textContent='Impossible de charger les effets. Réessaie.';
  }''', '''  const builtIn = artisticChoices(category);
  showFavoriteChoices([], builtIn);
  if (!builtIn.length) favoritesStatus.textContent = 'Chargement…';
  try{
    const response=await favoritesRequest(null,category);
    if(request===listing)showFavoriteChoices(response.effects, builtIn);
  }catch{
    if(request===listing)favoritesStatus.textContent='Impossible de charger les effets des autres comptes.';
  }''')
    html = replace(html, '''{type:'tv-makeup-look',values:colorsFor()}''',
                   '''{type:'tv-makeup-look',values:artisticLook ?? colorsFor()}''')
    html = replace(html, '''    restoreColors(colors);
    confirmLook(colors);''', '''    if (Array.isArray(colors)) {
      restoreColors(colors);
      confirmLook(colors);
    } else {
      closeFavorites(false);
      showArtisticLook(colors);
      showView('makeup');
      artColors[0].focus({preventScroll:true});
    }''')
    return replace(html, '''    restoreColors(effect.values);
    confirmLook(effect.values,true);''', '''    if (Array.isArray(effect.values)) {
      restoreColors(effect.values);
      confirmLook(effect.values,true);
    } else {
      closeFavorites(false);
      showArtisticLook(effect.values);
      showView('makeup');
    }''')


def update_camera(script, renderer):
    script = replace(script, 'function draw(ctx,x,y,w,h){\n  if (!landmarks || !look.length) return;',
                     '''function draw(ctx,x,y,w,h){
  if (!landmarks) return;
  if (!Array.isArray(look)) {
    ctx.save();
    try {
      ctx.filter = 'none';
      artisticMakeup.paintMakeup(ctx, landmarks, {x,y,width:w,height:h}, look);
    } finally { ctx.restore(); }
    return;
  }
  if (!look.length) return;''')
    script = replace(script, 'const enabled=values.some(([,amount])=>amount);',
                     'const enabled=Array.isArray(values) ? values.some(([,amount])=>amount) : values.intensity>0;')
    start = script.index('  const values=event.data?.values;')
    stop = script.index('  pendingLook=values;', start)
    script = script[:start] + '''  if (!['tv-makeup-look','tv-makeup-apply'].includes(type)) return;
  const input = event.data.values;
  const values = Array.isArray(input)
    ? (input.length === 4 && input.every(entry => Array.isArray(entry) && entry.length === 2 &&
        typeof entry[0] === 'string' && /^#[0-9a-f]{6}$/i.test(entry[0]) &&
        Number.isFinite(entry[1]) && entry[1] >= 0 && entry[1] <= 100) ? input : null)
    : artisticMakeup.effectSettings(input?.id, input ?? {});
  if (!values) return;
''' + script[stop:]
    script = replace(script, 'active:()=>Boolean(video&&look.length),',
                     'active:()=>Boolean(video && (Array.isArray(look) ? look.length : look.intensity)),')
    return renderer + script


def update_server(source, renderer):
    start = source.index('  if (!Array.isArray(input?.values)', source.index('async function makeupFavorites('))
    stop = source.index("  if(input.action==='use'){", start)
    old = source[start:stop]
    # Keep the existing validation and canonical representation for natural makeup.
    old = old.replace('  const settings=', '  settings=', 1)
    indented = ''.join('  ' + line if line.strip() else line for line in old.splitlines(keepends=True))
    source = source[:start] + '''  let settings;
  if (input?.values && !Array.isArray(input.values)) {
    const requested = input.values;
    const effect = artisticMakeup.effectSettings(requested.id, requested);
    if (!effect || !Number.isInteger(requested.intensity) || effect.intensity !== requested.intensity ||
        !Array.isArray(requested.colors)) {
      return json({error:'Maquillage invalide.'},400);
    }
    if (!effect.intensity) return json({saved:false});
    settings = JSON.stringify(effect);
  } else {
''' + indented + '  }\n' + source[stop:]
    return replace(source, 'const makeupEffectCategories=', renderer + '\nconst makeupEffectCategories=')


def update_literal(source, name, transform):
    pattern = re.compile(r'^const ' + name + r' = (".*");$', re.M)
    matches = list(pattern.finditer(source))
    if len(matches) != 1:
        raise ValueError('Module introuvable ou doublonné : ' + name)
    match, = matches
    updated = transform(json.loads(match[1]))
    return source[:match.start(1)] + json.dumps(updated, ensure_ascii=True) + source[match.end(1):]


def extract(data, headers):
    content_type = next(line for line in headers.splitlines() if line.lower().startswith(b'content-type:'))
    message = BytesParser(policy=policy.default).parsebytes(content_type + b'\r\n\r\n' + data)
    parts = list(message.iter_parts())
    if len(parts) != 1 or parts[0].get_param('name', header='content-disposition') != MODULE:
        raise ValueError('Le Worker ne contient plus exactement le module attendu.')
    return parts[0].get_payload(decode=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('response', type=Path)
    parser.add_argument('headers', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    original = extract(args.response.read_bytes(), args.headers.read_bytes())
    if hashlib.sha256(original).hexdigest() != BASE_SHA:
        raise ValueError('Le code du Worker a changé depuis sa vérification.')
    source = original.decode()
    renderer = bundle_renderer()
    source = update_literal(source, 'makeupCatalogPage', lambda html: update_catalog(html, renderer))
    source = update_literal(source, 'cameraMakeupScript', lambda script: update_camera(script, renderer))
    args.output.write_text(update_server(source, renderer))


if __name__ == '__main__':
    main()
