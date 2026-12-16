"""Vérifie la disposition à partir de la page HTML réellement renvoyée par le Worker."""
import re
import shutil
import subprocess
import sys
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

code = Path(sys.argv[1]).read_text()
html = subprocess.check_output(['node', '--input-type=module'], input=code+'''
const report=console.error;
console.error=(message,...details)=>{
  if(!['Home stories update could not be applied','Impossible de compter le compte TV.',
       'Fullscreen status update could not be applied','Status repost update failed'].includes(message))
    report(message,...details);
};
const response=await cloudflare_entry_default.fetch(new Request('https://fixture.test/'),{},
  {waitUntil(){},access:{getIdentity:async()=>({email:'fixture@example.com'})}});
if(!response.ok)throw Error('La page du Worker ne répond pas.');
process.stdout.write(await response.text());
''', text=True)
assert 'data-live-makeup-toggle' in html
css='\n'.join(re.findall(r'<style[^>]*>(.*?)</style>',html,re.S))
markup=html[html.index('function studioCameraMarkup('):html.index('function studioTextToolMarkup(')]
assert 'Filtrage artificiel' in markup
fixture='<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>'+css+'</style>'
fixture+='''<body><main id="screen"></main><script>
const captureMode='video', studioVideoDuration=15, cameraFacing='user', cameraFilter='original';
const cameraFilters={original:{label:'Original'},warm:{label:'Chaud'}};
const cameraFilterIntensity=100, cameraAdjustments=[], captureRequest=1, draft={}, homeCreateCamera=false;
const tabs=(items,current,name)=>'<div class="tabs">'+items.map(([id,label])=>
  '<button type="button" aria-pressed="'+(current===id)+'" data-'+name+'="'+id+'">'+label+'</button>').join('')+'</div>';
const messageDurationLabel=seconds=>seconds+' s';
const iconButton=(glyph,label,attributes)=>'<button class="pill icon-button" aria-label="'+label+'" '+attributes+'>'+glyph+'</button>';
const icon=()=> '↻', buttonLabel=(glyph,label)=>label;
const quickStudioMarkup=()=>'<section class="studio-quick">Quick</section>';
const studioTextToolMarkup=()=>'', studioMediaAccessMarkup=()=>'', studioTemplateLibrary=()=>'', studioGalleryInput=()=>'';
'''+markup+'''
const screen=document.querySelector('#screen');
screen.innerHTML=studioCameraMarkup('',true);
const preview=document.querySelector('#studio-preview');
const surface=document.createElement('canvas');
surface.width=480;surface.height=640;
const paint=surface.getContext('2d');
paint.fillStyle='#845443';paint.fillRect(0,0,480,640);
preview.srcObject=surface.captureStream(20);
preview.hidden=false;
screen.addEventListener('click',event=>{
  if(event.target.dataset.cameraFilter==='warm')preview.style.filter='saturate(1.3)';
  if(event.target.id==='studio-shutter')event.target.closest('.studio-capture').toggleAttribute('data-recording');
});
</script>'''

with sync_playwright() as playwright:
    browser=playwright.chromium.launch(executable_path=shutil.which('google-chrome'))
    page=browser.new_page(viewport={'width':390,'height':720},is_mobile=True,has_touch=True)
    errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.route('https://fixture.test/',lambda route:route.fulfill(content_type='text/html; charset=utf-8',body=fixture))
    page.route('https://fixture.test/studio/maquillage',lambda route:route.fulfill(content_type='text/html',body='<button>Choisir un maquillage</button>'))
    page.goto('https://fixture.test/')
    toggle=page.get_by_text('Outils de création',exact=True)
    left=page.get_by_role('complementary',name='Outils de création à gauche')
    right=page.get_by_role('complementary',name='Outils de création à droite')
    shutter=page.get_by_role('button',name='Filmer une vidéo')
    preview=page.locator('#studio-preview')
    for control in [toggle,shutter,page.get_by_role('button',name='Photo',exact=True),
                    page.get_by_role('button',name='Vidéo',exact=True)]:
        expect(control).to_be_visible()
    expect(left).to_be_hidden()
    expect(right).to_be_hidden()
    original_box=preview.bounding_box()
    center=shutter.bounding_box()
    assert abs(center['x']+center['width']/2 - 195)<2
    toggle.click()
    expect(left.get_by_role('button',name='Galerie')).to_be_visible()
    expect(right.get_by_role('button',name='En direct')).to_be_visible()
    assert left.bounding_box()['x']<195<right.bounding_box()['x']
    right.get_by_text('Filtrage · Original',exact=True).click()
    right.get_by_text('Filtrage naturel',exact=True).click()
    right.get_by_role('button',name='Chaud',exact=True).click()
    right.get_by_text('Filtrage artificiel',exact=True).click()
    expect(right.locator('iframe')).to_be_visible()
    assert preview.bounding_box()==original_box
    toggle.click()
    expect(left).to_be_hidden()
    expect(right).to_be_hidden()
    assert preview.bounding_box()==original_box
    assert preview.evaluate('video => video.srcObject.active && video.style.filter==="saturate(1.3)"')
    shutter.click()
    expect(page.locator('.studio-video-progress')).to_be_visible()
    expect(toggle).to_be_hidden()
    expect(shutter).to_be_visible()
    assert not errors,errors
    browser.close()
print('Caméra mobile : trois commandes centrales, un bouton pour les deux côtés, aperçu stable et mode enregistrement vérifiés.')
