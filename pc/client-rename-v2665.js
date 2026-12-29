(()=>{
 'use strict';
 const changes=new Map();let editing=null;
 const refusal=error=>(window.cdqCompanyControlsV2760?.showRefusal||afficherErreur)(error);
 const email=()=>String(typeof utilisateurCourantEmail!=='undefined'?utilisateurCourantEmail:'').toLowerCase();
 const allowed=()=>!!window.cdqDriveEntryV2632?.canRead()&&typeof utilisateurCourantRole!=='undefined'&&utilisateurCourantRole==='admin';
 const key=(id,owner=email())=>owner+'|'+String(id);
 function apply(id,name){
  for(const comp of typeof toutesLesCompagnies!=='undefined'?toutesLesCompagnies||[]:[])if(String(comp.id)===String(id))comp.nom=name;
  if(String(typeof compagnieSelectionnee!=='undefined'?compagnieSelectionnee:'')===String(id)){
   nomCompagnieSelectionnee=name;const button=document.getElementById('companyButton');if(button)button.textContent=name;
   try{if(cacheContenuCompagnies[id])cacheContenuCompagnies[id].nom=name;}catch{}
  }
  try{sauvegarderCachePersistantCompagnies(toutesLesCompagnies).catch(()=>{});}catch{}
  try{filtrerCompagnies();cdqRefreshFavoriteModalIfOpen();}catch{}
 }
 function open(comp){
  if(!allowed()||!comp?.id)return;
  editing={id:String(comp.id),name:String(comp.nom||''),email:email()};
  renommerDossierDepuisInterface({id:editing.id,nom:editing.name});
  const input=document.getElementById('renameInput');
  document.getElementById('cdqRenameClientNote')?.remove();
  const note=document.createElement('p');
  note.id='cdqRenameClientNote';note.style.cssText='font-size:.92em;line-height:1.4;margin:8px 0';
  note.textContent=window.cdqOneDelegate?.directorySync?.()?
    'Le nouveau nom suivra le dossier et sa fiche au Bureau. Les bons déjà créés resteront liés au client.':
    'La synchronisation du répertoire sera vérifiée avant de renommer le dossier.';
  input?.after(note);
  const title=document.querySelector('#renameModalOverlay h2');if(title){title.dataset.originalTitleV2665=title.textContent;title.textContent='Renommer le client';}
 }
 const cancel=window.fermerRenommage,confirm=window.confirmerRenommage;
 window.fermerRenommage=function(){editing=null;document.getElementById('cdqRenameClientNote')?.remove();const title=document.querySelector('#renameModalOverlay h2');if(title?.dataset.originalTitleV2665){title.textContent=title.dataset.originalTitleV2665;delete title.dataset.originalTitleV2665;}return cancel.apply(this,arguments);};
 window.confirmerRenommage=async function(){
  if(!editing)return confirm.apply(this,arguments);
  const target=editing,name=String(document.getElementById('renameInput')?.value||'').trim();
  if(!allowed()||email()!==target.email){window.fermerRenommage();return;}
  if(!name||name.length>200){afficherErreur(new Error(!name?'Le nom ne peut pas être vide.':'Le nom du client est trop long.'));return;}
  if(name===target.name){window.fermerRenommage();return;}
  if(window.cdqOneDelegate?.directoryReady){
   const ready=await window.cdqOneDelegate.directoryReady();
   if(editing!==target||!allowed()||email()!==target.email||String(document.getElementById('renameInput')?.value||'').trim()!==name)return;
   if(!ready){refusal(Error('Le répertoire partagé est indisponible. Vérifiez la connexion et réessayez avant de renommer le dossier.'));return;}
  }
  const mutation={name,previous:target.name,pending:true};changes.set(key(target.id),mutation);
  window.fermerRenommage();apply(target.id,name);
  cdqApiRun().withSuccessHandler(result=>{
   if(email()!==target.email||changes.get(key(target.id,target.email))!==mutation)return;
   mutation.name=String(result?.nom||name);mutation.pending=false;mutation.until=Date.now()+30000;apply(target.id,mutation.name);
   window.dispatchEvent(new CustomEvent('cdq:client-renamed',{detail:{clientId:target.id,name:mutation.name}}));
   afficherMessage('Client renommé.',true);
  }).withFailureHandler(error=>{
   if(email()===target.email&&changes.get(key(target.id,target.email))===mutation){changes.delete(key(target.id));apply(target.id,target.name);
    const cause=({
     CDQ_NAME_CONFLICT:'Ce nom est déjà utilisé. Choisissez un autre nom de compagnie.',
     CDQ_ACCESS_DENIED:'Votre compte ne peut pas renommer ce dossier.',
     CDQ_DIRECTORY_BUSY:'Le répertoire se synchronise. Actualisez la liste avant de réessayer.',
     CDQ_DIRECTORY_OFFICE_REQUIRED:'Le renommage nécessite un compte administrateur ayant accès au Bureau.',
     CDQ_DIRECTORY_CAPACITY:'Le répertoire manque d’espace. Prévenez le Bureau.',
     CDQ_DIRECTORY_CONFLICT:'La fiche a changé. Actualisez le répertoire avant de réessayer.',
     CDQ_DIRECTORY_UNCONFIRMED:'Le Bureau doit encore confirmer ce changement. Actualisez le répertoire avant de réessayer.',
     CDQ_DIRECTORY_UNAVAILABLE:'Le répertoire partagé est indisponible. Vérifiez la connexion et réessayez.'
    })[error?.code];
    refusal(cause?Error(cause):Error('Renommage non confirmé. Actualisez la liste avant de réessayer.'));}
  }).cdqRenommerClientV2665(target.id,name);
 };
 window.cdqClientRenameV2665={open,overlay(comp){const change=changes.get(key(comp.id));if(!change)return comp;if(!change.pending&&Date.now()>change.until){changes.delete(key(comp.id));return comp;}return {...comp,nom:change.name};}};
 window.addEventListener('cdq:drive-cleared-v2632',()=>{editing=null;changes.clear();});
})();
