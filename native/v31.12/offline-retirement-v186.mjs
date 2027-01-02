import {withRetirementWrite} from './offline-retirement-lock-v186.mjs';
export {withRetirementLocks} from './offline-retirement-lock-v186.mjs';
import {journalDraftEventV3045} from './reader-draft-journal-v3045.mjs';
import {createEditJournalV2816} from './report-edit-guard-v2816.mjs';
import {createReportEngineStorageV20261028} from './report-engine-storage-20261028.mjs';

export const RETIREMENT_DELAY=12*60*60*1000;
// Phase 1.1 (E5), règle révisée par la revue de minuit (décision de
// Jean-pierre, 2026-12-23 21 h 06) : « préparé ou confirmé un jour,
// valide jusqu'à la fin du lendemain » — les copies hors ligne expirent
// au minuit local qui TERMINE le lendemain de leur confirmation, et non
// à la fin de la journée même (une confirmation à 23 h 30 ne reçoit plus
// 30 minutes de vie). Le retrait reste conditionné à toutes les
// vérifications existantes (copies propres et synchronisées, dernière
// révision confirmée dans Drive, aucun brouillon, aucune action en file,
// aucun enregistrement moteur en attente) : un travail non synchronisé
// bloque toujours le retrait, quelle que soit l'heure et quel que soit
// le nombre de jours écoulés.
export const retirementDueAtV3042=confirmedAt=>{const d=new Date(confirmedAt);d.setHours(24,0,0,0);d.setDate(d.getDate()+1);return d.getTime();};
const prefix=email=>'v186-group|'+email+'|';
const memberKey=(email,id)=>'v186-member|'+email+'|'+id;
const preparedKey=(email,id)=>'prepared:'+email+':'+id;
const sheetKey=(email,id)=>'sheet:'+email+':'+id;
const validId=id=>typeof id==='string'&&/^[\w-]+$/.test(id);
const uncertain='La dernière version du lot reste à vérifier. Les copies sont conservées.';
const sheetHeld='Copie du classeur conservée : sa copie complète n’a pas pu être confirmée sur cet appareil.';
const pending='Des modifications, un brouillon ou une synchronisation restent en cours.';
const draftPending='Un brouillon de rapport non enregistré reste sur cet appareil. Le lot est conservé.';
const hold=message=>{throw Error(message);};
export function retirementDatabase(){
  return new Promise((resolve,reject)=>{
    const q=indexedDB.open('cdq-offline-templates-v1',1);
    q.onupgradeneeded=()=>{for(const n of ['state','destinations','copies'])q.result.createObjectStore(n,{keyPath:'id'});};
    q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);
  });
}
const read=req=>new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
// The operation only awaits IDB requests, so its continuations run inside the transaction.
async function transaction(open,names,mode,operation){
  const db=await open();
  try{
    const tx=db.transaction(names,mode);
    const finished=new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onerror=tx.onabort=()=>reject(tx.error||Error('Stockage local indisponible.'));});
    let value;
    try{value=await operation(tx);}catch(error){try{tx.abort();}catch{}await finished.catch(()=>{});throw error;}
    await finished;return value;
  }finally{db.close();}
}
export async function registerRetirementBatch(email,clientId,files,guard,now=Date.now()){
  const members=[...new Map(files.map(f=>[String(f.id),{id:String(f.id),sheet:f.type==='GOOGLE_SHEETS',name:String(f.nom||f.name||f.id)}])).values()];
  if(!email||!validId(clientId)||!members.length||members.some(m=>!validId(m.id)))return hold('Le lot ne peut pas être identifié.');
  const id=prefix(email)+crypto.randomUUID();
  await withRetirementWrite(email,()=>transaction(retirementDatabase,['state'],'readwrite',async tx=>{
    guard();const state=tx.objectStore('state');
    const previous=await Promise.all(members.map(f=>read(state.get(memberKey(email,f.id)))));guard();
    state.add({id,email,clientId,members,startedAt:now,phase:'active',dueAt:0,confirmedAt:0});
    for(const f of members)state.put({id:memberKey(email,f.id),batch:id,startedAt:now,clientId});
    for(const old of new Set(previous.map(r=>r?.batch).filter(Boolean)))refreshDeadline(state,old,false);
  }));return id;
}
function facts(c){
  if(!c)return null;
  if(c.kind==='sheet')return sheetFactsV3042(c);
  if(c.kind!=='prepared')return null;
  const revision=c.revision,version=c.editVersion||0,upload=c.uploadId||'';
  return {id:c.driveId,email:c.email,clientId:c.destination?.clientId,batch:c.retirementBatchV186,revision,version,upload,
    baseline:c.retirementBaselineV186,receipt:c.retirementReceiptV186,
    clean:!c.removed&&c.status==='synced'&&!!revision&&upload===(c.syncedUploadId||'')&&(!c.filledDriveId||c.driveId===c.filledDriveId)&&
      !(c.error||c.pendingSaveId||c.driveUploadErrorV2740||c.remoteDeletedV2784||c.unresolvedAncestorV20261103||c.taskCancellationV2933||c.engineDeletionV2754||c.cancelledDriveId||c.creationTransferV2751)};
}
// Phase 1.1d : les faits d'un classeur. Un classeur préparé est un
// instantané EN LECTURE SEULE : il naît uniquement du téléchargement
// vérifié de prepareSheetV2863, et aucun chemin du code ne le modifie ni
// ne le téléverse. Il ne peut donc porter aucun travail local non
// sauvegardé — c'est la question exacte à laquelle les faits d'un PDF
// répondent par « propre + reçu ou baseline ». Sa confirmation, c'est la
// preuve posée à la préparation et portée par la copie de la coquille :
// copie complète vérifiée (verifiedCompleteV2914), preuve d'écriture relue
// (snapshotProofV2864), révision Drive et heure de l'instantané. Sans ces
// champs (préparation antérieure à cette preuve), pas de confirmation :
// la copie est conservée, jamais devinée. Le drapeau « confirmed » de
// l'entrée de la coquille n'est PAS un signal : il n'est que recopié
// d'une entrée précédente et rien ne le pose jamais à vrai.
function sheetFactsV3042(c){
  const savedAt=Number(c.snapshotSavedAtV3042)||0;
  return {sheet:true,id:c.driveId,email:c.email,clientId:c.destination?.clientId,batch:c.retirementBatchV186,
    revision:String(c.snapshotRevisionV3042||''),savedAt,proof:String(c.snapshotProofV2864||''),
    clean:!c.removed&&c.verifiedCompleteV2914===true&&!!c.snapshotProofV2864&&savedAt>0&&!!c.snapshotRevisionV3042};
}
// This metadata sharing the same transaction as the application's copy compare-and-swap avoids reading PDF bytes on startup.
export function projectRetirementCopy(tx,prior,next){
  const copy=next?.kind==='prepared'||next?.kind==='sheet'?next:prior?.kind==='prepared'||prior?.kind==='sheet'?prior:null;
  if(!copy||!copy.retirementBatchV186&&!prior?.retirementBatchV186)return;
  const state=tx.objectStore('state'),request=state.get(memberKey(copy.email,copy.driveId));
  request.onsuccess=()=>{const row=request.result;
    if(row&&(row.batch===copy.retirementBatchV186||row.batch===prior?.retirementBatchV186))writeMember(state,{...row,facts:facts(next)});
  };
}
const sameBasis=(f,p)=>!!p&&p.nativeRevision===f.revision&&p.version===f.version&&p.upload===f.upload;
const proof=(f,source,requestId,revision,at)=>({source,requestId,revision,at,nativeRevision:f.revision,version:f.version,upload:f.upload});
export function recordRetirementReceipt(original,updated,data,now=Date.now()){
  const f=facts(updated);
  if(!f?.batch||!f.clean||!data.ok||data.id!==f.id||!data.revision||data.revision!==f.revision||!data.uploadId||data.uploadId!==f.upload||data.uploadId!==original.uploadId||
     !['CDQ_OFFLINE_SAVE_RESULT','CDQ_REPORT_ENGINE_SAVE_V2754_RESULT'].includes(data.type))return updated;
  const old=original.retirementReceiptV186;
  if(old?.requestId===data.uploadId&&old.revision===data.revision&&sameBasis(f,old))return updated;
  return {...updated,retirementReceiptV186:proof(f,'pdf',data.uploadId,data.revision,now)};
}
export function recordLegacyRetirement(original,updated,data,now=Date.now()){
  const f=facts(updated);
  if(!f?.clean||!f.batch||!data.saveId||data.email!==f.email||data.fileId!==f.id||data.clientId!==f.clientId||!data.revision||data.revision!==f.revision)return updated;
  const old=original.retirementReceiptV186;
  if(old?.requestId===data.saveId&&old.revision===data.revision&&sameBasis(facts(original),old))return original;
  return {...updated,retirementReceiptV186:proof(f,'legacy',data.saveId,data.revision,now)};
}

