// PC actions retain native permissions, RPC contracts and confirmation dialogs.
import {openCopyJournalV2797} from './copy-journal-v2797.mjs';
const root=document.documentElement,pc=()=>root.classList.contains('cdq-desktop-v2676');
let menu=null,busy=false,lastDone={key:'',at:0};
const account=()=>String(typeof utilisateurCourantEmail==='undefined'?'':utilisateurCourantEmail||'').trim().toLowerCase();
const allowed=()=>window.cdqCopyV2522?.authorized()===true;
const selected=()=>[...document.querySelectorAll('.file-checkbox:checked')].map(box=>({id:String(box.dataset.fileId),nom:box.dataset.fileName||box.closest('.file-row')?.dataset.fileName||'Fichier',kind:'file'}));
const itemOf=row=>{const box=row.querySelector('.file-checkbox');return {id:String(box?.dataset.fileId||row.dataset.folderSelectId||row.closest('.folder')?.dataset.folderId||''),nom:row.dataset.fileName||row.querySelector('.file-name,.folder-name-text')?.textContent||'Élément',kind:box?'file':'folder'};};
const targets=row=>{const item=itemOf(row),group=selected();return item.kind==='file'&&group.some(x=>x.id===item.id)?group:[item];};
function close(focus=false){const owner=menu?.owner;menu?.remove();menu=null;if(focus&&owner?.isConnected)owner.focus({preventScroll:true});}
function rpc(name,args,owner){return new Promise((resolve,reject)=>{cdqApiRun().withSuccessHandler(result=>account()===owner?resolve(result):reject(Error('Le compte a changé.'))).withFailureHandler(reject)[name](...args);});}
// Résoudre le parent depuis l'arbre du client, jamais depuis le dernier dossier ouvert.
function parentOf3088(id,client){
 if(!client||typeof cacheContenuCompagnies==='undefined'||typeof trouverFichierDansArbre!=='function')return '';
 const tree=cacheContenuCompagnies[client],found=tree&&trouverFichierDansArbre(tree,id);
 if(!found?.noeud)return '';
 return found.noeud===tree?client:String(found.noeud.id||'');
}
async function duplicate(items,openingClient){
 if(busy||!allowed()||items.some(x=>x.kind!=='file'||!x.id))return;
 const owner=account(),client=String(compagnieSelectionnee||'');
 if(!client||client!==openingClient)return;
 const destination=parentOf3088(items[0].id,client);
 if(!destination||items.some(item=>parentOf3088(item.id,client)!==destination)){
  window.afficherErreur?.(Error('Sélectionnez les fichiers d’un seul dossier chargé pour les dupliquer. Pour choisir une autre destination, utilisez Copier.'));
  return;
 }
 const key='cdqDuplicateV2797:'+owner+':'+destination+':'+items.map(x=>x.id).sort().join(',');
 if(lastDone.key===key&&Date.now()-lastDone.at<1000)return;
 let job;
 try{job=openCopyJournalV2797(sessionStorage,key,{owner,destination,items});}
 catch(error){window.afficherErreur?.(error);return;}
 const finishSelection=window.cdqCaptureSelectionPc3058?.();
 busy=true;
 try{
  for(const item of items){
   if(job.completed().has(item.id))continue;
   if(!allowed()||account()!==owner||String(compagnieSelectionnee||'')!==client||parentOf3088(item.id,client)!==destination)throw Error('Le compte, le client ou le dossier a changé.');
   window.afficherMessage?.('Duplication '+(job.completed().size+1)+' / '+items.length+'…',false);
   const request=job.start(item.id);
   const result=await rpc('copierElementCDQV2522',[item.id,destination,request],owner);
   job.confirm(item.id,result);
   if(result.clientId)window.cdqInstantFiles2530?.confirm(result,result.clientId,destination,item);
   window.dispatchEvent(new CustomEvent('cdq:copied',{detail:result}));
  }
  job.finish();finishSelection?.(items.map(item=>item.id));lastDone={key,at:Date.now()};window.afficherMessage?.(items.length+' fichier(s) dupliqué(s).',true);
 }catch(error){window.afficherErreur?.(error);}finally{busy=false;}
}
function open(row,point){
 if(!pc())return;close();
 const openingClient=String(typeof compagnieSelectionnee==='undefined'?'':compagnieSelectionnee||'');
 const drive=row.cdqDriveActions;
 if(drive&&!drive.current())return;
 const group=drive?[]:targets(row),folderGroup=drive?[]:window.obtenirDossiersSelectionnes?.()||[];
 const originals=[...row.querySelectorAll(':scope > .cdq-swipe-overlay > button')].filter(b=>!b.hidden);
 menu=document.createElement('div');menu.id='cdqPcFileMenu';menu.owner=row;menu.setAttribute('role','menu');menu.setAttribute('aria-label','Actions du fichier');
 function add(key,label,fn,disabled=false){const b=document.createElement('button');b.type='button';b.textContent=label;b.disabled=disabled;
  window.cdqFileActionsV2655.paint(b,key,label);
  b.setAttribute('role','menuitem');b.onclick=e=>{e.preventDefault();e.stopPropagation();if(menu?.owner!==row)return;close();if(!drive||drive.current())fn();};menu.append(b);}
 const files=group.length&&group.every(x=>x.kind==='file');
 if(drive){
  const openButton=row.querySelector('.open'),pin=row.querySelector('.pin');
  add('open','Ouvrir',()=>openButton.click(),openButton.disabled);
  add('favorite',pin.getAttribute('aria-label'),()=>pin.click(),pin.disabled);
 }else if(allowed()){
  add('duplicate','Dupliquer',()=>duplicate(group,openingClient),!files||busy||folderGroup.length>0);
  add('copy','Copier',()=>window.cdqCopyV2522.open(group,'copy'),busy||folderGroup.length>0);
  add('move','Déplacer',()=>window.cdqCopyV2522.open(group,'move'),busy||folderGroup.length>0);
 }
 const last=[];
 for(const original of originals){
  const key=original.dataset.fileAction||['note','photo','rename','delete','favorite','send','protect','copy','move'].find(k=>original.classList.contains(k));
  if(drive&&key==='favorite')continue;
  if(drive&&!drive.writable()&&['copy','move','rename','delete','note','photo'].includes(key))continue;
  if(key==='copy'||key==='move'){
   // Un bouton d’Étalonnage peut cibler plusieurs éléments. Dossiers agit
   // strictement sur le fichier ou le dossier sur lequel on a cliqué.
   if(drive&&allowed())add(key,key==='move'?'Déplacer':'Copier',()=>{
    if(!drive.writable()||!allowed()||busy)return;
    window.cdqCopyV2522.open([{id:row.dataset.driveId,nom:row.dataset.fileName,kind:drive.folder?'folder':'file'}],key);
   },busy||original.disabled);
   continue;
  }
  if(key==='delete'){last.push(original);continue;}
  const label=original.querySelector('.cdq-action-label-v2655')?.textContent||original.textContent||original.getAttribute('aria-label');
  add(key,key==='photo'?'Photo':label,()=>original.click(),original.disabled);
 }
 if(!drive&&document.body.classList.contains('selection-active'))
  add('finish','Désélectionner tout',()=>window.quitterModeSelection?.());
 for(const original of last)add('delete','Supprimer',()=>original.click(),original.disabled);
 if(drive)add('finish','Annuler',()=>row.focus({preventScroll:true}));
 if(!menu.children.length){close();return;}
 document.body.append(menu);const r=point||row.getBoundingClientRect();
 menu.style.left=Math.max(8,Math.min(point?r.x:r.right-menu.offsetWidth,innerWidth-menu.offsetWidth-8))+'px';
 menu.style.top=Math.max(8,Math.min(point?r.y:r.bottom+6,innerHeight-menu.offsetHeight-8))+'px';
 menu.setAttribute('aria-label',(drive?.folder||row.matches('.folder-header'))?'Actions du dossier':'Actions du fichier');
 menu.onfocusout=e=>{if(e.relatedTarget&&menu===e.currentTarget&&!menu.contains(e.relatedTarget))close();};
 menu.onkeydown=e=>{const buttons=[...menu.querySelectorAll('button:not(:disabled)')],i=buttons.indexOf(document.activeElement);if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();buttons[e.key==='Home'?0:e.key==='End'?buttons.length-1:(i+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length]?.focus();}if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close(true);}};
 menu.querySelector('button:not(:disabled)')?.focus();
}
function refresh(){
 if(!pc())return;
 const area=document.getElementById('sendArea'),container=document.querySelector('body > .container,.container');
 if(area&&container){const visible=getComputedStyle(area).display!=='none';container.style.setProperty('--cdq-send-space-v2797',visible?'78px':'0px');}
}
if(pc()){
 window.cdqDesktopActionsV2797={open,close,refresh,duplicate};
 let pending=false;const schedule=()=>{if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;refresh();});};
 const update=window.mettreAJourInterface;if(typeof update==='function')window.mettreAJourInterface=function(...args){const r=update.apply(this,args);refresh();return r;};
 document.addEventListener('change',schedule);document.addEventListener('click',schedule);
 // Escape inside a menu or a confirmation belongs to that surface alone.
 document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||e.defaultPrevented||e.repeat||menu||!document.body.classList.contains('selection-active'))return;
  if(e.target!==document.body&&!e.target.closest?.('#filesContainer,#sendArea'))return;
  if(!document.getElementById('filesContainer')?.checkVisibility({visibilityProperty:true})||
     document.querySelector('dialog[open]')||[...document.querySelectorAll('.modal-overlay,[role=dialog]')].some(el=>el.checkVisibility({visibilityProperty:true})))return;
  e.preventDefault();window.quitterModeSelection?.();
 });
 document.addEventListener('pointerdown',e=>{if(e.button!==3&&menu&&!menu.contains(e.target))close();},true);
 window.addEventListener('resize',()=>{close();schedule();});
 window.addEventListener('cdq:drive-cleared-v2632',()=>close());window.addEventListener('cdq:access-ready',()=>{close();schedule();});
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',refresh,{once:true});else refresh();
}
