"""Build and check a private dashboard patch from a local authorized Worker export."""
import argparse,json,re,subprocess
from pathlib import Path
from integrer import integrate
from generer_append import generate
ROUTES=[('tv','/'),('studio','/studio/'),('photo-video','/studio/maquillage-photo-video'),
        ('shared-masks','/studio/maquillage-direct.mjs'),('message-masks','/studio/camera-maquillage.js'),
        ('remote-studio','/studio-distant.js')]

def private_write(path,s):
    with path.open('x') as f:
        path.chmod(0o600);f.write(s)

def syntax(s):
    r=subprocess.run(['node','--input-type=module','--check'],input=s,text=True,capture_output=True)
    if r.returncode:raise ValueError('Syntaxe JavaScript invalide. Vérifier en local.')

def fixture(source,out,prefix):
    # No external credentials, network fetches, real identity or D1 bindings.
    suffix=f"""
const fsResult=await import('node:fs/promises');
for(const [name,route] of {json.dumps(ROUTES)}) {{
 const res=await cloudflare_entry_default.fetch(new Request('https://fixture.test'+route,{{headers:{{'cf-access-authenticated-user-email':'fixture@example.com','x-account-id':'00000000-0000-4000-8000-000000000000'}}}}),{{}},{{waitUntil(){{}},access:{{getIdentity:async()=>({{email:'fixture@example.com'}})}}}});
 if(!res.ok)throw Error(name+' '+res.status);
 await fsResult.writeFile({json.dumps(str(out.resolve()))}+'/'+{json.dumps(prefix)}+name+'.generated',await res.text(),{{mode:0o600,flag:'wx'}});
 console.log({json.dumps(prefix)}+name+' HTTP '+res.status);
}}
"""
    r=subprocess.run(['node','--input-type=module'],input=source+suffix,text=True,capture_output=True)
    if r.returncode:raise ValueError('Échec fixture locale, aucun déploiement.')
    print(r.stdout,end='')

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('worker',type=Path);p.add_argument('private_output',type=Path)
    a=p.parse_args()
    a.private_output.mkdir(mode=0o700,parents=True,exist_ok=False)
    source=a.worker.read_text()
    patched=integrate(source)
    syntax(patched)
    fixture(source,a.private_output,'orig-')
    fixture(patched,a.private_output,'new-')
    append=generate(a.private_output)
    candidate=source+append
    syntax(candidate)
    fixture(candidate,a.private_output,'append-')
    for name,_ in ROUTES:
        old=a.private_output/f'new-{name}.generated'
        actual=a.private_output/f'append-{name}.generated'
        if old.read_bytes()!=actual.read_bytes():raise ValueError('Réponse différente : '+name)
        s=actual.read_text()
        scripts=re.findall(r'<script(?:\s[^>]*)?>([\s\S]*?)</script>',s) if name in ('tv','studio','photo-video') else [s]
        for script in scripts:
            if script.strip():syntax(script)
    private_write(a.private_output/'append-masques.js',append)
    private_write(a.private_output/'cloudflare-entry-append.js',candidate)
    print('PASS : 6 réponses identiques au correctif source ; syntaxe validée. Aucun déploiement.')
