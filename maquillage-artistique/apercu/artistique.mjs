const artRapide = (()=>{
function path(ctx, points, fill, stroke, width = 1) {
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

function spot(ctx, x, y, rx, ry, color, blur = false) {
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

function star(ctx, x, y, radius, color) {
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

const eyewearModels = [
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

const eyewearById = new Map(eyewearModels.map(model => [model.id, model]));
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

function paintEyewear(ctx, corners, descriptor, colors, intensity, bridge) {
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



const model = (id, name, category, colors) => Object.freeze({
  id, name, category, colors: Object.freeze(colors),
});

const effects = Object.freeze([
  model('glam', 'Glam doré', 'Apparence', ['#f8cd7d', '#9c5a38', '#3a2024']),
  model('prisme', 'Liner prisme', 'Musique', ['#ffdf58', '#ff246c', '#6a55ff']),
  model('toon', 'Regard BD', 'Amusant', ['#eff4ff', '#536bff', '#b72886']),
  model('dualite', 'Demi-visage lunaire', 'Ambiance', ['#e6dff6', '#372447', '#191322']),
  model('papillons', 'Jardin de papillons', 'Fêtes', ['#ffd56b', '#e95f9a', '#8863ed']),
  model('carnaval', 'Carnaval chromatique', 'Fêtes', ['#ffce32', '#ff4064', '#3162ff']),
  model('halo', 'Halo électrique', 'Jeux', ['#a7ef36', '#32d9ec', '#213a98']),
  model('cosmique', 'Ailes cosmiques', 'Ambiance', ['#fa94d8', '#7756e3', '#201738']),
  model('roseVelours', 'Rose velours', 'Apparence', ['#a76c67', '#e7828f', '#2d1820']),
  model('citronFume', 'Citron fumé', 'Musique', ['#dfff36', '#829b19', '#22261a']),
  model('sireneAbyssale', 'Sirène abyssale', 'Ambiance', ['#a7f8f3', '#845bf0', '#241332']),
  model('tigreSolaire', 'Tigre solaire', 'Jeux', ['#f99127', '#ffe5b2', '#351914']),
  model('crepusculePaillete', 'Crépuscule pailleté', 'Fêtes', ['#ffe295', '#ff783a', '#d01d78']),
  model('emeraudeMiroir', 'Émeraude miroir', 'Ambiance', ['#157571', '#8ee2d4', '#14232b']),
  model('rougeSatin', 'Rouge satin', 'Apparence', ['#be164d', '#ad6d51', '#2b1723']),
  model('lueurPeche', 'Lueur pêche', 'Apparence', ['#db7463', '#ffcfaa', '#793c38']),
  model('portraitRose', 'Portrait rosé', 'Apparence', ['#e6af91', '#b84661', '#ffceb8']),
  ...eyewearModels.map(({id, name, palette}) => model(id, name, 'Lunettes', palette)),
]);
const byId = new Map(effects.map(effect => [effect.id, effect]));

const portraitDefaults = [45, 55, 42];

function effectSettings(id, { intensity = 100, colors, levels } = {}) {
  const effect = byId.get(id);
  if (!effect || !Number.isFinite(intensity)) return null;
  if (colors !== undefined && (!Array.isArray(colors) || colors.length !== 3 ||
      !colors.every(color => typeof color === 'string' && /^#[\da-f]{6}$/i.test(color)))) return null;
  const settings = { id, intensity: Math.round(Math.max(0, Math.min(100, intensity))),
    colors: [...(colors ?? effect.colors)] };
  if (id !== 'portraitRose') return settings;
  const channels = levels ?? portraitDefaults;
  if (!Array.isArray(channels) || channels.length !== 3 ||
      !channels.every(level => Number.isInteger(level) && level >= 0 && level <= 100)) return null;
  return { ...settings, levels: [...channels] };
}

const oval = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365,
  379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127,
  162, 21, 54, 103, 67, 109];

function wing(ctx, x, y, scale, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-17, -22, -24, -5, -11, 2);
  ctx.bezierCurveTo(-20, 12, -3, 13, 0, 1);
  ctx.bezierCurveTo(3, 13, 20, 12, 11, 2);
  ctx.bezierCurveTo(24, -5, 17, -22, 0, 0);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

// Each eye is drawn in coordinates whose x-axis runs from the nose toward the temple.
const eyeArt = {
  glam(ctx, [gold, bronze, ink]) {
    spot(ctx, 34, -13, 30, 12, bronze, true);
    spot(ctx, 27, -10, 22, 10, gold, true);
    path(ctx, [[2, 0], [24, -6], [45, -7], [62, -14], [52, -2], [20, 1]], ink);
  },
  prisme(ctx, colors) {
    path(ctx, [[0, 0], [12, -15], [48, -23], [76, -25], [55, -3], [28, 3]], '#1e1525');
    const gradient = ctx.createLinearGradient(6, 0, 74, 0);
    colors.forEach((color, i) => gradient.addColorStop(i / 2, color));
    for (const y of [-15, -8]) path(ctx, [[9, y + 3], [30, y], [53, y - 5], [72, y - 9]], null, gradient, 3);
  },
  toon(ctx, [white, blue, pink]) {
    ctx.beginPath();
    ctx.ellipse(28, -1, 31, 21, 0, 0, Math.PI * 2);
    ctx.ellipse(27, -1, 25, 8, 0, 0, Math.PI * 2);
    ctx.fillStyle = white;
    ctx.fill('evenodd');
    path(ctx, [[1, -5], [12, -17], [31, -21], [48, -15], [55, -5]], null, pink, 4);
    path(ctx, [[7, -7], [26, -13], [45, -7]], null, blue, 4);
    for (const x of [16, 26, 36, 46]) spot(ctx, x, 24 + (x % 3), 2, 2, white);
  },
  dualite(ctx, [, violet, ink], side) {
    spot(ctx, 32, -7, 34, 20, violet, true);
    path(ctx, [[0, 1], [17, -10], [39, -13], [64, -21], [53, -4], [23, 0]], ink);
    if (side === 1) star(ctx, 59, 17, 8, violet);
  },
  papillons(ctx, [gold, pink, purple]) {
    spot(ctx, 38, -9, 36, 17, purple, true);
    spot(ctx, 53, 16, 32, 21, pink, true);
    wing(ctx, 64, -7, .62, gold);
    wing(ctx, 53, 18, .41, gold);
    wing(ctx, 11, -13, .34, pink);
  },
  carnaval(ctx, colors) {
    for (let i = 0; i < 7; i++) {
      const x = 8 + i * 8;
      const y = -6 - (i % 3) * 5;
      const color = colors[i % 3];
      path(ctx, [[x, y], [x + 5, y - 16], [x + 12, y - 25 - i], [x + 8, y]], color);
      spot(ctx, x + 1, 14 + (i * 7) % 18, 2, 2, color);
    }
  },
  halo(ctx, [lime, cyan, blue]) {
    spot(ctx, 30, -3, 41, 29, cyan, true);
    spot(ctx, 23, 5, 28, 20, blue, true);
    ctx.beginPath();
    ctx.ellipse(31, -2, 34, 21, -.13, .28, 2.8);
    ctx.lineWidth = 3;
    ctx.strokeStyle = lime;
    ctx.stroke();
    for (const i of [0, 1, 2, 3, 4]) star(ctx, 50 + i * 4, 17 + i * 3, 2 + i % 2, cyan);
  },
  cosmique(ctx, [pink, purple, ink]) {
    path(ctx, [[0, 1], [15, -15], [34, -21], [63, -27], [79, -37], [68, -9], [57, 5], [39, 9], [58, -5], [39, 0]], ink);
    path(ctx, [[2, -1], [25, -13], [50, -17], [77, -34]], null, purple, 5);
    path(ctx, [[14, -6], [35, -11], [61, -19]], null, pink, 2);
    star(ctx, 53, 17, 9, pink);
    star(ctx, 65, 12, 4, purple);
  },
  roseVelours(ctx, [rose, blush, ink]) {
    spot(ctx, 30, -10, 30, 11, rose, true);
    spot(ctx, 49, 41, 37, 20, blush, true);
    path(ctx, [[2,0],[23,-5],[47,-5],[66,-14],[56,-1],[26,2]], ink);
    for (const [x,y] of [[44,-5],[49,-6],[54,-7]]) {
      path(ctx, [[x,y],[x+6,y-5]], null, ink, 1.35);
    }
  },
  citronFume(ctx, [lime, olive, ink]) {
    spot(ctx, 38, 1, 37, 27, ink, true);
    spot(ctx, 31, -12, 31, 15, olive, true);
    spot(ctx, 12, -8, 32, 15, lime, true);
    spot(ctx, 2, 1, 9, 6, lime, true);
    path(ctx, [[1,5],[13,11],[29,13],[48,9],[54,4]], null, lime, 2.5);
  },
  sireneAbyssale(ctx, [aqua, violet, ink]) {
    spot(ctx, 30, -13, 38, 17, violet, true);
    path(ctx, [[0,0],[19,-9],[41,-10],[65,-24],[58,1],[40,8],[20,4]], ink);
    const gradient = ctx.createLinearGradient(51,-10,109,-66);
    gradient.addColorStop(0, aqua);
    gradient.addColorStop(.53, violet);
    gradient.addColorStop(1, ink);
    path(ctx, [[48,-5],[72,-34],[96,-72],[90,-37],[122,-56],[109,-21],
      [132,-15],[97,4],[122,15],[74,16],[59,34],[56,10]], gradient);
    for (const [x,y] of [[96,-72],[122,-56],[132,-15],[122,15]]) {
      path(ctx, [[57,4],[78,-2],[x,y]], null, aqua, 2);
    }
    for (const [x,y,r] of [[54,16,4],[63,20,3],[73,12,2],[19,-22,2]]) star(ctx,x,y,r,aqua);
  },
  tigreSolaire(ctx, [amber, cream, ink]) {
    spot(ctx, 32, -10, 36, 27, amber, true);
    spot(ctx, 39, 32, 38, 27, amber, true);
    path(ctx, [[4,-3],[18,-15],[41,-16],[63,-27],[53,-4],[27,3]], ink);
    for (const [x,y] of [[54,11],[62,24],[58,38]]) {
      path(ctx, [[x-31,y-4],[x-14,y+3],[x+4,y-3]], null, cream, 4);
      path(ctx, [[x-30,y],[x-14,y+6],[x+10,y-2],[x+3,y+7],[x-14,y+11]], ink);
    }
  },
  crepusculePaillete(ctx, [gold, coral, fuchsia]) {
    const gradient = ctx.createLinearGradient(24,-28,26,1);
    gradient.addColorStop(0,gold);
    gradient.addColorStop(.51,coral);
    gradient.addColorStop(1,fuchsia);
    path(ctx, [[2,-2],[13,-13],[27,-23],[49,-24],[63,-32],[55,-13],
      [52,-5],[34,1],[16,2]], gradient);
    path(ctx, [[3,0],[19,1],[39,1],[53,-3],[63,-12]], null, fuchsia, 3);
    for (const [x,y,r] of [[8,16,2],[18,20,2.5],[31,19,1.5],[45,16,3],
      [57,14,2],[63,4,2],[55,-18,1.6],[44,-21,2],[33,24,1.4]]) star(ctx,x,y,r,gold);
  },
  emeraudeMiroir(ctx, [emerald, frost, ink]) {
    spot(ctx, 31, -3, 39, 26, ink, true);
    spot(ctx, 29, -9, 31, 15, emerald, true);
    spot(ctx, 26, -11, 15, 10, frost, true);
    for (const [x,y] of [[15,-14],[22,-16],[27,-17],[31,-12],[35,-14],
      [20,-9],[25,-11],[30,-7],[35,-8],[24,-5]]) {
      spot(ctx,x,y,1.25,0.7,frost);
    }
    path(ctx, [[6,0],[20,3],[37,2],[53,-2],[62,-7]], null, ink, 3);
  },
  rougeSatin(ctx, [red, bronze, ink]) {
    spot(ctx, 34, -12, 36, 13, bronze, true);
    spot(ctx, 50, 41, 29, 10, red, true);
    path(ctx, [[1,1],[22,-4],[43,-5],[69,-16],[53,-1],[24,2]], ink);
  },
  lueurPeche(ctx, [peach, glow, brown]) {
    spot(ctx, 50, 39, 35, 23, peach, true);
    spot(ctx, 41, 28, 22, 8, glow, true);
    spot(ctx, 27, -10, 28, 11, brown, true);
    spot(ctx, 5, -1, 8, 5, glow, true);
    path(ctx, [[8,0],[21,-3],[39,-4],[56,-10],[45,-2],[28,1]], brown);
  },
};

function lunarMask(ctx, points, colors) {
  const center = [10, 151, 168, 6, 1, 2, 164, 18, 152].map(i => [...points[i]]);
  for (const i of [1, 3, 5, 7]) center[i][0] -= Math.hypot(points[263][0] - points[33][0], points[263][1] - points[33][1]) * .055;
  ctx.save();
  ctx.globalAlpha *= .68;
  path(ctx, [...oval.slice(0, 19).map(i => points[i]), ...[...center].reverse()], colors[0]);
  ctx.restore();
  path(ctx, center, null, colors[2], Math.max(1, Math.hypot(points[263][0] - points[33][0], points[263][1] - points[33][1]) * .025));
}


const outsideLip = [61,185,40,39,37,0,267,269,270,409,291,375,321,405,314,17,84,181,91,146];
const insideLip = [78,191,80,81,82,13,312,311,310,415,308,324,318,402,317,14,87,178,88,95];

function paintFaceDetails(ctx, landmarks, bounds, {id, colors}) {
  const lipOptions = {
    roseVelours: [0,.52], sireneAbyssale: [2,.83], rougeSatin: [0,.78], lueurPeche: [0,.47],
    tigreSolaire: [2,.73],
  };
  const option = lipOptions[id];
  if (!option) return;
  const {x,y,width,height} = bounds;
  const toPoint = index => {
    const point = landmarks[index];
    return point && Number.isFinite(point.x) && Number.isFinite(point.y)
      ? [x + point.x * width, y + point.y * height] : null;
  };
  if (id === 'tigreSolaire') {
    const brow = toPoint(9), bridge = toPoint(168), tip = toPoint(1);
    if (brow && bridge && tip) {
      const d = Math.hypot(bridge[0]-brow[0], bridge[1]-brow[1]);
      ctx.save();
      ctx.translate(...bridge);
      ctx.rotate(Math.atan2(bridge[1]-brow[1], bridge[0]-brow[0]) - Math.PI/2);
      ctx.scale(d,d);
      path(ctx, [[-1.05,-.38],[0,-2.14],[1.05,-.38],[.65,-.15],[0,-1.4],[-.65,-.15]], colors[0]);
      path(ctx, [[-.72,-.5],[0,-1.79],[.72,-.5]], null, colors[1], .17);
      path(ctx, [[-.27,-.42],[0,-1.14],[.27,-.42],[0,-.07]], colors[2]);
      ctx.restore();
      spot(ctx,...tip,d*.55,d*.25,colors[2]);
    }
  }
  const rings = [outsideLip.map(toPoint), insideLip.map(toPoint)];
  if (rings.some(points => points.some(point => !point))) return;
  const [color, opacity] = option;
  ctx.save();
  ctx.globalAlpha *= opacity;
  ctx.fillStyle = colors[color];
  ctx.beginPath();
  for (const [first,...rest] of rings) {
    ctx.moveTo(...first);
    for (const next of rest) ctx.lineTo(...next);
    ctx.closePath();
  }
  ctx.fill('evenodd');
  if (id === 'rougeSatin') {
    const highlight = [14,317,402].map(toPoint);
    path(ctx, highlight, null, colors[1], Math.max(1, width*.002));
  }
  ctx.restore();
}

function paintPortrait(ctx, landmarks, bounds, { colors, levels, intensity }, left, right) {
  const { x, y, width, height } = bounds;
  const [glow, blush, gloss] = colors;
  const [glowLevel, blushLevel, glossLevel] = levels.map(value => value / 100);
  const landmark = index => {
    const point = landmarks[index];
    return point && Number.isFinite(point.x) && Number.isFinite(point.y)
      ? [x + point.x * width, y + point.y * height] : null;
  };
  const dx = right[0] - left[0], dy = right[1] - left[1];
  const distance = Math.hypot(dx, dy);
  if (distance < 8) return false;
  const angle = Math.atan2(dy, dx);
  const softly = (index, rx, ry, color, strength) => {
    const point = landmark(index);
    if (!point || !strength) return;
    ctx.save();
    ctx.translate(...point);
    ctx.rotate(angle);
    ctx.globalAlpha *= strength;
    spot(ctx, 0, 0, distance * rx, distance * ry, color, true);
    ctx.restore();
  };

  ctx.save();
  try {
    ctx.globalAlpha *= intensity / 100;
    softly(50, .225, .13, blush, blushLevel * .44);
    softly(280, .225, .13, blush, blushLevel * .44);
    softly(101, .15, .07, glow, glowLevel * .36);
    softly(330, .15, .07, glow, glowLevel * .36);
    softly(151, .21, .13, glow, glowLevel * .23);
    softly(1, .064, .049, glow, glowLevel * .44);
    if (glossLevel) {
      const rings = [outsideLip.map(landmark), insideLip.map(landmark)];
      const lip = landmark(17);
      const inner = landmark(14);
      if (lip && inner && rings.every(ring => ring.every(Boolean))) {
        ctx.beginPath();
        for (const [first, ...rest] of rings) {
          ctx.moveTo(...first);
          for (const point of rest) ctx.lineTo(...point);
          ctx.closePath();
        }
        ctx.clip('evenodd');
        ctx.globalAlpha *= glossLevel * .59;
        const [gx, gy] = inner.map((value, index) => value * .65 + lip[index] * .35);
        ctx.translate(gx, gy);
        ctx.rotate(angle);
        spot(ctx, 0, 0, distance * .145, distance * .032, gloss, true);
      }
    }
  } finally {
    ctx.restore();
  }
  return true;
}

/**
 * Paint on the destination video frame. Landmarks are normalized to the source.
 * The viewport is the same drawImage destination rectangle used for the camera.
 * Mirror the camera and makeup together in the parent compositor.
 */
function paintMakeup(ctx, landmarks, viewport, settings) {
  if (!settings) return false;
  const active = effectSettings(settings.id, settings);
  if (!active?.intensity || !landmarks || !viewport) return false;
  const { x = 0, y = 0, width, height } = viewport;
  if (![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0) return false;

  const needed = active.id === 'dualite'
    ? [...oval, 151, 168, 6, 1, 2, 164, 18, 33, 133, 362, 263]
    : [33, 133, 362, 263];
  const points = [];
  for (const i of needed) {
    const p = landmarks[i];
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return false;
    points[i] = [x + p.x * width, y + p.y * height];
  }
  if (active.id === 'portraitRose') {
    return paintPortrait(ctx, landmarks, {x,y,width,height}, active, points[33], points[263]);
  }
  const descriptor = eyewearById.get(active.id);
  if (descriptor) {
    const nose = landmarks[168];
    const bridge = nose && Number.isFinite(nose.x) && Number.isFinite(nose.y)
      ? [x + nose.x * width, y + nose.y * height] : null;
    return paintEyewear(ctx, [points[33],points[133],points[362],points[263]],
      descriptor, active.colors, active.intensity, bridge);
  }
  const eyes = [[133, 33], [362, 263]].map(([inside, outside], side) => {
    const origin = points[inside];
    const delta = points[outside].map((value, i) => value - origin[i]);
    return { origin, angle: Math.atan2(delta[1], delta[0]), scale: Math.hypot(...delta) / 54, side };
  });
  if (eyes.some(eye => eye.scale < .04)) return false;

  ctx.save();
  try {
    ctx.globalAlpha *= active.intensity / 100;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (active.id === 'dualite') lunarMask(ctx, points, active.colors);
    paintFaceDetails(ctx, landmarks, {x,y,width,height}, active);
    for (const { origin, angle, scale, side } of eyes) {
      ctx.save();
      try {
        ctx.translate(...origin);
        ctx.rotate(angle);
        ctx.scale(scale, side ? scale : -scale);
        eyeArt[active.id](ctx, active.colors, side);
      } finally {
        ctx.restore();
      }
    }
  } finally {
    ctx.restore();
  }
  return true;
}


return {effects,effectSettings,paintMakeup};
})();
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

