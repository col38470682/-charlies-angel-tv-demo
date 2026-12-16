/* One shared palette for capture and LiveKit. Built-in masks never run user code. */
export function creerRenduMasque(){
 let current=null;
 return {
  pick(settings){current=settings?maskAPI.animalSettings(settings.id,settings):null;},
  active:()=>Boolean(current?.intensity),
  paint(ctx,points,x,y,w,h){if(current)maskAPI.paintAnimalMask(ctx,points,{x,y,width:w,height:h},current);}
 };
}

export function monterMasques(container,{choose,finish,initial=null}){
 let selected=initial&&maskAPI.animalSettings(initial.id,initial),busy=false;
 container.replaceChildren();
 const status=document.createElement('p');status.setAttribute('role','status');
 const filter=document.createElement('select');filter.setAttribute('aria-label','Catégorie animaux');
 filter.add(new Option('Tous les animaux',''));
 for(const name of [...new Set(maskAPI.animalPresets.map(m=>m.group))])filter.add(new Option(name,name));
 const grid=document.createElement('div');grid.className='quick-look-strip animal-mask-strip';
 const allModels=[{id:'',name:'Sans effet',group:''},...maskAPI.animalPresets];
 const cards=new Map();
 const edit=document.createElement('details');
 const summary=document.createElement('summary');summary.textContent='Ajuster le masque';edit.append(summary);
 const editor=document.createElement('div');editor.className='animal-mask-editor';edit.append(editor);
 const colorInputs=[0,1,2].map(i=>{
  const label=document.createElement('label');label.textContent='Teinte '+(i+1);
  const input=document.createElement('input');input.type='color';label.append(input);editor.append(label);return input;
 });
 const intensityLabel=document.createElement('label');intensityLabel.textContent='Intensité';
 const intensity=document.createElement('input');intensity.type='range';intensity.min=0;intensity.max=100;intensity.value=100;
 const output=document.createElement('output');intensityLabel.append(intensity,output);editor.append(intensityLabel);
 const confirm=document.createElement('button');confirm.type='button';confirm.className='pill';confirm.textContent='Appliquer';editor.append(confirm);
 const close=document.createElement('button');close.type='button';close.className='pill';close.textContent='Fermer';close.onclick=finish;
 function reflect(){
  for(const [id,b] of cards)b.setAttribute('aria-pressed',String(id===(selected?.id||'')));
  edit.hidden=!selected;
  if(selected){colorInputs.forEach((el,i)=>{el.value=selected.colors[i];});intensity.value=selected.intensity;output.value=selected.intensity+' %';}
 }
 async function apply(value,exit){
  if(busy)return;
  busy=true;grid.inert=true;editor.inert=true;status.textContent='';
  try{await choose(value);selected=value;reflect();if(exit)finish();}
  catch(error){status.textContent=error?.message||'Le masque est indisponible.';}
  finally{busy=false;grid.inert=false;editor.inert=false;}
 }
 for(const model of allModels){
  const button=document.createElement('button');button.type='button';button.className='quick-look-card animal-mask-card';
  button.dataset.animalMaskId=model.id;button.dataset.group=model.group;
  if(model.id){const preview=maskAPI.animalThumbnail(maskAPI.animalSettings(model.id));preview.className='animal-mask-thumb';button.append(preview);}
  else{const icon=document.createElement('span');icon.className='quick-look-portrait';icon.textContent='○';icon.setAttribute('aria-hidden','true');button.append(icon);}
  const name=document.createElement('span');name.textContent=model.name;button.append(name);
  button.onclick=()=>apply(model.id?maskAPI.animalSettings(model.id):null,!edit.open);
  cards.set(model.id,button);grid.append(button);
 }
 filter.onchange=()=>{for(const [id,card] of cards)card.hidden=Boolean(id&&filter.value&&card.dataset.group!==filter.value);};
 edit.addEventListener('toggle',()=>{if(edit.open)reflect();});
 function edited(){return selected&&maskAPI.animalSettings(selected.id,{colors:colorInputs.map(f=>f.value),intensity:intensity.valueAsNumber});}
 // Defer actual selection to "Appliquer": prevents a storm of camera restarts
 // when sliders or color editors are moved. Output remains synchronized.
 intensity.oninput=()=>{output.value=intensity.value+' %';};
 confirm.onclick=()=>{const value=edited();if(value)void apply(value,true);};
 container.append(status,filter,grid,edit,close);reflect();
 return {sync(settings){selected=settings?maskAPI.animalSettings(settings.id,settings):null;reflect();}};
}
