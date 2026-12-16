"""Ajoute le studio photo et vidéo au Worker de test."""
import argparse
import base64
from email import policy
from email.parser import BytesParser
import gzip
import hashlib
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parent
MODULE = 'cloudflare-entry.js'
BASE_SHA = 'bb635fa876db783d67ea2ea858ca56cf2c196213daf6ec56362e8d815f5c9323'
STUDIO_ROUTE = '/studio/maquillage-photo-video'


def extract(data, headers):
    content_type = next(line for line in headers.splitlines() if line.lower().startswith(b'content-type:'))
    message = BytesParser(policy=policy.default).parsebytes(content_type + b'\r\n\r\n' + data)
    parts = list(message.iter_parts())
    if len(parts) != 1 or parts[0].get_param('name', header='content-disposition') != MODULE:
        raise ValueError('Le Worker ne contient plus le module attendu.')
    return parts[0].get_payload(decode=True)


def replace_once(source, old, new):
    if source.count(old) != 1:
        raise ValueError('Point d’intégration inattendu : ' + old)
    return source.replace(old, new, 1)


def integrate(source):
    brochure = gzip.decompress(base64.b64decode((ROOT/'studio-photo-video.html.gz.b64').read_bytes())).decode()
    old = re.search(r'^const makeupCatalogPage = (".*");$', source, re.M)
    if not old:
        raise ValueError('Le menu du maquillage est introuvable.')
    html = replace_once(json.loads(old[1]), '<div id="makeup-editor" hidden>',
        f'<p class="studio-photo-link"><a href="{STUDIO_ROUTE}" target="_top">Studio maquillage · Photo et vidéo</a></p>\n<div id="makeup-editor" hidden>')
    html = replace_once(html, '</style>', '''
.studio-photo-link{margin:.6rem 0}
.studio-photo-link a{display:inline-block;padding:.4rem .65rem;color:var(--cream,#f5e7c6);background:#322735;border:1px solid #8d6e74;border-radius:.55rem;text-decoration:none}
</style>''')
    source = source[:old.start(1)] + json.dumps(html,ensure_ascii=True) + source[old.end(1):]
    source = replace_once(source, '["/studio/", "/studio/maquillage", "/api/studio/maquillage/favoris"',
        f'["/studio/", "/studio/maquillage", "{STUDIO_ROUTE}", "/api/studio/maquillage/favoris"')
    anchor = "  if (url.pathname === '/studio/maquillage') {"
    return replace_once(source, anchor, f"""  if (url.pathname === '{STUDIO_ROUTE}') {{
    if (request.method !== 'GET') return new Response(null, {{status:405,headers:{{Allow:'GET'}}}});
    return new Response(studioPhotoVideoPage, {{
      headers:{{'content-type':'text/html; charset=utf-8','cache-control':'private, no-store',
                'referrer-policy':'no-referrer','x-content-type-options':'nosniff'}}
    }});
  }}
""" + anchor).replace('async function remoteStudio(request, env, url) {',
    'const studioPhotoVideoPage = ' + json.dumps(brochure,ensure_ascii=True) + ';\n\nasync function remoteStudio(request, env, url) {',1)


def main():
    parser=argparse.ArgumentParser()
    for name in ('response','headers','output'):
        parser.add_argument(name,type=Path)
    args=parser.parse_args()
    original=extract(args.response.read_bytes(),args.headers.read_bytes())
    if hashlib.sha256(original).hexdigest()!=BASE_SHA:
        raise ValueError('Le code du Worker a changé depuis sa vérification.')
    args.output.write_text(integrate(original.decode()))


if __name__=='__main__':
    main()
