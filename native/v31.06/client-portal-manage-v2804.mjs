// CDQ V28.04. Authenticated app controls only: this module is NOT imported by the public QR portal.
// Removing a PDF hides a document from the client portal; historical Drive archives are unchanged.
const DOC=/^[a-f0-9]{64}$/;
export function normalizePortalPageV2804(response){
 if(!response||response.ok!==true||!Array.isArray(response.documents)||response.documents.length>100)throw Error('Réponse de la page client invalide.');
 const documents=response.documents.map(d=>{
  if(!d||!DOC.test(String(d.documentId||''))||typeof d.name!=='string'||d.name.length>220||!Number.isSafeInteger(d.size)||d.size<0||!Number.isSafeInteger(d.createdAt))throw Error('Document client invalide.');
  return {documentId:d.documentId,name:d.name,size:d.size,createdAt:d.createdAt};
 });
 const next=response.next;
 if(next!=null&&(!Number.isSafeInteger(next.before)||next.before<0||!DOC.test(String(next.after||''))))throw Error('Pagination invalide.');
 return {documents,next:next||null};
}
export function selectedBatchV2804(selected,documents){
 const valid=new Set(documents.map(d=>d.documentId)),array=[...selected];
 if(!array.length||array.length>20||array.some(x=>!DOC.test(x)||!valid.has(x)))throw Error('Sélection invalide ou trop grande.');
 return array;
}
function button(text,click,className=''){
 const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=click;
 b.className='cdq-portal-manage-button-v2815';
 if(className)b.className=className;
 return b;
}
export async function openPortalManagementV2804({body,clientId,valid,rpc}){
 if(!valid()||typeof rpc!=='function')return;
 let panel=body.querySelector('[data-cdq-portal-manage-v2804]');
 if(panel){panel.hidden=!panel.hidden;return;}
 panel=document.createElement('section');panel.dataset.cdqPortalManageV2804='1';panel.className='cdq-portal-group-v2815';
 const title=document.createElement('h3');title.textContent='Rapports publiés';title.style.cssText='font-size:17px;margin:0 0 8px';
 const note=document.createElement('p');note.textContent='Sélectionne les rapports à retirer de la page client. Les archives Drive et les pièces jointes déjà envoyées restent conservées.';
 note.style.cssText='font-size:13px;color:var(--cdq-muted,#b6c0c9);line-height:1.4';
 const status=document.createElement('p');status.setAttribute('role','status');status.style.cssText='font-size:13px';status.textContent='Chargement des rapports…';
 const toolbar=document.createElement('div');toolbar.style.cssText='display:flex;gap:5px;flex-wrap:wrap;align-items:center';
 const list=document.createElement('div');list.setAttribute('role','group');list.setAttribute('aria-label','Rapports publiés pour ce client');list.style.cssText='max-height:330px;overflow:auto;margin:9px 0';
 const confirm=document.createElement('div');confirm.hidden=true;confirm.style.cssText='padding:12px;border:1px solid #c77b6f;border-radius:8px;background:#48252a;margin:10px 0';
 const selected=new Set();let docs=[],next=null,busy=false,removing=false;
 panel.cdqBack3103=()=>{
  if(removing)return true;
  if(confirm.hidden)return false;
  confirm.hidden=true;remove.focus({preventScroll:true});return true;
 };
 const selectAll=button('Sélectionner jusqu’à 20',()=>{for(const d of docs){if(selected.size>=20)break;selected.add(d.documentId);}render()});
 const deselect=button('Annuler la sélection',()=>{selected.clear();render()});
 const remove=button('Retirer la sélection (0)',()=>askConfirm());
 const recover=button('Récupérer les PDF archivés',async()=>{
  if(busy||removing||!valid())return;
  if(!window.confirm('Ajouter toutes les archives PDF de ce client à la page ? Le lien et les fichiers Drive resteront inchangés.'))return;
  busy=true;recover.disabled=true;confirm.hidden=true;controls();
  let summary=null;
  const describe=s=>s.examined+'/'+s.total+' archives vérifiées · '+s.copied+' ajoutées · '+s.reused+' déjà présentes · '+s.failed+' non copiées.'+(s.unconfirmed?' '+s.unconfirmed+' copie non confirmée; le serveur peut encore la terminer.':'');
  try{
   status.textContent='Lecture des archives du client… Aucun courriel ne sera envoyé.';
   const {recoverPortalArchivesV2823}=await import('./portal-archive-recovery-v2823.mjs');
   if(valid())summary=await recoverPortalArchivesV2823({rpc,clientId,valid,progress:s=>{summary=s;if(valid())status.textContent=describe(s);}});
  }catch(error){if(summary){summary.interrupted=true;summary.error=error?.message||'Récupération interrompue.';}if(valid())status.textContent=error?.message||'Récupération interrompue. Les copies confirmées sont conservées.';}
  finally{
   busy=false;recover.disabled=false;if(valid())controls();
  }
  if(summary&&valid()){
   if(!summary.interrupted)await load(true);
   if(valid()){
    status.textContent=describe(summary)+(summary.interrupted?' Reprise arrêtée : '+summary.error+' Le bilan conserve les confirmations reçues. Aucune nouvelle copie lancée.':summary.failed?' Certains fichiers n’ont pas été copiés; consultez le bilan.':' Aucun courriel envoyé.');
    // Downloadable receipt contains IDs and hashes only, never a private client link.
    const receipt=button('Télécharger le bilan',()=>{
     if(!valid())return;const url=URL.createObjectURL(new Blob([JSON.stringify(summary,null,2)],{type:'application/json'}));
     const a=document.createElement('a');a.href=url;a.download='CDQ-reprise-archives.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
    });
    const copyReceipt=button('Copier le bilan',async()=>{
     if(!valid())return;
     const text=JSON.stringify(summary,null,2);
     try{await navigator.clipboard.writeText(text);if(valid())status.textContent='Bilan copié.';}
     catch{
      if(!valid())return;
      let field=receiptActions.querySelector('textarea');
      if(!field){field=document.createElement('textarea');field.readOnly=true;field.setAttribute('aria-label','Bilan de récupération à copier');field.style.cssText='width:100%;min-height:160px';receiptActions.append(field);}
      field.value=text;field.focus();field.select();status.textContent='Sélectionnez puis copiez le bilan affiché.';
     }
    });
    const receiptActions=document.createElement('div');receiptActions.dataset.cdqRecoveryReceipt='1';receiptActions.append(receipt,copyReceipt);
    panel.querySelector('[data-cdq-recovery-receipt]')?.remove();panel.append(receiptActions);
   }
  }
 });
 const refresh=button('Actualiser la liste',()=>load(true));
 const more=button('Afficher la suite',()=>load(false));more.hidden=true;
 toolbar.append(selectAll,deselect,remove,refresh,recover);
 panel.append(title,note,status,toolbar,list,more,confirm);
 body.append(panel);panel.setAttribute('aria-label','Gestion des rapports publiés');
 function controls(){
  remove.textContent='Retirer la sélection ('+selected.size+')';
  remove.disabled=!selected.size||removing||busy;
  selectAll.disabled=removing||busy||selected.size>=20;
  deselect.disabled=!selected.size||removing;
  refresh.disabled=removing||busy;
  recover.disabled=removing||busy;
  more.disabled=removing||busy;
 }
 function render(){
  if(!valid())return;
  list.replaceChildren();
  for(const d of docs){
   const row=document.createElement('div');row.style.cssText='display:flex;gap:8px;align-items:center;padding:9px 4px;border-bottom:1px solid var(--cdq-line,#647079)';
   const label=document.createElement('label');label.style.cssText='display:flex;gap:10px;align-items:center;flex:1;min-width:0;cursor:pointer';
   const box=document.createElement('input');box.type='checkbox';box.checked=selected.has(d.documentId);box.disabled=removing;
   box.style.cssText='width:22px;padding:0;min-width:22px;min-height:22px;accent-color:var(--cdq-accent,#c2cbd1)';
   box.setAttribute('aria-label','Sélectionner '+d.name);
   box.onchange=()=>{if(box.checked){if(selected.size>=20){box.checked=false;status.textContent='20 rapports maximum par suppression.';return;}selected.add(d.documentId)}else selected.delete(d.documentId);confirm.hidden=true;controls()};
   const details=document.createElement('span');details.style.cssText='display:flex;flex-direction:column;min-width:0;overflow-wrap:anywhere';
   const name=document.createElement('strong');name.textContent=d.name;
   const meta=document.createElement('small');meta.style.cssText='color:var(--cdq-muted,#b6c0c9)';meta.textContent=new Date(d.createdAt).toLocaleDateString('fr-CA')+' · '+Math.ceil(d.size/1024)+' Ko';
   details.append(name,meta);label.append(box,details);
   const trash=button('Retirer',()=>{selected.clear();selected.add(d.documentId);render();askConfirm()});
   trash.title='Retirer '+d.name+' de la page client';trash.setAttribute('aria-label','Retirer '+d.name);
   trash.disabled=removing;row.append(label,trash);list.append(row);
  }
  more.hidden=!next;
  status.textContent=docs.length?docs.length+' rapport(s) affiché(s).':'Aucun PDF publié pour le moment.';
  controls();
 }
 async function load(reset){
  if(busy||removing||!valid())return;
  busy=true;refresh.textContent='Actualiser la liste';list.setAttribute('aria-busy','true');controls();status.textContent='Lecture des rapports…';
  try{
   const result=await rpc('cdqClientPortalManagementV2804','list',{clientId,...(!reset&&next?next:{})});
   if(!valid())return;
   const page=normalizePortalPageV2804(result);
   if(reset){docs=[];selected.clear();}
   const already=new Set(docs.map(d=>d.documentId));
   docs.push(...page.documents.filter(d=>!already.has(d.documentId)));next=page.next;
   render();
  }catch(e){if(valid()){status.textContent=e?.message||'Lecture indisponible. Aucun rapport modifié.';refresh.textContent='Réessayer la lecture';}}
  finally{busy=false;if(valid()){list.setAttribute('aria-busy','false');controls();}}
 }
 function askConfirm(){
  if(removing||busy||!valid())return;
  let ids;try{ids=selectedBatchV2804(selected,docs);}catch(e){status.textContent=e.message;return;}
  confirm.replaceChildren();
  const ask=document.createElement('p');ask.textContent='Retirer '+ids.length+' rapport(s) de la page client ? Cette action n’efface pas les archives Drive.';
  const actions=document.createElement('div');actions.style.cssText='display:flex;gap:8px;flex-wrap:wrap';
  const yes=button('Confirmer le retrait',async()=>{
   if(removing||!valid())return;
   removing=true;controls();yes.disabled=true;no.disabled=true;
   try{
    const r=await rpc('cdqClientPortalManagementV2804','removeMany',{clientId,documentIds:ids});
    if(!valid())return;
    confirm.hidden=true;
    const complete=!!r&&r.ok===true&&r.removed===ids.length;
    selected.clear();removing=false;
    await load(true);
    if(valid())status.textContent=complete?ids.length+' rapport(s) retiré(s) du portail.':'Suppression partielle ou non confirmée. Liste relue.';
   }catch(e){if(valid())status.textContent='Suppression non confirmée. '+(e?.message||'Aucune confirmation reçue.');}
   finally{removing=false;if(valid())controls();}
  });
  const no=button('Annuler',()=>{confirm.hidden=true});
  actions.append(yes,no);confirm.append(ask,actions);confirm.hidden=false;
  confirm.scrollIntoView({block:'nearest',behavior:'auto'});
 }
 await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));if(valid())await load(true);
}

