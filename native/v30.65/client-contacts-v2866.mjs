import {calibrationIdentity,calibrationRpc} from './calibration-feedback-v2566.mjs';
const fields=[['label','Nom du site',120],['adresse','Numéro et rue',200],['complement','Unité ou complément',120],['ville','Ville',120],['province','Province',80],['codePostal','Code postal',24],['pays','Pays',80],['telephone','Téléphone',60]];
// Règles de l'API des coordonnées. Un numéro local est permis et la
// provenance d'une adresse vérifiée doit provenir d'un geste explicite.
const forbidden=/[\u0000-\u001f\u007f]/;
function validateSites(sites,selected){
 const ids=new Set();
 if(!sites.length||sites.length>20)throw Error('Nombre de sites invalide. Rechargez la fiche.');
 for(const site of sites){
  if(!site||!/^[a-zA-Z0-9-]{1,80}$/.test(site.id||'')||ids.has(site.id))throw Error('Identifiant de site manquant ou en double. Rechargez la fiche.');
  ids.add(site.id);
  const fail=(field,message)=>({id:site.id,field,message});
  for(const [key,title,max] of [...fields,['source','Source de l’adresse',500]]){
   const value=site[key]??'';
   if(typeof value!=='string'||value.length>max||forbidden.test(value))
    return fail(key,'Vérifiez le champ « '+title+' ». Utilisez une seule ligne de '+max+' caractères ou moins.');
  }
  if(!site.label?.trim())return fail('label','Nommez ce site avant d’enregistrer.');
  if(site.verification==='verifiee'){
   if(!site.adresse?.trim())return fail('adresse','Indiquez le numéro et la rue pour vérifier cette adresse.');
   if(!site.ville?.trim())return fail('ville','Indiquez la ville pour vérifier cette adresse.');
   if(!site.source?.trim())return fail('source','Précisez la source de l’adresse ou choisissez « À confirmer ».');
  }
 }
 if(!ids.has(selected))throw Error('Choisissez un site de la fiche.');
}
function contactMessage(error){
 const detail=error?.message||String(error);
 if([error?.code,detail].some(s=>String(s).includes('CONTACT_INPUT_INVALID')))
  return 'Le serveur a refusé les coordonnées. Vérifiez le nom du site et, pour une adresse vérifiée, la rue, la ville et la source. Votre saisie est conservée.';
 return detail;
}
export function renderClientContacts({body,status,clientId,clientName,isCurrent,setBusy}){
 const owner=calibrationIdentity().email;
 const current=()=>isCurrent()&&owner&&calibrationIdentity().email===owner&&window.cdqDriveEntryV2632?.canRead();
 let revision=null,sites=[],selected='',pending=null,saving=false,updatedAt='',updatedBy='';
 const host=document.createElement('form');host.className='cdq-client-contacts-v2866';
 const intro=document.createElement('p');intro.textContent='Les nouveaux rapports utiliseront le site sélectionné. Les rapports existants conservent leurs coordonnées.';
 const label=document.createElement('label');label.textContent='Site';const select=document.createElement('select');select.setAttribute('aria-label','Site');label.append(select);
 const add=document.createElement('button');add.type='button';add.textContent='Ajouter un site';add.disabled=true;
 const grid=document.createElement('div');grid.className='cdq-contact-fields-v2866';const inputs={};
 for(const [key,title,max]of fields){const l=document.createElement('label');l.textContent=title;const i=document.createElement('input');i.name=key;i.maxLength=max;i.type=key==='telephone'?'tel':'text';i.disabled=true;i.autocomplete='off';i.placeholder='À confirmer';l.append(i);grid.append(l);inputs[key]=i;}
 const save=document.createElement('button');save.type='submit';save.textContent='Enregistrer les coordonnées';save.disabled=true;
 const verificationLabel=document.createElement('label');verificationLabel.textContent='État de l’adresse';
 const verification=document.createElement('select');verification.name='verification';
 for(const [value,title]of [['a-confirmer','À confirmer'],['verifiee','Vérifiée'],['non-trouvee','Non trouvée']]){const option=document.createElement('option');option.value=value;option.textContent=title;verification.append(option);}verificationLabel.append(verification);
 const sourceLabel=document.createElement('label');sourceLabel.textContent='Source de l’adresse';const source=document.createElement('input');source.name='source';source.maxLength=500;source.placeholder='Confirmation du client, document ou lien';sourceLabel.append(source);
 const verificationInfo=document.createElement('p');
 const confirmClient=document.createElement('button');confirmClient.type='button';confirmClient.textContent='Le client a confirmé cette adresse';
 const issue=document.createElement('span');issue.id='cdqContactIssue';issue.setAttribute('role','alert');issue.style.cssText='font-weight:600;line-height:1.4;overflow-wrap:anywhere';
 let invalidField=null;
 function clearIssue(){if(invalidField){invalidField.removeAttribute('aria-invalid');invalidField.removeAttribute('aria-describedby');invalidField=null;}issue.remove();}
 function showIssue(problem){
  clearIssue();
  if(problem.id!==selected){selected=problem.id;pending=null;display();displayVerification();}
  const field=problem.field==='source'?source:inputs[problem.field];
  invalidField=field;field.setAttribute('aria-invalid','true');field.setAttribute('aria-describedby',issue.id);
  field.parentElement.append(issue);issue.textContent=problem.message;
  info.textContent='';field.focus({preventScroll:true});field.scrollIntoView({block:'center'});
 }
 const reload=document.createElement('button');reload.type='button';reload.textContent='Recharger la fiche';reload.hidden=true;
 const info=document.createElement('p');info.setAttribute('role','status');
 host.append(intro,label,add,grid,verificationLabel,sourceLabel,confirmClient,verificationInfo,save,reload,info);body.replaceChildren(host);
 const guard=()=>{if(!current()||!host.isConnected)throw Error('Le client ou le compte a changé. Rouvrez la fiche.');};
 const capture=()=>{const site=sites.find(s=>s.id===selected);if(site){for(const[key]of fields)site[key]=inputs[key].value;site.verification=verification.value;site.source=source.value;}};
 const display=()=>{const site=sites.find(s=>s.id===selected);select.replaceChildren();for(const s of sites){const option=document.createElement('option');option.value=s.id;option.textContent=s.label;select.append(option);}select.value=selected;for(const[key]of fields)inputs[key].value=site?.[key]||'';};
 function updateVerification(saved){
  const verified=verification.value==='verifiee';
  for(const input of [inputs.adresse,inputs.ville,source])input.setAttribute('aria-required',String(verified));
  confirmClient.hidden=!verified||!!source.value.trim();
  sourceLabel.firstChild.textContent=verified?'Source de l’adresse (obligatoire)':'Source de l’adresse';
  const details=verified
    ? inputs.adresse.value.trim()&&inputs.ville.value.trim()&&source.value.trim()
      ? 'Les nouveaux rapports utiliseront les coordonnées de ce site après enregistrement.'
      : 'Pour vérifier cette adresse, indiquez la rue, la ville et la source.'
    : 'Vous pouvez enregistrer ce site maintenant. Ses coordonnées seront ajoutées aux nouveaux rapports une fois l’adresse vérifiée.';
  verificationInfo.textContent=saved?.verifiedAt?'Adresse vérifiée le '+saved.verifiedAt+' par '+saved.verifiedBy+'.':
    (saved&&updatedAt?'Dernière mise à jour le '+updatedAt+' par '+updatedBy+'. ':'')+details;
 }
 const displayVerification=()=>{clearIssue();const site=sites.find(s=>s.id===selected);verification.value=site?.verification||'a-confirmer';source.value=site?.source||'';updateVerification(site);};
 const locked=(value,navigation=true)=>{saving=value;if(navigation)setBusy(value);save.disabled=value||revision===null;add.disabled=value||revision===null||sites.length>=20;select.disabled=value||revision===null;verification.disabled=source.disabled=confirmClient.disabled=value||revision===null;reload.disabled=value;for(const[key]of fields)inputs[key].disabled=value||revision===null;};
 function allowSiteChange(){
  capture();
  const site=sites.find(s=>s.id===selected);
  if(site){
   let problem;try{problem=validateSites([site],selected);}catch(error){info.textContent=contactMessage(error);select.value=selected;return false;}
   if(problem){select.value=selected;showIssue(problem);return false;}
  }
  return true;
 }
 select.onchange=()=>{if(saving||!allowSiteChange())return;selected=select.value;pending=null;display();displayVerification();};
 const modified=()=>{pending=null;clearIssue();updateVerification();info.textContent='Modifications non enregistrées.';};
 host.oninput=event=>{if(event.target!==select)modified();};
 verification.onchange=modified;
 confirmClient.onclick=()=>{if(saving||verification.value!=='verifiee'||source.value.trim())return;source.value='Confirmation du client';modified();source.focus({preventScroll:true});};
 add.onclick=()=>{if(saving||sites.length>=20||!allowSiteChange())return;selected='site-'+crypto.randomUUID();const s={id:selected};for(const[key]of fields)s[key]='';s.label='Nouveau site';sites.push(s);pending=null;display();displayVerification();locked(false);inputs.label.focus();};
 host.onsubmit=async event=>{
  event.preventDefault();if(saving||revision===null)return;
  try{guard();capture();clearIssue();
   const problem=validateSites(sites,selected);if(problem){showIssue(problem);return;}
   // Inclure les champs facultatifs des sites qui n’ont pas été ouverts.
   for(const site of sites)for(const [key]of fields)site[key]??='';
   const request=pending||(pending={expectedRevision:revision,sites:structuredClone(sites),selectedSiteId:selected,requestId:'contact-'+crypto.randomUUID()});
   locked(true);info.textContent='Enregistrement…';
   const result=await calibrationRpc('cdqEnregistrerCoordonneesClientV2866',clientId,request);guard();
   if(result?.ok!==true){if(result?.code==='CONTACT_INPUT_INVALID')throw Error(contactMessage(result));if(result?.code==='CONTACT_CONFLICT'){reload.hidden=false;throw Error(result.message);}throw Error('La sauvegarde n’a pas été confirmée.');}
   if(result.clientId!==clientId||result.requestId!==request.requestId||!Number.isSafeInteger(result.revision)||result.revision!==request.expectedRevision+1||result.selectedSiteId!==request.selectedSiteId||!Array.isArray(result.sites)||!result.sites.some(s=>s?.id===request.selectedSiteId))throw Error('Le reçu ne correspond pas à cette fiche.');
   revision=result.revision;sites=structuredClone(result.sites);selected=result.selectedSiteId;updatedAt=result.updatedAt||'';updatedBy=result.updatedBy||'';pending=null;reload.hidden=true;window.dispatchEvent(new CustomEvent('cdq:client-contact-saved-v2866',{detail:{email:owner,clientId,revision}}));display();displayVerification();info.textContent='Coordonnées enregistrées pour '+clientName+'.';
  }catch(error){if(current()&&host.isConnected)info.textContent=contactMessage(error);}
  finally{if(current()&&host.isConnected)locked(false);}
 };
 const load=()=>{locked(true,false);status('Chargement des coordonnées…',false);
 return calibrationRpc('cdqLireCoordonneesClientV2866',clientId).then(result=>{
  guard();if(result?.ok!==true||result.clientId!==clientId||!Number.isSafeInteger(result.revision)||result.revision<0||!Array.isArray(result.sites)||!result.sites.length||!result.sites.some(s=>s?.id===result.selectedSiteId))throw Error('La fiche centrale n’est pas disponible sur ce serveur.');
  revision=result.revision;sites=structuredClone(result.sites);selected=result.selectedSiteId;updatedAt=result.updatedAt||'';updatedBy=result.updatedBy||'';pending=null;reload.hidden=true;display();displayVerification();info.textContent='';status('',false);
 }).catch(error=>{if(current()&&host.isConnected){reload.hidden=false;status(error.message||String(error),true);}}).finally(()=>{if(current()&&host.isConnected)locked(false,false);});};
 reload.onclick=()=>{if(saving)return;guard();if(revision!==null&&!window.confirm('Recharger les coordonnées enregistrées et abandonner les modifications de cette fiche ?'))return;load();};
 load();
}
