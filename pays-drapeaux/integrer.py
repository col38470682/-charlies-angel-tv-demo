"""Create a narrow, append-only Worker patch from private generated HTTP fixtures."""
from pathlib import Path
import argparse, json, re, gzip, base64, subprocess, sys
ROOT=Path(__file__).resolve().parent
ROUTES={'tv':'/','photo-video':'/studio/maquillage-photo-video','message-masks':'/studio/camera-maquillage.js','remote-studio':'/studio-distant.js','shared-masks':'/studio/maquillage-direct.mjs'}
def once(s,a,b):
 if s.count(a)!=1:raise ValueError('Anchor missing or ambiguous: '+a[:100])
 return s.replace(a,b,1)
def shared(s):
 s=once(s,"    animalLook=settings?maskAPI.animalSettings(settings.id,settings):null;","    animalLook=normalizeMask(settings);\n    if(animalLook?.id==='country')await prepareCountry(animalLook);")
 s=once(s,"        detector = await initDetector();","        detector = screenMask(animalLook)?null:await initDetector();")
 s=once(s,"    let renderFailure = false;","    let renderFailure = false, loadingDetector=false;")
 s=once(s,"        if (!layers.length && !animalLook?.intensity) points = undefined;\n        else if (now - lastDetection >= 40) {\n          points = detector.detectForVideo(video, now).faceLandmarks[0];\n          lastDetection = now;\n        }","""        if (screenMask(animalLook)||(!layers.length&&!animalLook?.intensity))points=undefined;
        else if(!detector&&!loadingDetector){
          loadingDetector=true;initDetector().then(value=>{detector=value;}).catch(()=>say('Suivi du visage indisponible.')).finally(()=>{loadingDetector=false;});
        }else if(detector&&now-lastDetection>=40){
          points=detector.detectForVideo(video,now).faceLandmarks[0];lastDetection=now;
        }""")
 s=once(s,"        if(animalLook?.intensity&&points)maskAPI.paintAnimalMask(ctx,points,{width:canvas.width,height:canvas.height},animalLook);","        if(animalLook?.intensity)paintMask(ctx,points,{width:canvas.width,height:canvas.height},animalLook);")
 s=once(s,"  pick(settings){current=settings?maskAPI.animalSettings(settings.id,settings):null;},","  pick(settings){current=normalizeMask(settings);},\n  screenOnly:()=>screenMask(current),")
 s=once(s,"if(current)maskAPI.paintAnimalMask(ctx,points,{x,y,width:w,height:h},current);","if(current)paintMask(ctx,points,{x,y,width:w,height:h},current);")
 s=once(s,"export function monterMasques(container,{choose,finish,initial=null}){","function monterMasquesAnimaux(container,{choose,finish,initial=null}){")
 return s+'\n'+(ROOT/'country-effects.mjs').read_text()
def photo(s):
 s=once(s,"        if(points&&animalRenderer?.active())animalRenderer.paint(ctx,points,0,0,canvas.width,canvas.height);","        if(animalRenderer?.active())animalRenderer.paint(ctx,points,0,0,canvas.width,canvas.height);")
 # Screen effects can be selected before the camera without depending on facial landmark detection.
 s=once(s,"  async function initDetector(){","  let countryDetectorPending=false;\n  async function initDetector(){")
 s=once(s,"        if(now-lastTimestamp>=40){\n          points=detector.detectForVideo(video,now).faceLandmarks[0];\n          lastTimestamp=now;\n        }","""        if(animalRenderer?.screenOnly?.())points=undefined;
        else if(!detector&&!countryDetectorPending){
          countryDetectorPending=true;initDetector().catch(()=>say('Suivi du visage indisponible.')).finally(()=>{countryDetectorPending=false;});
        }else if(detector&&now-lastTimestamp>=40){
          points=detector.detectForVideo(video,now).faceLandmarks[0];lastTimestamp=now;
        }""")
 s=once(s,"      await initDetector();","      if(!animalRenderer?.screenOnly?.())await initDetector();")
 return s.replace('Masques animaux','Masques et drapeaux')
def camera(s):
 s=once(s,"  if (!landmarks) return;\n  if (look.composite){look.composite.paint(ctx,landmarks,x,y,w,h);return;}","  if (look.composite){look.composite.paint(ctx,landmarks,x,y,w,h);return;}\n  if (!landmarks) return;")
 s=once(s,"    const tracker=await getTracker();","    let tracker=values.composite?.screenOnly?.()?null:await getTracker();\n    let loadingTracker=false;")
 s=once(s,"      if(video.readyState>=2 && video.currentTime!==lastVideoTime && now-lastFrame>=detectInterval){","""      if(look.composite?.screenOnly?.()){
        landmarks=null;if(!reported||found){reported=true;found=false;report('Effet appliqué.');}
      }else if(!tracker){
        if(!loadingTracker){loadingTracker=true;getTracker().then(t=>{tracker=t;reported=false;}).catch(()=>report('Suivi du visage indisponible.')).finally(()=>{loadingTracker=false;});}
      }else if(video.readyState>=2 && video.currentTime!==lastVideoTime && now-lastFrame>=detectInterval){""")
 return s
