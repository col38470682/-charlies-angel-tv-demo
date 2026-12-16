import argparse
from email import policy
from email.parser import BytesParser
import hashlib
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parent
MODULE = 'cloudflare-entry.js'
BASE_SHA = '135357c15446b717e36c303fff9ce84c9bec05b5e18c0d322f2c584986586d16'


RENDERER_START = 'const artisticMakeup = (() => {\n'
RENDERER_END = '\nreturn { effects, effectSettings, paintMakeup, oval, outsideLip, insideLip };\n})();\n'


def bundle_renderer():
    modules = [(ROOT / name).read_text() for name in ('montures.mjs', 'effets.mjs')]
    renderer = re.sub(r'^export |^import .*?;\n', '', '\n'.join(modules), flags=re.M)
    return (RENDERER_START + renderer +
            '\nreturn { effects, effectSettings, paintMakeup, oval, outsideLip, insideLip };\n})();\n')


def update_renderer(source, renderer):
    # The full Worker has one regular copy. The catalogue and camera store
    # their independent browser copies as escaped strings.
    if source.count(RENDERER_START) != 1 or source.count(RENDERER_END) != 1:
        raise ValueError('Le rendu artistique précédent est introuvable.')
    start = source.index(RENDERER_START)
    stop = source.index(RENDERER_END, start) + len(RENDERER_END)
    return source[:start] + renderer + source[stop:]


def replace_once(source, old, new):
    if source.count(old) != 1:
        raise ValueError('Point d’intégration inattendu : ' + old)
    return source.replace(old, new, 1)


def update_catalog(html, renderer):
    html = update_renderer(html, renderer)
    html = replace_once(html, "['ambiance','Ambiance'],['ia','IA']",
                        "['ambiance','Ambiance'],['lunettes','Lunettes'],['ia','IA']")
    html = replace_once(html, "Ambiance:'ambiance', Fêtes:'fetes', Jeux:'jeux'",
                        "Ambiance:'ambiance', Fêtes:'fetes', Jeux:'jeux', Lunettes:'lunettes'")
    html = replace_once(html,
                        "    artTitle.textContent = artisticMakeup.effects.find(effect => effect.id === artisticLook.id).name;",
                        """    const design = artisticMakeup.effects.find(effect => effect.id === artisticLook.id);
    artTitle.textContent = design.name;
    const labels = design.category === 'Lunettes' ? ['Monture', 'Verres', 'Reflets'] : ['Teinte 1', 'Teinte 2', 'Teinte 3'];
    artColors.forEach((input,index) => {
      input.parentNode.firstChild.textContent = labels[index] + ' ';
    });""")
    return html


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
    source = update_literal(source, 'cameraMakeupScript', lambda script: update_renderer(script, renderer))
    source = replace_once(source, "const makeupEffectCategories=['jeux','fetes','amusant','apparence','musique','ambiance','ia'];",
                          "const makeupEffectCategories=['jeux','fetes','amusant','apparence','musique','ambiance','lunettes','ia'];")
    args.output.write_text(update_renderer(source, renderer))


if __name__ == '__main__':
    main()
