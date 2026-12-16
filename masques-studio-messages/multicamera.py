"""Instrument the Studio source with strict local anchors, never remote retrieval."""
from pathlib import Path
import json
import re
import subprocess

ROOT=Path(__file__).resolve().parent

def once(s,a,b):
    if s.count(a)!=1:raise ValueError('Ancrage Studio inattendu : '+a[:100])
    return s.replace(a,b,1)

def choose(s,anchors,replacement):
    present=[a for a in anchors if s.count(a)==1]
    if len(present)!=1:raise ValueError('Ancrages Studio non reconnus : '+', '.join(anchors))
    return once(s,present[0],replacement(present[0]))

def remote_script(script):
    if 'function studioMaskControl(' in script:raise ValueError('Studio multicaméra déjà modifié.')
    start=script.index('  function localCameraPreview(){')
    end=script.index('  async function cameraPage(',start)
    local=script[start:end]
    original_local=local
    # The scope identifies the Studio draft, not an account or private camera image.
    local=once(local,"    status.setAttribute('role','status');",
        "    status.setAttribute('role','status');\n"
        "    const masks=studioMaskControl(preview,status,{scope:new URLSearchParams(location.hash.slice(1)).get('studio')||'',recording:()=>Boolean(typeof recorder!=='undefined'&&recorder?.state==='recording')});")
    # Hook the exact original camera source; do not acquire a second camera.
    local=choose(local,['preview.srcObject=result;','preview.srcObject=stream;','preview.srcObject=candidate;'],
        lambda a:a+'\n      masks.setStream('+a.split('=')[1].rstrip(';')+');')
    local=once(local,'      preview.srcObject=null;','      masks.setStream(null);\n      preview.srcObject=null;')
    # Place after existing optics controls and before status; retain the original arrangement.
    panel_appenders=['panel.append(title,toggle,frame,optics.toolbar,status);',
                     'panel.append(title,controls,frame,optics.toolbar,status,download);']
    local=choose(local,panel_appenders,lambda a:a.replace('optics.toolbar,status','optics.toolbar,masks.root,status'))
    if 'new MediaRecorder(new MediaStream(tracks))' in original_local:
        if 'let micStream,micVersion=0,recorder,downloadUrl;' not in original_local:
            raise ValueError("Enregistreur Studio non reconnu.")
        # The current Studio records a composite of the local video and an independent mic.
        local=once(local,"typeof recorder!=='undefined'&&recorder?.state==='recording'","recorder")
        local=once(local,"      const tracks=[...(stream?.getVideoTracks()??[]),...(micStream?.getAudioTracks()??[])].filter(track=>track.readyState==='live');",
          """      let videoTracks=[];
      try{if(stream)videoTracks=masks.recordStream(stream).getVideoTracks();}
      catch(error){status.textContent=error.message;return;}
      const tracks=[...videoTracks,...(micStream?.getAudioTracks()??[])].filter(track=>track.readyState==='live');""")
        local=once(local,'      toggle.hidden=suspended;', '      toggle.hidden=suspended;\n      masks.root.hidden=suspended||started;')
    elif re.search(r'\b(MediaRecorder|recording|recorder|enregistrer)\b',original_local,re.I):
        raise ValueError('Enregistreur Studio non reconnu.')
    script=script[:start]+(ROOT/'multicamera.js').read_text()+'\n'+local+script[end:]
    # Second camera (or any device linked by Studio): direct LiveKit publication.
    start=script.index('  async function cameraPage(')
    end=script.index('  const rightsLabels',start)
    remote=script[start:end]
    remote=once(remote,'    output.append(optics.toolbar);',
        "    output.append(optics.toolbar);\n    const masks=studioMaskControl(preview,document.createElement('p'));\n    output.append(masks.root);")
    remote=once(remote,'      cameraTrack?.attach(preview);','      cameraTrack?.attach(preview);\n      masks.setTrack(cameraTrack);')
    remote=once(remote,'      cameraTrack=null;\n      frame.hidden=','      masks.setTrack(null);\n      cameraTrack=null;\n      frame.hidden=')
    remote=once(remote,'if(!state.video){cameraTrack=null;', 'if(!state.video){masks.setTrack(null);cameraTrack=null;')
    return script[:start]+remote+script[end:]

def integrate_multicamera(source):
    # The worker stores Studio JS as a single literal. Only evaluate that literal locally.
    marker='var remoteStudioScript = '
    if source.count(marker)!=1:raise ValueError('Script Studio introuvable.')
    start=source.index(marker)+len(marker)
    if source[start]=='`':
        m=re.search(r'(?m)^`;$',source[start:])
        if not m:raise ValueError('Fin du script Studio introuvable.')
        end=start+m.end()-1
        literal=source[start:end]
        if re.search(r'(?<!\\)\$\{',literal):raise ValueError('Script Studio dynamique : édition manuelle requise.')
        result=subprocess.run(['node','--input-type=module'],input='process.stdout.write('+literal+');',capture_output=True,text=True,check=True)
        script=result.stdout
    elif source[start]=='"':
        script,offset=json.JSONDecoder().raw_decode(source[start:]);end=start+offset
    else:raise ValueError('Format du script Studio non reconnu.')
    script=remote_script(script)
    return source[:start]+json.dumps(script,ensure_ascii=True)+source[end:]
