import json
from pathlib import Path
import re
import shutil
import sys
import subprocess
from playwright.sync_api import sync_playwright, expect

code = Path(sys.argv[1]).read_text()
def literal(name):
    return json.loads(re.search(r'^const '+name+r' = (".*");$',code,re.M)[1])

catalog = literal('makeupCatalogPage')
camera = literal('cameraMakeupScript')
presets = re.search(r'const cameraFilters=\{[\s\S]*?\n\};',code)[0]
filter_function = re.search(r'function cameraFilterEffect\(\)\{[\s\S]*?\n\}',code)[0]
subprocess.run(['node','--input-type=module'], input=presets + filter_function + '''
import assert from 'node:assert/strict';
let cameraFilter='portraitWarm';
let cameraFilterIntensity=100;
const cameraAdjustments=[];
assert.equal(cameraFilterEffect().css,'sepia(0.19) saturate(1.14) brightness(1.04)');
cameraFilter='monoSoft';
assert.deepEqual(cameraFilterEffect().effects.map(e=>e.type),['grayscale','sepia','contrast']);
cameraFilterIntensity=0;
assert.equal(cameraFilterEffect().css,'none');
''', text=True,check=True)
saved = [[['#dcc4af',0]] * 4]
errors = []
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=shutil.which('google-chrome'))
    page = browser.new_page(viewport={'width':393,'height':852},is_mobile=True)
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.route('https://fixture.test/',lambda route:route.fulfill(content_type='text/html',body='''
      <div class="studio-capture">
        <video id="studio-preview" autoplay muted playsinline width="240" height="180"></video>
        <iframe class="studio-makeup-frame" src="/catalogue" width="390" height="600"></iframe>
      </div>
      <script type="module">
      const canvas = document.createElement('canvas');
      canvas.width=240; canvas.height=180;
      const ctx=canvas.getContext('2d');
      setInterval(()=>{ctx.fillStyle='#8b6556'; ctx.fillRect(0,0,240,180);},35);
      document.querySelector('video').srcObject=canvas.captureStream(30);
      </script>
      <script type="module" src="/camera.js"></script>
    '''))
    page.route('**/camera.js',lambda route:route.fulfill(content_type='text/javascript',body=camera))
    page.route('**/catalogue',lambda route:route.fulfill(content_type='text/html',body=catalog))
    page.route('**/vision_bundle.mjs',lambda route:route.fulfill(content_type='text/javascript',headers={'Access-Control-Allow-Origin':'*'},body='''
      export const FilesetResolver={forVisionTasks:async()=>({})};
      const marks=Array.from({length:478},()=>({x:.5,y:.5}));
      for (const [i,x,y] of [[33,.36,.46],[133,.46,.45],[362,.54,.45],[263,.64,.46]]) marks[i]={x,y};
      export const FaceLandmarker={createFromOptions:async()=>({
        detectForVideo() {
          const pose = window.fixturePose;
          if (pose === 'hidden') return {faceLandmarks:[]};
          if (pose === 'turned') return {faceLandmarks:[marks.map(({x,y})=>({
            x:.61+(x-.5)*.8, y:y+(x-.5)*.13,
          }))]};
          return {faceLandmarks:[marks]};
        }
      })};
    '''))
    def favorites(route):
        request=route.request
        if request.method=='POST':
            settings=request.post_data_json['values']
            if settings not in saved: saved.insert(0,settings)
            route.fulfill(json={'saved':True})
        elif 'partages=1' in request.url:
            route.fulfill(json={'effects':[]})
        else:
            route.fulfill(json={'favorites':saved,'categories':[]})
    page.route('**/api/studio/maquillage/favoris*',favorites)
    page.goto('https://fixture.test/')
    frame=page.frame_locator('iframe')
    frame.get_by_role('button',name='Effets partagés').click()
    expect(frame.locator('#favorites-list button')).to_have_count(35)
    expect(frame.locator('#favorites-list canvas')).to_have_count(35)
    for category, count in [('Apparence',5),('Musique',2),('Amusant',1),('Ambiance',4),('Fêtes',3),('Jeux',2),('Lunettes',18)]:
        frame.get_by_role('button',name=category,exact=True).click()
        expect(frame.locator('#favorites-list button')).to_have_count(count)
    frame.get_by_role('button',name='Musique',exact=True).click()
    frame.get_by_role('button',name='Utiliser cet effet · Liner prisme').click()
    expect(frame.locator('#art-makeup-editor legend')).to_have_text('Liner prisme')
    frame.locator('#art-makeup-intensity').evaluate(
        "(input) => { input.value='67'; input.dispatchEvent(new Event('input', {bubbles:true})); }")
    frame.locator('#art-makeup-editor input[type=color]').first.fill('#123456')
    page.wait_for_function('''() => {
      const video = document.querySelector('video');
      const canvas = document.createElement('canvas');
      canvas.width=240; canvas.height=180;
      const ctx = canvas.getContext('2d');
      window.cameraMakeup?.paint(ctx,video,0,0,240,180);
      return ctx.getImageData(0,0,240,180).data.some((value,index)=>index%4===3&&value>0);
    }''')
    frame.get_by_role('button',name='Appliquer',exact=True).click()
    frame.get_by_role('button',name='Favoris',exact=True).click()
    expect(frame.get_by_role('button',name='Liner prisme',exact=True)).to_be_visible()
    expect(frame.get_by_role('button',name='Favori 1',exact=True)).to_be_visible()
    assert saved[0]['id']=='prisme' and saved[0]['intensity']==67 and saved[0]['colors'][0]=='#123456', saved[0]
    frame.get_by_role('button',name='Liner prisme',exact=True).click()
    frame.get_by_role('button',name='Appliquer',exact=True).click()
    expect(frame.locator('#art-makeup-intensity')).to_have_value('67')
    frame.get_by_role('button',name='Effets partagés').click()
    frame.get_by_role('button',name='Ambiance',exact=True).click()
    frame.get_by_role('button',name='Utiliser cet effet · Sirène abyssale').click()
    expect(frame.locator('#art-makeup-editor legend')).to_have_text('Sirène abyssale')
    frame.locator('#art-makeup-editor input[type=color]').first.fill('#62bad9')
    page.wait_for_function('''() => {
      const canvas = document.createElement('canvas');
      canvas.width=240; canvas.height=180;
      const ctx = canvas.getContext('2d');
      window.cameraMakeup?.paint(ctx,document.querySelector('video'),0,0,240,180);
      return ctx.getImageData(0,0,240,180).data.some((value,index)=>index%4===3&&value>0);
    }''')
    frame.get_by_role('button',name='Appliquer',exact=True).click()
    frame.get_by_role('button',name='Favoris',exact=True).click()
    expect(frame.get_by_role('button',name='Sirène abyssale',exact=True)).to_be_visible()
    assert saved[0]['id']=='sireneAbyssale' and saved[0]['colors'][0]=='#62bad9',saved[0]
    frame.get_by_role('button',name='Effets partagés').click()
    frame.get_by_role('button',name='Lunettes',exact=True).click()
    thumbnails = frame.locator('#favorites-list canvas').evaluate_all('(items) => items.map(item => item.toDataURL())')
    assert len(thumbnails) == len(set(thumbnails)) == 18
    frame.get_by_role('button',name='Utiliser cet effet · Visière à strass').click()
    for label in ['Monture','Verres','Reflets']:
        expect(frame.get_by_label(label,exact=True)).to_be_visible()
    frame.get_by_label('Verres',exact=True).fill('#a82276')
    frame.locator('#art-makeup-intensity').evaluate(
        "(input) => { input.value='72'; input.dispatchEvent(new Event('input', {bubbles:true})); }")
    page.wait_for_function('''() => {
      const video=document.querySelector('video');
      const canvas=document.createElement('canvas');
      canvas.width=240;
      canvas.height=180;
      const ctx=canvas.getContext('2d');
      window.cameraMakeup?.paint(ctx,video,0,0,240,180);
      return ctx.getImageData(120,82,1,1).data[3] > 100;
    }''')
    frame.get_by_role('button',name='Appliquer',exact=True).click()
    frame.get_by_role('button',name='Favoris',exact=True).click()
    expect(frame.get_by_role('button',name='Visière à strass',exact=True)).to_be_visible()
    assert saved[0]['id']=='visiereStrass' and saved[0]['colors'][1]=='#a82276' and saved[0]['intensity']==72,saved[0]
    frame.get_by_role('button',name='Effets partagés').click()
    frame.get_by_role('button',name='Apparence',exact=True).click()
    frame.get_by_role('button',name='Utiliser cet effet · Portrait rosé').click()
    for label, value in [('Éclat',23),('Blush',74),('Brillance des lèvres',36)]:
        slider = frame.get_by_role('slider',name=label,exact=True)
        slider.evaluate("(input,value) => { input.value=value; input.dispatchEvent(new Event('input',{bubbles:true})); }",str(value))
    frame.get_by_role('button',name='Appliquer',exact=True).click()
    frame.get_by_role('button',name='Favoris',exact=True).click()
    expect(frame.get_by_role('button',name='Portrait rosé',exact=True)).to_be_visible()
    assert saved[0]['id']=='portraitRose' and saved[0]['levels']==[23,74,36],saved[0]
    frame.get_by_role('button',name='Portrait rosé',exact=True).click()
    frame.get_by_role('button',name='Appliquer',exact=True).click()
    expect(frame.get_by_role('slider',name='Blush',exact=True)).to_have_value('74')
    frame.get_by_role('button',name='Effets partagés').click()
    frame.get_by_role('button',name='Lunettes',exact=True).click()
    frame.get_by_role('button',name='Utiliser cet effet · Sport miroir').click()
    page.wait_for_function('''() => {
      const video=document.querySelector('video');
      const canvas=document.createElement('canvas');
      canvas.width=240; canvas.height=180;
      const ctx=canvas.getContext('2d');
      window.cameraMakeup?.paint(ctx,video,0,0,240,180);
      const pixels=ctx.getImageData(143,78,5,5).data;
      return pixels.filter((alpha,index)=>index%4 === 3 && alpha > 70 && alpha < 235).length > 10;
    }''')
    page.evaluate('window.fixturePose = "turned"')
    page.wait_for_function('''() => {
      const overlay = document.querySelector('.studio-makeup-overlay');
      if (!overlay) return false;
      const {width,height} = overlay;
      const pixels = overlay.getContext('2d').getImageData(width*.73,height*.43,10,16).data;
      return pixels.some((value,index)=>index%4===3 && value>100);
    }''')
    page.evaluate('window.fixturePose = "hidden"')
    page.wait_for_function('''() => {
      const overlay = document.querySelector('.studio-makeup-overlay');
      return overlay && !overlay.getContext('2d').getImageData(0,0,overlay.width,overlay.height)
        .data.some((value,index)=>index%4===3 && value>0);
    }''')
    page.evaluate('window.fixturePose = undefined')
    page.wait_for_function('''() => {
      const overlay = document.querySelector('.studio-makeup-overlay');
      return overlay && overlay.getContext('2d').getImageData(0,0,overlay.width,overlay.height)
        .data.some((value,index)=>index%4===3 && value>100);
    }''')
    assert not errors,errors
    browser.close()
print('Chromium mobile : 35 vignettes, favoris, filtres plein cadre et suivi simulé en rotation, perte et retour du visage validés.')
