import {createColumnReads as headerCache2972} from './column-reads.mjs';
import {hasIndicatorRead as completeHeader2972} from './sheet-columns.mjs';
import {validateReportReadV2729 as checkHeaderSource2972} from './report-conformity-cache-v2727.mjs';
import {balanceSheetSignatureV2788 as headerSignature2972} from './balance-sheet-summary-v2788.mjs';
import {listContainsBasis2970} from './list-save-impact-v2970.mjs';
import {sourceRevisions,sameSaveContext,matchesReceipt,matchesSources,confirmedFolder} from './list-receipt-v2955.mjs';
import {deletionTicket2961,settledDeletion2961,confirmEmptyDeletion2961,listRepairNeeded2961,listPhaseTrace2961} from './list-deletion-receipt-v2961.mjs';
import {visibleRevisions,changedSources,sameEquipment,fieldsRecord} from './list-change-policy-v2906.mjs';
import {reportSourceScopeV2895,loadedReportSourcesV2895,weightCertificateSource} from './report-source-tree-v2895.mjs';
import {recoverableListReadV2878} from './list-reconciliation-v2878.mjs';
import {readHistoricalPdf,nativeMetadata,readHistoricalSheet,validHistoricalMetadata} from './historical-metadata-v2866.mjs';
import {balanceSheetSignatureV2788,createBalanceSheetReaderV2788} from './balance-sheet-summary-v2788.mjs';
import {balanceListMessagesV2782} from './file-operation-state-v2782.mjs';
import {equipmentEditSignatureV2746} from './balance-list-live-v2746.mjs';
import {balanceEngineReadCacheV2791,balanceEngineSignatureV2791,balanceEngineConfirmedReadV2874,replaceBalanceSourceV2751,balanceSourceRowsV2751,balanceDisplayRowsV2751,balanceSignatureValuesV2751} from './balance-list-index-v2751.mjs';
import {calibrationIdentity,calibrationRpc} from './calibration-feedback-v2566.mjs';
import {createEquipmentTrackerV2697} from './equipment-list-v2697.mjs';
import './balance-list-conformity-v2728.mjs';
import {updateBalanceListFastV2729,readListSnapshot2955} from './balance-list-fast-v2729.mjs';
import {ensureBalanceListFolderV2731,balanceListLocationV2731,balanceListNeedsPlacementV2731} from './balance-list-folder-v2731.mjs';
import './field-work-v2729.mjs';
import {createBalanceListProjectionV2746,projectionReceipt3011} from './balance-list-live-v2746.mjs';
import {renderBalanceListV2728} from './balance-list-renderer-v2728.mjs';
import {presentationListe3088} from './balance-list-index-v2751.mjs';
const readBalanceSheetV2788=createBalanceSheetReaderV2788({rpc:(...args)=>call(...args),identity:()=>calibrationIdentity().email});
const equipment=createEquipmentTrackerV2697({identity:()=>calibrationIdentity().email,library:async()=>{await window.cdqPreparePdfLibV2684();return window.PDFLib;},loadPdf:(id,revision)=>window.cdqLoadPdfForCalibrationV2668(id,revision,{background:true}),loadSheet:(id,revision,clientId)=>readBalanceSheetV2788(id,clientId||client(),revision)});
window.cdqEquipmentListV2697=equipment;
const canRead=()=>!!window.cdqDriveEntryV2632?.canRead()&&!!calibrationIdentity().email;
const canWrite=()=>canRead()&&['admin','technicien'].includes(calibrationIdentity().role);
// A list belongs to the client, never the archive or child folder currently expanded.
const client=()=>{try{return String(compagnieSelectionnee||'');}catch{return '';}};
const visibleListReadV2872=id=>String(id)===client()&&!document.hidden;
const listReadOptionsV2872=id=>({readConcurrency:visibleListReadV2872(id)?2:1,cachedRead:file=>equipment.confirmedRead?.(file,String(id))||balanceEngineConfirmedReadV2874(engineListsV2754.get(key(id))?.sourceReadCacheV2791,file,String(id))});
const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’']/g,' ').replace(/\s+/g,' ').trim().toLowerCase();
const excluded=v=>/^(?:liste (?:de|des) balances?|archives?|rs(?: pdf)?|irs(?: pdf)?)(?:\b|[._ -])/.test(norm(v));
let epoch=0,owner='',visibleClient='',timer=0,scanTimer=0,pcScan=null;
function readerBusy(){try{return !!window.parent.document.getElementById('legacy-pdf-reader')||document.documentElement.classList.contains('cdq-workspace-reader-open');}catch{return document.documentElement.classList.contains('cdq-workspace-reader-open');}}
const refreshFlightsV2792=new Map(),engineReconcileFlightsV2792=new Map();
const jobs=new Map(),receipts=new Map(),states=new Map(),failed=new Map(),journalErrorsV20261028=new Map();
// Saves belong to their client, independently of the visible page or selection.
const saveWaits=new Map(),saveWaitSince=new Map(),changes=new Map(),satisfied=new Map(),clientTimers=new Map(),clientTimerDeadlinesV2770=new Map();
// Attente de reçu bornée : 30 minutes en ligne avec un serveur qui répond.
// Hors ligne, le délai ne court pas. On abandonne l'attente, jamais les données.
const WAIT_BOUND_MS=30*60*1000;
// Calme anti-répétition après confirmation Liste (candidate 8) : une
// validation/inventaire automatique ne repart pas pendant 5 min pour
// la même révision confirmée, sauf changement réel (dirty/pending/
// publication) ou demande explicite (force/verify). La confirmation
// Drive (crochet vert) n’est jamais retardée par ce garde.
const LIST_CALM_MS=5*60*1000,listCalmStampsV3021=new Map();
function listCalmDecisionV3021({now=Date.now(),stamp,identity,dirty=false,pending=false,publication=false,force=false,verify=false}={}){return !force&&!verify&&!dirty&&!pending&&!publication&&!!identity&&stamp?.identity===identity&&Number.isFinite(stamp.at)&&now-stamp.at>=0&&now-stamp.at<LIST_CALM_MS;}
function listCalmIdentityV3021(id){const entry=engineListsV2754.get(key(id));return confirmedListFormatV2885(entry)&&!entry.invalidated?JSON.stringify([key(id),entry.revision,entry.pdf.fileId,entry.pdf.driveRevision]):'';}
function listCalmV3021(id,force=false,verify=false){const k=key(id),entry=engineListsV2754.get(k);return listCalmDecisionV3021({stamp:listCalmStampsV3021.get(k),identity:listCalmIdentityV3021(id),dirty:needsUpdate(k),pending:waiting(id)||!!enginePendingRowsV2754.get(k)?.size,publication:listPublicationPendingV2885(entry)||externalConflict(entry),force,verify});}
function rememberListCalmV3021(id){const identity=listCalmIdentityV3021(id),k=key(id);if(identity&&!needsUpdate(k)&&!waiting(id)&&!enginePendingRowsV2754.get(k)?.size)listCalmStampsV3021.set(k,{identity,at:Date.now()});}
// Nettoyage hérité candidate 12 : au démarrage/resélection, une tâche
// « Vérification en attente » héritée (compteurs reviews/changes ou
// minuteur) ne se nettoie que si la Liste est confirmée ET que
// l'empreinte des sources est identique au reçu de confirmation.
// Toute vraie attente (envoi, publication, conflit, problème,
// travail en cours, pause) bloque le nettoyage : rien n'est masqué.
function listInheritedCalmDecisionV3021({identity='',stateFileId='',entryFileId='',receiptFingerprint='',fingerprint='',pending=false,publication=false,issue=false,running=false,paused=false}={}){return !!identity&&!!stateFileId&&stateFileId===entryFileId&&!!fingerprint&&receiptFingerprint===fingerprint&&!pending&&!publication&&!issue&&!running&&!paused;}
function cleanupInheritedListCalmV3021(id){
 if(!id||!canRead())return false;restoreClient(id);const k=key(id),entry=engineListsV2754.get(k),state=states.get(k);
 const running=jobs.has(k)||refreshFlightsV2792.has(k)||engineImportsV2754.has(k)||engineListFlightsV2754.has(k);
 const ok=listInheritedCalmDecisionV3021({identity:listCalmIdentityV3021(id),stateFileId:state?.status==='ready'?String(state.fileId||''):'' ,entryFileId:String(entry?.pdf?.fileId||''),receiptFingerprint:remembered(id)?.fingerprint||'',fingerprint:clientFingerprint(id),pending:waiting(id)||!!enginePendingRowsV2754.get(k)?.size,publication:listPublicationPendingV2885(entry)||externalConflict(entry),issue:!!(journalErrorsV20261028.get(k)||failed.get(k)?.message),running,paused:isPaused(k)});
 if(!ok)return false;
 if(needsUpdate(k)||manualChecksCDQ.has(k)||manualIssuesCDQ.has(k))return false;
 const hadTimer=clientTimers.has(k);
 if(hadTimer){clearTimeout(clientTimers.get(k));clientTimers.delete(k);clientTimerDeadlinesV2770.delete(k);}
 
 listCalmStampsV3021.set(k,{identity:listCalmIdentityV3021(id),at:Date.now()});
 if(hadTimer){persistClient(id);publishBackground();}
 return true;
}
const hydrated=new Set(),reviews=new Map(),reviewReceipts=new Map(),pausedClients=new Set();
const previewJobs=new Map(),previews=new Map(),waitChecks=new Map(),warmIndexes=new Set();
/* Lot GEL-2 (30.45) : cadence minimale entre deux vérifications AUTOMATIQUES
   d'une même attente. Une attente qui ne peut pas être acquittée ne doit pas
   relancer la machine (lectures IndexedDB + republication de présence +
   re-signalement du panneau) à chaque événement d'inactivité ou mutation :
   sans plafond, la tâche reste « en cours » en permanence et les vues espace
   de travail repeignent sans fin (voir RAPPORT-GEL-2.md). Les appels forcés
   (Réconcilier manuel) et ceux du flux d'envoi (acceptRetained) ne sont pas
   plafonnés. */
const waitAutoCheckAtV3045=new Map(),WAIT_AUTO_CHECK_MIN_MS_V3045=60000;
const engineListsV2754=new Map(),engineImportsV2754=new Map(),engineListFlightsV2754=new Map(),enginePendingRowsV2754=new Map(),engineDataAcksV2754=new Map(),engineRetiredRequestsV2754=new Map();
const engineV2754=()=>window.cdqReportEngineSelectorV2754?.enabled?window.cdqReportEngineSelectorV2754:null;
const peerScans=new Map();
const listDeletionTickets2961=new Map(),listTrace2961=listPhaseTrace2961();
window.cdqBalanceListTimingsV2961={snapshot:listTrace2961.snapshot};
const cdqListProgressV2778=new Map();
function cdqListProgressStepV2778(id,value,label,terminal='',restart=false){
 if(!id||!canRead())return;
 if(String(id)!==String(client())||document.hidden){
  const k=key(id),owner=calibrationIdentity().email,last=cdqListProgressV2778.get(k);
  if(!terminal&&Number.isFinite(value))value=Math.max(last?.owner===owner?last.value||0:0,value);
  if(terminal){
   if(last?.owner===owner && last.seq && last.seq===window.cdqProgressStateV2293?.seq){
    if(terminal==='ready')window.cdqProgressDoneV2293?.('Liste de balance prête et confirmée sur Drive',last.seq,{confirmed:true});
    else if(terminal==='error')window.cdqProgressFailV2293?.(label,last.seq);
    else if(terminal==='cancelled')window.cdqActivityStatusV2745?.reset();
   }
   cdqListProgressV2778.delete(k);
  }else cdqListProgressV2778.set(k,{...(last?.owner===owner?last:{}),owner,value,label});
  window.cdqPendingTasksV20261112?.localChanged?.();return;
 }
 const k=key(id),owner=calibrationIdentity().email;let entry=cdqListProgressV2778.get(k);
 if(entry&&entry.owner!==owner){cdqListProgressV2778.delete(k);entry=null;}
 if(entry?.failed&&!terminal){if(!restart)return;cdqListProgressV2778.delete(k);entry=null;}
 if(!entry&&terminal)return;
 if(!entry?.seq){const seq=window.cdqProgressStartV2293?.('Liste de balance — '+(label||'préparation'),k);if(!seq)return;entry={owner,seq,value:0};cdqListProgressV2778.set(k,entry);}
 // The percentage stays monotonic; the label must still describe the current phase.
 if(!terminal&&Number.isFinite(value))value=Math.max(entry.value,value);
 entry.label=label;window.cdqPendingTasksV20261112?.localChanged?.();
 const amount=Number(value);if(Number.isFinite(amount))entry.value=Math.max(entry.value,Math.min(99,Math.floor(amount)));
 if(terminal==='cancelled'){if(window.cdqProgressStateV2293?.seq===entry.seq)window.cdqActivityStatusV2745?.reset();cdqListProgressV2778.delete(k);return;}
 if(terminal==='error'){window.cdqProgressFailV2293?.('Liste de balance — '+(label||'Erreur'),entry.seq);entry.failed=true;return;}
 if(terminal==='ready'){window.cdqProgressDoneV2293?.('Liste de balance prête et confirmée sur Drive',entry.seq,{confirmed:true});cdqListProgressV2778.delete(k);return;}
 window.cdqProgressSetV2293?.(entry.value,'Liste de balance — '+label,entry.seq);
}

function reportListReadProgressV20261028(id,{done,total,active=[],phase}){
 if(phase==='stabilizing'){cdqListProgressStepV2778(id,78,'Changement détecté; une nouvelle vérification des sources est en cours…');return;}
 const pending=active[0];
 const label='Analyse des rapports '+done+' / '+total+(pending?' — '+pending.name+' ('+Math.floor(pending.elapsedMs/1000)+' s)':'');
 cdqListProgressStepV2778(id,20+Math.round((Number(done)||0)/Math.max(1,Number(total)||1)*57),label);
}

const listConflictNoticeV2755='La copie Drive reste consultable. La liste doit être vérifiée avant sa mise à jour.';
const listFormatVersionV2885=2885;
function confirmedListFormatV2885(result){
 const pdf=result?.pdf;return result?.reconciliationRequired!==true&&result?.indexFormatVersion===listFormatVersionV2885&&pdf?.formatVersion===listFormatVersionV2885&&pdf.status==='confirmed'&&!!pdf.fileId&&!!pdf.driveRevision&&Number.isSafeInteger(result.revision)&&result.revision>0&&pdf.revision===result.revision;
}
function listPublicationPendingV2885(entry){return ['pending','running'].includes(entry?.publicationStatusV2885||entry?.pdf?.status);}
function preparedExternalRevisionV2885(result,clientId,fileId){
 const proof=result?.externalRevision;
 if(result?.ok!==true||result.baselineComplete!==true||String(result.clientId)!==String(clientId)||result.reconciliationRequired!==true||result.externalImportPrepared!==true||!fileId||String(result.pdf?.fileId)!==String(fileId)||String(proof?.fileId)!==String(fileId)||typeof proof?.driveRevision!=='string'||!proof.driveRevision.trim()||typeof proof?.sha256!=='string'||!(/^[a-f0-9]{64}$/i).test(proof.sha256)||!Number.isSafeInteger(proof?.size)||proof.size<=0)return null;
 return {fileId:String(fileId),driveRevision:proof.driveRevision,sha256:proof.sha256.toLowerCase(),size:proof.size};
}
// A local report receipt starts one read-only observation. Manual reconciliation keeps priority.
const lastListResponses=new WeakMap();
const listSaveReceipts=new Map(),saveStarts2955=new Map();

const pendingAuthorityReads=new Map();
// Share only an in-flight read in the same account, client and change generation.
function readCurrentList(api,id) {
 const k=key(id),version=epoch,change=changes.get(k)||0,existing=pendingAuthorityReads.get(k);
 if(existing&&existing.api===api&&existing.version===version&&existing.change===change)return existing.promise;
 const read={api,version,change};
 read.promise=api.call('list',{clientId:String(id)}).finally(()=>{
   if(pendingAuthorityReads.get(k)===read)pendingAuthorityReads.delete(k);
 });
 pendingAuthorityReads.set(k,read);
 return read.promise;
}
function confirmedSaveBaseline(result,id) {
 if(!confirmedListFormatV2885(result)||result.pdf.errorCode)return null;
 const before=sourceRevisions(result,id,true);
 return before&&{listId:result.reportId,listFile:result.pdf.fileId,folder:result.destinationId,
     revision:result.revision,before:[...before]};
}
// Une création locale peut recevoir la preuve moteur avant que sa copie
// fields_<UUID> ne soit acquittée. Une lecture anticipée serait rejetée par
// waiting(id), puis déclencherait une seconde analyse complète inutile.
const deferredListReceipts3086=new WeakMap(),resumedListReceipts3090=new WeakMap();
function resumeListReceipt3086(id,k,pending,token,d){
 const receipt=deferredListReceipts3086.get(pending);
 if(!receipt)return;
 deferredListReceipts3086.delete(pending);
 const {ticket}=receipt;
 if(token!==receipt.token||pending.size||saveWaits.get(k)!==pending||
    ticket.epoch!==epoch||ticket.clientId!==id||ticket.file!==String(d.fileId||d.id||'')||
    ticket.fileRevision!==(d.modifiedTime||d.dateModification||d.revision)||
    enginePendingRowsV2754.get(k)?.size||listSaveReceipts.has(k))return;
 resumedListReceipts3090.set(ticket,{pending,token});
 startListObservation3086(id,k,ticket);
}
function rememberListSave(id,d) {
 if(!d.saveId||!d.reportId)return;
 const k=key(id),entry=engineListsV2754.get(k),state=states.get(k);
 const startKey=JSON.stringify([k,d.reportId]),start=saveStarts2955.get(startKey);
 const proof=start?.saveId===d.saveId?start.proof:entry?.saveBaseline2955;
 saveStarts2955.delete(startKey);
 // Another local PDF still needs a receipt. Its final acknowledgement will verify
 // the entire list; an intermediate tree cannot certify this client.
 if(enginePendingRowsV2754.get(k)?.size)return;
 const ticket={clientId:id,report:d.reportId,reportRevision:d.revision,file:d.pdf.fileId,
   fileRevision:d.pdf.driveRevision,name:entry?.clientName||root(id)?.nom||root(id)?.name,
   listId:proof?.listId||entry?.reportId,listFile:proof?.listFile||state?.fileId,
   folder:proof?.folder||state?.folderId,prior:proof,start:Date.now(),epoch};
 const pending=saveWaits.get(k),token='fields_'+d.saveId;
 if(pending?.size===1&&pending.values().next().value===token){
   deferredListReceipts3086.set(pending,{ticket,token});
   return;
 }
 startListObservation3086(id,k,ticket);
}
function startListObservation3086(id,k,ticket){
 listSaveReceipts.set(k,ticket);
 // Start after the other listeners have applied this acknowledgement.
 ticket.promise=Promise.resolve().then(()=>observeSavedList(id,k,ticket)).catch(error=>{
   // Un délai qui dépasse la fenêtre de la sonde reste valable pour sa relève.
   if(listSaveReceipts.get(k)===ticket&&epoch===ticket.epoch&&key(id)===k&&isBusyPublication2919(error)){
     ticket.retryAt3096=Date.now()+Math.max(1500,Number(error?.retryAfterMs)||0);
   }
   return null;
 }).finally(()=>{
   if(listSaveReceipts.get(k)===ticket)listSaveReceipts.delete(k);
 });
 ticket.promise.then(ready=>{
   if(ready||epoch!==ticket.epoch||key(id)!==k||listSaveReceipts.has(k)||!needsUpdate(k))return;
   if(ticket.retryAt3096>Date.now()){
     // Le même verrou couvre aussi les minuteurs déjà armés pour cette révision.
     const stamp=clientFingerprint(id)+'|saved:'+(changes.get(k)||0),prior=failed.get(k);
     if(prior?.stamp!==stamp)failed.set(k,{stamp,transient:true,retryAt:ticket.retryAt3096});
     else if(prior.retryAt)prior.retryAt=Math.max(prior.retryAt,ticket.retryAt3096);
     // Seule une réponse de publication reconnue, liée à ce rapport,
     // prolonge le suivi visuel. Un simple refus temporaire ne suffit pas.
     const wait=failed.get(k);
     if(wait?.transient&&ticket.livePublication3097===ticket.retryAt3096)
       wait.livePublication3097={epoch,change:changes.get(k)||0,until:ticket.retryAt3096};
   }
   scheduleClient(id);
 });
}
async function observeSavedList(id,k,ticket) {
 const api=engineV2754();
 const active=()=>ticket.epoch===epoch&&listSaveReceipts.get(k)===ticket&&key(id)===k&&
   api&&api===engineV2754()&&canWrite()&&queueOwner()&&navigator.onLine!==false&&
   Date.now()-ticket.start<28000&&!isPaused(k)&&!deferForDeletion(id)&&!enginePendingRowsV2754.get(k)?.size;
 const guard=()=>{if(!active())throw Error('Observation terminée');};
 if(!active())return null;
 // Read the latest server context even after an upgrade or an idle client session.
 // Une consultation peut croiser la publication. Une seule seconde lecture
 // est admise, toujours sur ce compte et sous réserve du délai du moteur.
 let retriedBusy=false;
 // Mémoriser le délai au retour réseau, même sur la dernière réponse ou
 // après expiration de la fenêtre. La relève garde la même révision.
 let result;
 const readWithDeadline=async read=>{
   const reply=await read(),pdf=reply?.pdf;
   const probe=reply?.attenteListe3088===true&&reply.ok===true&&reply.kind==='list'&&reply.engine===2754&&
     reply.clientId===id&&reply.reportId===ticket.listId&&reply.revision===result?.revision;
   if((probe||sameSaveContext(ticket,reply))&&['pending','running'].includes(pdf?.status)&&
      !pdf.errorCode&&Number.isFinite(pdf.retryAfterMs)&&pdf.retryAfterMs>0){
     ticket.retryAt3096=Date.now()+pdf.retryAfterMs;
     ticket.livePublication3097=ticket.retryAt3096;
   }
   return reply;
 };
 const readWhenAvailable=async read=>{
   try{return await readWithDeadline(read);}
   catch(error){
     if(isBusyPublication2919(error))ticket.retryAt3096=Date.now()+Math.max(1500,Number(error?.retryAfterMs)||0);
     guard();
     if(retriedBusy||!/(?:^|\b)PUBLICATION_BUSY\b/.test(String(error?.code||error?.message||error)))throw error;
     const pause=Math.max(1500,Number(error?.retryAfterMs)||0);
     if(Date.now()-ticket.start+pause>=28000)throw error;
     retriedBusy=true;
     await new Promise(resolve=>setTimeout(resolve,pause));guard();
     return readWithDeadline(read);
   }
 };
 result=await readWhenAvailable(()=>readCurrentList(api,id));guard();
 if(!sameSaveContext(ticket,result)||ticket.prior&&result.revision>ticket.prior.revision+1)return null;
 ticket.listId=result.reportId;ticket.listFile=result.pdf.fileId;ticket.folder=result.destinationId;
 // Start the exhaustive Drive inventory only for an authority response which
 // contains the exact saved report. It can overlap publication of that list.
 let inventory,legacy=false;
 const readInventory=()=>readListSnapshot2955({clientId:id,fileId:ticket.listFile,bootstrap:false,uniqueList:true,inventory3098:true,
   listDestinationId:ticket.folder,stillCurrent:active,guard,rpc:(name,...args)=>call(name,...args)})
   .then(value=>({value}),()=>({value:null}));
 for(let i=0;i<9;i++){
   guard();
   if(!inventory&&sameSaveContext(ticket,result)&&result.pdf.status!=='conflict'&&
      result.managedReports?.some(row=>row.clientId===id&&row.reportId===ticket.report&&
       row.fileId===ticket.file&&row.revision===ticket.reportRevision&&row.pdf?.status==='confirmed'&&
       row.pdf.fileId===ticket.file&&row.pdf.revision===ticket.reportRevision&&row.pdf.driveRevision===ticket.fileRevision))
     inventory=readInventory();
   if(confirmedListFormatV2885(result)&&matchesReceipt(ticket,result))break;
   // Revisions increase monotonically. A superseded ticket cannot verify a later save.
   if(ticket.prior&&result.revision>ticket.prior.revision+1)return null;
   if(!sameSaveContext(ticket,result)||result.pdf.status==='conflict')return null;
   const delay=Math.max(visibleListReadV2872(id)?1400:2500,Number(result.pdf?.retryAfterMs)||0);
   if(Date.now()-ticket.start+delay>=28000)return null;
   await new Promise(resolve=>setTimeout(resolve,delay));guard();
   // Une sonde ne confirme rien. Garder les sources d'origine jusqu'à
   // réception des lignes complètes et des deux preuves Drive ci-dessous.
   if(!legacy&&result.suiviListe3088===true&&['pending','running'].includes(result.pdf.status)&&
      !result.pdf.errorCode&&Number.isSafeInteger(result.revision)&&result.revision>0){
     let next;
     try{next=await readWhenAvailable(()=>api.call('list',{clientId:id,reportId:result.reportId,attenteListe3088:result.revision}));}
     catch(error){
       guard();
       if(!/^(?:Error:\s*)?INVALID_ENGINE_REQUEST$/.test(String(error?.code||error?.message||error)))throw error;
       legacy=true;result=await readWithDeadline(()=>readCurrentList(api,id));continue;
     }
     guard();
     if(next?.attenteListe3088===true){
       const pdf=next.pdf;
       if(next.ok!==true||next.kind!=='list'||next.engine!==2754||next.clientId!==id||
          next.reportId!==result.reportId||next.revision!==result.revision||
          !['pending','running'].includes(pdf?.status)||pdf.errorCode||
          !Number.isFinite(pdf.retryAfterMs)||pdf.retryAfterMs<0)return null;
       result={...result,pdf:{...result.pdf,status:pdf.status,retryAfterMs:pdf.retryAfterMs}};
     }else result=next;
   }else result=await readWhenAvailable(()=>readCurrentList(api,id));
 }
 guard();if(!confirmedListFormatV2885(result)||!matchesReceipt(ticket,result))return null;
 const snapshot=(await (inventory||readInventory())).value;guard();
 if(!snapshot||!matchesSources(snapshot,result,ticket))return null;
 // The inventory may have started before the list PDF was replaced. Re-read its
 // actual destination and the engine in parallel before recording completion.
 const change=changes.get(k)||0,fingerprint=clientFingerprint(id);
 const [folder,record]=await readWhenAvailable(()=>Promise.all([
   call('obtenirContenuDossierParesseux',ticket.folder,id),
   refreshEngineListV2754(id,{hydrate:true,deferReady:true})
 ]));
 guard();
 const entry=record?.engineBaselineV2754,final=entry&&lastListResponses.get(entry);
 if(!entry||entry!==engineListsV2754.get(k)||states.get(k)!==record||!confirmedListFormatV2885(final)||
    !matchesReceipt(ticket,final)||!matchesSources(snapshot,final,ticket)||!confirmedFolder(folder,ticket,final)||
    result.revision!==final.revision||result.pdf.driveRevision!==final.pdf.driveRevision||
    waiting(id)||reviews.get(k)?.size||enginePendingRowsV2754.get(k)?.size||peerScans.has(k)||
    engineImportsV2754.has(k)||jobs.has(k)||change!==(changes.get(k)||0)||fingerprint!==clientFingerprint(id))return null;
 const verified={...entry,invalidated:false,fingerprint};lastListResponses.set(verified,final);
 engineListsV2754.set(k,verified);
 const ready={...record,engineBaselineV2754:verified};states.set(k,ready);
 satisfied.set(k,change);failed.delete(k);remember(id,fingerprint);persistClient(id);rememberListCalmV3021(id);
 ticket.confirmed3092=true;
 finishEngineListProgressV2872(id,ready);publishBackground();
 paint(id,'Liste à jour · Révision '+final.revision+' confirmée sur Drive');
 return ready;
}

function rememberListDeletion2961(detail){
 if(owner!==calibrationIdentity().email)reset();
 const id=String(detail?.clientId||'');if(!id||detail.owner!==calibrationIdentity().email)return;
 const k=key(id),previous=listDeletionTickets2961.get(k);
 if(previous){if(previous.requestId!==detail.requestId)previous.blocked=true;return;}
 const entry=engineListsV2754.get(k),baseline=entry&&lastListResponses.get(entry);
 if(!entry||entry.invalidated||waiting(id)||enginePendingRowsV2754.get(k)?.size)return;
 const ticket=deletionTicket2961(detail,baseline,{owner:calibrationIdentity().email,epoch,name:entry.clientName||root(id)?.nom||root(id)?.name});
 if(ticket)listDeletionTickets2961.set(k,ticket);
}

async function observeEmptyDeletion2961(id,initialRecord){
 const k=key(id),ticket=listDeletionTickets2961.get(k),api=engineV2754();
 if(!ticket||ticket.blocked||!ticket.settled)return null;
 const change=changes.get(k)||0,fingerprint=clientFingerprint(id);
 const active=()=>ticket.epoch===epoch&&key(id)===k&&listDeletionTickets2961.get(k)===ticket&&
   api===engineV2754()&&canWrite()&&queueOwner()&&navigator.onLine!==false&&Date.now()>=ticket.start&&Date.now()-ticket.start<300000&&
   !isPaused(k)&&!deferForDeletion(id)&&!waiting(id)&&!reviews.get(k)?.size&&!enginePendingRowsV2754.get(k)?.size&&
   !peerScans.has(k)&&!engineImportsV2754.has(k)&&!jobs.has(k)&&change===(changes.get(k)||0)&&fingerprint===clientFingerprint(id);
 if(!active())return null;
 const guard=()=>{if(!active())throw Object.assign(Error('Le contexte de la liste a changé.'),{code:'LIST_CONTEXT_CHANGED'});};
 let finalRecord;
 const checked=await confirmEmptyDeletion2961({ticket,initial:lastListResponses.get(initialRecord?.engineBaselineV2754),guard,
   measure:listTrace2961.measure,
   readRecords:async()=>{const local=await api.client();guard();return local.metadata({clientId:id});},
   readSnapshot:()=>{cdqListProgressStepV2778(id,20,'Vérification complète des rapports après suppression…');return readListSnapshot2955({clientId:id,fileId:ticket.listFile,bootstrap:false,uniqueList:true,listDestinationId:ticket.folder,stillCurrent:active,guard,rpc:(name,...args)=>call(name,...args)}).catch(error=>{if(error?.message==='La liste a été déplacée, remplacée ou supprimée.')return null;throw error;});},
   readFolder:()=>{cdqListProgressStepV2778(id,96,'Confirmation finale de la liste vide sur Drive…');return call('obtenirContenuDossierParesseux',ticket.folder,id);},
   readList:async()=>{finalRecord=await refreshEngineListV2754(id,{hydrate:true,deferReady:true});return finalRecord?.engineBaselineV2754&&lastListResponses.get(finalRecord.engineBaselineV2754);}
 });
 if(!checked)return null;guard();
 const entry=finalRecord?.engineBaselineV2754;
 if(!entry||entry!==engineListsV2754.get(k)||states.get(k)!==finalRecord)return null;
 const verified={...entry,invalidated:false,fingerprint};lastListResponses.set(verified,checked.result);
 engineListsV2754.set(k,verified);const ready={...finalRecord,engineBaselineV2754:verified};states.set(k,ready);
 listDeletionTickets2961.delete(k);deletionChecks3053.delete(k);satisfied.set(k,change);failed.delete(k);remember(id,fingerprint);persistClient(id);rememberListCalmV3021(id);
 finishEngineListProgressV2872(id,ready);publishBackground();return ready;
}

