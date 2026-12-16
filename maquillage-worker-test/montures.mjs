export function path(ctx, points, fill, stroke, width = 1) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  if (fill) {
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

export function spot(ctx, x, y, rx, ry, color, blur = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rx, ry);
  const paint = blur ? ctx.createRadialGradient(0, 0, .12, 0, 0, 1) : color;
  if (blur) {
    paint.addColorStop(0, color);
    paint.addColorStop(1, color + '00');
  }
  ctx.fillStyle = paint;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function star(ctx, x, y, radius, color) {
  const points = Array.from({ length: 8 }, (_, i) => {
    const angle = Math.PI * i / 4;
    const reach = radius * (i % 2 ? .27 : 1);
    return [x + Math.cos(angle) * reach, y + Math.sin(angle) * reach];
  });
  path(ctx, points, color);
}

const eyewearShape = {
  round: 'M 78,0 A 34,33 0 1,1 10,0 A 34,33 0 1,1 78,0 Z',
  thin: 'M 13,-7 Q 34,-25 77,-13 Q 82,-5 71,7 Q 43,21 20,14 Q 11,6 13,-7 Z',
  square: 'M 10,-21 L 82,-25 Q 89,-25 88,-17 L 76,23 Q 74,29 66,29 L 24,29 Q 18,28 15,21 Z',
  angular: 'M 10,-15 L 42,-23 L 93,-30 L 77,5 L 59,24 L 24,22 L 14,13 Z',
  aviator: 'M 13,-15 Q 43,-33 82,-22 Q 92,-18 86,-1 Q 70,36 51,38 Q 33,39 16,13 Q 11,-1 13,-15 Z',
  sport: 'M 12,-17 Q 49,-31 91,-21 L 85,2 Q 79,20 49,25 Q 20,30 17,14 Z',
  goggles: 'M 12,-21 Q 47,-29 78,-23 Q 89,-22 87,-10 L 82,19 Q 80,30 69,31 L 25,29 Q 15,26 13,15 Z',
  claws: 'M 12,-13 Q 29,-26 71,-26 L 86,-32 L 80,-19 L 93,-18 L 85,-8 L 90,-3 L 78,10 Q 61,30 23,24 Z',
  band: 'M -95,-21 Q 0,-30 95,-21 L 91,9 Q 0,24 -91,9 Z',
  visor: 'M -94,-34 Q 0,-44 94,-34 L 91,26 Q 89,37 72,39 L 24,38 Q 14,36 0,19 Q -14,36 -24,38 L -72,39 Q -89,37 -91,26 Z',
  butterfly: 'M -93,-43 Q -35,-5 0,-11 Q 35,-5 93,-43 Q 104,56 58,53 Q 30,52 11,23 Q 0,8 -11,23 Q -30,52 -58,53 Q -104,56 -93,-43 Z',
  integral: 'M -84,-47 Q 0,-68 84,-47 Q 101,-42 96,-19 Q 89,33 68,72 Q 60,88 0,90 Q -60,88 -68,72 Q -89,33 -96,-19 Q -101,-42 -84,-47 Z',
  ski: 'M -90,-34 Q 0,-48 90,-34 Q 104,-26 96,1 L 87,29 Q 81,48 60,46 L 29,42 Q 15,39 0,22 Q -15,39 -29,42 L -60,46 Q -81,48 -87,29 L -96,1 Q -104,-26 -90,-34 Z',
  wave: 'M -102,-23 Q -67,-37 0,-30 Q 67,-37 102,-23 L 82,9 L 89,22 L 63,27 Q 23,38 0,15 Q -23,38 -63,27 L -89,22 L -82,9 Z',
};

export const eyewearModels = [
  {id:'steampunk', name:'Rondes steampunk', shape:'round', rim:5, detail:'rivet', palette:['#b89b69','#15151a','#8d94a6']},
  {id:'retroNoir', name:'Rétro noir', shape:'thin', rim:3, palette:['#201923','#292838','#73768b']},
  {id:'carreFume', name:'Carré fumé', shape:'square', rim:5, palette:['#292229','#303543','#b4a4a2']},
  {id:'rectanglesOr', name:'Rectangles dorés', shape:'square', rim:4, detail:'double', palette:['#ce9c38','#48331d','#f8d395']},
  {id:'cristalY2K', name:'Cristal Y2K', shape:'angular', rim:4, detail:'crystal', palette:['#c7e9fc','#546884','#f0fdff']},
  {id:'aviateurAmbre', name:'Aviateur ambre', shape:'aviator', rim:2.5, detail:'double', palette:['#d9a155','#9b4c14','#ffe59e']},
  {id:'sportMiroir', name:'Sport miroir', shape:'sport', rim:5, detail:'sportMirror', palette:['#262232','#204b9e','#48f2bf']},
  {id:'sportSable', name:'Sport sable', shape:'sport', rim:7, detail:'matte', palette:['#c6ab82','#363638','#aba9a1']},
  {id:'grilleNoire', name:'Grille noire', shape:'sport', rim:6, detail:'mesh', palette:['#202329','#121416','#a5a9a9']},
  {id:'piloteRetro', name:'Masque pilote rétro', shape:'goggles', rim:8, detail:'strap', palette:['#673b31','#252634','#dbd3bc']},
  {id:'griffesBraise', name:'Griffes de braise', shape:'claws', rim:6, detail:'claws', palette:['#221b29','#9b2737','#ec9c39']},
  {id:'bandeauChrome', name:'Bandeau chrome', shape:'band', rim:2, detail:'chrome', palette:['#4e4e5a','#3a424b','#f3f8ff']},
  {id:'bandeauPrisme', name:'Bandeau prisme', shape:'band', rim:2, detail:'prism', palette:['#311934','#b749aa','#ffca45']},
  {id:'visiereNocturne', name:'Visière nocturne', shape:'visor', rim:5, detail:'cross', palette:['#1f1f29','#161923','#858f9d']},
  {id:'bouclierPapillon', name:'Bouclier papillon', shape:'butterfly', rim:2, detail:'chrome', palette:['#9b9da4','#3e4659','#ebe6d6']},
  {id:'masqueIntegral', name:'Masque intégral irisé', shape:'integral', rim:3, detail:'prism', palette:['#383156','#26378b','#58e4e1']},
  {id:'visiereStrass', name:'Visière à strass', shape:'ski', rim:6, detail:'gems', palette:['#d7a545','#2a1e3d','#ffe8c5']},
  {id:'lameTitane', name:'Lame titane', shape:'wave', rim:2, detail:'chrome', palette:['#747e94','#4b5565','#edf0f5']},
];

export const eyewearById = new Map(eyewearModels.map(model => [model.id, model]));
const shieldShapes = new Set(['band','visor','butterfly','integral','ski','wave']);
const shapePaths = new Map();

function sportMirrorLens(ctx, shape, [frame, tint, reflection], rim, view) {
  ctx.save();
  ctx.clip(shape);
  const shift = view * 48;
  const glass = ctx.createLinearGradient(18, -26, 82, 23);
  glass.addColorStop(0, frame + 'ed');
  glass.addColorStop(.46, tint + '88');
  glass.addColorStop(.78, tint + 'aa');
  glass.addColorStop(1, frame + 'd8');
  ctx.fillStyle = glass;
  ctx.fillRect(0, -45, 106, 92);
  const sheen = ctx.createRadialGradient(39 + shift, -15, 2, 39 + shift, -8, 47);
  sheen.addColorStop(0, reflection + 'bc');
  sheen.addColorStop(.56, reflection + '57');
  sheen.addColorStop(1, reflection + '00');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, -45, 106, 92);
  const stripe = ctx.createLinearGradient(9 + shift, -31, 61 + shift, 10);
  stripe.addColorStop(0, '#ffffff00');
  stripe.addColorStop(.45, '#ffffff00');
  stripe.addColorStop(.57, '#ffffff79');
  stripe.addColorStop(.76, '#ffffff08');
  stripe.addColorStop(1, '#ffffff00');
  ctx.fillStyle = stripe;
  ctx.fillRect(0, -45, 106, 92);
  ctx.restore();

  ctx.strokeStyle = frame;
  ctx.lineWidth = rim;
  ctx.stroke(shape);
  path(ctx, [[15,-18],[38,-23],[64,-25],[89,-21]], null, reflection + '86', 1);
  path(ctx, [[78,-10],[86,-15]], null, '#ffffff70', 1);
}

