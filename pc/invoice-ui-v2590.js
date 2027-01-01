(function invoiceUiV2590(){
'use strict';
if(window.cdqFacturesV2590&&!window.cdqFacturesV2590.cdqLazyV2751)return;
var CATS=['Essence','Outils','Hébergement','Réparation véhicule','Restaurant','Nourriture','Autre'];
var originalReceiptFile=null;
var photoSequence=0,ocrRunV2733=null,manualFieldsV2791={};
var page=null,busy=false,dataUrl='',ocrText='',category='',categorySource='',suggestedCategory='',requestId='',serverTech='',serverStorageMode='checking',serverStorageRevision=0,scheduled=false,savedRows=[];
var $=function(s,r){return (r||document).querySelector(s)}, $$=function(s,r){return Array.from((r||document).querySelectorAll(s))};
function email(){try{return String(utilisateurCourantEmail||'').trim().toLowerCase()}catch(_){return ''}}
function userRole(){try{return String(utilisateurCourantRole||'').trim().toLowerCase()}catch(_){return ''}}
function tech(){if(serverTech)return serverTech;try{var n=String(utilisateurCourantNomRapport||'').replace(/\s+/g,' ').trim();if(n)return n}catch(_){}var e=email();return e?e.split('@')[0]:'Technicien'}
function rpc(name,args){var invoiceWriteV2631=/^cdq(?:Enregistrer|Supprimer)Facture/.test(name);if(invoiceWriteV2631){invoiceEpochV2631++;invoicePendingV2631.clear();invoiceReadCacheV2724.clear();}var ownerV2631=email()+'|'+userRole(),epochV2631=invoiceEpochV2631;return new Promise(function(resolve,reject){try{var r=cdqApiRun().withSuccessHandler(function(result){if(ownerV2631!==email()+'|'+userRole()||epochV2631!==invoiceEpochV2631||!invoiceAllowedV2631()){reject(Error('Le compte a changé.'));return;}if(invoiceWriteV2631){invoiceEpochV2631++;invoicePendingV2631.clear();invoiceReadCacheV2724.clear();}resolve(result)}).withFailureHandler(reject);r[name].apply(r,args||[])}catch(e){reject(e)}})}
// Separate database: old versions keep their original invoice idempotency journal.
// Commit both records in one transaction. Never mark a locally queued photo as sent.
const invoiceQueue3007=(()=>{
 const NAME='cdq-invoice-outbox-3007';
 let timer=0,running=false,again=false,paintId=0,access=0;
 const scope=()=>email()+'|'+userRole();
 const usable=()=>invoiceAllowedV2631()&&['admin','technicien'].includes(userRole())&&
    (!window.cdqDriveEntryV2632||window.cdqDriveEntryV2632.canRead());
 const active=()=>({owner:email(),who:scope(),access});
 const current=s=>s.access===access&&s.who===scope()&&usable();
 function guard(s){if(!current(s))throw Error('Session de facturation modifiée.');}
 function transact(mode,work){
  return new Promise((resolve,reject)=>{
   const request=indexedDB.open(NAME,1);
   let abandoned=false;
   request.onupgradeneeded=()=>{
    request.result.createObjectStore('jobs',{keyPath:'key'}).createIndex('account','owner');
    request.result.createObjectStore('photos');
   };
   request.onblocked=()=>{abandoned=true;reject(Error('Stockage local indisponible.'))};
   request.onerror=()=>reject(request.error);
   request.onsuccess=()=>{
    const db=request.result;
    if(abandoned){db.close();return;}
    let tx,answer,reason;
    try{
     const names=['jobs','photos'];
     try{tx=db.transaction(names,mode,{durability:'strict'})}catch(e){if(!(e instanceof TypeError))throw e;tx=db.transaction(names,mode)}
     tx.oncomplete=()=>{db.close();resolve(answer)};
     tx.onabort=()=>{db.close();reject(reason||tx.error||Error('Copie locale non confirmée.'))};
     function fail(e){reason=e;try{tx.abort()}catch{db.close();reject(e)}}
     const watch=(r,fn)=>{r.onsuccess=()=>{try{fn(r.result)}catch(e){fail(e)}}};
     try{work(tx.objectStore('jobs'),tx.objectStore('photos'),watch,x=>{answer=x})}catch(e){fail(e)}
    }catch(e){db.close();reject(e)}
   };
  });
 }
 const list=s=>transact('readonly',(jobs,photos,watch,done)=>{
   guard(s);watch(jobs.index('account').getAll(s.owner),rows=>done(rows.sort((a,b)=>a.at-b.at)));
 });
 const edit=(s,key,mutate)=>transact('readwrite',(jobs,photos,watch,done)=>{
  guard(s);
  watch(jobs.get(key),row=>{
   guard(s);if(!row||row.owner!==s.owner)return;
   const v=mutate(row);if(v===false)return;
   if(v===null){jobs.delete(key);photos.delete(key)}else jobs.put(row);
   done(row);
  });
 });
 const getPhoto=(s,key)=>transact('readonly',(jobs,photos,watch,done)=>{
   guard(s);watch(jobs.get(key),row=>{guard(s);if(row?.owner===s.owner)watch(photos.get(key),done)});
 });
 async function enqueue(input,record,check){
   const s=active();guard(s);check();
   const {key,intent,requestId:issued}=record;
   if(!Object.isFrozen(input)||!key||!intent||!issued)throw Error('Demande de facture incomplète.');
   const tech=serverTech,revision=serverStorageRevision;
   if(!tech||revision<2904||input.montant>1000000)throw Error('Vérifiez le classement mensuel et le montant.');
   const row={key,intent,issued,tech,revision,owner:s.owner,role:userRole(),at:Date.now(),state:'waiting',attempt:0,next:0};
   const {dataUrl:photo,...fields}=input;
   await transact('readwrite',(jobs,photos,watch,done)=>{
    watch(jobs.get(key),prior=>{
     guard(s);check();
     if(prior){
       if(prior.owner!==s.owner||prior.tech!==tech||prior.intent!==intent||prior.issued!==issued)
         throw Error('Cette photo correspond à une autre opération.');
       throw Error('Cette facture figure déjà dans les classements en attente. Vérifiez son suivi.');
     }
     jobs.add({...row,fields});photos.add(photo,key);done(true);
    });
   });
   kick();
 }
 function receipt(row,result){
   return result?.ok===true&&typeof result.id==='string'&&!!result.id&&typeof result.nom==='string'&&!!result.nom&&
    (result.requestId==null||result.requestId===row.issued)&&result.technicien===row.tech&&
    result.storageRevision===row.revision&&result.mois===row.fields.date.slice(0,7)&&result.categorie===row.fields.categorie;
 }
 function call(s,name,params,ms){
   return new Promise((resolve,reject)=>{
    let ended=false;
    const finish=(cb,v)=>{if(ended)return;ended=true;clearTimeout(t);cb(v)};
    const t=setTimeout(()=>finish(reject,Error('Réponse non reçue.')),ms);
    try{
     guard(s);
     const runner=cdqApiRun().withSuccessHandler(v=>finish(resolve,v)).withFailureHandler(e=>finish(reject,e));
     runner[name](...params);
    }catch(e){finish(reject,e)}
   });
 }
 function wake(delay){
   clearTimeout(timer);
   timer=setTimeout(kick,Math.min(180000,Math.max(delay,150)));
 }
 function kick(){
   if(running){again=true;return}
   void process().catch(()=>{if(usable()){void paint();wake(30000)}});
 }
 async function process(){
   if(!usable())return;
   running=true;
   const s=active();
   try{
    clearTimeout(timer);
    const rows=await list(s);guard(s);
    void paint(rows);
    if(navigator.onLine===false)return;
    const due=rows.filter(r=>r.role===userRole()&&r.state!=='review').sort((a,b)=>a.next-b.next||a.at-b.at);
    if(!due.length)return;
    if(due[0].next>Date.now()){wake(due[0].next-Date.now());return}
    const id=uid(),now=Date.now();
    const row=await edit(s,due[0].key,r=>{
      if(r.role!==userRole()||r.state==='review'||r.next>now||r.issued!==due[0].issued)return false;
      if(r.state==='sending'){r.state='review';r.lock='';return;}
      r.lock=id;r.next=now+180000;r.state='sending';r.attempt++;
    });
    if(!row){wake(2000);return}
    if(row.state==='review'){again=true;return}
    void paint();
    const update=fn=>edit(s,row.key,x=>x.lock===id&&x.issued===row.issued?fn(x):false);
    let review=false;
    try{
     const dataUrl=await getPhoto(s,row.key);guard(s);
     const {invoiceFingerprints}=await import('./invoice-replay.mjs');
     const input={...row.fields,dataUrl};
     if(!dataUrl||(await invoiceFingerprints(s.owner,input)).intent!==row.intent){review=true;throw Error('Copie à vérifier.')}
     guard(s);
     if(navigator.onLine===false)throw Error('Hors ligne.');
     // The live context already verified this user and destination during capture.
     // A new page or an old pending job must obtain a fresh confirmation first.
     if(!(row.attempt===1&&Date.now()-row.at<30000&&invoiceScopeV2631===s.who&&
          serverStorageMode==='mensuel'&&serverStorageRevision===row.revision&&serverTech===row.tech)){
       const info=await call(s,'cdqContexteFactureV2590',[],20000);
       guard(s);
       if(info?.ok!==true||info.classement!=='mensuel'||info.technicien!==row.tech||info.storageRevision!==row.revision||
           String(info.email||'').trim().toLowerCase()!==s.owner){review=true;throw Error('Destination à vérifier.')}
     }
     guard(s);
     if(navigator.onLine===false)throw Error('Hors ligne.');
     review=true;
     const result=await call(s,'cdqEnregistrerFactureV2590',[{...input,requestId:row.issued}],105000);
     guard(s);
     if(!receipt(row,result)){review=true;throw Error('Reçu de classement à vérifier.')}
     if(await update(()=>null)){
       if(!current(s))return;
       invoiceHistoryRead++;invoicePendingV2631.clear();invoiceReadCacheV2724.clear();
       if(page&&!page.hidden){
         void refreshSaved(true).catch(()=>{});
       }
     }
    }catch(e){
     if(!current(s))return;
     const hold=review||row.attempt>=4||/DENIED|CONFLICT|INVALID|UNAUTHORIZED|FORBIDDEN|REFUS/i.test(String(e?.code||'')+' '+String(e?.message||''));
     await update(x=>{x.state=hold?'review':'waiting';x.lock='';x.next=Date.now()+Math.min(120000,4000*2**(x.attempt-1))});
    }
    again=true;
   }finally{
    running=false;
    if(again){again=false;wake(200)}
   }
 }
 // Use only text nodes. Do not copy photos or payment details into the task list.
 let summary=[];
 function publish(rows){
   const tasks=rows.map(row=>{
     const review=row.state==='review'||row.role!==userRole(),sending=row.state==='sending';
     return {source:'invoice',jobId:row.issued,owner:row.owner,clientId:'',createdAt:row.at,
       clientName:'Factures',fileName:'Reçu',canCancel:false,
       status:review?'a_verifier':sending?'en_cours':'en_attente',
       phaseLabel:review?'F01 · Classement à vérifier':sending?'Enregistrement dans Drive…':
         navigator.onLine===false?'Facture hors ligne':'Facture en attente de Drive',
       description:review?'Vérifiez le reçu dans « Reçus et dépenses » avant de reprendre.':'Copie disponible dans « Reçus et dépenses ».'};
   });
   if(JSON.stringify(tasks)===JSON.stringify(summary))return;
   summary=tasks;
   try{window.cdqPendingTasksV20261112?.localChanged?.()}catch{}
 }
 window.cdqInvoiceTasks3011=()=>usable()?summary.filter(t=>t.owner===email()):[];
 function clear(){publish([]);paintId++;page?.querySelector('[data-queue-3007]')?.remove()}
 async function paint(rows){
   const stamp=++paintId;
   if(!usable())return;
   const s=active();
   try{
    rows=rows||await list(s);
    if(stamp!==paintId||!current(s))return;
    publish(rows);
    if(!page||page.hidden)return;
    const old=page.querySelector('[data-queue-3007]');
    if(!rows.length){old?.remove();return}
    const box=document.createElement('section');box.setAttribute('data-queue-3007','1');
    box.setAttribute('aria-live','polite');box.className='cdq-invoice-panel';
    const title=document.createElement('h3');title.textContent='Classement en attente ('+rows.length+')';box.append(title);
    for(const row of rows){
     const card=document.createElement('article');card.className='cdq-invoice-saved-card';card.style.flexWrap='wrap';
     const label=document.createElement('span');label.style.overflowWrap='anywhere';
     label.textContent=invoiceDateAffichageV3045(row.fields.date)+' · '+displayMoney(row.fields.montant)+' · '+row.fields.categorie+' · '+
      (row.state==='review'||row.role!==userRole()?'À vérifier':row.state==='sending'?'Confirmation en attente':navigator.onLine===false?'Sur cet appareil':'En attente de Drive');
     card.append(label);
     const button=(label,action)=>{
      const b=document.createElement('button');b.type='button';b.textContent=label;
      b.onclick=async()=>{if(!current(s)||b.disabled)return;b.disabled=true;
        try{await action()}catch{if(current(s))status('Impossible de terminer cette action. La copie en attente est conservée.','error')}
        finally{b.disabled=false;if(current(s))void paint()}
      };card.append(b);
     };
     button('Photo',async()=>{
       const photo=await getPhoto(s,row.key);guard(s);
       const {invoiceFingerprints}=await import('./invoice-replay.mjs');
       if(!photo||!/^data:image\/(jpeg|png|webp);/.test(photo)||(await invoiceFingerprints(s.owner,{...row.fields,dataUrl:photo})).intent!==row.intent)throw Error();
       guard(s);const link=document.createElement('a');link.download='facture-'+row.fields.date+'.'+(photo.startsWith('data:image/png')?'png':photo.startsWith('data:image/webp')?'webp':'jpg');link.href=photo;link.click();
     });
     if(row.state!=='sending'&&row.role===userRole()){
      button('Reprendre',async()=>{
        if(row.state==='review'&&!confirm('Avez-vous vérifié que la facture est absente de Drive ? Reprendre la même demande ?'))return;
        await edit(s,row.key,r=>{if(r.issued!==row.issued||r.state!==row.state||r.state==='sending')return false;r.state='waiting';r.next=0;r.attempt=0});kick()});
     }
     if(row.state==='review')button('Retirer la copie',async()=>{
       if(confirm('Avez-vous vérifié le classement ou gardé une copie de la photo ? Retirer la copie locale de cette facture ?'))await edit(s,row.key,r=>r.issued===row.issued&&r.state==='review'?null:false);
     });
     box.append(card);
    }
    if(old)old.replaceWith(box);else page.querySelector('[data-inv-status]')?.after(box);
   }catch{if(stamp===paintId&&current(s)&&page&&!page.hidden)status('Suivi local des factures indisponible.','error')}
 }
 function resetScope(){access++;clearTimeout(timer);clear()}
 function start(){
   window.addEventListener('cdq:access-ready',()=>{resetScope();wake(700)});
   window.addEventListener('cdq:access-state-v2527',e=>{if(e.detail!=='ready')resetScope()});
   window.addEventListener('cdq:drive-cleared-v2632',resetScope);
   window.addEventListener('cdq:drive-ready-v2632',()=>wake(450));
   window.addEventListener('online',()=>wake(400));
   window.addEventListener('offline',()=>void paint());
   document.addEventListener('visibilitychange',()=>{if(!document.hidden)wake(650)});
   if(usable())wake(1100);
 }
 return {enqueue,receipt,paint,kick,clear,start};
})();

function uid(){try{return crypto.randomUUID()}catch(_){return 'invoice-'+Date.now()+'-'+Math.random().toString(36).slice(2)}}
function today(){var d=new Date(),p=function(n){return String(n).padStart(2,'0')};return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())}
function numberMoney(v){
  // Preserve numeric API values for display. Typed amounts may have one currency
  // mark and correctly grouped thousands. Never join arbitrary OCR fragments.
  if(typeof v==='number')return Number.isFinite(v)?v:NaN;
  let s=String(v??'').trim();
  if(s.startsWith('$'))s=s.slice(1).trim();
  else if(s.endsWith('$'))s=s.slice(0,-1).trim();
  s=s.replace(/[ \u00a0\u202f]*([.,])[ \u00a0\u202f]*/g,'$1');
  if(/^\d{1,3}(?:,\d{3})+\.\d{1,2}$/.test(s))s=s.replace(/,/g,'');
  else if(/^\d{1,3}(?:\.\d{3})+,\d{1,2}$/.test(s))s=s.replace(/\./g,'');
  else if(!/^(?:(?:\d+|\d{1,3}(?:[ \u00a0\u202f]\d{3})+)(?:[.,]\d{1,2})?|[.,]\d{1,2})$/.test(s))return NaN;
  const n=Number(s.replace(/[ \u00a0\u202f]/g,'').replace(',','.'));
  return Number.isSafeInteger(Math.round(n*100))?n:NaN;
}
function invoiceDateAffichageV3045(iso){var m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso||''));if(!m)return String(iso||'');try{return new Intl.DateTimeFormat('fr-CA',{timeZone:'America/Toronto',day:'numeric',month:'long',year:'numeric'}).format(new Date(Date.UTC(+m[1],+m[2]-1,+m[3],12)))}catch(_){return String(iso||'')}}
function displayMoney(v){var n=numberMoney(v);return Number.isFinite(n)?n.toLocaleString('fr-CA',{minimumFractionDigits:2,maximumFractionDigits:2}):String(v||'')}
function filename(){var a=displayMoney($('#cdqInvoiceAmountV2590',page)?.value||'0,00'),d=$('#cdqInvoiceDateV2590',page)?.value||today();return a+' - '+d+'.jpg'}
function svg(name){var p={user:'<path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="7" r="4"/>',camera:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7l2-3h4l2 3"/><circle cx="12" cy="13" r="3"/>',gallery:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="9" r="1.5"/><path d="m5 18 5-5 3 3 2-2 4 4"/>',scan:'<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M7 12h10M8 9h8M8 15h8"/>',check:'<circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16.5 9"/>',folder:'<path d="M3 7h7l2-2h9v14H3z"/>',save:'<path d="M5 3h12l2 2v16H5zM8 3v6h8V3M8 21v-7h8v7"/>',tag:'<path d="m3 12 9-9h7l2 2v7l-9 9z"/><circle cx="16.5" cy="7.5" r="1"/>',money:'<path d="M12 2v20M17 6.5c-1-1-2.4-1.5-4.2-1.5-2.7 0-4.3 1.3-4.3 3.1 0 4.7 8.7 2.2 8.7 7 0 2-1.8 3.4-4.7 3.4-2.1 0-3.8-.6-5-1.8"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18"/>',store:'<path d="M4 10v10h16V10M3 10l2-6h14l2 6M7 20v-6h4v6"/>',note:'<path d="M6 3h9l3 3v15H6zM15 3v4h4M9 11h6M9 15h6"/>'};return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(p[name]||'')+'</svg>'}
function status(msg,type){var n=$('[data-inv-status]',ensurePage());n.textContent=msg||'';n.classList.toggle('error',type==='error');n.classList.toggle('ok',type==='ok')}
function detected(title,detail,state){var b=$('[data-inv-detected]',ensurePage());b.dataset.state=state||'idle';$('strong',b).textContent=title;$('small',b).textContent=detail||'';syncAnalyzeButtonV3042(state||'idle')}
function syncAnalyzeButtonV3042(state){
  // The read starts by itself when a photo is ready. The analyze button only
  // survives as « Réessayer » after a failed or stopped read; analyze() itself
  // reuses it as « Arrêter la lecture » while a run is active.
  var b=$('[data-inv-analyze]',page);if(!b)return;var label=b.lastChild;
  if(dataUrl&&(state==='error'||page.dataset.ocrPhase==='cancelled')){b.hidden=false;if(label&&label.nodeType===3)label.textContent='Réessayer';b.disabled=busy;}
  else b.hidden=true;
}
function update(){if(!page)return;$('[data-inv-tech]',page).textContent=tech().replace(/\s*[-–—]\s*\d{4}\s*$/,'').trim();Array.from(page.querySelectorAll('[data-cat]')).forEach(function(b){b.classList.toggle('active',b.dataset.cat===category)});var note=$('[data-inv-cat-note]',page);if(note){if(categorySource==='manual'&&category)note.textContent='Choix manuel : '+category+(suggestedCategory&&suggestedCategory!==category?' · suggestion OCR : '+suggestedCategory:'');else if(categorySource==='ocr')note.textContent='Détectée automatiquement : '+category+' — vous pouvez la modifier';else note.textContent='La catégorie sera détectée à partir des achats du reçu.'}}
function choose(c,source){var next=CATS.indexOf(c)>=0?c:'';if(source==='ocr'){suggestedCategory=next;if(categorySource==='manual'){update();return}categorySource=next?'ocr':''}else if(source==='manual'){categorySource='manual'}category=next;update()}
let invoiceOcrView=0;
function invoiceOcrScope(){
  return JSON.stringify([invoiceOcrView,email(),userRole(),window.cdqAppSessionV2661?.id,
    typeof cdqDriveAccessEpochV2745==='undefined'?null:cdqDriveAccessEpochV2745,
    typeof compagnieSelectionnee==='undefined'?null:compagnieSelectionnee,
    typeof cdqDossierOuvertId==='undefined'?null:cdqDossierOuvertId]);
}
function cancelInvoiceOcrV2733(){
  const run=ocrRunV2733;
  ocrRunV2733=null;
  const label=page?.querySelector('[data-inv-analyze]')?.lastChild;
  if(label?.nodeType===3)label.textContent='Analyser le reçu';
  clearTimeout(window.__cdqInvoiceOcrTimerV2590);window.__cdqInvoiceOcrRequestV2590='';
  run?.cropReply?.finish(null);
  run?.controller.abort();
}
function stopInvoiceOcr(){
  cancelInvoiceOcrV2733();setBusy(false);
  if(!page?.isConnected)return;
  page.dataset.ocrPhase='cancelled';
  detected('Lecture arrêtée','Complétez les champs ou relancez la lecture.','idle');status('');
}
function currentInvoiceOcrV2733(run){
  if(ocrRunV2733!==run)return false;
  if(run.sequence===photoSequence&&run.owner===invoiceOcrScope()&&page===run.page&&page?.isConnected&&!page.hidden&&
    invoiceAllowedV2631()&&(!window.cdqDriveEntryV2632||window.cdqDriveEntryV2632.canRead()))return true;
  stopInvoiceOcr();
  return false;
}
function reset(){originalReceiptFile=null;invoiceReviewClearV2874();photoSequence++;cancelInvoiceOcrV2733();page?.querySelector('[data-inv-preview]')?.__cdqPreviewV2783?.destroy();dataUrl='';ocrText='';manualFieldsV2791={};category='';categorySource='';suggestedCategory='';busy=false;requestId=uid();$('#cdqInvoiceAmountV2590',page).value='';$('#cdqInvoiceDateV2590',page).value='';$('#cdqInvoiceMerchantV2590',page).value='';$('[data-inv-preview]',page).innerHTML='<div class="cdq-invoice-empty">'+svg('camera')+'<strong>Aucune photo</strong><span>Appuyez sur Prendre ou Importer pour ajouter le reçu.</span></div>';$('[data-inv-analyze]',page).disabled=true;$('[data-inv-clear]',page).disabled=true;detected("En attente d'une photo",'Montant, date et catégorie seront détectés automatiquement.','idle');status('');update();setBusy(false)}
function setBusy(v,msg){busy=!!v;if(!page)return;$$('button,input,select',page).forEach(function(el){if(el.matches('[data-inv-close],[data-inv-file],.cdq-invoice-zoom-v2783 button'))return;el.disabled=busy||(el.matches('[data-inv-analyze]')&&!dataUrl)||(el.matches('[data-inv-clear]')&&!dataUrl)});if(msg)status('')}
function compress(file){return import('./invoice-photo-v2659.mjs').then(function(photo){return photo.prepareInvoicePhoto(file)})}
async function take(file){if(!file||busy)return;var sequence=++photoSequence,owner=invoiceOcrScope(),ready=false;cancelInvoiceOcrV2733();setBusy(true,'Préparation de la photo…');try{var prepared=await compress(file);if(sequence!==photoSequence||page?.hidden||owner!==invoiceOcrScope()||(typeof cdqAccessState!=='undefined'&&cdqAccessState!=='ready')||(window.cdqDriveEntryV2632&&!window.cdqDriveEntryV2632.canRead()))return;invoiceReviewClearV2874();dataUrl=prepared;originalReceiptFile=file.size<=4*1024*1024&&/^image\/jpeg$/i.test(file.type)?file:null;ocrText='';manualFieldsV2791={};category='';categorySource='';suggestedCategory='';$('#cdqInvoiceAmountV2590',page).value='';$('#cdqInvoiceDateV2590',page).value='';$('#cdqInvoiceMerchantV2590',page).value='';update();var box=$('[data-inv-preview]',page),im=document.createElement('img');im.src=dataUrl;im.alt='Aperçu du reçu';box.__cdqPreviewV2783?.destroy();box.replaceChildren(im);import('./invoice-preview-v2783.mjs').then(module=>{if(sequence===photoSequence&&box.contains(im))module.installInvoicePreviewV2783(box,im);}).catch(error=>console.warn('Aperçu interactif indisponible',error));$('[data-inv-analyze]',page).disabled=false;$('[data-inv-clear]',page).disabled=false;requestId=uid();ready=true;detected('Photo prête','Lecture automatique du reçu…','idle');status('')}catch(e){if(sequence===photoSequence&&!page?.hidden&&owner===invoiceOcrScope())status(e.message||String(e),'error')}finally{if(sequence===photoSequence){setBusy(false);if(ready&&dataUrl&&!page?.hidden&&owner===invoiceOcrScope())analyze()}}}
function removePhoto(){originalReceiptFile=null;invoiceReviewClearV2874();photoSequence++;cancelInvoiceOcrV2733();page?.querySelector('[data-inv-preview]')?.__cdqPreviewV2783?.destroy();dataUrl='';ocrText='';manualFieldsV2791={};category='';categorySource='';suggestedCategory='';$('#cdqInvoiceAmountV2590',page).value='';$('#cdqInvoiceDateV2590',page).value='';$('#cdqInvoiceMerchantV2590',page).value='';$('[data-inv-preview]',page).innerHTML='<div class="cdq-invoice-empty">'+svg('camera')+'<strong>Aucune photo</strong><span>Appuyez sur Prendre pour photographier le reçu.</span></div>';$('[data-inv-analyze]',page).disabled=true;$('[data-inv-clear]',page).disabled=true;detected("En attente d'une photo",'Montant, date et catégorie seront détectés automatiquement.','idle');status('');update()}
function textLines(t){return String(t||'').split(/\r?\n/).map(function(x){return x.replace(/\s+/g,' ').trim()}).filter(Boolean)}
function invoiceAmountTokens(line){
  var out=[],re=/(^|[^\dA-Za-zÀ-ÿ.,])((?:\d{1,3}(?:[ ,.\u00a0]\d{3})+|\d{1,5})\s*[,.]\s*\d{2})(?!\d|[,.]\d)/g,m,s=String(line||'');
  while((m=re.exec(s))){var start=m.index+m[1].length,end=re.lastIndex,before=s.slice(0,start),after=s.slice(end);if(/^\s*%/.test(after)||/[-−]\s*\$?\s*$/.test(before)||/\(\s*\$?\s*$/.test(before)&&/^\s*\$?\s*\)/.test(after))continue;var n=numberMoney(m[2]);if(Number.isFinite(n)&&n>=0&&n<100000)out.push({value:n,start:start,end:end})}
  return out;
}
function lineAmounts(line){return invoiceAmountTokens(line).map(function(token){return token.value})}
function invoicePurchaseTotalRankV2745(line){
  // A fuel subtotal identifies the purchase, but the complete sale total wins
  // when the same receipt also includes items bought in the convenience store.
  if(/^vente\s+total(?:e)?(?=\s*(?:$|[:$€]|\d|(?:cad|cdn)\b))/.test(line))return 2;
  return /^total\s+(?:carb(?:urant)?s?|essence|diesel|fuel|gasoline)(?=\s*(?:$|[:$€]|\d|(?:cad|cdn)\b))/.test(line)?1:0;
}
function invoiceSpacedTotalV2790(line){return String(line||'').replace(/\bT\s+O\s+T\s+A\s+L\b/gi,'TOTAL')}
function invoiceTotalConsistentV2790(rows,total){
  // Check a printed total; never manufacture one from a calculation.
  if(rows.some(r=>/^(?:tps|tvq|gst|qst)\s+incl(?:\.|use?s?\b|uded\b)/.test(r.meta.text)))return true;
  if(rows.some(r=>/\b(?:taxes?|tax)\s+(?:comprises?|inclus\w*|included|incl\b)/.test(r.meta.text)))return true;
  var values=new Map(),ambiguous=false;
  rows.forEach(function(row,index){
    if(row.meta.suggestion||row.suggestionBlock)return;
    var label=row.meta.text,kind=/^(?:sous\s*total|subtotal|sub\s*total)\b/.test(label)?'subtotal':/^(?:tps|gst)\b/.test(label)?'gst':/^(?:tvq|qst)\b/.test(label)?'qst':/^(?:taxes?|tax)\b/.test(label)?'tax':/^(?:pourboire|tip|gratuity)\b/.test(label)?'tip':'';
    if(!kind)return;
    var amounts=lineAmounts(row.line);
    if(!amounts.length&&!row.noAdjacent&&rows[index+1]&&!rows[index+1].meta.rank)amounts=invoiceOnlyAmount(rows[index+1].line);
    if(amounts.length!==1)return;
    var cents=Math.round(amounts[0]*100);
    if(values.has(kind)&&values.get(kind)!==cents)ambiguous=true;
    values.set(kind,cents);
  });
  if(ambiguous)return false;
  if(!values.has('subtotal')||!['gst','qst','tax'].some(k=>values.has(k)))return true;
  // Discounts, deposits and service charges need their own explicit accounting;
  // partial arithmetic cannot invalidate an otherwise unambiguous printed total.
  if(rows.some(r=>/\b(?:rabais|remises?|discount|coupon|depot|deposit|acompte|service\s+charge|frais)\b/.test(r.meta.text)&&lineAmounts(r.line).length))return true;
  var taxes=(values.get('gst')||0)+(values.get('qst')||0);
  if(values.has('tax')){
    if((values.has('gst')||values.has('qst'))&&Math.abs(values.get('tax')-taxes)>2)return false;
    taxes=values.get('tax');
  }
  return Math.abs(Math.round(total*100)-(values.get('subtotal')+taxes+(values.get('tip')||0)))<=2;
}
function invoiceAmountLabel(line){
  var l=invoiceSpacedTotalV2790(line).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[-–—]/g,' ').replace(/\s+/g,' ').trim();
  var suggestion=/\b(?:exemples?|examples?|sugg\w*|recommand\w*|recommend\w*|propos\w*)\b/.test(l)||/\b(?:guide|options?|choix)\b.*\b(?:pourboire|tip|gratuity)\b/.test(l);
  var paid=/\b(?:total\s+(?:paye|paid|regle)|montant\s+paye|amount\s+paid|paid\s+(?:amount|total))\b/.test(l);
  var bareTotal=/^total(?:\s+(?:ttc|tax(?:es?)?\s+(?:comprises?|inclus\w*|included)))?(?=\s*(?:$|[:$€]|\d|(?:cad|cdn)\b))/.test(l);
  var rank=paid||/\b(?:grand\s+total|total\s+(?:final|general)|final\s+total)\b/.test(l)?3:bareTotal||/\b(?:montant\s+(?:total|a\s+payer|du)|net\s+a\s+payer|solde\s+a\s+payer|amount\s+due|balance\s+due|a\s+payer)\b/.test(l)?2:invoicePurchaseTotalRankV2745(l);
  var includedTaxes=/\b(?:taxes?|tax)\s+(?:comprises?|inclus\w*|included|incl\b)/.test(l);
  var excluded=/\b(?:sous\s*total|subtotal|sub\s*total|depot|deposit|acompte|monnaie|change|savings?|economies?|rabais|remises?|reduction|discount|coupon|escompte|cash\s+(?:tendered|received)|montant\s+(?:recu|remis)|argent\s+remis|especes\s+(?:recues|remises)|tendered)\b/.test(l)||(!paid&&/\b(?:total\s+(?:du\s+)?(?:pourboire|tips?|gratuity)|(?:pourboire|tips?|gratuity)\s+total)\b/.test(l))||(!includedTaxes&&/\btotal\s+(?:des\s+)?(?:taxes?|tps|tvq|gst|qst)\b/.test(l))||(!includedTaxes&&/^(?:tps|tvq|gst|qst|taxes?|tax)\b/.test(l))||(!rank&&/\b(?:tps|tvq|gst|qst|taxes?|tax|pourboire|tips?|gratuity)\b/.test(l));
  return {rank:rank,paid:paid,suggestion:suggestion,excluded:excluded,text:l};
}
function invoiceOnlyAmount(line){
  var tokens=invoiceAmountTokens(line);if(tokens.length!==1)return [];
  var token=tokens[0],rest=(line.slice(0,token.start)+line.slice(token.end)).replace(/\b(?:CAD|CDN|CA)\b/gi,'').replace(/[\s$€:;()]/g,'');
  return rest?[]:[token.value];
}
// Word order supplied by the recognizer gives the reading direction even
// when the phone saved the photograph sideways. Require a clear consensus.
function uprightInvoiceLines(lines, width, height) {
  const votes = [0, 0, 0, 0];
  for (const line of lines) {
    const words = line.elements;
    if (words.length < 2) continue;
    const first = words[0], last = words[words.length - 1];
    const dx = last.left + last.right - first.left - first.right;
    const dy = last.top + last.bottom - first.top - first.bottom;
    if (Math.abs(dx) > 2 * Math.abs(dy)) votes[dx > 0 ? 0 : 2]++;
    if (Math.abs(dy) > 2 * Math.abs(dx)) votes[dy > 0 ? 1 : 3]++;
  }
  const best = Math.max(...votes), direction = votes.indexOf(best);
  if (direction === 0 || best < 3 || best * 3 < votes.reduce((a,b)=>a+b,0) * 2) return lines;
  function rotate(box) {
    const {left:l, top:t, right:r, bottom:b} = box;
    if (direction === 1) return {...box,left:t,top:width-r,right:b,bottom:width-l};
    if (direction === 2) return {...box,left:width-r,top:height-b,right:width-l,bottom:height-t};
    return {...box,left:height-b,top:l,right:height-t,bottom:r};
  }
  return lines.map(line => ({...rotate(line),elements:line.elements.map(rotate)}));
}

function invoiceLayoutRowsV2734(layout){
  if(!layout||typeof layout!=='object'||layout.version!==2734||!Number.isInteger(layout.width)||!Number.isInteger(layout.height)||layout.width<=0||layout.height<=0||layout.width>16384||layout.height>16384||layout.width*layout.height>60000000||!Array.isArray(layout.lines)||!layout.lines.length||layout.lines.length>400)return null;
  var count=0,chars=0,lines=[];
  function box(value,maxText){
    if(!value||typeof value.text!=='string'||value.text.length>maxText||/[\r\n\u0000]/.test(value.text))return false;
    chars+=value.text.length;
    return ['left','top','right','bottom'].every(function(key){return Number.isInteger(value[key])})&&value.left>=0&&value.top>=0&&value.right>value.left&&value.bottom>value.top&&value.right<=layout.width&&value.bottom<=layout.height;
  }
  for(var i=0;i<layout.lines.length;i++){
    var line=layout.lines[i];if(!box(line,1024)||!Array.isArray(line.elements)||line.elements.length>128)return null;
    count+=line.elements.length;if(count>2400)return null;
    for(var j=0;j<line.elements.length;j++){var element=line.elements[j];if(!box(element,256)||element.left<line.left||element.right>line.right||element.top<line.top||element.bottom>line.bottom)return null}
    if(chars>65536)return null;
    lines.push(line);
  }
  lines = uprightInvoiceLines(lines,layout.width,layout.height).map(function(line){
    const words=line.elements.slice().sort((a,b)=>a.left-b.left).map(el=>el.text.trim()).filter(Boolean).join(' ');
    const text=(!words || !lineAmounts(words).length && lineAmounts(line.text).length) ? line.text.trim() : words;
    return {...line,text:text};
  });
  function rowPriority(line){var meta=invoiceAmountLabel(line.text.replace(/^(?:T0TAL|TOTAI)(?=\s|[:$]|$)/i,'TOTAL'));return meta.rank||meta.excluded||meta.suggestion?0:/^\$?\s*\d[\d ,.]*\s*\$?$/.test(line.text)?1:2}
  // Anchor financial labels and amounts before unrelated background OCR so
  // a noisy neighboring box cannot claim their row first.
  for(const line of lines)line.priority=rowPriority(line);
  lines.sort(function(a,b){return a.priority-b.priority||(a.top+a.bottom)-(b.top+b.bottom)||a.left-b.left});
  var rows=[];
  lines.forEach(function(line){
    var row=rows.find(function(candidate){return candidate.every(function(other){var height=Math.min(line.bottom-line.top,other.bottom-other.top),overlap=Math.min(line.bottom,other.bottom)-Math.max(line.top,other.top);return overlap>=height*.4&&Math.abs((line.top+line.bottom-other.top-other.bottom)/2)<=height*.5})});
    if(row)row.push(line);else rows.push([line]);
  });
  rows.sort(function(a,b){return (a[0].top+a[0].bottom)-(b[0].top+b[0].bottom)});
  return rows.map(function(row){
    row.sort(function(a,b){return a.left-b.left});var text=row.map(function(line){return line.text}).join(' '),labelText=text.replace(/^(?:T0TAL|TOTAI)(?=\s|[:$]|$)/i,'TOTAL'),meta=invoiceAmountLabel(labelText);
    if(meta.rank&&!meta.excluded&&!meta.suggestion&&!lineAmounts(text).length&&!/[\-%−]/.test(text)){
      var atoms=[];row.forEach(function(line){(line.elements.length?line.elements:[line]).forEach(function(element){atoms.push({text:element.text,left:element.left,right:element.right})})});atoms.sort(function(a,b){return a.left-b.left});
      var numbers=[];atoms.forEach(function(atom,index){var match=atom.text.trim().match(/^\$?\s*(\d{1,5})\s*\$?$/);if(match)numbers.push({atom:atom,index:index,digits:match[1]})});
      if(numbers.length===2&&numbers[1].digits.length===2){var whole=numbers[0],cent=numbers[1],gap=cent.atom.left-whole.atom.right,charWidth=Math.min((whole.atom.right-whole.atom.left)/whole.atom.text.replace(/\s/g,'').length,(cent.atom.right-cent.atom.left)/2);if(gap>=0&&gap<=charWidth*2.5){atoms[whole.index].text=whole.atom.text.replace(whole.digits,whole.digits+'.'+cent.digits);atoms.splice(cent.index,1);text=atoms.map(function(atom){return atom.text}).join(' ')}}
    }
    return text;
  });
}
function invoiceColumnRowsV2734(lines){
  var result=lines.map(function(line){return {line:line,noAdjacent:false}});
  function labelKey(line){var text=invoiceAmountLabel(line).text.replace(/[:$]/g,'').trim();if(/^(?:sous\s*total|subtotal|sub\s*total)$/.test(text))return 'subtotal';if(/^(?:tps|tvq|gst|qst)$/.test(text))return text;if(/^(?:total(?:\s+(?:paye|paid|ttc))?|grand\s+total|montant\s+a\s+payer)$/.test(text))return 'total';var purchase=invoicePurchaseTotalRankV2745(text);return !lineAmounts(text).length&&purchase?(purchase===2?'total':'fuel'):''}
  for(var i=0;i<result.length;i++){
    if(!labelKey(result[i].line))continue;
    var end=i,keys=[];while(end<result.length&&labelKey(result[end].line)){keys.push(labelKey(result[end].line));end++}
    var after=end,values=[];while(after<result.length&&invoiceOnlyAmount(result[after].line).length){values.push(invoiceOnlyAmount(result[after].line)[0]);after++}
    if(keys.length>1&&values.length){
      var unique=keys.every(function(key,index){return keys.indexOf(key)===index});
      var finalAmount=values[values.length-1],consistent=values.every(function(value){return value<=finalAmount});
      if(unique&&keys[keys.length-1]==='total'&&keys.length===values.length&&consistent){for(var j=0;j<keys.length;j++)result[i+j].line+=' '+result[end+j].line;result.splice(end,values.length)}
      else for(var j=0;j<keys.length;j++)result[i+j].noAdjacent=true;
    }else if(keys.length===1&&values.length>1)result[i].noAdjacent=true;
    i=end-1;
  }
  return result;
}
function invoicePaymentAmbiguousV2791(t,confirmedPurchase=false){
  // Mixed cancelled/approved slips and preauthorisations do not establish
  // a unique final purchase. Preserve the image and request a manual amount.
  var text=String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  text=text.replace(/[‐‑‒–—−]/g,'-');
  if(/\b(?:not\s+approved|non\s+approuvee?|refunded|remboursee?|reversal|renversee?|payment\s+pending|paiement\s+en\s+attente)\b/.test(text))return true;
  if(/\b(?:annul(?:e[es]*|ation)|cancel(?:led|ed|lation)?|void(?:ed)?|refusee?|declined|paiement\s+partiel|montant\s+partiel|partial(?:ly)?\s+(?:payment|paid)|partiellement\s+paye)\b/.test(text))return true;
  const pre='\\bpre[ .-]*auth?(?:or(?:i[sz]\\w*)?)?\\b\\.?';
  if(!new RegExp(pre).test(text))return false;
  const ls=joinPrintedTotalCurrency(textLines(text));
  const approved=ls.some(l=>/^\s*[|!]*\s*(?:(?:[o0]?1|\d{2}\s*\/\s*\d{3})\s+)?(?:appr[o0][uvl][uv]ee?|approved)\b/.test(l));
  const final=ls.some((l,i)=>{const m=invoiceAmountLabel(l);return m.rank>=2&&!m.excluded&&!m.suggestion&&(lineAmounts(l).some(v=>v>0)||invoiceOnlyAmount(ls[i+1]||'').some(v=>v>0));});
  // A printed sale and its final total can establish a completed purchase even
  // when ML Kit splits the approval or damages the terminal's completion word.
  if(confirmedPurchase){
    const pending=/\b(?:attente|pending|hold|retenue|empreinte|estimee?|estimated|maximum|plafond|incomplete?|non\s+complet\w*|not\s+complet\w*|non\s+approuv\w*|not\s+approved|refund(?:ed)?|remboursement|reversal|renversee?)\b/i;
    if(pending.test(text))return true;
    const completion=/\bpre[ .-]*aut[h]?(?:or\w*)?[\s.,:;-]+(?:[cç][o0][mn]pl[eé]t\w*|finalis\w*)\b/i;
    const damagedCompletion=/\bpre[ .-]*aut[h]?(?:or\w*)?[\s.,:;-]+[a-z0-9]{1,4}pl[a-z0-9]{2,6}\b/i;
    if(completion.test(text)||approved&&damagedCompletion.test(text))return false;
  }
  if(!approved||!final)return true;
  // The terminal must print a completed preauthorization, an approval and a final
  // amount. A single corrupted letter in the completion word is common on thermal paper.
  const mentions=text.matchAll(new RegExp(pre+'[\\s:,;.\\-]*([a-z]*)','g'));
  function closeWord(word,expected){
    if(word[0]!==expected[0]||Math.abs(word.length-expected.length)>1)return false;
    let i=0,j=0,errors=0;
    while(i<word.length&&j<expected.length){
      if(word[i]===expected[j]){i++;j++;continue;}
      if(++errors>1)return false;
      if(word.length>=expected.length)i++;
      if(expected.length>=word.length)j++;
    }
    return errors+(word.length-i)+(expected.length-j)<=1;
  }
  const endings=['complete','completee','completed','completion','finalisee','finalized'];
  for(const mention of mentions){
    if(!endings.some(word=>closeWord(mention[1],word)))return true;
  }
  return false;
}
// Cross-check printed fuel amounts; never replace a printed total with arithmetic.
function invoiceFuelCheckV2874(rows,total){
 var sales=[],rates=[],other=false,missingSale=false,invalid=false;
 rows.forEach(function(row){
  if(row.meta.suggestion||row.suggestionBlock)return;
  var text=row.meta.text,amounts=lineAmounts(row.line);
  var sale=/^(?:vente\s+d['’ ]\s*ess(?:e|ence)?|total\s+(?:carb(?:urant)?s?|essence|diesel|fuel|gasoline))(?=\s*(?:$|[:$€]|\d|(?:cad|cdn)\b))/.test(text);
  if(sale){
   var distinct=Array.from(new Set(amounts.map(value=>Math.round(value*100))));
   if(distinct.length===1)sales.push(distinct[0]/100);
   else if(distinct.length>1)invalid=true;
   else missingSale=true;
   return;
  }
  var rate=text.match(/^(\d{1,4}[,.]\d{1,3})\s*l\s*(?:a|@|x)\s*\$?\s*(\d{1,2}[,.]\d{2,4})\s*(?:\$\s*)?\/\s*l\s*$/);
  if(rate){rates.push(Number(rate[1].replace(',','.'))*Number(rate[2].replace(',','.')));return;}
  if(amounts.length&&!row.meta.rank&&!/^(?:credit|debit|visa|mastercard|interac|achat|paiement|payment|montant paye|pre.?autor|approuve|transaction|ref|regulier|super|diesel|tps|tvq|gst|qst)\b/.test(text)&&!/^(?:tps|tvq|gst|qst)\s+(?:incluse?s?|included)\b/.test(text))other=true;
 });
 sales=Array.from(new Set(sales));
 var fuel=sales.length===1?sales[0]:NaN;
 if(sales.length>1&&sales.some(value=>Math.round(value*100)!==Math.round(sales[0]*100)))invalid=true;
 // The product is only evidence of a disagreement on the fuel line. Multiple
 // fills and unrecognized layouts do not support this arithmetic check.
 if(sales.length===1&&rates.length===1&&Math.abs(Math.round(fuel*100)-Math.round(rates[0]*100))>2)
  return {reason:'fuel-arithmetic',fuel:fuel};
 if(sales.length===1&&Number.isFinite(total)&&!other&&Math.round(total*100)!==Math.round(fuel*100))
  return {reason:'fuel-total',fuel:fuel};
 return {reason:invalid||missingSale&&!Number.isFinite(total)?'fuel-ambiguous':'',fuel:fuel};
}

function restaurantBreakdown(text,physical){
 const values=new Map();
 for(const source of new Set([text,physical].filter(Boolean))){
  const lines=textLines(source);
  let suggested=false;
  for(const [index,line] of lines.entries()){
    const meta=invoiceAmountLabel(line.replace(/\bpourbo\s+ire\b/ig,"pourboire"));
    if(meta.suggestion){suggested=true;continue;}
    if(/^(?:achat|sale|purchase|transaction)\b/.test(meta.text))suggested=false;
    if(suggested||/%|\b(?:no|numero|number|inclus|included|suggestion)\b/.test(meta.text))continue;
    const parts=meta.text.match(/^(sous\s*total|sub\s*total|tps|gst|tvq|qst|pourboire|tip|gratuity)\s*:?\s*(.*)$/);
    if(!parts)continue;
    const value=parts[2]||(lines[index+1]||'');
    const amount=invoiceOnlyAmount(value);
    if(amount.length!==1)continue;
    const label=/^(?:sous|sub)/.test(parts[1])?'Sous-total':/^(tps|gst)$/.test(parts[1])?'TPS':/^(tvq|qst)$/.test(parts[1])?'TVQ':'Pourboire';
    const cents=Math.round(amount[0]*100);
    if(!values.has(label))values.set(label,new Set());
    values.get(label).add(cents);
  }
 }
 return [...values].map(([label,amounts])=>amounts.size===1
   ? label+' '+displayMoney([...amounts][0]/100)+' $'
   : label+' à vérifier');
}
function invoiceReviewDisplayV2874(decision,reading){
 var box=$('[data-inv-detected]',page),details=page.querySelector('[data-inv-review-v2874]');
 if(!details){details=document.createElement('details');details.dataset.invReviewV2874='';var summary=document.createElement('summary');summary.textContent='Vérifier la lecture';details.appendChild(summary);details.appendChild(document.createElement('p'));box.insertAdjacentElement('afterend',details);}
 var labels={'payment':'État de paiement ambigu.','missing':'Total non trouvé.','conflict':'Plusieurs totaux incompatibles.','arithmetic':'Le total ne correspond pas au sous-total et aux taxes.','fuel-total':'Le montant d’essence et le total ne correspondent pas.','fuel-arithmetic':'Le montant d’essence ne correspond pas aux litres et au prix lus.','fuel-ambiguous':'Plusieurs montants d’essence incompatibles.'};
 var messages=[];
 if(Number.isFinite(decision.printed))messages.push('Total lu : '+displayMoney(decision.printed)+' $.');
 if(Number.isFinite(decision.fuel))messages.push('Essence lue : '+displayMoney(decision.fuel)+' $.');
 if(reading&&!decision.reason&&(reading.category==='Restaurant'||/^\s*(?:pourbo\s*ire|tip|gratuity)\b/im.test(reading.text))){const parts=restaurantBreakdown(reading.text,reading.physical);if(parts.length)messages.push(parts.join(' · ')+'.');}
 messages.push(labels[decision.reason]||'Aucune contradiction détectée dans les montants lus.');
 messages.push(decision.reason?'Vérifiez la photo et saisissez le montant exact.':'Comparez toujours avec la photo avant d’enregistrer.');
 details.querySelector('p').textContent=messages.join(' ');details.hidden=false;details.open=false;
}
function invoiceReviewClearV2874(){var details=page&&page.querySelector('[data-inv-review-v2874]');if(details){details.hidden=true;details.querySelector('p').textContent='';}}

function parseAmount(t,layout){return invoiceAmountDecisionV2874(t,layout).amount;}
function joinPrintedTotalCurrency(lines) {
  const joined = [];
  for (let i = 0; i < lines.length; i++) {
    const currencyTotal=lines[i].replace(/^(?:I[O0]TA[LI1]|T[O0]TA[I1])(?=\s+(?:CAD|CDN)\s*\$)/i,'TOTAL');
    const normalized = currencyTotal.replace(/^\s*(TOTAL)\s+CA[B8]\s*\$\s*(?=\d)/i, '$1 CAD $$');
    if (normalized !== lines[i] && invoiceOnlyAmount(normalized.replace(/^TOTAL\s+CAD/i, '')).length === 1) {
      joined.push(normalized);
      continue;
    }
    const label = invoiceAmountLabel(lines[i]).text;
    const next = (lines[i + 1] || '').trim();
    const bare = /^total\s*:?$/.test(label);
    const withCurrency = /^total\s*:?\s*(?:(?:cad|cdn)\s*\$?|\$)\s*:?$/.test(label);
    const currencyLine = /^(?:(?:CAD|CDN)\s*\$?|\$)$/i;
    let end = i;
    if (bare || withCurrency) {
      let j = i + 1;
      while (j < i + 3 && currencyLine.test((lines[j] || '').trim())) j++;
      const hasCurrency = withCurrency || j > i + 1 || /^(?:CAD|CDN|\$)/i.test(next);
      if (hasCurrency && invoiceOnlyAmount(lines[j] || '').length === 1 &&
          !invoiceOnlyAmount(lines[j + 1] || '').length) end = j;
    }
    joined.push(lines.slice(i, end + 1).join(' '));
    i = end;
  }
  return joined;
}
function printedPumpSale(lines) {
  // Scope unit headings to the following grade and stop at payment or taxes.
  var grade=/^(?:regulier|regular|super|premium|supreme|diesel|sans plomb|unleaded)\b/;
  for(var i=0;i<lines.length;i++) {
    if(!/^carburants?\b/.test(lines[i]))continue;
    var section=lines.slice(i,i+9).join(' ').split(/\b(?:total|tps|tvq|visa|credit|achat)\b/)[0];
    if(!/\(\s*l\s*\)/.test(section)||!/(?:\$|prix)\s*\/\s*l\b/.test(section))continue;
    var pos=section.search(/\b(?:regulier|regular|super|premium|supreme|diesel|sans plomb|unleaded)\b/);
    if(pos<0)continue;
    var purchase=section.slice(pos).replace(grade,'').trim().match(/^(\d{1,4}[.,]\d{1,3})\s+(\d{1,2}[.,]\d{2,4})\s+\$?\s*(\d{1,5}[.,]\d{2})(?![\d.,])/);
    if(!purchase)continue;
    var values=purchase.slice(1).map(x=>Number(x.replace(',','.')));
    if(values.every(v=>v>0) && Math.abs(Math.round(values[0]*values[1]*100)-Math.round(values[2]*100))<=2)return true;
  }
  return false;
}
function invoiceApprovedPayment(text, rows) {
  const normal = value => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  const raw = textLines(text).map(normal);
  const lines = Array.from(new Set([...raw, ...rows.map(row=>normal(row.line))]));
  const approved=lines.some(s=>/^\s*[|!]*\s*(?:(?:[o0]?1|\d{2}\s*\/\s*\d{3})\s+)?(?:appr[o0][uvl][uv]ee?|approved)\b/.test(s));
  const purchase=lines.some(s=>/^(?:type\s*:\s*)?(?:achat|purchase)\s*$/.test(s));
  const terminalContext=lines.some(s=>/^term\s*:/.test(s)) && lines.some(s=>/^#?\s*autor\s*:/.test(s));
  if (lines.some(s=>/\b(?:remboursement|refund|cashback|retrait|split|versement)\b/.test(s))) return {cents:null};
  const terminals = new Set(), cards = new Set();
  function inspect(line) {
    const match = /^(mnt|visa|mastercard|interac|debit|credit)\s*:?\s*(.+)$/.exec(line);
    if (!match) return;
    const amount = invoiceOnlyAmount(match[2]);
    if (amount.length === 1 && amount[0] > 0) (match[1] === 'mnt' ? terminals : cards).add(Math.round(amount[0]*100));
  }
  lines.forEach(inspect);
  for(let i=0;i+1<raw.length;i++){
    if (/^(?:mnt|visa|mastercard|interac|debit|credit)\s*:?$/.test(raw[i]) && invoiceOnlyAmount(raw[i+1]).length===1 && !invoiceOnlyAmount(raw[i+2]||'').length)
      inspect(raw[i]+' '+raw[i+1]);
  }
  // A separate card-payment row can verify a complete printed total lost
  // in geometric grouping. Require both amounts to be independently labelled.
  if (!terminals.size || !approved || !purchase && !terminalContext) {
    // Un chiffre après VISA seul n’établit pas un achat. Il peut toutefois
    // contredire un total, même si celui-ci provient de l’autre transcription.
    if(!cards.size)return null;
    return {cents:cards.size===1?[...cards][0]:null,verifyOnly:!(approved&&purchase)};
  }
  const amounts = new Set([...terminals,...cards]);
  if (amounts.size>1 && (approved || purchase)) return {cents:null};
  // Ici le MNT est lié à un terminal approuvé, pas à un numéro de carte.
  return {cents:amounts.size===1 ? [...amounts][0] : null};
}

function invoiceCurrencyGlyph(line){
  // CAD and CDN are currency prefixes. The dollar sign can resemble S on thermal paper.
  return String(line).replace(/\b(CAD|CDN)\s*[sS](?=\s*[0-9]{1,5}\s*[.,]\s*[0-9]{2}\b)/gi,'$1$');
}
function invoiceAmountDecisionV2874(t,layout,geometry=invoiceLayoutRowsV2734(layout)){
  t=textLines(t).map(invoiceCurrencyGlyph).join('\n');
  if(geometry)geometry=geometry.map(invoiceCurrencyGlyph);
  const raw=textLines(t), views=geometry?[geometry,raw]:[raw];
  const paymentText=views.map(v=>v.join('\n')).join('\n');
  const payment=invoiceApprovedPayment(t,(geometry||[]).map(line=>({line})));
  const reads=views.map((lines,i)=>invoiceReadTotalsV2929(lines,!!geometry&&i===0,payment));
  const disagreement=new Set(reads.filter(r=>Number.isFinite(r.printed)).map(r=>Math.round(r.printed*100))).size>1;
  if(disagreement)return {amount:NaN,reason:'conflict'};
  const units=views.flat().map(line=>line.match(/^\s*(\d{1,4}[.,]\d{1,3})\s*l\s*(?:[aà@x])\s*\$?\s*(\d{1,2}[.,]\d{2,4})\s*\/\s*l\s*$/i)).filter(Boolean);
  const fuelCents=new Set(units.map(m=>Math.round(100*Number(m[1].replace(',','.'))*Number(m[2].replace(',','.')))));
  const confirmedPurchase=reads.some(r=>Number.isFinite(r.amount)&&r.amount>0&&
    Number.isFinite(r.printed)&&r.amount===r.printed&&(r.fuel===r.printed||fuelCents.size===1&&fuelCents.has(Math.round(100*r.printed))));
  if(invoicePaymentAmbiguousV2791(paymentText,confirmedPurchase))return {amount:NaN,reason:'payment'};
  const selected=reads.find(r=>r.reason&&r.reason!=='missing')||reads.find(r=>!r.reason)||reads[0];
  return {...selected,confirmedPurchase:confirmedPurchase&&!selected.reason};
}
function restaurantTerminalAmount(rows,labels) {
  const clean=s=>s.replace(/^[|:]+|[|:]+$/g,'').trim();
  const text=rows.map(r=>clean(r.meta.text));
  const starts=text.flatMap((s,i)=>/^(?:achat|purchase|sale)$/.test(s)?[i]:[]);
  if(starts.length>1)return false;
  if(starts.length!==1)return null;
  if(text.some(s=>/\b(?:split|partiel|partial|refund|remboursement|retrait|cashback|versement|declined|refusee?|annulee?|void|solde restant|balance remaining)\b/.test(s)))return false;
  const start=starts[0],slip=rows.slice(start),slipText=text.slice(start);
  const approvals=slipText.filter(s=>/^(?:(?:[0-9]{2,3}|transaction)\s+)?(?:approved|approuvee?)\b/.test(s));
  if(approvals.length>1)return false;
  if(approvals.length!==1)return null;
  const evidence=new Map();
  for(const [i,r] of slip.entries()){
    if(r.meta.suggestion||r.suggestionBlock)continue;
    const raw=clean(r.line.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase());
    const m=raw.match(/^(amount paid|montant paye|montant total|grand total|total (?:paye|paid|final)|amount|montant|pourboire|tip|gratuity|total|otal|t)(?=$|[\s:$\d])\s*:?\s*(.*)$/);
    if(!m)continue;
    const partial=/^(?:t|otal)$/.test(m[1]);
    if(partial&&(!evidence.has('base')||!evidence.has('tip')||!/^\s*[$\d]/.test(m[2])))continue;
    const values=invoiceOnlyAmount(m[2]||clean(slip[i+1]?.line||''));
    if(values.length!==1)return false;
    const key=/^(amount|montant)$/.test(m[1])?'base':/^(pourboire|tip|gratuity)$/.test(m[1])?'tip':'total';
    const cents=Math.round(values[0]*100);
    if(evidence.has(key)&&evidence.get(key)!==cents)return false;
    evidence.set(key,cents);
  }
  const base=evidence.get('base'),tip=evidence.get('tip'),total=evidence.get('total');
  let paid=null;
  if(total>0&&base>0&&tip>=0){if(base+tip!==total)return false;paid=total;}
  if(text[start]==='sale'&&base>0&&tip===undefined&&total===undefined&&
    slipText.some(s=>/\b(?:visa|mastercard|interac|debit)\b/.test(s)))paid=base;
  if(!paid)return evidence.has('tip')?false:null;
  // Vérifier la BASE sur les lignes de l'addition, jamais sur le pourboire
  // suggéré. Le cas des taxes incluses est traité par le contrôle 29.72.
  if(!invoiceTotalConsistentV2790(rows.slice(0,start),base/100))return false;
  const billTotals=new Set();
  for(const label of labels){
    for(const amount of label.amounts){
      const cents=Math.round(amount*100);
      if(label.index>=start||rows[label.index].meta.paid){if(cents!==paid)return false;continue;}
      if(cents<=0||cents>paid)return false;
      billTotals.add(cents);
    }
  }
  if(billTotals.size>1||billTotals.size&&!billTotals.has(base))return false;
  return paid;
}
function invoiceReadTotalsV2929(lines,physical,payment){
  // Accept a missing OCR space only for a leading known TOTAL label followed
  // immediately by a complete decimal amount, never for arbitrary identifiers.
  var joined=joinPrintedTotalCurrency(lines),sourceRows=physical?joined.map(function(line){return {line:line,noAdjacent:true}}):invoiceColumnRowsV2734(joined),rows=[],suggestionBlock=false,labels=[];
  sourceRows.forEach(function(sourceRow){
    var line=invoiceSpacedTotalV2790(sourceRow.line).replace(/^(T[O0]TA[LI]|TOTAL(?:\s+(?:PAY[EÉ]|PAID|TTC))?|GRAND\s+TOTAL)(?=\d{1,5}\s*[,.]\s*\d{2}(?:\s|\$|$))/i,'$1 ');
    if(physical)line=line.replace(/^(?:T0TAL|TOTAI)(?=\s*(?:$|[:$]|\d|PAY[EÉ]\b|PAID\b|TTC\b))/i,'TOTAL');
    line=line.replace(/^TOTAL\s+(?:[ÀA]\s+PAYER|D[UÛ]|DUE)(?=\s*(?:$|[:$]|\d|(?:CAD|CDN)\b))/i,'TOTAL')
      .replace(/^TOTAL\s*\((CAD|CDN)\)(?=\s*(?:$|[:$]|\d))/i,'TOTAL $1');
    var meta=invoiceAmountLabel(line);
    if(meta.rank&&!invoicePurchaseTotalRankV2745(meta.text)&&!/^(?:(?:total(?:\s+(?:paye|paid|regle|ttc|final|general|tax(?:es?)?\s+(?:comprises?|inclus\w*|included)))?)|(?:grand|final)\s+total|(?:montant\s+(?:total|paye|a\s+payer|du)|net\s+a\s+payer|solde\s+a\s+payer|amount\s+(?:due|paid)|paid\s+(?:amount|total)|balance\s+due|a\s+payer))(?=\s*(?:$|[:$€]|\d|(?:cad|cdn)\b))/.test(meta.text))meta.rank=0;
    if(meta.suggestion)suggestionBlock=true;
    else if(/^(?:achat|purchase|sale)[|:]*$/.test(meta.text))suggestionBlock=false;
    else if(/^(?:visa|mastercard|transaction|paiement\s+(?:effectue|confirme)|payment\s+(?:confirmed|completed|approved))\b/.test(meta.text))suggestionBlock=false;
    var blocked=meta.excluded||meta.suggestion||suggestionBlock||/\b(?:carte|card|pan|reference|ref|autorisation|authorization)\b|[*•]{2,}|\bx{2,}\d/i.test(line);
    rows.push({line:line,meta:meta,blocked:blocked,suggestionBlock:suggestionBlock,noAdjacent:sourceRow.noAdjacent});
  });
  // A separate tax/tip/subtotal label owns its following amount. If none
  // follows, the preceding amount is ambiguous and cannot supply TOTAL.
  rows.forEach(function(row,index){if(row.meta.excluded&&!lineAmounts(row.line).length){var next=rows[index+1],previous=rows[index-1];if(next&&!next.meta.rank&&invoiceOnlyAmount(next.line).length)next.blocked=true;else if(previous&&!previous.meta.rank&&invoiceOnlyAmount(previous.line).length)previous.blocked=true}});
  rows.forEach(function(row,index){
    if(row.blocked||!row.meta.rank)return;
    if(/\b(?:solde|balance\s+due|amount\s+due)\b/.test(row.meta.text)&&lineAmounts(row.line).length===1&&lineAmounts(row.line)[0]===0)return;
    const tokens=invoiceAmountTokens(row.line);
    // A partial number such as "TOTAL 1 27,00" is not proof of a $27 sale.
    // Credit notes and trailing minus signs must never become positive expenses.
    if(tokens.some(token=>/\d\s*\$?\s*$/.test(row.line.slice(0,token.start))||
       /^\s*\$?\s*(?:[−–—-]|CR\b|\d)/i.test(row.line.slice(token.end)))){
      labels.push({rank:row.meta.rank,amounts:[],damaged:true,index:index});return;
    }
    var amounts=tokens.map(token=>token.value);
    if(!amounts.length&&!row.noAdjacent&&!/\d/.test(row.line)){
      [index-1,index+1].forEach(function(adjacent){var neighbor=rows[adjacent];if(neighbor&&!neighbor.blocked&&!neighbor.meta.rank)amounts=amounts.concat(invoiceOnlyAmount(neighbor.line)||[])});
    }
    labels.push({rank:row.meta.rank,amounts:amounts,index:index});
  });
  if(labels.some(label=>label.damaged))return {amount:NaN,printed:NaN,fuel:null,reason:'conflict'};
  var priority=0;labels.forEach(function(label){if(label.rank>priority)priority=label.rank});
  // Le paiement est vérifié sur les deux transcriptions indépendamment du rang des libellés.
  const printed=new Set();
  let incomplete=false;
  for(const label of labels.filter(label=>label.rank>=Math.min(2,priority))){
    if(!label.amounts.length&&label.rank===priority) incomplete=true;
    for(const amount of label.amounts) printed.add(Math.round(amount*100));
  }
  const terminal=restaurantTerminalAmount(rows,labels);
  if(terminal===false)return {amount:NaN,printed:NaN,fuel:null,reason:'arithmetic'};
  if(terminal!==null&&payment&&payment.cents!==terminal)return {amount:NaN,printed:NaN,fuel:null,reason:'conflict'};
  if(terminal!==null){
    return {amount:terminal/100,printed:terminal/100,fuel:null,reason:''};
  }
  const single=printed.size===1 ? [...printed][0] : null;
  const conflict=printed.size>1 || payment && (payment.cents===null || single!==null && single!==payment.cents);
  const cents=single===null && payment && !payment.verifyOnly ? payment.cents : single;
  const chosen=cents===null ? NaN : cents/100;
  const fuel=invoiceFuelCheckV2874(rows,chosen);
  const reason=conflict ? 'conflict' : !Number.isFinite(chosen) || incomplete && !payment ? 'missing' :
    !invoiceTotalConsistentV2790(rows,chosen) ? 'arithmetic' : fuel.reason;
  return {amount:reason?NaN:chosen,printed:chosen,fuel:fuel.fuel,reason:reason};
}
function invoiceValidDateV2791(value){
  if(!/^20\d{2}-\d{2}-\d{2}$/.test(String(value||'')))return false;
  var parts=value.split('-').map(Number),date=new Date(Date.UTC(parts[0],parts[1]-1,parts[2]));
  return date.getUTCFullYear()===parts[0]&&date.getUTCMonth()===parts[1]-1&&date.getUTCDate()===parts[2];
}
function parseDate(t,physical,evidence){
  const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[‐‑‒–—−]/g,'-');
  const negative=/\b(?:sejour|stay|arrivee?|arrival|depart|departure|check[ -]?(?:in|out)|reservation|booking|nuitee?|imprim\w*|impression|print\w*|reprint|livraison|delivery|echeance|due|expir\w*|expiry|exp|valide|valid\s+(?:thru|until)|carte|card|reference|ref|telephone|phone)\b/;
  const explicit=/\b(?:transaction|factur(?:e|ation)|achat|purchase|invoice|emission|emise?|issued?|sale|vente)\b/;
  const numberField=/\b(?:no|n[o°º]|numero|number|id|ref)\.?\s+(?:de\s+)?(?:facture|invoice|commande|transaction|autorisation)\s*[:#.-]?\s*$|\b(?:invoice|order|transaction)\s*(?:number|no\.?|#|id)\s*[:#.-]?\s*$/;
  const idLabel=/(?:\b(?:id|no|num(?:ero)?|number|ref)\b|[#№])\s*[:.-]?\s*$/;
  const digits='[0-9oil]{1,2}',year='2[0o][0-9oil]{2}';
  const month='(?:jan(?:v(?:ier)?|uary)?|fev(?:r(?:ier)?)?|feb(?:ruary)?|mar(?:s|ch)?|avr(?:il)?|apr(?:il)?|mai|may|juin|jun(?:e)?|juil(?:l(?:et)?)?|jul(?:y)?|aou(?:t)?|aug(?:ust)?|sep(?:t(?:embre|ember)?)?|oct(?:obre|ober)?|nov(?:embre|ember)?|dec(?:embre|ember)?)';
  const sep='(?:\\s*[-./]\\s*|\\s+)',namedSep='\\.?'+sep;
  const pattern='\\b(?:'+year+sep+'(?:'+digits+'|'+month+')'+namedSep+digits+'|'+digits+sep+'(?:'+digits+'|'+month+')'+namedSep+year+'|'+month+namedSep+digits+'(?:,\\s*|'+sep+')'+year+')\\b';
  const clock=/^(?:t|a\s+|at\s+)?(?:[01]?\d|2[0-3])\s*[:h]\s*[0-5]\d(?:\s*:\s*[0-5]\d)?(?:\s*[ap]m)?\b/i;
  function decode(token){
    let p=token.match(/[a-z0-9]+/g);if(!p||p.length!==3)return '';
    p=p.map(v=>/^[\doil]+$/.test(v)?v.replace(/o/g,'0').replace(/[il]/g,'1'):v);
    if(/^\d{4}$/.test(p[0])&&/^[a-z]/.test(p[1]))p=[p[2],p[1],p[0]];
    return invoiceReadDateTokenV2929(p.join(p.some(v=>/^[a-z]/.test(v))?' ':'-'));
  }
  const found=[],denied=new Set();
  const shortNamed=new RegExp('^(date(?: (?:de |de la )?(?:transaction|facture|achat))?|transaction|achat|invoice date)\\s*:?\\s*(\\d{1,2})'+sep+'('+month+')'+namedSep+'(\\d{2})(?=\\s|$)','i');
  function scan(input){
    const ls=input.map(norm);
    const paymentStart=ls.findIndex(s=>/^(?:achat|sale|purchase)[\s|:]*$/.test(s));
    const receiptApproved=paymentStart>=0&&ls.slice(paymentStart).some(s=>/\b(?:approved|approuvee?)\b/.test(s));
    ls.forEach((line,i)=>{
      if(receiptApproved&&i>=paymentStart){
        const short=/^(?:date\s*:\s*)?(\d{1,2})\/(\d{1,2})\/(\d{2})\s*(?:[,;|]\s*)?(.*)$/.exec(line);
        if(short&&(+short[1]>12)!==(+short[2]>12)&&clock.test(short[4]||ls[i+1]||'')){
          const [month,day]=+short[1]>12?[short[2],short[1]]:[short[1],short[2]];
          const value='20'+short[3]+'-'+month.padStart(2,'0')+'-'+day.padStart(2,'0');
          if(invoiceValidDateV2791(value))found.push({rank:3,value,labelled:true});
        }
      }
      // Some printers leave no gap between a full ISO date and the HH:MM clock.
      const clean=line.replace(/^(date(?: (?:de |de la )?(?:transaction|facture|achat))?\s*:?\s*)(20\d{2})(\d{2})(\d{2})(?=\s|$)/,'$1$2-$3-$4')
        .replace(shortNamed,'$1 $2 $3 20$4')
        .replace(/\b(20\d{2}-\d{2}-\d{2})t(?=(?:[01]\d|2[0-3]):[0-5]\d)/g,'$1 ');
      const l=clean.replace(/\b(20\d{2}-\d{2}-\d{2})n(?=(?:[01]\d|2[0-3]):\s*[0-5]\d)/g,'$1 ').replace(/\b(20[0-9oil]{2}[-/]\d{1,2}[-/]\d{2})(?=(?:[01]\d|2[0-3]):[0-5]\d)/g,'$1 ');
      const re=new RegExp(pattern,'g');let m;
      while((m=re.exec(l))){
        const before=l.slice(0,m.index).trim(),after=l.slice(re.lastIndex).trim();
        const prev=ls[i-1]||'',shortLabel=prev.length<75&&!/\d{2}/.test(prev);
        const pos=explicit.test(before),prior=shortLabel&&explicit.test(prev);
        const value=decode(m[0]);
        if(!value)continue;
        if(negative.test(l)||numberField.test(before)||idLabel.test(before)||!pos&&shortLabel&&(negative.test(prev)||numberField.test(prev)||idLabel.test(prev))){if(value)denied.add(value);continue;}
        // Pas de réparation O/I/l en dehors du token. Un identifiant ou une
        // date noyée dans une description n’est pas une date d’entête.
        const bare=/^[\s:|.-]*$/.test(before), generic=/^(?:date(?:\s*[/&-]\s*(?:time|heure))?)\s*[:.-]?$/.test(before);
        const nextClock=(after.replace(/^[,;|]\s*/,'')||ls[i+1]||'').replace(/^o(?=\d\s*:)/,'0');
        const timed=clock.test(nextClock);
        const header=(bare||generic)&&(i<14||receiptApproved&&timed)&&(timed||!after);
        const labelled=pos||bare&&prior;
        const rank=labelled||header&&timed?3:generic||bare&&/^date\s*:?$/.test(prev)?2:header?1:0;
        if(rank)found.push({rank,value,labelled});
      }
    });
  }
  scan(textLines(t));if(physical)scan(physical);
  const candidates=found.filter(f=>f.labelled||!denied.has(f.value));
  const rank=candidates.reduce((best,f)=>Math.max(best,f.rank),0);
  const best=new Set(candidates.filter(f=>f.rank===rank).map(f=>f.value));
  if(evidence)evidence.conflict=best.size>1;
  return best.size===1?[...best][0]:'';
}
// Décodage d’un seul candidat contextualisé, avec validation du calendrier UTC.
function invoiceReadDateTokenV2929(t){
  var dates=new Set(),ambiguous=[],invalid=false,months={jan:1,fev:2,feb:2,mar:3,avr:4,apr:4,mai:5,may:5,juin:6,jun:6,juil:7,jul:7,aou:8,aug:8,sep:9,oct:10,nov:11,dec:12};
  function value(y,m,d){return y+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0');}
  function add(y,m,d){var v=value(y,m,d);if(invoiceValidDateV2791(v))dates.add(v);else invalid=true;}
  textLines(t).forEach(function(line){
    var text=line.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    if(/\b(?:imprime|impression|printed|printing|livraison|delivery|echeance|due\s+date|expiration)\b/.test(text))return;
    text=text.replace(/\b(20\d{2})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(\d{1,2})\b/g,function(all,y,m,d){add(+y,+m,+d);return ' ';});
    text=text.replace(/\b(\d{1,2})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(20\d{2})\b/g,function(all,a,b,y){a=+a;b=+b;if(a<=12&&b>12)add(+y,a,b);else if(a>12&&b<=12)add(+y,b,a);else if(a===b)add(+y,a,b);else if(a>=1&&b>=1&&a<=12&&b<=12)ambiguous.push([value(+y,a,b),value(+y,b,a)]);else invalid=true;return ' ';});
    var named=/\b(?:(\d{1,2})\s+([a-z]+)\.?\s+(20\d{2})|([a-z]+)\.?\s+(\d{1,2}),?\s+(20\d{2}))\b/g,m;
    while((m=named.exec(text))){var word=m[2]||m[4],month=months[word]||months[word.slice(0,4)]||months[word.slice(0,3)];if(month)add(+(m[3]||m[6]),month,+(m[1]||m[5]));}
  });
  if(invalid||dates.size!==1)return '';
  var chosen=[...dates][0];return ambiguous.every(pair=>pair.includes(chosen))?chosen:'';
}

function receiptMerchant(reading){
  const fallback=merchant(reading.text);
  if(!reading.physical || reading.category!=='Restaurant')return fallback;
  const header=textLines(reading.physical).slice(0,15);
  const address=header.findIndex(line=>/^\d{1,6}[a-z]?[, ]+.*\b(?:rue|chemin|avenue|boulevard|boul|route|rang|street|road|avenue|drive)\b/i.test(line));
  if(address<1)return fallback;
  const normalized=value=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z]/gi,'').toLowerCase();
  const city=header[address+1]||'';
  const cityOnly=normalized(city.split(/[,;]|\b(?:QC|Québec|Quebec)\b/i)[0]);
  if(fallback && normalized(fallback)!==normalized(city) && normalized(fallback)!==cityOnly)return fallback;
  const candidates=header.slice(Math.max(0,address-2),address).reverse();
  for(const candidate of candidates){
    if(!/^[\p{L}][\p{L}\p{M}\d &'’.-]{2,70}$/u.test(candidate)||/\d{4}/.test(candidate))continue;
    const name=merchant(candidate);
    if(name && normalized(name)!==cityOnly)return name;
  }
  return '';
}
function merchant(t){
  const rows=textLines(t).slice(0,18).map(l=>l.trim().replace(/^[^\p{L}\p{N}]+/u,'').replace(/^[A-Z]\)\s+(?=[A-Z][a-z])/,'').replace(/[|;:\s]+$/,''));
  const stop=rows.findIndex(l=>/^(?:APP(?:\s*:|$)|AID(?:\s*:|$)|TID(?:\s*:|$)|achat$|purchase$|sale$|transaction approuv)/i.test(l));
  const headerRows=stop<0?rows:rows.slice(0,stop);
  const bad=/^(?:airbag|srs|steering|volant|bienvenue|welcome|merci|thank|total|sous[- ]?total|tps|tvq|taxe|date|facture|re[çc]u|receipt|station|pompe|tel|tél|www\.|http|visa|mastercard|débit|debit|bronze|generic|num[eé]ro\b|(?:no|n[°º])\s*(?:de\s+)?facture|invoice\s+(?:no|number)|employ[ée]|copie du client)/i;
  let name=(headerRows.find(l=>/[A-Za-zÀ-ÿ]{3}/.test(l)&&!bad.test(l)&&!/^\d/.test(l)&&!(/\b(QC|Québec|Quebec)\b/i.test(l)&&/\d/.test(l))&&!/\b(?:blvd|boulevard|rue|street|route|autoroute)\b/i.test(l))||'').slice(0,80);
  const header=/^([A-Z]{1,2})\s+([A-ZÀ-Ü][a-zà-ü]+\s+[A-ZÀ-Ü][a-zà-ü]+)$/.exec(name);
  if(header){
    const norm=v=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z]/g,'');
    const words=header[2].split(/\s+/).map(norm);
    const same=(a,b)=>a.length===b.length&&Array.from(a).filter((v,i)=>v!==b[i]).length<=1;
    const corroborated=textLines(t).slice(1).some(l=>{
      const parts=l.replace(/^\W+|\s*#.*$/g,'').split(/\s+/).map(norm);
      return parts.length>=2&&same(words[0],parts[0])&&words[1]===parts[1];
    });
    if(corroborated)name=header[2];
  }
  return name.replace(/^(resto[- ]bar\s+)l\s+([aeiouyhàéè])/i,"$1L’$2");
}
// V27.41 classification only: printed room-number forms do not prove lodging.
// V27.42: classify purchased items/services; payment, pump and tax lines are not purchases.
function invoiceCategoryTextV2741(t){return String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/œ/g,'oe').replace(/\b0(eufs?)(?=avec|\b)/g,'o$1').replace(/\bcham(?:be|8re|rn?bre)\b/g,'chambre').replace(/\bh0tel\b/g,'hotel').replace(/\b(?:rest0rant|restauramt)\b/g,'restaurant').replace(/\brest0\b/g,'resto').replace(/\bbistr0\b/g,'bistro').replace(/\bpourb(?:[o0][i1l]re|otre)\b/g,'pourboire').replace(/(\d)([a-z])/g,'$1 $2').replace(/\s+/g,' ').trim()}
function invoiceRoomNumberV2741(line){var l=invoiceCategoryTextV2741(line);return /\b(?:n[o0°º]\s*(?:de\s*)?chambre|numero\s*(?:de\s*)?chambre|room\s*(?:number|no)|chambre\s*(?:n[o0]|numero))\b/.test(l)||/^(?:chambre|room)\s*[:#]?\s*(?:[a-z]?\d{1,5}[a-z]?|[_-]+)\s*$/.test(l)}
function invoiceMealV2741(line){var l=invoiceCategoryTextV2741(line);return !/\b(?:cafetieres?|machines?|moulin|coupe[- ]?oeufs?|grille[- ]?pain|outils?|quincaillerie)\b/.test(l)&&/\b(?:club\s*(?:cesar|caesar|sandwich)|[0-9]*\s*[o0]eufs?(?:\s*avec)?|omelettes?|dejeuner|breakfast|salades?|sandwich(?:es|s)?|coffee|tea|eggs?|pancakes?|waffles?|soups?|salads?|chicken|fries|meals?|burgers?|pizza|poutine|soupes?|steak|poulet|frites|repas|cafe|espresso|cappuccino|benedictines?|crepes?|gaufres?|paninis?|tacos?|burritos?|sushis?|spaghetti|lasagnes?|grillades?|croque[- ]monsieur|hot[- ]dogs?|fish[ -]and[ -]chips|boissons?|bieres?|chips|muffins?|biscuits?|croissants?|wraps?|jambon|bacon|menu\s*(?:du\s*jour|midi))\b/.test(l)}
function invoicePurchaseTextV2742(line){return invoiceCategoryTextV2741(String(line||'').replace(/\bra[t7]che[t7]s?\b/gi,'ratchet').replace(/\bd[i1][e3]se[l1]\b/gi,'diesel').replace(/\bregu[l1i][i1l]er\b/gi,'regulier')).replace(/\bv[e3]nte\s*d\s*['’]?\s*e[s5][s5](?:e|ence)?\b/g,'vente essence')}
function invoiceAdministrativeV2742(line){var l=invoicePurchaseTextV2742(line);return /^(?:n[o0]\s+(?:stan|trans|facture|tps|tvq|chambre)|numero\s+(?:de\s+)?(?:transaction|facture|chambre)|tps|tvq|gst|qst|taxe?s?|total|sous[- ]?total|subtotal|montant\s+(?:total|paye|recu)|solde|visa|mastercard|amex|interac|debit|credit|type\s+de\s+carte|carte|card|pre[- ]?autor|autorisation|approuvee?|approved|reference|ref|aci\/iso|tel(?:ephone)?|fax|courriel|email|www|https?|date|heure|time|merci|thank|copie|copy|conserver|important|pourboire|tip|gratuity|exemple|example|economies?|savings?|rabais|remises?|discount|coupon|distrib(?:uteur)?|distr|trans(?:action)?)\b/.test(l)||/^pompe\s*(?:[#:]*\s*)?(?:n(?:o|umero)\s*)?\d+(?:\s|$)/.test(l)||/^20\d{2}[\/-]\d{1,2}[\/-]\d{1,2}\b/.test(l)||/^[\d ()+.-]{7,}$/.test(l)&&!invoiceOnlyAmount(line).length}
function invoiceFuelV2742(line){var l=invoicePurchaseTextV2742(line);return !/\b(?:essence\s+(?:de\s+)?vanille|extrait|parfum|nettoyant|additif|antigel|bidon|pompe\s+(?:a|electrique)|super\s*(?:sandwich|burger|combo|dejeuner))\b/.test(l)&&/\b(?:essence|carburants?|diesel|gazole|gas[ -]?oil|petrol|fuel|gasoline|unleaded|sans\s*plomb|vente\s+essence)\b/.test(l)}
function invoiceToolsV2742(line,hardware){var l=invoicePurchaseTextV2742(line);return !/\b(?:abonnement|internet|television|telephone|virement|transfert|transfer|fil\s+(?:de\s+)?(?:transaction|discussion|dossier)|service\s+(?:de\s+)?cable)\b/.test(l)&&(/\b(?:outils?|perceuses?|quincaillerie|douilles?|sockets?|meuleuses?|scies?|ratchets?|cliquets?|tournevis|pinces?|cles?\s+(?:a\s+cliquet|a\s+molette|allen|hexagonales?)|fils?|wires?|cables?\s*(?:electriques?|coaxiaux?|reseau|usb)?|pompe\s+electrique|multimetres?|sertisseuses?|denudeurs?|marteaux?|visseuses?|boulonneuses?|clef?s? dynamometriques?|forets?|meches?|lames? de scie|niveaux? laser|soudeuses?|etaux|ponceuses?|sanders?|drills?|wrenches?|hammers?)\b/.test(l)||hardware&&/\b(?:cafetieres?|machines?\s+(?:a\s+)?cafe)\b/.test(l))}
function invoiceCategoryEvidenceV2741(t){
  var lines=textLines(t),normal=lines.map(invoicePurchaseTextV2742),text=normal.join('\n');
  let inOffer=false;
  const offers=normal.map(l=>{
    if(/^(?:sous[- ]?total|subtotal|total|articles?\s+(?:achetes|vendus)|purchased\s+items|detail\s+des\s+achats)\b/.test(l))inOffer=false;
    if(/\b(?:suggest\w*|sugger\w*|recommand\w*|recommend\w*|propos\w*|try\s+our|essayez|special\s+offer|offre\s+speciale|prochaine\s+visite|next\s+visit)\b/.test(l))inOffer=true;
    return inOffer;
  });
  var purchased=function(i){return !offers[i]&&!invoiceAdministrativeV2742(lines[i])&&!/\b(?:inclus\w*|included|gratuit\w*|free|coupon|rabais|discount|promotion|promotional|prochaine\s+visite|next\s+visit)\b/.test(normal[i])};
  var charged=function(i){return purchased(i)&&(lineAmounts(lines[i]).some(function(n){return n>0})||(i+1<lines.length&&invoiceOnlyAmount(lines[i+1]).some(function(n){return n>0})))};
  var lodging=normal.some(function(l,i){return !invoiceRoomNumberV2741(l)&&!/\b(?:restaurant|dining|check[ -]?(?:in|out)|depart|arrivee|reservation)\b/.test(l)&&!/\b(?:room\s*service|service\s*(?:aux?|de)\s*chambres?|chambre\s*(?:a\s*air|froide))\b/.test(l)&&/\b(?:chambre|nuits?|nuitees?|sejour|hebergement|room|nights?|accommodation|lodging)\b/.test(l)&&charged(i)});
  var mealItem=lines.find(function(l,i){return invoiceMealV2741(normal[i])&&charged(i)});
  var fuel=normal.some(function(l,i){var total=invoiceAmountLabel(lines[i]);return invoiceFuelV2742(l)&&charged(i)||!offers[i]&&total.rank===1&&!total.excluded&&!total.suggestion&&(lineAmounts(lines[i]).some(function(n){return n>0})||i+1<lines.length&&invoiceOnlyAmount(lines[i+1]).some(function(n){return n>0}))});
  // A volume and a per-litre price prove a fuel purchase even when the pump
  // prints REGULIER/SUPER on its own line or ML Kit separates price columns.
  var volume=normal.some(function(l,i){return purchased(i)&&/(?:\d\s*(?:l\b|litres?\b|liters?\b)|^(?:litres?|liters?)\s*[:=]?\s*\d+(?:[.,]\d+)?(?:\s|$))/.test(l)});
  var litrePrice=normal.some(function(l,i){return purchased(i)&&/(?:\$\s*\d+[.,]\d{2,3}\s*\/\s*(?:l\b|litres?\b)|\d+[.,]\d{2,3}\s*\$?\s*\/\s*(?:l\b|litres?\b)|(?:prix|price)\s*(?:par\s*)?(?:litre|liter)\b|(?:prix|price)\s*\/\s*(?:l\b|litres?\b|liters?\b)\s*[:=]?\s*\$?\s*\d+[.,]\d{2,3})/.test(l)});
  var fuelGrade=normal.some(function(l,i){return purchased(i)&&(/^(?:regulier|regular|super|premium|supreme|diesel|sans\s*plomb|unleaded|v[- ]?power)\b/.test(l)||invoiceFuelV2742(l))});
  // A billed volume and unit price on the same line corroborate fuel if their
  // product agrees with the printed extension. A merchant name alone never suffices.
  const metered=normal.some(function(line,i){
    if(!purchased(i))return false;
    const match=line.match(/^(\d{1,4}[.,]\d{1,3})\s*(?:l|litres?|liters?)\s*(?:@|a|x)\s*\$?\s*(\d{1,2}[.,]\d{2,4})\s*\$?\s*\/\s*(?:l|litres?|liters?)\s+\$?\s*(\d{1,5}[.,]\d{2})\s*\$?$/);
    if(!match)return false;
    const [litres,rate,amount]=match.slice(1).map(numberMoney);
    return amount>0&&Math.abs(Math.round(litres*rate*100)-Math.round(amount*100))<=2;
  });
  fuel=fuel||metered||fuelGrade&&volume&&litrePrice||printedPumpSale(normal.map((l,i)=>offers[i]?'':l));
  if (!fuel) {
    // Recover a pump table when the grade or currency glyph is imperfect.
    // The signed receipt's final amount must corroborate the printed line.
    const pumpHeaders = normal.findIndex(line =>
      /\(\s*l\s*\)/.test(line) && /\(\s*[$s8]\s*\/\s*l\s*\)/.test(line));
    if (pumpHeaders >= 0) {
      const nearby = normal.slice(pumpHeaders + 1, pumpHeaders + 5).filter((_,k)=>purchased(pumpHeaders+1+k));
      const grade = nearby.find(line => /^(?:regul[iel1]{1,3}r|regular|diesel|premium|supreme|sans plomb)\s+\d/.test(line));
      const printed = grade?.match(/\s\d{1,4}[.,]\d{2,3}\s+\d{1,2}[.,]\d{2,4}\s+[$]?\s*(\d{1,5}[.,]\d{2})\s*$/);
      if (printed) {
        const amount = invoiceAmountDecisionV2874(t,null).amount;
        fuel = Number.isFinite(amount) && amount > 0 && amount === numberMoney(printed[1]);
      }
    }
  }
  var automotiveMerchant=/\bcanadian\s+tire\b/.test(text);
  var repair=normal.some(function(l,i){return /\b(?:reparations?|vidanges?|pneus?|mecanique|alignement|freins?|oil\s+change|brake\s+(?:pads?|service|repair)|wheel\s+alignment|tire\s+(?:repair|rotation|installation)|vehicle\s+repair|chambre\s+a\s*air|main\s*d['’ ]?oeuvre)\b/.test(l)&&!invoiceToolsV2742(l)&&charged(i)||charged(i)&&(automotiveMerchant&&/\b020[- ]?0530[- ]?0\b/.test(l)||/\b(?:ampoules?|bulbs?|essuie[- ]?glaces?|wiper|filtres?\s+a\s+huile|oil\s+filter)\b/.test(l)&&/\b(?:motomaster|automobile|vehicule|automotive|3157\s*a)\b/.test(l))});
  var hardware=normal.some(function(l,i){return !invoiceAdministrativeV2742(lines[i])&&/\b(?:quincaillerie|materiel|equipements?)\b/.test(l)});
  var tools=normal.some(function(l,i){return invoiceToolsV2742(l,hardware)&&charged(i)});
  var service=/\b(?:addition|serveur|serveuse|servi|served)\b|\btable\s*[#:]*\s*\d/.test(text),tip=/\b(?:pourboire|gratuity|tips?)\b/.test(text);
  // ML Kit can return the entire price column after the labels. A meal name
  // plus its restaurant bill/table context remains evidence without inventing
  // a label/price pairing or changing the protected amount parser.
  var mealService=/\baddition\s*[#:]*\s*\d|\btable\s*[#:]*\s*\d/.test(text);
  if(!mealItem&&mealService)mealItem=lines.find(function(l,i){return purchased(i)&&invoiceMealV2741(normal[i])});
  var groceryMerchant=normal.slice(0,5).some(function(l){return /\b(?:iga|metro|provigo|maxi|super\s*c|walmart|costco|loblaws|sobeys|freshco|giant\s*tiger|tigre\s*geant|epicerie|supermarche|supermarket|grocery)\b/.test(l)});
  var groceryItems=normal.filter(function(l,i){return purchased(i)&&/\b(?:lait|fromage|beurre|yogourt|yogurt|pates|riz|cereales?|farine|bananes?|legumes?|viande\s+hachee|jus\s+(?:d|de)\s|cafe\s+(?:moulu|en\s+grains)|huile\s+(?:d\s*olive|vegetale|de\s+canola)|pommes?\s+de\s+terre)\b/.test(l)}).length;
  var grocery=groceryMerchant||groceryItems>=2;
  function motsPour(re){var out=[];for(var i=0;i<normal.length&&out.length<3;i++){var m=normal[i].match(re);if(m&&out.indexOf(m[0])<0)out.push(m[0])}return out}
  var motsCles={'Essence':motsPour(/\b(?:essence|carburants?|diesel|litres?)\b/),'Outils':motsPour(/\b(?:outils?|perceuses?|quincaillerie|douilles?|scies?|marteaux?)\b/),'Hébergement':motsPour(/\b(?:chambre|nuits?|sejour|hebergement|hotel)\b/),'Réparation véhicule':motsPour(/\b(?:reparations?|vidanges?|pneus?|freins?|mecanique)\b/),'Restaurant':motsPour(/\b(?:pourboire|table|addition|serveur|serveuse)\b/),'Nourriture':motsPour(/\b(?:iga|metro|provigo|maxi|walmart|costco|epicerie|lait|fromage|beurre|yogourt)\b/)};
  return {lines:lines,normal:normal,text:text,lodging:lodging,fuel:fuel,repair:repair,tools:tools,meal:!!mealItem,mealItem:mealItem,grocery:grocery,service:service,tip:tip,motsCles:motsCles};
}
function desc(t){
  var ls=textLines(t),bad=/total|sous[- ]?total|tps|tvq|taxe|merci|date|facture|reçu|receipt|visa|mastercard|débit|debit|\$|\b20\d{2}[\/-]\d{1,2}[\/-]\d{1,2}\b/i;
  if(infer(t)==='Restaurant'){var item=invoiceCategoryEvidenceV2741(t).mealItem;if(item){var amount=invoiceAmountTokens(item)[0];return (amount?item.slice(0,amount.start):item).replace(/[\s$]+$/g,'').slice(0,100)}}
  return String(ls.find(function(l){return !invoiceRoomNumberV2741(l)&&!bad.test(l)&&l.length>3&&l.length<80&&/essence|carburant|pompe|litres?|outil|perceuse|quincaillerie|hébergement|hotel|hôtel|chambre|réparation|garage|pneu|huile|mécanique/i.test(l)})||'').slice(0,100);
}
function infer(t){
  var evidence=invoiceCategoryEvidenceV2741(t),text=evidence.text;
  const categories=[evidence.lodging,evidence.fuel,evidence.repair,evidence.tools,evidence.meal];
  if(categories.filter(Boolean).length>1){
    // Coffee or a snack can be incidental to a clearly itemized work purchase.
    // Compare printed item prices only. Never derive or change the paid total here.
    if(categories.filter(Boolean).length!==2||!evidence.meal||!(evidence.fuel||evidence.tools))return '';
    let meals=0,main=0,unpriced=false;
    for(let i=0;i<evidence.lines.length;i++){
      const line=evidence.lines[i],normalized=evidence.normal[i];
      if(invoiceAdministrativeV2742(line)||/\b(?:inclus\w*|included|free|coupon|rabais|discount|offre|offer)\b/.test(normalized))continue;
      const values=lineAmounts(line);
      const cents=values.length ? Math.round(values[values.length-1]*100) : 0;
      if(invoiceMealV2741(normalized)){
        if(cents>0)meals+=cents;
        else unpriced=true;
      }else if(evidence.tools&&invoiceToolsV2742(normalized,false)||evidence.fuel&&
          (invoiceFuelV2742(normalized)||/\d\s*l\s*[@ax].*\/\s*l\s+\$?\s*\d+[.,]\d{2}\s*\$?$/.test(normalized))){
        // A fuel extension can be repeated on the following fuel-sale line.
        main=Math.max(main,cents);
      }
    }
    if(unpriced||!meals||main<4*meals)return '';
  }
  if(evidence.lodging)return'Hébergement';
  if(evidence.fuel)return'Essence';
  if(evidence.repair)return'Réparation véhicule';
  if(evidence.tools)return'Outils';
  if(evidence.grocery&&!evidence.service&&!evidence.tip)return'Nourriture';
  if(evidence.meal)return'Restaurant';
  const namedRestaurant=evidence.normal.slice(0,5).some(l=>/^(?:restaurant|resto[\s-]+bar|bistro|pizzeria)\s+[a-z]/.test(l));
  if(namedRestaurant&&evidence.normal.some(l=>/^(?:achat|purchase|sale)$/.test(l))&&
    evidence.normal.some(l=>/^(?:transaction\s+)?(?:approuvee?|approved)\b/.test(l))&&
    evidence.normal.some(l=>/^(?:pourboire|tip|gratuity)\b/.test(l)&&!invoiceAmountLabel(l).suggestion))return'Restaurant';
  // L’enseigne, le numéro de table et le guide de pourboire ne sont pas des articles.
  return'';
}
let previewInvoice3026=null;
function closeInvoice3026(){
  const dialog=previewInvoice3026;
  if(!dialog)return;
  previewInvoice3026=null;
  dialog.querySelector('img')?.removeAttribute('src');
  if(dialog.open)dialog.close();
  dialog.remove();
}
async function viewInvoice3026(item){
  closeInvoice3026();
  syncInvoiceScopeV2631();
  if(!invoiceAllowedV2631()||!savedRows.includes(item)||!item?.id||!page||page.hidden)return;
  const scope=invoiceScopeV2631,epoch=invoiceEpochV2631,id=String(item.id);
  const dialog=previewInvoice3026=document.createElement('dialog');
  dialog.style.cssText='color:white;background:#070b10;border:1px solid #345fbf;border-radius:14px;padding:12px;box-sizing:border-box;width:min(94vw,880px);max-height:94dvh';
  dialog.setAttribute('aria-label','Aperçu de la facture');
  const header=document.createElement('header'),title=document.createElement('strong'),back=document.createElement('button');
  header.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:10px';
  title.textContent=String(item.nom||'Facture');title.style.overflowWrap='anywhere';
  back.type='button';back.textContent='Fermer';back.style.cssText='min-height:44px;padding:8px 14px;border-radius:9px;border:1px solid #345fbf;background:black;color:white;cursor:pointer';
  back.onclick=closeInvoice3026;
  header.append(title,back);
  const feedback=document.createElement('p');
  feedback.setAttribute('role','status');feedback.textContent='Ouverture de la facture…';
  const image=document.createElement('img');image.alt='Facture';image.hidden=true;
  image.style.cssText='width:100%;height:auto;max-height:72dvh;object-fit:contain;margin-top:8px';
  const reanalyze=document.createElement('button');reanalyze.type='button';reanalyze.textContent='Ré-analyser ce reçu';reanalyze.hidden=true;reanalyze.style.cssText='min-height:44px;padding:8px 14px;border-radius:9px;border:1px solid #345fbf;background:#0b2a5b;color:white;cursor:pointer;margin-top:10px';
  dialog.append(header,feedback,image,reanalyze);
  dialog.addEventListener('close',()=>{if(previewInvoice3026===dialog)closeInvoice3026()},{once:true});
  document.body.append(dialog);dialog.showModal();
  const active=()=>previewInvoice3026===dialog&&dialog.open&&!page.hidden&&invoiceAllowedV2631()&&
    scope===email()+'|'+userRole()&&epoch===invoiceEpochV2631;
  try{
    const result=await rpc('cdqVoirFactureV3026',[id]);
    if(!active()){if(previewInvoice3026===dialog)closeInvoice3026();return}
    if(result?.id!==id||typeof result.dataUrl!=='string'||result.dataUrl.length>14*1024*1024||
      !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(result.dataUrl))throw Error('INVOICE_IMAGE_INVALID');
    image.src=result.dataUrl;
    await image.decode();
    if(active()){feedback.hidden=true;image.hidden=false;if(userRole()!=='lecture'){reanalyze.hidden=false;reanalyze.onclick=function(){reanalyserFactureV3045(item,result.dataUrl)}}}
    else if(previewInvoice3026===dialog)closeInvoice3026();
  }catch{
    if(active())feedback.textContent='Impossible d’ouvrir cette facture. Vérifiez votre connexion et vos droits, puis réessayez.';
    else if(previewInvoice3026===dialog)closeInvoice3026();
  }
}
function reanalyserFactureV3045(item,dataUrlPhoto){
  if(!page||page.hidden||userRole()==='lecture'||typeof dataUrlPhoto!=='string'||!dataUrlPhoto)return;
  closeInvoice3026();
  var sequence=++photoSequence;cancelInvoiceOcrV2733();invoiceReviewClearV2874();
  dataUrl=dataUrlPhoto;originalReceiptFile=null;ocrText='';manualFieldsV2791={};category='';categorySource='';suggestedCategory='';
  $('#cdqInvoiceAmountV2590',page).value='';$('#cdqInvoiceDateV2590',page).value='';$('#cdqInvoiceMerchantV2590',page).value='';
  var box=$('[data-inv-preview]',page),im=document.createElement('img');im.src=dataUrl;im.alt='Aperçu du reçu';box.__cdqPreviewV2783?.destroy();box.replaceChildren(im);
  import('./invoice-preview-v2783.mjs').then(function(module){if(sequence===photoSequence&&box.contains(im))module.installInvoicePreviewV2783(box,im)}).catch(function(){});
  $('[data-inv-analyze]',page).disabled=false;$('[data-inv-clear]',page).disabled=false;requestId=uid();
  detected('Photo prête','Ré-analyse d’un reçu déjà enregistré : vérifiez les champs avant d’enregistrer. L’ancienne facture reste enregistrée tant que vous ne la supprimez pas.','idle');status('');update();
  analyze();
}
window.addEventListener('cdq:drive-cleared-v2632',closeInvoice3026);
window.addEventListener('cdq:access-state-v2527',event=>{if(event.detail!=='ready')closeInvoice3026()});
function renderSaved(){
  if(!page)return;
  var list=$('[data-inv-saved-list]',page);if(!list)return;list.replaceChildren();
  if(!savedRows.length){var e=document.createElement('div');e.className='cdq-invoice-saved-empty';e.textContent='Aucune facture enregistrée pour ce technicien.';list.append(e);return}
  savedRows.forEach(function(item){
    var card=document.createElement('article');card.className='cdq-invoice-saved-card';
    var main=document.createElement('div');main.className='cdq-invoice-saved-copy';
    var strong=document.createElement('strong');strong.textContent=String(item.nom||'Facture');
    var small=document.createElement('small');small.textContent=[item.categorie||'',item.commercant||'',item.date?invoiceDateAffichageV3045(item.date):''].filter(Boolean).join(' · ');
    main.append(strong,small);
    var actions=document.createElement('div');actions.className='cdq-invoice-saved-actions';
    if(item.id){var view=document.createElement('button');view.type='button';view.textContent='Voir';view.onclick=()=>viewInvoice3026(item);actions.append(view)}
    if(userRole()!=='lecture'){var del=document.createElement('button');del.type='button';del.className='danger';del.textContent='Supprimer';del.onclick=function(){deleteSaved(item)};actions.append(del)}
    card.append(main,actions);list.append(card);
  });
}
var invoiceScopeV2631='',invoiceEpochV2631=0,invoicePendingV2631=new Map(),invoiceReadCacheV2724=new Map();
function invoiceAllowedV2631(){return !!email()&&(typeof cdqAccessState==='undefined'||cdqAccessState==='ready')}
function resetInvoiceCacheV2631(){closeInvoice3026();invoiceQueue3007.clear();invoiceEpochV2631++;invoicePendingV2631.clear();invoiceReadCacheV2724.clear();savedRows=[];serverTech='';serverStorageMode='checking';serverStorageRevision=0;invoiceScopeV2631=email()+'|'+userRole();if(page){renderSaved();reset()}}
function syncInvoiceScopeV2631(){if(invoiceScopeV2631!==email()+'|'+userRole())resetInvoiceCacheV2631()}
function invoiceReadV2631(name,args,force){
  syncInvoiceScopeV2631();
  if(!invoiceAllowedV2631())return Promise.reject(Error('Connectez-vous avant d’ouvrir « Reçus et dépenses ».'));
  // Only these idempotent reads use a short memory cache. Photos, OCR and
  // writes keep their existing path and are never replayed from this cache.
  if(name!=='cdqContexteFactureV2590'&&name!=='cdqListerFacturesV2590')return rpc(name,args);
  var key=name+'|'+JSON.stringify(args||[])+(name==='cdqListerFacturesV2590'?'|'+invoiceMonth(Date.now()):''),owner=invoiceScopeV2631,epoch=invoiceEpochV2631;
  if(force&&name==='cdqListerFacturesV2590')invoiceReadCacheV2724.delete(key);
  var cached=invoiceReadCacheV2724.get(key);
  if(!force&&cached&&Date.now()-cached.at<30000)return Promise.resolve(cached.value);
  var p=invoicePendingV2631.get(key);if(p&&(!force||name==='cdqContexteFactureV2590'))return p;
  p=rpc(name,args).then(value=>{
    if(invoicePendingV2631.get(key)===p&&owner===email()+'|'+userRole()&&epoch===invoiceEpochV2631&&invoiceAllowedV2631()){
      if(name==='cdqListerFacturesV2590'?Array.isArray(value):value&&value.ok===true)invoiceReadCacheV2724.set(key,{at:Date.now(),value});
    }
    return value;
  }).finally(()=>{if(invoicePendingV2631.get(key)===p)invoicePendingV2631.delete(key)});
  invoicePendingV2631.set(key,p);return p;
}

const invoiceCalendar = new Intl.DateTimeFormat('fr-CA',{timeZone:'America/Toronto',year:'numeric',month:'2-digit'});
let invoiceHistoryMonth='',invoiceMonthTimer=0,invoiceHistoryRead=0;
function invoiceMonth(time){return invoiceCalendar.format(time)}
function scheduleInvoiceMonth(){
  clearTimeout(invoiceMonthTimer);
  if(!page||page.hidden||document.hidden)return;
  const now=Date.now(),current=invoiceMonth(now);
  let low=now,high=now+32*86400000;
  while(high-low>1000){
    const middle=Math.floor((low+high)/2);
    if(invoiceMonth(middle)===current)low=middle;else high=middle;
  }
  invoiceMonthTimer=setTimeout(checkInvoiceMonth,Math.min(high-now+5,2147483647));
}
function checkInvoiceMonth(){
  if(!page||page.hidden||document.hidden)return;
  if(invoiceHistoryMonth!==invoiceMonth(Date.now()))void refreshSaved(true);
  else scheduleInvoiceMonth();
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)clearTimeout(invoiceMonthTimer);else checkInvoiceMonth();
});
async function refreshSaved(force=false){
  if(!page||!email())return;
  syncInvoiceScopeV2631();
  const owner=invoiceScopeV2631,epoch=invoiceEpochV2631,read=++invoiceHistoryRead;
  const month=invoiceMonth(Date.now()),list=$('[data-inv-saved-list]',page);
  if(invoiceHistoryMonth!==month){savedRows=[];invoiceHistoryMonth=month;force=true;}
  scheduleInvoiceMonth();
  if(savedRows.length)renderSaved();
  else if(list)list.textContent='Chargement des factures…';
  try{
    const rows=await invoiceReadV2631('cdqListerFacturesV2590',[100],force);
    if(read!==invoiceHistoryRead||owner!==email()+'|'+userRole()||epoch!==invoiceEpochV2631||!invoiceAllowedV2631())return;
    if(month!==invoiceMonth(Date.now())){void refreshSaved(true);return;}
    if(!Array.isArray(rows))throw Error('Réponse de facturation invalide.');
    savedRows=rows;renderSaved();
  }catch(error){
    if(read!==invoiceHistoryRead||owner!==email()+'|'+userRole()||epoch!==invoiceEpochV2631||!invoiceAllowedV2631())return;
    if(!savedRows.length&&list)list.textContent='Impossible de charger les factures du mois. Vérifiez la connexion puis rouvrez « Reçus et dépenses ».';
  }
}
async function deleteSaved(item){
  if(busy||userRole()==='lecture'||!item||!item.id)return;
  if(!confirm('Supprimer cette facture ?\n\n'+String(item.nom||'')))return;
  const sequence=photoSequence,owner=email()+'|'+userRole();
  const current=()=>sequence===photoSequence&&owner===email()+'|'+userRole()&&invoiceAllowedV2631();
  setBusy(true,'Suppression de la facture…');
  try{
    const result=await rpc('cdqSupprimerFactureV2590',[String(item.id)]);
    if(!current())return;
    if(!result||result.ok===false||result.id&&String(result.id)!==String(item.id))
      throw Error('Suppression non confirmée. Actualisez les factures avant de réessayer.');
    savedRows=savedRows.filter(row=>row.id!==item.id);renderSaved();
    void refreshSaved(true).catch(()=>{});
  }catch(e){if(current())status(e?.message||'Suppression non confirmée.','error')}
  finally{if(current())setBusy(false)}
}
function invoiceReading(text,layout){
  const physical=invoiceLayoutRowsV2734(layout);
  const lines=physical?physical.join('\n'):'';
  const raw=String(text||'').trim()||lines;
  const rawCategory=infer(raw),rowCategory=lines&&lines!==raw?infer(lines):'';
  const dateEvidence={};
  const date=parseDate(raw,physical,dateEvidence);
  return {text:raw,layout,physical:lines,dateConflict:!!dateEvidence.conflict,categoryConflict:!!(rowCategory&&rawCategory&&rowCategory!==rawCategory),decision:invoiceAmountDecisionV2874(raw,layout,physical),
    date,category:rawCategory&&rowCategory&&rawCategory!==rowCategory?'':rowCategory||rawCategory};
}
function reconcileInvoiceReadings(first,second){
  if(!second)return first;
  const a=first.decision,b=second.decision;
  let decision;
  if(Number.isFinite(a.amount)&&Number.isFinite(b.amount)){
    decision=a.amount===b.amount?a:{amount:NaN,reason:'conflict'};
  }else if(!a.reason||!b.reason){
    const good=a.reason?b:a,uncertain=a.reason?a:b;
    const paymentText=[first.text,first.physical,second.text,second.physical].join('\n');
    const incompletePayment=uncertain.reason==='payment'&&!invoicePaymentAmbiguousV2791(paymentText,good.confirmedPurchase===true);
    decision=uncertain.reason==='missing'||incompletePayment?good:uncertain;
  }else{
    decision=a.reason==='missing'?b:a;
  }
  function agree(x,y){return x&&y&&x!==y?'':x||y;}
  return {...first,text:first.text||second.text,decision,
    date:first.dateConflict||second.dateConflict?'':agree(first.date,second.date),
    category:first.categoryConflict||second.categoryConflict?'':agree(first.category,second.category)};
}
function applyOcr(t,layout,reading){
 reading=reading||invoiceReading(t,layout);
 invoiceReviewClearV2874();ocrText=reading.text;t=ocrText;choose('','ocr');
 function field(id,value){if(!manualFieldsV2791[id])$('#'+id,page).value=value;}
 field('cdqInvoiceAmountV2590','');field('cdqInvoiceDateV2590','');field('cdqInvoiceMerchantV2590','');update();
 if(!ocrText.trim()){detected('Aucun texte détecté','Reprenez une photo plus nette ou importez l’image originale.','error');status('');return;}
 var decision=reading.decision,a=decision.amount,d=reading.date,m=receiptMerchant(reading),c=reading.category;
 invoiceReviewDisplayV2874(decision,reading);
 if(Number.isFinite(a))field('cdqInvoiceAmountV2590',displayMoney(a));
 if(d)field('cdqInvoiceDateV2590',d);
 if(m)field('cdqInvoiceMerchantV2590',m);
 if(c)choose(c,'ocr');update();
 var amount=numberMoney($('#cdqInvoiceAmountV2590',page).value),date=$('#cdqInvoiceDateV2590',page).value,warnings=[];
 if(!Number.isFinite(amount))warnings.push(invoicePaymentAmbiguousV2791(t)?'Plusieurs états de paiement : saisissez le montant réellement payé.':'Total absent ou ambigu : saisissez le montant réellement payé.');
 if(!invoiceValidDateV2791(date))warnings.push('Date absente ou ambiguë : choisissez la date du reçu.');
 if(textLines(t).some(line=>invoiceAmountLabel(line).suggestion)&&!textLines(t).some(line=>invoiceAmountLabel(line).paid))warnings.push('Pourboire suggéré non ajouté : vérifiez le total réellement payé.');
 var manual=Object.values(manualFieldsV2791).some(Boolean);
 var detailV3045=warnings.join(' ')||(manual?'Vos corrections manuelles sont conservées. Vérifiez les champs avant d’enregistrer.':'Vérifiez les champs avant d’enregistrer.');if(c){var motsV3045=(invoiceCategoryEvidenceV2741(t).motsCles||{})[c]||[];detailV3045+=' Catégorie : '+c+(motsV3045.length?' — repéré : '+motsV3045.join(', '):'')+'.'}detected(warnings.length?'Informations à vérifier':'Informations détectées',detailV3045,warnings.length?'idle':'ok');
 status('');
}
function finishInvoiceOcrV2801(run,ok,text,message,layout,reading){
  if(!currentInvoiceOcrV2733(run))return false;
  // A failed or expired second pass still returns the first pass to the form.
  if(!ok&&run.first){reading=run.first;text=reading.text;layout=reading.layout;ok=true;}
  cancelInvoiceOcrV2733();setBusy(false);
  page.dataset.ocrPhase=ok?'received':'error';
  if(!ok){detected('Lecture impossible',message||'Le reçu n’a pas pu être lu.','error');status('');return true;}
  try{applyOcr(text,layout,reading);page.dataset.ocrPhase='complete';}
  catch(_){page.dataset.ocrPhase='error';detected('Lecture à vérifier','Le texte reçu n’a pas pu être traité. Vous pouvez saisir le montant, la date et la catégorie.','error');status('');}
  return true;
}
async function analyze(){
  if(ocrRunV2733)return stopInvoiceOcr();
  if(!dataUrl||busy)return;
  cancelInvoiceOcrV2733();var run={id:uid(),sequence:photoSequence,owner:invoiceOcrScope(),photo:dataUrl,page,controller:new AbortController()};ocrRunV2733=run;
  if(!currentInvoiceOcrV2733(run)){cancelInvoiceOcrV2733();detected('Connexion à vérifier','Reconnectez-vous avant de lire le reçu.','error');return;}
  // Show acknowledgement before invoking either transport, and never erase a
  // previous result until a fresh OCR response has actually arrived.
  setBusy(true,'Recherche du total et des achats…');detected('Analyse en cours','Lecture de la photo du reçu…','idle');page.dataset.ocrPhase='requested';
  const analyzeButton=$('[data-inv-analyze]',page);
  analyzeButton.hidden=false;
  if(analyzeButton.lastChild?.nodeType===3)analyzeButton.lastChild.textContent='Arrêter la lecture';
  $$('[data-inv-analyze],#cdqInvoiceAmountV2590,#cdqInvoiceDateV2590,#cdqInvoiceMerchantV2590,[data-cat]',page)
    .forEach(el=>{el.disabled=false});
  var bridge;try{bridge=window.BalanceCDQNative||(window.parent&&window.parent.BalanceCDQNative)}catch(_){bridge=window.BalanceCDQNative}
  var native=!!(bridge&&typeof bridge.recognizeReceipt==='function');
  var deadline=Date.now()+(native?30000:60000);
  window.__cdqInvoiceOcrRequestV2590=run.id;
  window.__cdqInvoiceOcrTimerV2590=setTimeout(function(){finishInvoiceOcrV2801(run,false,'','La lecture n’a pas répondu. Réessayez ou saisissez les champs manuellement.');},native?30000:60000);
  try{
    page.dataset.ocrPhase=native?'preparing-native':'preparing-web';
    // La lecture utilise une copie de travail. La photo à archiver reste intacte.
    var transportPhoto=run.photo;
    try{
      var photo=await import('./invoice-photo-v2659.mjs');
      if(!currentInvoiceOcrV2733(run))return;
      transportPhoto=await photo.prepareInvoiceOcrPhotoV2801(run.photo,native);
    }catch(prepError){
      if(!native&&run.photo.length-23>8*1024*1024)throw prepError;
      // Import ou canvas indisponible : le transport original reste utilisable.
    }
    if(!currentInvoiceOcrV2733(run))return;
    if(Date.now()>=deadline)throw Error('La préparation a pris trop de temps. Réessayez ou saisissez les champs manuellement.');
    if(native){
      run.sent=transportPhoto;run.bridge=bridge;run.deadline=deadline;
      const originalFile=originalReceiptFile;
      run.alternate=transportPhoto!==run.photo?()=>run.photo:originalFile?()=>new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(reader.result);
        reader.onerror=()=>reject(reader.error);
        reader.readAsDataURL(originalFile);
      }):null;
      run.dateReader=photo&&photo.recoverInvoiceDate ? (image,layout)=>photo.recoverInvoiceDate(image,layout,strip=>new Promise(resolve=>{
        if(!currentInvoiceOcrV2733(run))return resolve(null);
        const id=uid(),finish=result=>{
          if(run.cropReply?.id!==id)return;
          clearTimeout(timer);run.cropReply=null;resolve(result);
        };
        const timer=setTimeout(()=>finish(null),4500);
        run.cropReply={id,finish};
        try{bridge.recognizeReceipt(id,strip);}catch(_){finish(null);}
      })) : null;
      page.dataset.ocrPhase='native';bridge.recognizeReceipt(run.id,transportPhoto);return;
    }
    page.dataset.ocrPhase='local';
    const {lirePhoto}=await import('./ocr-local.mjs');
    if(!currentInvoiceOcrV2733(run))return;
    run.local=true;
    const result=await lirePhoto(transportPhoto,{signal:run.controller.signal});
    if(!currentInvoiceOcrV2733(run))return;
    if(Date.now()>=deadline||result?.ok!==true||typeof result.text!=='string'||!result.text.trim())
      throw Error('Photo illisible.');
    finishInvoiceOcrV2801(run,true,result.text,'');
  }catch(e){
    finishInvoiceOcrV2801(run,false,'',(native||run.local)&&e?.message||'Lecture locale indisponible. Saisissez les champs manuellement.');
  }
}
window.cdqNativeReceiptOcrV2590=function(id,ok,text,msg,layout){
  var run=ocrRunV2733;
  if(run?.cropReply && String(id)===run.cropReply.id && currentInvoiceOcrV2733(run)){
    run.cropReply.finish(ok?layout:null);return true;
  }
  if(!run?.bridge||String(id)!==String(window.__cdqInvoiceOcrRequestV2590||'')||String(id)!==String(run.id)||!currentInvoiceOcrV2733(run))return false;
  if(!ok)return finishInvoiceOcrV2801(run,false,'',String(msg||''));
  let reading;
  try{reading=invoiceReading(text,layout);}
  catch(_){return finishInvoiceOcrV2801(run,false,'','Les champs du reçu doivent être vérifiés.');}
  if(run.first){
    const merged=reconcileInvoiceReadings(run.first,reading);
    const missingDate=!merged.date&&!run.first.date&&!reading.date&&!run.first.dateConflict&&!reading.dateConflict;
    if(missingDate&&run.dateReader&&!manualFieldsV2791.cdqInvoiceDateV2590){
      // Keep the values we already have if the image changes or the second pass times out.
      run.first=merged;
      Promise.resolve().then(()=>run.dateReader(run.sent,layout)).then(date=>{
        if(date)merged.date=date;
      }).catch(()=>{}).finally(()=>finishInvoiceOcrV2801(run,true,text,'',layout,merged));
      return true;
    }
    return finishInvoiceOcrV2801(run,true,text,'',layout,merged);
  }
  const incomplete=!manualFieldsV2791.cdqInvoiceAmountV2590&&!Number.isFinite(reading.decision.amount)||
    !manualFieldsV2791.cdqInvoiceDateV2590&&!reading.date||categorySource!=='manual'&&!reading.category;
  if(incomplete&&(run.alternate||!reading.date&&run.dateReader)&&run.deadline-Date.now()>4000){
    run.first=reading;
    run.id=uid();
    window.__cdqInvoiceOcrRequestV2590=run.id;
    page.dataset.ocrPhase='native-relecture';
    // Let the alternate native pass and the small date crop finish within one bounded retry.
    clearTimeout(window.__cdqInvoiceOcrTimerV2590);
    const remaining=Math.max(0,Math.min(32000,run.deadline+26000-Date.now()));
    run.deadline=Date.now()+remaining;
    window.__cdqInvoiceOcrTimerV2590=setTimeout(()=>finishInvoiceOcrV2801(run,false,'',''),remaining);
    (async()=>{
      if(!run.alternate&&!reading.date&&!reading.dateConflict&&!manualFieldsV2791.cdqInvoiceDateV2590&&run.dateReader){
        let date='';try{date=await run.dateReader(run.sent,layout);}catch(_){}
        if(!currentInvoiceOcrV2733(run))return null;
        if(date)run.first={...reading,date};
      }
      if(run.first.date&&Number.isFinite(run.first.decision.amount)&&run.first.category)return null;
      return run.alternate?run.alternate():null;
    })().then(photo=>{
      if(!currentInvoiceOcrV2733(run))return;
      if(!photo||photo===run.sent||Date.now()>=run.deadline)return finishInvoiceOcrV2801(run,false,'','');
      run.sent=photo;
      run.bridge.recognizeReceipt(run.id,photo);
    }).catch(()=>finishInvoiceOcrV2801(run,false,'',''));
    return true;
  }
  return finishInvoiceOcrV2801(run,true,text,'',layout,reading);
};
async function context(force=false){syncInvoiceScopeV2631();serverStorageRevision=0;if(!email()){serverStorageMode='legacy';return}var owner=email()+'|'+userRole(),epoch=invoiceEpochV2631;serverStorageMode='checking';try{var c=await invoiceReadV2631('cdqContexteFactureV2590',[],force===true);if(owner!==email()+'|'+userRole()||epoch!==invoiceEpochV2631||!invoiceAllowedV2631())return;if(c&&c.ok){
   if(c.email&&String(c.email).trim().toLowerCase()!==email())throw Error('Le technicien ne correspond pas au compte.');
   serverTech=String(c.technicien||'').trim();serverStorageMode=String(c.classement||'legacy').trim().toLowerCase();serverStorageRevision=Number(c.storageRevision)||0;update();return}}catch(_){}if(owner===email()+'|'+userRole()&&epoch===invoiceEpochV2631&&invoiceAllowedV2631())serverStorageMode='legacy'}
async function save(){if(busy)return;if(userRole()==='lecture'){status('Le rôle Lecture seule ne peut pas enregistrer de facture.','error');return}const saveOwner=email()+'|'+userRole(),saveEpoch=invoiceEpochV2631,saveSequence=photoSequence;
 if(!dataUrl){status('Prenez une photo du reçu avant d’enregistrer.','error');return}
 if(serverStorageMode!=='mensuel'||serverStorageRevision<2732){
   setBusy(true);
   try{await context(true);}
   finally{if(saveSequence===photoSequence&&saveOwner===email()+'|'+userRole())setBusy(false);}
 }
 if(saveSequence!==photoSequence)return;
 if(saveOwner!==email()+'|'+userRole()||saveEpoch!==invoiceEpochV2631||!invoiceAllowedV2631())return;if(busy)return;if(serverStorageMode!=='mensuel'||serverStorageRevision<2732){status('Le classement mensuel n’a pas pu être confirmé. Votre reçu est conservé à l’écran. Vérifiez la connexion et réessayez.','error');return}
 var amount=numberMoney($('#cdqInvoiceAmountV2590',page).value),date=$('#cdqInvoiceDateV2590',page).value,shop=$('#cdqInvoiceMerchantV2590',page).value.trim();if(!Number.isFinite(amount)||amount<0||amount>1000000){status('Vérifiez le montant et les cents.','error');return}if(!invoiceValidDateV2791(date)){status('Vérifiez la date de la facture.','error');return}if(!category){status('Choisissez une catégorie de dépense.','error');return}const doublonV3045=savedRows.find(function(r){return r&&r.date===date&&Math.round(Number(r.montant||0)*100)===Math.round(amount*100)});
 if(doublonV3045){var texteDoublonV3045='Une facture de '+displayMoney(amount)+' datée du '+invoiceDateAffichageV3045(date)+' est déjà enregistrée pour ce technicien. Enregistrer quand même ?';var okDoublonV3045;if(typeof cdqConfirmMaisonV3045==='function'){okDoublonV3045=await cdqConfirmMaisonV3045('Facture possiblement en double',texteDoublonV3045,'Enregistrer quand même')}else{okDoublonV3045=confirm(texteDoublonV3045)}if(!okDoublonV3045){status('Enregistrement annulé : facture possiblement en double.','error');return}}
 const input2972=Object.freeze({dataUrl,montant:amount,date,commercant:shop,description:'',categorie:category});
 const photo2972=photoSequence,owner2972=email(),proposed2972=requestId;
 const live2972=()=>saveOwner===email()+'|'+userRole()&&photo2972===photoSequence&&invoiceAllowedV2631()&&userRole()!=='lecture';
 function beforeIssue2972(){
   if(!live2972()||saveEpoch!==invoiceEpochV2631||serverStorageMode!=='mensuel'||serverStorageRevision<2732)throw Error('Contexte de classement modifié.');
   if(dataUrl!==input2972.dataUrl||category!==input2972.categorie||numberMoney($('#cdqInvoiceAmountV2590',page).value)!==amount||$('#cdqInvoiceDateV2590',page).value!==date||$('#cdqInvoiceMerchantV2590',page).value.trim()!==shop)throw Error('Champs modifiés pendant la préparation. Aucun envoi.');
 }
 setBusy(true,'Enregistrement de la facture…');
 try{
   const {reserveInvoiceRecord}=await import('./invoice-replay.mjs');beforeIssue2972();
   const record=await reserveInvoiceRecord(owner2972,input2972,proposed2972,globalThis.indexedDB,beforeIssue2972),issued=record.requestId;beforeIssue2972();
   if(serverStorageRevision>=2904){
     await invoiceQueue3007.enqueue(input2972,record,beforeIssue2972);
     if(!live2972())return;
     reset();
     void invoiceQueue3007.paint();
     return;
   }
   // Older servers still require their synchronous receipt.
   const r=await rpc('cdqEnregistrerFactureV2590',[{...input2972,requestId:issued}]);if(!live2972())return;
   if(r?.ok!==true||r.requestId!=null&&r.requestId!==issued)throw Error(r?.message||'Reçu de classement non confirmé.');
   serverTech=String(r.technicien||serverTech||'').trim();update();status('Facture enregistrée : '+String(r.nom||filename()),'ok');
   if(typeof afficherMessage==='function')afficherMessage('Facture enregistrée.',true);
   // The confirmed receipt ends the write. History owns its separate
   // read generation and cannot reset a newer photo or report a write error.
   if(!live2972())return;
   reset();status('Facture enregistrée. Vous pouvez en ajouter une autre ou supprimer une facture ci-dessous.','ok');
   void refreshSaved(true).catch(()=>{});
 }catch(e){if(live2972())status(e?.message||'Classement non confirmé. Vérifiez le reçu puis reprenez la même demande.','error');}
 finally{if(live2972())setBusy(false);}
}
function ensurePage(){if(page&&page.isConnected)return page;page=document.createElement('section');page.id='cdqInvoicePageV2590';page.hidden=true;page.setAttribute('aria-label','Reçus et dépenses');page.innerHTML='<div class="cdq-invoice-shell"><header class="cdq-invoice-title"><div><h2>Reçus et dépenses</h2></div><button type="button" class="cdq-invoice-close" data-inv-close aria-label="Fermer la page">×</button></header><section class="cdq-invoice-panel cdq-invoice-tech">'+svg('user')+'<div><small>Technicien détecté</small><strong data-inv-tech>—</strong></div><em>Identification automatique</em></section><div class="cdq-invoice-main"><section class="cdq-invoice-panel cdq-invoice-photo"><h3>'+svg('camera')+' Photo du reçu</h3><div class="cdq-invoice-preview" data-inv-preview></div><input data-inv-file type="file" accept="image/*,image/heic,image/heif,image/tiff,.heic,.heif,.jpg,.jpeg,.jpe,.jfif,.png,.webp,.gif,.bmp,.avif,.tif,.tiff" capture="environment" hidden><input data-inv-gallery-file type="file" accept="image/*,image/heic,image/heif,image/tiff,.heic,.heif,.jpg,.jpeg,.jpe,.jfif,.png,.webp,.gif,.bmp,.avif,.tif,.tiff" hidden><div class="cdq-invoice-photo-actions"><button class="primary" data-inv-take>'+svg('camera')+'Prendre</button><button data-inv-import>'+svg('gallery')+'Importer</button><button data-inv-clear>✕ Retirer</button></div></section><section class="cdq-invoice-panel cdq-invoice-ocr"><h3>'+svg('scan')+' Lecture automatique (OCR)</h3><button class="primary analyze" data-inv-analyze>'+svg('scan')+'Analyser le reçu</button><div class="cdq-invoice-detected" data-inv-detected data-state="idle" role="status" aria-live="polite">'+svg('check')+'<div><strong></strong><small></small></div></div><div class="cdq-invoice-fields"><label>Montant (CAD)<span>'+svg('money')+'<input id="cdqInvoiceAmountV2590" inputmode="decimal" placeholder="0,00"></span></label><label>Date<span>'+svg('calendar')+'<input id="cdqInvoiceDateV2590" type="date"></span></label><input id="cdqInvoiceMerchantV2590" type="hidden"></div></section></div><section class="cdq-invoice-panel cdq-invoice-category"><h3>'+svg('tag')+' Catégorie de dépense</h3><label class="cdq-invoice-category-manual"><small data-inv-cat-note>La catégorie sera détectée à partir des achats du reçu.</small></label><div class="cdq-invoice-category-buttons"><button data-cat="Essence"><span>Essence</span></button><button data-cat="Outils"><span>Outils</span></button><button data-cat="Hébergement"><span>Hébergement</span></button><button data-cat="Réparation véhicule"><span>Réparation véhicule</span></button><button data-cat="Restaurant"><span>Restaurant</span></button><button data-cat="Nourriture"><span>Nourriture</span></button><button type="button" data-cat="Autre"><span>Autre</span></button></div></section><button class="cdq-invoice-save primary" data-inv-save>'+svg('save')+'<span>Enregistrer la facture</span></button><div class="cdq-invoice-status" data-inv-status></div><section class="cdq-invoice-panel cdq-invoice-saved"><div class="cdq-invoice-saved-head"><h3>'+svg('folder')+' Mes factures enregistrées</h3></div><div data-inv-saved-list></div></section></div>';page.prepend(page.querySelector('.cdq-invoice-title'));document.body.append(page);bind();position();return page}
function bind(){$('[data-inv-close]',page).onclick=close;$('[data-inv-take]',page).onclick=function(){$('[data-inv-file]',page).click()};$('[data-inv-import]',page).onclick=function(){$('[data-inv-gallery-file]',page).click()};$('[data-inv-clear]',page).onclick=removePhoto;$('[data-inv-analyze]',page).onclick=analyze;$('[data-inv-save]',page).onclick=save;$('[data-inv-file]',page).onchange=function(e){var f=e.target.files&&e.target.files[0];if(f)take(f);e.target.value=''};$('[data-inv-gallery-file]',page).onchange=function(e){var f=e.target.files&&e.target.files[0];if(f)take(f);e.target.value=''};Array.from(page.querySelectorAll('[data-cat]')).forEach(function(b){b.onclick=function(){choose(b.dataset.cat,'manual')}});$$('#cdqInvoiceAmountV2590,#cdqInvoiceDateV2590,#cdqInvoiceMerchantV2590',page).forEach(function(x){var changed=function(){manualFieldsV2791[x.id]=true;update()};x.addEventListener('input',changed);x.addEventListener('change',changed)})}
function invoiceNav(){var nav=$('.bottom-nav');return nav&&($('#cdqInvoicesNavButton',nav)||$$(':scope > .bottom-nav-item',nav).find(function(b){return String($('small',b)?.textContent||'').trim()==='Reçus et dépenses'}))}
function ensureNav(){var nav=$('.bottom-nav');if(!nav)return;var b=invoiceNav();if(!b){b=document.createElement('button');b.id='cdqInvoicesNavButton';b.type='button';b.className='bottom-nav-item';b.innerHTML='<span></span><small>Reçus et dépenses</small>';var trash=$$(':scope > .bottom-nav-item',nav).find(function(x){return String($('small',x)?.textContent||'').trim()==='Corbeille'});trash?nav.insertBefore(b,trash):nav.append(b)}else if(!b.id)b.id='cdqInvoicesNavButton';try{window.cdqHomeIconsV2571?.paintBottom($(':scope > span',b),'invoices')}catch(_){}b.onclick=function(e){e.preventDefault();e.stopPropagation();toggle()};b.hidden=false}
function position(){if(window.cdqDesktopModel2){window.cdqDesktopModel2.layout();return;}if(!page||page.hidden)return;var h=$('#appHeader'),n=$('.bottom-nav'),top=Math.max(0,Math.round(h?.getBoundingClientRect().bottom||0),Math.round(document.documentElement.matches('.android,.ios,.mobile-device')?($('.company-wrapper')?.getBoundingClientRect().bottom||0)+8:0)),bottom=Math.max(0,Math.round(innerHeight-(n?.getBoundingClientRect().top||innerHeight)));page.style.top=top+'px';page.style.bottom=bottom+'px'}
function open(){syncInvoiceScopeV2631();
    if(window.cdqDriveEntryV2632&&!window.cdqDriveEntryV2632.canRead()){
      ensurePage();resetInvoiceCacheV2631();reset();renderSaved();page.dataset.cdqPreviewV2632='1';
      var preview=page.querySelector('[data-preview-v2632]');if(!preview){preview=document.createElement('section');preview.dataset.previewV2632='';preview.className='cdq-invoice-panel';preview.innerHTML='<h2>Lecture seule</h2><p>Les données et les modifications restent indisponibles sans permission Drive.</p>';page.querySelector('.cdq-invoice-shell').append(preview)}
      page.hidden=false;document.documentElement.classList.add('cdq-invoice-open-v2590');position();return;
    }
    if(page){delete page.dataset.cdqPreviewV2632;page.querySelector('[data-preview-v2632]')?.remove()}if(typeof cdqAccessState!=='undefined'&&cdqAccessState!=='ready'){if(typeof afficherMessage==='function')afficherMessage('Connectez-vous avant d’ouvrir « Reçus et dépenses ».',false);return}ensurePage();if(!busy&&!dataUrl){serverStorageMode='checking';reset();}page.hidden=false;document.documentElement.classList.add('cdq-invoice-open-v2590');position();invoiceNav()?.classList.add('cdq-section-open-v2206');if(!busy)context();refreshSaved();void invoiceQueue3007.paint()}
function close(){closeInvoice3026();clearTimeout(invoiceMonthTimer);if(!page||page.hidden)return;
  invoiceOcrView++;
  if(ocrRunV2733)stopInvoiceOcr();
  page.hidden=true;document.documentElement.classList.remove('cdq-invoice-open-v2590');invoiceNav()?.classList.remove('cdq-section-open-v2206')}
function toggle(){page&&!page.hidden?close():open()}
function schedule(){if(scheduled)return;scheduled=true;requestAnimationFrame(function(){scheduled=false;ensureNav();position()})}
function start(){invoiceQueue3007.start();ensureNav();window.ouvrirFacturesCDQ=open;window.fermerFacturesCDQ=close;window.cdqFacturesV2590={open:open,close:close,toggle:toggle,resume:()=>{if(!page||!window.cdqDriveEntryV2632?.canRead()||invoiceScopeV2631!==email()+'|'+userRole()||page.dataset.cdqPreviewV2632)return open();page.hidden=false;document.documentElement.classList.add('cdq-invoice-open-v2590');position();if(!busy)context();refreshSaved();void invoiceQueue3007.paint()}};new MutationObserver(function(rows){if(rows.some(function(r){return r.addedNodes.length||r.removedNodes.length}))schedule()}).observe(document.body,{subtree:true,childList:true});addEventListener('resize',schedule,{passive:true});try{visualViewport?.addEventListener('resize',schedule,{passive:true})}catch(_){}window.addEventListener('cdq:access-ready',function(){resetInvoiceCacheV2631();schedule()});window.addEventListener('cdq:access-state-v2527',function(e){if(e.detail!=='ready'){resetInvoiceCacheV2631();close();}});document.addEventListener('click',function(e){var nav=$('.bottom-nav');if(!nav||!page||page.hidden)return;var b=e.target.closest('.bottom-nav-item');if(b&&b!==invoiceNav())close()},true)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();

