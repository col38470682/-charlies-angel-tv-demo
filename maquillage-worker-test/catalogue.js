const artEditor = document.createElement('fieldset');
artEditor.hidden = true;
const artTitle = document.createElement('legend');
artEditor.append(artTitle);
const artColors = Array.from({length:3}, (_, index) => {
  const label = document.createElement('label');
  label.textContent = 'Teinte ' + (index + 1) + ' ';
  const field = document.createElement('input');
  field.type = 'color';
  label.append(field);
  artEditor.append(label);
  return field;
});
const artIntensityLabel = document.createElement('label');
artIntensityLabel.textContent = 'Intensité ';
const artIntensity = document.createElement('input');
artIntensity.type = 'range';
artIntensity.max = 100;
const artIntensityValue = document.createElement('output');
artIntensityLabel.append(artIntensity, artIntensityValue);
artEditor.append(artIntensityLabel);
const exitArt = button('Revenir au nuancier', 'apply');
exitArt.textContent = 'Revenir au nuancier';
artEditor.append(exitArt);
makeupEditor.prepend(artEditor);
artEditor.id = 'art-makeup-editor';
let artisticLook = null;

function showArtisticLook(settings, preview = true) {
  artisticLook = Array.isArray(settings) ? null : artisticMakeup.effectSettings(settings?.id, settings);
  artEditor.hidden = !artisticLook;
  for (const id of ['looks', 'categories', 'swatches', 'makeup-intensity']) {
    const element = document.getElementById(id);
    (id === 'makeup-intensity' ? element.closest('label') : element).hidden = Boolean(artisticLook);
  }
  if (artisticLook) {
    artTitle.textContent = artisticMakeup.effects.find(effect => effect.id === artisticLook.id).name;
    artColors.forEach((input, index) => { input.value = artisticLook.colors[index]; });
    artIntensity.value = artisticLook.intensity;
    artIntensityValue.value = artisticLook.intensity + ' %';
  }
  if (preview) send();
}
artEditor.addEventListener('input', () => {
  showArtisticLook({
    id: artisticLook.id,
    colors: artColors.map(input => input.value),
    intensity: artIntensity.valueAsNumber
  });
});
exitArt.addEventListener('click', () => {
  showArtisticLook(null);
  looks.querySelector('button')?.focus();
});

function artisticThumbnail(settings) {
  const canvas = document.createElement('canvas');
  canvas.width = 144;
  canvas.height = 104;
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.fillStyle = '#242333';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#b98b75';
  ctx.beginPath();
  ctx.ellipse(72, 53, 36, 45, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#382834';
  for (const x of [56, 88]) {
    ctx.beginPath();
    ctx.ellipse(x, 49, 9, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const landmarks = [];
  for (const [index, x, y] of [[33,47,49],[133,65,49],[362,79,49],[263,97,49],
    [151,72,21],[168,72,37],[6,72,47],[1,72,59],[2,72,65],[164,72,73],[18,72,87]]) {
    landmarks[index] = {x: x / 144, y: y / 104};
  }
  artisticMakeup.oval.forEach((index, position) => {
    const angle = -Math.PI / 2 + position * Math.PI * 2 / artisticMakeup.oval.length;
    landmarks[index] = {x: (72 + 36 * Math.cos(angle)) / 144, y: (53 + 45 * Math.sin(angle)) / 104};
  });
  artisticMakeup.paintMakeup(ctx, landmarks, {width:144,height:104}, settings);
  return canvas;
}

function artisticChoices(category) {
  const categories = {Apparence:'apparence', Musique:'musique', Amusant:'amusant',
    Ambiance:'ambiance', Fêtes:'fetes', Jeux:'jeux'};
  return artisticMakeup.effects
    .filter(effect => ['tendances','nouveautes'].includes(category) || categories[effect.category] === category)
    .map(effect => artisticMakeup.effectSettings(effect.id));
}

function makeupEnabled(settings) {
  return Array.isArray(settings) ? settings.some(([, amount]) => amount > 0) : settings.intensity > 0;
}