function eyewearLayers(ctx, shape, descriptor, colors, view = 0) {
  const [frame, tint, light] = colors;
  const {detail, rim} = descriptor;
  if (detail === 'sportMirror') {
    sportMirrorLens(ctx, shape, colors, rim, view);
    return;
  }
  const prism = detail === 'prism';
  ctx.save();
  ctx.clip(shape);
  const glass = ctx.createLinearGradient(prism ? -96 : -25, prism ? -25 : -45, prism ? 96 : 27, prism ? 35 : 75);
  glass.addColorStop(0, frame);
  glass.addColorStop(.29, prism ? light : tint);
  glass.addColorStop(.48, prism ? tint : light);
  glass.addColorStop(prism ? .66 : .54, tint);
  glass.addColorStop(1, prism ? light : frame);
  ctx.fillStyle = glass;
  ctx.fillRect(-115,-70,230,170);
  ctx.globalAlpha *= detail === 'matte' || detail === 'mesh' ? .18 : .37;
  const shine = ctx.createLinearGradient(-85,-25,85,40);
  shine.addColorStop(0, '#ffffff00');
  shine.addColorStop(.38, '#ffffff00');
  shine.addColorStop(.46, '#ffffffb0');
  shine.addColorStop(.51, '#ffffff10');
  shine.addColorStop(.58, '#ffffff00');
  shine.addColorStop(1, '#ffffff00');
  ctx.fillStyle = shine;
  ctx.fillRect(-115,-70,230,170);
  ctx.restore();
  if (detail === 'mesh') {
    ctx.save();
    ctx.clip(shape);
    ctx.fillStyle = light;
    ctx.globalAlpha *= .64;
    for (let y = -24; y < 29; y += 5) {
      for (let x = 13 + (y % 2 ? 2 : 0); x < 94; x += 5) ctx.fillRect(x,y,1.4,1.4);
    }
    ctx.restore();
  }
  ctx.strokeStyle = frame;
  ctx.lineWidth = rim;
  ctx.stroke(shape);
  if (['gems','chrome','crystal','double','strap'].includes(detail)) {
    ctx.save();
    ctx.strokeStyle = light;
    ctx.lineWidth = detail === 'crystal' ? 1.8 : 1.15;
    ctx.stroke(shape);
    ctx.restore();
  }
}

