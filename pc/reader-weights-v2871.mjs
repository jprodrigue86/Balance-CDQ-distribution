import {isAuthoredWeightsR9FieldsV2935} from './report-field-aliases-v2819.mjs';
// Weight certificate controls. Opening an existing report never rewrites dates.
import {tableBorderStyleV2872} from './pdf-layout-borders-v2872.mjs';
export const WEIGHT_FREQUENCIES=Object.freeze(['1 mois','2 mois','3 mois','4 mois','5 mois','6 mois','12 mois','24 mois','1 an','2 ans']);
export function weightsDateParts(value){
 const s=String(value??'').trim(),iso=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s),fr=/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/.exec(s);
 if(!iso&&!fr)return null;
 const y=+(iso?iso[1]:fr[3]),m=+(iso?iso[2]:fr[2]),d=+(iso?iso[3]:fr[1]);
 if(y<1000||y>9999||m<1||m>12||d<1||d>new Date(Date.UTC(y,m,0)).getUTCDate())return null;
 return {y,m,d};
}
export function weightNextDate(date,frequency){
 const parts=weightsDateParts(date),months={'1 mois':1,'2 mois':2,'3 mois':3,'4 mois':4,'5 mois':5,'6 mois':6,'12 mois':12,'24 mois':24,'1 an':12,'2 ans':24}[frequency];
 if(!parts||!months)return '';
 const first=new Date(Date.UTC(parts.y,parts.m-1+months,1)),y=first.getUTCFullYear(),m=first.getUTCMonth()+1;
 if(y>9999)return '';
 const d=Math.min(parts.d,new Date(Date.UTC(y,m,0)).getUTCDate());
 return `${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
}
export function weightDateSegments(name,value){
 const p=weightsDateParts(value);
 return Object.fromEntries([['jour',p?String(p.d).padStart(2,'0'):''],['mois',p?String(p.m).padStart(2,'0'):''],['annee',p?String(p.y):'']].map(([key,v])=>[name+'_'+key,v]));
}
function iso(value){const p=weightsDateParts(value);return p?`${p.y}-${String(p.m).padStart(2,'0')}-${String(p.d).padStart(2,'0')}`:'';}
export function weightsToday(now=new Date()){return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;}
import {installKitReader} from './weights-kit-reader.mjs';
export function installWeightsControlsV2871({surface,doc,fields,writeReference}){
 const definitions=name=>{const f=fields instanceof Map?fields.get(name):fields?.[name];return f?(Array.isArray(f)?f:[f]):[];};
 if(!definitions('poids_01_01').length||!definitions('poids_14_06').length||!definitions('date_prochain').length)return ()=>{};
 const authored=isAuthoredWeightsR9FieldsV2935(fields),boundCalendars=new WeakSet();
 const controller=new AbortController(),signal=controller.signal,buttons=new Set();let dialog=null,writing=false,uniformBorders=false,separated=false;
 const live=name=>surface.querySelector(`[name="${name}"]`);
 const read=name=>{const el=live(name);if(el)return el.value;const d=definitions(name)[0];return d?String(doc.annotationStorage.getValue(d.id,d)?.value??''):'';};
 let automatic=!read('date_prochain')||iso(read('date_prochain'))===weightNextDate(read('date_etalonnage'),read('frequence'));
 const segmented=name=>definitions(name+'_jour').length>0;
 function writeOne(name,value){
   for(const def of definitions(name)){def.value=value;def.formattedValue=value;doc.annotationStorage.setValue(def.id,{value,formattedValue:value});}
   const el=live(name);
   if(!el)return;
   // PDF.js rétablit sa valeur mémorisée au focus suivant. La mettre à jour
   // avec la date calculée avant le passage automatique au prochain champ.
   el.dispatchEvent(new CustomEvent('updatefromsandbox',{detail:{value,formattedValue:value}}));
   el.value=value;
   el.dispatchEvent(new Event('input',{bubbles:true}));
   el.dispatchEvent(new Event('change',{bubbles:true}));
   el.dispatchEvent(new Event('blur'));
 }
 function write(name,value){
  writing=true;
  try{
   writeOne(name,value);
   if(segmented(name))for(const [part,text] of Object.entries(weightDateSegments(name,value)))writeOne(part,text);
  }finally{writing=false;}
 }
 function calculate(force=false){const due=weightNextDate(read('date_etalonnage'),read('frequence'));if(due&&(automatic||force)){automatic=true;write('date_prochain',due);}return due;}
 surface.addEventListener('change',event=>{
  if(writing)return;
  const part=/^(date_etalonnage|date_prochain)_(jour|mois|annee)$/.exec(event.target.name);
  if(part){
   const name=part[1],value=iso(read(name+'_jour')+'/'+read(name+'_mois')+'/'+read(name+'_annee'));
   writing=true;
   try{writeOne(name,value);}finally{writing=false;}
   if(name==='date_prochain')automatic=!value;else if(value)calculate();
   return;
  }
  if(event.target.name==='date_prochain')automatic=!event.target.value;
  if(event.target.name==='frequence')calculate(true);
  else if(event.target.name==='date_etalonnage')calculate();
 },{signal});
 function open(name){
  if(name==='date_etalonnage'){
   const today=weightsToday();
   write(name,today);
   for(let i=1;i<=5;i++){
    const prefix='balance_'+String(i).padStart(2,'0')+'_';
    if(['01','02','03','04','05'].some(column=>read(prefix+column).trim())&&definitions(prefix+'06').length){
     write(prefix+'06',today);
    }
   }
   calculate(true);
   return;
  }
  if(name==='date_prochain'){calculate(true);return;}
  if(dialog)dialog.remove();dialog=document.createElement('dialog');dialog.setAttribute('aria-label','Date d’approbation');
  dialog.style.cssText='max-width:90vw;padding:20px;border:1px solid #6db8c9;border-radius:10px;background:#fff;color:#102951;';
  const label=document.createElement('label');label.textContent=dialog.getAttribute('aria-label');const picker=document.createElement('input');picker.type='date';picker.value=iso(read(name))||weightsToday();picker.style.cssText='display:block;font:inherit;padding:10px;margin:12px 0';label.append(picker);dialog.append(label);
  const row=document.createElement('div');row.style.cssText='display:flex;gap:8px;flex-wrap:wrap';dialog.append(row);
  const close=()=>{dialog?.close();dialog?.remove();dialog=null;};
  const button=(text,action)=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.style.cssText='padding:10px;font:inherit';b.onclick=action;row.append(b);};
  button('Aujourd’hui',()=>{picker.value=weightsToday();});
  button('Appliquer',()=>{if(!weightsDateParts(picker.value)){picker.setCustomValidity('Choisissez une date valide.');picker.reportValidity();return;}write(name,picker.value);close();});
  button('Annuler',close);picker.oninput=()=>picker.setCustomValidity('');dialog.addEventListener('cancel',e=>{e.preventDefault();close();});document.body.append(dialog);dialog.showModal();picker.focus();
 }
 function refresh(){
  if(uniformBorders)for(const field of surface.querySelectorAll('input,textarea,select')){
   const section=field.closest('section'),sides=tableBorderStyleV2872(field.name,1,separated);if(!section||!sides)continue;
   for(const [key,value]of Object.entries(sides)){
    const property=key.replace(/[A-Z]/g,c=>'-'+c.toLowerCase());
    const next=key.startsWith('border')&&key.endsWith('Width')&&value!=='0px'?'calc(0.6px * var(--total-scale-factor))':value;
    if(section.style.getPropertyValue(property)!==next||section.style.getPropertyPriority(property)!=='important')section.style.setProperty(property,next,'important');
   }
  }
  // The historical reader has a global Arial Bold rule. New certificates
  // keep their authored regular Roboto Condensed typeface in live controls.
  if(definitions('classe').length)for(const field of surface.querySelectorAll('input,textarea,select,button.cdq-choice-field')){
   if(!field.name||!definitions(field.name).length)continue;
   for(const [key,value] of Object.entries({'font-family':'CDQForm2918, sans-serif','font-weight':'700','color':authored?'#000000':'#092952','-webkit-text-fill-color':authored?'#000000':'#092952'}))
    if(field.style.getPropertyValue(key)!==value||field.style.getPropertyPriority(key)!=='important')field.style.setProperty(key,value,'important');
  }
  if(authored){
   for(const [buttonName,dateName]of [['calendrier_date','date_etalonnage'],['calendrier_prochain','date_prochain']]){
    // Initial prefill can supply the hidden ISO value before the three parts.
    // Fill only an entirely empty visible date; retain every manual part.
    if(weightsDateParts(read(dateName))&&['jour','mois','annee'].every(part=>!read(dateName+'_'+part)))write(dateName,read(dateName));
    for(const def of definitions(buttonName)){
     const target=surface.querySelector('[data-element-id="'+CSS.escape(def.id)+'"]')||live(buttonName);
     if(!target||boundCalendars.has(target))continue;
     target.addEventListener('click',event=>{event.preventDefault();event.stopImmediatePropagation();open(dateName);},{capture:true,signal});
     boundCalendars.add(target);
    }
   }
   return;
  }
  for(const name of ['date_etalonnage','date_prochain','date_approbation']){
   const outside=segmented(name),field=live(outside?name+'_annee':name),section=field?.closest('section');if(!section)continue;
   field.style.setProperty('box-sizing','border-box','important');
   if(!outside)field.style.setProperty('padding-inline-end','calc(20px * var(--total-scale-factor))','important');
   const year=definitions('date_etalonnage_annee')[0]?.rect, next=definitions('date_prochain_jour')[0]?.rect;
   const printed=outside && year && next && Math.abs(year[2]-270)<.12 && Math.abs(next[0]-423)<.12;
   const printedX=name==='date_etalonnage'?279:name==='date_prochain'?398:null;
   const hitField=printed && printedX!==null ? live(name==="date_etalonnage"?name+"_annee":name+"_jour") : field;
   const hit=hitField?.closest('section')||section;
   if(hit.querySelector('[data-cdq-weight-calendar]'))continue;
   const b=document.createElement('button');b.type='button';b.dataset.cdqWeightCalendar=name;b.setAttribute('aria-label','Calendrier : '+name.replaceAll('_',' '));b.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6M17 2v6M3 11h18M7 15h3M14 15h3M7 18h3M14 18h3"/></svg>';b.style.cssText='position:absolute;box-sizing:border-box;right:calc(.6px * var(--total-scale-factor));top:calc(.6px * var(--total-scale-factor));height:calc(100% - 1.2px * var(--total-scale-factor));width:min(25%,calc(18px * var(--total-scale-factor)));min-height:0;min-width:0;line-height:1;padding:0;border:0;background:white;color:#102951;z-index:2';
   if(outside){
    section.style.overflow='visible';
    Object.assign(b.style,{left:'calc(100% + 1px * var(--total-scale-factor))',right:'auto',width:'calc(15px * var(--total-scale-factor))',color:'#1769a7'});
   }
   if(printed && printedX!==null){
    // Use the existing PDF icon as the button face at every zoom.
    const group=definitions(hitField.name)[0].rect;
    hit.style.overflow='visible';
    b.replaceChildren();b.dataset.cdqPrintedCalendar='2918';
    Object.assign(b.style,{background:'transparent',color:'inherit',left:'calc('+(printedX-group[0])+'px * var(--total-scale-factor))',right:'auto',top:'calc(-1.6px * var(--total-scale-factor))',height:'calc(16.3px * var(--total-scale-factor))',width:'calc(15px * var(--total-scale-factor))',pointerEvents:'auto'});
   }
   b.addEventListener('click',()=>open(name),{signal});hit.append(b);buttons.add(b);
  }
 }
 installKitReader({surface,definitions,read,write:writeReference,signal});
 const observer=new MutationObserver(refresh);observer.observe(surface,{subtree:true,childList:true});refresh();
 Promise.resolve(doc.getMetadata()).then(metadata=>{if(!authored&&!signal.aborted&&String(metadata?.info?.Custom?.CDQVisualV2872||'')==='2872'){uniformBorders=true;separated=String(metadata?.info?.Custom?.CDQCellsSeparatedV2874||'')==='2874';refresh();}}).catch(()=>{});
 return()=>{controller.abort();observer.disconnect();for(const b of buttons)b.remove();dialog?.remove();};
}