// Edits are local until a reviewed patch is confirmed. No mutations while browsing.
const date3011=v=>/^20\d\d-\d\d-\d\d$/.test(v)&&new Date(v+'T00:00:00Z').toJSON()?.slice(0,10)===v;
const clean3011=v=>v.trim().length>0&&!/[\x00-\x1f\x7f\\/:*?"<>|]/.test(v);
export function draft3011(snapshot,clientId){
 const {visits,documents,revision}=snapshot||{};
 if(snapshot?.ok!==true||snapshot.clientId!==clientId||!(Number.isSafeInteger(revision)&&revision>=0||typeof revision==='string'&&revision.length)||
    !Array.isArray(visits)||!Array.isArray(documents))throw Error('Lecture de la page non confirmée.');
 const ids=new Set(),seen=new Set();
 const groups=visits.map(v=>{
  if(!v||typeof v.visitId!=='string'||!/^[A-Za-z0-9_-]{8,100}$/.test(v.visitId)||ids.has(v.visitId)||!date3011(v.date)||v.name!=null&&typeof v.name!=='string')throw Error('Visite invalide.');
  ids.add(v.visitId);return {visitId:v.visitId,date:v.date,name:v.name||''};
 });
 const files=documents.map(d=>{
  if(!d||typeof d.documentId!=='string'||!DOC.test(d.documentId)||typeof d.name!=='string'||!d.name.trim()||
    d.visitId&&!ids.has(d.visitId))throw Error('Rapport invalide.');
  const sourceVisitId=d.visitId||'',sourceId=d.sourceId||'',key=JSON.stringify([d.documentId,sourceVisitId,sourceId]);
  if(seen.has(key)||typeof sourceId!=='string')throw Error('Rapport en double.');
  seen.add(key);return {documentId:d.documentId,name:d.name,visitId:sourceVisitId,sourceVisitId,sourceId,key};
 });
 const base=new Map([...groups.map(g=>['v'+g.visitId,{...g}]),...files.map(f=>['d'+f.key,{...f}])]);
 function patch(){
  const result={clientId,revision,visits:[],documents:[]};
  for(const group of groups){
   const {visitId,name,date,remove}=group,old=base.get('v'+visitId),v={visitId};
   if(remove){if(old)result.visits.push({visitId,remove:true});continue;}
   if(!date3011(date))throw Error('Date de visite invalide.');
   if(old?.date!==date)v.date=date;
   if(name!==old?.name){
    if(!clean3011(name)||name.trim().length>100)throw Error('Nom de visite invalide.');
    v.name=name.trim();
   }
   if(Object.keys(v).length>1)result.visits.push(v);
  }
  const active=new Set(groups.filter(g=>!g.remove).map(g=>g.visitId));
  const removed=new Set(),renamed=new Set();
  for(const file of files){
   const {documentId,name,visitId,remove,sourceVisitId,sourceId,key}=file;
   const d={documentId,sourceVisitId,...(sourceId?{sourceId}:{})},old=base.get('d'+key);
   if(remove){if(!removed.has(documentId))result.documents.push({...d,remove:true});removed.add(documentId);continue;}
   if(visitId&&!active.has(visitId))throw Error('Choisissez une visite existante.');
   if(old.name!==name&&!renamed.has(documentId)){
    d.name=name.trim()+(/\.pdf$/i.test(name.trim())?'':'.pdf');
    if(!clean3011(name)||d.name.length>180)throw Error('Nom de rapport invalide.');
    renamed.add(documentId);
   }
   if(old.visitId!==visitId&&(active.has(old.visitId)||visitId||!old.visitId))d.visitId=visitId;
   if('name' in d||'visitId' in d)result.documents.push(d);
  }
  if(result.documents.length>320||result.visits.length>100)throw Error('Limite de 100 visites et 320 rapports par enregistrement.');
  return result;
 }
 return {groups,files,patch};
}
export async function openAdmin3011({body,clientId,valid,rpc,publish,back}){
 if(!valid()||body.querySelector('.cdq-edit3011'))return;
 const make=(tag,text='',cls='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;};
 const host=make('section','','cdq-edit3011'),status=make('p'),main=make('div'),toolbar=make('div','','group');
 const active=()=>valid()&&host.isConnected;
 let busy=false,model,original,preview=null,pendingVisit;
 const btn=(title,fn,cls='')=>{const n=make('button',title,cls);n.type='button';n.onclick=()=>{if(active()&&!busy&&n.isConnected)return fn();};return n;};
 const group=(...items)=>{const n=make('div','','pair');n.append(...items);return n;};
 const input=(type,title,value,cb,max)=>{const n=make('input');n.type=type;n.setAttribute('aria-label',title);n.value=value;if(max)n.maxLength=max;n.oninput=()=>cb(n.value);return n;};
 const feedback=(text='',error=false)=>{status.textContent=text;status.className=error?'error':'';if(text)status.scrollIntoView({block:'nearest'});};
 function unsaved(){
  if(!model)return false;
  if(model.newVisit?.name||model.newVisit?.date)return true;
  try{const patch=model.patch();return !!(patch.visits.length||patch.documents.length);}
  catch{return true;}
 }
 function leave(done=back){
  if(unsaved()&&!window.confirm('Des modifications ne sont pas enregistrées. Quitter et les abandonner ?'))return;
  if(!active()||busy)return;
  host.remove();body.classList.remove('editing3011');done();
 }
 function reset(){model=draft3011(original,clientId);preview=null;render();}
 function discard(){pendingVisit=null;reset();}
 function resume(){
  if(!preview||busy||!active())return;
  // Rétablir les mêmes contrôles, sélections, champs ouverts et positions.
  const {rows,buttons,top,focus}=preview;preview=null;
  main.replaceChildren(...rows);toolbar.replaceChildren(...buttons);feedback();
  focus?.focus({preventScroll:true});body.closest('dialog').scrollTop=top;
 }
 host.cdqBack3103=done=>{
  if(!active()||busy)return;
  if(main.querySelector('[data-cdq-portal-manage-v2804]')?.cdqBack3103())return;
  if(!done){
   if(preview){resume();return;}
   const opened=[...main.querySelectorAll('details[open]')];
   const last=opened.find(n=>n.contains(document.activeElement))||opened.at(-1);
   if(last){last.open=false;last.querySelector('summary')?.focus({preventScroll:true});return;}
  }
  leave(done);
 };
 status.setAttribute('role','status');host.append(make('h3','Gérer la page client'),status,main,toolbar);body.append(host);body.classList.add('editing3011');
 body.closest('dialog').scrollTop=0;
 async function load(saved=false){
  if(!active()||busy)return;
  busy=true;main.replaceChildren();toolbar.replaceChildren();feedback(saved?'Actualisation…':'Lecture des visites…');
  try{
   const response=await rpc('cdqClientPortalManagementV2804','snapshot3011',{clientId});
   if(!active())return;
   original=response;reset();
  }catch(e){
   if(!active())return;
   feedback(saved?'Enregistré. Actualisez pour relire la page.':'Éditeur indisponible. Vérifiez la connexion et la version du serveur.',true);
   toolbar.append(group(btn('Actualiser',()=>load(saved)),btn('Retour',leave)));
   if(!saved)toolbar.append(btn('Outils de la version précédente',legacy));
  }finally{busy=false;}
 }
 async function legacy(){
  const holder=make('div');main.replaceChildren(holder);feedback();
  toolbar.replaceChildren(btn('Retour',leave));
  const args={body:holder,clientId,valid:()=>active()&&holder.isConnected,rpc};
  holder.append(btn('Corriger le classement des visites',async()=>{
   try{const {openVisitRegroup}=await import('./portal-visit-regroup-ui.mjs');if(args.valid())await openVisitRegroup(args);}
   catch{if(args.valid())feedback('Classement indisponible.',true);}
  }));
  await openPortalManagementV2804(args);
 }
 async function save(patch){
  busy=true;
  for(const b of toolbar.querySelectorAll('button'))b.disabled=true;
  try{
   const requestId=crypto.randomUUID();
   const result=await rpc('cdqClientPortalManagementV2804','edit3011',{...patch,requestId});
   if(!active())return;
   if(result?.ok!==true||result.requestId!==requestId||result.clientId!==clientId)throw Error();
  }catch(e){
   if(!active())return;
   busy=false;preview=null;feedback('Modification non confirmée. Relisez la page avant de poursuivre.',true);
   toolbar.replaceChildren(btn('Relire la page',()=>load()),btn('Retour',leave));return;
  }
  model=null;preview=null;busy=false;await load(true);
 }
 function render(){
  if(!active())return;
  const {groups,files}=model,visits=groups.filter(g=>!g.remove).sort((a,b)=>b.date.localeCompare(a.date));
  const byVisit=new Map([['',[]],...visits.map(g=>[g.visitId,[]])]);
  for(const f of files)if(!f.remove)byVisit.get(f.visitId)?.push(f);
  main.replaceChildren();toolbar.replaceChildren();feedback();
  const docs=make('div','','docs'),actions=make('div','','group');
  const label=g=>[g.date,g.name].filter(Boolean).join(' · ')||'Sans visite';
  const checks=[],count=make('strong');
  const picked=()=>files.filter(f=>!f.remove&&f.checked);
  function sync(){
   for(const cb of checks)cb();
   count.textContent=picked().length+' rapport(s) sélectionné(s)';
  }
  function select(object,caption,members){
   const l=make('label','','row'),box=make('input');box.type='checkbox';
   box.onchange=()=>{
    object.checked=box.checked;
    if(members)for(const f of members)f.checked=box.checked;
    else{const g=visits.find(g=>g.visitId===object.visitId);if(g)g.checked=false;}
    sync();
   };
   checks.push(()=>{box.checked=!!object.checked;box.indeterminate=!!members&&!object.checked&&members.some(f=>f.checked);});
   l.append(box,make('strong',caption));return l;
  }
  function editName(object,title,max){
   const details=make('details');details.append(make('summary','Renommer'+(object.documentId?'':' ou corriger la date')),
    input('text',title,object.name,x=>{
     object.name=x;
     if(object.documentId)for(const other of files)if(other.documentId===object.documentId)other.name=x;
    },max));
   if(!object.documentId)details.append(input('date','Date de visite',object.date,x=>object.date=x));
   return details;
  }
  for(const g of [...visits,...(byVisit.get('').length?[{visitId:''}]:[])]){
   const card=make('article'),members=byVisit.get(g.visitId);
   if(preview||!g.visitId)card.append(make('h4',label(g)));
   else card.append(select(g,label(g),members),editName(g,'Nom de visite',100));
   for(const f of members){
    const line=make('div','','paper');
    if(preview)line.append(make('strong',f.name.trim()+(/\.pdf$/i.test(f.name.trim())?'':'.pdf')));
    else line.append(select(f,f.name),editName(f,'Nom de rapport',180));
    card.append(line);
   }
   docs.append(card);
  }
  if(!docs.childElementCount)docs.append(make('p','Aucun rapport publié.'));
  if(preview){
   const patch=model.patch(),removed=[...groups,...files].filter(o=>o.remove);
   main.append(make('strong','Aperçu de la page client'),docs);
   if(removed.length){
    main.append(make('strong','Retraits de la page uniquement'));
    for(const o of removed)main.append(make('p',o.documentId?o.name:label(o)));
   }
   main.append(make('p','Le lien, le code QR et les PDF Drive resteront inchangés. Aucun courriel ne sera envoyé.'));
   if(patch.documents.length+patch.visits.length)toolbar.append(btn(removed.length?'Confirmer les retraits et enregistrer':'Confirmer et enregistrer',()=>save(patch),removed.length?'danger':'primary'));
   toolbar.append(group(btn('Modifier',resume),btn('Annuler',discard)));
   body.closest('dialog').scrollTop=0;return;
  }
  const target=make('select');target.setAttribute('aria-label','Visite de destination');
  target.append(new Option('Choisir la destination',''),new Option('Sans visite','-'));
  for(const g of visits)target.append(new Option(label(g),g.visitId));
  const move=btn('Déplacer',()=>{
   const selected=picked();
   if(!target.value||!selected.length)return feedback('Choisissez des rapports et une destination.',true);
   for(const f of selected){f.visitId=target.value==='-'?'':target.value;f.checked=false;}
   for(const g of groups)g.checked=false;
   render();
  });
  const remove=btn('Retirer',()=>{
   if(!picked().length&&!groups.some(g=>!g.remove&&g.checked))return feedback('Sélectionnez une visite ou un rapport.',true);
   const selectedGroups=new Set(groups.filter(g=>g.checked).map(g=>g.visitId));
   const selectedFiles=new Set(picked().filter(f=>!selectedGroups.has(f.visitId)).map(f=>f.documentId));
   for(const g of groups)if(g.checked){g.remove=true;g.checked=false;}
   for(const f of files){
    if(selectedGroups.has(f.visitId))f.visitId='';
    if(selectedFiles.has(f.documentId))f.remove=true;
    f.checked=false;
   }
   render();
  },'danger');
  const draft=pendingVisit??={name:'',date:''};
  model.newVisit=draft;
  const add=make('details'),name=input('text','Nouvelle visite',draft.name,x=>draft.name=x,100),date=input('date','Nouvelle date',draft.date,x=>draft.date=x);
  name.placeholder='Nom de la visite';
  add.append(make('summary','Ajouter une visite'),name,date,btn('Créer la visite',()=>{
   if(!name.value.trim()||!date3011(date.value))return feedback('Saisissez un nom et une date valide.',true);
   groups.push({visitId:crypto.randomUUID(),name:name.value.trim(),date:date.value});pendingVisit=null;render();
  }));
  const addReports=btn('Ajouter des rapports',()=>{
   if(unsaved())return feedback('Enregistrez ou annulez vos changements avant la publication.',true);
   publish();
  });
  actions.append(count,target,group(move,remove),make('small','Retirer une visite conserve ses rapports dans « Sans visite ». Retirer un rapport le masque dans toutes les visites.'),add);
  main.append(group(addReports,btn('Retour au menu',leave)),docs,actions);
  toolbar.append(group(btn('Aperçu',()=>{
   try{
    model.patch();
    preview={rows:[...main.children],buttons:[...toolbar.children],top:body.closest('dialog').scrollTop,focus:document.activeElement};
    render();
   }catch(e){resume();feedback(e.message,true);}
  },'primary'),btn('Annuler',discard)));
  sync();
 }
 await load();
}
