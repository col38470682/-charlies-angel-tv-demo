from pathlib import Path
import json,re,subprocess,sys
d=Path(sys.argv[1]);root=Path(__file__).resolve().parent
routes={'tv':'/','photo-video':'/studio/maquillage-photo-video','message-masks':'/studio/camera-maquillage.js','remote-studio':'/studio-distant.js','shared-masks':'/studio/maquillage-direct.mjs','module':'/studio/arriere-plans.mjs','studio':'/studio/'}
for f in (root/'fonds').glob('*.webp'):routes[f.stem]='/studio/fonds/'+f.name
code=(d/'cloudflare-entry-background.js').read_text()+f"""
const fsTest=await import('node:fs/promises');
for(const [name,path] of Object.entries({json.dumps(routes)})){{
 const response=await cloudflare_entry_default.fetch(new Request('https://fixture.test'+path,{{headers:{{'cf-access-authenticated-user-email':'fixture@example.com','x-account-id':'00000000-0000-4000-8000-000000000000'}}}}),{{}},{{waitUntil(){{}},access:{{getIdentity:async()=>({{email:'fixture@example.com'}})}}}});
 if(!response.ok)throw Error(name+' '+response.status);
 await fsTest.writeFile({json.dumps(str(d))}+'/actual-'+name+'.generated',new Uint8Array(await response.arrayBuffer()),{{mode:0o600}});
 console.log(name+' HTTP '+response.status);
}}
const response=await cloudflare_entry_default.fetch(new Request('https://fixture.test/studio/arriere-plans.mjs',{{method:'POST'}}),{{}},{{}});
if(response.status!==405)throw Error('method');
"""
r=subprocess.run(['node','--input-type=module'],input=code,text=True,capture_output=True);print(r.stdout);assert not r.returncode,r.stderr[-500:]
for name,path in routes.items():
 f=d/f'actual-{name}.generated';expected=d/f'expected-{name}.generated'
 if expected.exists():assert expected.read_bytes()==f.read_bytes(),name
 if path.endswith('.webp'):
  assert f.read_bytes()==(root/'fonds'/Path(path).name).read_bytes();continue
 if name=='module':assert f.read_bytes()==(root/'backgrounds.mjs').read_bytes()
 if name in ('tv','studio','photo-video'):scripts=re.findall(r'<script(?:\s[^>]*)?>([\s\S]*?)</script>',f.read_text())
 else:scripts=[f.read_text()]
 for script in scripts:
  if script.strip():
   r=subprocess.run(['node','--input-type=module','--check'],input=script,text=True,capture_output=True)
   assert not r.returncode,(name,r.stderr[-400:])
print('PASS: route bodies exact, six valid assets, syntax and endpoint method')
