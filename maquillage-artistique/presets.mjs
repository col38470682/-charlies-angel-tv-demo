/* Artistic presets reuse the existing Charlie's Angel TV landmark renderer. */
const artisticIDs = [
  'prisme','citronFume','emeraudeMiroir','crepusculePaillete','glam',
  'roseVelours','cosmique','papillons','sireneAbyssale','halo','carnaval','dualite'
];
export const artisticPresets = artisticIDs.map(id => {
  const effect = artRapide.effects.find(item => item.id === id);
  if (!effect) throw new Error('Effet manquant : '+id);
  return {...effect, colors:[...effect.colors]};
});
export function artisticSettings(id, settings) {
  if (!artisticIDs.includes(id)) return null;
  return artRapide.effectSettings(id,settings);
}
export function paintArtistic(ctx, points, viewport, settings) {
  return settings && artRapide.paintMakeup(ctx,points,viewport,settings);
}
export function artisticThumbnail(settings) {
  const canvas = document.createElement('canvas');
  canvas.width = 144; canvas.height = 110;
  canvas.setAttribute('aria-hidden','true');
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#272033';ctx.fillRect(0,0,144,110);
  ctx.fillStyle='#9f7358';ctx.beginPath();ctx.ellipse(72,58,40,47,0,0,Math.PI*2);ctx.fill();
  const points=Array.from({length:478},()=>({x:.5,y:.5}));
  const p=(i,x,y)=>points[i]={x:x/144,y:y/110};
  const oval=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109];
  oval.forEach((id,i)=>{let a=-Math.PI/2+i*2*Math.PI/oval.length;p(id,72+40*Math.cos(a),58+47*Math.sin(a));});
  for(const [id,x,y] of [[33,39,48],[133,63,48],[362,81,48],[263,105,48],[151,72,23],[168,72,39],[6,72,47],[1,72,60],[2,72,65],[164,72,72],[18,72,84]])p(id,x,y);
  for(const [x,y] of [[51,48],[93,48]]) {
    ctx.fillStyle='#eeded0';ctx.beginPath();ctx.ellipse(x,y,12,5,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#362332';ctx.beginPath();ctx.arc(x,y,4.1,0,Math.PI*2);ctx.fill();
  }
  ctx.strokeStyle='#573f38';ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(38,37);ctx.quadraticCurveTo(51,31,63,36);ctx.moveTo(81,36);ctx.quadraticCurveTo(93,31,106,37);ctx.stroke();
  ctx.fillStyle='#77444c';ctx.beginPath();ctx.ellipse(72,81,13,4,0,0,Math.PI*2);ctx.fill();
  paintArtistic(ctx,points,{width:144,height:110},settings);
  return canvas;
}
