import {reportFieldNameV2819} from './report-field-aliases-v2819.mjs';
import {findCalibration} from './calibration-db-v2565.mjs';
import {devicesFromPdfFields} from './calibration-scan-v2668.mjs';

function defs(fields,name){
  const raw=fields instanceof Map?fields.get(name):fields?.[name];
  return raw?Array.isArray(raw)?raw:[raw]:[];
}
function storedValue(doc,definition){
  if(!definition)return '';
  try{
    const stored=definition.id?doc.annotationStorage.getValue(definition.id,definition):definition;
    return String(stored?.value??definition.value??definition.defaultValue??'').trim();
  }catch(_){return String(definition.value??definition.defaultValue??'').trim();}
}
function fieldValue(surface,doc,fields,name){
  name=reportFieldNameV2819(fields,name);
  const live=surface?.querySelector?.('[name="'+CSS.escape(name)+'"]');
  if(live)return String(live.value||'').trim();
  for(const d of defs(fields,name)){const value=storedValue(doc,d);if(value)return value;}
  return '';
}
// Le lecteur est un frère du sélecteur dans index.html, ou son enfant
// direct. Ne jamais envoyer le rapport, son contexte ou son contenu par message.
function readerScope(requestId){
  try{
    if(parent===window||parent.location.origin!==location.origin||!frameElement?.isConnected||frameElement.hidden)return null;
    const hosted=parent.document.getElementById('legacy-pdf-reader')===frameElement;
    if(!hosted&&parent.document.getElementById('cdqReaderFrame')!==frameElement)return null;
    const selector=hosted?parent.document.getElementById('app')?.contentWindow:parent;
    if(!selector||selector.location.origin!==location.origin||!selector.location.pathname.endsWith('/Selector.html'))return null;
    const root=selector.document.documentElement;
    if(hosted&&(!requestId||root.dataset.cdqReaderSessionV2679!==requestId))return null;
    const access=selector.cdqReaderWorkspaceV2767?.();
    if(access?.ready!==true||!access.owner||!access.sessionId)return null;
    return {selector,owner:access.owner,session:access.sessionId};
  }catch{return null}
}

function showHelp(method,device,onClose){
  const dialog=document.createElement('dialog');
  dialog.id='cdqReaderCalibration3077';
  dialog.setAttribute('aria-labelledby','cdqReaderCalibrationTitle3077');
  dialog.style.cssText='box-sizing:border-box;width:min(94vw,640px);max-height:90dvh;padding:0 18px 16px;overflow:auto;overflow-wrap:anywhere;color:var(--cdq-ink,#eef7ff);background:var(--cdq-surface,#142a3b);border:1px solid var(--cdq-line,#6e8aa4);border-radius:16px;font:16px/1.45 system-ui,sans-serif';
  const add=(host,tag,text)=>{
    const node=document.createElement(tag);
    node.textContent=text??'';
    host.append(node);
    return node;
  };
  const bar=add(dialog,'div');
  bar.style.cssText='position:sticky;top:0;background:inherit;display:flex;align-items:center;gap:10px;padding:10px 0';
  const heading=add(bar,'strong','Méthode de calibration');
  heading.id='cdqReaderCalibrationTitle3077';
  const close=add(bar,'button','Fermer');
  close.type='button';
  close.style.cssText='margin-left:auto;min-height:44px;color:inherit;background:transparent;border:1px solid currentColor;border-radius:8px;padding:6px 12px';
  close.onclick=()=>dialog.close();
  add(dialog,'h3',device.manufacturer+' '+device.model);
  if(!method?.steps?.length){
    add(dialog,'p',method===null?'Aucune méthode validée pour cette référence. Vérifiez le fabricant et le modèle dans le rapport.':
      'La méthode est indisponible dans cette session. Vérifiez votre connexion et réessayez dans la bibliothèque Calibration.');
  }else{
    if(method.intro)add(dialog,'p',method.intro);
    const steps=add(dialog,'ol');
    steps.style.paddingLeft='1.6em';
    for(const step of method.steps){
      const li=add(steps,'li');
      add(li,'strong',step.title);
      if(step.text)add(li,'p',step.text);
      if(step.display)add(li,'p','Afficheur · '+step.display);
      if(step.keys?.length)add(li,'p','Touches · '+step.keys.join(' → '));
    }
    if(method.parameters?.length){
      add(dialog,'h3','Réglages à connaître');
      for(const p of method.parameters)add(dialog,'p',[p.name,p.menu,p.notes].filter(Boolean).join(' · '));
    }
    if(method.source?.label)add(dialog,'p','Source · '+method.source.label);
  }
  dialog.addEventListener('keydown',event=>{
    // Échap doit quitter l’aide sans demander la fermeture du rapport.
    event.stopPropagation();
    if(event.key==='Escape'){event.preventDefault();dialog.close()}
  });
  dialog.addEventListener('close',()=>{dialog.remove();onClose()},{once:true});
  document.body.append(dialog);
  dialog.showModal();
  close.focus({preventScroll:true});
  return dialog;
}

export function installReaderCalibration({surface,doc,fields,requestId}){
  const menu=document.getElementById('more');if(!menu)return {refresh(){},snapshot(){return [];}};
  let button=document.getElementById('calibrationHelp');
  if(!button){
    button=document.createElement('button');button.id='calibrationHelp';button.type='button';button.hidden=true;
    button.setAttribute('aria-label','Ouvrir la méthode de calibration');button.title='Méthode de calibration';button.textContent='Méthode de calibration';button.setAttribute('role','menuitem');
    menu.insertBefore(button,document.getElementById('cancelMenu'));
  }
  let active=null;
  function snapshot(){
    const values={};for(const name of ['indicateur_modele','indicateur_fabricant','indicateur_marque','base_balance_modele','balance_modele','base_balance_fabricant','balance_fabricant'])values[name]=fieldValue(surface,doc,fields,name);
    return devicesFromPdfFields(values,{});
  }
  function context(){
    const item=snapshot()[0];if(!item)return null;
    const device=findCalibration(item.manufacturer,item.model);
    return device?{manufacturer:device.manufacturer,model:device.model,category:device.category}:item;
  }
  function refresh(){
    active=context();button.hidden=!active;
    if(active){button.title='Méthode de calibration — '+active.manufacturer+' '+active.model;button.setAttribute('aria-label',button.title);}
  }
  const initial=readerScope(requestId);
  let dialog=null;
  function dismiss(){
    if(!dialog?.open)return false;
    dialog.close();
    return true;
  }
  button.onclick=()=>{
    refresh();
    if(!active||dialog?.open)return;
    const scope=readerScope(requestId);
    const selector=initial&&scope&&initial.selector===scope.selector&&initial.session===scope.session&&
      initial.owner===scope.owner?scope.selector:null;
    const method=selector?.cdqCalibrationV2565?.readerMethod?.(active.manufacturer,active.model);
    menu.hidden=true;
    document.getElementById('menu')?.setAttribute('aria-expanded','false');
    const events=['cdq:drive-cleared-v2632','cdq:access-state-v2527','pagehide'];
    const view=showHelp(method,active,()=>{
      for(const event of events)selector?.removeEventListener(event,dismiss);
      if(dialog===view){dialog=null;document.getElementById('menu')?.focus({preventScroll:true})}
    });
    dialog=view;
    for(const event of events)selector?.addEventListener(event,dismiss);
  };
  refresh();
  return {refresh,snapshot,dismiss,dispose(){
    dismiss();
    dialog=null;
    button.onclick=null;
    button.hidden=true;
  }};
}