async function refreshEngineLocation2961(id,record){
 if(!record||listPublicationPendingV2885(record.engineBaselineV2754))return record;
 const k=key(id),version=epoch,change=changes.get(k)||0,api=engineV2754();
 const result=lastListResponses.get(record.engineBaselineV2754);
 if(!result?.destinationId)throw Object.assign(Error('La destination de la liste est incomplète.'),{code:'ENGINE_LIST_INCOMPLETE'});
 cdqListProgressStepV2778(id,8,'Vérification de l’emplacement de la liste sur Drive…');
 const [rootReply,folderReply]=await listTrace2961.measure('location-read',()=>Promise.all([
   call('obtenirContenuDossierParesseux',id,id),call('obtenirContenuDossierParesseux',result.destinationId,id)
 ]));
 if(version!==epoch||key(id)!==k||api!==engineV2754()||change!==(changes.get(k)||0)||!canWrite()||!queueOwner()||deferForDeletion(id))
   throw Object.assign(Error('Le contexte de la liste a changé.'),{code:'LIST_CONTEXT_CHANGED'});
 if(!listRepairNeeded2961(result,rootReply,folderReply)&&
    !(result.pdf?.status==='conflict'&&['DRIVE_NOT_FOUND','CONFLICT_REPORT_SCOPE','CONFLICT_DRIVE_REVISION','EDIT_NOT_AUTHORIZED'].includes(result.pdf.errorCode)))return record;
 cdqListProgressStepV2778(id,8,'Changement de la liste détecté; vérification du reçu Drive…');
 return refreshEngineListV2754(id,{repair:true,deferReady:true});
}

function engineRowsV2754(items){return balanceDisplayRowsV2751((items||[]).map(row=>({...row,id:String(row.fileId||row.id||row.reportId),source:row.source||row.name||'',revision:row.pdf?.driveRevision||row.revision,conformity:row.conformity||({'Conforme':'conforming','Non conforme':'nonconforming'})[row.conformite]||'unknown',local:row.pdf?.status!=='confirmed'&&row.pdf?.status!=='legacy'})));}
function engineCurrentV2754(id){
 const api=engineV2754(),entry=engineListsV2754.get(key(id));if(!api||!entry?.fingerprint||entry.invalidated||entry.reconciliationRequired||!confirmedListFormatV2885(entry))return false;
 const fingerprint=clientFingerprint(id);if(fingerprint===entry.fingerprint)return true;
 try{
  const managed=new Map(entry.managed||[]),before=JSON.parse(entry.fingerprint),after=JSON.parse(fingerprint);
  if(!managed.size)return false;
  // Only exact engine-confirmed file revisions may bypass a source scan. An
  // external edit of one of those files still invalidates the imported index.
  const currentIds = new Set(after.map(row => row[0]));
  for (const [id] of before) if (managed.has(id) && !currentIds.has(id)) return false;
  for(const row of after)if(managed.has(row[0])&&(row[1]!=='PDF'||row[2]!==managed.get(row[0])))return false;
  const external=rows=>rows.filter(row=>!managed.has(row[0]));
  return JSON.stringify(external(before))===JSON.stringify(external(after));
 }catch{return false;}
}
function engineMergedRowsV2754(id,items){
 const pending=[...(enginePendingRowsV2754.get(key(id))||new Map()).values()];
 const reportIds=new Set(pending.map(row=>row.reportId)),fileIds=new Set(pending.map(row=>row.id));
 return balanceDisplayRowsV2751(engineRowsV2754(items).filter(row=>!reportIds.has(row.reportId)&&!fileIds.has(row.id)).concat(pending));
}
// Avis de l’enregistrement courant uniquement. Une liste affichée ou une
// projection locale ne prouvent pas la présence de cette révision du PDF.
function reportListNotice3098(id,record){
 const k=key(id),entry=record.engineBaselineV2754,result=lastListResponses.get(entry);
 if(!result||engineListsV2754.get(k)!==entry||entry.invalidated||entry.externalImportPendingV2885||
    entry.inventoryRequired3096||needsUpdate(k)||!confirmedListFormatV2885(result)||
    entry.revision!==result.revision||entry.reportId!==result.reportId||
    entry.pdf.fileId!==result.pdf.fileId||entry.pdf.driveRevision!==result.pdf.driveRevision||
    record.folderId!==result.destinationId||record.fileId!==result.pdf.fileId||
    record.updatedAt!==result.pdf.driveRevision)return;
 const account=calibrationIdentity().email;
 window.cdqPendingTasksV20261112?.confirmList3098?.(account,String(id),receipt=>
   receipt.clientId===String(id)&&receipt.saveId&&engineDataAcksV2754.get(k)?.get(receipt.report)===receipt.saveId&&
   !engineRetiredRequestsV2754.get(k)?.has(receipt.saveId)&&
   confirmedReportRevisionsV2767.get(JSON.stringify([account,String(id),receipt.file]))===receipt.reportRevision&&
   matchesReceipt(receipt,result)&&engineCurrentV2754(id));
}
function finishEngineListProgressV2872(id,record){
 if(restoredReports3065.get(key(id))?.size){paint(id,restoreMessage3065);return;}
 if(waiting(id)||enginePendingRowsV2754.get(key(id))?.size)return;
 if(confirmedListFormatV2885(record?.engineBaselineV2754))peerScans.delete(key(id));
 if(!deferForDeletion(id)&&!record?.reconciliationRequired&&confirmedListFormatV2885(record?.engineBaselineV2754)
    &&engineCurrentV2754(id)&&!needsUpdate(key(id))&&!waiting(id)
    &&!enginePendingRowsV2754.get(key(id))?.size){
  cdqListProgressStepV2778(id,100,'Confirmée','ready');paint(id,'Liste à jour · '+(record.count||0)+' balance(s)');
  // Un problème d’affichage ne doit jamais remettre un envoi dans la file.
  try{reportListNotice3098(id,record);}catch{}
 }
}
// Le retour de la corbeille peut survenir après le retrait de la dernière ligne du client.
// Le cache du PDF du rapport ne prouve pas la réédition du PDF de liste.
const restoredReports3065=new Map();
const restoreChecks3068=new Map();
function clearRestoreCheck3068(k){
 const check=restoreChecks3068.get(k);
 if(check?.timer!=null)clearTimeout(check.timer);
 restoreChecks3068.delete(k);
}
// Le moteur peut encore renvoyer la liste publiée avant la restauration.
// Relire seulement cette liste, sans verrouiller la file ni demander de réécriture.
function scheduleRestoreCheck3068(id){
 const k=key(id),stamp=epoch,rows=restoredReports3065.get(k);
 if(!rows?.size){clearRestoreCheck3068(k);return;}
 const current=()=>stamp===epoch&&key(id)===k&&rows===restoredReports3065.get(k)&&rows.size&&
   canRead()&&navigator.onLine!==false&&!isPaused(k)&&!deferForDeletion(id)&&
   confirmedListFormatV2885(engineListsV2754.get(k));
 const check=restoreChecks3068.get(k)||{count:0,timer:null};
 if(check.timer!=null||!current())return;
 const delay=[3000,6000,12000,24000,30000,30000][check.count];
 if(!delay){paint(id,'Ligne restaurée à vérifier dans la liste. Utilisez Actualiser.',true);return;}
 restoreChecks3068.set(k,check);
 check.timer=setTimeout(async()=>{
   if(restoreChecks3068.get(k)!==check)return;
   check.timer=null;
   if(!current())return;
   check.count++;
   try{
     if(!engineListFlightsV2754.has(k))await refreshEngineListV2754(id,{deferReady:true});
   }catch(error){
     if(!current())return;
     if(!isBusyPublication2919(error)){paint(id,error?.listNotice3069||'Vérification de la ligne restaurée interrompue. Utilisez Actualiser.',true);return;}
   }
   if(stamp!==epoch||key(id)!==k||!canRead())return;
   if(restoreChecks3068.get(k)===check)scheduleRestoreCheck3068(id);
   publishBackground();
 },delay);
}
const restoreMessage3065='Rapport restauré. Présence dans la liste de balances à confirmer.';
function waitRestored3065(k,r){
 if(!r||typeof r.reportId!=='string'||!r.reportId||typeof r.fileId!=='string'||!r.fileId||
    !Number.isSafeInteger(r.reportRevision)||r.reportRevision<1)return false;
 const rows=restoredReports3065.get(k)||new Map();
 const old=rows.get(r.reportId);
 if(old&&old.reportRevision>=r.reportRevision)return false;
 rows.set(r.reportId,{reportId:r.reportId,fileId:r.fileId,reportRevision:r.reportRevision});
 clearRestoreCheck3068(k);restoredReports3065.set(k,rows);return true;
}
function reconcileRestored3065(k,id,result){
 const pending=restoredReports3065.get(k);
 if(!pending||result?.clientId!==String(id)||!confirmedListFormatV2885(result)||!Array.isArray(result.items))return;
 for(const row of result.items){
  const r=pending.get(row.reportId);
  if(!r||row.deleted||row.pdf?.status!=='confirmed'||row.pdf.fileId!==r.fileId||
     !row.pdf.driveRevision||!Number.isSafeInteger(row.revision)||row.revision<r.reportRevision||
     row.pdf.revision!==row.revision)continue;
  pending.delete(r.reportId);
 }
 if(!pending.size){restoredReports3065.delete(k);clearRestoreCheck3068(k);}
}
function verifyListReceipt(result,id,current){
 if(result.clientId!=null&&String(result.clientId)!==String(id)||!Number.isSafeInteger(result.revision)||result.revision<1){
  throw Object.assign(Error('Les données reçues ne correspondent pas à cette liste de balances.'),{code:'INVALID_LIST_RESPONSE'});
 }
 if(current?.revision>result.revision&&(!current.reportId||!result.reportId||current.reportId===result.reportId)){
  throw Object.assign(Error('Une version plus récente de la liste est déjà disponible.'),{code:'STALE_LIST_RESPONSE'});
 }
}
// A persisted wait may already have used the entire polling budget. A restart
// or reconnection permits one read-only check, never another polling cycle.
const resumedLists3007=new WeakSet();
let lastBackgroundList3007='';
function exhaustedList3007(entry){
 return listPublicationPendingV2885(entry)&&Number.isSafeInteger(entry.polls)&&entry.polls>0&&
    Number.isFinite(entry.publicationWaitMs)&&entry.publicationWaitMs>=256500;
}
function markListResume3007(entry){
 if(exhaustedList3007(entry))resumedLists3007.add(entry);
}
// Read only the current account's saved waits, after the first screen is ready.
// Work in small batches and do not start scans, imports or writes to Drive.
let coldListPass3007=null;
function resumeJournals3007(){
 if(!canWrite()||!queueOwner()||!engineV2754()||navigator.onLine===false||document.hidden)return;
 const account=calibrationIdentity().email,version=epoch;
 if(coldListPass3007?.version===version&&coldListPass3007.account===account)return;
 const pass=coldListPass3007={account,version};
 const prefix='cdqBalanceListJournalV2730:'+account+'|';
 const valid=()=>coldListPass3007===pass&&epoch===version&&calibrationIdentity().email===account&&
   canWrite()&&queueOwner()&&navigator.onLine!==false&&!document.hidden&&!!engineV2754();
 const ids=[];
 let cursor=0,limit;
 const proceed=async()=>{
   if(!valid()){if(coldListPass3007===pass)coldListPass3007=null;return;}
   try{
     if(limit===undefined)limit=localStorage.length;
     const end=Math.min(limit,cursor+8);
     while(cursor<end){
       const name=localStorage.key(cursor++);
       if(!name?.startsWith(prefix))continue;
       const id=name.slice(prefix.length),k=key(id);
       if(!hydrated.has(k)){
         const data=localStorage.getItem(name);
         if(!data?.includes('"publicationWaitMs"'))continue;
         let journal;
         try{journal=JSON.parse(data);}catch{continue;}
         if(!exhaustedList3007(journal?.ready?.engineBaselineV2754))continue;
         restoreClient(id);
       }
       if(resumedLists3007.has(engineListsV2754.get(k)))ids.push(id);
     }
     if(cursor>=limit&&ids.length){
       const reads=ids.splice(0,2).map(id=>resumeList3007(id));
       await Promise.allSettled(reads);
     }
     if(cursor<limit||ids.length)setTimeout(proceed,32);
   }catch{if(coldListPass3007===pass)coldListPass3007=null;}
 };
 setTimeout(proceed,350);
}
// Une fermeture peut intervenir entre l’écriture du reçu dans IndexedDB et
// sa notification au suivi de liste. Le reçu prouve une sauvegarde précise.
// Le numéro de rapport seul ne distingue pas deux éditions de la même balance.
function receiptForPending3088(row,record,id,account){
 const ctx=record?.context,pdf=record?.pdf,token=row?.saveId;
 if(!account||!id||!row?.reportId||!token||record?.account!==account||
    ctx?.clientId!==id||ctx.reportId!==row.reportId||record.payload?.requestId!==token||
    record.confirmedRequestIdV2816!==token||record.observationOnlyV2784||record.deleted||
    record.blocked||record.error||record.remoteDeletedV2784||record.unresolvedAncestorV20261103||
    record.pending!==false||record.dataSaved!==true||pdf?.status!=='confirmed'||
    !pdf.fileId||!pdf.driveRevision||!Number.isSafeInteger(record.serverRevision)||
    record.serverRevision<1||pdf.revision!==record.serverRevision||
    ctx.fileId&&ctx.fileId!==pdf.fileId||row.id!==row.reportId&&row.id!==pdf.fileId)return null;
 return {owner:account,clientId:id,sourceId:row.id,reportId:row.reportId,saveId:token,
  fileId:pdf.fileId,id:pdf.fileId,revision:pdf.revision,pdf,fields:record.fields,
  dataSaved:true,pending:false,name:record.name,savedAt:record.savedAt,
  listBasis2970:record.listBasis2970,listImpactV2970:record.listImpactV2970};
}
async function replayPending3088(id,current,budget){
 const k=key(id),selector=engineV2754(),pending=enginePendingRowsV2754.get(k);
 const safe=()=>current()&&selector===engineV2754()&&canWrite()&&queueOwnerRawV3021()&&
  !isPaused(k)&&!deferForDeletion(id)&&!journalPeersCDQ.has(k)&&!journalErrorsV20261028.has(k)&&
  !activeTrackingCDQ(k)&&enginePendingRowsV2754.get(k)===pending&&
  journalHeadsCDQ.get(k)===localStorage.getItem(journalKey(id));
 if(!pending?.size||!selector||!safe())return;
 const api=await selector.client();
 if(!safe()||typeof api?.get!=='function')return;
 for(const [reportId,row] of [...pending]){
  if(!safe()||budget.left<=0)return;
  if(!row.saveId||pending.get(reportId)!==row)continue;
  budget.left--;
  const record=await api.get({reportId});
  if(!safe()||pending.get(reportId)!==row)continue;
  const detail=receiptForPending3088(row,record,id,calibrationIdentity().email);
  // Emprunter le même chemin que l’accusé à chaud. Ne rien retirer de la
  // file des rapports et ne pas annoncer la liste avant son propre reçu.
  if(detail)onConfirmedPdf3088({detail});
 }
}
let recovery3088=null,checked3088='';
async function installCleanupV3045(manual=false){
 const account=calibrationIdentity().email,version=epoch;
 const scope=JSON.stringify([account,version]),prefix='cdqBalanceListJournalV2730:'+account+'|';
 const current=()=>version===epoch&&account===calibrationIdentity().email&&!!account&&canWrite();
 if(!current()||!engineV2754()||!manual&&checked3088===scope)return false;
 if(recovery3088?.scope===scope)return recovery3088.task;
 const task=Promise.resolve().then(async()=>{
  if(!current())return false;
  const ids=new Set(),budget={left:24};
  for(let i=0,n=localStorage.length;i<n;i++){
   const name=localStorage.key(i);
   if(!name?.startsWith(prefix))continue;
   const data=localStorage.getItem(name)||'';
   if(data.includes('"enginePendingRowsV2754"')&&!data.includes('"enginePendingRowsV2754":[]'))ids.add(name.slice(prefix.length));
  }
  for(const k of enginePendingRowsV2754.keys())if(k.startsWith(account+'|'))ids.add(k.slice(account.length+1));
  for(const id of ids){
   if(!current())return false;
   restoreClient(id);
   if(!manualChecksCDQ.has(key(id))&&budget.left>0)await replayPending3088(id,current,budget);
  }
  if(!current())return false;
  checked3088=scope;
  if(ids.size||manual)publishBackground();
  return true;
 }).catch(()=>false).finally(()=>{if(recovery3088?.task===task)recovery3088=null;});
 recovery3088={scope,task};
 return task;
}
function backgroundLists3007(ids){
 const previous=ids.indexOf(lastBackgroundList3007);
 const order=ids.slice(previous+1).concat(ids.slice(0,previous+1));
 const batch=order.filter(id=>{
   const k=key(id),entry=engineListsV2754.get(k);
   if(engineListFlightsV2754.has(k))return false;
   if(!listPublicationPendingV2885(entry)||waiting(id)||needsUpdate(k))return true;
   if(exhaustedList3007(entry))return resumedLists3007.has(entry);
   return !publicationTimers.has(k);
 }).slice(0,2);
 if(batch.length)lastBackgroundList3007=batch[batch.length-1];
 return batch;
}
function resumeList3007(id){
 const k=key(id),entry=engineListsV2754.get(k);
 if(!resumedLists3007.has(entry)||!exhaustedList3007(entry)||receiptBlock3007(k)||isPaused(k)||
    needsUpdate(k)||failed.has(k)||journalErrorsV20261028.has(k)||peerScans.has(k)||
    window.cdqFileDeletionV2746?.activeForClient?.(id)||publicationTimers.has(k)||verificationFlightsV374.has(k))return null;
 const state=states.get(k),api=engineV2754(),account=calibrationIdentity().email,version=epoch;
 const folder=state?.folderId,file=entry.pdf?.fileId,rev=entry.revision;
 if(state?.status!=='ready'||state.clientId!==id||!folder||!file||state.fileId!==file||
    !entry.reportId||entry.clientId!==id||!Number.isSafeInteger(rev)||rev<1||
    entry.invalidated||entry.externalRevision||entry.externalImportPrepared||entry.externalImportPendingV2885||
    entry.reconciliationRequired||state.reconciliationRequired||entry.pdf.status==='conflict')return null;
 const storageKey=journalKey(id);
 let saved,journal;
 try{saved=localStorage.getItem(storageKey);journal=JSON.parse(saved);}catch{return null;}
 const disk=journal?.ready?.engineBaselineV2754;
 if(journal?.version!==1||journal.owner!==account||journal.clientId!==id||
    journal.ready?.clientId!==id||journal.ready.status!=='ready'||journal.ready.folderId!==folder||
    journal.ready.fileId!==file||!exhaustedList3007(disk)||disk.clientId!==id||
    disk.reportId!==entry.reportId||disk.revision!==rev||disk.pdf?.fileId!==file||
    disk.pdf.revision!==entry.pdf.revision||disk.pdf.driveRevision!==entry.pdf.driveRevision||
    disk.pdf.status!==entry.pdf.status||disk.invalidated||disk.reconciliationRequired||disk.externalRevision||
    disk.externalImportPrepared||disk.externalImportPendingV2885||journal.ready.reconciliationRequired||
    journal.pending?.length||journal.reviews?.length||journal.enginePendingRowsV2754?.length||
    journal.ready.enginePendingRowsV2754?.length||(journal.changes||0)!==(changes.get(k)||0)||
    (journal.satisfied||0)!==(satisfied.get(k)||0))return null;
 const fingerprint=clientFingerprint(id),generation=generationOf(k);
 function current(){
   return epoch===version&&calibrationIdentity().email===account&&key(id)===k&&canWrite()&&
     queueOwner()&&navigator.onLine!==false&&api===engineV2754()&&engineListsV2754.get(k)===entry&&
     states.get(k)===state&&entry.revision===rev&&exhaustedList3007(entry)&&!entry.invalidated&&
     !entry.reconciliationRequired&&!entry.externalRevision&&!entry.externalImportPendingV2885&&
     !jobs.has(k)&&!refreshFlightsV2792.has(k)&&!engineImportsV2754.has(k)&&!engineReconcileFlightsV2792.has(k)&&
     !readGuards.has(k)&&!waitChecks.has(k)&&!clientTimers.has(k)&&!enginePendingRowsV2754.get(k)?.size&&
     !saveWaits.get(k)?.size&&!needsUpdate(k)&&!isPaused(k)&&!peerScans.has(k)&&!failed.has(k)&&
     !window.cdqFileDeletionV2746?.activeForClient?.(id)&&generationOf(k)===generation&&
     clientFingerprint(id)===fingerprint&&localStorage.getItem(storageKey)===saved;
 }
 const valid=r=>r?.ok===true&&r.kind==='list'&&r.clientId===id&&r.reportId===entry.reportId&&
   r.destinationId===folder&&r.baselineComplete===true&&Array.isArray(r.items)&&!r.externalImportPrepared&&
   confirmedListFormatV2885(r)&&!r.pdf.errorCode&&r.pdf.fileId===file&&r.revision>=rev&&
   !(Date.parse(r.pdf.driveRevision)<Date.parse(entry.pdf.driveRevision))&&
   !(r.revision===rev&&entry.pdf.revision===rev&&entry.pdf.driveRevision&&entry.pdf.driveRevision!==r.pdf.driveRevision);
 async function read(){
   const first=await api.call('list',{clientId:id});
   if(!current()||!valid(first))return null;
   const [reply,meta]=await Promise.all([call('obtenirContenuDossierParesseux',folder,id),call('obtenirMetaDocumentPdfCDQ',file)]);
   const dir=reply?.contenu;
   if(!current()||dir?.id!==folder||!Array.isArray(dir.fichiers)||!Array.isArray(dir.dossiers)||
      (reply.source&&norm(reply.source)!=='drive')||[reply,dir].some(v=>v.complete===false||v.charge===false||
      v.nextPageToken||v.partial||v.truncated||v.tronque||v.incomplete))return null;
   const matches=dir.fichiers.filter(f=>f.id===file||norm(f.nom||f.name)==='liste de balance.pdf');
   const doc=matches[0];
   if(matches.length!==1||doc.id!==file||norm(doc.nom||doc.name)!=='liste de balance.pdf'||
      !['PDF','application/pdf'].includes(doc.mimeType||doc.type)||doc.trashed||
      (doc.modifiedTime||doc.dateModification||doc.revision)!==first.pdf.driveRevision||
      meta?.id!==file||meta.clientId!==id||meta.trashed||meta.revision!==first.pdf.driveRevision||
      (meta.folderId&&meta.folderId!==folder)||(meta.destinationId&&meta.destinationId!==folder)||
      !Number.isSafeInteger(meta.taille)||meta.taille<8)return null;
   const latest=await api.call('list',{clientId:id});
   return current()&&valid(latest)&&latest.revision===first.revision&&
     latest.pdf.driveRevision===first.pdf.driveRevision?latest:null;
 }
 // Commit the new list and its actual revision together. Do not relabel the old
 // publication, clear an unsaved edit, or expose a success after a quota error.
 function commit(record){
   if(!current())throw Error('La liste a changé pendant la vérification.');
   const ready={...journal.ready};
   for(const name of ['rows','count','updatedAt','sourceIndexV2751','enginePdfV2754','engineBaselineV2754','reconciliationRequired'])ready[name]=record[name];
   writeJournalCDQ(id,JSON.stringify({...journal,ready}));
 }
 resumedLists3007.delete(entry);
 return refreshEngineListV2754(id,{resume3007:{read,current,commit}}).catch(()=>null);
}

