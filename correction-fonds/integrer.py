"""Append a tightly scoped corrective Worker wrapper. Requires private fixtures of a273a62c."""
from pathlib import Path
import sys,json,importlib.util,base64,gzip
ROOT=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('basepatch',ROOT.parent/'pays-drapeaux/integrer.py')
bp=importlib.util.module_from_spec(spec);spec.loader.exec_module(bp)
once=bp.once
def shared(s):
 start=s.index('/* CATV Pays et drapeaux')
 assert s[start:].rstrip()==(ROOT/'country-v1.mjs').read_text().rstrip()
 s=s[:start]+(ROOT/'country-effects.mjs').read_text()
 s=once(s,'        dessinerCadre(ctx, video, points, mesh, animalLook?.intensity?[]:layers, {yeux,baseDrawn});\n        if(animalLook?.intensity)paintMask(ctx,points,{width:canvas.width,height:canvas.height},animalLook);','''        const renderPoints=background.transformLandmarks(points);
        dessinerCadre(ctx, video, renderPoints, mesh, animalLook?.intensity?[]:layers, {yeux,baseDrawn});
        if(animalLook?.intensity)paintMask(ctx,renderPoints,{width:canvas.width,height:canvas.height},animalLook);''')
 return s
def photo(s):
 return once(s,'        dessinerCadre(ctx,video,points,mesh,animalRenderer?.active()?[]:layers,{yeux:eyeSurface,baseDrawn});\n        if(animalRenderer?.active())animalRenderer.paint(ctx,points,0,0,canvas.width,canvas.height);','''        const renderPoints=background?.transformLandmarks(points)??points;
        dessinerCadre(ctx,video,renderPoints,mesh,animalRenderer?.active()?[]:layers,{yeux:eyeSurface,baseDrawn});
        if(animalRenderer?.active())animalRenderer.paint(ctx,renderPoints,0,0,canvas.width,canvas.height);''')
def camera(s):
 a=s.index('function draw(ctx,x,y,w,h){');b=s.index('\nfunction clear(){',a)
 old=s[a:b]
 new=old.replace('landmarks','renderLandmarks')
 new=new.replace('function draw(ctx,x,y,w,h){','function draw(ctx,x,y,w,h){\n  const renderLandmarks=captureBackground?.transformLandmarks(landmarks)??landmarks;')
 s=once(s,old,new)
 # Adjust an existing background in place instead of replacing the overlay canvas every time.
 s=once(s,'   cancelAnimationFrame(captureBackgroundFrame);captureBackgroundCanvas?.remove();\n   captureBackgroundVideo=preview;','''    if(captureBackgroundVideo===preview&&captureBackgroundCanvas?.isConnected){
      captureBackground.set(value);toggle.setAttribute('aria-pressed','true');return;
    }
    cancelAnimationFrame(captureBackgroundFrame);captureBackgroundCanvas?.remove();
    captureBackgroundVideo=preview;''')
 return s
def build(d):
 routes={'shared':('/studio/maquillage-direct.mjs',shared),'photo-video':('/studio/maquillage-photo-video',photo),'camera':('/studio/camera-maquillage.js',camera)}
 edits={}
 for name,(route,transform) in routes.items():
  a=(d/f'orig-{name}.generated').read_text()
  b=transform(a);edits[route]=bp.edit_pairs(a,b);(d/f'expected-{name}.generated').write_text(b)
  print(name,len(edits[route]))
 old=(d/'orig-background.generated').read_text()
 assert old.rstrip()==(ROOT/'backgrounds-v1.mjs').read_text().rstrip()
 module=(ROOT/'backgrounds.mjs').read_text()
 # Serve a new URL from the same test Worker, and rewrite all original references,
 # avoiding stale 24h browser cache from previous module.
 newpath='/studio/arriere-plans-v2.mjs'
 for name,route in {'shared':'/studio/maquillage-direct.mjs','photo-video':'/studio/maquillage-photo-video','camera':'/studio/camera-maquillage.js','tv':'/','remote':'/studio-distant.js'}.items():
  p=d/f'expected-{name}.generated';a=(d/f'orig-{name}.generated').read_text()
  b=p.read_text() if p.exists() else a
  b=b.replace('/studio/arriere-plans.mjs',newpath)
  p.write_text(b);edits[route]=bp.edit_pairs(a,b)
 (d/'expected-background.generated').write_text(module)
 test=(ROOT/'diagnostic.html').read_text().replace('PORTRAIT_BASE64',base64.b64encode((d/'test-portrait.webp').read_bytes()).decode())
 # Both routes resolve to latest code; all importers use a versioned URL.
 patch='\n\n// CATV — correction du détourage, drapeaux et plateau TV. Test only.\n(()=>{\n'
 patch+='const module='+json.dumps(module,ensure_ascii=True)+';\n'
 patch+='const diagnostic='+json.dumps(test,ensure_ascii=True)+';\n'
 patch+='const edits={\n'+',\n'.join(json.dumps(k)+':['+',\n'.join(json.dumps(x,ensure_ascii=True,separators=(',',':')) for x in v)+']' for k,v in edits.items())+'\n};\n'
 patch+="""
const previous=cloudflare_entry_default.fetch.bind(cloudflare_entry_default);
cloudflare_entry_default.fetch=async function(request,env,ctx){
 const path=new URL(request.url).pathname;
 if(path==='/studio/arriere-plans-v2.mjs'||path==='/studio/arriere-plans.mjs'||path==='/studio/diagnostic-fonds'){
   if(request.method!=='GET')return new Response(null,{status:405,headers:{Allow:'GET'}});
   const html=path==='/studio/diagnostic-fonds';
   return new Response(html?diagnostic:module,{headers:{'content-type':html?'text/html; charset=utf-8':'text/javascript; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
 }
 const response=await previous(request,env,ctx),pairs=edits[path];
 if(request.method!=='GET'||!response.ok||!pairs||!/text\\/(html|javascript)/i.test(response.headers.get('content-type')||''))return response;
 let body=await response.clone().text();
 for(const [a,b] of pairs){const i=body.indexOf(a);if(i<0||body.indexOf(a,i+a.length)!==-1)return response;body=body.slice(0,i)+b+body.slice(i+a.length);}
 const headers=new Headers(response.headers);for(const k of ['content-length','content-encoding','etag'])headers.delete(k);headers.set('cache-control','no-store');
 return new Response(body,{status:response.status,statusText:response.statusText,headers});
};
})();
"""
 (d/'append-correction.js').write_text(patch);combined=(d/'worker-a273a62c.js').read_bytes()+patch.encode()
 (d/'worker-corrige.js').write_bytes(combined)
 print('patch bytes',len(patch.encode()),'gzip',len(gzip.compress(combined,compresslevel=9)))
if __name__=='__main__':build(Path(sys.argv[1]))