// A report observation or the replay of a save made before preparation is not a new save.
export function observeRetirementEngine(detail,guard,now=Date.now()){
  const {owner,clientId,saveId,pdf}=detail||{},id=detail?.sourceId;
  if(!owner||!validId(id)||!saveId||!clientId)return Promise.resolve();
  return withRetirementWrite(owner,()=>transaction(retirementDatabase,['state'],'readwrite',async tx=>{
    const state=tx.objectStore('state'),row=await read(state.get(memberKey(owner,id)));guard();
    if(!row?.facts?.clean||row.facts.batch!==row.batch||row.clientId!==clientId)return;
    const saved=Number(detail.savedAt)||0,recent=saved>=row.startedAt&&saved>0;
    if(detail.pending===true){
      if(!recent&&(saved||detail.dataSaved!==false))return;
      if(row.engine?.requestId===saveId||row.intent&&saved&&saved<row.intent.savedAt)return;
      row.intent={id:saveId,savedAt:saved||now};writeMember(state,row);return;
    }
    if(!detail.reportId||detail.dataSaved!==true&&detail.confirmedPublicationV186!==true||pdf?.status!=='confirmed'||pdf.fileId!==id||!pdf.driveRevision||!Number.isSafeInteger(detail.revision)||detail.revision<1||pdf.revision!==detail.revision)return;
    if(row.intent&&row.intent.id!==saveId||!row.intent&&!recent||row.engine?.reportRevision>detail.revision)return;
    if(row.engine?.requestId===saveId&&row.engine.revision===pdf.driveRevision)return;
    row.engine={...proof(row.facts,'engine',saveId,pdf.driveRevision,now),reportRevision:detail.revision,reportId:detail.reportId};
    row.intent=null;writeMember(state,row);
  }));
}
// Phase 1.1d : la règle de Jean-pierre (2026-12-23 20 h 36) — à l'échéance,
// le retrait se juge FICHIER PAR FICHIER : chaque fichier confirmé part,
// chaque fichier non confirmé RESTE, et seulement lui (le plan porte les
// deux listes : files = ce qui part, held = ce qui reste et pourquoi).
// Un PDF est confirmé comme avant (faits propres + reçu de sauvegarde, ou
// baseline de préparation intacte); un classeur, instantané en lecture
// seule incapable de porter du travail local, est confirmé par la preuve
// de sa copie vérifiée (sheetFactsV3042), et son horloge est l'heure de
// l'instantané. L'ancienne exclusion totale des lots contenant un classeur
// disparaît : elle gardait même les PDF confirmés du même lot.
export function evaluateRetirementBatchV3042(g,rows){
  const result={id:g.id,email:g.email,clientId:g.clientId,phase:g.phase,startedAt:g.startedAt,names:g.members.map(m=>m.name||m.id),files:[],held:[],dueAt:0,confirmedAt:0,message:''};
  if(g.phase==='mirrors')return {...result,files:g.files,dueAt:g.dueAt};
  let confirmedAt=0;
  for(const [i,m] of g.members.entries()){
    const row=rows[i],f=row?.facts;
    if(m.sheet){
      if(!f?.sheet||!f.clean||row.batch!==g.id||f.batch!==g.id||f.id!==m.id||f.email!==g.email||f.clientId!==g.clientId||row.intent){
        result.held.push({id:m.id,name:m.name||m.id,sheet:true,message:sheetHeld});continue;
      }
      confirmedAt=Math.max(confirmedAt,f.savedAt);
      result.files.push({id:m.id,sheet:true,nativeRevision:f.revision,version:0,upload:'',revision:f.revision,receipt:null,snapshotProofV2864:f.proof,savedAt:f.savedAt});
      continue;
    }
    if(!f?.clean||row.batch!==g.id||f.batch!==g.id||f.id!==m.id||f.email!==g.email||f.clientId!==g.clientId||row.intent){
      result.held.push({id:m.id,name:m.name||m.id,message:uncertain});continue;
    }
    const receipts=[f.receipt,row.engine].filter(p=>sameBasis(f,p)&&Number.isFinite(p.at)&&p.at>=g.startedAt&&p.revision&&p.requestId).sort((a,b)=>b.at-a.at);
    const p=receipts[0];
    if(!p&&(!f.baseline||f.upload||f.baseline.revision!==f.revision||f.baseline.version!==f.version)){
      result.held.push({id:m.id,name:m.name||m.id,message:uncertain});continue;
    }
    if(p)confirmedAt=Math.max(confirmedAt,p.at);
    result.files.push({id:m.id,nativeRevision:f.revision,version:f.version,upload:f.upload,revision:p?.revision||f.revision,receipt:p||null});
  }
  if(confirmedAt)result.confirmedAt=confirmedAt;
  if(result.files.length&&confirmedAt)return {...result,dueAt:retirementDueAtV3042(confirmedAt)};
  if(result.held.length)return {...result,message:result.held[0].message};
  return {...result,message:'En attente de la confirmation Drive de la dernière sauvegarde.'};
}
// Phase 1.1d : détache les fichiers confirmés d'un plan partiel dans un
// sous-lot qui suit ensuite le chemin de retrait existant, inchangé. Le
// lot d'origine garde les fichiers non confirmés et reste actif : ils
// seront réévalués à chaque passage et retirés quand leur confirmation
// arrivera. Une seule transaction (état + copies) : les lignes des
// membres déplacés pointent le sous-lot, leurs copies canoniques portent
// son identifiant, et leurs faits sont reprojetés depuis ces copies.
export function splitRetirementBatchV3042(plan,guard){
  if(!plan.held?.length||!plan.files?.length)return Promise.resolve(plan);
  return withRetirementWrite(plan.email,()=>transaction(retirementDatabase,['state','copies'],'readwrite',async tx=>{
    const state=tx.objectStore('state'),copies=tx.objectStore('copies'),g=await read(state.get(plan.id));guard();
    if(!g||g.email!==plan.email||g.phase!=='active')return hold(uncertain);
    const rows=await readMembers(state,g);
    const actual=await Promise.all(g.members.map(m=>read(copies.get(m.sheet?sheetKey(g.email,m.id):preparedKey(g.email,m.id)))));
    const check=evaluateRetirementBatchV3042(g,rows.map((r,i)=>({...r,facts:facts(actual[i])})));
    if(!check.dueAt||check.dueAt!==plan.dueAt||JSON.stringify(check.files)!==JSON.stringify(plan.files))return hold(uncertain);
    const ids=new Set(plan.files.map(f=>f.id));
    const moving=g.members.filter(m=>ids.has(m.id)),staying=g.members.filter(m=>!ids.has(m.id));
    if(!moving.length||!staying.length)return hold(uncertain);
    const subId=prefix(g.email)+crypto.randomUUID();
    state.add({id:subId,email:g.email,clientId:g.clientId,members:moving,startedAt:g.startedAt,phase:'active',dueAt:plan.dueAt,confirmedAt:plan.confirmedAt||0,hasReceipt:true});
    state.put({...g,members:staying});
    for(const [i,m] of g.members.entries()){
      if(!ids.has(m.id))continue;
      const moved=actual[i]?{...actual[i],retirementBatchV186:subId}:null;
      if(moved)copies.put(moved);
      state.put({...rows[i],batch:subId,facts:facts(moved)||rows[i].facts});
    }
    guard();
    return {...plan,id:subId,names:moving.map(m=>m.name||m.id),held:[]};
  }));
}
function writeMember(state,row){
  state.put(row);refreshDeadline(state,row.batch,!!(row.facts?.receipt||row.engine||row.facts?.sheet&&row.facts?.clean));
}
// Maintenance is metadata-only. A preparation with no real acknowledgment never starts a countdown.
function refreshDeadline(state,batch,hasReceipt){
  const request=state.get(batch);
  request.onsuccess=()=>{
    const g=request.result;if(!g||g.phase!=='active'||!hasReceipt&&!g.hasReceipt&&!g.dueAt)return;
    const rows=[];let remaining=g.members.length;
    for(const [i,m] of g.members.entries()){
      const member=state.get(memberKey(g.email,m.id));member.onsuccess=()=>{
        rows[i]=member.result;if(--remaining)return;
        const plan=evaluateRetirementBatchV3042(g,rows);
        if(!g.hasReceipt||g.dueAt!==plan.dueAt)state.put({...g,hasReceipt:true,dueAt:plan.dueAt,confirmedAt:plan.confirmedAt||0});
      };
    }
  };
}
const readMembers=(state,g)=>Promise.all(g.members.map(m=>read(state.get(memberKey(g.email,m.id)))));
// Un retrait manuel confirmé conserve le témoin dans IndexedDB. Il ne
// constitue plus un fichier à retirer. Filtrer uniquement les avis, sans
// modifier les lots ni les contrôles de protection du retrait automatique.
export function removedLocally3097(g,m,row,c){
  return !!c&&g.phase==='active'&&row?.batch===g.id&&!row.intent&&c.email===g.email&&
    c.destination?.clientId===g.clientId&&c.driveId===m.id&&c.retirementBatchV186===g.id&&
    c.removed===true&&!c.autoRetiredBatchV186&&!c.pendingSaveId&&!c.driveUploadErrorV2740&&
    !c.error&&!c.taskCancellationV2933&&!c.engineDeletionV2754&&!c.creationTransferV2751&&
    (m.sheet?c.kind==='sheet':c.kind==='prepared'&&c.retirementReason==='offline-local-only'&&
      c.status==='retired'&&!!c.retiredAt&&(c.uploadId||'')===(c.syncedUploadId||''));
}
export function retirementPlans(email,guard){
  return transaction(retirementDatabase,['state','copies'],'readonly',async tx=>{
    const state=tx.objectStore('state'),start=prefix(email),groups=await read(state.getAll(IDBKeyRange.bound(start,start+'\uffff')));
    const owners=new Map(groups.filter(g=>g.email===email).map(g=>[g.id,g]));
    const plans=await Promise.all(groups.filter(g=>g.email===email&&g.phase!=='done').map(async g=>{
      const rows=await readMembers(state,g),plan=evaluateRetirementBatchV3042(g,rows);
      if(!plan.held.length)return plan;
      const byId=new Map(g.members.map((m,i)=>[m.id,rows[i]]));
      const notices=await Promise.all(plan.held.map(async m=>{
        const row=byId.get(m.id),owner=owners.get(row?.batch);
        // Un même fichier peut avoir été préparé de nouveau. Seul le
        // dernier lot ayant effectivement repris ce membre peut en parler.
        if(owner&&owner.id!==g.id&&owner.clientId===g.clientId&&owner.members.some(f=>f.id===m.id))return null;
        if(row?.batch!==g.id||row.intent||row.facts?.clean)return m;
        const copy=await read(tx.objectStore('copies').get(m.sheet?sheetKey(email,m.id):preparedKey(email,m.id)));
        return removedLocally3097(g,m,row,copy)?null:m;
      }));
      plan.notices3097=notices.filter(Boolean);
      return plan;
    }));
    guard();return plans;
  });
}
export async function verifyRetirementWork(plan,store=globalThis.localStorage){
  const ids=new Set(plan.files.map(f=>f.id));
  const engine=await createReportEngineStorageV20261028().metadata(plan.email,plan.clientId);
  const rows=engine.filter(r=>ids.has(r.context?.fileId)||ids.has(r.pdf?.fileId));
  if(rows.some(r=>r.pending||r.blocked||r.error||r.deleted||r.remoteDeletedV2784))return hold(pending);
  const reportIds=new Set(rows.map(r=>r.context.reportId));
  for(const f of plan.files){
    const p=f.receipt;if(p?.source!=='engine')continue;
    reportIds.add(p.reportId);const r=rows.find(r=>r.context?.reportId===p.reportId);
    if(r&&(r.payload?.requestId!==p.requestId||r.pdf?.status!=='confirmed'||r.pdf?.fileId!==f.id||r.pdf?.driveRevision!==p.revision||r.pdf?.revision!==p.reportRevision))return hold(uncertain);
  }
  for(const draft of await createEditJournalV2816().list(plan.email)){
    if(reportIds.has(draft.reportId)||ids.has(draft.record?.context?.fileId)||ids.has(draft.record?.pdf?.fileId))return hold(pending);
  }
  for(let i=0;i<store.length;i++){
    const key=store.key(i),start='cdq-reader-draft-v2767:';if(!key?.startsWith(start))continue;
    // Lot G-2 : les deux formes de clé portent le fichier — [owner, fileId]
    // (stable) et [owner, sessionId, fileId] (ancien format). L'ancien
    // balayage ne lisait que la troisième position : un brouillon stable
    // ne retenait pas le lot. La retenue nomme maintenant sa cause et la
    // journalise au lieu du message générique silencieux.
    let parts;try{parts=JSON.parse(key.slice(start.length));}catch{continue;}
    if(!Array.isArray(parts))continue;
    const id=parts.length===3?parts[2]:parts[1];
    if(parts[0]!==plan.email.toLowerCase()||!ids.has(id))continue;
    let draft=null;try{draft=JSON.parse(store.getItem(key)||'null');}catch{draft=null;}
    if(draft?.dirty){
      journalDraftEventV3045(store,{owner:plan.email,cause:'retraite-retenue',identity:key.slice(start.length),
        fileId:id,clientId:plan.clientId,draftAt:draft.at});
      return hold(draftPending);
    }
  }
}
export async function verifyRetirementDrive(plan,metadata,guard){
  for(const f of plan.files){
    // Un classeur n'a pas de métadonnées PDF comparables dans le code, et
    // sa copie en lecture seule ne peut porter aucun travail à protéger :
    // sa confirmation est la preuve de l'instantané vérifié, pas Drive.
    // Ne pas deviner une comparaison entre services distincts.
    if(f.sheet)continue;
    guard();const meta=await metadata(f.id);guard();
    if(!meta||meta.id!==f.id||meta.clientId!==plan.clientId||!meta.revision||meta.revision!==f.revision||meta.trashed||meta.deleted)return hold('La dernière révision du PDF n’a pas été confirmée dans Drive. Le lot est conservé.');
  }
}
// Apply to all selected canonical rows atomically, comparing current revisions and every guard again.
export function retireCanonicalBatch(plan,{database,retire,guard,busy},now=Date.now()){
  return transaction(database,['state','copies'],'readwrite',async tx=>{
    const state=tx.objectStore('state'),copies=tx.objectStore('copies'),g=await read(state.get(plan.id));guard();
    if(!g||g.email!==plan.email||g.phase!=='active')return hold(uncertain);
    const rows=await readMembers(state,g),actual=await Promise.all(g.members.map(m=>read(copies.get(m.sheet?sheetKey(g.email,m.id):preparedKey(g.email,m.id)))));
    const check=evaluateRetirementBatchV3042(g,rows.map((r,i)=>({...r,facts:facts(actual[i])})));
    if(!check.dueAt||check.dueAt>now||check.dueAt!==plan.dueAt||JSON.stringify(check.files)!==JSON.stringify(plan.files))return hold(uncertain);
    const ids=new Set(check.files.map(f=>f.id));
    await new Promise((resolve,reject)=>{
      const cursor=copies.openCursor();cursor.onerror=()=>reject(cursor.error);cursor.onsuccess=()=>{
        const item=cursor.result;if(!item){resolve();return;}const c=item.value;
        const related=c.email===g.email&&[c.driveId,c.filledDriveId,c.reportEngineV2754?.fileId].some(id=>ids.has(id));
        if(related&&(busy(c.id)||c.kind!=='prepared'&&c.kind!=='sheet'&&((!c.removed&&(c.status!=='synced'||c.error||c.uploadId!==c.syncedUploadId||c.remoteDeletedV2784||c.unresolvedAncestorV20261103||c.taskCancellationV2933))||c.engineDeletionV2754&&!c.engineDeleteConfirmedV2754||c.cancelledDriveId&&!c.cancelledDeleteConfirmed))){reject(Error(pending));return;}
        item.continue();
      };
    });
    guard();if(actual.some(c=>busy(c.id)))return hold(pending);
    for(const c of actual){
      const removed={...retire(c,g.email,now),autoRetiredBatchV186:g.id};
      for(const k of ['pdfBytesV2664','pdfTypeV2664','templateBytesV2664','templateSameV2664'])delete removed[k];
      copies.put(removed);
    }
    state.put({...g,phase:'mirrors',dueAt:plan.dueAt,retiredAt:now,files:plan.files});
  });
}
export function retirementMirrors(plan,{open,storeName,queueKey,fileKey,backupIndexKey,backupKey,guard},remove=false){
  return transaction(open,[storeName],remove?'readwrite':'readonly',async tx=>{
    const store=tx.objectStore(storeName),files=plan.files,ids=new Set(files.map(f=>f.id));
    const [queue,...records]=await Promise.all([read(store.get(queueKey)),...files.map(f=>read(store.get(fileKey(f))))]);guard();
    if(queue&&(!Array.isArray(queue.actions)||queue.actions.some(a=>(ids.has(a.targetId)||ids.has(a.fileId))&&(!a.owner||a.owner===plan.email))))return hold(pending);
    if(backupIndexKey&&backupKey){
      const index=await read(store.get(backupIndexKey));
      if(index&&!Array.isArray(index.ids))return hold(uncertain);
      for(const id of index?.ids||[]){
        const backup=await read(store.get(backupKey(id)));
        if(backup?.owner===plan.email&&ids.has(backup.targetId)&&Math.max(Number(backup.createdAt)||0,Number(backup.retiredAt)||0)>=plan.startedAt)return hold(pending);
      }
    }
    guard();
    for(const [i,f] of files.entries()){
      const r=records[i];if(!r)continue;
      if(f.sheet){
        // L'instantané du classeur : on ne retire que CELUI qui a été
        // confirmé au plan (même preuve d'écriture). Un instantané
        // repréparé depuis (preuve différente) bloque le retrait et le
        // lot sera réévalué au prochain passage.
        if(r.fileId!==f.id||r.clientId!==plan.clientId||r.verifiedCompleteV2914!==true||r.snapshotProofV2864!==f.snapshotProofV2864)return hold(uncertain);
        if(remove)store.delete(fileKey(f));
        continue;
      }
      if(r.id!==f.id||r.clientId!==plan.clientId||r.pendingSaveId||r.driveUploadErrorV2740||r.error||r.conflict||r.remoteDeletedV2784||r.taskCancellationV2933||
        r.retirementBatchV186&&r.retirementBatchV186!==plan.id||r.revision!==f.nativeRevision&&r.revision!==f.revision||Number(r.localEditVersionV2660||0)>f.version)return hold(uncertain);
      if(remove&&(r.offlineSelected===true||r.offlinePrepared===true&&r.retirementBatchV186===plan.id))store.delete(fileKey(f));
    }
  });
}
export function finishRetirement(plan,guard){
  return transaction(retirementDatabase,['state'],'readwrite',async tx=>{
    const state=tx.objectStore('state'),g=await read(state.get(plan.id));guard();
    if(g?.phase!=='mirrors'||g.email!==plan.email||g.dueAt!==plan.dueAt)return hold(uncertain);
    state.put({...g,phase:'done'});
  });
}

