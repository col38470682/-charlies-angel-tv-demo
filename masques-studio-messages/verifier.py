"""Local browser checks using saved historical source and a simulated camera.
No network or live deployment. Requires Chromium + Playwright.
"""
import argparse,json,re,shutil,sys
from pathlib import Path
from playwright.sync_api import expect,sync_playwright
from integrer import standalone,message_markup
from multicamera import remote_script

ROOT=Path(__file__).resolve().parent
p=argparse.ArgumentParser()
p.add_argument('worker',type=Path);p.add_argument('studio',type=Path)
p.add_argument('module',type=Path);p.add_argument('remote_script',type=Path)
a=p.parse_args()
historical=a.worker.read_text()
studio=a.studio.read_text()
shared=a.module.read_text()
remote=remote_script(a.remote_script.read_text())
patched=standalone(studio)
mesh=re.search(r'^const mesh=(.*);$',studio,re.M)[1]
fixture_pose="""window.marks=Array.from({length:478},()=>({x:.5,y:.5}));window.fixtureMesh.ids.forEach((id,i)=>{const [x,y]=window.fixtureMesh.uv[i];window.marks[id]={x,y};});"""
camera="""const source=document.createElement('canvas');source.width=480;source.height=480;const paint=source.getContext('2d');function frame(){paint.fillStyle='#9b6b57';paint.fillRect(0,0,480,480);}frame();setInterval(frame,33);const raw=source.captureStream(30);"""
# Read-only browser fixtures have no user data or real media.
with sync_playwright() as play:
 browser=play.chromium.launch(executable_path=shutil.which('chromium') or shutil.which('google-chrome'),args=['--no-sandbox'])
 page=browser.new_page(viewport={'width':393,'height':852})
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 def serve(path,body,kind='text/html'):
  page.route('https://fixture.test'+path,lambda route:route.fulfill(body=body,content_type=kind))
 page.add_init_script('window.fixtureMesh='+mesh+';'+fixture_pose+camera+"""Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>raw});""")
 page.route('**/vision_bundle.mjs',lambda route:route.fulfill(content_type='text/javascript',headers={'Access-Control-Allow-Origin':'*'},body="""export const FilesetResolver={forVisionTasks:async()=>({})}; export const FaceLandmarker={createFromOptions:async()=>({detectForVideo(){return {faceLandmarks:[window.marks]}}})};"""))
 serve('/photo',patched)
 serve('/studio/maquillage-direct.mjs',shared,'text/javascript')
 page.goto('https://fixture.test/photo')
 page.get_by_role('button',name='Masques animaux',exact=True).click()
 panel=page.locator('#studio-animals-panel');expect(panel.locator('.animal-mask-card')).to_have_count(33)
 panel.get_by_role('button',name='Lapin',exact=True).click()
 expect(panel).to_be_hidden()
 page.get_by_role('button',name='Ouvrir la caméra').click()
 expect(page.get_by_role('button',name='Prendre une photo')).to_be_enabled(timeout=12000)
 page.wait_for_function("""()=>{const c=document.getElementById('apercu');return c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===0&&v>207)}""")
 page.get_by_role('button',name='Prendre une photo').click()
 expect(page.get_by_role('link',name='Télécharger photo-maquillee.jpg')).to_be_visible()
 assert page.evaluate("""async()=>{const blob=await (await fetch(document.getElementById('telecharger').href)).blob();const im=await createImageBitmap(blob);const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const x=c.getContext('2d');x.drawImage(im,0,0);return x.getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===0&&v>207)}""")
 page.get_by_role('button',name='Masques animaux',exact=True).click()
 panel.get_by_role('button',name='Sans effet',exact=True).click()
 page.wait_for_function("""()=>{const c=document.getElementById('apercu');return c.getContext('2d').getImageData(0,0,c.width,c.height).data.every((v,i)=>i%4!==0||v<180)}""")
 page.get_by_role('button',name='Fermer la caméra').click()
 assert not errors,errors
 print('PASS Studio photo/vidéo : 32 masques, pixels de caméra simulée, photo encodée avec masque, suppression.')
 # Extract the genuine non-immersive Messages camera markup and render function from archive.
 marked=message_markup(historical)
 def function(s,name):
  i=s.index('function '+name+'(')
  end=re.search(r'\n(?:async )?function ',s[i+1:]).start()+i+1
  return s[i:end]
 functions=function(marked,'studioCameraMarkup')+'\n'+function(marked,'renderCameraControls')
 preamble="""<dialog class="message-camera-dialog"><div data-message-camera-tools></div></dialog><canvas id="result" width="480" height="480"></canvas><script>
const messageCameraDialog=document.querySelector('dialog');messageCameraDialog.showModal();
let captureMode='photo',cameraFacing='user',cameraFilter='original',cameraFilterIntensity=100,look={},pendingLook,confirmedLook;
const cameraFilters={original:{label:'Original'}},cameraAdjustments=[],messageVideoDuration=15,studioVideoDuration=15;
const studioCamera={stream:true,opening:false,recorder:null};
const icon=()=>'',messageDurationLabel=n=>n+' s',formatCameraAdjustment=n=>n,updateMessageTorch=()=>{};
const tabs=(items,selected,name)=>'<div class="tabs">'+items.map(([id,label])=>'<button type="button" data-'+name+'="'+id+'">'+label+'</button>').join('')+'</div>';
const cameraStatus=()=>{},clear=()=>{look={};document.getElementById('result').getContext('2d').clearRect(0,0,480,480)};
window.cameraMakeup={active:()=>Boolean(look?.composite?.active())};
const apply=async next=>{look=next;next.composite.paint(document.getElementById('result').getContext('2d'),window.marks,0,0,480,480);};
"""
 serve('/messages',preamble+functions+'\nrenderCameraControls();\n'+(ROOT/'messages.js').read_text()+'</script>')
 page.goto('https://fixture.test/messages')
 page.get_by_role('button',name='Masques animaux',exact=True).click()
 panel=page.locator('#message-animal-panel');expect(panel.locator('.animal-mask-card')).to_have_count(33)
 panel.get_by_role('button',name='Koala',exact=True).click()
 expect(panel).to_be_hidden()
 assert page.evaluate("""()=>document.getElementById('result').getContext('2d').getImageData(0,0,480,480).data.some((v,i)=>i%4===3&&v>100)""")
 page.get_by_role('button',name='Masques animaux',exact=True).click();panel.get_by_role('button',name='Sans effet',exact=True).click()
 assert page.evaluate("""()=>document.getElementById('result').getContext('2d').getImageData(0,0,480,480).data.every((v,i)=>i%4!==3||v===0)""")
 expect(page.get_by_role('button',name='Prendre une photo')).to_be_visible()
 assert not errors,errors
 print('PASS Messages : menu ajouté au vrai constructeur archivé, 32 masques, rendu composite et retrait vérifiés avec adaptateur simulé.')
 browser.close()