// Lot G-1 (30.45) — un changement survenu pendant un vol relançait la
// relecture immédiatement, sans délai ni plafond : deux contextes qui
// s'écrivent dans le journal partagé pouvaient entretenir une boucle
// chaude en continu (relecture + écriture du journal + publication vers
// le pont natif, sans repos). Le réarmement passe maintenant par un
// délai court et un plafond de chaîne; au-delà, le pilote habituel
// (scheduleClient, avec ses gardes) prend le relais.
const engineRefreshRearmsV3045=new Map();
function rearmEngineRefreshV3045(id,k,flight){
 const chain=(engineRefreshRearmsV3045.get(k)||0)+1;
 if(chain>3){engineRefreshRearmsV3045.delete(k);scheduleClient(id,1500);return;}
 engineRefreshRearmsV3045.set(k,chain);
 const stamp=epoch,account=calibrationIdentity().email;
 setTimeout(()=>{if(stamp===epoch&&account===calibrationIdentity().email&&canRead())refreshEngineListV2754(id,{deferReady:flight.deferReady}).catch(()=>{});},200);
}
async function refreshEngineListV2754(id,{repair=false,hydrate=false,deferReady=false,resume3007=null,publicationProbe3088=false}={}){
 const api=engineV2754(),k=key(id),stamp=epoch,account=calibrationIdentity().email;
 if(!api||!engineListsV2754.has(k)&&!hydrate)return null;
 // Reading the old published PDF is not completion of an active source scan.
 // A joined authority request inherits deferral from the composed refresh.
 deferReady=deferReady||refreshFlightsV2792.has(k);
 if(engineListFlightsV2754.has(k)){const flight=engineListFlightsV2754.get(k);flight.deferReady=flight.deferReady||deferReady;if(flight.resume3007&&!resume3007){
      await flight.promise.catch(()=>null);
      if(stamp!==epoch||account!==calibrationIdentity().email||!canRead()||api!==engineV2754())return null;
      return refreshEngineListV2754(id,{repair,hydrate,deferReady});
    }
    if(flight.probe3088&&!publicationProbe3088&&!repair){
      // Une demande explicite doit obtenir les lignes, même pendant un suivi.
      const state=await flight.promise;
      if(stamp!==epoch||account!==calibrationIdentity().email||key(id)!==k||!canRead()||
         api!==engineV2754()||navigator.onLine===false||flight.change!==(changes.get(k)||0))return null;
      if(state)return state;
      return refreshEngineListV2754(id,{hydrate,deferReady,resume3007});
    }
    if(repair&&!flight.repair){
      await flight.promise;
      if(stamp!==epoch||account!==calibrationIdentity().email||key(id)!==k||!canWrite()||!queueOwner()||
         api!==engineV2754()||navigator.onLine===false)return null;
      return refreshEngineListV2754(id,{repair,hydrate,deferReady});
    }return flight.promise;}
 if(repair&&!persistClient(id))throw Object.assign(Error(journalErrorsV20261028.get(k)),{code:'LOCAL_JOURNAL_FAILED'});
 // Le serveur annonce cette option sur une lecture complète, en mémoire
 // seulement. Les réparations, retraits et reprises relisent toutes les lignes.
 const prior3088=publicationProbe3088&&!repair&&!hydrate&&!resume3007&&!refreshFlightsV2792.has(k)&&
   !deletionChecks3053.has(k)&&!restoredReports3065.has(k)&&!pendingAuthorityReads.has(k)?engineListsV2754.get(k):null;
 const proof3088=prior3088&&lastListResponses.get(prior3088);
 const probe3088=proof3088?.suiviListe3088===true&&proof3088.clientId===String(id)&&prior3088.clientId===String(id)&&
   !!prior3088.reportId&&proof3088.reportId===prior3088.reportId&&Number.isSafeInteger(prior3088.revision)&&
   prior3088.revision>0&&prior3088.revision===proof3088.revision&&listPublicationPendingV2885(prior3088)&&
   !prior3088.invalidated&&!prior3088.reconciliationRequired&&!prior3088.externalImportPendingV2885;
 const flight={change:changes.get(k)||0,repair,deferReady,resume3007,probe3088,promise:null};
 const completeRead3088=()=>listTrace2961.measure(repair?'authority-repair':'authority-read',()=>repair?api.call('list',{clientId:String(id),repair:true,prepareExternalImport:true}):readCurrentList(api,id));
 const current3088=()=>stamp===epoch&&account===calibrationIdentity().email&&key(id)===k&&canRead()&&
   api===engineV2754()&&flight.change===(changes.get(k)||0)&&engineListsV2754.get(k)===prior3088;
 flight.promise=(resume3007?resume3007.read():probe3088?
   api.call('list',{clientId:String(id),reportId:prior3088.reportId,attenteListe3088:prior3088.revision}):
   completeRead3088()).catch(async error=>{
  if(probe3088&&/^(?:Error:\s*)?INVALID_ENGINE_REQUEST$/.test(String(error?.code||error?.message||error))&&current3088()&&navigator.onLine!==false){
   // Retour à un ancien serveur après négociation. Ne jamais rejouer un refus de droits.
   lastListResponses.set(prior3088,{...proof3088,suiviListe3088:false});
   return completeRead3088();
  }
  // A verified ownership conflict must keep the engine authoritative while
  // leaving the current Drive PDF readable. Never use the legacy writer.
  const lockBusyV2891=/\bPUBLICATION_BUSY\b/.test(String(error?.code||'')+' '+String(error?.message||''));
  if(repair&&(/CONFLICT_LIST_PROOF/.test(String(error?.code||'')+' '+String(error?.message||''))||lockBusyV2891)&&stamp===epoch&&account===calibrationIdentity().email&&canRead()){
   const latest=await api.call('list',{clientId:String(id)});
   // A busy publisher keeps its error code while pending/running. Validate
   // that non-conflicting wait as before, but retain the original authority.
   const busyPendingV2891=['PUBLICATION_BUSY','DRIVE_WRITE_UNCONFIRMED'].includes(latest?.pdf?.errorCode)&&['pending','running'].includes(latest.pdf.status);
   const readableV2891=busyPendingV2891?{...latest,pdf:{...latest.pdf,errorCode:''}}:latest;
   if(recoverableListReadV2878(readableV2891,id))return latest;
  }
  if(!repair||!(/CONFLICT_EXTERNAL_DRIVE/.test(String(error?.code||'')+' '+String(error?.message||'')))||stamp!==epoch||account!==calibrationIdentity().email||!canRead())throw error;
  const result=await api.call('list',{clientId:String(id)});
  if(!result?.baselineComplete||!Array.isArray(result.items))throw error;
  return {...result,reconciliationRequired:true,pdf:{...result.pdf,status:'conflict',errorCode:'CONFLICT_EXTERNAL_DRIVE'}};
 }).then(result=>{
  if(stamp!==epoch||account!==calibrationIdentity().email||!canRead()||flight.change!==(changes.get(k)||0))return null;
  if(resume3007&&(!result||!resume3007.current()))return null;
  if(probe3088&&!current3088())return null;
  if(result?.attenteListe3088===true){
   const pdf=result.pdf;
   if(!probe3088||result.ok!==true||result.kind!=='list'||result.engine!==2754||
      result.clientId!==String(id)||result.reportId!==prior3088.reportId||result.revision!==prior3088.revision||
      !['pending','running'].includes(pdf?.status)||pdf.errorCode||!Number.isFinite(pdf.retryAfterMs)||pdf.retryAfterMs<0){
     throw Object.assign(Error('Vérification du délai de publication impossible.'),{code:'ENGINE_LIST_INCOMPLETE'});
   }
   // Seuls l'attente et son budget changent, jamais les lignes ou le reçu.
   const record=states.get(k);
   if(record?.engineBaselineV2754!==prior3088)return null;
   prior3088.pdf={...prior3088.pdf,status:pdf.status,retryAfterMs:pdf.retryAfterMs};
   prior3088.publicationStatusV2885=pdf.status;
   record.enginePdfV2754=prior3088.pdf;
   persistClient(id);
   schedulePublicationRead(id);
   return null;
  }
  if(result?.ok!==true||result.baselineComplete!==true||!Array.isArray(result.items)){
   const entry=engineListsV2754.get(k),unmanaged=result?.ok===true&&result.baselineComplete===false&&result.found!==true&&result.kind!=='list'&&!result.reportId;
   if(entry)entry.invalidated=true;
   // Only explicit, well-formed absence of engine ownership may select the
   // historical route. Incomplete managed data never authorizes a writer.
   if(!unmanaged||entry)throw Object.assign(Error('La vérification de la liste est incomplète. La copie existante reste consultable.'),{code:'ENGINE_LIST_INCOMPLETE'});
   return null;
  }
  verifyListReceipt(result,id,engineListsV2754.get(k));
  reconcileRestored3065(k,id,result);
  const old=states.get(k)||{},rows=engineMergedRowsV2754(id,result.items),entry=engineListsV2754.get(k)||{fingerprint:clientFingerprint(id)},publishing=['pending','running'].includes(result.pdf?.status),externalImportPendingV2885=(entry.externalImportPendingV2885===true||entry.reconciliationRequired&&publishing)&&!confirmedListFormatV2885(result),reconciliationRequired=(typeof result.reconciliationRequired==='boolean'?result.reconciliationRequired:!repair&&!!entry.reconciliationRequired&&!confirmedListFormatV2885(result))||externalImportPendingV2885,pdf=reconciliationRequired?{...result.pdf,status:'conflict',errorCode:'CONFLICT_EXTERNAL_DRIVE'}:result.pdf,managed=new Map(resume3007?[]:entry.managed||[]),externalRevision=preparedExternalRevisionV2885(result,id,old.fileId||entry.pdf?.fileId||result.pdf?.fileId);
  for(const row of result.items)if(row.reportId&&row.pdf?.fileId&&row.pdf?.driveRevision)managed.set(String(row.pdf.fileId),String(row.pdf.driveRevision));
  const baseline={...entry,clientId:String(id),revision:result.revision,indexFormatVersion:result.indexFormatVersion,sourceReadCacheV2791:balanceEngineReadCacheV2791(result,id),reportId:result.reportId||entry.reportId,managed:[...managed],pdf,reconciliationRequired,externalImportPrepared:!!externalRevision,externalRevision,externalImportPendingV2885,publicationStatusV2885:result.pdf?.status||'',polls:publishing&&entry.revision===result.revision?entry.polls||0:0};lastListResponses.set(baseline,result);const proof=confirmedSaveBaseline(result,id);if(proof)baseline.saveBaseline2955=proof;
  // The imported legacy source index belongs to the preceding PDF. Retaining
  // it here would make projection.project prefer stale rows over engine data.
  const record={...old,status:'ready',rows,count:rows.length,clientId:String(id),folderId:result.destinationId||old.folderId,sourceIndexV2751:null,fileId:pdf?.fileId||'',updatedAt:pdf?.driveRevision||'',reconciliationRequired,enginePdfV2754:pdf,engineBaselineV2754:baseline};
  if(resume3007){
    baseline.publicationWaitMs=0;
    if(baseline.saveBaseline2955?.revision!==result.revision)delete baseline.saveBaseline2955;
    resume3007.commit(record);
  }
  // Le délai de l’ancienne révision ne doit pas retarder la suivante.
  // Sur la même révision, respecter aussi une nouvelle pause du serveur.
  const newPublication=publishing&&entry.revision!==result.revision;
  if(newPublication)baseline.publicationWaitMs=0;
  if(publishing&&(newPublication||Number(pdf?.retryAfterMs)>0)&&publicationTimers.has(k)){
    clearTimeout(publicationTimers.get(k));publicationTimers.delete(k);
  }
  engineListsV2754.set(k,baseline);
  if(restoredReports3065.has(k))scheduleRestoreCheck3068(id);
  states.set(k,record);projection.confirmed(id,rows,null,()=>
   confirmedListFormatV2885(baseline)&&!baseline.invalidated&&!baseline.externalImportPendingV2885&&
   (!entry.reportId||entry.reportId===result.reportId)&&(!entry.pdf?.fileId||entry.pdf.fileId===result.pdf?.fileId)
    ?projectionReceipt3011(account,id,result,rows):null);if(!resume3007)persistClient(id);paintRows();
  window.dispatchEvent(new CustomEvent('cdq:balance-list-rows-v2730',{detail:{clientId:String(id),engine:2754,pending:pdf?.status!=='confirmed'||restoredReports3065.has(k)}}));
  if(confirmedListFormatV2885(baseline)&&record.folderId)window.cdqInstantFiles2530?.confirm?.({id:pdf.fileId,nom:'Liste de balance.pdf',type:'PDF',revision:pdf.driveRevision,dateModification:pdf.driveRevision},id,record.folderId);
  // Clear retry history only when the composed refresh has also reconciled sources.
   if (pdf?.status==='conflict') {
     cdqListProgressStepV2778(id,0,listMessage3027(baseline),'error');
     paint(id,listMessage3027(baseline),true);
   } else if (publishing) {
     cdqListProgressStepV2778(id,result.pdf.status==='running'?94:88,'Publication Drive en cours…');
   } else if (flight.deferReady&&confirmedListFormatV2885(baseline)&&cdqListProgressV2778.get(k)?.value===94) {
     cdqListProgressStepV2778(id,96,'Liste publiée sur Drive · Vérification des rapports…');
   } else if (!flight.deferReady && confirmedListFormatV2885(baseline)) {
     finishEngineListProgressV2872(id,record);
   }
   if(publishing && pdf?.status!=='conflict') schedulePublicationRead(id);
   else if(publicationTimers.has(k)){clearTimeout(publicationTimers.get(k));publicationTimers.delete(k);}
  return record;
 }).finally(()=>{if(engineListFlightsV2754.get(k)===flight)engineListFlightsV2754.delete(k);if(!resume3007&&flight.change!==(changes.get(k)||0)&&stamp===epoch&&account===calibrationIdentity().email&&canRead())rearmEngineRefreshV3045(id,k,flight);else if(!resume3007)engineRefreshRearmsV3045.delete(k);publishBackground();});
 engineListFlightsV2754.set(k,flight);return flight.promise;
}
// Limites communes à la passerelle et au moteur d'import du format 2885.
// Un texte trop long reste intact dans le rapport, sans troncature automatique.
function checkListImport3069(clientName,sources,rows){
 const stop=(code,detail)=>{
  const notice='Liste de balances · import suspendu ('+code+'). '+detail;
  throw Object.assign(Error(notice),{code,retryable:false,listNotice3069:notice});
 };
 const checkText=(value,label)=>{
  if(value==null)return;
  const text=String(value);
  if(text.length>240)stop('LIST_TEXT_LENGTH','Le champ « '+label+' » dépasse 240 caractères.');
  if(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text))stop('LIST_TEXT_CONTROL','Le champ « '+label+' » contient un caractère de contrôle.');
 };
 if(sources.length>500||rows.length>500)stop('LIST_INDEX_SIZE','Vérifiez la limite de 500 sources et de 500 lignes.');
 checkText(clientName,'nom du dossier');
 const revisions=new Map(),seen=new Set();
 for(const s of sources){
  if(!s||typeof s.id!=='string'||!s.id||s.id.length>100||typeof s.revision!=='string'||!s.revision||s.revision.length>100)
    stop('LIST_SOURCE_REFERENCE','Une source ou sa révision est invalide.');
  if(revisions.has(s.id))stop('LIST_SOURCE_DUPLICATE','Une source figure deux fois dans le relevé.');
  revisions.set(s.id,s.revision);
 }
 const labels={source:'nom du rapport',fabricant:'fabricant',modele:'modèle',identification:'identification',capacite:'capacité',echelon:'échelon',type:'type',numeroSerie:'numéro de série',dateEtalonnage:'date d’étalonnage',prochaineDate:'prochaine date',conformite:'conformité',conformity:'conformité'};
 for(const row of rows){
  if(!row||!revisions.has(row.id)||revisions.get(row.id)!==row.revision)
    stop('LIST_ROW_REVISION','Un rapport a changé. Fermez puis rouvrez la liste pour afficher sa dernière version.');
  if(seen.has(row.id))stop('LIST_ROW_DUPLICATE','Une ligne figure deux fois dans le relevé.');
  seen.add(row.id);
  for(const [field,label] of Object.entries(labels))checkText(row[field],label);
 }
}
async function importEngineIndexV2754(id,state,{externalRevision=null,bootstrapCurrent=null}={}){
 const api=engineV2754(),index=state?.sourceIndexV2751,k=key(id);
 if(!api||!index?.exhaustive||!Array.isArray(index.sources)||!canWrite()||!queueOwner())return null;
 const stamp=epoch,account=calibrationIdentity().email,listIdentity=JSON.stringify([state.fileId,state.folderId,state.updatedAt]),sources=index.sources.map(({id,revision,signature,name,metadataVersion,metadata})=>({id,revision,signature,name,metadataVersion,metadata})).sort((a,b)=>String(a.id).localeCompare(String(b.id))),hash=JSON.stringify(sources),prior=engineListsV2754.get(k),fingerprint=clientFingerprint(id);
 const prepared=state?.reconciliationRequired?preparedExternalRevisionV2885({...prior,ok:true,baselineComplete:true,clientId:state.clientId},id,state.fileId):null;
 if((externalRevision||state?.reconciliationRequired)&&(!externalRevision||!prepared||JSON.stringify(externalRevision)!==JSON.stringify(prepared)||state.updatedAt!==prepared.driveRevision))throw Object.assign(Error('La copie Drive doit être vérifiée avant son remplacement.'),{code:'CONFLICT_EXTERNAL_DRIVE'});
 const clientName=String(index.name||root(id)?.nom||root(id)?.name||'').trim();
 if(!clientName)throw Error('Le nom du dossier client doit être confirmé.');
 if(!externalRevision&&prior?.clientName===clientName&&confirmedListFormatV2885(prior)&&prior.hash===hash&&!prior.invalidated&&state.fileId===prior.pdf.fileId&&state.updatedAt===prior.pdf.driveRevision){prior.fingerprint=fingerprint;return refreshEngineListV2754(id);}
 if(engineImportsV2754.has(k))return engineImportsV2754.get(k);
 const rows=balanceSourceRowsV2751(index);if(!rows)return null;
 checkListImport3069(clientName,sources,rows);
 const bySource=new Map(index.sources.map(source=>[String(source.id),source]));if(rows.some(row=>typeof row.numeroSerie!=='string'||typeof bySource.get(String(row.id))?.metadata?.numeroSerie!=='string'))throw Object.assign(Error('Le numéro de série des balances doit être vérifié dans les rapports sources.'),{code:'LIST_SOURCE_METADATA_INCOMPLETE'});
 if(!persistClient(id))throw Object.assign(Error(journalErrorsV20261028.get(k)),{code:'LOCAL_JOURNAL_FAILED'});
 if(deferForDeletion(id))throw Object.assign(Error('Suppression en cours.'),{code:'LIST_DELETE_IN_PROGRESS'});
 cdqListProgressStepV2778(id,80,'Rapports vérifiés; validation de l’index de la liste…');
 const promise=listTrace2961.measure('index-import',()=>api.call('importIndex',{clientId:String(id),listFileId:state.fileId,listRevision:state.updatedAt,listDestinationId:state.folderId,clientName,sources,rows,listFormatVersion:listFormatVersionV2885,...(externalRevision?{reconcileExternal:true,externalRevision}:{})})).then(result=>{
  if(stamp!==epoch||account!==calibrationIdentity().email||!canWrite()||!result?.baselineComplete)return null;
  const current=states.get(k);if(!current||JSON.stringify([current.fileId,current.folderId,current.updatedAt])!==listIdentity||(bootstrapCurrent?!bootstrapCurrent():clientFingerprint(id)!==fingerprint))return null;
  const latest=engineListsV2754.get(k);
  verifyListReceipt(result,id,latest);
  // Activation follows a complete index whose source revisions GAS verified
  // against Drive. Until this acknowledgement the legacy list remains active.
  const externalImportPendingV2885=!!externalRevision&&!confirmedListFormatV2885(result),reconciliationRequired=result.reconciliationRequired===true||externalImportPendingV2885,pdf=reconciliationRequired?{...result.pdf,status:'conflict',errorCode:'CONFLICT_EXTERNAL_DRIVE'}:result.pdf;
  engineListsV2754.set(k,{...latest,clientId:String(id),clientName,hash,fingerprint,invalidated:false,polls:0,revision:result.revision,indexFormatVersion:result.indexFormatVersion,managed:latest?.managed||[],pdf,reconciliationRequired,externalImportPrepared:false,externalRevision:null,externalImportPendingV2885,publicationStatusV2885:result.pdf?.status||''});
  states.set(k,{...current,reconciliationRequired,enginePdfV2754:pdf,engineBaselineV2754:engineListsV2754.get(k)});persistClient(id);
  return refreshEngineListV2754(id);
 }).finally(()=>{if(engineImportsV2754.get(k)===promise)engineImportsV2754.delete(k);publishBackground();});
 engineImportsV2754.set(k,promise);return promise;
}
// Each device runs its own UI, but only the current lease holder reads the sources.
async function withSharedListScan(id,work) {
 const k=key(id),generation=epoch,token=crypto.randomUUID();
 const live=()=>generation===epoch&&key(id)===k&&canWrite()&&queueOwner();
 const lease=(op)=>call('cdqAssurerDossierListeBalanceV2731',id,'','scan-'+op+':'+token);
 const busy=()=>Object.assign(Error('Analyse déjà en cours sur un autre appareil.'),{code:'LIST_SCAN_IN_PROGRESS'});
 const started=Date.now(),claim=await lease('acquire');
 if(!claim?.ok||typeof claim.held!=='boolean')throw Error('Coordination de la liste indisponible.');
 if(!claim.held)throw busy();
 let deadline=started+claim.ttlMs,active=true,timer;
 const valid=()=>active&&live()&&Date.now()<deadline;
 async function renew(){
   if(!valid())return;
   const at=Date.now();
   try{const r=await lease('renew');if(!r?.held){active=false;return;}deadline=at+r.ttlMs;}
   catch{ /* Retry within the remaining lease. Never extend it on failure. */ }
   if(valid())timer=setTimeout(renew,Math.min(30000,Math.max(1000,(deadline-Date.now())/2)));
 }
 timer=setTimeout(renew,30000);
 try{if(!valid())throw busy();return await work(valid);}
 finally{active=false;clearTimeout(timer);if(live())await lease('release').catch(()=>{});}
}