function eyewearDecoration(ctx, {detail}, [, , light]) {
  if (detail === 'cross') {
    path(ctx, [[-74,-28],[-17,2],[0,8],[17,2],[74,-28],[44,-3],[10,12],[36,26],[13,20],[0,15],[-13,20],[-36,26],[-10,12],[-44,-3]], light);
  }
  if (detail === 'gems') {
    for (let x = -84; x <= 84; x += 7) {
      const y = -38 + 5 * (x / 84) ** 2;
      spot(ctx,x,y,2.9,2.9,light);
      if (x % 14 === 0) star(ctx,x,y,4.7,'#ffffff');
    }
    for (const side of [-1,1]) {
      for (const [x,y] of [[23,37],[31,42],[40,44],[49,45],[58,46],[67,44],[76,40],[84,34],[89,26]]) {
        spot(ctx,side*x,y,2.7,2.7,light);
      }
    }
  }
}

export function paintEyewear(ctx, corners, descriptor, colors, intensity, bridge) {
  const [leftOuter,leftInner,rightInner,rightOuter] = corners;
  const dx = rightOuter[0] - leftOuter[0], dy = rightOuter[1] - leftOuter[1];
  const distance = Math.hypot(dx,dy);
  if (distance < 8) return false;
  const middle = [(leftOuter[0]+rightOuter[0])/2,(leftOuter[1]+rightOuter[1])/2];
  const angle = Math.atan2(dy,dx);
  const scale = distance / 122;
  const leftSize = Math.hypot(leftInner[0]-leftOuter[0],leftInner[1]-leftOuter[1]);
  const rightSize = Math.hypot(rightOuter[0]-rightInner[0],rightOuter[1]-rightInner[1]);
  const skew = Math.max(-.22, Math.min(.22, (rightSize-leftSize)/Math.max(1,leftSize+rightSize)));
  const noseShift = bridge
    ? Math.max(-8, Math.min(8,((bridge[0]-middle[0])*dx+(bridge[1]-middle[1])*dy)/distance/scale*.25))
    : 0;
  const [frame,,light] = colors;
  if (!shapePaths.has(descriptor.shape)) shapePaths.set(descriptor.shape,new Path2D(eyewearShape[descriptor.shape]));
  const glass = shapePaths.get(descriptor.shape);

  ctx.save();
  try {
    ctx.globalAlpha *= intensity / 100;
    ctx.translate(...middle);
    ctx.rotate(angle);
    ctx.scale(scale,scale);
    ctx.translate(noseShift,0);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const shield = shieldShapes.has(descriptor.shape);
    if (shield) {
      ctx.transform(1,0,skew*.25,1,0,0);
      eyewearLayers(ctx,glass,descriptor,colors);
      eyewearDecoration(ctx,descriptor,colors);
      return true;
    }
    path(ctx,[[-16,-9],[-7,-13],[7,-13],[16,-9]],null,frame,descriptor.rim);
    if (descriptor.detail === 'double') path(ctx,[[-16,-20],[16,-20]],null,frame,descriptor.rim/2);
    for (const side of [-1,1]) {
      ctx.save();
      ctx.scale(side*(1+side*skew),1);
      const arm = descriptor.detail === 'strap' ? 14 : 6;
      path(ctx,[[74,-14],[100,-19],[102,-13],[77,-9+arm]],frame);
      eyewearLayers(ctx,glass,descriptor,colors,side * (skew + noseShift / 28));
      if (descriptor.detail === 'rivet') {
        for (const [x,y] of [[79,-9],[81,0],[79,9]]) spot(ctx,x,y,2,2,light);
      }
      if (descriptor.detail === 'claws') {
        for (const [x,y] of [[44,-25],[62,-28],[78,-30]]) {
          path(ctx,[[x-7,y+2],[x+8,y-7],[x+2,y+9],[x-2,y+12]],frame);
          path(ctx,[[x-4,y+2],[x+5,y-4]],null,light,1.5);
        }
      }
      ctx.restore();
    }
    return true;
  } finally {
    ctx.restore();
  }
}
