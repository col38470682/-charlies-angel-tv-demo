import json
from pathlib import Path
import re
import shutil
import sys
from playwright.sync_api import expect, sync_playwright

code=Path(sys.argv[1]).read_text()
def literal(name):
    return json.loads(re.search(r'^const '+name+r' = (".*");$',code,re.M)[1])

catalog=literal('makeupCatalogPage')
studio=literal('studioPhotoVideoPage')
path='/studio/maquillage-photo-video'
assert f'"/studio/maquillage", "{path}"' in code
assert f"url.pathname === '{path}'" in code
assert f'href="{path}" target="_top"' in catalog

with sync_playwright() as playwright:
    chrome=playwright.chromium.launch(executable_path=shutil.which('google-chrome'))
    page=chrome.new_page(viewport={'width':393,'height':852},is_mobile=True,accept_downloads=True)
    errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.route('https://fixture.test/studio/maquillage',lambda route:route.fulfill(content_type='text/html',body=catalog))
    page.route('https://fixture.test'+path,lambda route:route.fulfill(content_type='text/html',body=studio))
    page.add_init_script('''
      Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>{
        const surface=document.createElement('canvas');
        surface.width=480; surface.height=480;
        const context=surface.getContext('2d');
        setInterval(()=>{context.fillStyle='#9b6b57';context.fillRect(0,0,480,480);},34);
        return surface.captureStream(30);
      }});
    ''')
    page.route('**/vision_bundle.mjs',lambda route:route.fulfill(content_type='text/javascript',
        headers={'Access-Control-Allow-Origin':'*'},body='''
      export const FilesetResolver={forVisionTasks:async()=>({})};
      export const FaceLandmarker={createFromOptions:async()=>({detectForVideo(){
        const doc=document.querySelector('#modele');
        if(!doc)return {faceLandmarks:[]};
        const points=Array.from({length:478},()=>({x:.5,y:.5}));
        // The stimulus spans enough of the UV map to verify rendered makeup pixels.
        window.__fixtureMesh.ids.forEach((id,index)=>{
          const [x,y]=window.__fixtureMesh.uv[index]; points[id]={x,y};
        });
        return {faceLandmarks:[points]};
      }})};
    '''))
    mesh=re.search(r'^const mesh=(.+);$',studio,re.M)[1]
    page.add_init_script('window.__fixtureMesh='+mesh)
    page.goto('https://fixture.test/studio/maquillage')
    page.get_by_role('link',name='Studio maquillage · Photo et vidéo').click()
    expect(page).to_have_url('https://fixture.test'+path)
    expect(page.locator('fieldset')).to_have_count(6)
    page.locator('#modele').select_option('champagne_bronze')
    lids=page.get_by_role('group',name='Paupières')
    lids.get_by_role('combobox').select_option('liner-fin')
    lids.get_by_role('button',name='Ajouter').click()
    lids.get_by_role('combobox').select_option('strass-fins')
    lids.get_by_role('button',name='Ajouter').click()
    expect(lids.locator('li')).to_have_count(2)
    lips=page.get_by_role('group',name='Lèvres')
    lips.get_by_role('combobox').select_option('gloss-transparent')
    lips.get_by_role('button',name='Ajouter').click()
    expect(lips.locator('li')).to_have_count(1)
    page.get_by_role('button',name='Ouvrir la caméra').click()
    expect(page.get_by_role('button',name='Prendre une photo')).to_be_enabled()
    page.wait_for_function('''() => {
      const surface=document.querySelector('#apercu');
      const pixels=surface.getContext('2d').getImageData(95,177,145,58).data;
      return pixels.some((value,i)=>i%4===0 && value<130);
    }''')
    with page.expect_download() as photo:
        page.get_by_role('button',name='Prendre une photo').click()
        page.get_by_role('link',name='Télécharger photo-maquillee.jpg').click()
    assert Path(photo.value.path()).stat().st_size>3000
    page.get_by_role('button',name='Enregistrer une vidéo').click()
    page.wait_for_timeout(900)
    page.get_by_role('button',name='Arrêter la vidéo').click()
    with page.expect_download() as recording:
        page.get_by_role('link',name=re.compile('Télécharger video-maquillee')).click()
    assert Path(recording.value.path()).stat().st_size>3000
    assert not errors,errors
    chrome.close()
print('Studio HTTPS : accès depuis le menu, six zones, superpositions, rendu caméra, photo et téléchargement vidéo vérifiés sous Chromium.')