async function reconcileEngineSourcesV2754(id,options={}){
 const k=key(id),active=engineReconcileFlightsV2792.get(k);if(active)return active;
 const version=epoch,account=calibrationIdentity().email;
 const task=Promise.resolve().then(()=>version===epoch&&account===calibrationIdentity().email?reconcileEngineSourcesImplV2792(id,options):null).finally(()=>{releaseRead3007(engineReconcileFlightsV2792,k,task);});
 engineReconcileFlightsV2792.set(k,task);return task;
}
async function reconcileEngineSourcesImplV2792(id,{force=false}={}){
 const k=key(id),state=states.get(k),entry=engineListsV2754.get(k);if(!canWrite()||!queueOwner()||!state?.fileId)return state;
 // Finish the engine's own publication before taking the two source snapshots.
 if(listPublicationPendingV2885(entry))return state;
 if(!force&&listSaveReceipts.has(k)){
   const ticket=listSaveReceipts.get(k),ready=await ticket.promise;
   if(ticket.epoch!==epoch||key(id)!==k||!canWrite()||!queueOwner()||navigator.onLine===false)return null;
   if(listSaveReceipts.has(k)||ticket.retryAt3096>Date.now()||isPaused(k)||deferForDeletion(id))return state;
   if(ready&&verifiedListFreshV2884(id))return ready;
 }
 const externalRevision=state.reconciliationRequired?preparedExternalRevisionV2885({...entry,ok:true,baselineComplete:true,clientId:state.clientId},id,state.fileId):null;
 if(state.reconciliationRequired&&!externalRevision||!force&&!state.reconciliationRequired&&engineCurrentV2754(id))return state;
 cdqListProgressStepV2778(id,12,'Inventaire complet des rapports et coordination entre appareils…');
 return withSharedListScan(id,async held=>{
 const guard={cancelled:false};readGuards.set(k,guard);publishBackground();
 try{
 const version=epoch,account=calibrationIdentity().email,fingerprint=clientFingerprint(id),current=()=>held()&&!deferForDeletion(id)&&!guard.cancelled&&version===epoch&&account===calibrationIdentity().email&&canWrite()&&fingerprint===clientFingerprint(id);
 const result=await updateBalanceListFastV2729({clientId:id,fileId:state.fileId,indexOnly:true,...listReadOptionsV2872(id),rpc:(name,...args)=>call(name,...args),loadPdf:(file,revision)=>window.cdqLoadPdfForCalibrationV2668(file,revision,{background:true,listScan:true}),loadSheet:(file,clientId,revision)=>readBalanceSheetV2788(file,clientId,revision),library:async()=>{await window.cdqPreparePdfLibV2684();return window.PDFLib;},cachedSignature:file=>equipment.confirmedSignature(file,id,true)||balanceEngineSignatureV2791(engineListsV2754.get(k)?.sourceReadCacheV2791,file,id),onSourceRead:(file,signature,read)=>equipment.rememberRead?.(file,signature,id,true,read),onProgress:progress=>reportListReadProgressV20261028(id,progress),previousState:state,stillCurrent:current});
 if(!current())throw Error('Le compte, le client ou les sources ont changé.');
 if(externalRevision&&(result.fileId!==externalRevision.fileId||result.updatedAt!==externalRevision.driveRevision))throw Object.assign(Error('La copie Drive a changé pendant la vérification des sources.'),{code:'CONFLICT_EXTERNAL_DRIVE'});
 states.set(k,{...state,...result,engineBaselineV2754:engineListsV2754.get(k)});return importEngineIndexV2754(id,states.get(k),{externalRevision});
 }catch(error){if(guard.cancelled)throw Object.assign(Error('Vérification annulée.'),{code:'LIST_CHECK_CANCELLED'});throw error;}finally{releaseRead3007(readGuards,k,guard);}
 });
}
function engineDataSavedV2754(event){
 if(weightCertificateSource(event.detail))return;
 const d=event.detail||{},id=String(d.clientId||'');if(!id||d.owner!==calibrationIdentity().email||!canRead())return;
 restoreClient(id);const k=key(id),state=states.get(k);if(d.saveId&&engineRetiredRequestsV2754.get(k)?.has(String(d.saveId)))return;
 if(!d.dataSaved&&d.saveId&&d.reportId){
  const startKey=JSON.stringify([k,d.reportId]);
  if(saveStarts2955.get(startKey)?.saveId!==d.saveId){
   saveStarts2955.set(startKey,{saveId:d.saveId,proof:engineListsV2754.get(k)?.saveBaseline2955});
   if(saveStarts2955.size>256)saveStarts2955.delete(saveStarts2955.keys().next().value);
  }
 }
 const listedBasis=listContainsBasis2970(d,engineListsV2754.get(k),confirmedListFormatV2885);
 const pendingBefore=enginePendingRowsV2754.get(k)?.get(d.reportId),acceptedBefore=engineDataAcksV2754.get(k)?.get(d.reportId);
 if(d.dataSaved&&d.saveId&&(pendingBefore&&pendingBefore.saveId!==d.saveId||!pendingBefore&&acceptedBefore&&acceptedBefore!==d.saveId))return;
 const incomingPdf=d.pdf,seenRevision=incomingPdf?.fileId&&confirmedReportRevisionsV2767.get(JSON.stringify([d.owner,id,incomingPdf.fileId]));
 if(d.dataSaved&&!pendingBefore&&Number.isSafeInteger(seenRevision)&&Number.isSafeInteger(d.revision)&&seenRevision>=d.revision)return;
 if(d.reportId&&d.saveId){let acks=engineDataAcksV2754.get(k);if(!acks)engineDataAcksV2754.set(k,acks=new Map());const prior=enginePendingRowsV2754.get(k)?.get(d.reportId);if(!d.dataSaved)acks.delete(d.reportId);else if(!prior||prior.saveId===d.saveId)acks.set(d.reportId,String(d.saveId));}
 if(d.fields){
  const source=String(d.sourceId||d.reportId),semantic=fieldsRecord(d,equipmentEditSignatureV2746,nativeMetadata);
  const confirmed=baselineSources(id).get(source);if(confirmed?.signature&&!observed(id).has(source))noteSource(id,source,confirmed);
  const previous=(state?.rows||[]).find(r=>r.id===source||r.reportId===d.reportId)||{};
  const parts=semantic?JSON.parse(semantic.signature):null,meta=semantic?.metadata;
  const row={...previous,...(parts?{fabricant:parts[0],modele:parts[1],capacite:parts[2],echelon:parts[3],identification:parts[4],conformity:parts[5],numeroSerie:meta.numeroSerie||'',type:meta.type||'',dateEtalonnage:meta.reportDate||'',prochaineDate:meta.nextDate||''}:{}),id:source,reportId:d.reportId,source:d.name||previous.source||'',revision:d.pdf?.driveRevision||'',local:d.pdf?.status!=='confirmed',saveId:d.saveId};
  if(listedBasis){
   const priorRow=state?.rows?.find(item=>item.id===listedBasis.fileId);
   if(priorRow)Object.assign(row,priorRow,{id:listedBasis.fileId,saveId:d.saveId,local:true});
  }
  // Tant que l’envoi initial n’a pas répondu, une lecture automatique
  // pourrait faire passer la nouvelle Liste pour la version précédente.
  if(d.dataSaved===false&&d.pending&&d.saveId)row.awaitDataUntil3096=Date.now()+15000;
  row.awaitPdf3092=!!(d.dataSaved&&d.saveId&&['pending','running'].includes(d.pdf?.status));
  let pending=enginePendingRowsV2754.get(k);if(!pending)enginePendingRowsV2754.set(k,pending=new Map());
  // An earlier ACK must never remove a newer local response snapshot.
  const prior=pending.get(d.reportId);if(!d.dataSaved||!prior||prior.saveId===d.saveId)pending.set(d.reportId,row);

  if(state){const rows=balanceDisplayRowsV2751((state.rows||[]).filter(item=>item.id!==source&&item.reportId!==d.reportId).concat(pending.get(d.reportId)||row));states.set(k,{...state,sourceIndexV2751:!listedBasis&&engineListsV2754.has(k)?null:state.sourceIndexV2751,rows,count:rows.length,enginePendingRowsV2754:[...pending.values()]});}persistClient(id);paintRows();
  window.dispatchEvent(new CustomEvent('cdq:balance-list-rows-v2730',{detail:{clientId:id,engine:2754,local:true}}));
 }
 // The data receipt updates the local row. Its matching Drive PDF receipt
 // below schedules the authoritative list check, including replay after restart.
 publishBackground();
}
window.addEventListener('cdq:report-data-saved-v2754',engineDataSavedV2754);
const confirmedReportRevisionsV2767=new Map();
window.addEventListener('cdq:report-pdf-confirmed-v2754',onConfirmedPdf3088);
function onConfirmedPdf3088(event){
 if(weightCertificateSource(event.detail))return;
 const d=event.detail||{},id=String(d.clientId||'');if(d.owner!==calibrationIdentity().email||!id||!canRead())return;
 restoreClient(id);
 const pdf=d.pdf,reportKey=key(id),pending=enginePendingRowsV2754.get(reportKey)?.get(d.reportId),accepted=engineDataAcksV2754.get(reportKey)?.get(d.reportId),receiptSave=String(d.saveId||'');
 // A late ACK for A cannot replace pending or already-acknowledged B. Require
 // matching saveId when an engine report has a newer known local generation.
 if(pending&&String(pending.saveId)!==receiptSave||accepted&&String(accepted)!==receiptSave||receiptSave&&engineRetiredRequestsV2754.get(reportKey)?.has(receiptSave))return;
 // Drive acknowledgement is required before an authoritative list update.
 if(pdf?.status!=='confirmed'||!pdf.fileId||!pdf.driveRevision||!Number.isSafeInteger(pdf.revision)||pdf.revision!==d.revision)return;
 const priorBasis=listContainsBasis2970(d,engineListsV2754.get(reportKey),confirmedListFormatV2885);
 const listedBasis=priorBasis&&priorBasis.fileId===pdf.fileId&&priorBasis.reportRevision+1===pdf.revision;
 const receiptKey=JSON.stringify([d.owner,id,pdf.fileId]),priorReceipt=confirmedReportRevisionsV2767.get(receiptKey);
 if(priorReceipt!==undefined&&(priorReceipt>pdf.revision||priorReceipt===pdf.revision&&!pending))return;
 if(pending&&receiptSave){
   const rows=enginePendingRowsV2754.get(reportKey);
   rows.delete(d.reportId);
   const state=states.get(reportKey);
   if(state){
    const confirmedRows=(state.rows||[]).map(row=>row.reportId===d.reportId&&row.saveId===receiptSave
      ? {...row,id:pdf.fileId,revision:pdf.driveRevision,local:false} : row);
    states.set(reportKey,{...state,rows:confirmedRows,enginePendingRowsV2754:[...rows.values()]});
   }
 }
 // A final matching receipt can also be a replay after journal recovery.
 // Wait for an older in-flight verification to release its slot first.
 if(pending&&receiptSave&&(!listedBasis||needsUpdate(reportKey))&&!enginePendingRowsV2754.get(reportKey)?.size){
   pendingListChecks.delete(reportKey);
   const generation=epoch;
   const wake=()=>{
     if(epoch===generation&&key(id)===reportKey&&canWrite()&&queueOwner())scheduleClient(id,0);
   };
   const active=refreshFlightsV2792.get(reportKey);
   if(active)active.promise.then(wake,wake);else wake();
 }
 if(priorReceipt===pdf.revision){persistClient(id);paintRows();return;}
 if(!listedBasis||needsUpdate(reportKey))rememberListSave(id,d);
 else saveStarts2955.delete(JSON.stringify([reportKey,d.reportId]));
 confirmedReportRevisionsV2767.set(receiptKey,pdf.revision);
 while(confirmedReportRevisionsV2767.size>256)confirmedReportRevisionsV2767.delete(confirmedReportRevisionsV2767.keys().next().value);
 const semantic=fieldsRecord(d,equipmentEditSignatureV2746,nativeMetadata);
 const signature=semantic?.signature,sourceId=String(d.sourceId||d.id||pdf.fileId);
 if(signature){
   if(!listedBasis)updateConfirmedRows(id,{...d,id:pdf.fileId,fileId:pdf.fileId,revision:pdf.driveRevision,modifiedTime:pdf.driveRevision,equipmentSignature:signature},sourceId);
   projection.acknowledge({...d,sourceId,id:pdf.fileId,modifiedTime:pdf.driveRevision});
 }
 const prior=observed(id).get(String(pdf.fileId))||(!pending&&baselineSources(id).get(String(pdf.fileId)));
 if (!listedBasis && (!semantic || !sameEquipment(prior,semantic)) &&
     firstListReceipt(reportKey, pdf.fileId, receiptSave, pdf.driveRevision, d.name || d.nom)) invalidate(id);
 if(semantic)noteSource(id,pdf.fileId,{...semantic,revision:pdf.driveRevision});
 const entry=engineListsV2754.get(key(id));if(entry&&d.pdf?.fileId&&d.pdf?.driveRevision){const managed=new Map(entry.managed||[]);managed.set(String(d.pdf.fileId),String(d.pdf.driveRevision));entry.managed=[...managed];const state=states.get(key(id));if(state)states.set(key(id),{...state,engineBaselineV2754:entry});persistClient(id);}
}
const projection=createBalanceListProjectionV2746({identity:calibrationIdentity,onChange:id=>{paintRows();if(!engineListsV2754.has(key(id)))queuePreview(id);window.dispatchEvent(new CustomEvent('cdq:balance-list-rows-v2730',{detail:{clientId:id,local:true}}));}});
const key=id=>calibrationIdentity().email+'|'+id;
const journalKey=id=>'cdqBalanceListJournalV2730:'+key(id);
// Journal partagé entre les fenêtres du même compte. La tête est la valeur
// réellement lue, jamais celle annoncée par un événement storage déjà ancien.
const journalHeadsCDQ=new Map(),journalPeersCDQ=new Set(),manualChecksCDQ=new Map(),manualIssuesCDQ=new Map();
const journalConflictCDQ='Le suivi a changé dans une autre fenêtre. Gardez ce travail ouvert et vérifiez le dossier avant de reprendre.';
const journalInvalidCDQ='Impossible de relire le suivi de cette liste sur cet appareil. Le travail reste à vérifier.';
function resetTrackingCDQ(){
 journalHeadsCDQ.clear();journalPeersCDQ.clear();manualChecksCDQ.clear();manualIssuesCDQ.clear();
}
function signalTrackingCDQ(id){
 const account=calibrationIdentity().email,stamp=epoch;
 if(!account||!id)return;
 queueMicrotask(()=>{
  if(stamp!==epoch||account!==calibrationIdentity().email||!canRead())return;
  window.dispatchEvent(new CustomEvent('cdq:balance-list-tracking',{detail:{owner:account,clientId:String(id)}}));
 });
}
function decodeJournalCDQ(id,raw){
 const j=JSON.parse(raw);
 if(!j||j.version!==1||j.owner!==calibrationIdentity().email||j.clientId!==String(id)||
    !['pending','reviews','enginePendingRowsV2754','acknowledgements'].every(key=>j[key]===undefined||Array.isArray(j[key]))||
    j.pending?.some(row=>!Array.isArray(row)||typeof row[0]!=='string'||typeof row[1]!=='string')||
    j.reviews?.some(token=>typeof token!=='string')||j.enginePendingRowsV2754?.some(row=>!row?.reportId)||
    [j.changes,j.satisfied].some(n=>n!==undefined&&(!Number.isSafeInteger(n)||n<0))||(j.satisfied||0)>(j.changes||0)||
    (j.ready&&j.ready.clientId!==String(id)))throw Error(journalInvalidCDQ);
 return j;
}
function readJournalCDQ(id){
 const k=key(id),raw=localStorage.getItem(journalKey(id));
 const value=raw===null?null:decodeJournalCDQ(id,raw);
 journalHeadsCDQ.set(k,raw);
 return value;
}
function writeJournalCDQ(id,next){
 const k=key(id),name=journalKey(id);
 try{
  const before=localStorage.getItem(name);
  if(!canRead()||!journalHeadsCDQ.has(k)&&before!==null||journalHeadsCDQ.has(k)&&journalHeadsCDQ.get(k)!==before){
   journalErrorsV20261028.set(k,journalConflictCDQ);
   throw Error(journalConflictCDQ);
  }
  if(next!==before)localStorage.setItem(name,next);
  if(localStorage.getItem(name)!==next)throw Error(journalInvalidCDQ);
  journalHeadsCDQ.set(k,next);
  journalErrorsV20261028.delete(k);
  if(next!==before){manualIssuesCDQ.delete(k);signalTrackingCDQ(id);}
 }catch(error){
  if(!journalErrorsV20261028.has(k))journalErrorsV20261028.set(k,'Le suivi de cette liste n’a pas pu être enregistré. Gardez la fenêtre ouverte et vérifiez l’espace disponible.');
  signalTrackingCDQ(id);throw error;
 }
}
function activeTrackingCDQ(k){
 return [jobs,refreshFlightsV2792,engineImportsV2754,engineListFlightsV2754,engineReconcileFlightsV2792,
         readGuards,waitChecks,verificationFlightsV374,pendingAuthorityReads].some(f=>f.has(k));
}
function absorbPeerCDQ(id){
 const k=key(id);
 if(!journalPeersCDQ.has(k)||!canRead()||manualChecksCDQ.has(k)||activeTrackingCDQ(k))return;
 journalPeersCDQ.delete(k);
 try{
  const raw=localStorage.getItem(journalKey(id));
  if(journalHeadsCDQ.has(k)&&journalHeadsCDQ.get(k)===raw)return;
  // Une nouvelle copie valide peut remplacer un journal illisible ou
  // marqué en conflit d'écriture : le conflit venait d'une écriture
  // concurrente, et adopter la copie relue (décodage strict ci-dessous)
  // remplace l'état en mémoire au lieu d'écraser celui de l'autre
  // fenêtre — le CAS de writeJournalCDQ n'est pas affaibli, et sans
  // cette adoption la tête restait périmée à jamais (tout geste refusé).
  // Une erreur d'écriture locale (espace, conservation) doit au
  // contraire rester en mémoire et continuer de bloquer.
  if(journalErrorsV20261028.has(k)&&![journalInvalidCDQ,journalConflictCDQ].includes(journalErrorsV20261028.get(k)))return;
  decodeJournalCDQ(id,raw);
  journalErrorsV20261028.delete(k);
  for(const map of [hydrated,changes,satisfied,saveWaits,saveWaitSince,reviews,reviewReceipts,states,
      engineListsV2754,enginePendingRowsV2754,engineDataAcksV2754,engineRetiredRequestsV2754,
      listCalmStampsV3021,pausedGeneration,receipts,warmIndexes,manualIssuesCDQ])map.delete(k);
  restoreClient(id);
 }catch{journalErrorsV20261028.set(k,journalInvalidCDQ);}
}
window.addEventListener('storage',event=>{
 if(!canRead()||event.storageArea&&event.storageArea!==localStorage)return;
 const account=calibrationIdentity().email,prefix='cdqBalanceListJournalV2730:'+account+'|',pause='cdqListPaused2906:'+account+'|';
 const name=event.key;
 if(name!==null&&!name.startsWith(prefix)&&!name.startsWith(pause))return;
 const ids=name===null?[...journalHeadsCDQ.keys()].filter(k=>k.startsWith(account+'|')&&journalHeadsCDQ.get(k)!==null)
  .map(k=>k.slice(account.length+1)):[name.slice(name.startsWith(pause)?pause.length:prefix.length)];
 for(const id of ids){
  if(!id)continue;
  const k=key(id);
  pausedGeneration.delete(k);
  if(!name?.startsWith(pause)){hydratedLists3027=-1;journalPeersCDQ.add(k);absorbPeerCDQ(id);}
  signalTrackingCDQ(id);
 }
 if(ids.length){publishBackground();if(ids.includes(client()))paintRows();}
});
function restoreClient(id){
 const k=key(id);if(!id||hydrated.has(k)||!canRead())return;hydrated.add(k);
 try{const value=readJournalCDQ(id);if(value?.owner!==calibrationIdentity().email||value.clientId!==String(id)||value.version!==1)return;
  if(Number.isSafeInteger(value.changes)&&value.changes>=0)changes.set(k,value.changes);
  if(Number.isSafeInteger(value.satisfied)&&value.satisfied>=0)satisfied.set(k,Math.min(value.satisfied,changes.get(k)||0));
  if(Array.isArray(value.pending)){const rows=value.pending.filter(row=>Array.isArray(row)&&row.length>=2&&typeof row[0]==='string'&&typeof row[1]==='string');saveWaits.set(k,new Map(rows.map(row=>[row[0],row[1]])));saveWaitSince.set(k,new Map(rows.map(row=>[row[0],Number.isFinite(row[2])?row[2]:Date.now()])));}
  if(Array.isArray(value.restoredReports3065))for(const r of value.restoredReports3065)waitRestored3065(k,r);
  if(Array.isArray(value.reviews))reviews.set(k,new Set(value.reviews.filter(token=>typeof token==='string')));
  if(Array.isArray(value.acknowledgements)){const acks=new Map(value.acknowledgements.filter(row=>Array.isArray(row)&&typeof row[0]==='string'&&row[1]?.clientId===String(id)));reviewReceipts.set(k,acks);for(const [token,detail] of acks)if(reviews.get(k)?.has(token))equipment.acknowledge(token,detail);}
  if(value.ready?.status==='ready'&&value.ready.clientId===String(id)&&typeof value.ready.fileId==='string'){states.set(k,value.ready);if(value.ready.engineBaselineV2754?.fingerprint){engineListsV2754.set(k,value.ready.engineBaselineV2754);markListResume3007(value.ready.engineBaselineV2754);}if(Array.isArray(value.ready.enginePendingRowsV2754))enginePendingRowsV2754.set(k,new Map(value.ready.enginePendingRowsV2754.filter(row=>row?.reportId).map(row=>[row.reportId,row])));if(Array.isArray(value.ready.engineDataAcksV2754))engineDataAcksV2754.set(k,new Map(value.ready.engineDataAcksV2754.filter(row=>Array.isArray(row)&&row.length===2&&row.every(value=>typeof value==='string'))));if(Array.isArray(value.ready.engineRetiredRequestsV2754))engineRetiredRequestsV2754.set(k,new Set(value.ready.engineRetiredRequestsV2754.filter(token=>typeof token==='string')));}
  if(Array.isArray(value.enginePendingRowsV2754))enginePendingRowsV2754.set(k,new Map(value.enginePendingRowsV2754.filter(row=>row?.reportId).map(row=>[row.reportId,row])));
  if(Array.isArray(value.engineDataAcksV2754))engineDataAcksV2754.set(k,new Map(value.engineDataAcksV2754.filter(row=>Array.isArray(row)&&row.length===2&&row.every(value=>typeof value==='string'))));
  if(Array.isArray(value.engineRetiredRequestsV2754))engineRetiredRequestsV2754.set(k,new Set(value.engineRetiredRequestsV2754.filter(token=>typeof token==='string')));
 }catch{journalErrorsV20261028.set(k,journalInvalidCDQ);}
}
function persistClient(id){
 if(!id||!canRead())return false;const k=key(id),r=states.get(k),ready=r?.status==='ready'?{...Object.fromEntries(['status','fileId','clientId','folderId','count','listRevision','listStamp','checkedAt','updatedAt','digest','rows','sourceIndexV2751','guardedSaveV2751','sourceManifestValidated','enginePdfV2754','engineBaselineV2754','reconciliationRequired'].filter(name=>r[name]!==undefined).map(name=>[name,r[name]]))}:null;
 try{writeJournalCDQ(id,JSON.stringify({version:1,restoredReports3065:[...(restoredReports3065.get(k)?.values()||[])],owner:calibrationIdentity().email,clientId:String(id),changes:changes.get(k)||0,satisfied:satisfied.get(k)||0,pending:[...(saveWaits.get(k)||[])].map(([source,token])=>[source,token,saveWaitSince.get(k)?.get(source)||Date.now()]),reviews:[...(reviews.get(k)||[])],acknowledgements:[...(reviewReceipts.get(k)||[])].filter(([token])=>reviews.get(k)?.has(token)),enginePendingRowsV2754:[...(enginePendingRowsV2754.get(k)||new Map()).values()],engineDataAcksV2754:[...(engineDataAcksV2754.get(k)||[])],engineRetiredRequestsV2754:[...(engineRetiredRequestsV2754.get(k)||[])],ready}));journalErrorsV20261028.delete(k);}catch(error){if(!journalErrorsV20261028.has(k))journalErrorsV20261028.set(k,'La reprise locale de cette liste ne peut pas être enregistrée. Gardez cette fenêtre ouverte et libérez de l’espace sur cet appareil, puis réessayez.');paint(id,'',true);publishBackground();return false;}
 publishBackground();return true;
}
// V3-74. A card is an account-scoped local wait, not a remote job handle.
const verificationFlightsV374 = new Map();
function externalConflict(entry) {
 return !!entry && entry.publicationStatusV2885!=='superseded-local' &&
   (entry.pdf?.status==='conflict' || entry.reconciliationRequired===true);
}
function needsDriveCheck(entry){return listPublicationPendingV2885(entry)||externalConflict(entry);}
function waitBindingV374(k) {
 const entry=engineListsV2754.get(k), state=states.get(k);
 return JSON.stringify([epoch,k,generationOf(k),state?.clientId,state?.folderId,state?.fileId,
   entry?.reportId,entry?.revision,entry?.publicationStatusV2885,entry?.pdf?.status,
   entry?.pdf?.fileId,entry?.pdf?.driveRevision,entry?.pdf?.revision]);
}
function activeLocalV374(k) {
 return [jobs,refreshFlightsV2792,engineImportsV2754,engineListFlightsV2754,engineReconcileFlightsV2792,
   readGuards,clientTimers,waitChecks].some(map=>map.has(k)) || !!saveWaits.get(k)?.size || !!enginePendingRowsV2754.get(k)?.size;
}
async function verifyPublicationV374(task, sessionCurrent=()=>true) {
 const id=task?.clientId, k=key(id), entry=engineListsV2754.get(k), state=states.get(k), api=engineV2754();
 const busy=()=>{throw Error('La tâche ou le compte a changé. Actualisez son état.');};
 const guard=()=>{
   if(!sessionCurrent() || !canWrite() || !queueOwner() || navigator.onLine===false || !api || api!==engineV2754() ||
      task?.source!=='balance-list' || task.owner!==calibrationIdentity().email || task.jobId!==key(id) ||
      entry!==engineListsV2754.get(k) || state!==states.get(k) || !needsDriveCheck(entry) ||
      task.waitBinding!==waitBindingV374(k) || activeLocalV374(k)) busy();
 };
 guard(); if(verificationFlightsV374.has(k)) throw Error('Vérification déjà en cours.');
 const flight={};verificationFlightsV374.set(k,flight);
 try {
   const folder=state?.folderId, localId=entry.pdf?.fileId || state?.fileId, rev=entry.revision;
   if(state?.clientId!==id || entry.clientId!==id || !folder || (!localId && !entry.reportId) ||
      (entry.pdf?.fileId && state.fileId && state.fileId!==entry.pdf.fileId) || !Number.isSafeInteger(rev) || rev<1)
      throw Error('Identité locale de la publication incomplète. Suivi conservé.');
   const keyLocal=journalKey(id), savedJournal=localStorage.getItem(keyLocal), j=JSON.parse(savedJournal), ready=j?.ready, disk=ready?.engineBaselineV2754;
   if(j?.version!==1 || j.owner!==task.owner || j.clientId!==id || ready?.status!=='ready' || ready.clientId!==id || ready.folderId!==folder ||
      ready.fileId!==state.fileId || !needsDriveCheck(disk) || disk.clientId!==id || disk.revision!==rev || disk.reportId!==entry.reportId ||
      disk.pdf?.fileId!==entry.pdf?.fileId || disk.pdf?.revision!==entry.pdf?.revision || disk.pdf?.driveRevision!==entry.pdf?.driveRevision ||
      j.pending?.length || (j.enginePendingRowsV2754??ready.enginePendingRowsV2754)?.length ||
      (j.changes||0)!==(changes.get(k)||0) || (j.satisfied||0)!==(satisfied.get(k)||0)) busy();
   // No repair:true, import, placement, renderer, cancellation or delete RPC.
   const r=await api.call('list',{clientId:id}); guard();
   if(r?.ok!==true || r.clientId!==id || r.destinationId!==folder || r.baselineComplete!==true || !Array.isArray(r.items) ||
      !Number.isSafeInteger(r.revision) || r.revision<rev || (entry.reportId && r.reportId!==entry.reportId) ||
      (localId && r.pdf?.fileId && localId!==r.pdf.fileId)) throw Error('La réponse ne correspond pas à cette publication. Suivi conservé.');
   if(r.pdf?.status==='conflict'||r.reconciliationRequired===true) throw Error('Drive et la liste diffèrent encore. La réconciliation reste à faire depuis « Tâches en cours ».');
   if(['pending','running'].includes(r.pdf?.status)) return 'Publication toujours en cours sur le serveur. Aucun changement local.';
   const pdf=r.pdf, superseded=r.revision>rev;
   if(!confirmedListFormatV2885(r) || pdf.errorCode ||
      (localId && localId!==pdf.fileId) || (!superseded && entry.pdf?.revision===rev && entry.pdf.driveRevision && entry.pdf.driveRevision!==pdf.driveRevision) ||
      (superseded && (!localId || !entry.reportId || entry.externalRevision || entry.invalidated || needsUpdate(k))))
      throw Error('Révision publiée non confirmée. Suivi conservé.');
   if(superseded && !window.confirm('Le moteur confirme une révision plus récente de la même liste. Classer uniquement cet ancien suivi sur cet appareil si Drive confirme aussi cette révision ? La copie locale sera conservée, sans déclarer l’ancienne publication réussie.'))return 'Ancien suivi conservé.';
   guard();
   const listing=await call('obtenirContenuDossierParesseux',folder,id);guard();
   const dir=listing?.contenu;
   if(dir?.id!==folder || !Array.isArray(dir.fichiers) || [listing,dir].some(v=>v.complete===false || v.charge===false || v.nextPageToken || v.partial || v.truncated || v.tronque || v.incomplete) ||
      (listing.source && norm(listing.source)!=='drive') || dir.fichiers.filter(f=>f.id===pdf.fileId && ['PDF','application/pdf'].includes(f.mimeType||f.type)).length!==1)
      throw Error('Le fichier exact n’est pas confirmé dans le dossier attendu. Suivi conservé.');
   const meta=await call('obtenirMetaDocumentPdfCDQ',pdf.fileId);guard();
   if(meta?.id!==pdf.fileId || meta.clientId!==id || meta.revision!==pdf.driveRevision ||
      (meta.folderId && meta.folderId!==folder) || (meta.destinationId && meta.destinationId!==folder) ||
      meta.trashed || !Number.isSafeInteger(meta.taille) || meta.taille<8)
      throw Error('Les métadonnées Drive ne confirment pas la révision publiée. Suivi conservé.');
   if(localStorage.getItem(keyLocal)!==savedJournal) busy();
   // Newer proof is NOT a receipt for rev. Retain old rows and old PDF, make
   // the cached baseline non-authoritative and stop only its obsolete poll.
   const receipt=superseded?{publicationStatusV2885:'superseded-local',invalidated:true,supersededByV374:{fileId:pdf.fileId,revision:r.revision,driveRevision:pdf.driveRevision}}:
     {pdf:{...pdf},publicationStatusV2885:'confirmed',polls:0,reconciliationRequired:false,externalImportPendingV2885:false,externalImportPrepared:false,externalRevision:null};
   const published=superseded?{}:{fileId:pdf.fileId,updatedAt:pdf.driveRevision,enginePdfV2754:receipt.pdf,reconciliationRequired:false};
   j.ready={...ready,...published,engineBaselineV2754:{...disk,...receipt}};
   writeJournalCDQ(id,JSON.stringify(j));
   const baseline={...entry,...receipt};engineListsV2754.set(k,baseline);states.set(k,{...state,...published,engineBaselineV2754:baseline});
   clearTimeout(publicationTimers.get(k));publicationTimers.delete(k);
   cdqListProgressStepV2778(id,100,'Vérification terminée',superseded?'cancelled':'ready');
   if(!needsUpdate(k))paint(id,'');
   publishBackground();
   return superseded?'Ancien suivi classé sur cet appareil. La copie conservée n’a pas été remplacée.':'Fichier et révision confirmés dans Drive. Suivi de cette publication clos sur cet appareil.';
 } finally {if(verificationFlightsV374.get(k)===flight)verificationFlightsV374.delete(k);}
}

function receiptBlock3007(k) {
 if(manualChecksCDQ.has(k))return 'Vérification en cours.';
 if(navigator.onLine===false)return 'Connexion requise pour vérifier Drive.';
 if(!canWrite())return 'Le compte actif est en lecture seule.';
 if(!queueOwner())return 'Une autre session gère la file de ce compte.';
 if(!engineV2754())return 'Connexion au service des rapports requise.';
 if(saveWaits.get(k)?.size)return 'Sauvegarde du rapport à confirmer dans Drive.';
 if(enginePendingRowsV2754.get(k)?.size)return 'Publication du rapport à confirmer avant la liste.';
 if(waitChecks.has(k))return 'Vérification du reçu du rapport.';
 if(engineImportsV2754.has(k))return 'Importation de la liste en cours.';
 if(engineListFlightsV2754.has(k))return 'Lecture de la révision sur le serveur.';
 if(engineReconcileFlightsV2792.has(k))return 'Comparaison de la liste et des rapports.';
 if(readGuards.has(k))return 'Lecture du dossier en cours.';
 if(jobs.has(k)||refreshFlightsV2792.has(k))return 'Mise à jour de la liste en cours.';
 if(clientTimers.has(k))return 'Actualisation de la liste programmée.';
 return '';
}
// A receipt can arrive during the last local check. Repaint after releasing
// that exact guard, only for a wait still visible in the same account.
function releaseRead3007(map,k,flight) {
 if(map.get(k)!==flight)return;
 map.delete(k);
 if(k.startsWith(calibrationIdentity().email+'|')&&needsDriveCheck(engineListsV2754.get(k))){
   try{window.cdqPendingTasksV20261112?.localChanged?.();}catch{}
 }
}
function handoffToList3092(k){
 const pending=saveWaits.get(k),deferred=deferredListReceipts3086.get(pending);
 if(enginePendingRowsV2754.get(k)?.size)return false;
 const active=pending?.size?deferred?.ticket:listSaveReceipts.get(k);
 if(!active||active.confirmed3092||active.epoch!==epoch||key(active.clientId)!==k||Date.now()-active.start>=28000)return false;
 return !pending?.size||(pending.size===1&&pending.values().next().value===deferred.token);
}
function listTasks(){
 const account=calibrationIdentity().email,prefix=account+'|',items=[];
 if(!account||!canRead())return items;
 const keys=new Set([...listSaveReceipts.keys(),...restoredReports3065.keys(),...saveWaits.keys(),...changes.keys(),...reviews.keys(),...jobs.keys(),...refreshFlightsV2792.keys(),...clientTimers.keys(),...engineImportsV2754.keys(),...engineListFlightsV2754.keys(),...engineListsV2754.keys(),...enginePendingRowsV2754.keys(),...manualChecksCDQ.keys(),...manualIssuesCDQ.keys(),...waitChecks.keys(),...failed.keys(),...journalErrorsV20261028.keys()]);
 for(const k of keys){
  if(!k.startsWith(prefix))continue;
  absorbPeerCDQ(k.slice(prefix.length));
  const checkingRestore=!!restoredReports3065.get(k)?.size;
  if(!checkingRestore&&isPaused(k)&&!needsDriveCheck(engineListsV2754.get(k))&&!saveWaits.get(k)?.size&&!enginePendingRowsV2754.get(k)?.size&&!journalErrorsV20261028.has(k))continue;
  const id=k.slice(prefix.length),entry=engineListsV2754.get(k),publication=needsDriveCheck(entry),running=manualChecksCDQ.has(k)||waitChecks.has(k)||jobs.has(k)||(refreshFlightsV2792.has(k)&&!refreshFlightsV2792.get(k).probing)||engineImportsV2754.has(k)||engineListFlightsV2754.has(k);
  const saving=!!saveWaits.get(k)?.size||!!enginePendingRowsV2754.get(k)?.size,issue=journalErrorsV20261028.get(k)||manualIssuesCDQ.get(k)||failed.get(k)?.message;
  const relay=failed.get(k)?.livePublication3097;
  const continuing=!!relay&&!saving&&clientTimers.has(k)&&relay.epoch===epoch&&
    (changes.get(k)||0)===relay.change&&relay.until>Date.now()&&needsUpdate(k)&&!listCalmV3021(id)&&
    navigator.onLine!==false&&canWrite()&&queueOwner();
  const passing=handoffToList3092(k)||continuing;
  if(!passing&&!checkingRestore&&!running&&!publication&&!saving&&!issue&&listCalmV3021(id))continue; // calme confirmé : un minuteur périmé n'est pas une tâche
  if(!passing&&!checkingRestore&&!running&&!publication&&!saving&&!needsUpdate(k)&&!issue)continue; // minuteur seul, sans changement en attente : pas une tâche
  const progress=cdqListProgressV2778.get(k);
  const conflict=externalConflict(entry);
  const phase=issue||(checkingRestore&&restoreMessage3065)||(publication&&listMessage3027(entry))|| (conflict?'La révision de la liste doit être vérifiée dans Drive':publication?((entry.polls&&entry.publicationWaitMs>=256500)?'Publication sans confirmation après les contrôles automatiques':'Publication dans Drive'):saving?'En attente de la sauvegarde du rapport':running?(progress?.label||'Vérification du dossier client'):'Vérification en attente');
  const blocked=publication?receiptBlock3007(k):'';
  const phaseLabel=checkingRestore?phase:publication?(issue||listMessage3027(entry)||blocked||(conflict?'La révision de la liste doit être vérifiée dans Drive':phase)):'';
  items.push({source:'balance-list',jobId:k,clientId:id,phaseLabel,owner:account,clientName:root(id)?.nom||root(id)?.name||'',fileName:'Liste de balance.pdf',folderName:'Liste de balance',status:issue||conflict?'bloque':(checkingRestore||publication||saving)&&!running?'sauvegarde_a_verifier':'en_cours',phase,unresolvedDrive:conflict,waitBinding:publication?waitBindingV374(k):null,canVerifyPublication:publication&&!blocked&&!activeLocalV374(k)&&canWrite(),verificationBlock3007:blocked,description:publication?'Le suivi local attend le reçu de la révision '+entry.revision+'.':'',percent:running&&!issue&&!conflict?progress?.value:null,canCancel:!checkingRestore&&!publication&&(!running||readGuards.has(k)),generation:generationOf(k),listState3053:{running,saving,publication,
    pendingFileId:enginePendingRowsV2754.get(k)?.size===1?enginePendingRowsV2754.get(k).values().next().value.id:'',
    // Le moteur a confirmé ce PDF. Entre le reçu et la libération de la copie
    // locale, la vérification de la liste attend exactement le même envoi.
    starting3092:passing||(!saving&&needsUpdate(k)&&clientTimers.has(k)&&clientTimerDeadlinesV2770.get(k)<=Date.now()+150),issue:!!issue,errorCode:publication?entry?.pdf?.errorCode||'':'',conflict:!!(publication&&(entry?.pdf?.status==='conflict'||entry?.reconciliationRequired)),overdue:!!(publication&&entry?.polls&&entry?.publicationWaitMs>=256500),publishing:!!(publication&&entry?.pdf?.status==='running')},waitsNature:waitsNatureCDQ(k)});
 }
 return items;
}
function cancelCheck(task){
 const current=listTasks().find(row=>row.jobId===task.jobId&&row.owner===task.owner);
 if(!current?.canCancel||!canWrite())throw Error('La tâche a changé. Actualisez son état.');
 // Relecture au moment de l'action (voir waitsNatureCDQ) : l'annulation
 // vise la vérification en cours pour cette liste, relue maintenant;
 // elle n'est refusée que si la nature du suivi a changé depuis
 // l'affichage. Sans nature capturée (ancien panneau), repli sur
 // l'ancienne comparaison de génération.
 if(task.waitsNature!==undefined?!sameWaitsNatureCDQ(task.waitsNature,current.jobId):task.generation!==current.generation)
  throw Error('La tâche a changé. Actualisez son état.');
 const k=current.jobId,storageKey='cdqListPaused2906:'+k;
 // Persist before reporting success. A failed write must leave this task visible.
 try{localStorage.setItem(storageKey,current.generation);if(localStorage.getItem(storageKey)!==current.generation)throw Error('readback');}
 catch{throw Error('L’annulation n’a pas pu être conservée sur cet appareil. La tâche reste en attente.');}
 pausedGeneration.set(k,current.generation);
 const guard=readGuards.get(k);if(guard)guard.cancelled=true;
 clearFailure(k);pausedClients.delete(k);clientTimerDeadlinesV2770.delete(k);
 cdqListProgressStepV2778(task.clientId,0,'','cancelled');publishBackground();return true;
}
function dropSaveWaits(task){
 const current=listTasks().find(row=>row.jobId===task.jobId&&row.owner===task.owner);
 if(!current||!canWrite())throw Error('La tâche a changé. Actualisez son état.');
 // Relecture au moment de l'action (voir waitsNatureCDQ) : le retrait
 // porte sur le suivi relu maintenant. Il n'est refusé que si sa nature
 // a changé depuis l'affichage (attente nouvelle jamais vue, autre
 // révision de publication). Sans nature capturée (ancien panneau),
 // repli sur l'ancienne comparaison de génération.
 if(task.waitsNature!==undefined?!sameWaitsNatureCDQ(task.waitsNature,current.jobId):task.generation!==current.generation)
  throw Error('La tâche a changé. Actualisez son état.');
 const k=current.jobId,waits=saveWaits.get(k);
 const entry=engineListsV2754.get(k),publication=needsDriveCheck(entry);
 if(!waits?.size&&!publication)throw Error('Il n’y a plus d’attente de reçu à retirer pour cette liste.');
 const kept=waits?[...waits]:[],since=saveWaitSince.get(k);
 if(waits)waits.clear();saveWaitSince.delete(k);
 let state,supersededEntry;
 if(publication){state=states.get(k);supersededEntry={...entry,publicationStatusV2885:'superseded-local'};engineListsV2754.set(k,supersededEntry);if(state)states.set(k,{...state,engineBaselineV2754:supersededEntry});}
 if(!persistClient(current.clientId)){if(waits)saveWaits.set(k,new Map(kept));if(since)saveWaitSince.set(k,since);if(publication){engineListsV2754.set(k,entry);if(state)states.set(k,state);}throw Error('Le retrait du suivi n’a pas pu être conservé sur cet appareil. La tâche reste en attente.');}
 publishBackground();return true;
}

