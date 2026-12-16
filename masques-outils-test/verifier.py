"""Extend the archived genuine-Worker browser fixtures to exercise animal masks."""
from pathlib import Path
import sys

ROOT=Path(__file__).resolve().parent.parent
def once(src,old,new):
 if src.count(old)!=1:raise SystemExit('Ancrage de test inattendu : '+old[:120])
 return src.replace(old,new,1)

# First verify the actual Worker-rendered creation-toolbar rail and prior geometry.
layout=(ROOT/'outils-camera-lateraux/verifier.py').read_text()
anchor="    expect(right.get_by_role('button',name='En direct')).to_be_visible()"
layout=once(layout,anchor,anchor+"\n    expect(right.get_by_role('button',name='Masques animaux',exact=True)).to_be_visible()")
exec(compile(layout,str(ROOT/'outils-camera-lateraux/verifier.py'),'exec'),{'__name__':'__main__'})

# Reuse the real generated LiveKit module and camera compositor with simulated media.
checks=(ROOT/'looks-visage-rapides/verifier.py').read_text()
anchor="    cards=page.locator('#live-quick-panel')\n"
checks=once(checks,anchor,anchor+"""    toggle.click()
    animal_button=page.get_by_role('button',name='Masques animaux',exact=True)
    expect(animal_button).to_be_visible()
    animal_button.click()
    animal_panel=page.locator('#live-animal-panel')
    expect(animal_panel).to_be_visible()
    expect(animal_panel.locator('.animal-mask-card')).to_have_count(33)
    expect(animal_panel.get_by_role('button',name='Koala',exact=True)).to_be_visible()
    animal_panel.get_by_role('button',name='Lapin',exact=True).click()
    expect(animal_panel).to_be_hidden()
    # Check pixels from the actual processed track, not just the menu.
    page.wait_for_function('''() => {
      const video=document.querySelector('dialog > video');
      if(!video || video.readyState<2)return false;
      const canvas=document.createElement('canvas');
      canvas.width=480;canvas.height=480;
      const c=canvas.getContext('2d');c.drawImage(video,0,0,480,480);
      const data=c.getImageData(100,65,280,330).data;
      return data.some((v,i)=>i%4===0&&v>207);
    }''')
    toggle.click()
    animal_button.click()
    animal_panel.get_by_role('button',name='Sans effet',exact=True).click()
    expect(animal_panel).to_be_hidden()
""")
anchor='''      <details id="capture-creation-tools"><summary>Outils de création</summary></details>'''
checks=once(checks,anchor,'''      <details id="capture-creation-tools"><summary>Outils de création</summary>
        <button data-camera-animal-toggle type="button">Masques animaux</button></details>
      <section data-camera-animal-panel hidden><p data-camera-animal-status></p><div data-camera-animal-list></div></section>''')
anchor="""    expect(page.locator('.studio-makeup-overlay')).to_have_count(0)
    assert not errors,errors"""
checks=once(checks,anchor,"""    expect(page.locator('.studio-makeup-overlay')).to_have_count(0)
    page.get_by_text('Outils de création',exact=True).click()
    camera_animals=page.get_by_role('button',name='Masques animaux',exact=True)
    expect(camera_animals).to_be_visible()
    camera_animals.click()
    camera_animal_panel=page.locator('[data-camera-animal-panel]')
    expect(camera_animal_panel).to_be_visible()
    expect(camera_animal_panel.locator('.animal-mask-card')).to_have_count(33)
    camera_animal_panel.get_by_role('button',name='Koala',exact=True).click()
    expect(camera_animal_panel).to_be_hidden()
    page.wait_for_function('''() => {
      const canvas=document.querySelector('.studio-makeup-overlay');
      if(!window.cameraMakeup?.active()||!canvas)return false;
      const d=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
      return d.some((v,i)=>i%4===3&&v>100);
    }''')
    page.get_by_text('Outils de création',exact=True).click()
    camera_animals.click()
    camera_animal_panel.get_by_role('button',name='Sans effet',exact=True).click()
    expect(camera_animal_panel).to_be_hidden()
    expect(page.locator('.studio-makeup-overlay')).to_have_count(0)
    assert not errors,errors""")
exec(compile(checks,str(ROOT/'looks-visage-rapides/verifier.py'),'exec'),{'__name__':'__main__'})
print('PASS : accès Masques animaux dans les outils de capture et du direct, 32 modèles, rendu sur le flux simulé et suppression de l’effet.')