def transform(name,s):
 if name=='shared-masks':return shared(s)
 if name=='photo-video':return photo(s)
 if name=='message-masks':return camera(s)
 if name in ('tv','remote-studio'):return s.replace('Masques animaux','Masques et drapeaux')
 raise ValueError(name)
# Build narrow response substitutions from local fixtures, requiring unique anchors.
def edit_pairs(a,b):
 from difflib import SequenceMatcher
 A=a.splitlines(True);B=b.splitlines(True);ranges=[]
 for t,i,j,k,l in SequenceMatcher(None,A,B,autojunk=False).get_opcodes():
  if t=='equal':continue
  if ranges and len(''.join(A[ranges[-1][1]:i]))<600:
   pi,pj,pk,pl=ranges.pop();ranges.append((pi,j,pk,l))
  else:ranges.append((i,j,k,l))
 edits=[];current=a
 for i,j,k,l in reversed(ranges):
  pos=len(''.join(A[:i]));old=''.join(A[i:j]);new=''.join(B[k:l])
  for n in (24,60,120,250,500):
   before=a[max(0,pos-n):pos];after=a[pos+len(old):pos+len(old)+n]
   if current.count(before+old+after)==1:break
  else:raise ValueError('Ambiguous response anchor')
  old=before+old+after;new=before+new+after
  current=current.replace(old,new,1);edits.append([old,new])
 if current!=b:raise ValueError('Response comparison failed')
 return edits
def build(fixtures,data,out):
 patches={}
 for name,route in ROUTES.items():
  a=(fixtures/f'append-{name}.generated').read_text();b=transform(name,a)
  patches[route]=edit_pairs(a,b)
  (out/f'expected-{name}.generated').write_text(b)
  print(name,len(patches[route]),'anchor groups')
 raw=data.read_bytes();encoded=base64.b64encode(gzip.compress(raw,compresslevel=9,mtime=0)).decode()
 # Line lengths bounded so VS Code Web can append in manageable portions.
 chunks=[encoded[i:i+10000] for i in range(0,len(encoded),10000)]
 patch="\n\n// CATV — Pays et drapeaux; test only. Natural Earth / flag-icons (MIT).\n(()=>{\n"
 patch+="const countryBundle=[\n"+',\n'.join(json.dumps(x) for x in chunks)+"\n].join('');\n"
 # Serialize each anchor separately; no huge generated HTML literals.
 patch+="const effects={\n"+',\n'.join(json.dumps(k)+':['+',\n'.join(json.dumps(x,ensure_ascii=True,separators=(',',':')) for x in v)+']' for k,v in patches.items())+"\n};\n"
 patch+="""
const previous=cloudflare_entry_default.fetch.bind(cloudflare_entry_default);
cloudflare_entry_default.fetch=async function(request,env,ctx){
 const path=new URL(request.url).pathname;
 if(path==='/studio/pays-drapeaux.json'){
  if(request.method!=='GET')return new Response(null,{status:405,headers:{Allow:'GET'}});
  const bytes=Uint8Array.from(atob(countryBundle),x=>x.charCodeAt(0));
  const data=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(data,{headers:{'content-type':'application/json; charset=utf-8','cache-control':'public, max-age=86400','x-content-type-options':'nosniff'}});
 }
 const response=await previous(request,env,ctx),edits=effects[path];
 if(request.method!=='GET'||!Array.isArray(edits)||!response.ok||!/text\\/(html|javascript)/i.test(response.headers.get('content-type')||''))return response;
 let body=await response.clone().text();
 for(const [oldPart,newPart] of edits){
  const i=body.indexOf(oldPart);if(i<0||body.indexOf(oldPart,i+oldPart.length)!==-1)return response;
  body=body.slice(0,i)+newPart+body.slice(i+oldPart.length);
 }
 const headers=new Headers(response.headers);for(const key of ['content-length','content-encoding','etag'])headers.delete(key);
 return new Response(body,{status:response.status,statusText:response.statusText,headers});
};
})();
"""
 (out/'append-pays.js').write_text(patch)
 print('Patch:',len(patch.encode()),'bytes, catalogue:',len(raw),'bytes')
 return patch
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('fixtures',type=Path);p.add_argument('catalogue',type=Path);p.add_argument('source',type=Path);p.add_argument('output',type=Path);a=p.parse_args()
 a.output.mkdir(mode=0o700,parents=True,exist_ok=False)
 patch=build(a.fixtures,a.catalogue,a.output);candidate=a.source.read_text()+patch
 (a.output/'cloudflare-entry-pays.js').write_text(candidate)
 for filename in ('append-pays.js','cloudflare-entry-pays.js'):(a.output/filename).chmod(0o600)
 result=subprocess.run(['node','--input-type=module','--check'],input=candidate,text=True,capture_output=True);assert result.returncode==0,result.stderr[-300:]