function publishBackground(){
 const current=calibrationIdentity().email;
 window.cdqDriveBackgroundV2746?.setPending?.('balance-list',listTasks().length,current);
 window.cdqPendingTasksV20261112?.localChanged?.();
}
const waiting=id=>{restoreClient(id);return (saveWaits.get(key(id))?.size||0)>0;};
const needsUpdate=k=>(changes.get(k)||0)>(satisfied.get(k)||0)||(reviews.get(k)?.size||0)>0;
async function reconcileWaits(id,acceptRetained=null,force=false){
 restoreClient(id);const k=key(id);if(isPaused(k)||!waiting(id)||!canWrite()||!queueOwner())return;
 if(waitChecks.has(k))return waitChecks.get(k);
 /* Lot GEL-2 : plafond de cadence des vérifications automatiques (voir la
    déclaration de waitAutoCheckAtV3045). On ne refait ni les lectures ni la
    republication de présence si la dernière vérification automatique de
    cette attente date de moins de WAIT_AUTO_CHECK_MIN_MS_V3045. */
 if(!force&&!acceptRetained&&Date.now()-(waitAutoCheckAtV3045.get(k)||0)<WAIT_AUTO_CHECK_MIN_MS_V3045)return;
 const version=epoch,account=calibrationIdentity().email;
 // Seul le dernier reçu local de cette attente peut déjà conduire à une
 // vérification complète. Les reprises explicites gardent leur propre chemin.
 const originalWait=saveWaits.get(k);
 const waitToken=!force&&!acceptRetained&&originalWait?.size===1&&originalWait.values().next().value;
 const task=(async()=>{for(const [sourceId,saveId]of [...(saveWaits.get(k)||[])]){
  // Une sauvegarde de secours prouve que les données sont encore sur cet
  // appareil. Seul un reçu identifié peut libérer une attente du moteur.
  const raw=String(saveId||'').replace(/^(?:fields_|save-)/,'');
  const validId=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(s);
  const current=()=>version===epoch&&account===calibrationIdentity().email&&canWrite()&&queueOwnerRawV3021()&&
   !isPaused(k)&&!journalErrorsV20261028.has(k)&&!journalPeersCDQ.has(k)&&saveWaits.get(k)?.get(sourceId)===saveId&&
   journalHeadsCDQ.get(k)===localStorage.getItem(journalKey(id));
  if(!current())continue;
  const receipt=await window.cdqDriveSaveStatusV2749?.(sourceId,saveId,String(id));
  if(!current())continue;
  if(acceptRetained&&!acceptRetained(receipt,sourceId,saveId))continue;
  const detail={owner:account,clientId:String(id),sourceId,saveId};
  const matches=receipt?.sourceId===sourceId&&receipt.saveId===saveId&&receipt.clientId===String(id)&&
    (!receipt.owner||receipt.owner===account)&&!receipt.localOnly&&receipt.remoteOutcome!=='unconfirmed';
  const proof=matches&&validId(raw)&&receipt.requestId===raw&&receipt.owner===account&&
   receipt.ok!==false&&!receipt.pending&&!receipt.pendingSaveId&&Number.isSafeInteger(receipt.revision)&&
   receipt.revision>0&&[receipt.id,receipt.fileId].every(file=>!file||file===sourceId);
  if(proof&&receipt.status==='acknowledged'&&!sourceId.startsWith('cdq-local-')){
    await saved({detail:{...receipt,...detail,id:sourceId}},false,acceptRetained!==null);
  }else if(matches&&receipt.status==='acknowledged'&&receipt.ok!==false&&
     (receipt.ok===true||receipt.committedSaveIdV2749===saveId)&&receipt.revision&&!receipt.pending&&!receipt.pendingSaveId&&
     [receipt.requestId,receipt.uploadId,receipt.committedSaveIdV2749].every(token=>!token||token===saveId||token===raw)&&
     ((receipt.id===sourceId||receipt.fileId===sourceId)&&[receipt.id,receipt.fileId].every(f=>!f||f===sourceId)||
      sourceId.startsWith('cdq-local-')&&receipt.uploadId===saveId)){
    await saved({detail:{...receipt,...detail}},false,acceptRetained!==null);
  }else if(proof&&['superseded','retired'].includes(receipt.status)){
    retired({...receipt,...detail});
  }else if(navigator.onLine!==false&&validId(raw)&&(force||Date.now()-(saveWaitSince.get(k)?.get(sourceId)||Date.now())>=WAIT_BOUND_MS)){
   const action=window.cdqReportEngineActionsV2754;
   if(typeof action?.saveStatus!=='function')continue;
   const rows=[...(enginePendingRowsV2754.get(k)?.values()||[])].filter(row=>row.id===sourceId&&[saveId,raw].includes(row.saveId));
   const reportId=rows.length===1&&validId(rows[0].reportId)?rows[0].reportId:sourceId;
   if(sourceId.startsWith('cdq-local-')&&!validId(reportId))continue;
   const verdict=await action.saveStatus({owner:account,reportId,fileId:sourceId,clientId:String(id),requestId:raw,saveId});
   if(!current()||navigator.onLine===false||action!==window.cdqReportEngineActionsV2754||
      verdict?.ok!==true||verdict.requestId!==raw||!validId(verdict.reportId)||
      !Number.isSafeInteger(verdict.revision)||verdict.revision<=0||
      (verdict.clientId!==undefined&&verdict.clientId!==String(id))||
      (validId(reportId)?verdict.reportId!==reportId:verdict.fileId!==sourceId)||
      (!sourceId.startsWith('cdq-local-')&&verdict.fileId&&reportId!==sourceId&&verdict.fileId!==sourceId))continue;
   const proof={...verdict,...detail,id:verdict.fileId||sourceId};
   if(verdict.status==='acknowledged'&&verdict.fileId)await saved({detail:proof},false,acceptRetained!==null);
   else if(['retired','superseded'].includes(verdict.status))retired(proof);
  }
 }
 const eligible=()=>!force&&version===epoch&&account===calibrationIdentity().email&&canWrite()&&queueOwnerRawV3021()&&!waiting(id)&&!journalErrorsV20261028.has(k);
 if(!eligible())return;
 const repair=()=>refreshEngineListV2754(id,{repair:true}).catch(()=>{});
 // Le reçu du moteur peut arriver pendant la lecture du journal local.
 // Partager uniquement l’examen lancé par la libération de cette attente,
 // après vérification du fichier et de sa révision dans resumeListReceipt3086.
 const ticket=listSaveReceipts.get(k),resumed=resumedListReceipts3090.get(ticket);
 if(!waitToken||resumed?.pending!==originalWait||resumed.token!==waitToken||
    ticket.epoch!==version||ticket.clientId!==id||saveWaits.get(k)!==originalWait){repair();return;}
 // Ne pas lancer de réparation en parallèle des deux lectures qui encadrent
 // l'inventaire Drive. Libérer waitChecks sans bloquer une reprise manuelle.
 const api=engineV2754(),change=changes.get(k)||0;
 ticket.promise.then(ready=>{
   if(!eligible()||key(id)!==k||api!==engineV2754()||navigator.onLine===false||isPaused(k)||
      journalPeersCDQ.has(k)||manualChecksCDQ.has(k)||deferForDeletion(id)||listSaveReceipts.has(k)||
      enginePendingRowsV2754.get(k)?.size||change!==(changes.get(k)||0))return;
   if(ready&&ready===states.get(k)&&ready.engineBaselineV2754===engineListsV2754.get(k)&&verifiedListFreshV2884(id))return;
   repair();
 }).catch(()=>{});
 })().catch(error=>{if(version===epoch&&account===calibrationIdentity().email){journalErrorsV20261028.set(k,'La vérification des reçus de cette liste a échoué : '+String(error?.message||error||'erreur inconnue'));publishBackground();}}).finally(()=>{releaseRead3007(waitChecks,k,task);if(version===epoch&&account===calibrationIdentity().email){absorbPeerCDQ(id);publishBackground();signalTrackingCDQ(id);}});waitAutoCheckAtV3045.set(k,Date.now());waitChecks.set(k,task);return task;
}
// Candidate 12 : Réconcilier pour TOUTE tâche Liste bloquée, pas
// seulement les attentes de reçu de rapport. Ancien suivi de
// publication (ex. révision 421) ou vérification en attente :
// si le serveur confirme une révision >= révision locale, même
// fichier/rapport, sans conflit ni publication en cours, on
// classe l'ancien suivi local et on repart de l'état serveur.
function listSupersedeDecisionV3021({localRevision=0,serverRevision=0,confirmed=false,sameClient=false,sameFile=false,sameReport=false,conflict=false,pending=false}={}){return confirmed&&sameClient&&sameFile&&sameReport&&!conflict&&!pending&&Number.isSafeInteger(serverRevision)&&serverRevision>0&&Number.isSafeInteger(localRevision)&&localRevision>=0&&serverRevision>=localRevision;}
const noProofCDQ='Le moteur n’a pas confirmé la publication de cette liste. Le suivi est conservé.';
const changedCDQ='Le compte, le dossier ou le suivi a changé. Vérifiez la tâche actuelle.';
function deferRetirementCDQ(d){
 if(d.localOnly===true||d.remoteOutcome==='unconfirmed')return true;
 if(d.confirmedStatus!=='acknowledged'&&d.remoteOutcome!=='confirmed')return false;
 // Si le moteur avait déjà reçu ce rapport, reprendre le chemin normal
 // du reçu. Un retrait local ne peut jamais effacer cette sauvegarde.
 const id=String(d.clientId||'');
 if(id&&d.owner===calibrationIdentity().email&&canWrite()&&waiting(id))
  reconcileWaits(id,null,true).catch(()=>{});
 return true;
}
function waitState(id=client()){
 id=String(id||'');
 const idle={clientId:id,waiting:false,confirmed:false,message:'',canReconcile:false,canDropWaits:false};
 if(!id||!canRead())return idle;
 absorbPeerCDQ(id);restoreClient(id);
 const k=key(id),entry=engineListsV2754.get(k),publication=needsDriveCheck(entry);
 const pending=!!saveWaits.get(k)?.size,rows=!!enginePendingRowsV2754.get(k)?.size;
 const running=manualChecksCDQ.has(k)||activeTrackingCDQ(k);
 const issue=journalErrorsV20261028.get(k)||manualIssuesCDQ.get(k)||failed.get(k)?.message;
 if(!pending&&!rows&&!publication&&!issue&&!running&&(!needsUpdate(k)||isPaused(k)))return idle;
 const queueBlockCDQ=!queueOwnerRawV3021();
 // Le navigateur peut retrouver le réseau avant la session et la réponse du moteur.
 const checkingConnection=!running&&navigator.onLine!==false&&canWrite()&&!queueBlockCDQ&&!isPaused(k)&&
  (window.cdqOfflineProvisionalV3025===true||window.cdqReportEngineSelectorV2754?.checking===true);
 const retryScheduled=checkingConnection&&window.cdqOfflineProvisionalV3025===true&&window.cdqReconnexionDifferee3105===true;
 const block=running?'Vérification en cours.':
  navigator.onLine===false?'Hors ligne. La vérification reprendra une fois connecté.':
  !canWrite()?'Le compte actif est en lecture seule.':
  queueBlockCDQ?'Une autre fenêtre gère la file de ce compte.':
  isPaused(k)?'Le suivi de cette liste est en pause.':
  retryScheduled?'Connexion non confirmée. Nouvelle tentative automatique.':
  checkingConnection?'Vérification de la connexion.':
  !engineV2754()?'Le service des rapports est indisponible.':'';
 const reason=pending||rows?'La sauvegarde d’un rapport reste à confirmer.':
  publication?listMessage3027(entry):'La vérification des rapports reste en attente.';
 const message=journalErrorsV20261028.get(k)||block||issue||reason;
 // Lot 1.2 (rupture B) : le blocage « autre fenêtre » seul n'empêche plus
 // Réconcilier — reconcile() tente alors la réclamation du bail
 // (queueOwner) et ne procède que si le bail est réellement obtenu. Tous
 // les autres blocages (hors ligne, lecture seule, vérification en cours,
 // pause, service indisponible) et un journal en erreur restent fermés.
 return {...idle,waiting:true,checkingConnection,retryScheduled,kind:running?'verification':pending||rows?'rapport':publication?'publication':'verification',
  canReconcile:(!block||block==='Une autre fenêtre gère la file de ce compte.')&&!journalErrorsV20261028.has(k),canDropWaits:(pending||publication)&&canWrite(),revision:entry?.revision||0,message};
}
// Une lecture manuelle n'autorise aucune annulation ni publication et ne
// classe jamais un travail de saisie parmi les révisions confirmées.
async function reconcileListPublicationV3021(id,current){
 const k=key(id),entry=engineListsV2754.get(k),state=states.get(k),api=engineV2754();
 const raw=journalHeadsCDQ.get(k),original=raw&&decodeJournalCDQ(id,raw);
 const before=original?.ready,base=before?.engineBaselineV2754;
 const file=state?.fileId,folder=state?.folderId,revision=entry?.revision;
 if(!api||!current()||!file||!folder||!entry?.reportId||!entry.fingerprint||entry.clientId!==id||
    !Number.isSafeInteger(revision)||revision<=0||entry.pdf?.fileId!==file||state.clientId!==id||state.status!=='ready'||
    before?.status!=='ready'||before.fileId!==file||before.folderId!==folder||base?.clientId!==id||
    base?.pdf?.fileId!==file||base?.reportId!==entry.reportId||base?.revision!==revision||
    base.pdf.driveRevision!==entry.pdf.driveRevision||base.pdf.revision!==entry.pdf.revision||
    original.pending?.length||original.reviews?.length||original.enginePendingRowsV2754?.length||
    before.enginePendingRowsV2754?.length||original.changes!==original.satisfied)return false;
 const generation=generationOf(k),fingerprint=clientFingerprint(id);
 const eligible=()=>current()&&!entry.invalidated&&!entry.externalRevision&&!entry.externalImportPendingV2885&&
  !entry.externalImportPrepared&&!entry.reconciliationRequired&&entry.pdf?.status!=='conflict'&&
  !saveWaits.get(k)?.size&&!enginePendingRowsV2754.get(k)?.size&&!needsUpdate(k)&&!failed.has(k)&&
  !jobs.has(k)&&!refreshFlightsV2792.has(k)&&!engineImportsV2754.has(k)&&!engineReconcileFlightsV2792.has(k)&&
  !readGuards.has(k)&&!waitChecks.has(k)&&!peerScans.has(k)&&!clientTimers.has(k)&&
  !window.cdqFileDeletionV2746?.activeForClient?.(id)&&generation===generationOf(k);
 // Relecture au moment de l'action : plutôt que d'exiger la même chaîne
 // de journal qu'à l'entrée (toute vérification qui rafraîchit le bloc
 // ready la périmait), on relit le journal et on compare sa NATURE :
 // même liste prête (fichier, dossier, rapport, révision, révisions du
 // PDF), toujours aucune attente ni revue ni ligne moteur en suspens,
 // et changes===satisfied comme à l'entrée. Un journal illisible ou
 // dont la nature a changé refuse toujours le geste.
 const journalNature=()=>{let fresh;try{fresh=decodeJournalCDQ(id,localStorage.getItem(journalKey(id)));}catch{return null;}
  const fready=fresh?.ready,fbase=fready?.engineBaselineV2754;
  if(!fresh||fready?.status!=='ready'||fready.fileId!==file||fready.folderId!==folder||fready.clientId!==id||
     fbase?.clientId!==id||fbase?.pdf?.fileId!==file||fbase?.reportId!==entry.reportId||fbase?.revision!==revision||
     fbase?.pdf?.driveRevision!==entry.pdf.driveRevision||fbase?.pdf?.revision!==entry.pdf.revision||
     fresh.pending?.length||fresh.reviews?.length||fresh.enginePendingRowsV2754?.length||
     fready.enginePendingRowsV2754?.length||fresh.changes!==fresh.satisfied)return null;return fresh;};
 const unchanged=()=>eligible()&&engineListsV2754.get(k)===entry&&states.get(k)===state&&
  entry.revision===revision&&entry.pdf?.fileId===file&&state.folderId===folder&&
  clientFingerprint(id)===fingerprint&&journalNature()!==null;
 if(!unchanged()||engineListFlightsV2754.has(k))return false;
 let committed;
 async function read(){
  const r=await api.call('list',{clientId:id});
  if(!unchanged()||r?.ok!==true||r.kind!=='list'||r.found!==true||r.baselineComplete!==true||
     !Array.isArray(r.items)||r.destinationId!==folder||r.pdf?.errorCode||r.invalidated||
     r.items.some(row=>!row||!row.fileId||!['confirmed','legacy'].includes(row.pdf?.status)||
      (row.clientId!==undefined&&row.clientId!==id))||
     r.externalRevision||r.externalImportPendingV2885||r.externalImportPrepared||r.repairQueued||
     !listSupersedeDecisionV3021({localRevision:revision,serverRevision:r.revision,confirmed:confirmedListFormatV2885(r),
       sameClient:r.clientId===id,sameFile:r.pdf?.fileId===file,sameReport:r.reportId===entry.reportId,
       conflict:r.reconciliationRequired===true,pending:listPublicationPendingV2885(r)}))return null;
  if(typeof r.pdf.driveRevision!=='string'||!r.pdf.driveRevision.trim()||
     Date.parse(r.pdf.driveRevision)<Date.parse(entry.pdf.driveRevision)||
     r.revision===revision&&entry.pdf.revision===revision&&entry.pdf.driveRevision&&r.pdf.driveRevision!==entry.pdf.driveRevision)return null;
  return r;
 }
 function commit(record){
  if(!unchanged()||!confirmedListFormatV2885(record.engineBaselineV2754))throw Error(changedCDQ);
  // Le commit se construit sur le journal RELU à cet instant (ses
  // champs hors ready — accusés, jetons retirés — sont préservés tels
  // quels), jamais sur la copie capturée à l'entrée de la fonction.
  const fresh=journalNature();if(!fresh)throw Error(changedCDQ);
  const ready={...fresh.ready};
  for(const field of ['rows','count','updatedAt','sourceIndexV2751','enginePdfV2754','engineBaselineV2754','reconciliationRequired'])ready[field]=record[field];
  committed=JSON.stringify({...fresh,ready});
  writeJournalCDQ(id,committed);
 }
 // Réutiliser la projection et le cache de lecture du module 30.25. Le
 // journal est relu avant que cette voie publie les nouvelles lignes.
 const result=await refreshEngineListV2754(id,{deferReady:true,resume3007:{read,current:unchanged,commit}});
 if(!committed||!eligible()||result!==states.get(k)||!confirmedListFormatV2885(result?.engineBaselineV2754)||
    result.engineBaselineV2754!==engineListsV2754.get(k)||needsDriveCheck(result.engineBaselineV2754)||
    localStorage.getItem(journalKey(id))!==committed)return false;
 rememberListCalmV3021(id);
 finishEngineListProgressV2872(id,result);
 return true;
}
async function reconcile(id=client()){
 id=String(id||'');
 const k=key(id),stamp=epoch,account=calibrationIdentity().email,selected=client(),api=engineV2754();
 const unconfirmed=message=>({clientId:id,confirmed:false,waiting:true,canReconcile:false,message});
 if(!id||!account||!canRead()||id!==selected)return unconfirmed(changedCDQ);
 if(manualChecksCDQ.has(k))return manualChecksCDQ.get(k);
 const initial=waitState(id);
 if(!initial.canReconcile)return unconfirmed(initial.message||'Aucune vérification à effectuer pour ce dossier.');
 // Relecture au moment de l'action : absorber d'abord tout journal écrit
 // par une autre fenêtre du même compte (ou laissé en conflit) au lieu de
 // juger le geste sur un drapeau « pair » ou une erreur périmés. Si un
 // suivi est actif, absorbPeerCDQ ne fait rien et la garde reste fermée.
 journalPeersCDQ.add(k);absorbPeerCDQ(id);
 const same=()=>stamp===epoch&&account===calibrationIdentity().email&&canRead();
 const current=()=>same()&&client()===selected&&canWrite()&&queueOwnerRawV3021()&&!isPaused(k)&&
  navigator.onLine!==false&&api===engineV2754()&&!journalErrorsV20261028.has(k)&&!journalPeersCDQ.has(k);
 const task=Promise.resolve().then(async()=>{
  let confirmed=false,message=noProofCDQ;
  try{
   // Lot 1.2 (rupture B) : tenter la réclamation du bail avant de juger.
   // queueOwner() ne prend le bail que si la fenêtre propriétaire est
   // morte ou absente ; une fenêtre vivante qui travaille le conserve
   // (fenêtre de grâce et signal d'activité du mécanisme existant).
   // current() continue d'exiger le bail brut : sans bail obtenu, rien
   // ne procède et le message reste l'état du bail, pas un faux
   // « changement ».
   queueOwner();
   if(current()&&enginePendingRowsV2754.get(k)?.size)await replayPending3088(id,current,{left:24});
   if(current()&&saveWaits.get(k)?.size)await reconcileWaits(id,null,true);
   if(!current())message=queueOwnerRawV3021()?changedCDQ:'Une autre fenêtre gère la file de ce compte.';
   else if(saveWaits.get(k)?.size||enginePendingRowsV2754.get(k)?.size)message='Un rapport reste à confirmer. Le suivi est conservé.';
   else if(needsUpdate(k)||failed.has(k)){
    // « Réconcilier » doit vérifier pour vrai, pas seulement constater :
    // la vérification forcée du module relit les sources et les compare
    // à Drive. Si tout concorde, la confirmation de publication suit,
    // comme dans la branche sans modification en attente. Aucune donnée
    // n'est forcée : on vérifie et on constate le résultat.
    const check=await refresh(true,false,id);
    if(!current())message=changedCDQ;
    else if(saveWaits.get(k)?.size||enginePendingRowsV2754.get(k)?.size)message='Un rapport reste à confirmer. Le suivi est conservé.';
    else if(needsUpdate(k)||failed.has(k))message=failed.get(k)?.accessNotice||failed.get(k)?.message||(check?.status==='error'&&check.message?String(check.message):'Des modifications restent à vérifier avant que la liste puisse être confirmée.');
    else confirmed=await reconcileListPublicationV3021(id,current);
   }
   else confirmed=await reconcileListPublicationV3021(id,current);
  }catch{confirmed=false;}
  finally{
   if(manualChecksCDQ.get(k)===task)manualChecksCDQ.delete(k);
   if(same()){
    if(confirmed)manualIssuesCDQ.delete(k);
    else if(!journalPeersCDQ.has(k)&&client()===selected)manualIssuesCDQ.set(k,message);
    absorbPeerCDQ(id);publishBackground();signalTrackingCDQ(id);
   }
  }
  if(!same()||client()!==selected)return unconfirmed(changedCDQ);
  const after=waitState(id);
  if(confirmed&&current()&&!after.waiting&&journalConfirmedCDQ(id))
   return {...after,confirmed:true,message:'La publication de la liste est confirmée.'};
  return after.waiting?after:unconfirmed(message);
 });
 manualChecksCDQ.set(k,task);publishBackground();signalTrackingCDQ(id);
 return task;
}
function paintRows(){
 restoreClient(client());
 const id=client(),view=id?projected(id):null,listId=states.get(key(id))?.fileId||listFile(id)?.id;
 for(const row of document.querySelectorAll('.file-row')){row.querySelector('[data-balance-list-working]')?.remove();row.querySelector('[data-balance-list-local-status]')?.remove();if(row.dataset.balanceListBusy!=='false')row.dataset.balanceListBusy='false';
  // Local projection remains available without adding a wide status beside
  // the file title. Drive progress already has its shared indicator.
  if(view?.localPending&&String(row.querySelector('.file-checkbox[data-file-id]')?.dataset.fileId||'')===String(listId||'')){if(row.dataset.balanceListLocalUpdatedAt!==view.localUpdatedAt)row.dataset.balanceListLocalUpdatedAt=view.localUpdatedAt;}
  else delete row.dataset.balanceListLocalUpdatedAt;
 }
}
function projected(id){restoreClient(id);const state=states.get(key(id)),view=projection.project(id,state),pending=engineListsV2754.has(key(id))&&listPublicationPendingV2885(engineListsV2754.get(key(id)));return pending?{...view,localPending:true,projectionStamp:JSON.stringify([view.projectionStamp,state.enginePdfV2754.revision,state.enginePdfV2754.status])}:view;}
function queuePreview(id){
 if(!id||!canRead())return Promise.resolve(null);const k=key(id),view=projected(id),prior=previews.get(k);if(!view.complete||view.reconciliationRequired){previews.delete(k);return Promise.resolve(null);}if(prior?.stamp===view.projectionStamp)return Promise.resolve(prior.record);
 const active=previewJobs.get(k);if(active){active.dirty=true;return active.promise;}
 const version=epoch,account=calibrationIdentity().email,stamp=view.projectionStamp,job={dirty:false,promise:null};
 job.promise=Promise.resolve().then(async()=>{
  const valid=()=>version===epoch&&account===calibrationIdentity().email&&canRead()&&projected(id).projectionStamp===stamp;
  if(!valid())return null;
  const {warnings,notes}=balanceListMessagesV2782(view);let bytes;
  if(window.cdqPdfWorkV2729?.request){bytes=(await window.cdqPdfWorkV2729.request('list',{rows:view.rows,name:root(id)?.nom||root(id)?.name||'',author:'',digest:'local-'+stamp,warnings,notes},{valid})).bytes;}
  else{await window.cdqPreparePdfLibV2684();if(!valid())return null;bytes=await renderBalanceListV2728(presentationListe3088(view.rows),root(id)?.nom||root(id)?.name||'','',warnings,window.PDFLib,notes);}
  if(!valid())return null;const record={owner:account,clientId:String(id),sourceListId:String(view.fileId),blob:new Blob([bytes],{type:'application/pdf'}),name:view.localPending?'Liste de balance — modifications locales.pdf':'Liste de balance.pdf',localUpdatedAt:view.localUpdatedAt};previews.set(k,{stamp,record});return record;
 }).catch(()=>null).finally(()=>{if(previewJobs.get(k)===job)previewJobs.delete(k);if(version===epoch&&job.dirty)queuePreview(id);});previewJobs.set(k,job);return job.promise;
}
async function localPreview(id=client()){if(!id||!canRead())return null;let result=await queuePreview(id);const view=projected(id),cached=previews.get(key(id));if(cached?.stamp===view.projectionStamp)return cached.record;if(view.localPending&&view.complete)result=await queuePreview(id);return result;}
const publicationTimers=new Map(),pendingListChecks=new Map();
function listMessage3027(entry){
 const pdf=entry?.pdf||{};
 const prior=Number.isSafeInteger(pdf.revision)&&pdf.revision>0&&pdf.revision<entry.revision
   ?' Dernière version publiée : '+pdf.revision+'.':'';
 if(pdf.errorCode==='DRIVE_NOT_FOUND')return 'Liste de balance : dossier ou fichier lié introuvable.'+prior;
 if(pdf.errorCode==='CONFLICT_REPORT_SCOPE'||pdf.errorCode==='EDIT_NOT_AUTHORIZED')return 'Liste de balance : emplacement ou autorisation de publication à vérifier.'+prior;
 if(pdf.status==='conflict'||entry?.reconciliationRequired)return 'Liste de balance : révision à réconcilier depuis « Tâches en cours ».'+prior;
 if(entry?.publicationWaitMs>=256500&&entry.polls)return 'Liste de balance : aucune confirmation reçue. Vérifiez-la depuis « Tâches en cours ».'+prior;
 return 'Liste de balance : '+(pdf.status==='running'?'publication en cours.':'publication en attente.')+prior;
}
function schedulePublicationRead(id){
  const k=key(id),entry=engineListsV2754.get(k);
  if(publicationTimers.has(k)||!listPublicationPendingV2885(entry)||!canRead()||navigator.onLine===false)return;
  const waited=entry.polls?(entry.publicationWaitMs||0):0;
 // Dans le dossier visible, éviter le saut de 4,5 à 30 secondes après le
 // cinquième contrôle. Deux lectures au plus en supplément, uniquement si
 // la publication tarde. Même échéance et même cadence en arrière-plan.
 const remaining=256500-waited;
 const backoff=Math.min(30000,1500*2**Math.min(5,entry.polls||0));
 const cap=waited<15000?4500:waited<24000?6000:waited<34000?10000:waited<48000?14000:30000;
 const cadence=visibleListReadV2872(id)?Math.min(cap,backoff):backoff;
 const hold=Number(entry.pdf?.retryAfterMs);
 const pause=Number.isFinite(hold)&&hold>0?hold+250:0;
 const delay=Math.min(remaining,Math.max(pause,cadence));
 if(remaining<=0){
    const message='Publication Drive à vérifier. Utilisez Actualiser pour réessayer.';
    cdqListProgressStepV2778(id,0,message,'error');paint(id,message,true);return;
  }
  const version=epoch,revision=entry.revision;
  const timer=setTimeout(async()=>{
    if(publicationTimers.get(k)!==timer)return;
    publicationTimers.delete(k);
    const current=engineListsV2754.get(k);
    if(version!==epoch||key(id)!==k||!canRead()||navigator.onLine===false||
       !listPublicationPendingV2885(current)||revision!==current.revision){if(version===epoch&&key(id)===k)schedulePublicationRead(id);return;}
  current.publicationWaitMs=(current.polls?(current.publicationWaitMs||0):0)+delay;
  current.polls=(current.polls||0)+1;
  // Le dernier contrôle est une échéance locale si le serveur a demandé
  // une pause plus longue. Ne jamais lire avant cette pause.
  if(pause>remaining){ persistClient(id);schedulePublicationRead(id);return; }
    try{
      const state=await refreshEngineListV2754(id,{deferReady:true,publicationProbe3088:true});
      if(version===epoch&&key(id)===k&&confirmedListFormatV2885(state?.engineBaselineV2754)){
        rememberListCalmV3021(id);
        if(canWrite()&&queueOwner()&&(needsUpdate(key(id))||waiting(id)||enginePendingRowsV2754.get(key(id))?.size))scheduleClient(id,0);
        else finishEngineListProgressV2872(id,state);
      }
    }catch(error){
      if(version===epoch&&key(id)===k&&isBusyPublication2919(error)){schedulePublicationRead(id);return;}
      if(version===epoch&&key(id)===k){paint(id,'Publication Drive à vérifier — '+String(error.message||error),true);if(temporaryFailure(error))schedulePublicationRead(id);else{current.publicationWaitMs=256500;cdqListProgressStepV2778(id,0,'Publication à vérifier : '+String(error.message||error),'error');}}
    }
  },delay);
  publicationTimers.set(k,timer);
}
function scheduleClient(id,delay=150){
  restoreClient(id);cleanupInheritedListCalmV3021(id);if(!shouldRefreshListAutomaticallyV2887(id))return;
  const k=key(id);
  if(isPaused(k))return;
  if(navigator.onLine===false)return;
  if(listPublicationPendingV2885(engineListsV2754.get(k))){schedulePublicationRead(id);return;}
  if(listCalmV3021(id)){if(clientTimers.has(k)){clearTimeout(clientTimers.get(k));clientTimers.delete(k);clientTimerDeadlinesV2770.delete(k);publishBackground();}return;} // déjà confirmée : pas de tâche de validation en boucle, minuteur périmé effacé
  const failure=failed.get(k),stamp=clientFingerprint(id)+'|saved:'+(changes.get(k)||0);
  if(failure?.stamp===stamp){if(!failure.retryAt)return;delay=Math.max(delay,failure.retryAt-Date.now());}
  const deadline=Date.now()+Math.max(0,delay);
  if(clientTimers.has(k)){if((clientTimerDeadlinesV2770.get(k)||0)<=deadline)return;clearTimeout(clientTimers.get(k));}
  clientTimerDeadlinesV2770.set(k,deadline);
  // Authoritative list writes begin after the source's Drive ACK, even while
  // another report/task is active. The PDF worker already prioritizes input.
  const version=epoch,change=changes.get(k)||0;
  clientTimers.set(k,setTimeout(()=>{
    clientTimers.delete(k);
    clientTimerDeadlinesV2770.delete(k);
    if(version!==epoch||key(id)!==k)return;
    // Une réponse peut confirmer la liste entre la planification et le réveil.
    // Ne pas relancer de réparation pour cette même confirmation. Une autre
    // modification, une attente ou un conflit invalide cette condition.
    if(change===(changes.get(k)||0)&&listCalmV3021(id)){
      publishBackground();
      return;
    }
    pausedClients.delete(k);
    refresh(false,false,id,true).catch(()=>{});
  },delay));
  publishBackground();
}
function temporaryFailure(error){
 // A timed-out source needs an explicit resume, not another invisible scan.
 if(error?.code==='LIST_SOURCE_TIMEOUT'||error?.retryable===false)return false;
 // Only reads cancelled before dispatch are safe to resume through this gate.
 if(error?.code==='RPC_QUEUE_TIMEOUT')return true;
 const message=norm(error?.message||error);
 if(/compte|permission|autorise|interdit|acces|conflict|revision|a change|ont change|incomplet|non confirme|non confirmee/.test(message))return false;
 return /network|failed to fetch|fetch failed|err_(?:network|connection)|timeout|timed? out|delai.*(?:depasse|expire)|temporair|indisponib|unavailable|reessayez plus tard|try again later|too many requests|\b(?:502|503|504|429)\b/.test(message)||['NetworkError','TimeoutError'].includes(error?.name);
}
function sheetRetryAfterV2889(error){
 // The existing RPC bridge keeps the terminal code in its message. Accept
 // only the server's bounded seconds suffix; malformed bounds must not retry.
 for(const value of [String(error?.code||''),String(error?.message||'')]){
  const match=/(?:^|\s)SHEET_UNAVAILABLE_RETRY_AFTER_(\d+)$/.exec(value);if(!match)continue;
  const seconds=Number(match[1]);return Number.isSafeInteger(seconds)&&seconds>=1&&seconds<=3600?seconds*1000:null;
 }
 return 0;
}
function listAccessFailureNoticeV2891(error){
 const detail=String(error?.code||'')+' '+String(error?.message||error||'');
 return /(?:^|[^A-Z0-9_])(?:EDIT_NOT_AUTHORIZED|DRIVE_WRITE_FORBIDDEN|DRIVE_CREATE_FORBIDDEN)(?:$|[^A-Z0-9_])/.test(detail)?'Liste de balance bloquée : ce compte n’a pas l’autorisation d’écrire dans son dossier Drive. L’accès au dossier doit être corrigé avant de réessayer.':'';
}
function fail(id,stamp,error){
 const k=key(id),prior=failed.get(k),retryAfterMs=sheetRetryAfterV2889(error),transient=retryAfterMs!==null&&(retryAfterMs>0||temporaryFailure(error));
 // A long scan may meet unrelated temporary failures after making progress.
 // Bound retries per exact source revision, not across the entire client list.
 // Retain every source's count so alternating failures cannot reset the limit.
 const scope=error?.readOnly===true&&error?.sourceId?JSON.stringify([String(error.sourceId),String(error.sourceRevision||'')]):'operation';
 const attemptsByScope=prior?.stamp===stamp?prior.attemptsByScope||new Map():new Map(),attempts=(attemptsByScope.get(scope)||0)+1;
 attemptsByScope.set(scope,attempts);
 const retryAt=transient&&attempts<3?Date.now()+Math.max(attempts===1?2000:8000,retryAfterMs||0):0;
 const accessNotice=listAccessFailureNoticeV2891(error);
 const message=error?.listNotice3069||(!retryAt&&error?.code==='LIST_SOURCE_READ_FAILED'
   ? accessNotice||'Un rapport n’a pas pu être vérifié. Ouvrez « Tâches en cours » pour réconcilier la liste.' : '');
 const failure={stamp,attempts,transient,retryAt,attemptsByScope,accessNotice,message};failed.set(k,failure);if(retryAt)scheduleClient(id,retryAt-Date.now());return failure;
}
const busyReads2919 = new Map();
function isBusyPublication2919(error){
 return /\bPUBLICATION_BUSY\b/.test(String(error?.code||'')+' '+String(error?.message||error||''));
}
function observePublisher2919(id,stamp,attempt=0){
 const k=key(id),version=epoch;
 if(busyReads2919.has(k))return;
 const message='La liste de balance se met à jour. Vérification automatique dans Drive…';
 cdqListProgressStepV2778(id,88,message,'',true);paint(id,message);
 const timer=setTimeout(async()=>{
   if(busyReads2919.get(k)!==timer)return;
   busyReads2919.delete(k);
   if(version!==epoch||key(id)!==k||!canRead()||navigator.onLine===false)return;
   try{
     const record=await refreshEngineListV2754(id,{hydrate:true});
     if(version!==epoch||key(id)!==k||!canRead())return;
     if(!record)throw Error('Impossible de confirmer la liste de ce client.');
     if(confirmedListFormatV2885(record.engineBaselineV2754)&&!record.reconciliationRequired){
       finishEngineListProgressV2872(id,record);
       if(canWrite()&&queueOwner()&&(needsUpdate(k)||!engineCurrentV2754(id)))scheduleClient(id);
     }
     // Pending and conflicting reads are already handled by refreshEngineList.
   }catch(error){
     if(version!==epoch||key(id)!==k||!canRead())return;
     if(isBusyPublication2919(error)&&attempt<8)observePublisher2919(id,stamp,attempt+1);
     else reportListFailureV2872(id,stamp,isBusyPublication2919(error)?Error('Drive tarde à confirmer la liste.'):error);
   }
 },Math.min(30000,1500*2**attempt));
 busyReads2919.set(k,timer);
}
function reportListFailureV2872(id,stamp,error){
 if(error?.code==='LIST_DELETE_IN_PROGRESS'||deferForDeletion(id))return {status:'pending'};
 if(error?.code==='LIST_SCAN_IN_PROGRESS'){
   const k=key(id);peerScans.set(k,true);
   cdqListProgressStepV2778(id,NaN,'Analyse en cours sur un autre appareil…');
   scheduleClient(id,30000);return {status:'pending'};
 }
 if(isBusyPublication2919(error)){observePublisher2919(id,stamp);return {status:'pending'};}

 const failure=fail(id,stamp,error),detail=String(error?.message||error),label=sheetRetryAfterV2889(error)>0?detail.replace(/SHEET_UNAVAILABLE_RETRY_AFTER_\d+$/,'Google demande une pause.'):detail;
 const message=failure.accessNotice||label+(failure.retryAt?' Analyse en pause; reprise automatique dans '+Math.ceil((failure.retryAt-Date.now())/1000)+' s.':' Ouvrez « Tâches en cours » pour réconcilier la liste.');
 cdqListProgressStepV2778(id,95,message,'error');paint(id,message,true);return failure;
}
function clearFailure(k){failed.delete(k);if(clientTimers.has(k)){clearTimeout(clientTimers.get(k));clientTimers.delete(k);}}
function updateConfirmedRows(id,detail,sourceId){
 const k=key(id),state=states.get(k),revision=String(detail.modifiedTime||detail.dateModification||detail.revision||'');if(!state||!revision)return;
 // A file's latest signature can already belong to save B when ACK A arrives.
 const signature=equipment.signatureForSave?.(String(detail.saveId||''),id)||detail.equipmentSignature,parsed=balanceSignatureValuesV2751(signature);if(!parsed){warmIndexes.delete(k);return;}
 const numeroSerie=equipment.serialForSave?.(String(detail.saveId||''),id)||'',fileId=String(detail.id||detail.fileId||sourceId),index=replaceBalanceSourceV2751(state.sourceIndexV2751,{id:fileId,sourceId,revision,signature,name:detail.name||detail.nom});
 let rows;if(index)rows=balanceDisplayRowsV2751(balanceSourceRowsV2751(index));else{warmIndexes.delete(k);rows=(state.rows||[]).filter(row=>row.id!==fileId&&row.id!==sourceId);if(parsed.values!==null){const[fabricant,modele,capacite,echelon,identification,conformity]=parsed.values;rows.push({id:fileId,source:detail.name||detail.nom||'',revision,fabricant,modele,capacite,echelon,identification,numeroSerie,conformity});}rows=balanceDisplayRowsV2751(rows);}
 states.set(k,{...state,sourceIndexV2751:index,rows,count:rows.length});
 equipment.rememberRead?.({...detail,id:fileId},signature,id);
 window.dispatchEvent(new CustomEvent('cdq:balance-list-rows-v2730',{detail:{clientId:String(id)}}));
}
// Remember only successfully scheduled, identifiable Drive acknowledgements.
const scheduledSaveReceipts = new Map();
function firstListReceipt(k, file, token, revision, name) {
  if (!file || revision == null || revision === '') return true;
  const receipt = JSON.stringify([k, String(file), String(revision), name || '']);
  // Le moteur annonce l’UUID, la copie locale fields_<UUID>. Les deux
  // accusés concernent déjà le même compte, fichier, nom et révision Drive.
  const save = String(token || '').replace(/^fields_(?=[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$)/i,'');
  if (scheduledSaveReceipts.has(receipt)) {
    const previous = scheduledSaveReceipts.get(receipt);
    // Older copy confirmations sometimes omit saveId. A precise Drive
    // revision can match that notification to its named save in either order.
    if (!save || save === previous) return false;
    scheduledSaveReceipts.delete(receipt);
    scheduledSaveReceipts.set(receipt, save);
    return previous !== '';
  }
  scheduledSaveReceipts.set(receipt, save);
  if (scheduledSaveReceipts.size > 256) scheduledSaveReceipts.delete(scheduledSaveReceipts.keys().next().value);
  return true;
}
async function saved(event,local=false,localReceipt3011=false){
  if(owner!==calibrationIdentity().email)reset();
  const d=event.detail||{},id=String(d.clientId||'');if(!id){schedule();return;}
  if(!canWrite()||weightCertificateSource(d)||excluded(d.name||d.nom))return;
  if(event.type==='cdq:copied'&&!/\.pdf$/i.test(d.name||d.nom||'')&&!['PDF','GOOGLE_SHEETS','application/pdf','application/vnd.google-apps.spreadsheet'].includes(d.type||d.mimeType)){schedule();return;}
  if(d.owner&&String(d.owner.email||d.owner).trim().toLowerCase()!==String(calibrationIdentity().email).trim().toLowerCase())return;
  restoreClient(id);const k=key(id),file=String(d.sourceId||d.id||d.fileId||''),token=String(d.saveId||'');
  const localDetail={...d,owner:calibrationIdentity().email,clientId:id,sourceId:file};
  if(local&&d.pending!==false){let pending=saveWaits.get(k);if(!pending)saveWaits.set(k,pending=new Map());if(token)for(const [source,savedToken]of pending)if(savedToken===token&&source!==file)pending.delete(source);pending.set(file,token);let since=saveWaitSince.get(k);if(!since)saveWaitSince.set(k,since=new Map());if(!since.has(file))since.set(file,Date.now());projection.saved({...localDetail,numeroSerie:equipment.serialForSave?.(token,id),equipmentSignature:equipment.signatureForSave?.(token,id)||d.equipmentSignature});persistClient(id);paintRows();}
  const pending=saveWaits.get(k);
  const matched=pending?.has(file)?file:token?[...(pending||[])].find(([,value])=>value===token)?.[0]:undefined;
  const releasesWait=matched!==undefined&&!!token&&pending.get(matched)===token;
  if(!local||d.pending===false){
    // An earlier acknowledgement cannot release a newer edit of this file.
    if(releasesWait){pending.delete(matched);saveWaitSince.get(k)?.delete(matched);}
    projection.acknowledge({...localDetail,sourceId:matched||file});
    if(token){let review=reviews.get(k);if(!review)reviews.set(k,review=new Set());review.add(token);let acks=reviewReceipts.get(k);if(!acks)reviewReceipts.set(k,acks=new Map());acks.set(token,Object.fromEntries(['id','fileId','sourceId','clientId','owner','revision','modifiedTime','dateModification','version','md5Checksum','sha256Checksum'].filter(name=>d[name]!==undefined).map(name=>[name,d[name]])));}
    // Persist the acknowledged work before any PDF analysis promise. Closing
    // the app here must not forget an update whose Drive upload already ended.
    persistClient(id);
  }
  const savedOwner=owner,savedEpoch=epoch,review=equipment.awaitDecision(token);const decision=review&&typeof review.then==='function'?(await review,equipment.decision(token)):review;if(savedOwner!==owner||savedEpoch!==epoch||!canWrite())return;
  if(releasesWait&&(!local||d.pending===false))resumeListReceipt3086(id,k,pending,token,d);
  if(decision===false){reviews.get(k)?.delete(token);if(!local||d.pending===false){equipment.acknowledge(token,d);updateConfirmedRows(id,d,matched||file);}persistClient(id);if(!localReceipt3011&&(failed.has(k)||needsUpdate(k)))scheduleClient(id);paintRows();return;}
  if(local&&d.pending!==false){if(saveWaits.get(k)?.get(file)===token)projection.saved({...localDetail,numeroSerie:equipment.serialForSave?.(token,id),equipmentSignature:equipment.signatureForSave?.(token,id)||d.equipmentSignature});persistClient(id);paintRows();return;}
  if(!local||d.pending===false)equipment.acknowledge(token,d);
  updateConfirmedRows(id,d,matched||file);
  reviews.get(k)?.delete(token);
  const revision = d.modifiedTime || d.dateModification || d.revision;
  const confirmedFile = String(d.fileId || d.id || file);
  if (!firstListReceipt(k, confirmedFile, token, revision, d.name || d.nom)) {
    // A previous receipt may already have queued this change while the local
    // save was pending. Wake that work once the matching last wait clears.
    if(!localReceipt3011&&releasesWait&&!pending.size&&needsUpdate(k))scheduleClient(id,0);
    persistClient(id);
    paintRows();
    return;
  }
  changes.set(k,(changes.get(k)||0)+1);persistClient(id);const job=jobs.get(k);if(job)job.dirty=true;
  paintRows();if(!localReceipt3011)scheduleClient(id,0);
}
function root(id){try{return cacheContenuCompagnies[id]||null;}catch{return null;}}
function listFile(id){const tree=root(id);return typeof balanceListLocationV2731==='function'?balanceListLocationV2731(tree,states.get(key(id))?.fileId).file:(tree?.fichiers||[]).find(f=>norm(f.nom||f.name)==='liste de balance.pdf');}
function listFolder(id){return typeof balanceListLocationV2731==='function'?balanceListLocationV2731(root(id),states.get(key(id))?.fileId).folder:null;}
// Entering a client authorizes its first list as well as later updates. A
// cached absence must not suppress creation or a paused initial scan. The
// refresh still verifies engine ownership and the complete Drive membership.
function shouldRefreshListAutomaticallyV2887(id){
 return !!id;
}
function needsPlacement(id){return typeof balanceListNeedsPlacementV2731==='function'&&balanceListNeedsPlacementV2731(root(id));}
function rehydratingListId(tree,confirmed){
 if(!tree||confirmed?.status!=='ready'||String(confirmed.clientId)!==String(tree.id)||!confirmed.fileId||!confirmed.folderId||String(confirmed.folderId)===String(tree.id))return '';
 const folders=(tree.dossiers||[]).filter(folder=>String(folder.id)===String(confirmed.folderId)&&norm(folder.nom||folder.name)==='liste de balance');
 // Root metadata can replace an expired child cache while it reloads. Only
 // the already verified client/folder binding survives that incomplete view.
 return folders.length===1&&(folders[0].charge===false||!Array.isArray(folders[0].fichiers))?String(confirmed.fileId):'';
}
const clientFingerprint=id=>sourceFingerprint(root(id),states.get(key(id)));
async function placeList(id,version,create=true){
 if(typeof ensureBalanceListFolderV2731!=='function')return null;
 return ensureBalanceListFolderV2731({clientId:id,owner:calibrationIdentity().email,preferredFileId:states.get(key(id))?.fileId||listFile(id)?.id||'',create,verifyWritable:create&&!listFile(id),rpc:(name,...args)=>call(name,...args),stillCurrent:()=>version===epoch&&canWrite(),onLocated:located=>{
  const old=root(id)||{dossiers:[]};
  const listIds=located.root.dossiers.filter(d=>norm(d.nom||d.name)==='liste de balance').flatMap(d=>(d.fichiers||[]).filter(f=>norm(f.nom||f.name)==='liste de balance.pdf').map(f=>String(f.id)));
  window.cdqInstantFiles2530?.forget?.(id,listIds);
  const next={...old,...located.root,dossiers:located.root.dossiers.map(d=>{const prior=old.dossiers?.find(prior=>String(prior.id)===String(d.id));return norm(d.nom||d.name)==='liste de balance'?prior?Object.assign(prior,d):d:prior||d;})};
  // The lazy folder loader binds permission to the selected root object.
  // Background placement must retain that root while the reader is open.
  try{cacheContenuCompagnies[id]=Object.assign(old,window.cdqInstantFiles2530?.overlay?.(id,next)||next);}catch{}
  for(const d of located.root.dossiers)if(norm(d.nom||d.name)==='liste de balance')for(const f of d.fichiers||[])if(norm(f.nom||f.name)==='liste de balance.pdf')window.cdqInstantFiles2530?.keep?.(id,f,d.id);
  try{window.sauvegarderCachePersistantClient?.(id,root(id),Date.now());}catch{}
  if(id===client()&&!readerBusy())window.afficherContenu?.(root(id));
 }});
}

// Keep semantic observations separate from the confirmed publication receipt.
const observations=new Map(), probeFailures=new Map(), probing=new Map(), attempted=new Set(), pausedGeneration=new Map(), readGuards=new Map();
function baselineSources(id){
 const entry=engineListsV2754.get(key(id)),state=states.get(key(id));
 let rows=state?.sourceIndexV2751?.sources;
 if(!rows&&entry?.hash)try{rows=JSON.parse(entry.hash);}catch{}
 const indexed=new Map((rows||[]).map(r=>[String(r.id),r]));
 for(const row of state?.rows||[]){
   if(!row.id||row.local||indexed.has(String(row.id)))continue;
   const signature=JSON.stringify([row.fabricant||'',row.modele||'',row.capacite||'',row.echelon||'',row.identification||'',row.conformity||'unknown']);
   indexed.set(String(row.id),{name:row.source||row.name||'',revision:row.revision,signature,metadata:{identification:row.identification,numeroSerie:row.numeroSerie,type:row.type,reportDate:row.dateEtalonnage,nextDate:row.prochaineDate,conformity:row.conformity}});
 }
 for(const [source,,revision,,,name] of visibleRevisions(remembered(id)?.fingerprint)){
   const prior=indexed.get(source);
   if(!prior)indexed.set(source,{name,revision});
   else if(prior.revision===revision&&!prior.name)indexed.set(source,{...prior,name});
 }
 return indexed;
}
function observed(id){
 const k=key(id);
 if(!observations.has(k)){
   let pairs=[];try{pairs=JSON.parse(localStorage.getItem('cdqListObserved2906:'+k)||'[]');}catch{}
   observations.set(k,new Map(Array.isArray(pairs)?pairs.filter(p=>Array.isArray(p)&&p.length===2):[]));
 }
 return observations.get(k);
}
function noteSource(id,file,record){
 const map=observed(id);map.set(String(file),record);
 try{localStorage.setItem('cdqListObserved2906:'+key(id),JSON.stringify([...map]));}catch{}
}
function invalidate(id){
 const k=key(id);changes.set(k,(changes.get(k)||0)+1);clearFailure(k);
 const entry=engineListsV2754.get(k);if(entry)entry.invalidated=true;
 persistClient(id);scheduleClient(id);
}
async function detectSources(id){
 if(listCalmV3021(id))return;
 const k=key(id),generation=epoch,sourceTree=root(id);
 if(deferForDeletion(id)||!sourceTree||probing.has(k)||readerBusy()||navigator.onLine===false||waiting(id)||enginePendingRowsV2754.get(k)?.size)return;
 const fingerprint=clientFingerprint(id);
 if(probeFailures.get(k)?.fingerprint===fingerprint&&Date.now()<probeFailures.get(k).retryAt)return;
 const baseline=baselineSources(id),seen=observed(id),managed=new Map(engineListsV2754.get(k)?.managed||[]);
 const diff=changedSources(fingerprint,baseline,seen,managed);
 if(!diff.length)return;
 const files=new Map(sources(sourceTree).map(f=>[String(f.id),f]));
 const token={};probing.set(k,token);
 try{
   let dirty=false,unavailable=false;
   for(const [source,type,revision,,,name] of diff){
    const current=()=>epoch===generation&&canWrite()&&key(id)===k&&client()===id&&!readerBusy()&&
       sources(root(id)).some(f=>String(f.id)===source&&String(f.modifiedTime||f.dateModification||f.revision||'')===revision);
    const file=files.get(source);if(!file||!current())break;
    const before=seen.get(source)||baseline.get(source);
    let read;
    try{
    read=equipment.confirmedRead?.(file,id);
    if(!read){
      if(type==='GOOGLE_SHEETS'){
        const sheet=await readBalanceSheetV2788(source,id,revision);
        read={signature:balanceSheetSignatureV2788(sheet,file,{clientId:id}),metadata:readHistoricalSheet(sheet)};
      }else{
        const rec=await window.cdqLoadPdfForCalibrationV2668(source,revision,{background:true});
        if(!rec?.blob||String(rec.modifiedTime||rec.dateModification||rec.revision||'')!==revision||rec.id&&String(rec.id)!==source||rec.clientId&&String(rec.clientId)!==id)continue;
        await window.cdqPreparePdfLibV2684();const parsed=await readHistoricalPdf(rec.blob,window.PDFLib);
        read={signature:parsed.equipment,metadata:parsed.metadata};
      }
    }
    }catch(error){if(!current())break;unavailable=true;continue;}
    if(!current())break;
    if(typeof read.signature!=='string'||!validHistoricalMetadata(read.metadata))continue;
    const next={name,revision,signature:read.signature,metadata:read.metadata};
    equipment.rememberRead?.(file,read.signature,id,true,{metadataVersion:2866,metadata:read.metadata});
    if(before?!sameEquipment(before,next):next.signature!=='null')dirty=true;
    // Persist the obligation before recording the witness that suppresses another read.
    if(dirty){invalidate(id);dirty=false;}
    noteSource(id,source,next);
   }
   if(unavailable&&epoch===generation)probeFailures.set(k,{fingerprint,retryAt:Date.now()+60000});
 }catch(error){if(epoch===generation)probeFailures.set(k,{fingerprint,retryAt:Date.now()+60000});throw error;}finally{if(probing.get(k)===token)probing.delete(k);}
}
function generationOf(k){return JSON.stringify([changes.get(k)||0,[...(reviews.get(k)||[])].sort()]);}
// Lot GEL-2 (suivi) : nature d'un suivi, relue au moment de l'action.
// Les gestes du panneau (Retirer le suivi, Annuler) ne comparent plus la
// génération capturée à l'affichage — compteurs changes/reviews qu'une
// vérification automatique, un reçu absorbé ou le dialogue de
// confirmation laissent le temps de périmer — mais la NATURE du suivi :
// les identités des attentes de reçu et la révision de publication
// suivie. Une attente nouvelle jamais vue par l'utilisateur, ou une
// autre révision de publication, change la nature et le geste reste
// refusé; des attentes résolues entre-temps (sous-ensemble) ne bloquent
// pas : le geste porte sur ce qui reste, relu maintenant.
function waitsNatureCDQ(k){
 const entry=engineListsV2754.get(k);
 return JSON.stringify([[...(saveWaits.get(k)||[])].map(([source])=>String(source)).sort(),
  needsDriveCheck(entry)?entry?.revision||0:0]);
}
function sameWaitsNatureCDQ(captured,k){
 if(typeof captured!=='string')return false;
 let seen;try{seen=JSON.parse(captured);}catch{return false;}
 if(!Array.isArray(seen)||!Array.isArray(seen[0]))return false;
 const now=JSON.parse(waitsNatureCDQ(k));
 if(now[1]!==seen[1])return false;
 const known=new Set(seen[0]);
 return now[0].every(source=>known.has(source));
}
// Relecture finale de Réconcilier : la confirmation est acquise si le
// journal relu maintenant porte la même base moteur que l'état en
// mémoire (rapport, révision, fichier PDF) — peu importe qu'une
// vérification ait rafraîchi d'autres champs du journal entre-temps.
function journalConfirmedCDQ(id){
 const k=key(id);let fresh;try{fresh=decodeJournalCDQ(id,localStorage.getItem(journalKey(id)));}catch{return false;}
 const entry=engineListsV2754.get(k),base=fresh?.ready?.engineBaselineV2754;
 return !!entry&&!!base&&base.reportId===entry.reportId&&base.revision===entry.revision&&base.pdf?.fileId===entry.pdf?.fileId;
}
function isPaused(k){
 if(!pausedGeneration.has(k))try{pausedGeneration.set(k,localStorage.getItem('cdqListPaused2906:'+k));}catch{}
 return pausedGeneration.get(k)===generationOf(k);
}
export function sourceFingerprint(tree,confirmed=null){
  if(!tree)return '';
  const known=typeof balanceListLocationV2731==='function'?balanceListLocationV2731(tree).file:(tree.fichiers||[]).find(f=>norm(f.nom||f.name)==='liste de balance.pdf');
  const inventory=loadedReportSourcesV2895(tree),rows=[['schema',reportSourceScopeV2895],['client',String(tree.id||''),tree.nom||tree.name||''],['list',String(known?.id||rehydratingListId(tree,confirmed))]];
  for(const file of inventory.files){const type=file.mimeType||file.type;rows.push([String(file.id),type==='application/pdf'?'PDF':type==='application/vnd.google-apps.spreadsheet'?'GOOGLE_SHEETS':type,String(file.modifiedTime||file.dateModification||file.revision||''),String(file.version||''),String(file.md5Checksum||file.sha256Checksum||''),String(file.nom||file.name||''),inventory.parents.get(String(file.id))||'']);}
  for(const folder of inventory.folders)rows.push(['folder',String(folder.id)]);
  return JSON.stringify(rows.sort((a,b)=>a[0].localeCompare(b[0])||String(a[1]).localeCompare(String(b[1]))));
}

const receiptPrefix=()=> 'cdqBalanceListV2703:';
function remembered(id){const k=key(id);if(receipts.has(k))return receipts.get(k);try{const r=JSON.parse(localStorage.getItem(receiptPrefix()+k)||'null');if(r){receipts.set(k,r);return r;}}catch{}return null;}
function remember(id,fingerprint,absent=false){const r={fingerprint,requestedAt:Date.now(),...(absent?{absent:true}:{})};receipts.set(key(id),r);try{localStorage.setItem(receiptPrefix()+key(id),JSON.stringify(r));}catch{}}
let listNoticeV2892=null;
function paint(id,text,error=false){
 if(id!==client())return;const localError=journalErrorsV20261028.get(key(id));if(localError){text=(text?text+' — ':'')+localError;error=true;}
 const actions=document.getElementById('cdqClientActionsV2640');actions?.querySelector('[data-balance-list-status]')?.remove();if(!actions||actions.hidden)return;
 text=String(text||'').replace(/^Liste à jour · \d+ balance\(s\)(?: · | — )?/,'');
 const activity=window.cdqActivityStatusV2745,previous=listNoticeV2892;
 if(!text&&!error){if(previous&&activity?.state.seq===previous.seq&&activity.state.label===previous.label)activity.reset();listNoticeV2892=null;return;}
 const scan=cdqListProgressV2778.get(key(id));
 if(!error&&scan?.seq&&scan.seq===window.cdqProgressStateV2293?.seq&&!scan.failed)return;
 const label=/^Liste de balance(?:\s|$)/.test(text)?text:'Liste de balance — '+text;
 const seq=activity?.detail?.(label,{scope:key(id),error});listNoticeV2892={clientId:id,text,error,label,seq};
 const entry=cdqListProgressV2778.get(key(id));if (entry && seq && entry.seq !== seq) {
   entry.seq = seq;
   if (!error && entry.value > 0) window.cdqProgressSetV2293?.(entry.value, label, seq);
 }
}
function ready(id,r,notify=false){if(r?.status==='ready'&&r.fileId&&r.updatedAt)cdqListProgressStepV2778(id,100,'Confirmée','ready');const folderId=listFolder(id)?.id||r.listFolderId||r.folderId||id;states.set(key(id),{...r,clientId:String(id),folderId});projection.confirmed(id,r.rows,r.sourceIndexV2751);if(r.sourceIndexV2751?.exhaustive)warmIndexes.add(key(id));persistClient(id);queuePreview(id);if(r.fileId&&r.updatedAt)window.cdqInstantFiles2530?.confirm?.({id:r.fileId,nom:'Liste de balance.pdf',type:'PDF',dateModification:r.updatedAt},id,folderId);if(notify)paint(id,'Liste à jour · '+(r.count||0)+' balance(s)'+(r.warnings?.length?' · '+r.warnings.length+' fichier(s) à vérifier':''));if(r.sourceIndexV2751?.exhaustive)importEngineIndexV2754(id,states.get(key(id))).catch(()=>{});}
async function call(name,id,...args){const account=calibrationIdentity().email,version=epoch;if(!canRead())throw Error('Accès Drive requis.');if(/^(?:enregistrerPdfLecteur|cdqSaveBalanceListV2751|cdqActualiserListeBalance|cdqAssurerDossierListeBalance|deplacerElementCDQ|creerDossierDansCompagnie)/.test(name)&&!queueOwner())throw Error('La synchronisation a changé de contexte.');const read=/^(?:obtenirContenuDossierParesseux|obtenirMetaFichier|obtenirSnapshotGoogleSheetHorsLigne|cdqLireConformiteRapportV2775|cdqEtatListeBalanceV2638)$/.test(name),send=()=>calibrationRpc(name,id,...args);const readClient=/^(?:obtenirContenuDossierParesseux|obtenirSnapshotGoogleSheetHorsLigne|cdqLireConformiteRapportV2775)$/.test(name)?String(args[0]||''):String(id),priority=visibleListReadV2872(readClient)?'list':'background';const r=await(read&&window.cdqRpcBudgetV2751?window.cdqRpcBudgetV2751.withPriority(priority,send):send());if(version!==epoch||account!==calibrationIdentity().email||!canRead())throw Error('Le compte a changé.');return r;}
function queueOwnerRawV3021(){let native=window.BalanceCDQBackgroundV2746;try{if(window.cdqDriveBackgroundV2746?.isQueueOwner)return window.cdqDriveBackgroundV2746.isQueueOwner(calibrationIdentity().email)!==false;if(!native)try{native=window.parent.BalanceCDQBackgroundV2746;}catch{}return native?.isQueueOwner?.(calibrationIdentity().email)!==false;}catch{return false;}}
// Après redémarrage/installation, la session au premier plan
// réclame la propriété locale de la file (publication de l'état
// natif) au lieu de rester bloquée sur « une autre session ».
// Session cachée : aucune réclamation, l'autre session garde la file.
let queueClaimAtV3021=0;
function claimQueueOwnerV3021(){
 if(queueOwnerRawV3021())return true;
 const now=Date.now();if(document.hidden||now-queueClaimAtV3021<5000)return false;
 queueClaimAtV3021=now;
 // Le pont connaît aussi les autres envois. Ne pas écraser sa publication par une file vide.
 try{
  const bridge=window.cdqDriveBackgroundV2746;
  if(typeof bridge?.publish==='function')bridge.publish();
  else window.BalanceCDQBackgroundV2746?.updateState?.(calibrationIdentity().email,0,false,true);
 }catch{}
 return queueOwnerRawV3021();
}
function queueOwner(){return queueOwnerRawV3021()||claimQueueOwnerV3021();}
// Same account-scoped local projection as the top-menu entry. A name match
// alone never identifies a list; incomplete, replaced or conflicted lists fall
// back to the authoritative Drive reader without forcing a remote rebuild.
async function previewForFileV2781(fileId){
 const id=client();if(!id||!canRead())return null;
 restoreClient(id);
 const folder=listFolder(id),file=listFile(id),known=states.get(key(id));
 const expected=file?.id||(!root(id)||root(id).charge===false||folder?.charge===false?known?.fileId:'');
 if(!expected||String(expected)!==String(fileId))return null;
 if(restoredReports3065.get(key(id))?.size)window.cdqActivityStatusV2745?.announce?.(restoreMessage3065,true);
 const version=epoch,account=calibrationIdentity().email;
 const valid=()=>{
  if(version!==epoch||id!==client()||account!==calibrationIdentity().email||!canRead())
   throw Error('Le dossier ou le compte a changé.');
 };
 return window.cdqReadPublishedListV2951(String(fileId),String(id),valid);
}
async function requireListEngine({getEngine,identity,allowed}){
 const engine=getEngine(),before=identity();
 if(!before||!allowed())throw Object.assign(Error('Le compte ou l’accès a changé.'),{code:'LIST_CONTEXT_CHANGED'});
 if(!engine||typeof engine.capabilities!=='function')throw Object.assign(Error('Le moteur Cloudflare de la liste est indisponible.'),{code:'ENGINE_UNAVAILABLE'});
 const capability=engine.enabled?{ready:true}:await engine.capabilities();
 if(identity()!==before||!allowed()||getEngine()!==engine)throw Object.assign(Error('Le compte ou l’accès a changé.'),{code:'LIST_CONTEXT_CHANGED'});
 if(capability?.ready!==true||engine.enabled!==true)throw Object.assign(Error('Le moteur Cloudflare de la liste n’est pas prêt.'),{code:'ENGINE_UNAVAILABLE'});
 return engine;
}

const requireListEngineV2884=()=>requireListEngine({getEngine:()=>window.cdqReportEngineSelectorV2754,identity:()=>calibrationIdentity().email+'|'+epoch,allowed:()=>canRead()&&navigator.onLine!==false});
let listOpenNoticeV2891=0;
const listOpenWaitersV3042=new Map();
// File confirmed as published for this client, once the engine knows it. A
// publication still in progress never counts: the PDF opens only when ready.
function confirmedListFileV3042(id){
 const k=key(id),entry=engineListsV2754.get(k);
 if(entry)return entry.pdf?.status==='confirmed'&&entry.pdf.fileId?entry.pdf.fileId:'';
 const state=states.get(k);return state?.status==='ready'&&state.fileId?state.fileId:'';
}
// A tap on « Liste de balance » that found the list still in preparation
// opens it as soon as the publication is confirmed — only while the user is
// still on this client and has not opened anything else in the meantime.
function openWhenReadyV3042(id){
 const k=key(id);if(listOpenWaitersV3042.has(k))return;
 const account=calibrationIdentity().email,version=epoch,notice=listOpenNoticeV2891;let attempts=0;
 const timer=setInterval(()=>{
  const stop=()=>{clearInterval(timer);if(listOpenWaitersV3042.get(k)===timer)listOpenWaitersV3042.delete(k);};
  if(notice!==listOpenNoticeV2891||version!==epoch||account!==calibrationIdentity().email||id!==client()||!canRead()){stop();return;}
  const fileId=confirmedListFileV3042(id);
  if(fileId){stop();if(!readerBusy())window.cdqOpenPdfV2520?.(fileId,{nom:'Liste de balance.pdf'});return;}
  if(++attempts>=90)stop();
 },2000);
 listOpenWaitersV3042.set(k,timer);
}
async function open(){
 const id=client();if(!id||!canRead())return;
 const version=epoch,account=calibrationIdentity().email,notice=++listOpenNoticeV2891,label='Ouverture de la liste…';
 const current=()=>notice===listOpenNoticeV2891&&version===epoch&&account===calibrationIdentity().email&&id===client()&&canRead();
 const previous=listNoticeV2892?.clientId===id?listNoticeV2892:null;
 const previousError=previous?.error?previous.text:'';
 let result;paint(id,label);
 try{result=await openImplV2891();return result;}
 catch(error){if(current())paint(id,'Liste de balance — '+String(error?.message||error),true);}
 finally{
  const status=current()&&listNoticeV2892?.clientId===id?listNoticeV2892:null;
  if(status?.text===label)paint(id,result?.status==='retry-manually'?'Aucun PDF de liste n’a encore été confirmé.'+(previousError?' '+previousError:' La création est interrompue.'): '',result?.status==='retry-manually');
 }
}
async function openImplV2891(){
  const id=client();if(!id||!canRead())return;restoreClient(id);
  const tree=root(id),file=listFile(id),known=states.get(key(id)),fileId=file?.id||(!tree||tree.charge===false||listFolder(id)?.charge===false?known?.fileId:'');
  if(fileId&&needsDriveCheck(engineListsV2754.get(key(id)))){
   const pending=engineListsV2754.get(key(id));
   paint(id,listMessage3027(pending),pending.pdf?.status==='conflict');
   schedulePublicationRead(id);
  }
  if(fileId)return window.cdqOpenPdfV2520?.(fileId,{nom:'Liste de balance.pdf'});
  if(navigator.onLine===false){paint(id,'Aucune liste disponible hors ligne.',true);return;}
  const blocked=failed.get(key(id));if(blocked?.accessNotice&&blocked.stamp===clientFingerprint(id)+'|saved:'+(changes.get(key(id))||0)){paint(id,blocked.accessNotice,true);return;}
  try{await requireListEngineV2884();if(id!==client())return;}catch(error){paint(id,String(error.message||error),true);return;}
  if(engineV2754()){
     try{const engine=await refreshEngineListV2754(id,{hydrate:true});
       if(id!==client())return;
       if(engine?.reconciliationRequired||engine?.enginePdfV2754?.status==='conflict'){const code=String(engine?.enginePdfV2754?.errorCode||'CONFLICT_EXTERNAL_DRIVE');paint(id,'La liste a une erreur de publication ('+code+'). Réconciliez-la depuis « Tâches en cours ».',true);return;}

       if(engine?.enginePdfV2754?.status==='confirmed'&&engine.enginePdfV2754.fileId)return window.cdqOpenPdfV2520?.(engine.enginePdfV2754.fileId,{nom:'Liste de balance.pdf'});
       if(engine?.enginePdfV2754&&['pending','running'].includes(engine.enginePdfV2754.status)){cdqListProgressStepV2778(id,93,'Publication de la liste en cours…');paint(id,'Première liste en préparation sur Drive.');openWhenReadyV3042(id);return;}
     }catch(error){paint(id,'Liste de balance — '+String(error?.message||error),true);return;}
   }
   if(navigator.onLine===false){paint(id,'Aucune liste disponible hors ligne.',true);return;}
  if(canWrite()&&queueOwner()){const result=await refresh(false,true,id);if(id!==client())return result;const readyId=confirmedListFileV3042(id);if(readyId)return window.cdqOpenPdfV2520?.(readyId,{nom:'Liste de balance.pdf'});if(listPublicationPendingV2885(engineListsV2754.get(key(id))))openWhenReadyV3042(id);return result;}
  paint(id,'Aucune liste disponible pour ce client.');
}
// Une seule vérification de la dernière liste, sans attribuer au PDF
// un succès tant que le moteur le signale en attente de publication.
const afterDeletion=new Map(),deletionChecks3053=new Set();
function trackDeletion3053(d){
 const k=key(d.clientId);
 if(d.restored===true||d.ok!==true||d.pending!==false||!d.requestId||!d.engineDeletionV2754||
    !d.ids?.length||d.folderIds?.length||d.engineListsV2754?.length||!d.engineReportsV2754?.length){
  deletionChecks3053.delete(k);return;
 }
 deletionChecks3053.add(k);
}
function awaitingDeletionList3053(k,state){
 if(!deletionChecks3053.has(k))return false;
 if(listPublicationPendingV2885(state?.engineBaselineV2754))return true;
 deletionChecks3053.delete(k);return false;
}
function deferForDeletion(id,force=false,verify=false){
 if(!window.cdqFileDeletionV2746?.activeForClient?.(id))return false;
 const k=key(id),prior=afterDeletion.get(k);
 afterDeletion.set(k,{force:force||!!prior?.force,verify:verify||!!prior?.verify});
 return true;
}
window.addEventListener('cdq:delete-batch-finished',event=>{
 const {owner:email,clientId:id}=event.detail||{};
 if(!id||email!==calibrationIdentity().email||!canWrite()||window.cdqFileDeletionV2746?.activeForClient?.(id))return;
 const k=key(id),pending=afterDeletion.get(k);if(!pending)return;
 afterDeletion.delete(k);
 if(pending.force||pending.verify)void refresh(pending.force,pending.verify,id).catch(()=>{});
 else scheduleClient(id,0);
});
async function refresh(force=false,verify=false,id=client(),automatic=false){
 if(owner!==calibrationIdentity().email)reset();
 if(deferForDeletion(id,force,verify))return {status:"awaiting-deletion"};
 const k=key(id),active=refreshFlightsV2792.get(k);
 if(active){
  if(!force||active.force)return active.promise;
  active.followup??=active.promise.then(()=>active.epoch===epoch&&k===key(id)&&canWrite()?refresh(true,verify,id):{status:'unavailable'});
  return active.followup;
 }
 if(automatic&&!force&&beforeReceipt3096(id,k))return {status:'awaiting-source'};
 // Un reçu de données sans publication PDF ne justifie pas une réparation
 // de liste. Vérifier seulement le reçu local de cette tentative. La vraie
 // confirmation réveille immédiatement la liste, même après une coupure.
 if(automatic&&!force&&enginePendingRowsV2754.get(k)?.size===1&&!deletionChecks3053.has(k)&&
    !restoredReports3065.has(k)&&!listPublicationPendingV2885(engineListsV2754.get(k))){
   const rows=enginePendingRowsV2754.get(k),row=rows.values().next().value,version=epoch;
   const current=()=>version===epoch&&key(id)===k&&canWrite()&&queueOwner()&&navigator.onLine!==false&&
     !isPaused(k)&&enginePendingRowsV2754.get(k)===rows&&rows.size===1&&rows.get(row.reportId)===row&&
     row.awaitPdf3092&&!!row.saveId&&engineDataAcksV2754.get(k)?.get(row.reportId)===row.saveId;
   if(current()){
     const prior=receiptReplay3092.get(row),now=Date.now();
     if(!prior||prior.next<=now){
       const attempts=(prior?.attempts||0)+1,delay=Math.min(60000,15000*attempts);
       receiptReplay3092.set(row,{attempts,next:now+delay});
       await replayPending3088(id,current,{left:1}).catch(()=>{});
       if(current()&&attempts<=3)scheduleClient(id,delay);
     }
     return {status:'awaiting-source'};
   }
 }
 const flight={epoch,force,change:changes.get(k)||0,fingerprint:clientFingerprint(id),followup:null,promise:null,probing:true,finish:null};refreshFlightsV2792.set(k,flight);
 flight.promise=Promise.resolve().then(()=>{
  if(flight.epoch!==epoch||k!==key(id))return {status:'unavailable'};
  return refreshImplV2789(force,verify,id,automatic,flight);
 }).finally(()=>{
  if(refreshFlightsV2792.get(k)===flight)refreshFlightsV2792.delete(k);
  // A completed, authoritative source reconciliation may itself change the
  // loaded fingerprint. Reuse that exact confirmation; a later source or
  // account change still schedules a new check. Explicit forced follow-ups remain.
  if(!flight.followup&&flight.epoch===epoch&&k===key(id)&&canWrite()&&flight.change!==(changes.get(k)||0)&&!(engineCurrentV2754(id)&&verifiedListFreshV2884(id)))scheduleClient(id,0);
  try{publishBackground();}finally{flight.finish?.();}
 });return flight.promise;
}
const receiptReplay3092=new WeakMap();
function beforeReceipt3096(id,k){
 const rows=enginePendingRowsV2754.get(k);
 if(!rows?.size||deletionChecks3053.has(k)||restoredReports3065.has(k))return false;
 const now=Date.now();
 for(const row of rows.values()){
   const delay=row.awaitDataUntil3096-now;
   if(row.saveId&&delay>0&&delay<=15000&&!engineDataAcksV2754.get(k)?.has(row.reportId)){
     if(key(id)===k&&canWrite()&&queueOwner()&&navigator.onLine!==false&&!isPaused(k))scheduleClient(id,delay);
     return true;
   }
 }
 return false;
}
async function refreshImplV2789(force=false,verify=false,id=client(),automatic=false,flight=null){
  if(!id||!canWrite()||!queueOwner()||navigator.onLine===false)return {status:'unavailable'};
  if(owner!==calibrationIdentity().email)reset();
  restoreClient(id);
   const k=key(id);
   if(!force&&isPaused(k))return {status:'cancelled'};
   if(!force&&!shouldRefreshListAutomaticallyV2887(id)){if(waiting(id))await reconcileWaits(id);return {status:'absent'};}
   if(!persistClient(id))return {status:'error',code:'LOCAL_JOURNAL_FAILED',message:journalErrorsV20261028.get(k)};
   // Check backoff BEFORE authority RPCs. Repainting the client must not keep
   // contacting the engine after a paused or exhausted source read.
   const gateStamp=clientFingerprint(id)+'|saved:'+(changes.get(k)||0),failure=failed.get(k);
   if(force){pausedGeneration.delete(k);try{localStorage.removeItem('cdqListPaused2906:'+k);}catch{}clearFailure(k);const entry=engineListsV2754.get(k);if(entry)entry.polls=0;}
   else if(failure?.stamp===gateStamp){if(!failure.retryAt)return {status:'retry-manually'};if(failure.retryAt>Date.now()){scheduleClient(id,failure.retryAt-Date.now());return {status:'retry-wait'};}}
   if(automatic&&!force){
    const accessEpoch=epoch;
    if(listPublicationPendingV2885(engineListsV2754.get(k))){schedulePublicationRead(id);return {status:'publishing'};}
    if(waiting(id)){await reconcileWaits(id);if(waiting(id))return {status:'awaiting-source'};}
    const pending=enginePendingRowsV2754.get(k);
    if(pending?.size){
      // One deadline per client. Later saves must not postpone the first check.
      const now=Date.now(), deadline=pendingListChecks.get(k)??(now+2500);
      const due=now>=deadline;
      const next=due?now+15000:deadline;
      pendingListChecks.set(k,next);
      scheduleClient(id,Math.max(0,next-now));
      if(!due)return {status:'awaiting-source'};
    }else pendingListChecks.delete(k);
    if(isPaused(k))return {status:'cancelled'};
    if(accessEpoch!==epoch||key(id)!==k||!canWrite()||!queueOwner()||navigator.onLine===false)return {status:'unavailable'};
   }
   // A recent complete confirmation avoids both network traffic and a false 4% restart.
   if(verifiedListFreshV2884(id,force,verify))return {status:'cached'};
   if(listCalmV3021(id,force,verify))return {status:'cached',calm:true};
   // Les contrôles locaux (dont persistClient) ne sont pas une opération Drive.
   if(flight){
    if(flight.epoch!==epoch||refreshFlightsV2792.get(k)!==flight||!canWrite()||!queueOwner()||navigator.onLine===false)return {status:'unavailable'};
    flight.probing=false;
    flight.finish=window.cdqDriveBackgroundV2746?.begin?.('list-refresh:'+id,calibrationIdentity().email);
   }
   try{await requireListEngineV2884();}catch(error){if(error.code==='LIST_CONTEXT_CHANGED')return {status:'unavailable',code:error.code};const failure=reportListFailureV2872(id,gateStamp,error);if(failure?.status==='pending')return failure;return {status:'error',code:error.code,message:error.message};}
   if(automatic&&!force&&beforeReceipt3096(id,k))return {status:'awaiting-source'};
   // Progress starts only for real work after the backoff gate, never on paint.
   if(deferForDeletion(id,force,verify))return {status:"awaiting-deletion"};
   if(!peerScans.has(k))cdqListProgressStepV2778(id,4,'Lecture du statut de publication de la liste…','',true);
   paint(id,'Vérification de la liste…');
   // A fresh installation has no local import marker. Ask the authoritative
  // engine before any legacy placement, scan or write; an unavailable answer
  // must not authorize a competing producer.
  if(automatic&&!force&&listSaveReceipts.has(k)){
    const ticket=listSaveReceipts.get(k),ready=await ticket.promise;
    if(ticket.epoch!==epoch||key(id)!==k||!canWrite()||!queueOwner()||navigator.onLine===false)return {status:'unavailable'};
    if(isPaused(k)||deferForDeletion(id))return {status:'cancelled'};
    if(listSaveReceipts.has(k)||ticket.retryAt3096>Date.now())return {status:'retry-wait'};
    if(ready&&verifiedListFreshV2884(id))return ready;
  }
  let hydratedEngineV2755=null;
  const authorityV2755=engineV2754(),authorityEpochV2755=epoch,authorityOwnerV2755=calibrationIdentity().email;
  if(authorityV2755&&!engineListsV2754.has(k)){
    try{hydratedEngineV2755=await refreshEngineListV2754(id,{hydrate:true,deferReady:true});}
     catch(error){if(error?.code==='LIST_CHECK_CANCELLED')return {status:'cancelled'};if(error?.code==='LIST_CONTEXT_CHANGED'){if(deferForDeletion(id,force,verify))return {status:'pending'};cdqListProgressStepV2778(id,0,'','cancelled');return {status:'pending',code:error.code};}const failure=reportListFailureV2872(id,gateStamp,error);if(failure?.status==='pending')return failure;return {status:'error',message:error.message,code:error.code};}
    if(authorityEpochV2755!==epoch||authorityOwnerV2755!==calibrationIdentity().email||authorityV2755!==engineV2754()||!canWrite()||!queueOwner())return {status:'unavailable'};
  }
  // A completed source check clears only its failure counter; an engine PDF
  // still pending/running keeps the publication poll just scheduled above.
  // Once imported, only the engine may publish this list, including forced
  // refresh and a missing/trashed original folder. Never create a second
  // folder or render a competing legacy list before the server repair check.
  if(engineV2754()&&engineListsV2754.has(k)){
   const version=epoch,change=changes.get(k)||0,pendingReviewsV3021=[...(reviews.get(k)||[])];
   try{
    await reconcileWaits(id);
    if(automatic&&!force&&beforeReceipt3096(id,k))return {status:'awaiting-source'};
    let result=hydratedEngineV2755||await refreshEngineListV2754(id,{deferReady:true});
    if(result&&version===epoch){
     if(force&&listPublicationPendingV2885(result.engineBaselineV2754)&&
        result.engineBaselineV2754?.pdf?.errorCode==='DRIVE_NOT_FOUND'){
      result=await refreshEngineListV2754(id,{repair:true,deferReady:true})||result;
     }
     if(!listPublicationPendingV2885(result.engineBaselineV2754)){
      const empty=!force&&!verify?await listTrace2961.measure('empty-deletion',()=>observeEmptyDeletion2961(id,result)):null;
      if(empty)return empty;
      // The observer may have read a newer publication. Reuse that authority,
      // then fall back to the existing full reconciliation without a blind repair.
      listDeletionTickets2961.delete(k);result=states.get(k)||result;
      result=await refreshEngineLocation2961(id,result)||result;
     }
     if(version!==epoch||key(id)!==k||change!==(changes.get(k)||0)||!canWrite()||!queueOwner()||deferForDeletion(id))return {status:'pending'};
     if(awaitingDeletionList3053(k,result)){
      schedulePublicationRead(id);return {status:'publishing'};
     }
     result=await listTrace2961.measure('full-reconciliation',()=>reconcileEngineSourcesV2754(id,{force}))||result;
     if(version!==epoch)throw Object.assign(Error('Le compte ou l’accès a changé.'),{code:'LIST_CONTEXT_CHANGED'});
     failed.delete(k);remember(id,clientFingerprint(id));
     if(!waiting(id)&&!(enginePendingRowsV2754.get(k)?.size)){satisfied.set(k,change);if(change===(changes.get(k)||0))for(const token of pendingReviewsV3021)reviews.get(k)?.delete(token);}
     persistClient(id);rememberListCalmV3021(id);finishEngineListProgressV2872(id,result);publishBackground();return result;
    }
   }catch(error){
    if(error?.code==='LIST_CHECK_CANCELLED')return {status:'cancelled'};
    if(error?.code==='LIST_CONTEXT_CHANGED'){if(deferForDeletion(id,force,verify))return {status:'pending'};cdqListProgressStepV2778(id,0,'','cancelled');return {status:'pending',code:error.code};}
    const failure=reportListFailureV2872(id,gateStamp,error);if(failure?.status==='pending')return failure;
    return {status:'error',message:error.message,code:error.code};
   }
   return {status:'pending'};
  }
  const active=jobs.get(k);let fingerprint=clientFingerprint(id);
  let stamp=fingerprint+'|saved:'+(changes.get(k)||0);
  if(active){
    if(fingerprint&&fingerprint!==active.fingerprint)active.dirty=true;
    if(!force)return active.promise;
    // All callers joining an active refresh share one subsequent forced check,
    // and their await includes that check. Account resets cancel it entirely.
    active.followup??=active.promise.then(()=>active.version===epoch&&k===key(id)&&canWrite()?refresh(true,false,id):{status:'unavailable'});
    return active.followup;
  }
  if(waiting(id))reconcileWaits(id);
  fingerprint=clientFingerprint(id);stamp=fingerprint+'|saved:'+(changes.get(k)||0);
  if(!force&&!verify&&remembered(id)?.absent!==true&&remembered(id)?.fingerprint===fingerprint&&!needsUpdate(k)&&!needsPlacement(id)){cdqListProgressStepV2778(id,100,'Confirmée','ready');paint(id,'Liste à jour');return {status:'cached'};}
  // Automatic checks are silent; only an explicit refresh reports progress.
  const progress=(text,error=false)=>{if(force)paint(id,text,error);};
  const version=epoch,change=changes.get(k)||0,pendingReviews=[...(reviews.get(k)||[])],job={fingerprint,version,dirty:false,promise:null};jobs.set(k,job);paintRows();
  const satisfiedNow=()=>{if(change===(changes.get(k)||0)){remember(id,fingerprint);satisfied.set(k,change);for(const token of pendingReviews)reviews.get(k)?.delete(token);}};
  const updateConfirmedList=async fileId=>{
    const finish=window.cdqDriveBackgroundV2746?.begin?.('list:'+id,calibrationIdentity().email)||(()=>{});
    try{
    const capabilities=await window.cdqDriveTransferV2751?.capabilities?.(),guardedSave=capabilities?.ok===true&&capabilities.guardedSaveV2751===true&&capabilities.sourceManifestValidation===true;
    const updateOptions={...listReadOptionsV2872(id),guardedSave,sourceIndex:warmIndexes.has(k)?states.get(k)?.sourceIndexV2751:null,clientId:id,fileId:String(fileId),rpc:(name,...args)=>call(name,...args),loadPdf:(file,revision)=>window.cdqLoadPdfForCalibrationV2668(file,revision,{background:true,listScan:true}),loadSheet:(file,clientId,revision)=>readBalanceSheetV2788(file,clientId,revision),library:async()=>{await window.cdqPreparePdfLibV2684();return window.PDFLib;},cachedSignature:file=>equipment.confirmedSignature(file,id,true),onSourceRead:(file,signature,read)=>equipment.rememberRead?.(file,signature,id,true,read),onProgress:progress=>reportListReadProgressV20261028(id,progress),previousState:states.get(k),stillCurrent:()=>!deferForDeletion(id)&&version===epoch&&canWrite()&&queueOwner()&&change===(changes.get(k)||0)&&fingerprint===clientFingerprint(id),onSaved:record=>window.cdqStoreBalanceListV2729(record)};
    let result;try{result=await updateBalanceListFastV2729(updateOptions);}catch(error){if(!updateOptions.sourceIndex||!/(?:SOURCE_MANIFEST_CONFLICT|CONFLICT_REVISION)/.test(String(error?.message||error)))throw error;warmIndexes.delete(k);result=await updateBalanceListFastV2729({...updateOptions,sourceIndex:null});}
    equipment.flushReads?.();clearFailure(k);satisfiedNow();ready(id,result,force);return result;
    }finally{finish();}
  };
  job.promise=(async()=>{try{
    // V27.77: cold engine-owned creation. No temporary GAS PDF and no second
    // PDF generation on Android. Import verified balance rows into D1, then
    // let the existing Worker publish ONE final PDF in Liste de Balance.
    // Existing or ambiguous list files retain the old guarded path.
    if(engineV2754()&&!engineListsV2754.has(k)&&!listFile(id)){
      const initialScan=await withSharedListScan(id,async held=>{
      const existing=await refreshEngineListV2754(id,{hydrate:true,deferReady:true});
      if(existing){peerScans.delete(k);finishEngineListProgressV2872(id,existing);return existing;}
      peerScans.delete(k);
      cdqListProgressStepV2778(id,10,'Vérification du dossier Liste de balance…');
      const located=await placeList(id,version,true);
      cdqListProgressStepV2778(id,18,'Dossier de la liste confirmé.');
      if(version!==epoch||!canWrite()||!queueOwner())throw Error('Le compte a changé.');
      fingerprint=clientFingerprint(id);job.fingerprint=fingerprint;stamp=fingerprint+'|saved:'+change;
      const destination=String(located?.folder?.id||listFolder(id)?.id||'');
      if(!located?.root||!destination&&!listFile(id))throw Error('Le dossier Liste de Balance n’a pas été confirmé.');
      // Another technician may have created the list while the folder was read.
      if(!listFile(id)){
        const current=()=>held()&&!deferForDeletion(id)&&version===epoch&&canWrite()&&queueOwner()&&change===(changes.get(k)||0);
        const index=await updateBalanceListFastV2729({clientId:id,fileId:'',listDestinationId:destination,indexOnly:true,...listReadOptionsV2872(id),
          rpc:(name,...args)=>call(name,...args),
          loadPdf:(file,revision)=>window.cdqLoadPdfForCalibrationV2668(file,revision,{background:true,listScan:true}),
          loadSheet:(file,clientId,revision)=>readBalanceSheetV2788(file,clientId,revision),
          library:async()=>{await window.cdqPreparePdfLibV2684();return window.PDFLib;},
          cachedSignature:file=>equipment.confirmedSignature(file,id,true),
          onSourceRead:(file,signature,read)=>equipment.rememberRead?.(file,signature,id,true,read),
          onProgress:progress=>reportListReadProgressV20261028(id,progress),
          stillCurrent:current});
        if(!index?.sourceIndexV2751?.exhaustive||!current())throw Error('L’index initial des balances est incomplet.');
        equipment.flushReads?.();cdqListProgressStepV2778(id,80,'Rapports analysés; vérification Cloudflare…');
        // Keep the provisional, locally verified rows hidden from the durable
        // list journal until Google + D1 acknowledge exhaustive membership.
        const initial={...index,status:'pending',folderId:destination};
        states.set(k,initial);
        const confirmed=await importEngineIndexV2754(id,initial,{bootstrapCurrent:current});
        if(!confirmed||!engineListsV2754.has(k)||!current())throw Error('La création de la liste n’a pas été confirmée par le moteur.');
        failed.delete(k);satisfiedNow();remember(id,clientFingerprint(id));persistClient(id);finishEngineListProgressV2872(id,confirmed);
        return confirmed;
      }
      });
      if(initialScan)return initialScan;
    }
    if(needsPlacement(id)||!listFile(id)&&!listFolder(id)){await placeList(id,version,!!listFile(id));if(version!==epoch||!canWrite())throw Error('Le compte a changé.');fingerprint=clientFingerprint(id);job.fingerprint=fingerprint;stamp=fingerprint+'|saved:'+change;}
    const tree=root(id),existingId=listFile(id)?.id||rehydratingListId(tree,states.get(k))||(!tree||tree.charge===false?states.get(k)?.fileId:'');
    if(existingId&&typeof updateBalanceListFastV2729==='function'){
      return await updateConfirmedList(existingId);
    }
    throw Object.assign(Error('La création de la liste Cloudflare n’a pas été confirmée. Actualisez le dossier client avant de réessayer.'),{code:'LIST_CREATION_UNCONFIRMED'});
  }catch(e){
    if(e?.code==='LIST_CONTEXT_CHANGED'){
    if(deferForDeletion(id,force,verify))return {status:'pending'};
    if(version===epoch){cdqListProgressStepV2778(id,0,'','cancelled');job.dirty=true;}
      return {status:'pending',code:e.code};
    }
    // The server can acquire ownership between the cold check and the legacy
    // save. Resolve that exact race through the engine, with no legacy retry.
    if(version===epoch&&engineV2754()&&/ENGINE_LIST_MANAGED/.test(String(e?.code||'')+' '+String(e?.message||''))){
      try{let managed=await refreshEngineListV2754(id,{hydrate:true,deferReady:true});if(managed&&version===epoch)managed=await refreshEngineLocation2961(id,managed);if(managed&&version===epoch){failed.delete(k);remember(id,clientFingerprint(id));persistClient(id);finishEngineListProgressV2872(id,managed);return managed;}}
      catch(error){e=error;}
    }
    if(version===epoch){try{equipment.flushReads?.();}catch(checkpointError){e=checkpointError;}const failure=reportListFailureV2872(id,stamp,e);if(failure?.status==='pending')return failure;}return {status:'error',message:e.message,code:e.code};}
  finally{if(jobs.get(k)===job)jobs.delete(k);if(version===epoch){if(!job.followup&&job.dirty)scheduleClient(id,0);paintRows();publishBackground();}}})();
  return job.promise;
}
function closeMenu(){document.querySelector('[data-balance-list-menu]')?.remove();document.querySelector('[data-client-list]')?.setAttribute('aria-expanded','false');}
function reset(){resetTrackingCDQ();for(const k of restoreChecks3068.keys())clearRestoreCheck3068(k);restoredReports3065.clear();lastBackgroundList3007='';listDeletionTickets2961.clear();listTrace2961.clear();pendingAuthorityReads.clear();saveStarts2955.clear();listSaveReceipts.clear();epoch++;afterDeletion.clear();deletionChecks3053.clear();peerScans.clear();scheduledSaveReceipts.clear();for(const timer of busyReads2919.values())clearTimeout(timer);busyReads2919.clear();attempted.clear();observations.clear();probeFailures.clear();probing.clear();pausedGeneration.clear();readGuards.clear();for(const timer of publicationTimers.values())clearTimeout(timer);publicationTimers.clear();pendingListChecks.clear();refreshFlightsV2792.clear();engineReconcileFlightsV2792.clear();owner=calibrationIdentity().email;visibleClient='';listNoticeV2892=null;cdqListProgressV2778.clear();journalErrorsV20261028.clear();receipts.clear();states.clear();jobs.clear();failed.clear();saveWaits.clear();saveWaitSince.clear();listCalmStampsV3021.clear();changes.clear();satisfied.clear();hydrated.clear();reviews.clear();reviewReceipts.clear();pausedClients.clear();projection.reset();previews.clear();previewJobs.clear();waitChecks.clear();warmIndexes.clear();engineListsV2754.clear();engineImportsV2754.clear();engineListFlightsV2754.clear();enginePendingRowsV2754.clear();engineDataAcksV2754.clear();engineRetiredRequestsV2754.clear();pcScan=null;for(const t of clientTimers.values())clearTimeout(t);clientTimers.clear();clientTimerDeadlinesV2770.clear();clearTimeout(timer);clearTimeout(scanTimer);timer=scanTimer=0;for(const t of listOpenWaitersV3042.values())clearInterval(t);listOpenWaitersV3042.clear();closeMenu();document.querySelector('[data-balance-list-status]')?.remove();paintRows();publishBackground();}
function sources(tree){return loadedReportSourcesV2895(tree).files;}
function listOwnsSourceScanV2810(id){
 const k=key(id);return clientTimers.has(k)||refreshFlightsV2792.has(k)||jobs.has(k)||engineReconcileFlightsV2792.has(k)||engineImportsV2754.has(k)||engineListFlightsV2754.has(k)||failed.has(k);
}
// A navigation event is not a data mutation. A confirmation is reusable only
// while both the local source fingerprint and authoritative publication agree.
function listConfirmationFresh({now=Date.now(),receipt,fingerprint,state,engine,dirty=false,pending=false,failed=false,force=false,verify=false}) {
  if(force||verify||dirty||pending||failed||!receipt||receipt.fingerprint!==fingerprint||!Number.isFinite(receipt.requestedAt))return false;
  const age=now-receipt.requestedAt;
  if(age<0||state?.status!=='ready'||!state.fileId||state.reconciliationRequired)return false;
  if(engine)return !engine.invalidated&&!engine.reconciliationRequired&&engine.indexFormatVersion===2885&&engine.pdf?.formatVersion===2885&&engine.pdf.status==='confirmed'&&engine.pdf.fileId===state.fileId&&!!engine.pdf.driveRevision&&Number.isSafeInteger(engine.revision)&&engine.revision>0&&engine.pdf.revision===engine.revision;
  return state.sourceManifestValidated===true&&state.sourceIndexV2751?.exhaustive===true;
}

function verifiedListFreshV2884(id,force=false,verify=false){
 const k=key(id);return listConfirmationFresh({receipt:remembered(id),fingerprint:clientFingerprint(id),state:states.get(k),engine:engineListsV2754.get(k)||(engineV2754()?{}:null),dirty:needsUpdate(k),pending:waiting(id)||!!enginePendingRowsV2754.get(k)?.size,failed:failed.has(k),force,verify});
}
function inspect(){
  if(owner!==calibrationIdentity().email)reset();
  const id=client(),entered=id!==visibleClient;if(entered){visibleClient=id;closeMenu();if(listNoticeV2892&&window.cdqActivityStatusV2745?.state.seq===listNoticeV2892.seq)window.cdqActivityStatusV2745.reset();listNoticeV2892=null;document.querySelector('[data-balance-list-status]')?.remove();}
  paintRows();if(!canWrite()||document.hidden)return;
  resumeJournals3007();installCleanupV3045();
  const tree=root(id);if(!id||!tree||deferForDeletion(id))return;
  
  if(isPaused(key(id)))return;
  restoreClient(id);cleanupInheritedListCalmV3021(id);
  if(resumeList3007(id))return;
  if(waiting(id))reconcileWaits(id);
  if(!shouldRefreshListAutomaticallyV2887(id))return;
  const k=key(id);if(isPaused(k)||listOwnsSourceScanV2810(id)||readerBusy())return;
  if(needsUpdate(k)){scheduleClient(id);return;}
  if(!remembered(id)&&!states.get(k)&&!attempted.has(k)&&navigator.onLine!==false&&queueOwner()){
    attempted.add(k);scheduleClient(id);return;
  }
  if(listCalmV3021(id))return; // confirmée récemment : aucune détection automatique pendant le calme
  if(remembered(id)||states.has(k))detectSources(id).catch(()=>{});

}
// Coalesce notifications without postponing the first check when rows repaint.
function schedule(){if(timer)return;timer=setTimeout(()=>{timer=0;inspect();},150);}
// The structured last-confirmed list is available synchronously on a cold app
// start. Consumers can show these rows while a separate cloud update resumes.
function snapshot(id=client()){if(!id||!canRead())return null;restoreClient(id);const k=key(id),ready=states.get(k),tree=root(id),view=projected(id);return ready?.status==='ready'||view.localPending?{...view,localPersistenceError:journalErrorsV20261028.get(k)||null,pending:view.localPending||waiting(id)||needsUpdate(k)||jobs.has(k)}:null;}
// Re-read one local acknowledgement for a restored, exhausted publication.
// No new timer, upload, or automatic confirmation of the list itself.
const checkedSource3011=new WeakSet();
function recheckSource3011(id,k,entry){
 if(!resumedLists3007.has(entry)||checkedSource3011.has(entry)||waitChecks.has(k)||
    !window.cdqDriveSaveStatusV2749||saveWaits.get(k)?.size!==1)return;
 const [[file,token]]=saveWaits.get(k),binding=waitBindingV374(k),account=calibrationIdentity().email;
 const valid=()=>owner===account&&key(id)===k&&canWrite()&&queueOwner()&&navigator.onLine!==false&&
   !isPaused(k)&&!readGuards.has(k)&&!listOwnsSourceScanV2810(id)&&!journalErrorsV20261028.has(k)&&
   !verificationFlightsV374.has(k)&&!publicationTimers.has(k)&&!peerScans.has(k)&&
   !enginePendingRowsV2754.get(k)?.size&&!window.cdqFileDeletionV2746?.activeForClient?.(id)&&
   !entry.externalRevision&&!entry.externalImportPrepared&&!entry.externalImportPendingV2885&&
   !externalConflict(entry)&&!entry.invalidated&&entry.clientId===id&&entry===engineListsV2754.get(k)&&
   exhaustedList3007(entry)&&binding===waitBindingV374(k)&&saveWaits.get(k)?.size===1&&
   saveWaits.get(k).get(file)===token;
 if(!file||!token||!account||!Number.isSafeInteger(entry.revision)||entry.revision<1||
    file===entry.pdf?.fileId||!valid())return;
 let raw;
 try{
   raw=localStorage.getItem(journalKey(id));
   const j=JSON.parse(raw),base=j?.ready?.engineBaselineV2754;
   if(j?.version!==1||j.owner!==account||j.clientId!==id||j.ready?.clientId!==id||
      !exhaustedList3007(base)||j.ready.reconciliationRequired||j.ready.fileId!==base.pdf?.fileId||
      base.pdf?.revision!==entry.pdf?.revision||base.pdf?.driveRevision!==entry.pdf?.driveRevision||
      !base?.reportId||base.reportId!==entry.reportId||base.revision!==entry.revision||
      base.clientId!==id||!base.pdf?.fileId||base.pdf.fileId!==entry.pdf?.fileId||
      !Array.isArray(j.pending)||j.pending.length!==1||!Array.isArray(j.pending[0])||j.pending[0][0]!==file||j.pending[0][1]!==token||j.pending[0].length<2||j.pending[0].length>3||(j.pending[0].length===3&&!Number.isFinite(j.pending[0][2])))return;
 }catch{return;}
 checkedSource3011.add(entry);
 return reconcileWaits(id,(r,source,save)=>valid()&&localStorage.getItem(journalKey(id))===raw&&
   source===file&&save===token&&r?.status==='acknowledged'&&r.owner===account&&
   r.clientId===id&&r.id===file&&r.sourceId===file&&r.saveId===token&&
   (r.ok===true&&r.uploadId===token||r.ok!==false&&r.committedSaveIdV2749===token)&&
   !r.pendingSaveId&&!r.pending&&typeof r.revision==='string'&&
   Number.isFinite(Date.parse(r.revision))&&
   [r.fileId,r.targetId].every(v=>!v||v===file)&&
   [r.uploadId,r.committedSaveIdV2749,r._cdqCommittedUploadV2660].every(v=>!v||v===token));
}
async function flushBackground(){if(!canWrite()||!queueOwner())return [];const current=calibrationIdentity().email,prefix='cdqBalanceListJournalV2730:'+current+'|';if(hydratedLists3027!==epoch)try{for(let i=0;i<localStorage.length;i++){const name=localStorage.key(i);if(name?.startsWith(prefix))restoreClient(name.slice(prefix.length));}}catch{}
 const ids=[...new Set([...changes.keys(),...reviews.keys(),...saveWaits.keys(),...clientTimers.keys(),...engineListsV2754.keys()].filter(k=>k.startsWith(current+'|')&&(clientTimers.has(k)||needsUpdate(k)||(saveWaits.get(k)?.size||0)>0||listPublicationPendingV2885(engineListsV2754.get(k)))).map(k=>k.slice(current.length+1)))];const eligible=ids.filter(id=>!isPaused(key(id))&&(waiting(id)||shouldRefreshListAutomaticallyV2887(id)));
 return Promise.all(backgroundLists3007(eligible).map(id=>{
   const k=key(id);
   // Au retour du réseau, l'envoi des réponses peut encore être en cours.
   // Le reçu relancera la Liste, avec le même délai de secours que la vue du client.
   if(beforeReceipt3096(id,k))return {status:'awaiting-source'};
   if(exhaustedList3007(engineListsV2754.get(k))&&!needsUpdate(k)&&!waiting(id))return resumeList3007(id);
   const entry=engineListsV2754.get(k);
   if(exhaustedList3007(entry)&&waiting(id)){
     const check=recheckSource3011(id,k,entry);
     if(check)return check;
   }
   return listPublicationPendingV2885(entry)?schedulePublicationRead(id):refresh(false,false,id,true);
 }));
}
function sendState(id=client()){
 if(!id||!canRead())return {ready:false,stamp:''};restoreClient(id);const k=key(id),accepted=[...(engineDataAcksV2754.get(k)||new Map()).values()].flatMap(token=>[token,'fields_'+token]),tokens=new Set(accepted),view=projection.project(id,states.get(k));
 const pending=(enginePendingRowsV2754.get(k)?.size||0)>0||[...(saveWaits.get(k)||new Map()).values()].some(token=>!tokens.has(token))||[...(reviews.get(k)||new Set())].some(token=>!tokens.has(token))||projection.sendPending(id,accepted);
 const ready=engineCurrentV2754(id)&&!pending&&!jobs.has(k)&&!engineImportsV2754.has(k);
 return {ready,stamp:JSON.stringify([epoch,calibrationIdentity().email,String(id),changes.get(k)||0,[...(saveWaits.get(k)||[])],[...(reviews.get(k)||[])],[...(enginePendingRowsV2754.get(k)||[])],[...(engineDataAcksV2754.get(k)||[])],view.projectionStamp,clientFingerprint(id)])};
}
async function prepareSend(id,list={}){
 id=String(id||'');const version=epoch,account=calibrationIdentity().email,valid=()=>version===epoch&&account===calibrationIdentity().email&&canWrite();
 if(!id||!valid()||!engineV2754())return {ready:false,stamp:''};restoreClient(id);const k=key(id);
 // Join work already running; sending itself never enters the legacy PDF
 // writer, creates a folder, or builds an on-device preview.
 await reconcileWaits(id);if(!valid())return {ready:false,stamp:''};
 for(const task of [refreshFlightsV2792.get(k)?.promise,engineReconcileFlightsV2792.get(k),jobs.get(k)?.promise,engineImportsV2754.get(k),engineListFlightsV2754.get(k)?.promise]){if(task)await task;if(!valid())return {ready:false,stamp:''};}
 for(const saved of list.acceptedSaves||[]){if(!saved.reportId||!saved.requestId)continue;const pending=enginePendingRowsV2754.get(k)?.get(saved.reportId);if(pending&&pending.saveId!==saved.requestId)continue;let acks=engineDataAcksV2754.get(k);if(!acks)engineDataAcksV2754.set(k,acks=new Map());acks.set(saved.reportId,saved.requestId);if(pending)enginePendingRowsV2754.get(k).delete(saved.reportId);}
 await refreshEngineListV2754(id,{hydrate:true});if(!valid())return {ready:false,stamp:''};await reconcileEngineSourcesV2754(id);if(!valid())return {ready:false,stamp:''};persistClient(id);return sendState(id);
}
// V27.76: the balance list has already stored a verified status for an exact
// account, client, Drive file ID and revision. Read it synchronously during
// the same file-row paint; never queue another PDF/Sheet read for this case.
function confirmedConformityV2776(file,clientId){
 const id=String(clientId||''),fileId=String(file?.id||''),listed=String(file?.modifiedTime||file?.dateModification||file?.revision||'');
 if(!id||!fileId||!listed||!canRead()||file?._cdqPendingSaveV2660)return null;
 restoreClient(id); // localStorage only; no network or PDF access
 const saved=states.get(key(id));
 if(saved?.status!=='ready'||String(saved.clientId)!==id||saved.reconciliationRequired===true||saved.engineBaselineV2754?.invalidated===true)return null;
 const sameRevision=revision=>{
  const actual=String(revision||'');if(!actual)return false;
  if(actual===listed)return true;
  const a=Date.parse(actual),b=Date.parse(listed);
  return Number.isFinite(a)&&Number.isFinite(b)&&a===b;
 };
 let indexed=null,listedRow=null;
 const index=saved.sourceIndexV2751;
 if(index){
  if(index.version!==1||index.exhaustive!==true||index.invalidated||index.authorKnown===false||String(index.clientId)!==id||String(index.fileId)!==String(saved.fileId)||!Array.isArray(index.sources)||index.sources.length>500)return null;
  for(const source of index.sources||[]){
   if(String(source?.id)!==fileId||!sameRevision(source.revision))continue;
   const status=balanceSignatureValuesV2751(source.signature)?.values?.[5];
   if(status!=='nonconforming'&&status!=='conforming')continue;
   if(indexed&&indexed!==status)return null;
   indexed=status;
  }
 }
 // Legacy and engine rows are already persisted by the authorised balance
 // list. Ignore optimistic rows, pending revisions and conflicting conclusions.
 for(const row of saved.rows||[]){
  if(String(row?.id)!==fileId||row.local===true||!sameRevision(row.revision))continue;
  const status=row.conformity;
  if(status!=='nonconforming'&&status!=='conforming')continue;
  if(listedRow&&listedRow!==status)return null;
  listedRow=status;
 }
 if(indexed&&listedRow&&indexed!==listedRow)return null;
 return indexed||listedRow;
}
// Restore the account's journals before Android can count ten seconds of apparent idleness.
// Restoring the journal alone cannot issue a remote write or unpause a conflict.
let hydratedLists3027=-1;
async function rehydrateV3027(account){
  const start=epoch;
  const valid=()=>start===epoch&&account===calibrationIdentity().email&&canWrite();
  if(!valid())return false;
  if(owner!==account)reset();
  const generation=epoch;
  const same=()=>generation===epoch&&account===calibrationIdentity().email&&canWrite();
  if(!same())return false;
  if(hydratedLists3027!==generation){
    const prefix='cdqBalanceListJournalV2730:'+account+'|',keys=[];
    for(let i=0,n=localStorage.length;i<n;i++){
      const k=localStorage.key(i);
      if(k?.startsWith(prefix))keys.push(k.slice(prefix.length));
    }
    for(let i=0;i<keys.length;i++){
      if(i && i%8===0)await new Promise(resolve=>setTimeout(resolve,0));
      if(!same())return false;
      restoreClient(keys[i]);
    }
    hydratedLists3027=generation;
  }
  if(!same())return false;
  publishBackground();
  return true;
}
window.cdqBalanceListV2638={recheckBackground3088:()=>installCleanupV3045(true),listTasks,rehydrateV3027,cancelCheck,dropSaveWaits,verifyPublicationV374,readSheet:(id,clientId,revision)=>canRead()?readBalanceSheetV2788(id,clientId,revision):Promise.reject(Error('Accès Drive requis.')),confirmedSignature:(file,id)=>canRead()?equipment.confirmedSignature(file,String(id)):null,confirmedConformityV2776,refresh,open,inspect,snapshot,localPreview,previewForFileV2781,flushBackground,prepareSend,sendState,waitState,reconcile,reconcileWaits};
const columnOwner2972=()=>String(calibrationIdentity().email||'').trim().toLowerCase();
const columnCache2972=headerCache2972({
 scope:()=>canRead()?{owner:columnOwner2972(),client:client(),epoch}:{},
 known:(file,id)=>equipment.confirmedRead(file,id)||{signature:equipment.confirmedSignature(file,id)},
 visible:(file,s)=>{
   const bound=window.cdqHeaderRows2972?.get(file);
   if(document.hidden||!bound?.row.isConnected||!['PDF','GOOGLE_SHEETS','application/pdf','application/vnd.google-apps.spreadsheet'].includes(file.mimeType||file.type))return false;
   const pos=bound.row.getBoundingClientRect();return pos.height>0&&pos.bottom>0&&pos.top<innerHeight;
 },
 read:async(file,id,owner,guard)=>{
   const rev=String(file.modifiedTime||file.dateModification||file.revision);
   if(['GOOGLE_SHEETS','application/vnd.google-apps.spreadsheet'].includes(file.mimeType||file.type)){
     let record=await readBalanceSheetV2788(file.id,id,rev);guard();
     checkHeaderSource2972(record,file,{clientId:id,owner,sheet:true});
     if(record.kind==='cdq-conformity-summary-v2775'&&!completeHeader2972(record.metadata)){
       // A legacy summary may be entirely correct but contain NO indicator
       // fields. Only refetch this visible file, not every sheet in the list.
       record=await call('obtenirSnapshotGoogleSheetHorsLigne',file.id,id);guard();
       if(record?.kind==='cdq-conformity-summary-v2775')throw Error('En-tête Sheets absent.');
       checkHeaderSource2972(record,file,{clientId:id,owner,sheet:true});
     }
     return {signature:headerSignature2972(record,file,{clientId:id,owner}),metadata:readHistoricalSheet(record)};
   }
   const record=await window.cdqLoadPdfForCalibrationV2668(file.id,rev,{background:true});guard();
   if(record?.id!==file.id||!(record.blob instanceof Blob))throw Error('Source PDF non confirmée.');
   checkHeaderSource2972(record,file,{owner,clientId:id});
   await window.cdqPreparePdfLibV2684();guard();
   const v=await readHistoricalPdf(record.blob,window.PDFLib);guard();
   return {metadata:v.metadata,signature:v.equipment};
 },repaint:()=>window.cdqDesktopColumns?.scheduleColumns()
});
window.cdqBalanceListV2638.desktopColumns=(file,id)=>{
 const bound=window.cdqHeaderRows2972?.get(file);
 if(!bound||bound.owner!==columnOwner2972()||bound.client!==id||!bound.row.isConnected)return null;
 return columnCache2972.lookup(file,id);
};
for(const ev of ['cdq:drive-cleared-v2632','cdq:client-changed','cdq:access-state-v2527'])window.addEventListener(ev,()=>columnCache2972.clear());
document.addEventListener('scroll',()=>window.cdqDesktopColumns?.scheduleColumns(),{passive:true,capture:true});
window.addEventListener('cdq:report-equipment-edited-v2746',event=>{if(owner!==calibrationIdentity().email)reset();if(canWrite())projection.edit(event.detail);});
window.addEventListener('cdq:report-equipment-edit-ended-v2746',event=>{if(canRead())projection.ended(event.detail);});
function retireEngineRowsV2754(id,accept){const k=key(id),pending=enginePendingRowsV2754.get(k);if(!pending)return;let retired=engineRetiredRequestsV2754.get(k);if(!retired)engineRetiredRequestsV2754.set(k,retired=new Set());for(const [reportId,row]of pending)if(accept(row)){pending.delete(reportId);if(row.saveId)retired.add(String(row.saveId));}const state=states.get(k);if(state)states.set(k,{...state,enginePendingRowsV2754:[...pending.values()]});}
function deletionDetail(detail){const id=String(detail?.clientId||''),ids=new Set([...(detail?.ids||[]),...(detail?.descendantIds||[])]),requested=new Set([...(detail?.requestedIds||[]),...(detail?.requestedDescendantIds||[])]),folders=new Set(detail?.folderIds||[]),requestedFolders=new Set(detail?.requestedFolderIds||detail?.folderIds||[]);
 const walk=(node,inside=false,requestedInside=false)=>{if(!node)return;const selected=inside||folders.has(String(node.id)),asked=requestedInside||requestedFolders.has(String(node.id));if(selected||asked)for(const file of node.fichiers||[]){if(selected)ids.add(String(file.id));if(asked)requested.add(String(file.id));}for(const folder of node.dossiers||[])walk(folder,selected,asked);};walk(root(id));const folderIdsByFile={};const ancestry=(node,parents=[])=>{if(!node)return;const selected=folders.has(String(node.id))?[...parents,String(node.id)]:parents;for(const file of node.fichiers||[])if(selected.length)folderIdsByFile[String(file.id)]=selected;for(const child of node.dossiers||[])ancestry(child,selected);};ancestry(root(id));return {...detail,folderIdsByFile,clientId:id,ids:[...ids],requestedIds:[...requested]};
}
// Les deux événements d'une même intention partagent leur objet détail.
const pendingDeletionEvents3053=new WeakSet();
for(const type of ['cdq:delete-pending-v2746','cdq:delete-local-v2746'])window.addEventListener(type,event=>{
 if(canWrite()&&event.detail&&typeof event.detail==='object'&&event.detail.owner===calibrationIdentity().email&&!pendingDeletionEvents3053.has(event.detail)){
  pendingDeletionEvents3053.add(event.detail);const detail=deletionDetail(event.detail);rememberListDeletion2961(detail);projection.deletion(detail,'pending');publishBackground();}});
window.addEventListener('cdq:delete-rollback-v2746',event=>{if(canRead()){const d=deletionDetail(event.detail);if(d.owner===calibrationIdentity().email)listDeletionTickets2961.delete(key(d.clientId));projection.deletion({...d,requestedIds:d.ids,ids:[]},'settled');}});
window.addEventListener('cdq:delete-settled-v2746',event=>{if(canRead())projection.deletion(deletionDetail(event.detail),'settled');});
window.addEventListener('cdq:deleted',event=>{if(!canWrite()||event.detail?.owner!==calibrationIdentity().email||!event.detail?.clientId)return;const d=deletionDetail(event.detail),removed=new Set(d.ids.map(String)),ticket=listDeletionTickets2961.get(key(d.clientId));
 const restored=restoredReports3065.get(key(d.clientId));
 if(restored&&d.pending!==true){
  for(const [report,row] of restored)if(removed.has(row.fileId))restored.delete(report);
  if(!restored.size)restoredReports3065.delete(key(d.clientId));
 }
 trackDeletion3053(d);
 if(d.restored===true)listDeletionTickets2961.delete(key(d.clientId));
 else if(d.requestId&&ticket){if(!ticket.blocked&&settledDeletion2961(ticket,d))ticket.settled=true;else listDeletionTickets2961.delete(key(d.clientId));}
 if(d.restored===true){projection.deletion({...d,requestedIds:d.ids,ids:[]},'settled');}else{retireEngineRowsV2754(d.clientId,row=>removed.has(String(row.id))||removed.has(String(row.reportId)));projection.deletion(d,'confirmed');}const k=key(d.clientId),known=baselineSources(d.clientId),seen=observed(d.clientId);if(deletionChecks3053.has(k)||ticket?.settled||[...removed].some(file=>known.has(file)||seen.has(file)||(states.get(k)?.rows||[]).some(row=>String(row.id)===file)))invalidate(d.clientId);});
window.addEventListener('cdq:file-restored-v2746',event=>{
 const d=event.detail;if(!canWrite()||d?.confirmed!==true||d.owner!==calibrationIdentity().email||!d.id)return;
 const affected=new Set(projection.restored(d));
 if(d.clientId&&d.id===d.fileId&&d.reportId){
  restoreClient(String(d.clientId));
  if(waitRestored3065(key(String(d.clientId)),d))affected.add(String(d.clientId));
 }
 for(const [k,state]of states){if(k.startsWith(d.owner+'|')&&(state.rows||[]).some(row=>String(row.id)===d.id))affected.add(k.slice(d.owner.length+1));}
 for(const id of affected){const k=key(id);listDeletionTickets2961.delete(k);deletionChecks3053.delete(k);warmIndexes.delete(k);const entry=engineListsV2754.get(k);if(entry)entry.invalidated=true;clearFailure(k);changes.set(k,(changes.get(k)||0)+1);persistClient(id);const job=jobs.get(k);if(job)job.dirty=true;scheduleClient(id,0);}
 paintRows();schedule();
});
window.addEventListener('cdq:access-ready',()=>{if(owner!==calibrationIdentity().email)reset();schedule();});
window.addEventListener('cdq:drive-cleared-v2632',reset);window.addEventListener('cdq:drive-ready-v2632',schedule);
function resumePaused(){for(const k of [...pausedClients,...changes.keys(),...reviews.keys()])if(k.startsWith(owner+'|')&&(pausedClients.has(k)||needsUpdate(k)))scheduleClient(k.slice(owner.length+1));schedule();}
window.addEventListener('cdq:field-idle-v2729',resumePaused);
window.cdqFieldWorkV2729?.subscribe?.(resumePaused);
for(const event of ['cdq:copied','cdq:pdf-saved'])window.addEventListener(event,e=>saved(e));
function retired(d){
 if(deferRetirementCDQ(d))return false;
 if(owner!==calibrationIdentity().email)reset();
 const id=String(d.clientId||'');if(!id||!d.saveId||!canRead()||d.owner&&d.owner!==calibrationIdentity().email)return;
 restoreClient(id);const k=key(id),pending=saveWaits.get(k),file=String(d.sourceId||''),token=String(d.saveId||'');
 let retiredTokens=engineRetiredRequestsV2754.get(k);if(!retiredTokens)engineRetiredRequestsV2754.set(k,retiredTokens=new Set());retiredTokens.add(token.startsWith('fields_')?token.slice(7):token);
 const matched=pending?.has(file)?file:token?[...(pending||[])].find(([,value])=>value===token)?.[0]:undefined,released=matched!==undefined&&pending.get(matched)===token;if(released){pending.delete(matched);saveWaitSince.get(k)?.delete(matched);}
 reviews.get(k)?.delete(token);
 retireEngineRowsV2754(id,row=>row.saveId===token||'fields_'+row.saveId===token);
 if(d.taskCancelledV2933!==true)equipment.retire(token);
 const changed=projection.retire({...d,owner:calibrationIdentity().email,clientId:id,sourceId:matched||file,saveId:token});
 if(released||changed)clearFailure(k);
 persistClient(id);if(needsUpdate(k))scheduleClient(id,0);
 paintRows();
}
window.addEventListener('cdq:pdf-save-retired-v2707',e=>retired(e.detail||{}));
// V29.33: release only waits belonging to the locally stopped report generation.
// This event is not a Drive deletion or a publication receipt.
function cancelReportWaitV2933(d){
 if(deferRetirementCDQ(d))return false;
 if(owner!==calibrationIdentity().email)reset();
 const id=String(d.clientId||'');
 if(!id||d.owner!==calibrationIdentity().email||d.state!=='annule'||d.preserved!==true||!canRead())return false;
 restoreClient(id);const k=key(id),wasPaused=isPaused(k),tokens=new Set();
 for(const value of [d.uploadId,d.saveRequestId])if(typeof value==='string'&&value&&value.length<=500){tokens.add(value);if(!value.startsWith('fields_'))tokens.add('fields_'+value);}
 if(!tokens.size)return false;
 const relevant=[...tokens].filter(token=>[...(saveWaits.get(k)||new Map()).values()].includes(token)||reviews.get(k)?.has(token)||[...(enginePendingRowsV2754.get(k)||new Map()).values()].some(row=>row.saveId===token||'fields_'+row.saveId===token));
 if(!relevant.length)return false;
 for(const token of relevant)retired({owner:d.owner,clientId:id,sourceId:String(d.sourceId||''),saveId:token,taskCancelledV2933:true});
 // Removing a cancelled dependency must not undo an explicit list cancellation.
 if(wasPaused){
  const generation=generationOf(k);try{localStorage.setItem('cdqListPaused2906:'+k,generation);if(localStorage.getItem('cdqListPaused2906:'+k)!==generation)throw Error('readback');pausedGeneration.set(k,generation);}catch{journalErrorsV20261028.set(k,'La reprise de l’annulation de cette liste doit être vérifiée sur cet appareil.');}
  clearFailure(k);clientTimerDeadlinesV2770.delete(k);
 }
 if(!saveWaits.get(k)?.size&&!enginePendingRowsV2754.get(k)?.size&&!needsUpdate(k)&&!needsDriveCheck(engineListsV2754.get(k))){clearFailure(k);clientTimerDeadlinesV2770.delete(k);cdqListProgressStepV2778(id,0,'','cancelled');}
 persistClient(id);paintRows();publishBackground();return true;
}
window.addEventListener('cdq:pdf-task-cancelled-v2933',event=>cancelReportWaitV2933(event.detail||{}));
function resumeReportWaitV2933(d){
 if(owner!==calibrationIdentity().email)reset();
 const id=String(d.clientId||'');
 if(!id||d.owner!==calibrationIdentity().email||d.state!=='repris'||d.preserved!==true||!canRead())return false;
 restoreClient(id);const k=key(id),retired=engineRetiredRequestsV2754.get(k),tokens=new Set();
 for(const value of [d.cancelledUploadId||d.uploadId,d.cancelledSaveRequestId||d.saveRequestId])if(typeof value==='string'&&value&&value.length<=500){tokens.add(value);tokens.add(value.startsWith('fields_')?value.slice(7):'fields_'+value);}
 // Replayed resumes must neither re-arm an already received report nor affect
 // another generation. A matching cancelled token is consumed only once.
 if(!retired||![...tokens].some(token=>retired.has(token)))return false;
 for(const token of tokens)retired.delete(token);
 const source=String(d.sourceId||''),token=String(d.uploadId||'');
 if(d.pending===true&&source&&token){
  let waits=saveWaits.get(k);if(!waits)saveWaits.set(k,waits=new Map());
  if(!waits.has(source)||waits.get(source)===token)waits.set(source,token);
 }
 persistClient(id);paintRows();publishBackground();return true;
}
window.addEventListener('cdq:pdf-task-resumed-v2933',event=>resumeReportWaitV2933(event.detail||{}));

for(const type of ['cdq:outbox-idle-v2707','cdq:drive-write-idle-v2746','cdq:drive-background-idle-v2746'])window.addEventListener(type,()=>{for(const k of saveWaits.keys())if(k.startsWith(owner+'|'))reconcileWaits(k.slice(owner.length+1));});
window.addEventListener('cdq:pdf-local-saved',e=>saved(e,true));window.addEventListener('cdq:client-renamed',e=>saved(e));
for(const event of ['cdq:moved','cdq:renamed'])window.addEventListener(event,e=>{
 const d=e.detail||{},id=String(d.clientId||client());if(!id||!canWrite()||d.owner&&d.owner!==owner)return;
 const ids=[d.id,d.fileId,...(d.ids||[]),...(d.fileIds||[])].filter(Boolean).map(String);
 const before=baselineSources(id);if(ids.some(file=>before.has(file)||observed(id).has(file)))invalidate(id);
 schedule();
});
window.addEventListener('cdq:reader-closed-v2703',resumePaused);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule();});
window.addEventListener('online',()=>{coldListPass3007=null;for(const [k,e] of engineListsV2754)if(k.startsWith(owner+'|'))markListResume3007(e);for(const [k,entry] of engineListsV2754)if(k.startsWith(owner+'|')&&listPublicationPendingV2885(entry))schedulePublicationRead(k.slice(owner.length+1));for(const [k,failure] of failed)if(k.startsWith(owner+'|')&&failure.transient){clearFailure(k);scheduleClient(k.slice(owner.length+1));}for(const k of changes.keys())if(k.startsWith(owner+'|')&&(changes.get(k)||0)>(satisfied.get(k)||0))scheduleClient(k.slice(owner.length+1));paintRows();schedule();});window.addEventListener('offline',paintRows);
document.addEventListener('click',e=>{if(e.target.closest?.('.folder-header,.bottom-nav-item,.company-item')){closeMenu();schedule();}},true);
const files=document.getElementById('filesContainer');if(files)new MutationObserver(schedule).observe(files,{childList:true,subtree:true});
reset();schedule();


