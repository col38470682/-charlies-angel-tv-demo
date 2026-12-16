import argparse
from email import policy
from email.parser import BytesParser
import hashlib
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parent
MODULE = 'cloudflare-entry.js'
BASE_SHA = 'ce181454b2032c8991b2d919d7bad36cff772055f3a0f014e0a77b61e1998de3'


RENDERER_START = 'const artisticMakeup = (() => {\n'
RENDERER_END = '\nreturn { effects, effectSettings, paintMakeup, oval };\n})();\n'


def bundle_renderer():
    renderer = re.sub(r'^export ', '', (ROOT / 'effets.mjs').read_text(), flags=re.M)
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


def update_catalog(html, renderer):
    html = update_renderer(html, renderer)
    anchor = '  artisticMakeup.paintMakeup(ctx, landmarks, {width:144,height:104}, settings);'
    if html.count(anchor) != 1:
        raise ValueError('La vignette du catalogue est introuvable.')
    thumbnail_details = """  landmarks[9] = {x: .5, y: 28 / 104};
  for (const [ring, rx, ry] of [[artisticMakeup.outsideLip, 11, 5], [artisticMakeup.insideLip, 8, 1.8]]) {
    ring.forEach((index, position) => {
      const angle = Math.PI + position * 2 * Math.PI / ring.length;
      landmarks[index] = {x: (72 + rx * Math.cos(angle)) / 144, y: (75 + ry * Math.sin(angle)) / 104};
    });
  }
"""
    return html.replace(anchor, thumbnail_details + anchor, 1)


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
    args.output.write_text(update_renderer(source, renderer))


if __name__ == '__main__':
    main()
