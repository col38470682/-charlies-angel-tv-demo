export function monterLooksRapides(container, choose, customize) {
  const selections = new Map();
  const status = document.createElement('p');
  status.className = 'quick-look-status';
  status.setAttribute('role','status');
  const strip = document.createElement('div');
  strip.className = 'quick-look-strip';
  const cards = [{id:'',name:'Sans effet'}, ...catalogue.looks];
  for (const [index, look] of cards.entries()) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'quick-look-card';
    const portrait = document.createElement('span');
    portrait.setAttribute('aria-hidden','true');
    portrait.className = 'quick-look-portrait';
    if (look.id) {
      const slot = (index - 1) % 9;
      portrait.style.backgroundImage = 'url("' + portraitsExpress + '")';
      portrait.style.backgroundPosition = (slot % 3)*50 + '% ' + Math.floor(slot/3)*50 + '%';
      if (index > 12) portrait.style.filter = 'saturate(1.25) contrast(1.1)';
    } else portrait.textContent = '○';
    const label = document.createElement('span');
    label.textContent = look.name;
    button.append(portrait,label);
    selections.set(look.id,button);
    button.onclick = async () => {
      if (strip.inert) return;
      strip.inert = true;
      status.textContent = '';
      try {
        await choose(look.id);
        select(look.id);
      } catch(error) {
        status.textContent = error.message;
      } finally {
        strip.inert = false;
      }
    };
    strip.append(button);
  }
  if (customize) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Ajuster par zone';
    button.className = 'pill';
    button.onclick = customize;
    container.append(status,button,strip);
  } else container.append(status,strip);

  function select(id) {
    for (const [key,button] of selections) button.setAttribute('aria-pressed',String(id===key));
  }

  select('');
  return {select};
}

export function creerRenduExpress(controls, say) {
  const picker = document.createElement('select');
  picker.add(new Option('Aucun',''));
  const composer = choixMaquillage(catalogue,mesh,assets,picker,controls,say);
  const surface = document.createElement('canvas');
  const yeux = document.createElement('canvas');
  const ctx = surface.getContext('2d');
  return {
    pick:id=>composer.pick(id),
    active:()=>composer.layers().length>0,
    paint(output,points,x,y,w,h) {
      if (!points || !composer.layers().length) return;
      const scale = Math.min(1,640/Math.max(w,h));
      const width=Math.max(1,Math.round(w*scale)), height=Math.max(1,Math.round(h*scale));
      if (surface.width!==width) surface.width=width;
      if (surface.height!==height) surface.height=height;
      ctx.clearRect(0,0,width,height);
      for (const [zone,texture] of composer.layers()) {
        if (zone==='yeux') appliquerMaquillageYeux(ctx,yeux,texture,mesh,points);
        else appliquerMaquillage(ctx,texture,mesh,points);
      }
      output.drawImage(surface,x,y,w,h);
    }
  };
}
