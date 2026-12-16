import argparse
from email import policy
from email.parser import BytesParser
import hashlib
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parent
MODULE = 'cloudflare-entry.js'
BASE_SHA = '56638b96006bd41dab1bd0a5ed1ff6f95d15171061e941daf9596d54aa1d5dd9'


def replace_once(source, old, new):
    if source.count(old) != 1:
        raise ValueError('Point d’intégration inattendu : ' + old)
    return source.replace(old, new, 1)


def update_camera(script):
    tracking = (ROOT / 'suivi.mjs').read_text().replace('export function ', 'function ', 1)
    script = tracking + '\n' + script
    script = replace_once(script, '  landmarks=null;\n  look=[];',
                          '  landmarks=null;\n  lastFrame=-Infinity;\n  look=[];')
    script = replace_once(script, '    lastVideoTime=-1;\n    const tick=',
                          '    lastVideoTime=-1;\n    let detectInterval=48;\n    const tick=')
    script = replace_once(script, 'now-lastFrame>=80){\n        lastFrame=now;',
                          'now-lastFrame>=detectInterval){\n        const elapsed=now-lastFrame;\n        lastFrame=now;')
    return replace_once(script, '          landmarks=tracker.detectForVideo(video,now).faceLandmarks[0]||null;',
                        """          const started=performance.now();
          const measured=tracker.detectForVideo(video,now).faceLandmarks[0];
          landmarks=stabilizeFace(landmarks,measured,elapsed);
          // Lower the tracking rate on slower devices, leaving time for rendering video.
          const needed=Math.max(48,Math.min(120,(performance.now()-started)*2.8));
          detectInterval=detectInterval*.8+needed*.2;""")


def update_frame_filters(source):
    source = replace_once(source, "  mono:{label:'Noir et blanc',type:'grayscale',strength:1},",
                          """  mono:{label:'Noir et blanc',type:'grayscale',strength:1},
  portraitWarm:{label:'Portrait chaud',layers:[['sepia',.19],['saturate',1.14],['brightness',1.04]]},
  monoSoft:{label:'Noir et blanc doux',layers:[['grayscale',.92],['sepia',.08],['contrast',.89]]},""")
    return replace_once(source, """  const {type,strength}=cameraFilters[cameraFilter];
  const effects=[];
  if(type&&cameraFilterIntensity){
    const neutral=['contrast','brightness','saturate'].includes(type)?1:0;
    effects.push({type,amount:neutral+(strength-neutral)*cameraFilterIntensity/100});
  }""", """  const {type,strength,layers}=cameraFilters[cameraFilter];
  const effects=[];
  if(cameraFilterIntensity){
    for(const [layer, target] of layers ?? (type ? [[type,strength]] : [])){
      const neutral=['contrast','brightness','saturate'].includes(layer)?1:0;
      effects.push({type:layer,amount:neutral+(target-neutral)*cameraFilterIntensity/100});
    }
  }""")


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
    source = update_literal(original.decode(), 'cameraMakeupScript', update_camera)
    args.output.write_text(update_frame_filters(source))


if __name__ == '__main__':
    main()
