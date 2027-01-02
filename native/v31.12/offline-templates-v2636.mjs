import {uploadPrepare3087} from './silo-upload-v3087.mjs';
import {recordRetirementReceipt,recordLegacyRetirement,retireCanonicalBatch} from './offline-retirement-v186.mjs';
import {draftKey,exactDiscard} from './draft-origin.mjs';
import {engineRetryDelayV2967,createRetryDeadlinesV2967,requestVisibleResumeV2967,launchSavedCopySyncV2967} from './drive-resume-v2967.mjs';
import {LAYOUT2950} from './working-layout-2950.mjs';
import {LAYOUT2949} from './working-layout-2949.mjs';
import {weightCreationValuesV2872,weightRowsV2871} from './weights-creation-v2871.mjs';
import {normalizeWeightSelectionV2872,weightSelectionKeyV2872} from './weights-catalog-v2872.mjs';
import {ownReceiptAdvanceV20261103,captureUnresolvedAncestorV20261103,validUnresolvedAncestorV20261103,copyReceiptRecordV20261103} from './report-receipt-continuity-v20261103.mjs';
import {reportFieldValueV2819} from './report-field-aliases-v2819.mjs';
import {COPY_BASE_V2816,tagCopyV2816,copyEditBasisV2816,writeCopyV2816} from './offline-copy-guard-v2816.mjs';
import {inheritOfflineThemeV2819,resumeOfflineWorkV2819} from './offline-experience-v2819.mjs';
import {createEditJournalV2816,recordTokenV2816,conflictV2816,sameIntentV2816} from './report-edit-guard-v2816.mjs';
import {DELETED_REPORT_MESSAGE_V2784,isDeletedReportV2784,recoveryContextV2784,recoveryNameV2784} from './deleted-report-v2784.mjs';
import {createLocalReaderSessionsV2761} from './file-edit-session-v2756.mjs';
import {reportContextV2754,reportFieldsV2754,reportPayloadV2754} from './report-engine-client-v2754.mjs';
import {prepareReportPdfV2759,downloadRecoveryCopyV2792,recoveryCopyPdfV2792} from './prepared-report-pdf-v2759.mjs';
import {equipmentValuesV2697} from './equipment-list-v2697.mjs';
import {nameFromReport,nextNumberedReportNameV2731,identificationReportName} from './report-name-v2648.mjs';
import {pdfWorkV2729,validatedPdfSaveInfoV2753} from './pdf-work-v2729.mjs';
import {openSheet} from './sheet-launcher-v2526.mjs';
import {loadPinnedReportTemplateV2788} from './report-template-pins-v2788.mjs';
import {REPORT_NAMES,bundledTemplate,bundledCreationTemplate} from './report-templates-v2636.mjs';
import {fillInFrame} from './pdf-fill-client-v2523.mjs';
import {sessionCopyStorageV2664,confirmedLocalCopyV2755} from './pdf-session-storage-v2664.mjs';
import {localReportVisibleV2714,retiredLocalReportV2714} from './local-report-hygiene-v2714.mjs';
// Only chosen offline PDFs and unconfirmed work persist; confirmed work stays in RAM.
const DB_NAME = 'cdq-offline-templates-v1';
const engineFamilyAliasV2754=Object.freeze({cuve3:'cuve4',tremie3:'tremie4'});
export const MODELS = Object.freeze({...REPORT_NAMES,cuve3:REPORT_NAMES.cuve3||'Balance à cuve 3 points',tremie3:REPORT_NAMES.tremie3||'Balance trémie 3 points'});
const known = key => Object.prototype.hasOwnProperty.call(MODELS,key);
const identifier = value => typeof value==='string' && /^[\w-]{1,150}$/.test(value);
// A new report keeps its identity beside the durable blank PDF until the reader
// or the background filler saves complete PDF bytes. Do not parse and serialize
// the whole report on the user's opening path just to insert company details.
// V3042: a creation draft may also carry the identification of a balance
// already on file (never test data). The reader still applies every value
// only to an empty field of a brand-new report.
const IDENTITY_DRAFT_NAME_V3042=/^(?:client_(?:nom|telephone|technicien|adresse|ville|province|code_postal)|indicateur_(?:fabricant|modele|numero_serie|numero_am)|base_balance_(?:fabricant|modele|numero_serie|numero_am)|imprimante_(?:fabricant|modele|numero_serie)|identification_balance|type_balance|type_plateau|resolution|etendue_verifiee|legal_pour_commerce|capacite_maximale|unite_mesure|echelon|etalon_utilise|frequence_etalonnage)$/;
export function identityDraftV2730(values) {
  const entries=Object.entries(values||{});
  if(!entries.length||entries.some(([name,value])=>!IDENTITY_DRAFT_NAME_V3042.test(name)||typeof value!=='string'||value.length>1000))return null;
  return Object.fromEntries(entries.filter(([,value])=>value.trim()!==''));
}
export function validDestination(d) {
  return !!d && identifier(d.clientId) && identifier(d.folderId) && typeof d.name==='string' && d.name.length>0;
}
export function validPdf(blob) {
  return blob instanceof Blob && blob.type==='application/pdf' && blob.size>5 && blob.size<=32*1024*1024;
}
export function localOnlyRetirementV2755(copy,email,now=Date.now()) {
  if(!email || copy?.email !== email || copy.kind === 'sheet' || !confirmedLocalCopyV2755(copy))
    throw Error('Des modifications restent sur cet appareil. Synchronisez-les avant de retirer cette copie.');
  // This is a local storage decision, never a report/Drive deletion request.
  return {...copy,removed:true,status:'retired',retiredAt:now,retirementReason:'offline-local-only',
    blob:null,templateBlob:null,creationTransferV2751:null,reportSnapshotV2754:null,reportPayloadV2754:null,
    offlineSelected:false,offlinePrepared:false,engineDeletionV2754:false,cancelledDriveId:'',error:''};
}
export function validEngineReceiptV2755(copy,data) {
  const revision=data?.reportRevision,pdf=data?.pdf;
  return !!copy?.reportEngineV2754 && data?.requestId===copy.id &&
    (!data.reportId||data.reportId===copy.reportEngineV2754.reportId) &&
    (!data.email||data.email===copy.email) &&
    (!data.clientId||data.clientId===copy.destination?.clientId) &&
    (!data.saveRequestIdV2757||data.uploadId==='fields_'+data.saveRequestIdV2757) &&
    identifier(data.id) && Number.isSafeInteger(revision) && revision>0 &&
    revision>=Number(copy.reportRevisionV2754||0) && pdf?.status==='confirmed' &&
    pdf.fileId===data.id && pdf.revision===revision &&
    typeof pdf.driveRevision==='string' && !!pdf.driveRevision && pdf.driveRevision===data.revision &&
    (!copy.reportEngineV2754.fileId||copy.reportEngineV2754.fileId===data.id);
}
export function offlineScopeMatchesV2755(copy,scope,email) {
  if(copy?.email!==email||copy.removed||copy.destination?.clientId!==scope.clientId)return false;
  const files=new Set(scope.fileIds||[]),folders=new Set(scope.folderIds||[]);
  return [copy.id,copy.driveId,copy.filledDriveId].some(id=>files.has(id)) ||
    folders.has(scope.clientId)||folders.has(copy.destination.folderId)||
    (copy.destination.ancestorIds||[]).some(id=>folders.has(id));
}
export function validTemplate(t) {
  return !!t && known(t.modeleId) && validPdf(t.blob) && identifier(t.templateId);
}
export function makeCopy(template,destination,email,requestId,existingNames=[]) {
  if(!validTemplate(template)||!validDestination(destination)||!email||!/^[\w-]{8,100}$/.test(requestId||''))
    throw new Error('Préparez le modèle et choisissez le dossier du client.');
  const name=nextNumberedReportNameV2731(MODELS[template.modeleId],existingNames);
  return {id:requestId,email,modeleId:template.modeleId,blob:template.blob,templateId:template.templateId,
    bundled:!!template.bundled,...(template.modeleId==='poids'?{weightRowsV2871:weightRowsV2871(template.weightRowsV2871)}:{}),readerPreparedVersion:template.readerPreparedVersion===2730?2730:undefined,templateBlob:template.bundled?(template.creationBlob||(template.creation?null:template.blob)):null,creationAsset:template.creation||null,sourceId:template.sourceId||'',modifieLe:template.modifieLe,destination:{...destination},name,creationName:name,
    autoReportName:true,createdAt:Date.now(),status:'pending',editVersion:0,uploadId:(template.creationBlob||template.creation)?requestId+'_appearance':'',syncedUploadId:'',driveId:''};
}
export function syncRequest(copy) {
  return {requestId:copy.id,modeleId:copy.modeleId,clientId:copy.destination.clientId,folderId:copy.destination.folderId,
    templateId:copy.templateId,modifieLe:copy.modifieLe,...(copy.bundled?{bundled:true,blob:copy.templateBlob,name:copy.creationName||copy.name}: {})};
}
export function offlineDocumentMetadataV2835(copy){
  if(!copy||copy.removed)return null;
  return {fileId:copy.driveId,name:copy.name,clientId:copy.destination.clientId,
    folderId:copy.destination.folderId,revision:copy.revision,editVersion:copy.editVersion||0,
    uploadId:copy.uploadId||'',syncedUploadId:copy.syncedUploadId||'',
    pending:copy.uploadId!==copy.syncedUploadId,remoteDeletedV2784:copy.remoteDeletedV2784===true};
}
// A reader draft has no transfer to resume until its first explicit save.
export function unsubmittedReport(copy){
  if(copy?.openDraftOrigin && (copy.openDraftOrigin!==draftKey(copy)||copy.taskCancellationV2933||copy.taskResumptionV2933||copy.draftKeyV2816||copy.parentRequestsV2816?.length))return false;
  if(!copy||copy.removed||copy.kind||!copy.id||!copy.modeleId||copy.status!=='pending')return false;
  const freshEngine=copy.reportEngineV2754?.baseRevision===0&&!copy.reportEngineV2754.fileId;
  return (copy.openedAsDraft===true||freshEngine)&&!copy.error&&!copy.driveId&&!copy.filledDriveId&&
    (!copy.editVersion||copy.openedAsDraft===true&&copy.editVersion===1&&copy.uploadId===copy.id+'_prefill')&&!copy.readerRequestId&&!copy.reportPayloadV2754&&!copy.reportSnapshotV2754&&
    !copy.engineAcceptedV2757&&!copy.enginePdfV2754&&!copy.reportRevisionV2754&&!copy.creationTransferV2751&&
    !copy.unresolvedAncestorV20261103&&!copy.sendStartedRequestIdV2816&&!copy.syncedUploadId&&
    (!copy.uploadId||copy.uploadId===copy.id+'_appearance'||copy.openedAsDraft===true&&copy.uploadId===copy.id+'_prefill');
}
function pendingCopyWork(copy){
  if(!copy||copy.kind==='sheet'||unsubmittedReport(copy))return false;
  if(taskCancellationInfoV2933(copy))return copy.taskCancellationV2933.state==='arret_demande';
  return copy.removed
    ? !!(copy.engineDeletionV2754&&!copy.engineDeleteConfirmedV2754||copy.cancelledDriveId&&!copy.cancelledDeleteConfirmed)
    : !copy.driveId||copy.uploadId!==copy.syncedUploadId;
}

// Cancelling an upload stops local work. It never deletes a PDF or claims that
// an already submitted Drive request was rolled back.
export function taskCancellationInfoV2933(copy){
  const c=copy?.taskCancellationV2933;
  return c&&['annule','arret_demande'].includes(c.state)?c:null;
}
// Identité transportable de la révision présentée dans le panneau des tâches.
// Les réponses et les pièces jointes ne sortent jamais de la copie locale.
export function revisionAnnulation(copy){
 return JSON.stringify([copy.email,copy.destination?.clientId,copy.id,copy.createdAt,copy.editVersion,
  copy.uploadId,copy.syncedUploadId,copy.readerRequestId,copy.reportEngineV2754?.reportId,
  copy.reportPayloadV2754?.requestId,copy.reportPayloadV2754?.baseRevision,copy.reportRevisionV2754,
  copy.driveId,copy.filledDriveId,copy.revision,copy.taskResumptionV2933?.at]);
}
export function confirmerAnnulation(copy,data){
 const c=taskCancellationInfoV2933(copy);
 if(!c||c.state!=='annule'||c.serverStatus||c.remoteOutcome!=='unconfirmed'||copy.removed||
    data.email!==copy.email||data.clientId!==copy.destination?.clientId||data.localId!==copy.id||
    data.requestId!==c.saveRequestId||data.reportId!==c.reportId||data.uploadId!==c.uploadId||data.at!==c.at||
    copy.uploadId!==c.uploadId||copy.reportPayloadV2754?.requestId!==c.saveRequestId||
    !['retired','acknowledged','superseded'].includes(data.serverStatus)||
    !Number.isSafeInteger(data.revision)||data.revision<1)return null;
 return {...copy,taskCancellationV2933:{...c,serverStatus:data.serverStatus,serverRevision:data.revision,
   remoteOutcome:data.serverStatus==='acknowledged'?'confirmed':data.serverStatus}};
}

export function cancelCopyTaskV2933(copy,{email,clientId,expectedVersion,inflight=false,now=Date.now()}={}){
  if(!copy||expectedVersion!==revisionAnnulation(copy))throw Error('La révision affichée a changé. Actualisez les tâches.');
  if(!copy||copy.removed||copy.kind==='sheet'||copy.email!==email||copy.destination?.clientId!==clientId)
    throw Error('Cette tâche ne correspond plus au compte et au client affichés.');
  if(taskCancellationInfoV2933(copy))return copy;
  if(!pendingCopyWork(copy))throw Error('Cette sauvegarde est déjà terminée. Actualisez les tâches.');
  const sourceId=copy.filledDriveId||copy.driveId||('cdq-local-'+copy.id);
  const remoteOutcome=(inflight||copy.error||copy.sendStartedRequestIdV2816||copy.engineAcceptedV2757||copy.creationTransferV2751)?'unconfirmed':'not-started';
  return {...copy,status:'cancelled',error:'',taskResumptionV2933:null,taskCancellationV2933:{
    state:inflight?'arret_demande':'annule',remoteOutcome,at:now,
    sourceId,uploadId:copy.uploadId||'',reportId:copy.reportEngineV2754?.reportId||'',
    saveRequestId:copy.reportPayloadV2754?.requestId||'',previousError:String(copy.error||'').slice(0,350)}};
}
export function cancellationIdentityV2933(copy){
  const c=taskCancellationInfoV2933(copy);if(!c)return null;
  return {email:copy.email,localId:copy.id,clientId:copy.destination?.clientId,
    sourceId:c.sourceId,uploadId:c.uploadId,reportId:c.reportId,saveRequestId:c.saveRequestId,
    state:c.state,remoteOutcome:c.remoteOutcome,preserved:true,taskCancellationV2933:c};
}
export function resumptionIdentityV2933(copy){
  const r=copy?.taskResumptionV2933;if(!r||r.state!=='repris'||taskCancellationInfoV2933(copy)||copy.removed)return null;
  return {...r,email:copy.email,localId:copy.id,clientId:copy.destination?.clientId,pending:pendingCopyWork(copy),preserved:true};
}

