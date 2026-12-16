"""Exerce la préparation du direct et le vrai processeur LiveKit avec une caméra simulée."""
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

code = Path(sys.argv[1]).read_text()
module_route = '/studio/maquillage-direct.mjs'
parts = [
    re.search(r'^const studioPhotoVideoPage = ".*";$', code, re.M)[0],
    re.search(r'^const liveMakeupCamera = ".*";$', code, re.M)[0],
    code[code.index('function liveMakeupModule()'):code.index('async function remoteStudio(')],
]
module = subprocess.check_output(['node', '--input-type=module'], input='\n'.join(parts)+
                                 '\nprocess.stdout.write(liveMakeupModule());', text=True)
studio = json.loads(parts[0].removeprefix('const studioPhotoVideoPage = ')[:-1])
mesh = re.search(r'^const mesh=(.*);$', studio, re.M)[1]
sdk_literal = re.search(r'^var livekitClient = ([\s\S]*?\n`);$', code, re.M)[1]
sdk = subprocess.check_output(['node', '--input-type=module'],
                              input='process.stdout.write('+sdk_literal+');', text=True)
preparation = code[code.index('function openLivePreparation('):code.index('\nasync function startLive(')]
css = code[code.index('.live-countdown.live-camera-preview{'):code.index('.live-stage-requests{')]
html = '<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>'+css+'</style><body>'
html += '<script src="/livekit-client.js"></script><script>'+preparation+'''
const tracks=[];
const liveDraft={facing:'user',videoMic:true};
const accountInitials=()=> 'CA', escapeHTML=s=>s, liveGuestSeats=()=>'', liveStudioLink=()=>'';
const broadcast={room:null}, studioDraft=null;
let selection;
let abort;
window.startFixture=()=>{
  const intent=new AbortController();
  abort=()=>intent.abort();
  selection=undefined;
  const dialog=openLivePreparation(5,0,intent,abort,async()=>{
    const source=document.createElement('canvas');
    source.width=480;
    source.height=480;
    const ctx=source.getContext('2d');
    const paint=()=>{ctx.fillStyle='#9b6b57';ctx.fillRect(0,0,480,480);};
    paint();
    const raw=source.captureStream(30).getVideoTracks()[0];
    const timer=setInterval(paint,33);
    const track=new LivekitClient.LocalVideoTrack(raw,undefined,true);
    const stop=track.stop.bind(track);
    track.stop=()=>{clearInterval(timer);stop();};
    tracks.push({track,raw});
    return track;
  },'video');
  dialog.ready.then(result=>{selection=result;if(result)dialog.dismiss();});
};
window.startFixture();
</script>'''

with sync_playwright() as playwright:
    chrome=playwright.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'))
    page=chrome.new_page(viewport={'width':393,'height':852},is_mobile=True)
    errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    def serve(path, content, kind):
        page.route('https://fixture.test'+path,lambda route:route.fulfill(content_type=kind,body=content))
    serve('/',html,'text/html; charset=utf-8')
    serve('/livekit-client.js',sdk,'text/javascript')
    serve(module_route,module,'text/javascript')
    page.add_init_script('window.fixtureMesh='+mesh)
    page.route('**/vision_bundle.mjs',lambda route:route.fulfill(content_type='text/javascript',
        headers={'Access-Control-Allow-Origin':'*'},body="""
      export const FilesetResolver={forVisionTasks:async()=>({})};
      export const FaceLandmarker={createFromOptions:async()=>({detectForVideo(){
        const points=Array.from({length:478},()=>({x:.5,y:.5}));
        window.fixtureMesh.ids.forEach((id,index)=>{
          const [x,y]=window.fixtureMesh.uv[index]; points[id]={x,y};
        });
        return {faceLandmarks:[points]};
      }})};
    """))
    page.goto('https://fixture.test/')
    assert not errors,errors
    expect(page.get_by_role('dialog',name='Choisir le mode du direct')).to_be_visible()
    makeup=page.get_by_role('button',name='Maquillage',exact=True)
    makeup.click()
    expect(page.get_by_role('group',name='Paupières')).to_be_visible()
    expect(page.locator('.live-makeup-settings fieldset')).to_have_count(6)
    page.locator('[data-live-makeup-look]').select_option('champagne_bronze')
    lids=page.get_by_role('group',name='Paupières')
    lids.get_by_role('combobox').select_option('liner-fin')
    lids.get_by_role('button',name='Ajouter').click()
    page.get_by_role('button',name='Fermer le maquillage').click()
    # Inspect the actual preview stream from LiveKit, rather than the bare effect canvas.
    page.wait_for_function("""() => {
      const video=document.querySelector('dialog > video');
      if(video.readyState<2)return false;
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=480;
      const pixels=canvas.getContext('2d');
      pixels.drawImage(video,0,0);
      return pixels.getImageData(95,177,145,58).data.some((v,i)=>i%4===0 && v<130);
    }""")
    page.get_by_role('button',name='Audio',exact=True).click()
    expect(makeup).to_be_hidden()
    page.wait_for_function('tracks[0].raw.readyState==="ended"')
    page.get_by_role('button',name='Vidéo',exact=True).click()
    expect(makeup).to_be_enabled()
    page.get_by_role('button',name='Confirmer et lancer').click()
    page.wait_for_function("""selection?.camera?.getProcessor()?.processedTrack?.readyState === 'live'
        && selection.makeup && !document.querySelector('dialog')""",timeout=17000)
    assert page.evaluate('selection.camera.mediaStreamTrack.id===selection.camera.getProcessor().processedTrack.id')
    page.evaluate('selection.camera.stop()')
    page.evaluate('startFixture()')
    makeup.click()
    page.get_by_role('button',name='Annuler le lancement').click()
    expect(page.get_by_role('dialog')).to_have_count(0)
    page.wait_for_function('tracks.every(({raw})=>raw.readyState==="ended")')
    assert not errors,errors
    chrome.close()

print('Préparation mobile : six zones, pixels de maquillage dans la piste LiveKit, Audio et annulation vérifiés.')
