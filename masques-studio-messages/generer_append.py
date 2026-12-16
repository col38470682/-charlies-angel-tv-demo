"""Generate the small dashboard append patch locally; never deploy or export source.

Input: private directory of orig-*.generated and new-*.generated responses,
produced from the same Worker before and after integrer.py with synthetic identity.
Output: a private JS suffix containing source anchors; do NOT publish this suffix.
"""
import argparse,json
from pathlib import Path
from difflib import SequenceMatcher

ROUTES={'tv':'/','photo-video':'/studio/maquillage-photo-video',
        'message-masks':'/studio/camera-maquillage.js','remote-studio':'/studio-distant.js'}

def generate(d):
    patches={}
    for name,route in ROUTES.items():
        a=(d/f'orig-{name}.generated').read_text()
        b=(d/f'new-{name}.generated').read_text()
        A=a.splitlines(True); B=b.splitlines(True)
        m=SequenceMatcher(None,A,B,autojunk=False)
        ranges=[]
        for tag,i,j,k,l in m.get_opcodes():
            if tag=='equal':continue
            if ranges and len(''.join(A[ranges[-1][1]:i]))<1000:
                pi,pj,pk,pl=ranges.pop();ranges.append((pi,j,pk,l))
            else:ranges.append((i,j,k,l))
        current=a;edits=[]
        for i,j,k,l in reversed(ranges):
            pos=len(''.join(A[:i]));old=''.join(A[i:j]);new=''.join(B[k:l])
            for n in (24,60,120,250,500):
                lo=max(0,pos-n);hi=min(len(a),pos+len(old)+n)
                before=a[lo:pos];after=a[pos+len(old):hi]
                if current.count(before+old+after)==1:break
            else:raise ValueError('Ancrage ambigu : '+name)
            old=before+old+after;new=before+new+after
            current=current.replace(old,new,1);edits.append([old,new])
        if current!=b:raise ValueError('Résultat différent : '+name)
        patches[route]=edits
    for unchanged in ('studio','shared-masks'):
        if (d/f'orig-{unchanged}.generated').read_bytes()!=(d/f'new-{unchanged}.generated').read_bytes():
            raise ValueError('Module partagé ou page Studio modifié : '+unchanged)
    return """\n\n// CATV: correctif ciblé masques animaux — Messages et Studio (test).
(()=>{
  const patches = """+json.dumps(patches,ensure_ascii=True,separators=(',',':'))+""";
  const original = cloudflare_entry_default.fetch.bind(cloudflare_entry_default);
  cloudflare_entry_default.fetch = async function(request,env,ctx){
    const response = await original(request,env,ctx);
    const edits = patches[new URL(request.url).pathname];
    if(request.method!=='GET'||!Array.isArray(edits)||!response.ok||
       !/text\\/(html|javascript)/i.test(response.headers.get('content-type')||''))return response;
    let html=await response.clone().text();
    for(const [oldPart,newPart] of edits){
      const i=html.indexOf(oldPart);
      if(i<0||html.indexOf(oldPart,i+oldPart.length)!==-1)return response;
      html=html.slice(0,i)+newPart+html.slice(i+oldPart.length);
    }
    const headers=new Headers(response.headers);
    for(const key of ['content-length','content-encoding','etag'])headers.delete(key);
    return new Response(html,{status:response.status,statusText:response.statusText,headers});
  };
})();
"""

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('responses',type=Path);p.add_argument('output',type=Path)
    a=p.parse_args()
    # The generated suffix includes private integration anchors. Store locally only.
    with a.output.open('x') as f:
        a.output.chmod(0o600);f.write(generate(a.responses))
