import { eyewearModels, eyewearById, paintEyewear, path, spot, star } from './montures.mjs';

const model = (id, name, category, colors) => Object.freeze({
  id, name, category, colors: Object.freeze(colors),
});

export const effects = Object.freeze([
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

export function effectSettings(id, { intensity = 100, colors, levels } = {}) {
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
export function paintMakeup(ctx, landmarks, viewport, settings) {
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