export function allowRetirementMirror(email,id,data) {
  if(data.offlineSelected!==true||data.pendingSaveId||data.error||data.driveUploadErrorV2740)return true;
  return transaction(retirementDatabase,['state'],'readonly',async tx=>{
    const state=tx.objectStore('state'),row=await read(state.get(memberKey(email,id)));
    if(!row)return true;
    const g=await read(state.get(row.batch));
    return !g||g.phase==='active'&&(!data.retirementBatchV186||data.retirementBatchV186===g.id);
  });
}
export function assertRetirementClaims(plan,guard){
  return transaction(retirementDatabase,['state','copies'],'readonly',async tx=>{
    const state=tx.objectStore('state'),g=await read(state.get(plan.id));
    if(!g||g.email!==plan.email||g.phase==='done')return hold(uncertain);
    const rows=await readMembers(state,g);guard();
    if(rows.some(r=>r?.batch!==g.id))return hold(uncertain);
    if(g.phase==='mirrors'){
      const copies=tx.objectStore('copies'),raw=await Promise.all(g.members.map(m=>read(copies.get(m.sheet?sheetKey(g.email,m.id):preparedKey(g.email,m.id)))));
      guard();if(raw.some(c=>!c?.removed||c.autoRetiredBatchV186!==g.id))return hold(uncertain);
    }
  });
}
