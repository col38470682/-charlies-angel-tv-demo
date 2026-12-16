"""Local HTTP fixture assertions and JS syntax; no remote deployment."""
from pathlib import Path
import argparse,json,subprocess,re
p=argparse.ArgumentParser();p.add_argument('build',type=Path);p.add_argument('catalogue',type=Path);a=p.parse_args()
d=a.build.resolve();source=(d/'cloudflare-entry-pays.js').read_text()
routes={'tv':'/','photo-video':'/studio/maquillage-photo-video','message-masks':'/studio/camera-maquillage.js','remote-studio':'/studio-distant.js','shared-masks':'/studio/maquillage-direct.mjs','catalogue':'/studio/pays-drapeaux.json','studio':'/studio/'}
code=source+f"""
const fsTest=await import('node:fs/promises');
for(const [name,path] of Object.entries({json.dumps(routes)})){{
 const res=await cloudflare_entry_default.fetch(new Request('https://fixture.test'+path,{{headers:{{'cf-access-authenticated-user-email':'fixture@example.com','x-account-id':'00000000-0000-4000-8000-000000000000'}}}}),{{}},{{waitUntil(){{}},access:{{getIdentity:async()=>({{email:'fixture@example.com'}})}}}});
 if(!res.ok)throw Error(name+' '+res.status);
 const out=await res.text();
 await fsTest.writeFile({json.dumps(str(d))}+'/actual-'+name+'.generated',out,{{mode:0o600}});
 console.log(name+' HTTP '+res.status);
}}
const denied=await cloudflare_entry_default.fetch(new Request('https://fixture.test/studio/pays-drapeaux.json',{{method:'POST'}}),{{}},{{}});
if(denied.status!==405)throw Error('method');
"""
r=subprocess.run(['node','--input-type=module'],input=code,text=True,capture_output=True)
print(r.stdout);assert not r.returncode,r.stderr[-400:]
for name in routes:
 f=d/f'actual-{name}.generated'
 if name=='catalogue':
  assert f.read_bytes()==a.catalogue.read_bytes()
  data=json.loads(f.read_bytes());assert len(data['rows'])==236 and len({x['c'] for x in data['rows']})==236
  continue
 expected=d/f'expected-{name}.generated'
 if expected.exists():assert expected.read_bytes()==f.read_bytes(),name
 if name in ('tv','studio','photo-video'):scripts=re.findall(r'<script(?:\s[^>]*)?>([\s\S]*?)</script>',f.read_text())
 else:scripts=[f.read_text()]
 for script in scripts:
  if script.strip():
   r=subprocess.run(['node','--input-type=module','--check'],input=script,text=True,capture_output=True)
   assert not r.returncode,(name,r.stderr[-400:])
print('PASS: 236 assets, fixture routes, exact response changes, syntax and GET-only endpoint.')
