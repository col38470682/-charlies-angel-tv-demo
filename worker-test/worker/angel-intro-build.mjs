import { readFileSync } from 'node:fs';
const root=new URL('../web/angel-intro/',import.meta.url);
const names=['complete','assembled','a','c','wing-left','wing-right','wordmark','t','v','star'];
export function injectAngelIntro(html){
  if(html.includes('id="angel-intro-launch"'))return html;
  const bodyTag=/<body\b[^>]*>/i;
  if(!bodyTag.test(html))throw new Error('Angel Intro: balise body manquante');
  const assets=Object.fromEntries(names.map(n=>[n,'data:image/webp;base64,'+readFileSync(new URL('assets/'+n+'.webp',root)).toString('base64')]));
  const code=readFileSync(new URL('launch.js',root),'utf8').replace('/*__ANGEL_INTRO_ASSETS__*/{}',()=>JSON.stringify(assets));
  if(code.toLowerCase().includes('</script'))throw new Error('Angel Intro: script non sûr à intégrer');
  const snippet='<script id="angel-intro-launch">'+code+'</script>';
  return html.replace(bodyTag,body=>body+snippet);
}