// Un reçu de données autorise seulement une lecture de statut pour cette même révision.
export function acceptedPublication3065(copy) {
  const a=copy?.engineAcceptedV2757,p=copy?.reportPayloadV2754;
  return !!(a&&p?.requestId&&p.reportId&&p.clientId&&copy.reportSnapshotV2754&&
    !copy.removed&&!copy.remoteDeletedV2784&&!copy.unresolvedAncestorV20261103&&
    !taskCancellationInfoV2933(copy)&&copy.uploadId!==copy.syncedUploadId&&
    a.uploadId===copy.uploadId&&a.uploadId==='fields_'+p.requestId&&a.requestId===p.requestId&&
    p.reportId===copy.reportEngineV2754?.reportId&&p.clientId===copy.destination?.clientId&&
    Number.isSafeInteger(a.revision)&&a.revision>0&&a.revision===p.baseRevision+1&&
    a.revision===copy.reportRevisionV2754);
}
// Ancienne tentative sans accusé local. Une lecture peut la rapprocher,
// mais ne doit jamais faire partir les champs ou le PDF de la copie.
export function lostReceipt3073(copy){
  const p=copy?.reportPayloadV2754,m=copy?.reportEngineV2754,a=copy?.engineAcceptedV2757;
  return !!(p?.requestId&&p.reportId&&p.clientId&&p.destinationId&&p.fields&&copy.reportSnapshotV2754&&
    !copy.removed&&!copy.remoteDeletedV2784&&!copy.unresolvedAncestorV20261103&&!taskCancellationInfoV2933(copy)&&
    copy.sendStartedRequestIdV2816===p.requestId&&copy.uploadId==='fields_'+p.requestId&&copy.uploadId!==copy.syncedUploadId&&
    p.reportId===m?.reportId&&p.clientId===m.clientId&&p.destinationId===m.destinationId&&p.clientId===copy.destination?.clientId&&
    Number.isSafeInteger(p.baseRevision)&&p.baseRevision>=0&&Number(copy.reportRevisionV2754||0)<=p.baseRevision&&
    (!a||a.requestId!==p.requestId&&a.uploadId!==copy.uploadId));
}
export function receiptRead3073(copy){
  if(!lostReceipt3073(copy)||recordTokenV2816(copy.reportSnapshotV2754)!==recordTokenV2816(copy.reportPayloadV2754.fields))
    throw Object.assign(Error('La copie et la tentative ne correspondent plus. Rouvrez le rapport.'),{code:'INVALID_REPORT_RECEIPT'});
  const {preparedPdfV2759,...payload}=copy.reportPayloadV2754;
  return {type:'CDQ_REPORT_ENGINE_SAVE_V2754',requestId:copy.id,uploadId:copy.uploadId,payload,
    statusOnlyV2757:true,receiptProbe3065:true,recoverMissing3073:true,acceptedRevisionV2757:payload.baseRevision+1};
}
export function nextSync(copy,protocol=0) {
  if(copy?.receiptHold3073&&copy.receiptHold3073===copy.uploadId&&lostReceipt3073(copy))return null;
  if(taskCancellationInfoV2933(copy))return null;
  if(copy.remoteDeletedV2784||unsubmittedReport(copy))return null;
  if(copy.removed&&copy.engineDeletionV2754&&!copy.engineDeleteConfirmedV2754)return {type:'CDQ_REPORT_ENGINE_DELETE_V2754',requestId:copy.id,uploadId:'delete_'+copy.reportEngineV2754.reportId,context:copy.reportEngineV2754};
  if(copy.removed&&copy.retirementReason==='user'&&copy.cancelledDriveId&&!copy.cancelledDeleteConfirmed)return {type:'CDQ_OFFLINE_CANCELLED_DELETE_V2714',requestId:copy.id,driveId:copy.cancelledDriveId,clientId:copy.destination.clientId};
  if(copy.removed)return null;
  if(copy.reportEngineV2754){
    if(!copy.reportSnapshotV2754||!copy.reportPayloadV2754||copy.uploadId===copy.syncedUploadId)return null;
    if(copy.unresolvedAncestorV20261103){
      const ancestor=copy.unresolvedAncestorV20261103;
      if(!validUnresolvedAncestorV20261103(copyReceiptRecordV20261103(copy),ancestor))throw Object.assign(Error('La sauvegarde précédente doit être vérifiée. Les réponses restent conservées.'),{code:'IDEMPOTENCY_ANCESTOR_CONFLICT'});
      return {type:'CDQ_REPORT_ENGINE_SAVE_V2754',requestId:copy.id,uploadId:'fields_'+ancestor.payload.requestId,payload:ancestor.payload,ancestorRecoveryV20261103:true};
    }
    const accepted=copy.engineAcceptedV2757;
    const statusOnly=accepted?.uploadId===copy.uploadId&&accepted.requestId===copy.reportPayloadV2754.requestId&&Number.isSafeInteger(accepted.revision)&&accepted.revision>0;
    if(accepted&&(accepted.uploadId===copy.uploadId||accepted.requestId===copy.reportPayloadV2754.requestId)&&(!statusOnly||
      (copy.destination?.clientId&&copy.reportPayloadV2754.clientId&&copy.destination.clientId!==copy.reportPayloadV2754.clientId)||
      (copy.reportPayloadV2754.reportId&&copy.reportEngineV2754.reportId!==copy.reportPayloadV2754.reportId)||
      (Number.isSafeInteger(copy.reportRevisionV2754)&&copy.reportRevisionV2754>accepted.revision)||
      (Number.isSafeInteger(copy.reportPayloadV2754.baseRevision)&&accepted.revision!==copy.reportPayloadV2754.baseRevision+1)))
      throw Object.assign(Error('Le reçu de données ne correspond pas à cette révision. Copie conservée.'),{code:'INVALID_REPORT_RECEIPT'});
    // La vérification du reçu ne transporte jamais les mégaoctets du PDF local.
    let payload=copy.reportPayloadV2754;
    if(statusOnly&&payload.preparedPdfV2759){payload={...payload};delete payload.preparedPdfV2759;}
    return {type:'CDQ_REPORT_ENGINE_SAVE_V2754',requestId:copy.id,uploadId:copy.uploadId,payload,...(statusOnly?{statusOnlyV2757:true,acceptedRevisionV2757:accepted.revision}:{})};
  }
  if(copy.initialValues&&Object.keys(copy.initialValues).length)return null;
  if(copy.kind==='sheet')return null;
  if(copy.kind==='prepared')return !copy.removed&&copy.uploadId&&copy.uploadId!==copy.syncedUploadId&&protocol>=38
    ?{type:'CDQ_OFFLINE_SAVE',requestId:copy.id,clientId:copy.destination.clientId,fileName:copy.name,driveId:copy.driveId,revision:copy.revision,uploadId:copy.uploadId,blob:copy.blob,folderId:copy.destination.folderId===copy.destination.clientId?'':copy.destination.folderId,...(copy.autoReportName?{reportName:copy.name,clientId:copy.destination.clientId}:{})}:null;
  if(!known(copy.modeleId)||!validDestination(copy.destination))return null;
  // Blank-copy requests remain compatible with the parallel multi-model server fixes.
  // Filled-PDF uploads require the explicit protocol-38 acknowledgement.
  if(!copy.driveId){
    if(copy.bundled&&protocol>=38&&copy.creationTransferV2751){const frozen=copy.creationTransferV2751;return {type:'CDQ_OFFLINE_COPY',...syncRequest(copy),blob:frozen.blob||new Blob([frozen.pdfBytesV2664],{type:'application/pdf'}),name:frozen.name,uploadId:frozen.uploadId,transferId:'create_'+copy.id,finalCreationV2751:true};}
    return copy.bundled&&!validPdf(copy.templateBlob)?null:{type:'CDQ_OFFLINE_COPY',...syncRequest(copy)};
  }
  if(copy.uploadId && copy.uploadId!==copy.syncedUploadId && protocol>=38)
    return {type:'CDQ_OFFLINE_SAVE',requestId:copy.id,clientId:copy.destination.clientId,fileName:copy.name,driveId:copy.filledDriveId||copy.driveId,revision:copy.revision||'',uploadId:copy.uploadId,blob:copy.blob,folderId:copy.destination.folderId,...(copy.autoReportName?{reportName:copy.name,clientId:copy.destination.clientId}:{})};
  return null;
}
// Typed receipts take precedence over translated text. Older endpoints still
// use the compatibility message classifier. The existing two-retry budget is
// retained; accepted engine requests reconcile STATUS with their original IDs.
function engineUnavailable(data){
  return [data?.code,data?.message].some(v=>/^(?:Error:\s*)?(?:REPORT_)?ENGINE_UNAVAILABLE$/i.test(String(v||'').trim()));
}
export function retryableOfflineFailureV2792(data){
  const code=String(data?.code||'');
  if(/conflict|revision|forbidden|unauthorized|access|^INVALID_|^SCOPE_MISMATCH$|^IDEMPOTENCY_|^REPORT_DELETED$/i.test(code))return false;
  if(data?.retryable===false)return false;
  if(code==='REPORT_PUBLICATION_PENDING'||data?.retryable===true)return true;
  if(engineUnavailable(data))return true;
  return /répond pas|temporair|réessay|timeout|réseau|connexion interrompue|indisponible|quota|surcharg/i.test(String(data?.message||''));
}
export function applyResult(copy,data) {
  if(!copy||copy.removed||data.requestId!==copy.id)return copy;
  const c={...copy};
  if(data.type==='CDQ_REPORT_ENGINE_SAVE_V2754_RESULT'){
    if(data.reportId&&data.reportId!==c.reportEngineV2754?.reportId||data.uploadId!==c.uploadId)return copy;
    if(!data.ok){if(isDeletedReportV2784(data)){c.remoteDeletedV2784=true;c.error=DELETED_REPORT_MESSAGE_V2784;}else if(acceptedPublication3065(c)&&retryableOfflineFailureV2792(data))c.error='';else c.error=data.message||'La publication du PDF reste en attente.';return c;}
    if(!validEngineReceiptV2755(copy,data))return copy;
    c.driveId=data.id;c.filledDriveId=data.id;c.revision=data.revision||'';c.reportRevisionV2754=data.reportRevision;
    c.reportEngineV2754={...c.reportEngineV2754,fileId:data.id,baseRevision:data.reportRevision,...(data.revision?{expectedDriveRevision:data.revision}:{})};
    c.syncedUploadId=data.uploadId;c.status=c.uploadId===data.uploadId?'synced':'pending';c.error='';c.enginePdfV2754=data.pdf;
    c.engineAcceptedV2757={uploadId:data.uploadId,requestId:data.saveRequestIdV2757||String(data.uploadId||'').replace(/^fields_/,''),revision:data.reportRevision};
  } else if(data.type==='CDQ_OFFLINE_COPY_RESULT') {
    if(!data.ok){c.error=data.message||'La copie reste sur cet appareil.';return c;}
    if(!identifier(data.id))return copy;
    c.driveId=data.id;c.revision=data.revision||'';c.error='';c.templateBlob=null;c.creationAsset=null;
    if(data.finalCreationV2751===true){c.syncedUploadId=data.uploadId||'';c.creationTransferV2751=null;}
    if(typeof data.name==='string'&&data.name.length<=200&&/\.pdf$/i.test(data.name)){
      c.creationName=data.name;if(copy.name===(copy.creationName||copy.name))c.name=data.name;
    }
    c.status=c.uploadId && c.uploadId!==c.syncedUploadId?'pending':'synced';
  } else if(data.type==='CDQ_OFFLINE_SAVE_RESULT') {
    if(!data.ok){c.error=data.message||'Le PDF rempli reste sur cet appareil.';return c;}
    if(!identifier(data.id))return copy;
    if(c.uploadId===data.uploadId&&data.reportName)c.name=data.reportName;
    c.syncedUploadId=data.uploadId;c.filledDriveId=data.id;c.revision=data.revision||'';c.status=c.uploadId===data.uploadId?'synced':'pending';c.error='';
  }
  if(taskCancellationInfoV2933(copy)){
    c.status='cancelled';c.error='';
    c.taskCancellationV2933={...copy.taskCancellationV2933,state:'annule',
      remoteOutcome:data.ok&&c.syncedUploadId===data.uploadId?'confirmed':'unconfirmed'};
  }
  return recordRetirementReceipt(copy,c,data);
}
async function verifyPdf(blob,sha256) {
  if(!validPdf(blob)||await blob.slice(0,5).text()!=='%PDF-')throw new Error('Le fichier reçu n’est pas un PDF valide.');
  if(sha256){
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');
    if(hash!==sha256)throw new Error('Le modèle reçu est incomplet. Réessayez sa préparation.');
  }
}
function database() {
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(DB_NAME,1);
    req.onupgradeneeded=()=>{for(const n of ['state','destinations','copies'])if(!req.result.objectStoreNames.contains(n))req.result.createObjectStore(n,{keyPath:'id'});};
    req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
}
async function storeAction(name,mode,fn) {
  const db=await database();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(name,mode);let result;
    const req=fn(tx.objectStore(name));req.onsuccess=()=>{result=req.result;};
    tx.oncomplete=()=>{db.close();resolve(result);};
    tx.onerror=tx.onabort=()=>{db.close();reject(tx.error||new Error('Espace local indisponible. Le PDF n’a pas été enregistré.'));};
  });
}
async function visitCopyRows(visit){
  const db=await database();
  try {
    await new Promise((resolve,reject)=>{
      const tx=db.transaction('copies','readonly');
      const cursor=tx.objectStore('copies').openCursor();
      cursor.onsuccess=()=>{
        const item=cursor.result;
        if(!item)return;
        try{visit(item.value);item.continue();}catch(error){reject(error);tx.abort();}
      };
      tx.oncomplete=resolve;
      tx.onerror=tx.onabort=()=>reject(tx.error||Error('Lecture des tâches locales interrompue.'));
    });
  }finally{db.close();}
}
const nativeStorage={
 copyKeys:()=>storeAction('copies','readonly',store=>store.getAllKeys()),
 visitCopies:visitCopyRows,
 get:async(s,id)=>{const value=await storeAction(s,'readonly',o=>o.get(id));return s==='copies'?tagCopyV2816(value):value;},
 put:(s,v)=>s==='copies'?writeCopyV2816(database,v):storeAction(s,'readwrite',o=>o.put(v)),
 all:async s=>{const rows=await storeAction(s,'readonly',o=>o.getAll());return s==='copies'?rows.map(tagCopyV2816):rows;},
 remove:(s,id,expected)=>s==='copies'?writeCopyV2816(database,expected||{id},true):storeAction(s,'readwrite',o=>o.delete(id))
};
async function download(blob,name) {
  const {downloadPdf}=await import('./pdf-download-v2657.mjs');
  return downloadPdf(blob,name);
}
export function createOfflineTemplates({send,unlock,openPdf:openPdfDirect,warmPdf,openSheetFile=openSheet,storage=nativeStorage}) {
  const journalV2816=createEditJournalV2816();
  let session=null,appliedSession=null,appliedOnline=null,localEmail='',profile=null,chain=Promise.resolve(),epoch=0,documentReaderWarmed=false;
  let readAccessVersion=0,readAccountVersion=0,pendingAccessTransitions=0;
  const retirementJobs=new Map(),readRetirementVersions=new Map(),confirmedDeletedV2749=new Map();
  const inflight=new Map(),requested=new Set(),copyJobs=new Map();
  // V27.40: retry a lost Drive acknowledgment with the same idempotent
  // requestId. Do not spin forever, silently delete a PDF, or create a new id.
  const retryTimersV2740=new Map(),retryCountsV2740=new Map(),reportedFailuresV2740=new Set(),pausedSyncV2740=new Set(),sentJobsV2740=new Map();
  const retryDeadlinesV2967=createRetryDeadlinesV2967({timers:retryTimersV2740});
  const blockedSyncV2819=new Set();
  const cancelFencesV2933=new Set();
  const cancelledV2933=copy=>!!taskCancellationInfoV2933(copy)||cancelFencesV2933.has(copy?.id);
  function notifyCancellationV2933(copy){
    const identity=cancellationIdentityV2933(copy);
    if(identity&&session?.email===copy.email)send({type:'CDQ_OFFLINE_TASK_CANCELLED_V2933',...identity});
  }
  function notifyResumptionV2933(copy){
    const identity=resumptionIdentityV2933(copy);
    if(identity&&session?.email===copy.email)send({type:'CDQ_OFFLINE_TASK_RESUMED_V2933',...identity});
  }
  async function finishCancellationV2933(copy,remoteOutcome){
    const cancelled=taskCancellationInfoV2933(copy);if(!cancelled)return copy;
    const updated={...copy,status:'cancelled',error:'',taskCancellationV2933:{...cancelled,state:'annule',remoteOutcome:remoteOutcome||cancelled.remoteOutcome}};
    await put('copies',updated);clearRetryV2740(copy.id);notifyDocument(updated);notifyCancellationV2933(updated);return updated;
  }
  async function resumeCancelledTaskV2933(id,email){
    const current=session,stamp=epoch;
    return serialCopy(id,async()=>{
      const copy=await get('copies',id);
      if(stamp!==epoch||session!==current||!current?.canWrite||current.email!==email||copy?.email!==email||copy.removed)throw Error('Déverrouillez le compte de cette copie.');
      if(!taskCancellationInfoV2933(copy))return;
      if(inflight.has(id)||copy.taskCancellationV2933.state==='arret_demande')throw Error('Attendez la fin de la requête déjà engagée.');
      const previous=copy.taskCancellationV2933;
      if(['retired','superseded'].includes(previous.serverStatus))throw Error('Cette révision est close. Ouvrez la copie pour enregistrer une nouvelle modification.');
      const resumption={state:'repris',at:Date.now(),sourceId:copy.filledDriveId||copy.driveId||('cdq-local-'+copy.id),
        uploadId:copy.uploadId||'',saveRequestId:copy.reportPayloadV2754?.requestId||'',reportId:copy.reportEngineV2754?.reportId||'',
        cancelledSourceId:previous.sourceId,cancelledUploadId:previous.uploadId,cancelledSaveRequestId:previous.saveRequestId};
      const updated={...copy,taskCancellationV2933:null,taskResumptionV2933:resumption,status:copy.driveId&&copy.uploadId===copy.syncedUploadId?'synced':'pending',error:''};
      await put('copies',updated);cancelFencesV2933.delete(id);clearRetryV2740(id);notifyResumptionV2933(updated);notifyDocument(updated);
      resumeUserCopyV2967(updated,()=>stamp===epoch&&session===current&&current?.canWrite&&current.email===email);refresh().catch(()=>{});
    },true);
  }
  const reportIdentityV2749=c=>({email:c.email,localId:c.id,uploadId:c.uploadId||'',clientId:c.destination?.clientId,sourceId:c.filledDriveId||c.driveId||('cdq-local-'+c.id)});
  function reportProgressV2749(c,stage,message){if(c&&!c.removed&&session?.email===c.email)send({type:'CDQ_LOCAL_REPORT_PROGRESS_V2749',...reportIdentityV2749(c),stage,message});}
  const announcedDeletionV2749=c=>[c.filledDriveId,c.driveId].some(id=>{const tombstone=confirmedDeletedV2749.get('deleted:'+c.email+':'+id);return tombstone&&Number(c.createdAt||0)<=Number(tombstone.deletedAt);});
  async function confirmedDeletionV2749(c,extraId=''){
    for(const id of new Set([c.filledDriveId,c.driveId,extraId].filter(Boolean))){
      const key='deleted:'+c.email+':'+id,tombstone=confirmedDeletedV2749.get(key)||await get('state',key);
      if(tombstone&&Number(c.createdAt||0)<=Number(tombstone.deletedAt))return true;
    }
    return false;
  }
  async function reportSyncFailureV2740(id,message,uploadId=''){
    const current=session,stamp=epoch,access=readAccessVersion;
    const copy=await get('copies',id);
    if(!copy||copy.removed||cancelledV2933(copy)||copy.email!==current?.email||copy.uploadId&&copy.uploadId===copy.syncedUploadId||uploadId&&uploadId!==copy.uploadId||await confirmedDeletionV2749(copy)||stamp!==epoch||session!==current||access!==readAccessVersion)return;
    // A receipt may have committed while deletion evidence was being read.
    const latest=await get('copies',id);
    if(!latest||latest.removed||cancelledV2933(latest)||announcedDeletionV2749(latest)||latest.email!==current?.email||latest.uploadId!==copy.uploadId||latest.uploadId&&latest.uploadId===latest.syncedUploadId||stamp!==epoch||session!==current||access!==readAccessVersion)return;
    const key=String(id)+':'+copy.uploadId+':'+String(message||'');
    if(reportedFailuresV2740.has(key))return;
    reportedFailuresV2740.add(key);
    if(acceptedPublication3065(latest)&&pausedSyncV2740.has(id))notePending(latest);
    reportProgressV2749(copy,'pending','Rapport conservé sur cet appareil.');
    send({type:'CDQ_LOCAL_REPORT_ERROR_V2713',...reportIdentityV2749(copy),
      message:'Rapport conservé sur cet appareil; envoi Drive non confirmé. '+String(message||'Réessayez la synchronisation.')});
  }
  function clearRetryV2740(id){
    retryDeadlinesV2967.clear(id);retryCountsV2740.delete(id);
    pausedSyncV2740.delete(id);
    blockedSyncV2819.delete(id);
    for(const key of reportedFailuresV2740)if(key.startsWith(String(id)+':'))reportedFailuresV2740.delete(key);
  }
  function wakeVisibleQueueV2967(email){
    return requestVisibleResumeV2967({native:window.BalanceCDQBackgroundV2746,email,online:navigator.onLine!==false,
      canResume:()=>!pendingAccessTransitions&&allowed(email)&&session?.email===email&&session.canWrite});
  }
  function resumeUserCopyV2967(copy,canResume){
    return launchSavedCopySyncV2967({copy,canResume,wake:wakeVisibleQueueV2967,sync,reportFailure:reportSyncFailureV2740});
  }
  function resetRetriesV2740({transientOnly=false}={}){
    retryDeadlinesV2967.clearAll();retryCountsV2740.clear();reportedFailuresV2740.clear();pausedSyncV2740.clear();
    if(transientOnly){for(const id of blockedSyncV2819)pausedSyncV2740.add(id);}else blockedSyncV2819.clear();
  }
  function retrySyncV2740(id,stamp,owner,message,uploadId='',keepTrying=false){
    if(cancelFencesV2933.has(id)||retryTimersV2740.has(id))return;
    const count=(retryCountsV2740.get(id)||0)+1;
    retryCountsV2740.set(id,count);
    // Après la première attente du sélecteur, ne sonder que le reçu. La
    // copie et sa clé restent disponibles pour une vérification manuelle.
    if(keepTrying==='receipt'&&count>12){
      pausedSyncV2740.add(id);
      const note='Reçu PDF à vérifier. Les réponses sont enregistrées, le PDF sur Drive reste à confirmer.';
      status.textContent=note;reportSyncFailureV2740(id,note,uploadId).catch(()=>{});return;
    }
    if(keepTrying==='publishing'&&count>8){
      pausedSyncV2740.add(id);
      const note='Confirmation Drive à vérifier. Copie locale conservée.';
      status.textContent=note;reportSyncFailureV2740(id,note,uploadId).catch(()=>{});return;
    }
    if(keepTrying){
      const info=keepTrying==='receipt'?'Données enregistrées. Vérification automatique du PDF dans Drive en cours.':keepTrying==='publishing'?'Confirmation Drive en attente': 'Rapport enregistré sur cet appareil. Le service PDF est temporairement indisponible. La synchronisation reprendra automatiquement.';
      status.textContent=info;
      if(count===1&&keepTrying===true)reportSyncFailureV2740(id,info,uploadId).catch(()=>{});
    }
    if(count>2&&!keepTrying){pausedSyncV2740.add(id);status.textContent=message||'Envoi Drive non confirmé. Le PDF reste conservé dans les rapports locaux. Réessayez la synchronisation.';reportSyncFailureV2740(id,status.textContent,uploadId).catch(()=>{});return;}
    const delay=keepTrying==='receipt'?Math.min(engineRetryDelayV2967(count),8000):keepTrying?engineRetryDelayV2967(count):(count===1?2000:8000);
    retryDeadlinesV2967.schedule(id,delay,()=>{
      if(epoch!==stamp||session?.email!==owner||!session?.canWrite)return;
      sync(false,id,keepTrying==='receipt'?uploadId:'').catch(error=>{status.textContent=error?.message||String(error);});
    });
  }
  const localReaderSessionsV2761=createLocalReaderSessionsV2761({open:openPdfDirect,currentOwner:()=>session?.email||localEmail});
  const openPdf=async data=>{const copy=data.editCopyV2756?await get('copies',data.editCopyV2756.id)||data.editCopyV2756:null;return copy?localReaderSessionsV2761.open(copy,data):openPdfDirect(data);};
  const readers=new Map(),creationDownloads=new Map(),identityDownloads=new Map();
  window.cdqRetirePreparedBatchV186=(plan,selectorGuard)=>{
    const current=session,stamp=epoch,access=readAccessVersion;
    const guard=()=>{selectorGuard();if(!current||current.email!==plan.email||session!==current||epoch!==stamp||access!==readAccessVersion||pendingAccessTransitions||navigator.onLine===false)throw Error('Le compte, l’accès ou la connexion a changé.');};
    guard();
    return retireCanonicalBatch(plan,{database,guard,retire:(c,email,now)=>c.kind==='sheet'?{...c,removed:true}:localOnlyRetirementV2755(c,email,now),
      busy:id=>inflight.has(id)||readers.has(id)||pausedSyncV2740.has(id)||blockedSyncV2819.has(id)||cancelFencesV2933.has(id)});
  };
  const destinationNames=new Map(),destinationJobs=new Map();
  const nameKey=(email,folderId)=>email+':'+folderId;
  function rememberNames(c){
    if(!c||c.removed||!c.email||!c.destination?.folderId)return;
    const key=nameKey(c.email,c.destination.folderId),names=destinationNames.get(key)||new Set();
    if(c.name)names.add(c.name);if(c.creationName)names.add(c.creationName);destinationNames.set(key,names);
  }
  function reserveDestination(email,folderId,fn){
    const key=nameKey(email,folderId),previous=destinationJobs.get(key)||Promise.resolve(),job=previous.catch(()=>{}).then(fn);
    destinationJobs.set(key,job);job.finally(()=>{if(destinationJobs.get(key)===job)destinationJobs.delete(key);}).catch(()=>{});return job;
  }
  const sessionStorage=sessionCopyStorageV2664(storage,id=>readers.has(id));
  const {get,put:storeCopy,all}=sessionStorage,pendingWork=new Map(),copyIdentities=new Map();
  let pendingGenerationV2954=0,taskObserverV20261208=null;
  function taskMetadataV20261208(c,current){if(c.email!==current.email||c.removed)return null;return pendingCopyWork(c)?{source:'offline',owner:current.email,jobId:String(c.id),cancelVersion:revisionAnnulation(c),reportId:String(c.reportEngineV2754?.reportId||''),saveRequestId:String(c.reportPayloadV2754?.requestId||''),fileId:String(c.driveId||c.filledDriveId||''),
        clientId:String(c.destination?.clientId||''),clientName:String(c.destination?.name||'').trim().slice(0,180),
        folderId:String(c.destination?.folderId||'').slice(0,160),fileName:String(c.name||'PDF local').slice(0,180),count:1,createdAt:Number(c.createdAt)||0,
        canVerifyReceipt3070:!!current.canWrite&&(acceptedPublication3065(c)||lostReceipt3073(c)),
        recoverMissing3073:lostReceipt3073(c),dataSaved:acceptedPublication3065(c),
        // jobId désigne la copie locale. Le reçu porte sur le rapport et son envoi.
        ...(acceptedPublication3065(c)?{reportId3098:c.reportPayloadV2754.reportId,requestId:c.reportPayloadV2754.requestId}:{}),
        followingPdf3092:!!current.canWrite&&acceptedPublication3065(c)&&!pausedSyncV2740.has(c.id),
        receiptPaused3092:acceptedPublication3065(c)&&pausedSyncV2740.has(c.id)&&retryCountsV2740.get(c.id)>12,
        errorCode:acceptedPublication3065(c)?c.enginePdfV2754?.errorCode||'':'',
        reportRevision:acceptedPublication3065(c)?c.reportRevisionV2754:lostReceipt3073(c)?c.reportPayloadV2754.baseRevision+1:0,
        status:taskCancellationInfoV2933(c)?'arret_demande':c.error?'bloque':inflight.has(c.id)?'en_cours':'en_attente',
        description:taskCancellationInfoV2933(c)?'Relances arrêtées; attente de la requête déjà engagée.':String(c.error||(inflight.has(c.id)?'Demande engagée; confirmation Drive en attente':'En attente de l’envoi de la copie locale')).slice(0,180),
        canCancel:!!(current.canWrite&&!taskCancellationInfoV2933(c)&&c.kind!=='sheet'&&identifier(c.destination?.clientId)),canResume:false}:null;}

  function notePending(c,announce=true){
    if(announce)pendingGenerationV2954++;
    if(c?.email!==session?.email)return;
    copyIdentities.set(c.id,c.driveId||c.filledDriveId||('cdq-local-'+c.id));
    const pending=pendingCopyWork(c);
    const wasPending=pendingWork.has(c.id);
    if(pending)pendingWork.set(c.id,true);else pendingWork.delete(c.id);
    if(announce&&wasPending!==pending)send({type:'CDQ_DRIVE_PENDING_V2746',email:c.email,count:pendingWork.size});
    if(announce&&taskObserverV20261208?.email===c.email&&taskObserverV20261208.epoch===epoch)send({type:'CDQ_OFFLINE_TASK_CHANGED_V20261208',email:c.email,requestId:taskObserverV20261208.requestId,localId:String(c.id),generation:pendingGenerationV2954,task:taskMetadataV20261208(c,session)});
  }
  async function put(store,value){
    const pending=store==='copies'&&value?.email&&pendingCopyWork(value);
    if(pending&&typeof window.BalanceCDQBackgroundV2746?.armDurableV2751==='function'&&window.BalanceCDQBackgroundV2746.armDurableV2751(value.email)===false)throw Error('La reprise durable de cette sauvegarde n’a pas pu être préparée. Réessayez.');
    if(store==='copies'&&taskCancellationInfoV2933(value))value.status='cancelled';
    const result=await storeCopy(store,value);if(store==='copies'){if(result&&result[COPY_BASE_V2816]!==undefined)value[COPY_BASE_V2816]=result[COPY_BASE_V2816];notePending(result||value);localReaderSessionsV2761.update(value);}return result;
  }
  function equipmentHooks(c,current,stamp){
    let readerSession='',sequence=-1;
    const sourceId=()=>copyIdentities.get(c.id)||c.driveId||c.filledDriveId||('cdq-local-'+c.id);
    const valid=detail=>stamp===epoch&&session===current&&current.canWrite&&c.email===current.email&&detail?.sourceId===c.id&&typeof detail.readerSession==='string'&&detail.readerSession.length<=120&&Number.isInteger(detail.sequence)&&detail.sequence>=0;
    return {onEquipmentEdit:detail=>{if(!valid(detail)||detail.sequence<=sequence||readerSession&&readerSession!==detail.readerSession)return;readerSession=detail.readerSession;sequence=detail.sequence;send({type:'CDQ_LOCAL_REPORT_EQUIPMENT_EDIT_V2746',email:c.email,localId:c.id,sourceId:sourceId(),clientId:c.destination.clientId,readerSession,sequence,values:detail.values});},
      onEquipmentEditEnded:detail=>{if(!valid(detail)||readerSession!==detail.readerSession||detail.sequence<sequence)return;send({type:'CDQ_LOCAL_REPORT_EQUIPMENT_EDIT_ENDED_V2746',email:c.email,localId:c.id,sourceId:sourceId(),clientId:c.destination.clientId,readerSession,sequence:detail.sequence,reason:detail.reason});}};
  }
  // Le moteur hors ligne reste actif, mais aucun bouton séparé n'est montré.
  // Les modèles locaux sont utilisés depuis les boutons principaux du Selector.
  const launch=document.createElement('button');launch.type='button';launch.id='cdq-offline-launch';launch.textContent='Modèles hors ligne';launch.hidden=true;
  launch.style.cssText='position:fixed;right:14px;bottom:110px;z-index:10001;padding:12px 18px;border:1px solid #739aab;border-radius:12px;background:#132832;color:white;font:600 15px system-ui';
  const panel=document.createElement('section');panel.hidden=true;panel.setAttribute('role','dialog');panel.setAttribute('aria-label','Documents hors ligne');panel.className='cdq-offline-panel-v2815';panel.tabIndex=-1;
  panel.style.cssText='position:fixed;inset:0;z-index:10002;overflow:auto;background:#101820;color:#eef4f7;padding:24px;box-sizing:border-box;font:16px system-ui';
  const header=document.createElement('h2');header.textContent='Documents hors ligne';panel.append(header);
  let panelReturnFocus=null;const close=document.createElement('button');close.type='button';close.textContent='Fermer';close.onclick=()=>{panel.hidden=true;if(panelReturnFocus?.isConnected)panelReturnFocus.focus();};panel.append(close);
  panel.addEventListener('keydown',event=>{if(event.key==='Escape'&&!close.hidden){event.preventDefault();close.click();}});
  const status=document.createElement('p');status.setAttribute('role','status');panel.append(status);
  const content=document.createElement('div');content.className='cdq-offline-content-v2815';panel.append(content);document.body.append(launch,panel);
  const panelStyle=document.createElement('style');panelStyle.textContent=`
  .cdq-offline-panel-v2815{padding:max(16px,env(safe-area-inset-top)) max(16px,calc((100vw - 900px)/2)) 32px!important;background:#10161b!important;color:#edf2f6!important;font:14px/1.5 system-ui!important}
  .cdq-offline-panel-v2815[hidden]{display:none!important}.cdq-offline-panel-v2815>h2{font-size:23px;margin:4px 0 12px}.cdq-offline-panel-v2815 button{min-height:44px;border:1px solid #536473!important;background:#23313d!important;color:#edf2f6!important;border-radius:10px;padding:10px 14px;font:600 13px system-ui!important;cursor:pointer}
  .cdq-offline-panel-v2815 button:focus-visible,.cdq-offline-panel-v2815 summary:focus-visible{outline:3px solid #8dd4ec;outline-offset:3px}.cdq-offline-panel-v2815 button:disabled{opacity:.55}.cdq-offline-panel-v2815 p{overflow-wrap:anywhere}
  .cdq-offline-content-v2815>div,.cdq-offline-content-v2815>details,.cdq-offline-content-v2815>section{padding:14px!important;border:1px solid #3a4955!important;border-radius:12px;background:#172129;margin:12px 0!important}.cdq-offline-panel-v2815 summary{cursor:pointer;font-weight:700;padding:8px 0}.cdq-offline-panel-v2815 select{background:#111b23;color:#edf2f6;border:1px solid #657a89;border-radius:8px}.cdq-offline-panel-v2815 [role=status]{color:#b7cad7}
  `;document.head.append(panelStyle);
  function showPanelV2815(){inheritOfflineThemeV2819(panel);panelReturnFocus=document.activeElement;visibleContentV2790.replaceChildren();panelFingerprintV2790='';panelOwnerV2790='';status.textContent='Lecture des documents de cet appareil…';panel.hidden=false;close.hidden=false;close.focus();}

  const serial=fn=>{const p=chain.then(fn);chain=p.catch(()=>{});return p;};
  const serialCopy=(id,fn,foreground=false)=>{const key=String(id),previous=copyJobs.get(key)||Promise.resolve();const p=(foreground?Promise.resolve():chain).then(()=>previous.catch(()=>{})).then(fn);copyJobs.set(key,p);p.finally(()=>{if(copyJobs.get(key)===p)copyJobs.delete(key);}).catch(()=>{});return p;};
  const validReadStamp=readStamp=>!readStamp||(readStamp.access===readAccessVersion&&readStamp.retirement===(readRetirementVersions.get(readStamp.key)||0));
  // Une annonce en attente ou un profil sur disque ne confèrent aucun droit.
  function currentGrantV3025(){
    try{return document.getElementById('app')?.contentWindow?.cdqDriveEntryV2632?.offlineGrantV3025?.()||null;}
    catch{return null;}
  }
  function receivedGrantV3025(data){
    const g=currentGrantV3025();
    return g&&g.email===data.email&&g.role===data.role&&g.canWrite===data.canWrite&&
      data.protocol===38&&g.grantIdV3025===data.grantIdV3025 ? g : null;
  }
  const allowed=email=>!!session&&session.email===email&&session.grant===currentGrantV3025();
  const engineDataV2754=c=>c?.reportEngineV2754?{reportEngineV2754:c.reportEngineV2754,reportSnapshotV2754:c.reportSnapshotV2754,enginePdfV2754:c.enginePdfV2754,reportRevisionV2754:c.reportRevisionV2754||0,engineAcceptedV2757:c.engineAcceptedV2757}:{};
  function discardFor(c,currentOwner,isCurrent){
    const opened=c.openDraftOrigin||draftKey(c);
    return (openingCurrent=()=>true)=>serialCopy(c.id,async()=>{
      const latest=await get('copies',c.id);
      if(exactDiscard(opened,latest,{current:openingCurrent()&&isCurrent(),owner:currentOwner,inflight:inflight.has(c.id),sent:sentJobsV2740.has(c.id)},unsubmittedReport)){
        // The pristine draft has no readerRequestId. It was never a visible
        // saved report. Retirement persists it and notifies this exact local ID.
        // A second, global reconciliation could fail after the reader is closed.
        await retireCopyV2714(latest,'discarded-draft');
        if(isCurrent())refresh().catch(()=>{});
      }
    },true);
  }
  function engineReaderV2754(c,email){
   const editor={id:crypto.randomUUID(),context:structuredClone(c.reportEngineV2754),basis:copyEditBasisV2816(c),expectedReceiptV20261103:structuredClone(copyReceiptRecordV20261103(c)),expectedFields:recordTokenV2816(c.reportSnapshotV2754),expectedName:c.name,lastRequestId:null,payloads:new Map()};
   return {saveProgressOwnerV2758:email,editCopyV2756:c,...engineDataV2754(c),onSaveSnapshot:c.reportEngineV2754&&(session?.canWrite||profile?.canWrite)?(fields,requestId,name,context,preparedPdf)=>saveSnapshotCopyV2754(c.id,email,fields,requestId,name,preparedPdf,editor):null};
  }
  async function attachEngineV2754(copy,template,current){
    if(current.reportEngineV2754!==true||!template.bundled||copy.modeleId==='poids'&&template.storageProtocol==='editable-pdf')return copy;
    const familyKey=engineFamilyAliasV2754[copy.modeleId]||copy.modeleId;
    const meta=[LAYOUT2950[familyKey],LAYOUT2949[familyKey]].find(row=>row&&row.sha256===template.sha256);
    if(!meta)throw Error('Le modèle de ce rapport n’est pas disponible dans le nouveau moteur.');
    const context=reportContextV2754({reportId:crypto.randomUUID(),clientId:copy.destination.clientId,destinationId:copy.destination.folderId,family:copy.modeleId,template:{modeleId:meta.modeleId,sha256:meta.sha256,version:2754},baseRevision:0});
    if(!context)throw Error('Le nouveau rapport n’a pas pu être préparé.');
    return {...copy,reportEngineV2754:context,reportSnapshotV2754:null,reportPayloadV2754:null};
  }
  async function saveSnapshotCopyV2754(id,email,fields,readerRequestId,name,preparedPdf,editor){
   const stamp=epoch,access=readAccessVersion,canSave=()=>stamp===epoch&&access===readAccessVersion&&!pendingAccessTransitions&&allowed(email)&&profile?.canWrite&&(!session||session.email===email&&session.canWrite);
   return serialCopy(id,async()=>{
    if(!canSave())throw Error('Déverrouillez CDQ pour enregistrer.');
    const copy=await get('copies',id);
    if(!copy||copy.email!==email||!copy.reportEngineV2754)throw Error('Copie locale introuvable.');
    // Only the receipt for this editor's own preceding request may advance it.
    if(ownReceiptAdvanceV20261103(editor.expectedReceiptV20261103,copyReceiptRecordV20261103(copy))){editor.context=structuredClone(copy.reportEngineV2754);editor.basis=copyEditBasisV2816(copy);editor.expectedReceiptV20261103=structuredClone(copyReceiptRecordV20261103(copy));}
    const snapshot=reportFieldsV2754(fields),form={getFields:()=>Object.entries(snapshot).map(([field,state])=>({getName:()=>field,getText:()=>String(state.value??''),getSelected:()=>Array.isArray(state.value)?state.value:[String(state.value??'')],isChecked:()=>state.value===true||state.value==='Yes'}))};
    const requestKey=String(readerRequestId).replace(/^save-/,'');
    const context=editor.payloads.get(requestKey)?.context||editor.context;
    // Seul le reçu de publication fournit à la copie son fichier et sa révision Drive.
    const keepName=session.grant.role==='technicien'&&context.fileId&&context.expectedDriveRevision;
    const reportName=keepName&&editor.expectedName?editor.expectedName:identificationReportName(reportFieldValueV2819(snapshot,'identification_balance'))||name||copy.name;
    const payload=reportPayloadV2754(context,snapshot,readerRequestId,reportName);
    if(preparedPdf)payload.preparedPdfV2759=await prepareReportPdfV2759(payload,preparedPdf);
    const record={key:email+'|'+payload.reportId,account:email,context:reportContextV2754(payload),payload,fields:payload.fields,name:reportName};
    const kept=await journalV2816.preserve(record,editor.id);
    try{
     if(!canSave())throw Error('Le compte a changé.');
     if(kept.reused)throw Object.assign(Error('Identifiant de sauvegarde déjà utilisé. Les deux copies restent conservées.'),{code:'IDEMPOTENCY_LOCAL_CONFLICT'});
     if(copy.reportPayloadV2754?.requestId===payload.requestId){if(!sameIntentV2816(copy.reportPayloadV2754,payload)||!copy.lineageReceiptV2816&&recordTokenV2816(copy.reportPayloadV2754)!==recordTokenV2816(payload))throw conflictV2816();resumeUserCopyV2967(copy,canSave);return {queued:true,reportEngineV2754:copy.reportEngineV2754};}
     if(copy.removed||copy.remoteDeletedV2784||copyEditBasisV2816(copy)!==editor.basis)throw conflictV2816();
     const updated={...copy,openedAsDraft:false,openDraftOrigin:null,unresolvedAncestorV20261103:captureUnresolvedAncestorV20261103(copyReceiptRecordV20261103(copy)),reportSnapshotV2754:snapshot,reportPayloadV2754:payload,reportEngineV2754:record.context,initialValues:null,readerRequestId,equipmentSignature:equipmentValuesV2697(form),autoReportName:copy.autoReportName||reportName!==copy.name,name:reportName,editVersion:(copy.editVersion||0)+1,uploadId:'fields_'+payload.requestId,status:'pending',error:'',draftKeyV2816:kept.key,sendStartedRequestIdV2816:null,lineageReceiptV2816:null,parentRequestsV2816:copy.reportPayloadV2754&&copy.uploadId!==copy.syncedUploadId&&copy.engineAcceptedV2757?.requestId!==copy.reportPayloadV2754.requestId?[...(copy.parentRequestsV2816||[]),copy.reportPayloadV2754.requestId]:[]};
     await put('copies',updated);
     editor.context=structuredClone(updated.reportEngineV2754);editor.basis=copyEditBasisV2816(updated);editor.expectedReceiptV20261103=structuredClone(copyReceiptRecordV20261103(updated));editor.lastRequestId=payload.requestId;editor.expectedFields=recordTokenV2816(snapshot);editor.expectedName=reportName;editor.payloads.set(payload.requestId,{context:record.context});
     if(!canSave())throw Error('Le compte a changé.');
     clearRetryV2740(id);rememberNames(updated);reportProgressV2749(updated,'saving-local','Réponses enregistrées sur cet appareil.');notifyDocument(updated);
     resumeUserCopyV2967(updated,canSave);return {queued:true,reportEngineV2754:updated.reportEngineV2754};
    }catch(error){await journalV2816.mark(kept.key,'conflict',error.message);throw error;}
   },true);
  }

  async function recoverDeletedCopyV2784(id,email){
    const stamp=epoch,access=readAccessVersion,canRecover=()=>stamp===epoch&&access===readAccessVersion&&!pendingAccessTransitions&&allowed(email)&&session?.email===email&&session.canWrite;
    return serialCopy(id,async()=>{
      if(!canRecover())throw Error('Déverrouillez CDQ pour récupérer la copie.');
      let old=await get('copies',id);if(!canRecover())throw Error('Le compte a changé.');
      if(!old||old.email!==email||old.removed||!old.remoteDeletedV2784||!old.reportEngineV2754||!old.reportSnapshotV2754)throw Error('Les réponses locales de ce rapport sont introuvables.');
      if(inflight.has(id)||readers.has(id))throw Error('Fermez la copie avant de la récupérer.');
      let plan=old.recoveryPlanV2784;
      if(!plan){plan={localId:'local_'+crypto.randomUUID(),reportId:crypto.randomUUID(),requestId:crypto.randomUUID(),at:Date.now()};old={...old,recoveryPlanV2784:plan};await put('copies',old);if(!canRecover())throw Error('Le compte a changé.');}
      let copy=await get('copies',plan.localId);if(!canRecover())throw Error('Le compte a changé.');
      if(copy){if(copy.email!==email||copy.recoveredFromLocalIdV2784!==id)throw Error('Identité de récupération différente.');}
      else{
        const context=reportContextV2754(recoveryContextV2784(old.reportEngineV2754,plan.reportId));if(!context)throw Error('Le modèle de la copie ne peut pas être confirmé.');
        const name=recoveryNameV2784(old.name),snapshot=reportFieldsV2754(old.reportSnapshotV2754),payload=reportPayloadV2754(context,snapshot,plan.requestId,name);
        copy={...old,id:plan.localId,kind:undefined,createdAt:plan.at,name,creationName:name,autoReportName:false,driveId:'',filledDriveId:'',revision:'',syncedUploadId:'',uploadId:'fields_'+payload.requestId,readerRequestId:'recovery-'+plan.requestId,editVersion:0,status:'pending',error:'',initialValues:null,reportEngineV2754:context,reportSnapshotV2754:snapshot,reportPayloadV2754:payload,reportRevisionV2754:0,enginePdfV2754:null,engineAcceptedV2757:null,remoteDeletedV2784:false,recoveryPlanV2784:null,recoveredFromLocalIdV2784:id,offlineSelected:false,offlinePrepared:false};
        await put('copies',copy);if(!canRecover())throw Error('Le compte a changé.');rememberNames(copy);notifyLocalReportV2713(copy);
      }
      clearRetryV2740(id);resumeUserCopyV2967(copy,canRecover);await refresh();return copy;
    },true);
  }
  function recoveryActionV2784(row,c,email){
    if(!c.remoteDeletedV2784)return;
    button(row,'Récupérer en nouveau rapport',async()=>{
      if(!window.confirm('Créer un nouveau PDF dans le même dossier avec les réponses locales conservées ? Le rapport supprimé restera supprimé.'))return;
      await recoverDeletedCopyV2784(c.id,email);
    });
  }

  function notifyLocalReportV2713(c){if(session?.email===c?.email&&c?.kind!=='prepared'&&c?.kind!=='sheet'&&c?.readerRequestId&&!c.removed)send({type:'CDQ_LOCAL_REPORT_UPDATED_V2713',email:c.email,localId:c.id,driveId:c.driveId||'',...engineDataV2754(c),blob:c.blob,readerPreparedVersion:c.readerPreparedVersion,equipmentSignature:c.equipmentSignature,name:c.name,clientId:c.destination.clientId,folderId:c.destination.folderId,ancestorIds:c.destination.ancestorIds||[],uploadId:c.uploadId,editVersion:c.editVersion||0,error:String(c.error||'').slice(0,350),taskCancellationV2933:taskCancellationInfoV2933(c),pending:!c.driveId||c.uploadId!==c.syncedUploadId});}
  async function notifySnapshotV2714(){const current=session,stamp=epoch;if(!current)return;const localIds=await sessionStorage.projectCopies(c=>c.email===current.email&&localReportVisibleV2714(c)?c.id:null);if(stamp!==epoch||session!==current)return;send({type:'CDQ_LOCAL_REPORT_SNAPSHOT_V2714',email:current.email,localIds});}
  async function retireCopyV2714(c,reason){
    const current=session,stamp=epoch;if(!current?.canWrite||c.email!==current.email)throw Error('Retrait non autorisé.');
    const archived={...retiredLocalReportV2714(c,reason),taskCancellationV2933:null,...(c.reportEngineV2754&&['user','deleted'].includes(reason)?{engineDeletionV2754:true,engineDeleteConfirmedV2754:false}:{})};await put('copies',archived);
    if(stamp!==epoch||session!==current)return;
    cancelFencesV2933.delete(c.id);clearRetryV2740(c.id);
    sentJobsV2740.delete(c.id);
    const job=inflight.get(c.id);if(job){clearTimeout(job.timer);inflight.delete(c.id);}
    notifyRetiredV2749(archived);
    if(archived.engineDeletionV2754)queueMicrotask(()=>sync(false,c.id).catch(()=>{}));
  }
  function notifyRetiredV2749(c){if(!c.autoRetiredBatchV186&&session?.email===c.email&&c.removed&&c.retiredAt)send({type:'CDQ_LOCAL_REPORT_RETIRED_V2714',...reportIdentityV2749(c),driveId:c.filledDriveId||c.driveId||'',retirementReason:c.retirementReason});}
  function notifyDocument(c,scanV3025=false){
    const untouchedV3025=scanV3025===true&&c?.kind==='prepared'&&c.status==='synced'&&
      c.editVersion===0&&c.driveId&&c.destination?.clientId&&c.revision&&
      !c.uploadId&&!c.syncedUploadId&&!c.readerRequestId&&!c.taskCancellationV2933&&
      !c.reportEngineV2754&&!c.reportSnapshotV2754&&!c.error&&!c.removed&&!c.remoteDeletedV2784;
    if(resumptionIdentityV2933(c)?.pending)notifyResumptionV2933(c);notifyLocalReportV2713(c);if(session?.email===c?.email&&c?.driveId&&!c.removed)send({type:'CDQ_OFFLINE_DOCUMENT_UPDATED',untouchedV3025:untouchedV3025===true,email:c.email,fileId:c.driveId,localId:c.kind?'':c.id,sourceId:c.kind?c.driveId:'cdq-local-'+c.id,...engineDataV2754(c),blob:c.blob,readerPreparedVersion:c.readerPreparedVersion,equipmentSignature:c.equipmentSignature,revision:c.revision,name:c.name,clientId:c.destination.clientId,clientName:c.destination.name,editVersion:c.editVersion||0,uploadId:c.uploadId,folderId:c.destination.folderId,ancestorIds:c.destination.ancestorIds||[],autoReportName:c.autoReportName===true,offlineSelected:c.kind==='prepared',error:String(c.error||'').slice(0,350),taskCancellationV2933:taskCancellationInfoV2933(c),pending:c.uploadId!==c.syncedUploadId});}
  function button(parent,label,fn) {
    const b=document.createElement('button');b.type='button';b.textContent=label;
    b.style.cssText='padding:12px 16px;margin:6px 8px 6px 0;border:1px solid #7896a5;border-radius:9px;background:#193545;color:white;font:inherit';
    b.onclick=async()=>{b.disabled=true;try{await fn();}catch(e){status.textContent=e.message||String(e);}finally{b.disabled=false;}};parent.append(b);return b;
  }
  function text(parent,value){const p=document.createElement('p');p.textContent=value;parent.append(p);}
  async function loadTemplate(email,key,options={}) {
    // Blank templates are packaged; account documents still belong to private storage.
    const canonical=Object.prototype.hasOwnProperty.call(REPORT_NAMES,key)?key:engineFamilyAliasV2754[key]||key;
    const template=await bundledTemplate(canonical,options);return canonical===key?template:{...template,modeleId:key};
  }

  function requestModel(key){
    if(!session||!known(key)||requested.has(session.email+':'+key))return;
    requested.add(session.email+':'+key);send({type:'CDQ_OFFLINE_PREPARE',modeleId:key});
  }
  let refreshSequenceV2790=0,panelFingerprintV2790='',panelOwnerV2790='';
  const visibleContentV2790=content;
  async function refresh() {
    const sequence=++refreshSequenceV2790,stamp=epoch,access=readAccessVersion,p=session;
    const stale=()=>stamp!==epoch||sequence!==refreshSequenceV2790||access!==readAccessVersion||p!==session;
    launch.hidden=true;
    launch.style.display='none';
    close.hidden=false;
    if(!p||!allowed(p.email)){
      profile=null; visibleContentV2790.replaceChildren();panelFingerprintV2790='';panelOwnerV2790='';
      panel.hidden=true;return;
    }
    profile=p;
    if(panel.hidden)return;
    if(panelOwnerV2790!==p.email){visibleContentV2790.replaceChildren();panelFingerprintV2790='';panelOwnerV2790=p.email;}
    const email=p.email;
    const [allCopies,draftsV2816]=await Promise.all([all('copies'),journalV2816.list(email)]);
    const copies=allCopies.filter(c=>c.email===email&&!c.removed).sort((a,b)=>b.createdAt-a.createdAt);
    const archived=allCopies.filter(c=>c.email===email&&c.retiredAt&&c.blob);
    if(stale()||!allowed(email))return;
    // Compare display/handler inputs without serializing PDF blobs or base64.
    const describe=c=>[c.id,c.name,c.kind,c.status,c.createdAt,c.editVersion,c.uploadId,c.syncedUploadId,c.confirmed,c.driveId,c.revision,c.error,c.remoteDeletedV2784,c.readerPreparedVersion,c.destination,c.retiredAt,c.engineDeleteConfirmedV2754,c.cancelledDeleteConfirmed,c.taskCancellationV2933];
    const fingerprint=JSON.stringify([stamp,email,p.canWrite,session?.canWrite,session?.protocol,navigator.onLine,copies.map(describe),archived.map(describe),draftsV2816.map(d=>[d.key,d.state,d.message])]);
    if(fingerprint===panelFingerprintV2790)return;
    const openSections=new Set([...visibleContentV2790.querySelectorAll('section[aria-label]')].filter(el=>!el.hidden).map(el=>el.getAttribute('aria-label')));
    const content=document.createDocumentFragment();
    status.textContent='Copies conservées sur cet appareil · la confirmation Drive est indiquée dans la liste des fichiers.';
    text(content,'Ouvrez vos PDF et créez vos rapports depuis la liste habituelle et Nouveau rapport, même sans réseau. Cette page conserve les copies à récupérer et les erreurs à vérifier.');
    if(draftsV2816.length){
     const group=document.createElement('section');group.setAttribute('aria-label','Modifications à vérifier');content.append(group);const title=document.createElement('h3');title.textContent='Modifications à vérifier';group.append(title);
     text(group,'Ces copies sont conservées sur cet appareil. Leur présence ne confirme pas un enregistrement dans Drive.');
     for(const draft of draftsV2816){const record=draft.record;if(!record)continue;const row=document.createElement('div');group.append(row);text(row,record.name+' — '+new Date(draft.at).toLocaleString('fr-CA'));if(draft.message)text(row,draft.message);
      const checked=()=>{if(stamp!==epoch||access!==readAccessVersion||!allowed(email)||record.account!==email)throw Error('Déverrouillez le compte de cette copie.');};
      const recovery={id:draft.key,email,reportEngineV2754:record.context,reportPayloadV2754:record.payload,reportSnapshotV2754:record.fields,uploadId:'fields_'+record.payload.requestId,name:record.name};
      button(row,'Voir mes réponses',async()=>{checked();let blob;try{blob=await recoveryCopyPdfV2792(recovery,email);}catch(error){if(error.code!=='RECOVERY_READER_REQUIRED')throw error;const template=await loadPinnedReportTemplateV2788(record.context.template,{family:record.context.family,checkCurrent:checked});if(!template?.blob||template.sha256!==record.context.template.sha256)throw Error('Le modèle exact de ce rapport doit être disponible pour revoir ses réponses.');blob=template.blob;}checked();return openPdf({blob,name:record.name,fileId:'draft-'+draft.key,readOnly:true,reportEngineV2754:record.context,reportSnapshotV2754:record.fields});});
      button(row,'Télécharger ma copie',async()=>{checked();const blob=await recoveryCopyPdfV2792(recovery,email);checked();return download(blob,record.name);});
     }
    }
    const sheets=copies.filter(c=>c.kind==='sheet').sort((a,b)=>a.destination.name.localeCompare(b.destination.name,'fr'));
    if(sheets.length){
      text(content,'Classeurs CDQ sélectionnés');
      text(content,'Raccourcis vers CDQ Drive. Une connexion est requise pour ouvrir un original.');
      let company='';for(const c of sheets){
        if(company!==c.destination.name){company=c.destination.name;const h=document.createElement('h3');h.textContent=company;content.append(h);}
        const row=document.createElement('div');content.append(row);
        text(row,c.name);
        button(row,'Ouvrir dans CDQ Drive',()=>{if(stamp!==epoch||!allowed(email))throw Error('Déverrouillez CDQ.');return openSheetFile({id:c.driveId,email:c.account||'',readOnly:!p.canWrite});});
        button(row,'Retirer de cette liste',()=>serial(async()=>{
          if(stamp!==epoch||!allowed(email))throw Error('Déverrouillez CDQ.');
          if(!window.confirm('Retirer le raccourci de CDQ ?'))return;
          await put('copies',{...c,removed:true});await refresh();
        }));
      }
    }
    const prepared=copies.filter(c=>c.kind==='prepared'&&!taskCancellationInfoV2933(c)).sort((a,b)=>a.destination.name.localeCompare(b.destination.name,'fr'));
    if(prepared.length){
      text(content,prepared.length+' PDF préparés hors ligne');let company='';
      for(const c of prepared){
        if(company!==c.destination.name){company=c.destination.name;const h=document.createElement('h3');h.textContent=company;content.append(h);}
        const row=document.createElement('div');content.append(row);text(row,'● '+c.name+(c.uploadId!==c.syncedUploadId?' — modifications en attente':''));
        if(c.error)text(row,c.error);if(p.canWrite)recoveryActionV2784(row,c,email);
        if(!session)button(row,'Ouvrir la copie',()=>{if(stamp!==epoch||!allowed(email))throw Error('Déverrouillez CDQ.');return openPdf({...engineReaderV2754(c,c.email),blob:c.blob,readerPreparedVersion:c.readerPreparedVersion,name:c.name,fileId:c.driveId,readOnly:!p.canWrite,onSave:p.canWrite?(blob,id,name,provenance)=>saveCopy(c.id,email,blob,id,provenance):null});});
        button(row,'Retirer du mode hors ligne',()=>serialCopy(c.id,async()=>{
          if(stamp!==epoch||!allowed(email))throw Error('Déverrouillez CDQ.');
          const latest=await get('copies',c.id);if(inflight.has(c.id)||readers.has(c.id))throw Error('Fermez ce document et terminez sa synchronisation avant de le retirer.');
          await put('copies',localOnlyRetirementV2755(latest,email));
          if(session?.email===email)send({type:'CDQ_OFFLINE_DOCUMENT_REMOVED',fileId:c.driveId,email});await refresh();
        }));
      }
    }
    if(session && session.protocol<38)text(content,'La synchronisation des PDF remplis exige le serveur avec protocole 38. En attendant, vos réponses restent conservées sur cet appareil.');
    if(session?.canWrite)button(content,'Réessayer la synchronisation',()=>serial(()=>{resetRetriesV2740();wakeVisibleQueueV2967(session?.email);return sync();}));
    if(archived.length){
      const section=document.createElement('section');section.hidden=true;section.setAttribute('aria-label','Rapports retirés récupérables');
      const recover=button(content,'Récupérer un rapport retiré',()=>{
        if(stamp!==epoch||!allowed(email))throw Error('Déverrouillez CDQ.');
        section.replaceChildren();section.hidden=!section.hidden;recover.setAttribute('aria-expanded',String(!section.hidden));
        if(section.hidden)return;
        text(section,'Copies retirées de l’attente');
        for(const c of archived){const row=document.createElement('div');section.append(row);text(row,c.name);button(row,'Télécharger la copie',async()=>{
          const read=async()=>{const latest=await get('copies',c.id);if(stamp!==epoch||!allowed(email)||latest?.email!==email||!latest.retiredAt)throw Error('Cette copie n’est plus disponible.');return latest;};
          await downloadRecoveryCopyV2792({read,download,owner:email,isCurrent:()=>stamp===epoch&&allowed(email)});
        });}
      });recover.setAttribute('aria-expanded','false');content.append(section);if(openSections.has(section.getAttribute('aria-label')))recover.click();
    }
    const pendingCopiesV2760=copies.filter(c=>c.kind!=='prepared'&&c.kind!=='sheet'&&!taskCancellationInfoV2933(c)&&!confirmedLocalCopyV2755(c));
    const cancelledCopiesV2933=copies.filter(c=>taskCancellationInfoV2933(c));
    if(cancelledCopiesV2933.length){
      const group=document.createElement('section');group.setAttribute('aria-label','Envois annulés');content.append(group);text(group,'Envois annulés — copies conservées');
      for(const c of cancelledCopiesV2933){const row=document.createElement('div');group.append(row);text(row,c.name+' — '+c.destination.name);text(row,c.taskCancellationV2933.state==='arret_demande'?'Arrêt demandé. La requête déjà engagée peut encore terminer.':c.taskCancellationV2933.remoteOutcome==='confirmed'?'Envoi reçu dans Drive avant l’arrêt; copie locale conservée.':'Relances arrêtées. Copie conservée sur cet appareil.');
        const read=async()=>{const latest=await get('copies',c.id);if(stamp!==epoch||!allowed(email)||latest?.email!==email||latest.removed)throw Error('Cette copie n’est plus disponible.');return latest;};
        button(row,'Ouvrir la copie',async()=>{const latest=await read();return openPdf({...engineReaderV2754(latest,email),blob:latest.blob,readerPreparedVersion:latest.readerPreparedVersion,name:latest.name,fileId:latest.id,readOnly:true});});
        button(row,'Télécharger la copie',()=>downloadRecoveryCopyV2792({read,download,owner:email,isCurrent:()=>stamp===epoch&&allowed(email)}));
        if(session?.canWrite&&c.taskCancellationV2933.state==='annule')button(row,'Reprendre cet envoi',async()=>{if(!window.confirm('Reprendre la synchronisation de cette copie avec la même demande ?'))return;await resumeCancelledTaskV2933(c.id,email);});
      }
    }
    for(const [draft,label] of [[false,'Rapports en attente d’envoi'],[true,'Brouillons locaux']]){
      const group=pendingCopiesV2760.filter(copy=>unsubmittedReport(copy)===draft);
      if(!group.length)continue;
      const section=document.createElement('section');section.hidden=true;section.setAttribute('aria-label',label);
      const pendingButton=button(content,label+' ('+group.length+')',()=>{
        if(stamp!==epoch||!allowed(email))throw Error('Déverrouillez CDQ.');
        section.replaceChildren();section.hidden=!section.hidden;pendingButton.setAttribute('aria-expanded',String(!section.hidden));
        if(section.hidden)return;
        text(section,label);
        for(const c of group){
          const row=document.createElement('div');row.style.cssText='border-top:1px solid #385360;padding-top:10px;margin-top:18px';section.append(row);
          text(row,c.name);text(row,c.destination.name+' — '+(draft?'brouillon local':c.remoteDeletedV2784?'copie locale conservée':'envoi en attente'));if(c.error)text(row,c.error);if(p.canWrite)recoveryActionV2784(row,c,email);
          const currentCopy=async()=>{const latest=await get('copies',c.id);if(stamp!==epoch||!allowed(email)||latest?.email!==email||latest.removed)throw Error('Cette copie n’est plus disponible.');return latest;};
          button(row,'Ouvrir la copie',async()=>{const latest=await currentCopy();return openPdf({...engineReaderV2754(latest,email),localDraft3092:unsubmittedReport(latest),blob:latest.blob,readerPreparedVersion:latest.readerPreparedVersion,initialValues:latest.initialValues||null,name:latest.name,fileId:latest.id,modeleId:latest.modeleId,autoReportName:latest.autoReportName===true,readOnly:!p.canWrite,
            onDiscard:unsubmittedReport(latest)?discardFor(latest,email,()=>stamp===epoch&&session?.email===email&&session?.canWrite):undefined,
            onSave:p.canWrite?(blob,requestId,name,provenance)=>saveCopy(latest.id,email,blob,requestId,provenance):null});});
          button(row,'Télécharger la copie',()=>downloadRecoveryCopyV2792({read:currentCopy,download,owner:email,isCurrent:()=>stamp===epoch&&allowed(email)}));
        }
      });pendingButton.setAttribute('aria-expanded','false');content.append(section);if(openSections.has(section.getAttribute('aria-label')))pendingButton.click();
    }
    // All asynchronous reads finished before replacing the visible tree.
    visibleContentV2790.replaceChildren(content);panelFingerprintV2790=fingerprint;panelOwnerV2790=email;
  }
  async function saveCopy(id,email,blob,readerRequestId,provenance={}) {
    const stamp=epoch,accessVersion=readAccessVersion;
    const canSave=()=>stamp===epoch&&accessVersion===readAccessVersion&&!pendingAccessTransitions&&allowed(email)&&profile?.canWrite&&(!session||session.email===email&&session.canWrite);
    await verifyPdf(blob);
    return serialCopy(id,async()=>{
      if(!canSave())throw new Error('Déverrouillez CDQ pour enregistrer.');
      const c=await get('copies',id);if(!c||c.removed||c.email!==email)throw new Error('Copie locale retirée ou introuvable.');
      let saved=c;
      // Repeated reader requests are idempotent. Resolve only after IndexedDB commits.
      if(c.readerRequestId!==readerRequestId){
        // The reader's repaired bytes already carry their exact name, equipment
        // and conformity. A background list scan must not delay this local ACK.
        const samePass=provenance.pdfSaveInfoV2753?validatedPdfSaveInfoV2753(provenance.pdfSaveInfoV2753):null;
        const worker=samePass?null:pdfWorkV2729(),inspection=samePass||(worker?await worker.inspect(blob):null);
        const reportName=inspection?inspection.name||c.name:await nameFromReport(blob,c.name);
        if(!canSave())throw Error('Le compte a changé.');
        const updated={...c,openedAsDraft:false,openDraftOrigin:null,equipmentSignature:inspection?.equipment,readerPreparedVersion:provenance.readerPreparedVersion===2730?2730:undefined,initialValues:null,autoReportName:c.autoReportName||reportName!==c.name,blob,name:reportName,readerRequestId,editVersion:(c.editVersion||0)+1,uploadId:'pdf_'+crypto.randomUUID(),status:'pending',error:c.remoteDeletedV2784?DELETED_REPORT_MESSAGE_V2784:''};
        await put('copies',updated);saved=updated;if(canSave()&&!await confirmedDeletionV2749(updated)){clearRetryV2740(id);rememberNames(updated);reportProgressV2749(updated,'saving-local','Rapport enregistré sur cet appareil.');notifyDocument(updated);}
      }
      resumeUserCopyV2967(saved,canSave);refresh().catch(()=>{});return {queued:true};
    },true);
  }
  async function reconcilePendingCount(current,valid){
    const generation=pendingGenerationV2954;
    const rows=await sessionStorage.projectCopies(c=>c.email===current.email&&pendingCopyWork(c)?c.id:null);
    if(!valid())return;
    if(generation===pendingGenerationV2954){
      pendingWork.clear();
      for(const id of rows)pendingWork.set(id,true);
    }
    send({type:'CDQ_DRIVE_PENDING_V2746',email:current.email,count:pendingWork.size});
  }
  async function resumePendingReports(current,stamp,completedId=''){
    // Snapshot identifiers only. Re-read each copy under the current account.
    for(const id of [...pendingWork.keys()]){
      if(session!==current||epoch!==stamp||!current.canWrite)return;
      retryDeadlinesV2967.expire(id);
      if(id===completedId||readers.get(id)?.opening||(inflight.has(id)&&!expiredDeletion3077(inflight.get(id)))||retryTimersV2740.has(id)||pausedSyncV2740.has(id))continue;
      await sync(false,id);
    }
  }
  // Un renouvellement de droits du même compte remplace l'objet session.
  // Son ancien minuteur ne doit pas bloquer la lecture du reçu après suspension.
  function releaseExpiredReport3073(copy){
    const job=inflight.get(copy?.id);
    if(!job||job.type!=='CDQ_REPORT_ENGINE_SAVE_V2754'||job.epoch!==epoch||job.owner3073!==session?.email||
       copy.email!==session.email||job.uploadId!==copy.uploadId||!(job.due3073<=Date.now())||
       (!acceptedPublication3065(copy)&&!lostReceipt3073(copy))||cancelledV2933(copy))return false;
    clearTimeout(job.timer);inflight.delete(copy.id);
    if(lostReceipt3073(copy)){
      pausedSyncV2740.add(copy.id);blockedSyncV2819.add(copy.id);
      status.textContent='Réception du rapport à vérifier. Utilisez Vérifier le reçu PDF dans les tâches.';
    }
    return true;
  }
  // Après suspension, un changement de droits du même compte peut rendre
  // caduc le minuteur d'origine. Seule la même suppression peut reprendre.
  function expiredDeletion3077(job){
    return job?.type==='CDQ_REPORT_ENGINE_DELETE_V2754'&&job.epoch===epoch&&
      job.owner3077===session?.email&&job.due3077<=Date.now();
  }
  function deletionKey3077(copy){
    const r=copy?.reportEngineV2754;
    return JSON.stringify([copy?.id,copy?.email,r?.reportId,r?.clientId,r?.destinationId,r?.fileId,r?.baseRevision,r?.expectedDriveRevision]);
  }
  async function sync(initializingSession=false,targetId='',receiptUpload3065='',missing3073=false) {
    const current=session,stamp=epoch,accessVersion=readAccessVersion;
    const currentSync=()=>stamp===epoch&&session===current&&accessVersion===readAccessVersion&&(!pendingAccessTransitions||initializingSession&&pendingAccessTransitions===1)&&current?.canWrite;
    if(navigator.onLine===false||!currentSync())return;
    try{if(window.BalanceCDQBackgroundV2746?.isQueueOwner?.(current.email)===false)return;}catch{return;}
    // A complete draft is already durable. Scanning and detaching every other
    // pending PDF must not compete with this reader's first canvas and fields.
    if(!targetId&&[...readers.values()].some(reader=>reader.opening&&reader.epoch===stamp&&reader.email===current.email&&reader.accessVersion===accessVersion))return resumePendingReports(current,stamp);
    const copies=targetId?[await get('copies',targetId)]:sessionStorage.copyEntries();
    if(!currentSync())return;
    for await(let c of copies){
      try {
      if(c?.email===current.email&&inflight.has(c.id))releaseExpiredReport3073(c);
      if(receiptUpload3065&&(c?.uploadId!==receiptUpload3065||!(missing3073?lostReceipt3073(c):acceptedPublication3065(c))))continue;
      if(!currentSync())return;
      if(!c)continue;
      if(c.email===current.email)retryDeadlinesV2967.expire(c.id);
      if(c.email===current.email)copyIdentities.set(c.id,c.driveId||c.filledDriveId||('cdq-local-'+c.id));
      if(cancelledV2933(c))continue;
      if(unsubmittedReport(c))continue;
      if(c.removed&&c.engineDeletionV2754&&!c.engineDeleteConfirmedV2754&&c.email===current.email){
        const previous=inflight.get(c.id);
        if(previous){
          if(!expiredDeletion3077(previous))continue;
          // Relire la copie et son accusé avant de reprendre le même journal.
          const latest=await get('copies',c.id);
          if(!currentSync())return;
          if(inflight.get(c.id)!==previous||!latest?.removed||!latest.engineDeletionV2754||
             latest.engineDeleteConfirmedV2754||latest.email!==current.email||cancelledV2933(latest)||
             deletionKey3077(latest)!==previous.key3077)continue;
          c=latest;
        }
        if(!currentSync()||retryTimersV2740.has(c.id))continue;
        const message=nextSync(c,current.protocol);
        if(message?.type!=='CDQ_REPORT_ENGINE_DELETE_V2754'||previous&&message.uploadId!==previous.uploadId)continue;
        try{if(window.BalanceCDQBackgroundV2746?.isQueueOwner?.(current.email)===false)return;}catch{return;}
        if(previous)clearTimeout(previous.timer);
        const job={type:message.type,uploadId:message.uploadId,epoch:stamp,owner3077:current.email,
          key3077:deletionKey3077(c),due3077:Date.now()+70000};
        inflight.set(c.id,job);
        const retry=()=>{
          if(inflight.get(c.id)!==job||epoch!==stamp||session?.email!==job.owner3077)return;
          job.due3077=0;
          // sync contrôle la session actuelle, les droits, le réseau et la file.
          sync(false,c.id).catch(()=>{});
        };
        job.timer=setTimeout(retry,70000);try{send({...message,email:current.email});}catch{clearTimeout(job.timer);inflight.delete(c.id);}
        continue;
      }
      if((c.removed&&!c.cancelledDriveId)||c.email!==current.email||inflight.has(c.id)||retryTimersV2740.has(c.id)||pausedSyncV2740.has(c.id)||readers.get(c.id)?.opening&&readers.get(c.id)?.accessVersion===accessVersion)continue;
      // A newly opened report is durable already. Its first explicit save
      // supplies final bytes; sending a blank copy now would race that save
      // through a second begin/PUT/finalize sequence. This hold lives only in
      // the active reader map: closing or reloading resumes the draft normally.
      const activeDraftReader=readers.get(c.id);
      if(!c.driveId&&!c.readerRequestId&&activeDraftReader?.epoch===stamp&&activeDraftReader.email===current.email&&activeDraftReader.accessVersion===accessVersion)continue;
      if(!c.reportEngineV2754&&c.initialValues&&Object.keys(c.initialValues).length){
        // Materialize only after the unsaved visible reader has closed. An interrupted
        // draft restarts this work from its persisted identity on the next run.
        if(!identityDownloads.has(c.id)){
          const id=c.id,identity=JSON.stringify(c.initialValues),version=c.editVersion||0;
          const job=(async()=>{
            // Only CREATE sidecars reach this guarded canonical-template path.
            // Match original CREATE prefill (including static province Qc).
            const blob=await fillInFrame(c.initialValues,{blob:c.blob,strict:false});
            if(!currentSync())return false;
            return serialCopy(id,async()=>{
              const latest=await get('copies',id);
              if(!currentSync()||!latest||latest.removed||latest.email!==current.email||latest.readerRequestId||(latest.editVersion||0)!==version||JSON.stringify(latest.initialValues)!==identity)return false;
              const updated={...latest,blob,initialValues:null,uploadId:'pdf_'+crypto.randomUUID(),editVersion:version+1,status:'pending',error:''};
              await put('copies',updated);if(currentSync())notifyDocument(updated);return true;
            },true);
          })();
          identityDownloads.set(id,job);
          job.then(()=>{if(identityDownloads.get(id)===job)identityDownloads.delete(id);if(stamp===epoch&&session===current)sync(false,id).catch(()=>{});},error=>{if(identityDownloads.get(id)===job)identityDownloads.delete(id);if(stamp===epoch&&session===current)status.textContent=error.message||String(error);});
        }
        if(c.driveId)continue;
      }
      if(!c.removed&&!c.driveId&&c.bundled&&current.protocol<38&&!validPdf(c.templateBlob)&&c.creationAsset){
        if(!creationDownloads.has(c.id)){
         const id=c.id,job=(async()=>{try{
          const blob=await bundledCreationTemplate(c.creationAsset);
          if(!currentSync())return;
          const updated=await serialCopy(id,async()=>{
            const latest=await get('copies',id);
            if(!currentSync()||!latest||latest.email!==current.email||latest.removed)return null;
            if(latest.driveId||validPdf(latest.templateBlob))return latest;
            const updated={...latest,templateBlob:blob,error:''};await put('copies',updated);return updated;
          },true);
          return !!updated&&currentSync();
        }catch(error){
          if(!currentSync())return;
          await serialCopy(id,async()=>{const latest=await get('copies',id);if(currentSync()&&latest&&latest.email===current.email&&!latest.driveId)await put('copies',{...latest,error:error.message||String(error)});},true);
          refresh().catch(()=>{});return false;
         }})();creationDownloads.set(id,job);
         job.then(ok=>{if(creationDownloads.get(id)===job)creationDownloads.delete(id);if(ok)sync(false,id).catch(()=>{});}).catch(()=>{if(creationDownloads.get(id)===job)creationDownloads.delete(id);});
        }
        continue;
      }
      if(c.uploadId&&c.uploadId!==c.syncedUploadId&&!/^[a-zA-Z0-9_-]{8,100}$/.test(c.uploadId)){c={...c,uploadId:'pdf_'+crypto.randomUUID()};await put('copies',c);if(!currentSync())return;}
      if(inflight.has(c.id)||retryTimersV2740.has(c.id)||pausedSyncV2740.has(c.id)||readers.get(c.id)?.opening&&readers.get(c.id)?.accessVersion===accessVersion)continue;
      c=await get('copies',c.id);if(!currentSync())return;
      if(!c||cancelledV2933(c)||(c.removed&&!c.cancelledDriveId)||inflight.has(c.id)||retryTimersV2740.has(c.id)||pausedSyncV2740.has(c.id))continue;
      const tombstone=await confirmedDeletionV2749(c);
      if(!currentSync())return;
      if(tombstone&&!c.removed){await retireCopyV2714(c,'deleted');continue;}
      c=await get('copies',c.id);if(!currentSync())return;if(!c||cancelledV2933(c)||(c.removed&&!c.cancelledDriveId)||inflight.has(c.id)||retryTimersV2740.has(c.id)||pausedSyncV2740.has(c.id))continue;
      if(!c.reportEngineV2754&&!c.removed&&!c.driveId&&c.bundled&&current.protocol>=38&&!c.initialValues&&!c.creationTransferV2751){
        c=await serialCopy(c.id,async()=>{const latest=await get('copies',c.id);if(!currentSync()||!latest||latest.removed||latest.driveId||latest.initialValues)return latest;if(latest.creationTransferV2751)return latest;
          const bytes=await latest.blob.arrayBuffer();if(!currentSync())return latest;const updated={...latest,creationTransferV2751:{pdfBytesV2664:bytes,name:latest.name,uploadId:latest.uploadId||''}};await put('copies',updated);return updated;},true);if(!currentSync()||!c||c.removed)continue;
      }
      // Another targeted resume (for example save followed by close) can win
      // while creation bytes are being frozen through the per-copy queue.
      if(!currentSync()||cancelledV2933(c)||inflight.has(c.id)||retryTimersV2740.has(c.id)||pausedSyncV2740.has(c.id))continue;
      const message=missing3073?receiptRead3073(c):nextSync(c,current.protocol);if(!message)continue;
      if(receiptUpload3065&&(!message.statusOnlyV2757||message.uploadId!==receiptUpload3065))continue;
      if(message.statusOnlyV2757&&(c.error||retryCountsV2740.get(c.id)))message.receiptProbe3065=true;
      if(message.type==='CDQ_REPORT_ENGINE_SAVE_V2754'&&!message.statusOnlyV2757){
       message.firstSend3072=!!(message.payload.preparedPdfV2759&&!message.ancestorRecoveryV20261103&&
         c.draftKeyV2816&&c.sendStartedRequestIdV2816!==message.payload.requestId);
       const marked=message.ancestorRecoveryV20261103?c:{...c,sendStartedRequestIdV2816:c.reportPayloadV2754.requestId};if(marked!==c)await put('copies',marked);c=marked;
       if((c.draftKeyV2816||message.ancestorRecoveryV20261103)&&!await journalV2816.bindWire({key:c.email+'|'+c.reportEngineV2754.reportId,payload:message.payload,stagePrepared3072:message.firstSend3072}))throw Object.assign(Error('La sauvegarde a changé après son premier envoi. Ses réponses restent conservées.'),{code:'IDEMPOTENCY_LOCAL_CONFLICT'});
       if(!currentSync())return;
      }
      // Journal/storage awaits above can overlap another reconnect. Reserve
      // this flight only if no other resume won while our durable write ran.
      if(!currentSync()||cancelledV2933(c)||inflight.has(c.id)||retryTimersV2740.has(c.id)||pausedSyncV2740.has(c.id))continue;
      try{if(window.BalanceCDQBackgroundV2746?.isQueueOwner?.(current.email)===false)return;}catch{return;}
      const job={type:message.type,uploadId:message.uploadId||'',driveId:message.driveId||'',clientId:c.destination?.clientId,epoch:stamp,
        owner3073:current.email,due3073:Date.now()+70000};inflight.set(c.id,job);sentJobsV2740.set(c.id,job);
      job.timer=setTimeout(()=>{
        if(inflight.get(c.id)!==job)return;
        if(job.type==='CDQ_REPORT_ENGINE_SAVE_V2754'&&(session!==current||missing3073)){
          serialCopy(c.id,async()=>{
            const latest=await get('copies',c.id);
            if(inflight.get(c.id)!==job||!releaseExpiredReport3073(latest))return;
            if(acceptedPublication3065(latest))sync(false,c.id,job.uploadId).catch(()=>{});
            else refresh().catch(()=>{});
          },true).catch(()=>{});
          return;
        }
        const reason='Aucune confirmation Drive reçue. Rapport conservé sur cet appareil.';
        // The timeout joins the same copy queue as reader saves and receipts.
        // It must not write an older snapshot over newer durable PDF answers.
        serialCopy(c.id,async()=>{
          if(epoch!==stamp||session!==current||inflight.get(c.id)!==job)return;
          const latest=await get('copies',c.id);
          if(epoch!==stamp||session!==current||inflight.get(c.id)!==job)return;
          inflight.delete(c.id);
          if(taskCancellationInfoV2933(latest)){await finishCancellationV2933(latest,'unconfirmed');refresh().catch(()=>{});return;}
          if(!latest||latest.removed||latest.email!==current.email||job.uploadId&&latest.syncedUploadId===job.uploadId||await confirmedDeletionV2749(latest)||epoch!==stamp||session!==current)return;
          if(job.uploadId&&job.uploadId!==latest.uploadId&&!latest.unresolvedAncestorV20261103){clearRetryV2740(c.id);sync(false,c.id).catch(()=>{});return;}
          status.textContent=reason;
          const updated={...latest,status:'pending',error:reason};await put('copies',updated);
          if(epoch!==stamp||session!==current)return;
          notifyDocument(updated);refresh().catch(()=>{});retrySyncV2740(c.id,stamp,current.email,reason,job.uploadId,acceptedPublication3065(updated)?'receipt':false);
        },true).catch(()=>{});
      },70000);
      try{if(c.error)notifyDocument({...c,error:''});if(!(retryCountsV2740.get(c.id)||0))reportProgressV2749(c,'sending','Envoi du rapport vers Drive…');send({...message,email:current.email});}catch(e){
        clearTimeout(job.timer);inflight.delete(c.id);
        const reason=e?.message||String(e);
        status.textContent='Envoi Drive interrompu : '+reason;
        serialCopy(c.id,async()=>{
          const latest=await get('copies',c.id);if(taskCancellationInfoV2933(latest)){await finishCancellationV2933(latest,'unconfirmed');return;}if(!currentSync()||!latest||latest.removed||latest.email!==current.email||job.uploadId&&latest.syncedUploadId===job.uploadId||await confirmedDeletionV2749(latest)||!currentSync())return;
          if(job.uploadId&&job.uploadId!==latest.uploadId&&!latest.unresolvedAncestorV20261103)return;
          const updated={...latest,status:'pending',error:reason};await put('copies',updated);
          if(currentSync()){notifyDocument(updated);retrySyncV2740(c.id,stamp,current.email,reason,job.uploadId,acceptedPublication3065(updated)?'receipt':false);}
        },true).catch(()=>{});
      }
      } catch(error) {
        if(!currentSync())return;
        if(!c?.id||c.email!==current.email||targetId)throw error;
        const id=c.id, upload=c.uploadId||'';
        if(inflight.has(id)||cancelledV2933(c))continue;
        const reason=String(error?.message||'Enregistrement local à vérifier').slice(0,180);
        await reportSyncFailureV2740(id,reason,upload).catch(()=>{});
        if(!currentSync())return;
        if(retryableOfflineFailureV2792(error))retrySyncV2740(id,stamp,current.email,reason,upload);
      }
    }
    if(!targetId&&currentSync()){
      // Other WebViews may retire a record. Reconcile the count only from a current
      // read. Targeted puts still update the count between scans.
      await reconcilePendingCount(current,currentSync);
    }
  }
  async function advanceDescendantV2816(copy,data){
   const requestId=String(data.uploadId||'').replace(/^fields_/,'');
   if(!data.ok||data.reportId!==copy.reportEngineV2754?.reportId||data.clientId&&data.clientId!==copy.destination?.clientId||!copy.parentRequestsV2816?.includes(requestId)||copy.sendStartedRequestIdV2816===copy.reportPayloadV2754?.requestId||data.reportRevision!==copy.reportPayloadV2754?.baseRevision+1)return false;
   const context={...copy.reportEngineV2754,baseRevision:data.reportRevision,fileId:data.pdf?.fileId||data.id||copy.reportEngineV2754.fileId,...(data.pdf?.driveRevision?{expectedDriveRevision:data.pdf.driveRevision}:{})};
   const updated={...copy,reportEngineV2754:context,reportRevisionV2754:data.reportRevision,driveId:context.fileId||copy.driveId,lineageReceiptV2816:requestId,unresolvedAncestorV20261103:null,reportPayloadV2754:{...copy.reportPayloadV2754,baseRevision:context.baseRevision,fileId:context.fileId,...(context.expectedDriveRevision?{expectedDriveRevision:context.expectedDriveRevision}:{})}};
   await put('copies',updated);return true;
  }
  async function handleNow(data,stamp,readStamp=null) {
    if(stamp!==epoch||!validReadStamp(readStamp))return;
    if(data.type==='CDQ_OFFLINE_SHOW_LOCAL'){await refresh();return;}
    if(data.type==='CDQ_OFFLINE_SESSION'){
      if(typeof data.email!=='string'||!data.email||data.email.length>320)return;
      const grant=receivedGrantV3025(data);
      if(!grant)return;
      const canWrite=grant.canWrite,protocol=data.protocol,online=navigator.onLine;
      const unchanged=session?.grant===grant&&session.email===data.email&&session.canWrite===canWrite&&session.protocol===protocol&&session.reportEngineV2754===(data.reportEngineV2754===true);
      // Creation explicitly repeats this announcement before every new report.
      // Once established, it must not rescan and detach every stored PDF.
      // Ordinary announcements still replay pending rows after Selector reload.
      // Keep the object captured by an in-progress identity/save job unchanged.
      // A real access/protocol/connectivity transition still runs the full path;
      // a failed initialization is retried rather than treated as established.
      if(data.reannounceOnlyV2730===true&&unchanged&&appliedSession===session&&appliedOnline===online)return;
      if(session?.email!==data.email)for(const job of inflight.values())clearTimeout(job.timer);
      if(session?.email!==data.email){cancelFencesV2933.clear();resetRetriesV2740();sentJobsV2740.clear();inflight.clear();sessionStorage.clear();destinationNames.clear();pendingWork.clear();copyIdentities.clear();}
      if(!unchanged)session={email:data.email,grant,protocol,reportEngineV2754:data.reportEngineV2754===true,
        get canWrite(){return grant===currentGrantV3025()&&grant.canWrite===true;}};
      localEmail=data.email;
      const announcedSession=session;
      navigator.storage?.persist?.().catch(()=>{}); // Droits conservés en mémoire seulement.
      if(session.protocol<38)requestModel('camion');
      for(const c of await sessionStorage.projectCopies(c=>c.email===session?.email&&taskCancellationInfoV2933(c)?{id:c.id,email:c.email,destination:c.destination,taskCancellationV2933:c.taskCancellationV2933}:null))if(c.email===session?.email&&taskCancellationInfoV2933(c)){cancelFencesV2933.add(c.id);if(c.taskCancellationV2933.state==='arret_demande'&&!inflight.has(c.id))await serialCopy(c.id,async()=>{const latest=await get('copies',c.id);if(latest?.email===session?.email&&taskCancellationInfoV2933(latest))await finishCancellationV2933(latest,'unconfirmed');},true);else notifyCancellationV2933(c);}
      await refresh();await notifySnapshotV2714();for await(const c of sessionStorage.copyEntries())if(stamp===epoch&&session?.email===data.email&&c.email===data.email){notePending(c);rememberNames(c);if(resumptionIdentityV2933(c)?.pending)notifyResumptionV2933(c);if(c.removed&&c.retiredAt)notifyRetiredV2749(c);else notifyLocalReportV2713(c);}await sync(true);
      if(stamp===epoch&&session===announcedSession){appliedSession=session;appliedOnline=online;}return;
    }
    const current=session;if(!current||(data.email&&data.email!==current.email))return;


    if(data.type==='CDQ_OFFLINE_CONFIRM_CANCEL_SAVE'){
      if(!current.canWrite||current.email!==data.email||typeof data.localId!=='string')return;
      await serialCopy(data.localId,async()=>{
        const copy=await get('copies',data.localId),updated=confirmerAnnulation(copy,data);
        if(!updated||stamp!==epoch||session!==current)return;
        await put('copies',updated);
        if(stamp===epoch&&session===current){notifyCancellationV2933(updated);refresh().catch(()=>{});}
      },true);
      return;
    }
    if(data.type==='CDQ_OFFLINE_TASK_CANCEL_V2933'){
      const reply=payload=>{if(stamp===epoch&&session===current)send({type:'CDQ_OFFLINE_TASK_CANCEL_V2933_RESULT',email:current.email,requestId:data.requestId,localId:data.localId,clientId:data.clientId,...payload});};
      try{
        if(!current.canWrite||data.email!==current.email||typeof data.localId!=='string'||!data.localId||data.localId.length>500||/[\u0000-\u001f]/.test(data.localId)||typeof data.requestId!=='string'||!/^task-cancel-[a-z0-9-]{3,80}$/.test(data.requestId)||!identifier(data.clientId))throw Error('Annulation non autorisée.');
        const copy=await get('copies',data.localId);if(stamp!==epoch||session!==current)return;
        const updated=cancelCopyTaskV2933(copy,{email:current.email,clientId:data.clientId,expectedVersion:data.expectedVersion,inflight:inflight.has(data.localId)});
        await put('copies',updated);
        const verified=await get('copies',updated.id);
        if(!verified||revisionAnnulation(verified)!==data.expectedVersion||
           verified.taskCancellationV2933?.at!==updated.taskCancellationV2933.at||
           verified.taskCancellationV2933?.state!==updated.taskCancellationV2933.state)
          throw Error('Le retrait local reste à vérifier. Actualisez les tâches.');
        cancelFencesV2933.add(updated.id);clearRetryV2740(updated.id);
        if(stamp!==epoch||session!==current)return;
        const job=inflight.get(updated.id);
        if(job){
          // The bridge can suspend its normal ACK timeout while a transport is
          // alive. A user stop still needs a bounded local completion deadline.
          clearTimeout(job.timer);job.timer=setTimeout(()=>{
            serialCopy(updated.id,async()=>{
              if(stamp!==epoch||session!==current||inflight.get(updated.id)!==job)return;
              const latest=await get('copies',updated.id);
              if(stamp!==epoch||session!==current||inflight.get(updated.id)!==job||!taskCancellationInfoV2933(latest))return;
              inflight.delete(updated.id);await finishCancellationV2933(latest,'unconfirmed');refresh().catch(()=>{});
            },true).catch(()=>{});
          },70000);
        }
        notifyDocument(updated);notifyCancellationV2933(updated);reply({ok:true,...cancellationIdentityV2933(updated)});refresh().catch(()=>{});
      }catch(error){cancelFencesV2933.delete(data.localId);reply({ok:false,message:error.message});}return;
    }
    if(data.type==='CDQ_OFFLINE_RECHECK_V3095'){
      // Le panneau masque les suppressions encore à confirmer et limite sa
      // liste à cent éléments. Il ne fait donc pas foi pour quitter le compte.
      if(data.email!==current.email||!/^offline24_[a-f0-9-]{36}$/i.test(data.requestId))return;
      const access=readAccessVersion,generation=pendingGenerationV2954;
      const stable=()=>stamp===epoch&&session===current&&allowed(current.email)&&
        access===readAccessVersion&&!pendingAccessTransitions&&generation===pendingGenerationV2954&&!inflight.size;
      let count=null;
      try{
        if(stable()){
          const ids=await sessionStorage.projectCopies(c=>c.email===current.email&&pendingCopyWork(c)?c.id:null);
          if(stable()){
            pendingWork.clear();
            for(const id of ids)pendingWork.set(id,true);
            count=pendingWork.size;
          }
        }
      }catch{ /* Une erreur de lecture ne vaut jamais un reçu. */ }
      if(stamp===epoch&&session===current)send({type:'CDQ_OFFLINE_DOCUMENT_RESULT',requestId:data.requestId,email:current.email,ok:count!==null,count});
      return;
    }
    if(data.type==='CDQ_OFFLINE_TASKS_REQUEST_V2902'){
      if(typeof data.requestId!=='string'||!/^task-query-[a-z0-9]{3,32}$/.test(data.requestId))return;
      taskObserverV20261208={email:current.email,epoch:stamp,requestId:data.requestId};const generation=pendingGenerationV2954;
      const summaries=await sessionStorage.projectCopies(c=>{
        if(c.email!==current.email||c.removed)return null;
        const task=taskMetadataV20261208(c,current);
        const cancel=cancellationIdentityV2933(c),resume=resumptionIdentityV2933(c);
        return task||cancel||resume?.pending?{task,cancel,resume}:null;
      });
      if(stamp!==epoch||session!==current)return;
      const tasks=summaries.map(row=>row.task).filter(Boolean);
      send({type:'CDQ_OFFLINE_TASKS_RESULT_V2902',email:current.email,requestId:data.requestId,generation,tasks:tasks.slice(0,100),
        cancellations:summaries.map(row=>row.cancel).filter(Boolean).slice(0,100),
        resumptions:summaries.map(row=>row.resume).filter(r=>r?.pending).slice(0,100),truncated:tasks.length>100});return;
    }

    if(data.type==='CDQ_REPORT_DRAFT_PRESERVED_V2816'){
     const record=data.record;if(data.email!==current.email||record?.account!==current.email||!reportContextV2754(record.context))return;
     const existing=record.draftKeyV2816?await journalV2816.get(record.draftKeyV2816,current.email):null;
     const kept=existing?{key:existing.key}:await journalV2816.preserve(record,record.localEditorV2816||'selector');
     await journalV2816.mark(kept.key,'conflict',String(data.message||'Ces réponses nécessitent une vérification avant leur enregistrement.'));
     if(stamp===epoch&&session===current)await refresh();return;
    }
    if(data.type==='CDQ_OFFLINE_RECONCILE_BACKGROUND_V2746'){
      const localIds=[];
      for await(const copy of sessionStorage.copyEntries()){
        if(stamp!==epoch||current!==session)return;
        if(copy.email!==current.email)continue;
        notePending(copy,false);
        if(localReportVisibleV2714(copy))localIds.push(copy.id);
        if(copy.removed)notifyRetiredV2749(copy);else notifyDocument(copy,true);
      }
      if(stamp!==epoch||current!==session)return;
      send({type:'CDQ_DRIVE_PENDING_V2746',email:current.email,count:pendingWork.size});
      send({type:'CDQ_LOCAL_REPORT_SNAPSHOT_V2714',email:current.email,localIds});
      sync().catch(()=>{});return;
    }
    if(data.type==='CDQ_OFFLINE_SYNC_PENDING_V2746'){
      const job=inflight.get(data.requestId);
      if(job&&job.epoch===stamp&&(!job.uploadId||job.uploadId===data.uploadId)){clearTimeout(job.timer);job.waitingForTransport=true;status.textContent=String(data.message||'Drive traite encore cet envoi.');}
      return;
    }
    if(data.type==='CDQ_REPORT_ENGINE_SEND_STATE_V2754'){
      try{
        if(!current.canWrite||typeof data.clientId!=='string'||!data.clientId||!Array.isArray(data.resumeReportIds)||data.resumeReportIds.length>500||!data.resumeReportIds.every(id=>typeof id==='string'))throw Error('Vérification des copies locales non autorisée.');
        const copies=(await all('copies')).filter(copy=>copy.email===current.email&&copy.reportEngineV2754?.clientId===data.clientId&&copy.reportPayloadV2754?.requestId&&(!copy.removed||copy.engineDeletionV2754&&!copy.engineDeleteConfirmedV2754));
        if(stamp!==epoch||current!==session)return;
        const records=copies.map(copy=>({context:copy.reportEngineV2754,requestId:copy.reportPayloadV2754.requestId,pending:copy.uploadId!==copy.syncedUploadId,deleted:!!copy.removed}));
        send({type:'CDQ_REPORT_ENGINE_SEND_STATE_V2754_RESULT',email:current.email,requestId:data.requestId,clientId:data.clientId,ok:true,records});
        const selected=new Set(data.resumeReportIds);for(const copy of copies)if(selected.has(copy.reportEngineV2754.reportId))sync(false,copy.id).catch(()=>{});
      }catch(error){if(stamp===epoch&&current===session)send({type:'CDQ_REPORT_ENGINE_SEND_STATE_V2754_RESULT',email:current.email,requestId:data.requestId,clientId:data.clientId,ok:false,message:error.message});}return;
    }
    if(data.type==='CDQ_OFFLINE_VERIFY_RECEIPT_V3070'){
      const access=readAccessVersion;
      const active=()=>stamp===epoch&&session===current&&current.canWrite&&data.email===current.email&&
        !pendingAccessTransitions&&access===readAccessVersion&&navigator.onLine!==false;
      const reply=ok=>{if(stamp===epoch&&session===current)send({type:'CDQ_OFFLINE_VERIFY_RECEIPT_V3070_RESULT',
        email:current.email,requestId:data.requestId,clientId:data.clientId,localId:data.localId,ok});};
      if(!active()||!identifier(data.clientId)||typeof data.requestId!=='string'||!/^receipt-[a-f0-9-]{36}$/i.test(data.requestId)||
         typeof data.localId!=='string'||!data.localId||data.localId.length>500)return;
      try{
        const sent=await serialCopy(data.localId,async()=>{
          const copy=await get('copies',data.localId);
          const missing=data.recoverMissing3073===true;
          if(!active()||!(missing?lostReceipt3073(copy):acceptedPublication3065(copy))||copy.email!==current.email||copy.destination.clientId!==data.clientId||
             (missing?copy.reportPayloadV2754.baseRevision+1:copy.reportRevisionV2754)!==data.reportRevision||revisionAnnulation(copy)!==data.expectedVersion)return false;
          if(inflight.get(copy.id)?.due3073)releaseExpiredReport3073(copy);
          if(
             cancelledV2933(copy)||inflight.has(copy.id)||await confirmedDeletionV2749(copy)||!active())return false;
          // Cibler une seule copie et sa révision déjà acquittée. Ne pas réarmer les autres tâches.
          if(inflight.has(copy.id)||cancelledV2933(copy)||window.BalanceCDQBackgroundV2746?.isQueueOwner?.(current.email)===false)return false;
          if(missing){
            // Une vérification demandée ne devient pas un envoi automatique
            // si le lecteur est suspendu ou si sa réponse se perd.
            receiptRead3073(copy);
            await put('copies',{...copy,receiptHold3073:copy.uploadId});
            if(!active()||cancelledV2933(copy)||inflight.has(copy.id))return false;
          }
          clearRetryV2740(copy.id);
          retryCountsV2740.set(copy.id,1);
          if(missing)await sync(false,copy.id,copy.uploadId,true);
          else await sync(false,copy.id,copy.uploadId);
          return active()&&inflight.get(copy.id)?.uploadId===copy.uploadId;
        },true);
        reply(!!sent);
      }catch{reply(false);}
      return;
    }
    if(data.type==='CDQ_OFFLINE_RETRY_SYNC_V2741'){
      if(!current.canWrite)return;
      resetRetriesV2740();wakeVisibleQueueV2967(current.email);await sync();return;
    }
    if(data.type==='CDQ_OFFLINE_FLUSH_BACKGROUND_V2746'){
      // The native heartbeat already knows which durable copies await work. A
      // new session and an explicit retry still run the full reconciliation.
      await resumePendingReports(current,stamp);
      return;
    }
    if(data.type==='CDQ_OFFLINE_REMOVE_SCOPE_V2755'){
      const reply=payload=>{if(stamp===epoch&&session===current)send({type:'CDQ_OFFLINE_DOCUMENT_RESULT',requestId:data.requestId,...payload});};
      try{
        const fileIds=data.fileIds||[],folderIds=data.folderIds||[];
        if(data.email!==current.email||!identifier(data.clientId)||
          !Array.isArray(fileIds)||!Array.isArray(folderIds)||fileIds.length>500||folderIds.length>500||
          !fileIds.every(identifier)||!folderIds.every(identifier)||!fileIds.length&&!folderIds.length)
          throw Error('Sélection hors ligne invalide.');
        const localCopies=await all('copies'),targets=localCopies.filter(copy=>offlineScopeMatchesV2755(copy,data,current.email));
        // Only this explicit absence result permits retiring an old Selector-
        // only mirror. A blocked or foreign-client canonical copy is not absent.
        const unmatchedFileIds=fileIds.filter(id=>!localCopies.some(copy=>copy.email===current.email&&!copy.removed&&[copy.id,copy.driveId,copy.filledDriveId].includes(id)));
        if(stamp!==epoch||session!==current)return;
        const removed=[],blocked=[];
        for(const target of targets){
          if(stamp!==epoch||session!==current)return;
          await serialCopy(target.id,async()=>{
            const copy=await get('copies',target.id);
            if(stamp!==epoch||session!==current||!copy||!offlineScopeMatchesV2755(copy,data,current.email))return;
            try{
              if(inflight.has(copy.id)||readers.has(copy.id))throw Error('Ce document est ouvert ou sa synchronisation est en cours.');
              const retired=copy.kind==='sheet'?{...copy,removed:true}:localOnlyRetirementV2755(copy,current.email);
              await put('copies',retired);
              if(stamp!==epoch||session!==current)return;
              clearRetryV2740(copy.id);sentJobsV2740.delete(copy.id);
              removed.push({localId:copy.id,fileId:copy.filledDriveId||copy.driveId||'',kind:copy.kind||'report'});
              if(copy.kind!=='sheet')send({type:'CDQ_OFFLINE_DOCUMENT_REMOVED',fileId:copy.filledDriveId||copy.driveId,email:current.email,localId:copy.id});
            }catch(error){blocked.push({localId:copy.id,fileId:copy.driveId||'',name:copy.name||'',message:error.message});}
          },true);
        }
        reply({ok:true,localOnly:true,removed,blocked,unmatchedFileIds});
        await notifySnapshotV2714();refresh().catch(()=>{});
      }catch(error){reply({ok:false,message:error.message});}return;
    }
    if(data.type==='CDQ_OFFLINE_REPORT_RETIRE_TARGET_V2714'){
      try{
        if(!current.canWrite||!identifier(data.localId))throw Error('Retrait non autorisé.');
        for(const c of await all('copies')){if(stamp!==epoch||session!==current)return;if(c.email===current.email&&!c.removed&&c.kind!=='sheet'&&[c.driveId,c.filledDriveId].includes(data.localId))await serialCopy(c.id,async()=>{const latest=await get('copies',c.id);if(stamp===epoch&&session===current&&latest&&!latest.removed&&(!data.expectedUploadId||latest.uploadId===data.expectedUploadId))await retireCopyV2714(latest,'user');});}
        if(stamp===epoch&&session===current)send({type:'CDQ_LOCAL_REPORT_RETIRE_RESULT_V2714',email:current.email,requestId:data.requestId,localId:data.localId,ok:true});
      }catch(e){if(stamp===epoch&&session===current)send({type:'CDQ_LOCAL_REPORT_RETIRE_RESULT_V2714',email:current.email,requestId:data.requestId,localId:data.localId,ok:false,message:e.message});}return;
    }
    if(data.type==='CDQ_OFFLINE_CANCELLED_CREATION_V2714'){
      const c=await get('copies',data.requestId);if(stamp!==epoch||current!==session)return;
      if(!current.canWrite||!c?.removed||c.retirementReason!=='user'||c.email!==current.email||String(c.destination.clientId)!==String(data.clientId)||!identifier(data.driveId))return;
      if(c.cancelledDriveId&&c.cancelledDriveId!==data.driveId)return;
      if(c.cancelledDriveId===data.driveId&&c.cancelledDeleteConfirmed)return;
      await put('copies',{...c,cancelledDriveId:data.driveId,cancelledDeleteConfirmed:false});await sync();return;
    }
    if(data.type==='CDQ_OFFLINE_CANCELLED_DELETE_V2714_RESULT'){
      const job=inflight.get(data.requestId);if(!job||job.epoch!==stamp||job.type+'_RESULT'!==data.type)return;
      const c=await get('copies',data.requestId);if(stamp!==epoch||current!==session)return;
      if(!c?.removed||c.email!==current.email||c.cancelledDriveId!==data.driveId)return;
      clearTimeout(job.timer);inflight.delete(data.requestId);
      if(data.ok)await put('copies',{...c,cancelledDeleteConfirmed:true});return;
    }
    if(data.type==='CDQ_OFFLINE_LOCAL_RETIRE_V2714'){
      try{
        if(!current.canWrite||!/^[\w-]{8,100}$/.test(String(data.localId||'')))throw Error('Retrait non autorisé.');
        const c=await get('copies',data.localId);if(stamp!==epoch||session!==current)return;
        if(c&&c.email!==current.email)throw Error('Cette copie appartient à un autre compte.');
        if(c&&!c.removed){
          if(String(data.requestId||'').startsWith('task-retire-')){
            if(!c.destination?.clientId||c.driveId||c.filledDriveId||
               c.cancelledDriveId||c.reportEngineV2754||c.creationTransferV2751||
               c.kind==='prepared'||c.kind==='sheet'||inflight.has(c.id)||
               !(c.error||Date.now()-Number(c.createdAt||0)>10*60*1000))
              throw Error('Cette copie est encore en cours ou sa sauvegarde Drive ne peut pas être exclue. Annulation bloquée.');
          }
          if(c.driveId&&c.kind!=='sheet'){
            // A creation receipt can arrive between selecting a local row and
            // confirming its removal. Preserve its bytes/outbox until the
            // caller obtains a confirmed deletion for the actual Drive id.
            send({type:'CDQ_LOCAL_REPORT_RETIRE_RESULT_V2714',email:current.email,requestId:data.requestId,localId:data.localId,ok:false,code:'CDQ_LOCAL_REPORT_REMOTE_V2753',driveId:c.filledDriveId||c.driveId,clientId:c.destination.clientId});return;
          }
          if(c.kind==='prepared'||c.kind==='sheet')throw Error('Ce fichier est déjà dans Drive. Actualisez la liste avant de le supprimer.');await retireCopyV2714(c,'user');
        }
        if(stamp===epoch&&session===current){send({type:'CDQ_LOCAL_REPORT_RETIRE_RESULT_V2714',email:current.email,requestId:data.requestId,localId:data.localId,ok:true});await notifySnapshotV2714();}
      }catch(e){if(stamp===epoch&&session===current)send({type:'CDQ_LOCAL_REPORT_RETIRE_RESULT_V2714',email:current.email,requestId:data.requestId,localId:data.localId,ok:false,message:e.message});}return;
    }
    if(data.type==='CDQ_OFFLINE_REPORT_DELETED_V2714'){
      if(!current.canWrite||!Array.isArray(data.ids)||data.ids.length>500)return;
      const ids=new Set(data.ids.filter(identifier));
      const reportsV2760=new Set(identifier(data.clientId)&&Array.isArray(data.reportIds)&&data.reportIds.length<=500?data.reportIds.filter(identifier):[]);
      const matchesV2760=copy=>copy?.email===current.email&&!copy.removed&&([copy.driveId,copy.filledDriveId,copy.reportEngineV2754?.fileId].some(id=>ids.has(id))||copy.destination?.clientId===data.clientId&&reportsV2760.has(copy.reportEngineV2754?.reportId));
      for(const id of ids){if(stamp!==epoch||session!==current)return;await put('state',{id:'deleted:'+current.email+':'+id,email:current.email,deletedAt:Date.now()});}
      for(const c of await all('copies')){if(stamp!==epoch||session!==current)return;if(matchesV2760(c))await serialCopy(c.id,async()=>{const latest=await get('copies',c.id);if(stamp===epoch&&session===current&&matchesV2760(latest))await retireCopyV2714(latest,'deleted');});}
      await notifySnapshotV2714();return;
    }
    if(data.type==='CDQ_LOCAL_REPORT_OPEN_V2713'){
      try{const c=await get('copies',String(data.localId||''));if(stamp!==epoch||current!==session)return;
       if(!c||c.email!==current.email||c.removed||c.kind==='prepared'||c.kind==='sheet')throw Error('Copie locale indisponible.');
       await openPdf({...engineReaderV2754(c,c.email),blob:c.blob,readerPreparedVersion:c.readerPreparedVersion,initialValues:c.initialValues||null,name:c.name,fileId:c.id,modeleId:c.modeleId,autoReportName:c.autoReportName===true,readOnly:!current.canWrite,...equipmentHooks(c,current,stamp),onSave:current.canWrite?(blob,id,name,provenance)=>saveCopy(c.id,current.email,blob,id,provenance):null});
      }catch(e){if(stamp===epoch&&current===session)send({type:'CDQ_LOCAL_REPORT_ERROR_V2713',email:current.email,message:e.message||String(e)});}return;
    }
    if(['CDQ_OFFLINE_SHEET_LIST','CDQ_OFFLINE_SHEET_STORE','CDQ_OFFLINE_SHEET_REMOVE'].includes(data.type)){
      const reply=payload=>{if(stamp===epoch&&current===session&&validReadStamp(readStamp)){if(readStamp?.collection)readStamp.replied=true;send({type:'CDQ_OFFLINE_DOCUMENT_RESULT',requestId:data.requestId,...payload});}};
      try{
        if(data.type==='CDQ_OFFLINE_SHEET_LIST'){
          const sheets=(await all('copies')).filter(c=>c.email===current.email&&c.kind==='sheet'&&!c.removed).map(c=>({fileId:c.driveId,name:c.name,clientId:c.destination.clientId,clientName:c.destination.name,folderId:c.destination.folderId,ancestorIds:c.destination.ancestorIds||[],account:c.account||'',confirmed:c.confirmed===true}));
          reply({ok:true,sheets});return;
        }
        if(!identifier(data.fileId))throw Error('Identifiant du classeur CDQ invalide.');
        const id='sheet:'+current.email+':'+data.fileId,old=await get('copies',id);
        if(stamp!==epoch||current!==session)return;
        if(data.type==='CDQ_OFFLINE_SHEET_REMOVE'){
          if(old)await put('copies',{...old,removed:true});
        }else{
          if(!identifier(data.clientId))throw Error('Compagnie absente.');
          await put('copies',{[COPY_BASE_V2816]:old?.[COPY_BASE_V2816],id,email:current.email,kind:'sheet',driveId:data.fileId,name:String(data.name||'Classeur CDQ').slice(0,500),account:String(data.account||'').slice(0,320),confirmed:data.confirmed===true,
            retirementBatchV186:data.retirementBatchV186||'',snapshotRevisionV3042:String(data.snapshotRevisionV3042||''),snapshotSavedAtV3042:Number(data.snapshotSavedAtV3042)||0,snapshotProofV2864:String(data.snapshotProofV2864||''),verifiedCompleteV2914:data.verifiedCompleteV2914===true,
            destination:{clientId:data.clientId,folderId:data.folderId||old?.destination?.folderId||'',ancestorIds:Array.isArray(data.ancestorIds)?data.ancestorIds.filter(identifier).slice(0,100):old?.destination?.ancestorIds||[],name:String(data.clientName||'Compagnie').slice(0,500)},createdAt:old?.createdAt||Date.now(),removed:false});
        }
        reply({ok:true});await refresh();
      }catch(e){reply({ok:false,message:e.message});}
      return;
    }
    if(['CDQ_OFFLINE_DOCUMENT_STORE','CDQ_OFFLINE_DOCUMENT_REMOVE','CDQ_OFFLINE_DOCUMENT_LIST','CDQ_OFFLINE_DOCUMENT_GET','CDQ_OFFLINE_DOCUMENT_EDIT','CDQ_OFFLINE_DOCUMENT_COMMIT_LEGACY'].includes(data.type)){
      const reply=payload=>{if(stamp===epoch&&current===session&&validReadStamp(readStamp)){if(readStamp?.collection)readStamp.replied=true;send({type:'CDQ_OFFLINE_DOCUMENT_RESULT',requestId:data.requestId,...payload});}};
      try{
        if(data.type==='CDQ_OFFLINE_DOCUMENT_LIST'){
          if(data.metadataOnlyV2835===true){
            if(!identifier(data.clientId))throw Error('Identifiant client invalide.');
            const documents=(await all('copies')).filter(c=>c.email===current.email&&c.kind==='prepared'&&!c.removed&&c.destination?.clientId===data.clientId).map(offlineDocumentMetadataV2835);
            reply({ok:true,metadataOnlyV2835:true,clientId:data.clientId,documents});return;
          }
          const tombstones=(await all('copies')).filter(c=>c.email===current.email&&c.kind==='prepared'&&c.removed);
          const removed=tombstones.filter(c=>!c.autoRetiredBatchV186).map(c=>c.driveId),autoRetiredV186=tombstones.filter(c=>c.autoRetiredBatchV186).map(c=>c.driveId);
          const documents=(await all('copies')).filter(c=>c.email===current.email&&c.kind==='prepared'&&!c.removed).map(c=>({fileId:c.driveId,name:c.name,clientId:c.destination.clientId,clientName:c.destination.name,...engineDataV2754(c),revision:c.revision,blob:c.blob,readerPreparedVersion:c.readerPreparedVersion,editVersion:c.editVersion||0,uploadId:c.uploadId,folderId:c.destination.folderId,ancestorIds:c.destination.ancestorIds||[],autoReportName:c.autoReportName===true,offlineSelected:c.kind==='prepared',pending:c.uploadId!==c.syncedUploadId}));
          if(stamp===epoch)reply({ok:true,offlineSelectionVersion:2664,removed,autoRetiredV186,documents});return;
        }
        if(!identifier(data.fileId))throw Error('Identifiant PDF invalide.');
        const id='prepared:'+current.email+':'+data.fileId,c=await get('copies',id);
        if(stamp!==epoch||current!==session||!validReadStamp(readStamp))return;
        if(data.type==='CDQ_OFFLINE_DOCUMENT_GET'){
          if(data.legacyPending&&c&&!c.removed)throw Error('Une ancienne sauvegarde attend sa synchronisation. Reconnectez CDQ avant de modifier ce PDF.');
          if(data.metadataOnlyV2835===true){reply({ok:true,metadataOnlyV2835:true,document:offlineDocumentMetadataV2835(c)});return;}
          reply({ok:true,document:c&&!c.removed?{fileId:c.driveId,name:c.name,clientId:c.destination.clientId,clientName:c.destination.name,...engineDataV2754(c),revision:c.revision,blob:c.blob,readerPreparedVersion:c.readerPreparedVersion,editVersion:c.editVersion||0,uploadId:c.uploadId,folderId:c.destination.folderId,ancestorIds:c.destination.ancestorIds||[],autoReportName:c.autoReportName===true,offlineSelected:c.kind==='prepared',pending:c.uploadId!==c.syncedUploadId}:null});return;
        }
        if(data.type==='CDQ_OFFLINE_DOCUMENT_EDIT'){
          if(!current.canWrite||!c||c.removed)throw Error('PDF hors ligne indisponible.');
          if(c.readerRequestId!==data.saveId){
            if(Number(data.editVersion)!==Number(c.editVersion||0))throw Error('Ce PDF a été modifié dans une autre fenêtre. Fermez puis rouvrez le document avant de continuer.');
            await verifyPdf(data.blob);if(stamp!==epoch||current!==session)return;
            const reportName=(c.autoReportName||data.autoReportName)?await nameFromReport(data.blob,c.name):c.name;
            const updated={...c,readerPreparedVersion:data.readerPreparedVersion===2730?2730:undefined,autoReportName:c.autoReportName||data.autoReportName===true,name:reportName,blob:data.blob,readerRequestId:data.saveId,editVersion:(c.editVersion||0)+1,uploadId:uploadPrepare3087(c,data.saveId),status:'pending',error:c.remoteDeletedV2784?DELETED_REPORT_MESSAGE_V2784:''};
            await put('copies',updated);clearRetryV2740(id);notifyDocument(updated);
          }
          const latest=await get('copies',id);reply({ok:true,queued:latest.uploadId!==latest.syncedUploadId,editVersion:latest.editVersion,name:latest.name});sync(false,id).catch(()=>{});refresh().catch(()=>{});return;
        }
        if(data.type==='CDQ_OFFLINE_DOCUMENT_COMMIT_LEGACY'){
          if(!c||c.removed){reply({ok:true});return;}
          if(c.uploadId!==c.syncedUploadId||inflight.has(id))throw Error('Une autre copie locale contient des modifications. Elles sont conservées; vérifiez la synchronisation de ce PDF.');
          if(c.revision!==data.expectedRevision&&c.revision!==data.revision)throw Error('La révision locale a changé. Préparez de nouveau ce PDF après sa synchronisation.');
          await verifyPdf(data.blob);if(stamp!==epoch||current!==session)return;
          const updated=recordLegacyRetirement(c,{...c,blob:data.blob,revision:data.revision,editVersion:(c.editVersion||0)+1},data);if(updated!==c)await put('copies',updated);notifyDocument(updated);reply({ok:true});await refresh();return;
        }
        if(c&&(c.uploadId!==c.syncedUploadId||inflight.has(id)))throw Error('Des modifications de ce PDF attendent leur synchronisation dans les documents de l’application.');
        if(data.type==='CDQ_OFFLINE_DOCUMENT_REMOVE'){
          const retired=c&&!c.removed?localOnlyRetirementV2755(c,current.email):{...c,id,email:current.email,kind:'prepared',driveId:data.fileId,removed:true,blob:null};
          await put('copies',retired);
        }else{
          await verifyPdf(data.blob);if(stamp!==epoch||current!==session)return;
          if(!identifier(data.clientId)||!data.revision)throw Error('Compagnie ou révision PDF absente.');
          await put('copies',{[COPY_BASE_V2816]:c?.[COPY_BASE_V2816],id,email:current.email,kind:'prepared',driveId:data.fileId,revision:data.revision,blob:data.blob,name:String(data.name||'Rapport.pdf'),
            retirementBatchV186:data.retirementBatchV186||'',retirementBaselineV186:{revision:data.revision,version:c?(c.editVersion||0)+1:0},
            destination:{clientId:data.clientId,folderId:data.folderId||c?.destination?.folderId||'',ancestorIds:Array.isArray(data.ancestorIds)?data.ancestorIds.filter(identifier).slice(0,100):c?.destination?.ancestorIds||[],name:String(data.clientName||'Compagnie')},createdAt:Date.now(),status:'synced',uploadId:'',syncedUploadId:'',editVersion:c?(c.editVersion||0)+1:0});
          if(warmPdf&&!documentReaderWarmed){documentReaderWarmed=true;warmPdf(data);}
        }
        if(stamp===epoch){reply({ok:true});await refresh();}
      }catch(e){if(stamp===epoch)reply({ok:false,message:e.message});}
      return;
    }
    // Old Drive preparation messages cannot replace approved packaged templates.
    if(data.type==='CDQ_OFFLINE_TEMPLATE')return;
    if(data.type==='CDQ_OFFLINE_DESTINATION'&&validDestination(data)){
      await put('destinations',{id:current.email+':'+data.folderId,email:current.email,clientId:data.clientId,folderId:data.folderId,name:data.name,savedAt:Date.now()});await refresh();
    }
    if(data.type==='CDQ_OFFLINE_PREFILL_V2642'){
      // A pre-29.72 lookup can arrive after discard or after a real Save.
      // Its message lacks destination/revision. Never materialize it as an upload.
      return;
    }
    if(data.type==='CDQ_OFFLINE_CREATE_LOCAL'){
      const id=String(data.requestId||''),accessVersion=readStamp?.access??readAccessVersion;
      const currentAccess=()=>stamp===epoch&&session===current&&accessVersion===readAccessVersion&&!pendingAccessTransitions;
      const currentCreation=()=>currentAccess()&&current.canWrite;
      const reply=payload=>{if(currentAccess())send({type:'CDQ_OFFLINE_CREATE_LOCAL_RESULT',email:current.email,requestId:id,...payload});};
      try{
        if(!current.canWrite||!/^[\w-]{8,100}$/.test(id)||!known(data.modeleId))throw new Error('Copie locale non autorisée ou demande invalide.');
        const d={clientId:String(data.clientId||''),folderId:String(data.folderId||''),name:String(data.destinationName||data.name||'Dossier client')};
        if(!validDestination(d))throw new Error('Dossier client invalide.');
        const weights=data.modeleId==='poids'?{referenceRows:data.referenceRows,weightRowsV2871:weightRowsV2871(data.weightRowsV2871),weightSelectionV2872:normalizeWeightSelectionV2872(data.weightSelectionV2872,weightRowsV2871(data.weightRowsV2871))}:null;
        const t=await loadTemplate(current.email,data.modeleId,{weightRowsV2871:data.weightRowsV2871,forNewReport:true});if(!validTemplate(t))throw new Error('Le modèle embarqué est indisponible. Rouvrez CDQ après sa mise à jour.');
        let c=await get('copies',id);
        if(c?.removed)throw Error('Cette création a été annulée. Créez un nouveau rapport.');
        if(c&&(c.email!==current.email||c.modeleId!==data.modeleId||c.destination.clientId!==d.clientId||c.destination.folderId!==d.folderId||(weights&&(weightRowsV2871(c.weightRowsV2871)!==weights.weightRowsV2871||weightSelectionKeyV2872(c.weightSelectionV2872,c.weightRowsV2871)!==weightSelectionKeyV2872(weights.weightSelectionV2872,weights.weightRowsV2871)))))throw new Error('Identifiant déjà utilisé pour une autre copie.');
        if(!currentCreation())return;
        if(!c)c=await reserveDestination(current.email,d.folderId,async()=>{
          if(!currentCreation())return null;
          const names=destinationNames.get(nameKey(current.email,d.folderId))||new Set();
          if(Array.isArray(data.existingNames))for(const name of data.existingNames)if(typeof name==='string'&&name.length<=220)names.add(name);
          let copy=makeCopy(t,d,current.email,id,[...names]);
          if(data.open===true)copy.openedAsDraft=true;
          if(weights)copy.weightSelectionV2872=weights.weightSelectionV2872;copy=await attachEngineV2754(copy,t,current);
          if(data.open===true){copy.openDraftOrigin=draftKey(copy);if(!copy.openDraftOrigin)throw Error('Identité du brouillon incomplète.');}
          const creationValues=weights?weightCreationValuesV2872(data.prefill,weights):data.prefill;
          if(creationValues&&Object.keys(creationValues).length){const identity=weights?creationValues:identityDraftV2730(creationValues);if((copy.reportEngineV2754||data.open===true)&&identity)copy.initialValues=identity;else{copy.blob=await fillInFrame(creationValues,{blob:copy.blob,strict:false});copy.uploadId=id+'_prefill';copy.editVersion=1;}}
          if(!currentCreation())return null;
          await put('copies',copy);if(!currentCreation())return null;
          destinationNames.set(nameKey(current.email,d.folderId),names);rememberNames(copy);return copy;
        });
        if(!c||!currentCreation())return;
        // The copy already contains its complete destination. Updating the
        // remembered destination and the hidden copies panel is secondary.
        const rememberDestination=()=>{if(currentCreation())put('destinations',{id:current.email+':'+d.folderId,email:current.email,...d,savedAt:Date.now()}).then(()=>refresh()).catch(()=>{});};
        if(!currentCreation())return;
        // Confirm the visible reader as well as the durable copy. A hidden old
        // reader must never swallow a new-report request.
        if(data.open===true){
          let opening=readers.get(c.id)?.openedPromise;
          if(!opening){
            const reader={epoch:stamp,accessVersion,email:current.email,handle:null,opening:true,openedPromise:null};readers.set(c.id,reader);
            opening=reader.openedPromise=new Promise((resolve,reject)=>{
              let settled=false;
              const finish=(error=null)=>{
                if(settled)return;settled=true;clearTimeout(timer);reader.opening=false;
                if(error){if(readers.get(c.id)===reader)readers.delete(c.id);reject(error);}else resolve();
                if(currentCreation()&&!unsubmittedReport(c))sync(false,c.id).catch(()=>{});
              };
              const timer=setTimeout(()=>finish(Error('Le lecteur n’a pas ouvert le PDF. Réessayez la copie conservée.')),30000);
              if(!currentCreation()){finish(Error('Le compte a changé.'));return;}
              try{reader.handle=Promise.resolve(openPdf({...engineReaderV2754(c,c.email),localDraft3092:unsubmittedReport(c),blob:c.blob,readerPreparedVersion:c.readerPreparedVersion,initialValues:c.initialValues||null,name:c.name,fileId:c.id,modeleId:c.modeleId,autoReportName:c.autoReportName===true,readOnly:false,
                ...equipmentHooks(c,current,stamp),
                onDiscard:discardFor(c,current.email,()=>currentCreation()&&readers.get(c.id)===reader),onOpened:()=>finish(),onError:error=>finish(error||Error('Ouverture du rapport impossible.')),
                onClose:()=>{if(readers.get(c.id)===reader)readers.delete(c.id);finish(Error('Le lecteur a été fermé avant l’ouverture du rapport.'));if(currentCreation()&&pendingWork.has(c.id))sync(false,c.id).catch(()=>{});},
                onSave:(blob,requestId,name,provenance)=>saveCopy(c.id,current.email,blob,requestId,provenance)}));
                reader.handle.catch(finish);
              }catch(error){finish(error);}
            });
          }
          opening.then(()=>{rememberDestination();reply({ok:true,modeleId:c.modeleId,name:c.name});})
            .catch(error=>{rememberDestination();reply({ok:false,message:'Copie conservée dans Mes copies locales. '+(error.message||String(error))});});
        }else{rememberDestination();reply({ok:true,modeleId:c.modeleId,name:c.name});sync(false,c.id).catch(()=>{});}
      }catch(e){reply({ok:false,message:e.message||String(e)});}
      return;
    }
    if(data.type==='CDQ_REPORT_ENGINE_DELETE_V2754_RESULT'){
      const job=inflight.get(data.requestId),copy=await get('copies',data.requestId);
      if(!job||inflight.get(data.requestId)!==job||job.type!=='CDQ_REPORT_ENGINE_DELETE_V2754'||job.epoch!==stamp||
         job.uploadId!==data.uploadId||!copy?.removed||!copy.engineDeletionV2754||copy.engineDeleteConfirmedV2754||
         job.key3077!==deletionKey3077(copy)||copy.email!==current.email||stamp!==epoch||session!==current)return;
      clearTimeout(job.timer);inflight.delete(data.requestId);
      const confirmed=data.ok===true&&data.deleted===true&&data.drivePending===false&&data.reportId===copy.reportEngineV2754.reportId;
      await put('copies',{...copy,engineDeleteConfirmedV2754:confirmed,error:confirmed?'':String(data.message||'Suppression Drive en attente.')});
      if(!confirmed&&stamp===epoch&&session===current){const timer=setTimeout(()=>{retryTimersV2740.delete(copy.id);if(stamp===epoch&&session===current)sync(false,copy.id).catch(()=>{});},5000);retryTimersV2740.set(copy.id,timer);}return;
    }
    if(data.type==='CDQ_REPORT_ENGINE_DATA_SAVED_V2754'){
      const job=inflight.get(data.requestId)||sentJobsV2740.get(data.requestId),copy=await get('copies',data.requestId);
      if(!job||job.type!=='CDQ_REPORT_ENGINE_SAVE_V2754'||job.epoch!==stamp||job.uploadId!==data.uploadId||!copy?.reportEngineV2754||copy.removed||copy.email!==current.email||stamp!==epoch||session!==current||!data.ok||!Number.isSafeInteger(data.reportRevision)||data.reportRevision<1||data.reportRevision<Number(copy.reportRevisionV2754||0)||data.reportId&&data.reportId!==copy.reportEngineV2754.reportId||data.clientId&&data.clientId!==copy.destination.clientId||data.saveRequestIdV2757&&data.uploadId!=='fields_'+data.saveRequestIdV2757)return;
      if(copy.uploadId!==data.uploadId){await advanceDescendantV2816(copy,data);return;}
      if(taskCancellationInfoV2933(copy)&&data.pdf?.status!=='confirmed'){const updated={...copy,engineAcceptedV2757:{uploadId:data.uploadId,requestId:data.saveRequestIdV2757||String(data.uploadId||'').replace(/^fields_/,''),revision:data.reportRevision}};await put('copies',updated);notifyDocument(updated);return;}
      // DATA_SAVED and the final ACK share the same confirmed-receipt path.
      // A delayed final message cannot leave a confirmed creation on disk.
      const receipt={...data,type:'CDQ_REPORT_ENGINE_SAVE_V2754_RESULT',id:data.pdf?.fileId,revision:data.pdf?.driveRevision||''};
      if(validEngineReceiptV2755(copy,receipt))data=receipt;
      else{
        const context={...copy.reportEngineV2754,baseRevision:data.reportRevision,...(data.pdf?.fileId?{fileId:data.pdf.fileId}:{}),...(data.pdf?.driveRevision?{expectedDriveRevision:data.pdf.driveRevision}:{})};
        const updated={...copy,reportEngineV2754:context,reportRevisionV2754:data.reportRevision,enginePdfV2754:data.pdf||{status:'pending'},engineAcceptedV2757:{uploadId:data.uploadId,requestId:data.saveRequestIdV2757||String(data.uploadId||'').replace(/^fields_/,''),revision:data.reportRevision},error:''};
        await put('copies',updated);
        if(stamp===epoch&&session===current){
          reportProgressV2749(updated,'data-saved','Données synchronisées. Mise à jour du PDF dans Drive…');notifyDocument(updated);
          send({type:'CDQ_REPORT_ENGINE_ROW_V2754',email:current.email,clientId:copy.destination.clientId,localId:copy.id,reportId:context.reportId,row:data.row,pdf:data.pdf,reportRevision:data.reportRevision});
        }return;
      }
    }
    if(['CDQ_OFFLINE_COPY_RESULT','CDQ_OFFLINE_SAVE_RESULT','CDQ_REPORT_ENGINE_SAVE_V2754_RESULT'].includes(data.type)){
      const job=inflight.get(data.requestId)||sentJobsV2740.get(data.requestId);
      if(!job||job.epoch!==stamp||job.type+'_RESULT'!==data.type||(job.uploadId&&job.uploadId!==data.uploadId))return;
      const copy=await get('copies',data.requestId);if(!copy||copy.removed||copy.email!==current.email||stamp!==epoch||session!==current||!validReadStamp(readStamp))return;
      if(data.type==='CDQ_REPORT_ENGINE_SAVE_V2754_RESULT'&&data.reportId&&data.reportId!==copy.reportEngineV2754?.reportId)return;
      clearTimeout(job.timer);inflight.delete(data.requestId);
      if(taskCancellationInfoV2933(copy)){
        const verified=data.ok===true&&identifier(data.id)&&!!data.uploadId&&data.uploadId===copy.uploadId&&
          (data.type!=='CDQ_REPORT_ENGINE_SAVE_V2754_RESULT'||validEngineReceiptV2755(copy,data));
        let updated=verified?applyResult(copy,data):copy;
        const outcome=verified&&updated.syncedUploadId===data.uploadId?'confirmed':'unconfirmed';
        updated=await finishCancellationV2933(updated,outcome);
        if(data.type==='CDQ_REPORT_ENGINE_SAVE_V2754_RESULT'&&outcome==='confirmed')await journalV2816.mark(copy.draftKeyV2816,'confirmed');
        sentJobsV2740.delete(copy.id);refresh().catch(()=>{});return;
      }
      // A malformed success cannot restart the same request in a tight loop.
      if(data.ok&&(!identifier(data.id)||data.type==='CDQ_REPORT_ENGINE_SAVE_V2754_RESULT'&&!validEngineReceiptV2755(copy,data)))data={...data,ok:false,message:'Confirmation Drive invalide. Vérifiez la synchronisation de ce rapport.'};
      // This exact server response confirms the original creation is no longer
      // at its destination. Network and permission failures remain pending.
      if(!data.ok&&data.type==='CDQ_OFFLINE_COPY_RESULT'&&String(data.message||'').trim()==='Le rapport a été déplacé ou supprimé.'){
        await retireCopyV2714(copy,'remote-deleted-or-moved');return;
      }
      // Only the bridge's exact account/client/target deletion fence is proof.
      // A missing-file message or an unconfirmed delete keeps the PDF pending.
      const confirmedTarget=data.confirmedDeletedV2749===true&&!data.ok&&data.type==='CDQ_OFFLINE_SAVE_RESULT'&&identifier(job.driveId)&&identifier(job.clientId)&&data.driveId===job.driveId&&data.clientId===job.clientId;
      if(confirmedTarget||await confirmedDeletionV2749(copy,data.ok&&identifier(data.id)?data.id:'')){
        if(stamp===epoch&&session===current&&validReadStamp(readStamp)){
          if(confirmedTarget)await put('state',{id:'deleted:'+current.email+':'+job.driveId,email:current.email,deletedAt:Date.now()});
          if(stamp===epoch&&session===current&&validReadStamp(readStamp))await retireCopyV2714(copy,'deleted');
        }return;
      }
      if(!data.ok&&isDeletedReportV2784(data)){const preserved=applyResult(copy,data);await put('copies',preserved);if(stamp===epoch&&session===current){clearRetryV2740(copy.id);pausedSyncV2740.add(copy.id);sentJobsV2740.delete(copy.id);status.textContent=DELETED_REPORT_MESSAGE_V2784;notifyDocument(preserved);await refresh();}return;}
      if(!data.ok&&job.uploadId&&copy.syncedUploadId===job.uploadId){clearRetryV2740(data.requestId);sentJobsV2740.delete(data.requestId);return;}
      if(!data.ok&&copy.unresolvedAncestorV20261103&&job.uploadId==='fields_'+copy.unresolvedAncestorV20261103.payload.requestId){
        const reason=String(data.message||'La réception de la sauvegarde précédente reste à vérifier.');
        const updated={...copy,status:'pending',error:reason};await put('copies',updated);
        if(stamp!==epoch||session!==current)return;
        notifyDocument(updated);
        if(retryableOfflineFailureV2792(data))retrySyncV2740(copy.id,stamp,current.email,reason,job.uploadId,engineUnavailable(data)||(!!job.uploadId&&data.code==='REPORT_PUBLICATION_PENDING'?'publishing':false));
        else{pausedSyncV2740.add(copy.id);blockedSyncV2819.add(copy.id);reportSyncFailureV2740(copy.id,reason,job.uploadId).catch(()=>{});}
        return;
      }
      if(!data.ok&&job.uploadId&&job.uploadId!==copy.uploadId){clearRetryV2740(data.requestId);sync(false,data.requestId).catch(()=>{});return;}
      if(stamp!==epoch||session!==current||!validReadStamp(readStamp))return;
      if(data.type==='CDQ_REPORT_ENGINE_SAVE_V2754_RESULT'&&copy.uploadId!==data.uploadId){
       if(data.ok&&validEngineReceiptV2755(copy,data)){await advanceDescendantV2816(copy,data);await journalV2816.markRequest(copy.email+'|'+copy.reportEngineV2754.reportId,String(data.uploadId).replace(/^fields_/,''),'confirmed');}
       sync(false,data.requestId).catch(()=>{});return;
      }
      const updated=applyResult(copy,data);await put('copies',updated);
      if(data.type==='CDQ_REPORT_ENGINE_SAVE_V2754_RESULT')await journalV2816.mark(copy.draftKeyV2816,data.ok?'confirmed':retryableOfflineFailureV2792(data)?'unconfirmed':'conflict',data.message||'');
      if(stamp!==epoch||session!==current||!validReadStamp(readStamp))return;
      if(await confirmedDeletionV2749(updated)){if(stamp===epoch&&session===current)await retireCopyV2714(updated,'deleted');return;}
      if(stamp!==epoch||session!==current)return;
      if(data.ok){
        clearRetryV2740(data.requestId);sentJobsV2740.delete(data.requestId);
        if(stamp===epoch){rememberNames(updated);if(updated.status==='synced'&&(!job.uploadId||updated.uploadId===job.uploadId))reportProgressV2749(updated,'saved','Rapport enregistré dans Drive.');notifyDocument(updated);}
        sync(false,data.requestId).catch(()=>{});
        resumePendingReports(current,stamp,data.requestId).catch(()=>{});
      }else{
        const reason=String(data.message||'La synchronisation reste en attente.');
        if(stamp===epoch){
          status.textContent=reason;notifyDocument(updated);
          // Only transient failures retry automatically. Permission, missing
          // client/folder and invalid PDF errors require user attention.
          if(retryableOfflineFailureV2792(data))
            retrySyncV2740(data.requestId,stamp,current.email,reason,job.uploadId,acceptedPublication3065(updated)?'receipt':engineUnavailable(data)||(!!job.uploadId&&data.code==='REPORT_PUBLICATION_PENDING'?'publishing':false));
          else{pausedSyncV2740.add(data.requestId);blockedSyncV2819.add(data.requestId);reportSyncFailureV2740(data.requestId,reason,job.uploadId).catch(()=>{});}
        }
      }
      refresh().catch(()=>{});
    }
  }
  launch.onclick=()=>{showPanelV2815();refresh().catch(e=>{status.textContent=e.message;});};
  // Start the guarded queue immediately; rendering and other local reads run
  // independently. Each copy keeps its existing flight and durable request ID.
  // Focus, visibilité et retour en ligne peuvent arriver dans le même tour.
  // Un changement d'accès ou de connectivité impose une nouvelle lecture.
  let resumeFlight3072;
  function resume(){
    const scope=JSON.stringify([epoch,readAccessVersion,session?.email,!!session?.canWrite,navigator.onLine]);
    if(resumeFlight3072?.scope===scope&&Date.now()-resumeFlight3072.at<3000)return resumeFlight3072.promise;
    const promise=resumeOfflineWorkV2819(sync,refresh).finally(()=>{
      if(resumeFlight3072?.promise===promise)resumeFlight3072=null;
    });
    resumeFlight3072={scope,promise,at:Date.now()};
    return promise;
  }
  window.addEventListener('online',()=>{
    const current=session,stamp=epoch;
    if(current?.canWrite)all('copies').then(rows=>{
      if(session!==current||epoch!==stamp)return;
      for(const row of rows)if(row.email===current.email&&taskCancellationInfoV2933(row)?.remoteOutcome==='unconfirmed')notifyCancellationV2933(row);
    }).catch(()=>{});
   });
  // Un événement online peut précéder la nouvelle session Drive ou la
  // libération du verrou natif. Ne relancer que les copies encore libres.
  let wakeTimer3088=0,wakeRound3088=0,wakeDeferred3088=null;
  function stopWake3088(){
    clearTimeout(wakeTimer3088);wakeTimer3088=0;wakeRound3088++;wakeDeferred3088=null;
  }
  function watchReconnect3088(){
    stopWake3088();
    const email=session?.email,round=wakeRound3088;
    if(!email||navigator.onLine===false)return;
    const delays=[1200,4000,12000,30000];
    function later(){
      if(!delays.length||round!==wakeRound3088)return;
      wakeTimer3088=setTimeout(async()=>{
        if(round!==wakeRound3088||navigator.onLine===false||session?.email!==email)return;
        if(document.hidden){
          // La reprise native a besoin d'une fenêtre visible. Conserver le
          // tour restant sans remettre à zéro les pauses ou les délais.
          delays.unshift(250);
          wakeDeferred3088=()=>{if(session?.email===email&&navigator.onLine!==false)later();};
          return;
        }
        if(pendingAccessTransitions||!allowed(email))return later();
        if(!session.canWrite)return;
        const idle=[...pendingWork.keys()].some(id=>!inflight.has(id)&&!retryTimersV2740.has(id)&&
          !pausedSyncV2740.has(id)&&!cancelFencesV2933.has(id));
        if(!idle)return;
        try{
          wakeVisibleQueueV2967(email);
          if(round===wakeRound3088&&session?.email===email&&allowed(email))await resume();
        }catch{ /* La file durable et ses erreurs restent consultables. */ }
        later();
      },delays.shift());
    }
    later();
  }
  function foreground3088(){
    if(document.hidden)return;
    const continuation=wakeDeferred3088;
    wakeDeferred3088=null;
    continuation?.();
    return resume();
  }
  window.addEventListener('offline',stopWake3088);
  window.addEventListener('pagehide',stopWake3088);
  window.addEventListener('online',()=>{resetRetriesV2740({transientOnly:true});wakeVisibleQueueV2967(session?.email);watchReconnect3088();return resume();});window.addEventListener('focus',foreground3088);
  document.addEventListener?.('visibilitychange',foreground3088);
  window.addEventListener('pageshow',event=>{if(event.persisted){watchReconnect3088();foreground3088();}});
  window.addEventListener('offline',()=>serial(refresh).catch(()=>{}));
  refresh().catch(()=>{});
  return {handle(data){
      if(data.type==='CDQ_OFFLINE_LOCK_V3025'){stopWake3088();this.lock();return Promise.resolve();}
      if(data.type==='CDQ_OFFLINE_SESSION'&&!receivedGrantV3025(data))return Promise.resolve();
      if(data.type==='CDQ_OFFLINE_SHOW_LOCAL')showPanelV2815();
      if(data.type==='CDQ_OFFLINE_TASK_CANCEL_V2933'&&session?.canWrite&&data.email===session.email&&typeof data.localId==='string'&&data.localId.length<=500)cancelFencesV2933.add(data.localId);
      const stamp=epoch,retirement=['CDQ_OFFLINE_REPORT_DELETED_V2714','CDQ_OFFLINE_REPORT_RETIRE_TARGET_V2714'].includes(data.type);
      // Stable creation preambles must not wait for a background refresh.
      if(data.type==='CDQ_OFFLINE_SESSION'&&session?.grant===currentGrantV3025()&&data.reannounceOnlyV2730===true&&!pendingAccessTransitions&&session&&appliedSession===session&&appliedOnline===navigator.onLine&&session.email===data.email&&session.canWrite===!!data.canWrite&&session.protocol===(Number(data.protocol)||0)&&session.reportEngineV2754===(data.reportEngineV2754===true))return Promise.resolve();
      const accessChange=data.type==='CDQ_OFFLINE_SESSION'&&typeof data.email==='string'&&data.email&&data.email.length<=320&&(pendingAccessTransitions||session?.grant!==currentGrantV3025()||session?.email!==data.email||session.canWrite!==!!data.canWrite||session.protocol!==(Number(data.protocol)||0)||session.reportEngineV2754!==(data.reportEngineV2754===true));
      if(accessChange){visibleContentV2790.replaceChildren();panelFingerprintV2790='';panelOwnerV2790='';status.textContent='Vérification de l’accès…';if(session?.email!==data.email)readAccountVersion++;readAccessVersion++;pendingAccessTransitions++;}
      const retirementTargets=retirement&&session?.canWrite&&(!data.email||data.email===session.email)?data.type==='CDQ_OFFLINE_REPORT_DELETED_V2714'?(Array.isArray(data.ids)&&data.ids.length<=500?data.ids.filter(identifier):[]):identifier(data.localId)?[data.localId]:[]:[];
      // Register confirmed deletions before asynchronous storage/receipt work.
      // Pending UI deletions never enter this protocol or this fence.
      if(data.type==='CDQ_OFFLINE_REPORT_DELETED_V2714')for(const id of retirementTargets)confirmedDeletedV2749.set('deleted:'+session.email+':'+id,{deletedAt:Date.now()});
      const retirementKeys=[...new Set(retirementTargets)].map(id=>'prepared:'+session.email+':'+id);
      for(const key of retirementKeys)readRetirementVersions.set(key,(readRetirementVersions.get(key)||0)+1);
      let job;
      if(data.type==='CDQ_OFFLINE_TASK_CANCEL_V2933'){
        const accessVersion=readAccessVersion;
        job=serialCopy(String(data.localId||''),()=>{if(stamp!==epoch||accessVersion!==readAccessVersion){cancelFencesV2933.delete(data.localId);return;}return handleNow(data,stamp);},true);
      }else if(['CDQ_OFFLINE_VERIFY_RECEIPT_V3070','CDQ_OFFLINE_RETRY_SYNC_V2741','CDQ_OFFLINE_FLUSH_BACKGROUND_V2746','CDQ_REPORT_ENGINE_SEND_STATE_V2754','CDQ_OFFLINE_REMOVE_SCOPE_V2755'].includes(data.type)){
        job=handleNow(data,stamp);
      }else if(['CDQ_OFFLINE_CREATE_LOCAL','CDQ_OFFLINE_PREFILL_V2642','CDQ_OFFLINE_COPY_RESULT','CDQ_OFFLINE_SAVE_RESULT','CDQ_OFFLINE_SYNC_PENDING_V2746','CDQ_REPORT_ENGINE_SAVE_V2754_RESULT','CDQ_REPORT_ENGINE_DATA_SAVED_V2754'].includes(data.type)){
        const accessVersion=readAccessVersion,foreground=session&&appliedSession===session&&!pendingAccessTransitions;
        const create=()=>{if(stamp!==epoch||accessVersion!==readAccessVersion)return;return serialCopy(String(data.requestId||''),()=>handleNow(data,stamp,{access:accessVersion,key:'creation:'+String(data.requestId||''),retirement:0}),true);};
        job=foreground?create():chain.then(create);
      }else if(['CDQ_OFFLINE_DOCUMENT_LIST','CDQ_OFFLINE_SHEET_LIST'].includes(data.type)){
        const accessVersion=readAccessVersion,foreground=session&&appliedSession===session&&!pendingAccessTransitions;
        const rejectCollections=message=>send({type:'CDQ_OFFLINE_DOCUMENT_RESULT',requestId:data.requestId,ok:false,message});
        const readCollections=(version=accessVersion,retried=false)=>{
          if(stamp!==epoch||version!==readAccessVersion)return;
          // A cloud acknowledgment refreshes these read-only collections. It
          // must not wait behind the unrelated hidden-panel profile refresh.
          // Session initialization and announced access changes retain their
          // ordered path; a transition during storage still fences the reply.
          if(!session){rejectCollections('La session hors ligne n’est pas encore prête. Réessayez.');return;}
          const owner=session.email,accountVersion=readAccountVersion,readStamp={access:version,key:'collections:'+owner,retirement:0,collection:true,replied:false};
          return handleNow(data,stamp,readStamp).then(()=>{
            if(readStamp.replied||stamp!==epoch||accountVersion!==readAccountVersion||session?.email!==owner||version===readAccessVersion)return;
            // The old snapshot was fenced by an access announcement. Read it
            // afresh once, only after the same account's session is applied.
            if(retried){rejectCollections('La session hors ligne a changé pendant la lecture. Réessayez.');return;}
            return chain.then(()=>afterAccessTransitions(true,owner,accountVersion));
          });
        };
        const afterAccessTransitions=(retried=false,owner=null,accountVersion=readAccountVersion)=>{
          if(stamp!==epoch||accountVersion!==readAccountVersion)return;
          // Startup may repeat an announcement while its first application is
          // still queued. Capture the applied version after those transitions;
          // repeating the same session must not discard an unanswered list.
          if(pendingAccessTransitions)return chain.then(()=>afterAccessTransitions(retried,owner,accountVersion));
          if(owner&&session?.email!==owner)return;
          if(owner&&appliedSession!==session){rejectCollections('La session hors ligne n’est pas encore prête. Réessayez.');return;}
          return readCollections(readAccessVersion,retried);
        };
        job=!session&&!pendingAccessTransitions?Promise.resolve(readCollections()):foreground?readCollections():chain.then(afterAccessTransitions);
      }else if(['CDQ_OFFLINE_DOCUMENT_GET','CDQ_OFFLINE_DOCUMENT_EDIT'].includes(data.type)){
        const accessVersion=readAccessVersion;
        const foreground=session&&appliedSession===session&&!pendingAccessTransitions;
        const readForeground=()=>{
          if(stamp!==epoch||accessVersion!==readAccessVersion)return;
          const id='prepared:'+String(session?.email||'')+':'+data.fileId;
          const readStamp={access:accessVersion,key:id,retirement:readRetirementVersions.get(id)||0};
          const readCopy=()=>{
            if(stamp!==epoch||!validReadStamp(readStamp))return;
            return serialCopy(id,()=>handleNow(data,stamp,readStamp),true);
          };
          // Retirements register their per-copy writes after scanning storage.
          // Await this target's fence before joining copyJobs to avoid a cycle.
          const retirements=[...(retirementJobs.get(id)||[])];
          return retirements.length?Promise.all(retirements.map(p=>p.catch(()=>{}))).then(readCopy):readCopy();
        };
        job=foreground?readForeground():chain.then(readForeground);
      }else{
        const id=data.type==='CDQ_OFFLINE_LOCAL_RETIRE_V2714'?data.localId:data.fileId?'prepared:'+String(session?.email||'')+':'+data.fileId:/^CDQ_OFFLINE_(?:CREATE_LOCAL|PREFILL_V2642|COPY_RESULT|SAVE_RESULT|CANCELLED_CREATION_V2714|CANCELLED_DELETE_V2714_RESULT)$/.test(data.type)?data.requestId:'';
        job=retirement?handleNow(data,stamp):id?serialCopy(id,()=>handleNow(data,stamp)):serial(()=>handleNow(data,stamp));
      }
      if(accessChange)job.finally(()=>{pendingAccessTransitions--;}).catch(()=>{});
      for(const key of retirementKeys){
        const jobs=retirementJobs.get(key)||new Set();jobs.add(job);retirementJobs.set(key,jobs);
        job.finally(()=>{jobs.delete(job);if(!jobs.size&&retirementJobs.get(key)===jobs)retirementJobs.delete(key);}).catch(()=>{});
      }
      return job.catch(e=>{status.textContent=e.message||String(e);});
    },
    lock(){stopWake3088();profile=null;cancelFencesV2933.clear();localReaderSessionsV2761.close();epoch++;confirmedDeletedV2749.clear();session=null;appliedSession=null;appliedOnline=null;localEmail='';for(const job of inflight.values())clearTimeout(job.timer);inflight.clear();resetRetriesV2740();sentJobsV2740.clear();requested.clear();readers.clear();creationDownloads.clear();identityDownloads.clear();destinationNames.clear();pendingWork.clear();copyIdentities.clear();sessionStorage.clear();visibleContentV2790.replaceChildren();status.textContent='';panelOwnerV2790='';panelFingerprintV2790='';panel.hidden=true;},refresh};
}

