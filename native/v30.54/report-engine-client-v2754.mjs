import {unchangedListBasis2970} from './list-save-impact-v2970.mjs';
import {ownReceiptAdvanceV20261103,captureUnresolvedAncestorV20261103,validUnresolvedAncestorV20261103} from './report-receipt-continuity-v20261103.mjs';
import {createEditJournalV2816,recordTokenV2816,editBasisV2816,conflictV2816,descendantV2816,sameIntentV2816} from './report-edit-guard-v2816.mjs';
import {createReportEngineStorageV20261028} from './report-engine-storage-20261028.mjs';
import {DELETED_REPORT_MESSAGE_V2784,isDeletedReportV2784,recoveryContextV2784,recoveryNameV2784} from './deleted-report-v2784.mjs';
import {observedReportStateV2784} from './file-observation-v2784.mjs';
import {prepareReportPdfV2759,savePreparedV378,preparedRefusalV378} from './prepared-report-pdf-v2759.mjs';
export function reportSaveFailureV2979(error,record){
  const raw=String(error?.message||error||''),code=/^[A-Z][A-Z0-9_]{2,70}$/.test(error?.code||'')?error.code:/^[A-Z][A-Z0-9_]{2,70}$/.test(raw)?raw:'';
  const messages={
    TEMPLATE_UNAPPROVED:'Ce modèle de rapport n’est pas encore accepté par le serveur. Vos réponses sont conservées sur cet appareil.',
    TEMPLATE_RETIRED:'Le serveur demande une mise à jour du modèle. Vos réponses sont conservées; le rapport ne doit pas être recréé.',
    TEMPLATE_UNAVAILABLE:'Le modèle du rapport est temporairement indisponible sur le serveur. Vos réponses sont conservées.',
    TEMPLATE_INTEGRITY:'La vérification du modèle a échoué sur le serveur. Vos réponses sont conservées.'
  };
  const message=messages[code]||raw||'La sauvegarde du rapport reste à confirmer. Vos réponses sont conservées.';
  const details={code:code||'SAVE_UNCONFIRMED',at:Date.now()};
  for(const [key,value] of Object.entries({reportId:record?.context?.reportId,requestId:record?.payload?.requestId,serverRequestId:error?.requestId,cfRay:error?.cfRay}))if(typeof value==='string'&&/^[a-zA-Z0-9_-]{8,100}$/.test(value))details[key]=value;
  const status=error?.httpStatus??error?.status;if(Number.isInteger(status)&&status>=400&&status<=599)details.httpStatus=status;
  return {message,code:code||String(error?.code||''),details,blocked:['TEMPLATE_UNAPPROVED','TEMPLATE_RETIRED','TEMPLATE_INTEGRITY'].includes(code)};
}

// V27.54: complete field snapshots are the durable source of a CDQ report.
// This module never serializes a PDF and never reports Drive success before
// the publication receipt confirms the same data revision.
const own=(object,key)=>Object.prototype.hasOwnProperty.call(object,key);
const uuid=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
const safeName=name=>typeof name==='string'&&name.length>0&&name.length<=240&&!['__proto__','prototype','constructor'].includes(name);
function fieldValue(value){
  if(value===null||typeof value==='boolean')return value;
  if(typeof value==='string'&&value.length<=20000)return value;
  if(typeof value==='number'&&Number.isFinite(value))return value;
  if(Array.isArray(value)&&value.length<=200&&value.every(item=>typeof item==='string'&&item.length<=20000))return [...value];
  throw Error('Valeur de champ invalide. Le rapport reste ouvert.');
}
export function reportFieldsV2754(fields){
  if(!fields||typeof fields!=='object'||Array.isArray(fields))throw Error('Réponses du rapport invalides.');
  const entries=Object.entries(fields);if(!entries.length||entries.length>2000)throw Error('Nombre de champs invalide.');
  const result=Object.create(null);
  for(const [name,state]of entries.sort(([a],[b])=>a.localeCompare(b))){
    if(!safeName(name)||!state||typeof state!=='object'||!own(state,'value'))throw Error('Champ du rapport invalide.');
    const item={value:fieldValue(state.value)};
    if(own(state,'formattedValue')&&state.formattedValue!==undefined&&state.formattedValue!==null){if(typeof state.formattedValue!=='string'||state.formattedValue.length>20000)throw Error('Format de champ invalide.');item.formattedValue=state.formattedValue;}
    // Dynamic choice options are a field's data, never a script or permission.
    if(Array.isArray(state.items)){if(state.items.length>500)throw Error('Liste de choix invalide.');item.items=state.items.map(option=>{if(!option||typeof option.displayValue!=='string'||typeof option.exportValue!=='string'||option.displayValue.length>1000||option.exportValue.length>1000)throw Error('Choix de champ invalide.');return {displayValue:option.displayValue,exportValue:option.exportValue};});}
    if(own(state,'readOnly'))item.readOnly=!!state.readOnly;
    if(Array.isArray(state.widgets)){
      if(state.widgets.length>200)throw Error('Nombre de widgets invalide.');
      item.widgets=state.widgets.map(widget=>{if(!widget||typeof widget.id!=='string'||!widget.id||widget.id.length>100)throw Error('Widget du rapport invalide.');const output={id:widget.id,value:fieldValue(widget.value??state.value)};
        if(typeof widget.formattedValue==='string'&&widget.formattedValue.length<=20000)output.formattedValue=widget.formattedValue;
        for(const flag of ['readOnly','noView','noPrint'])if(own(widget,flag))output[flag]=!!widget[flag];
        if(own(widget,'rotation')){if(!Number.isInteger(widget.rotation)||widget.rotation%90!==0)throw Error('Rotation de widget invalide.');output.rotation=widget.rotation;}
        return output;
      });
    }
    result[name]=item;
  }
  if(new TextEncoder().encode(JSON.stringify(result)).byteLength>256*1024)throw Error('Réponses du rapport trop volumineuses.');
  return result;
}
const buttonDefinitionV2754=definition=>['checkbox','radiobutton'].includes(definition?.type);
const buttonCheckedV2754=(value,definition)=>typeof value==='boolean'?value:value!==null&&value!==undefined&&value!==''&&value!=='Off'&&String(value)===String(definition.exportValues||'Yes');
export function captureReportFieldsV2754(definitions,readState,readWidget=definition=>definition){
  const entries=definitions instanceof Map?[...definitions.entries()]:Object.entries(definitions||{}),states=Object.create(null);
  for(const [name,raw]of entries){
    if(!safeName(name))continue;const defs=(Array.isArray(raw)?raw:[raw]).filter(Boolean);if(!defs.length)continue;
    const state=readState(name)||{},widgets=defs.filter(def=>def.id).map(def=>{
      const widget=readWidget(def)||def,rawValue=widget.value??def.value??state.value??'';
      return {id:def.id,value:buttonDefinitionV2754(def)?buttonCheckedV2754(rawValue,def):rawValue,...(widget.formattedValue!==undefined?{formattedValue:widget.formattedValue}:{}),...Object.fromEntries(['readOnly','noView','noPrint','rotation'].filter(flag=>widget[flag]!==undefined).map(flag=>[flag,widget[flag]]))};
    });
    // The sandbox speaks export names; PDF.js' writer speaks per-widget
    // booleans. Preserve both, especially the string "Off" (which is truthy).
    const selected=defs.find(def=>buttonDefinitionV2754(def)&&widgets.find(widget=>widget.id===def.id)?.value===true);
    const value=defs.some(buttonDefinitionV2754)?selected?.exportValues||'Off':state.value??'';
    states[name]={value,...(state.formattedValue!==undefined?{formattedValue:state.formattedValue}:{}),...(state.readOnly!==undefined?{readOnly:state.readOnly}:{}),...(Array.isArray(state.items)?{items:state.items}:{}),widgets};
  }
  return reportFieldsV2754(states);
}
export function restoreReportFieldsV2754(fields,{objects,storage,onUpdate=()=>{},onUnmatched=null}={}){
  const snapshot=reportFieldsV2754(fields),updates=[],unmatched=[];
  for(const [name,state]of Object.entries(snapshot)){
    const raw=objects instanceof Map?objects.get(name):objects?.[name],defs=raw?Array.isArray(raw)?raw:[raw]:[];
    // Only actual fields in the pinned template can be restored. Permissions,
    // actions, rectangles and formulas always come from that template.
    let restored=0;
    for(const def of defs){if(!def?.id)continue;const widget=state.widgets?.find(item=>item.id===def.id),{widgets,...canonical}=state,restore={...canonical,...widget};delete restore.id;if(buttonDefinitionV2754(def)){restore.value=buttonCheckedV2754(widget?.value??state.value,def);def.value=state.value===true?def.exportValues||'Yes':state.value===false?'Off':state.value;}else def.value=Array.isArray(restore.value)?[...restore.value]:restore.value;if(state.items)def.items=state.items.map(item=>({...item}));
      storage?.setValue(def.id,restore);const update={id:def.id,name,...restore};updates.push(update);onUpdate(update);restored++;
    }
    if(!restored)unmatched.push(name);
  }
  // V3042: a snapshot name with no field in the reopened PDF used to be
  // skipped in silence — the exact hole that would hide a template field
  // rename. Restoration behaviour is unchanged; the gap is now visible
  // (console trace, optional callback, and a property on the result).
  if(unmatched.length){
    try{console.warn('CDQ_RESTORE_UNMATCHED_FIELDS_V3042',unmatched);}catch{}
    try{onUnmatched?.(unmatched);}catch{}
  }
  updates.unmatchedNamesV3042=unmatched;
  return updates;
}
export function reportContextV2754(value){
  if(!value||typeof value!=='object'||!uuid(value.reportId)||typeof value.clientId!=='string'||!value.clientId||typeof value.destinationId!=='string'||!value.destinationId||!value.template||!/^[a-f0-9]{64}$/i.test(value.template.sha256||'')||!safeName(value.template.modeleId)||Number(value.template.version||2754)!==2754||!Number.isSafeInteger(value.baseRevision??0)||(value.baseRevision??0)<0)return null;
  return {engine:2754,reportId:value.reportId,clientId:value.clientId,destinationId:value.destinationId,fileId:String(value.fileId||''),family:String(value.family||value.template.modeleId),template:{modeleId:value.template.modeleId,sha256:value.template.sha256,version:Number(value.template.version||2754)},baseRevision:value.baseRevision??0,...(value.expectedDriveRevision?{expectedDriveRevision:String(value.expectedDriveRevision)}:{})};
}
export function reportPayloadV2754(context,fields,requestId,name){
  const meta=reportContextV2754(context),id=String(requestId||'').replace(/^save-/,'');if(!meta||!uuid(id))throw Error('Identité du rapport invalide.');
  if(typeof name!=='string'||!name.trim()||name.length>220||!name.toLowerCase().endsWith('.pdf'))throw Error('Nom du rapport invalide.');
  return {...meta,requestId:id,name,fields:reportFieldsV2754(fields)};
}
// La remise en service du rapport et du fichier précède la republication
// du PDF de la nouvelle révision et de la liste. Garder ces états distincts.
const incompleteRestoreV3053=()=>Object.assign(Error('Restauration à terminer. Vérifiez la corbeille avant de réessayer.'),{code:'CDQ_RESTORE_INCOMPLETE'});
function requireRestoreReceiptV3053(proof,{reportId,clientId,fileId},revision){
  if(!proof||!uuid(reportId)||!clientId||!fileId||proof.reportId!==reportId||proof.clientId!==clientId||proof.fileId!==fileId||
     !Number.isSafeInteger(revision)||revision<1||proof.revision!==revision||proof.active!==true||
     proof.rowConfirmed!==true||proof.fileConfirmed!==true||typeof proof.listPending!=='boolean'||typeof proof.pdfPending!=='boolean')
    throw incompleteRestoreV3053();
}
function checkActiveReportV3053(result,{reportId,clientId,fileId}){
  const {revision,row,pdf,snapshot}=result||{};
  if(!uuid(reportId)||!clientId||!fileId||result?.ok!==true||result.engine!==2754||result.deleted||result.dataSaved!==true||
     result.reportId!==reportId||!Number.isSafeInteger(revision)||revision<1||result.currentRevision!==revision||
     row?.reportId!==reportId||row.clientId!==clientId||row.revision!==revision||snapshot?.reportId!==reportId||
     snapshot.clientId!==clientId||snapshot.fileId!==fileId||!snapshot.fields||!snapshot.name||
     pdf?.fileId!==fileId||!pdf.driveRevision||!['pending','confirmed'].includes(pdf.status)||
     pdf.status==='confirmed'&&pdf.revision!==revision)
    throw incompleteRestoreV3053();
}
export const reportEngineStorageV2754=createReportEngineStorageV20261028;
// Shared by native, web and PC shells. Existing legacy copies remain separate
// until their imported fields and the first server PDF are both confirmed.
export function createReportEngineClientV2754({rpc,storage=reportEngineStorageV2754(),journal=createEditJournalV2816(),getAccount,canWrite=()=>true,onChange=()=>{},onActivity=()=>{},isOnline=()=>globalThis.navigator?.onLine!==false}={}){
  const editorsV2816=new Map(),jobs=new Map(),sends=new Map(),timers=new Map(),syncFlightsV2789=new Map();let generation=0;
  const key=(account,id)=>account+'|'+id;
  const restoredRead=Symbol('restoredRead');
  const serial=(id,fn)=>{const p=(jobs.get(id)||Promise.resolve()).catch(error=>traceQueueV3042('étape précédente de la file',error)).then(fn);jobs.set(id,p);p.finally(()=>{if(jobs.get(id)===p)jobs.delete(id);}).catch(error=>traceQueueV3042('nettoyage de la file',error));return p;};
  // Lot 1.3 (A-10) : les échecs absorbés par la file sérialisée laissent
  // une trace; la logique de la file ne change pas.
  const traceQueueV3042=(scope,error)=>{try{globalThis.console?.warn?.('[CDQ] Moteur de rapports — '+scope+' :',error?.message||error);}catch{}};
  const activity=(record,phase)=>{if(record.account===getAccount())try{onActivity(record,phase);}catch{}};
  const notify=record=>{
   if(record.account!==getAccount())return;
   const editor=editorsV2816.get(record.localEditorV2816);
   if(editor&&editor.lastRequestId===record.payload?.requestId&&(record.confirmedRequestIdV2816===record.payload.requestId||record.lineageReceiptV2816&&record.sendStartedRequestIdV2816!==record.payload.requestId)){editor.expected=structuredClone(record);editor.context=structuredClone(record.context);}
   try{onChange(record);}catch{}
  };

  // A blocked local tombstone may outlive the confirmed server deletion.
  // Reconcile that exact report with STATUS; never resend DELETE to recover it.
  const deletionReadsV2760=new Map();
  async function reconcileDeletedV2760(record){
    const account=getAccount(),stamp=generation;
    if(!record?.deleted||!record.pending||record.account!==account||!canWrite()||!isOnline())return record;
    const existing=deletionReadsV2760.get(record.key);if(existing)return existing;
    const reportId=record.context.reportId,clientId=record.context.clientId,destinationId=record.context.destinationId,requestId=record.payload.requestId;
    const valid=()=>stamp===generation&&account===getAccount()&&canWrite();
    const flight=(async()=>{
      let result;
      try{result=await rpc('status',{reportId,clientId});}catch{return record;}
      if(!valid())return record;
      // The authenticated status endpoint checks the requested client scope.
      // Tombstone responses omit clientId/fileId; if supplied they must agree.
      const fileId=record.context.fileId||record.pdf?.fileId||'';
      const awaiting3027=result?.drivePending===true;
      if(result?.ok!==true||result.reportId!==reportId||result.deleted!==true||(!awaiting3027&&result.drivePending!==false)||
        !Number.isSafeInteger(result.revision)||result.revision<Number(record.context.baseRevision||0)||
        result.clientId!==undefined&&result.clientId!==clientId||(!awaiting3027&&result.pdf?.status==='conflict')||
        result.pdf?.fileId&&fileId&&result.pdf.fileId!==fileId||result.fileId&&fileId&&result.fileId!==fileId)return record;
      return serial(record.key,async()=>{
        const current=await storage.get(record.key);
        if(!valid()||!current?.deleted||current.account!==account||current.payload.requestId!==requestId||
          current.context.reportId!==reportId||current.context.clientId!==clientId||current.context.destinationId!==destinationId||
          current.restoredFromRevision!==record.restoredFromRevision||Number(current.context.baseRevision||0)>result.revision)return current||record;
        if(awaiting3027){
          if(!current.pending||current.deleteAck&&!current.blocked&&result.pdf?.status!=='conflict')return current;
          const blocked=current.blocked||result.pdf?.status==='conflict';
          const pending={...current,deleteAck:true,pending:true,blocked,
           error:blocked?'La mise à la corbeille reste à vérifier.':'',
           blockedCodeV378:result.pdf?.errorCode||current.blockedCodeV378||''};
          await storage.commit(pending,true,current);if(valid())notify(pending);return pending;
        }
        const updated={...current,context:{...current.context,baseRevision:result.revision},serverRevision:result.revision,
          deleted:true,deleteAck:true,pending:false,blocked:false,blockedCodeV378:'',errorDetailsV2979:null,error:'',pdf:{...current.pdf,...result.pdf,status:'deleted',fileId:current.context.fileId||current.pdf?.fileId||''}};
        await storage.commit(updated,false,current);if(valid())notify(updated);return updated;
      });
    })();
    deletionReadsV2760.set(record.key,flight);
    try{return await flight;}finally{if(deletionReadsV2760.get(record.key)===flight)deletionReadsV2760.delete(record.key);}
  }
  // Only the explicit "Reprendre" action may re-check a template refusal.
  // The original immutable save identity and the existing send lease survive.
  const templateRecoveryFlightsV2979=new Map();
  function templateBlockedV2979(record){
    if(!record?.pending||record.blocked!==true||record.deleted||record.remoteDeletedV2784||record.dataSaved)return false;
    const details=record.errorDetailsV2979,code=details?.code||record.error;
    if(!['TEMPLATE_UNAPPROVED','TEMPLATE_RETIRED','TEMPLATE_INTEGRITY'].includes(code))return false;
    if(record.error!==code&&record.error!==reportSaveFailureV2979({code,message:code},record).message)return false;
    if(details&&(details.requestId!==record.payload?.requestId||details.reportId!==record.context?.reportId))return false;
    return true;
  }
  function recoverTemplateBlockedV2979(record){
    const account=getAccount(),stamp=generation,valid=()=>account===getAccount()&&stamp===generation&&canWrite()&&isOnline();
    if(!account||record?.account!==account||!valid()||!templateBlockedV2979(record))return Promise.resolve(null);
    const context=reportContextV2754(record.context),payloadContext=reportContextV2754(record.payload);
    if(!context||!payloadContext||record.key!==key(account,context.reportId)||!uuid(record.payload?.requestId)||recordTokenV2816(context)!==recordTokenV2816(payloadContext))return Promise.resolve(null);
    const canonical=value=>value==='cuve3'?'cuve4':value==='tremie3'?'tremie4':value,family=canonical(context.family),template=context.template;
    if(!/^[a-z][a-z0-9_-]{0,39}$/.test(family)||canonical(template.modeleId)!==family||template.version!==2754||!/^[a-f0-9]{64}$/.test(template.sha256))return Promise.resolve(null);
    const token=recordTokenV2816(record),prior=templateRecoveryFlightsV2979.get(record.key);
    if(prior?.stamp===stamp&&prior.token===token)return prior.flight;
    const flight=Promise.resolve().then(async()=>{
      if(!valid())return null;
      const proof=await rpc('templateCompatibility',{family:context.family,template:{...template}});
      if(!valid())return null;
      if(!proof||proof.schema!=='cdq-template-compatibility-v1'||proof.family!==family||proof.template?.modeleId!==family||proof.template.version!==template.version||proof.template.sha256!==template.sha256||proof.gateCompatible!==true||proof.creationAllowed!==true||!['public','candidate'].includes(proof.status)||typeof proof.registryVersion!=='string'||!proof.registryVersion||proof.registryVersion.length>100||!/^[a-f0-9]{64}$/.test(proof.registrySha256||'')||proof.storage?.verified!==true||proof.storage.sha256!==template.sha256||!Number.isSafeInteger(proof.storage.bytes)||proof.storage.bytes<8||proof.storage.bytes>32*1024*1024)
        throw Object.assign(Error('La compatibilité de ce modèle reste à confirmer. Vos réponses sont conservées.'),{code:'TEMPLATE_PREFLIGHT_INVALID'});
      return serial(record.key,async()=>{
        const current=await storage.get(record.key);
        if(!valid()||!templateBlockedV2979(current)||recordTokenV2816(current)!==token)return null;
        const updated={...current,blocked:false,error:'',errorDetailsV2979:null};
        try{await storage.commit(updated,true,current);}catch(error){if(error?.code==='LOCAL_EDIT_CONFLICT')return null;throw error;}
        if(!valid())return null;
        notify(updated);return updated;
      });
    }).finally(()=>{if(templateRecoveryFlightsV2979.get(record.key)?.flight===flight)templateRecoveryFlightsV2979.delete(record.key);});
    templateRecoveryFlightsV2979.set(record.key,{stamp,token,flight});return flight;
  }

  function syncRecord(record,waitList3053=false){
    // Check before deferring: an offline save must not turn into an unrelated
    // automatic upload when the caller reconnects to resume one chosen report.
    if(!record?.pending||record.blocked||record.remoteDeletedV2784||record.account!==getAccount()||!canWrite()||!isOnline())return Promise.resolve();
    const prior=syncFlightsV2789.get(record.key);if(prior)return prior;
    const stamp=generation;
    const flight=Promise.resolve().then(()=>stamp===generation?sendRecordV2789(record,waitList3053):undefined).finally(async()=>{
      if(syncFlightsV2789.get(record.key)===flight)syncFlightsV2789.delete(record.key);
      const latest=await storage.get(record.key).catch(()=>null);
      if(stamp===generation&&record.account===getAccount()&&canWrite()&&latest?.pending&&!latest.blocked&&latest.payload.requestId!==record.payload.requestId)queueMicrotask(()=>syncRecord(latest));
    });
    syncFlightsV2789.set(record.key,flight);return flight;
  }
  async function reconcileAncestorV20261103(record,valid){
    const ancestor=record.unresolvedAncestorV20261103;
    if(!validUnresolvedAncestorV20261103(record,ancestor))throw Object.assign(Error('La sauvegarde précédente doit être vérifiée avant de poursuivre. Les réponses restent conservées.'),{code:'IDEMPOTENCY_ANCESTOR_CONFLICT'});
    if(!valid())return null;
    if((!ancestor.payload.preparedPdfV2759||ancestor.key!==ancestor.account+"|"+ancestor.payload.reportId)&&!await journal.bindWire(ancestor))throw Object.assign(Error('Le contenu de la sauvegarde précédente a changé.'),{code:'IDEMPOTENCY_LOCAL_CONFLICT'});
    if(!valid())return null;
    // Replay only the exact immutable request. The server's idempotency record
    // resolves a lost reply without inventing a new revision or Drive file.
    const result=await savePreparedV378({account:record.account,payload:ancestor.payload,save:p=>rpc('save',p),current:valid,journal});
    if(!valid())return null;
    if(!result?.ok||result.deleted||result.reportId!==ancestor.context.reportId||result.requestId&&result.requestId!==ancestor.payload.requestId||result.destinationId&&result.destinationId!==ancestor.context.destinationId||result.clientId&&result.clientId!==ancestor.context.clientId||result.row?.clientId&&result.row.clientId!==ancestor.context.clientId||!result.dataSaved||result.revision!==ancestor.payload.baseRevision+1||ancestor.context.fileId&&result.pdf?.fileId&&result.pdf.fileId!==ancestor.context.fileId)
      throw Object.assign(Error('La réception de la sauvegarde précédente reste incertaine.'),{code:result?.code||'INVALID_ANCESTOR_RECEIPT'});
    if(result.pdf?.status==='confirmed'&&(result.pdf.revision!==result.revision||!result.pdf.fileId||!result.pdf.driveRevision))throw Object.assign(Error('Confirmation Drive précédente incomplète.'),{code:'INVALID_ANCESTOR_RECEIPT'});
    if(result.pdf?.status==='conflict')throw Object.assign(Error(result.pdf.message||'La publication précédente est en conflit.'),{code:'CONFLICT_ANCESTOR_PUBLICATION'});
    return serial(record.key,async()=>{
      const current=await storage.get(record.key);if(!valid()||!current)return null;
      if(current.deleted||current.remoteDeletedV2784)return null;
      if(!validUnresolvedAncestorV20261103(current,ancestor))return null;
      const context={...current.context,baseRevision:result.revision,fileId:result.pdf?.fileId||current.context.fileId,...(result.pdf?.driveRevision?{expectedDriveRevision:result.pdf.driveRevision}:{})};
      const updated={...current,context,serverRevision:result.revision,lineageReceiptV2816:ancestor.payload.requestId,confirmedRequestIdV2816:ancestor.payload.requestId,unresolvedAncestorV20261103:null,error:'',payload:{...current.payload,baseRevision:context.baseRevision,fileId:context.fileId,...(context.expectedDriveRevision?{expectedDriveRevision:context.expectedDriveRevision}:{})}};
      await storage.commit(updated,true,current);notify(updated);
      if(result.pdf?.status==='confirmed'&&result.pdf.revision===result.revision)await journal.mark(ancestor.draftKeyV2816,'confirmed');
      return updated;
    });
  }
  async function sendRecordV2789(record,waitList3053=false){
    const stamp=generation,account=getAccount(),valid=()=>stamp===generation&&getAccount()===account&&canWrite();if(!account||record.account!==account||!valid()||!isOnline()||sends.has(record.key)||!record.pending||record.remoteDeletedV2784)return;
    const attempt=record.payload.requestId,leaseOwner=crypto.randomUUID();sends.set(record.key,attempt);let leaseTimer=null,claimed=false;
    try{
      claimed=await journal.claim(record.key,attempt,leaseOwner);
      if(!claimed){schedule(record.key,2500);return;}
      leaseTimer=setInterval(()=>journal.claim(record.key,attempt,leaseOwner).catch(error=>traceQueueV3042('renouvellement du bail du journal',error)),20000);
      let latest=await storage.get(record.key);
      if(latest?.unresolvedAncestorV20261103){
       latest=await reconcileAncestorV20261103(latest,valid);
       if(!latest||!valid()||latest.payload.requestId!==attempt)return;record=latest;
      }
      if(!valid()||!latest?.pending||latest.blocked||recordTokenV2816(latest.payload)!==recordTokenV2816(record.payload)||latest.deleted!==record.deleted)return;

      if(!record.deleted&&!record.dataSaved){
       record={...latest,sendStartedRequestIdV2816:attempt};await storage.commit(record,true,latest);
       if(record.draftKeyV2816&&(!record.payload.preparedPdfV2759||record.key!==account+"|"+record.payload.reportId)&&!await journal.bindWire(record))throw Object.assign(Error('Le contenu de cette sauvegarde a changé après son premier envoi. Les réponses restent conservées.'),{code:'IDEMPOTENCY_LOCAL_CONFLICT'});
       if(!valid())return;
      }
      const deleting=record.deleted===true;
      const action=deleting?(record.deleteAck?'status':'delete'):(record.dataSaved?'status':'save');
      const request=action==='status'?{reportId:record.context.reportId,clientId:record.context.clientId}:deleting?{reportId:record.context.reportId,clientId:record.context.clientId,baseRevision:record.context.baseRevision,fileId:record.context.fileId||'',...(waitList3053===true&&record.context.fileId?{waitList3053:true}:{})}:record.payload;
      if(action==='save')activity(record,'preparing');
      const result=action==='save'?await savePreparedV378({account,payload:request,save:p=>{if(valid())activity(record,'');return rpc('save',p,{onStart:()=>{if(valid())activity(record,'transfer');}});},current:valid,journal}):await rpc(action,request,{onStart:()=>{if(valid())activity(record,'verification');}});
      if(!valid())return;
      if(result?.reportId&&result.reportId!==record.context.reportId||result?.row?.clientId&&result.row.clientId!==record.context.clientId||result?.clientId&&result.clientId!==record.context.clientId)throw Object.assign(Error('La réponse du serveur ne correspond pas à ce rapport.'),{code:'INVALID_REPORT_RECEIPT'});
      if(!deleting&&result?.deleted===true){if(result.reportId!==record.context.reportId)throw Object.assign(Error('Confirmation de suppression invalide.'),{code:'INVALID_REPORT_RECEIPT'});throw Object.assign(Error(DELETED_REPORT_MESSAGE_V2784),{code:'REPORT_DELETED'});}
      if(deleting&&result?.ok&&(result.fileId&&record.context.fileId&&result.fileId!==record.context.fileId||result.pdf?.fileId&&record.context.fileId&&result.pdf.fileId!==record.context.fileId||Number.isSafeInteger(result.revision)&&result.revision<record.context.baseRevision))throw Object.assign(Error('Confirmation de suppression différente.'),{code:'INVALID_REPORT_RECEIPT'});
      if(!result?.ok||deleting&&(result.deleted!==true||result.reportId!==record.context.reportId)||!deleting&&!result.deleted&&!(result.dataSaved||record.dataSaved&&Number.isSafeInteger(result.revision)))throw Object.assign(Error(result?.message||result?.error||'Sauvegarde serveur non confirmée.'),{code:result?.code||result?.error});
      if(!deleting&&!result.deleted&&record.dataSaved&&Number(result?.revision)!==Number(record.serverRevision))throw Object.assign(Error('Une autre révision du rapport a été enregistrée. Rouvrez le rapport avant de continuer.'),{code:'revision_conflict'});
      if(!deleting && (result.reportId!==record.context.reportId || !Number.isSafeInteger(result.revision) || result.revision<1 || action==='save' && result.revision!==record.payload.baseRevision+1 || result.requestId && result.requestId!==attempt || result.destinationId && result.destinationId!==record.context.destinationId || result.pdf?.status==='confirmed' && (result.pdf.revision!==result.revision || !result.pdf.fileId || !result.pdf.driveRevision || record.context.fileId && result.pdf.fileId!==record.context.fileId)))
       throw Object.assign(Error('Reçu de publication incomplet ou différent.'),{code:'INVALID_REPORT_RECEIPT'});
      if(result.pdf?.status==='confirmed'&&result.pdf.revision===result.revision)await journal.mark(record.draftKeyV2816,'confirmed');
      await serial(record.key,async()=>{const current=await storage.get(record.key);if(!valid()||!current||current.context.clientId!==record.context.clientId||current.context.destinationId!==record.context.destinationId)return;const same=current.payload.requestId===attempt;
        if(current.deleted&&current.deleteAck&&!current.pending)return;
        if(record.deleted&&!current.deleted||Number.isSafeInteger(current.restoredFromRevision)&&Number(result.revision)<=current.restoredFromRevision)return;
        if(!same&&!current.deleted&&!descendantV2816(current,record,Number(result.revision)))return;
        if(current.deleted||result.deleted){
          // A late save receipt may identify the final Drive file, but must
          // never turn a durable deletion intent back into a queued save.
          const acknowledged=result.deleted===true,revision=Number(result.revision)||current.context.baseRevision||0,context={...current.context,baseRevision:revision,fileId:result.pdf?.fileId||current.context.fileId};
          const pending=!acknowledged||result.drivePending!==false||result.pdf?.status==='conflict';
          const updated={...current,context,deleted:true,deleteAck:acknowledged,serverRevision:revision,dataSaved:false,pending,blocked:result.pdf?.status==='conflict',error:result.pdf?.status==='conflict'?'La suppression Drive nécessite une vérification.':'',pdf:result.pdf||{status:'deleting'},payload:current.deleted?{...current.payload,baseRevision:revision,fileId:context.fileId}:{reportId:context.reportId,clientId:context.clientId,baseRevision:revision,fileId:context.fileId,requestId:crypto.randomUUID()}};
          await storage.commit(updated,pending,current);notify(updated);return;
        }
        const revision=Number(result.revision)||0,confirmed=result.pdf?.status==='confirmed'&&Number(result.pdf.revision)===revision;
        const context={...current.context,baseRevision:revision,fileId:result.pdf?.fileId||current.context.fileId,...(result.pdf?.driveRevision?{expectedDriveRevision:result.pdf.driveRevision}:{})};
        const updated={...current,context,...(!same?{lineageReceiptV2816:attempt,unresolvedAncestorV20261103:null}:{}),confirmedRequestIdV2816:attempt,serverRevision:revision,dataSaved:same,pdf:result.pdf,listImpactV2970:result.listImpactV2970||null,error:'',errorDetailsV2979:null,pending:!same||!confirmed,payload:same?current.payload:{...current.payload,baseRevision:revision,fileId:context.fileId,...(context.expectedDriveRevision?{expectedDriveRevision:context.expectedDriveRevision}:{})}};
        await storage.commit(updated,updated.pending,current);notify(updated);
      });
      if(['conflict','error'].includes(result.pdf?.status)){await serial(record.key,async()=>{const current=await storage.get(record.key);if(!valid()||!current||current.payload.requestId!==attempt||current.deleted&&current.deleteAck&&!current.pending)return;const updated={...current,error:result.pdf.message||(current.deleted?'La mise à la corbeille reste à vérifier.':'La publication Drive nécessite une vérification.'),blocked:result.pdf.status==='conflict',...(current.deleted?{blockedCodeV378:result.pdf.errorCode||''}:{}),pending:true};await storage.commit(updated,true,current);notify(updated);if(!current.deleted&&!updated.blocked)schedule(record.key,5000);});}
      else if(deleting||result.deleted){if(!deleting&&result.drivePending!==false)schedule(record.key,1500);}
      else if(result.pdf?.status!=='confirmed')schedule(record.key,1500);
    }catch(error){if(error?.code==='LOCAL_EDIT_CONFLICT')return;const failureV2979=reportSaveFailureV2979(error,record);error=Object.assign(Error(failureV2979.message),{code:failureV2979.code});const remoteDeleted=isDeletedReportV2784(error),conflict=failureV2979.blocked||remoteDeleted||/conflict|revision|forbidden|unauthorized|access|^INVALID_|^SCOPE_MISMATCH$|^IDEMPOTENCY_/i.test(String(error.code||''));await journal.mark(record.draftKeyV2816,conflict?'conflict':'unconfirmed',error.message);await serial(record.key,async()=>{const current=await storage.get(record.key);if(!valid()||!current||current.deleted&&current.deleteAck&&!current.pending)return;if(current.payload.requestId!==attempt){if(!current.deleted&&descendantV2816(current,record,record.payload.baseRevision+1)&&!current.unresolvedAncestorV20261103){const held={...current,unresolvedAncestorV20261103:captureUnresolvedAncestorV20261103(record)};await storage.commit(held,true,current);notify(held);}return;}const updated={...current,...(remoteDeleted?{remoteDeletedV2784:true}:{}),error:remoteDeleted?DELETED_REPORT_MESSAGE_V2784:error.message,errorDetailsV2979:failureV2979.details,blocked:conflict,blockedCodeV378:error.code||'',pending:true};await storage.commit(updated,true,current);notify(updated);if(!record.deleted&&!conflict)schedule(record.key,5000);}).catch(error=>{if(error?.code!=='LOCAL_EDIT_CONFLICT')throw error;});}
    finally{if(leaseTimer)clearInterval(leaseTimer);if(claimed)await journal.release(record.key,leaseOwner).catch(error=>traceQueueV3042('libération du bail du journal',error));sends.delete(record.key);if(valid())activity(record,'');}
  }
  function schedule(id,delay){if(timers.has(id))return;const stamp=generation;timers.set(id,setTimeout(async()=>{timers.delete(id);if(stamp!==generation)return;const record=await storage.get(id).catch(()=>null);if(!record?.pending||record.blocked||record.remoteDeletedV2784||record.account!==getAccount())return;
    // Lot 1.2 (rupture A) : cette minuterie n'est armée que par la chaîne
    // d'envoi déjà lancée (bail du journal, confirmation PDF, réessai après
    // échec). Si la synchronisation ne peut pas avancer à cet instant (hors
    // ligne ou écriture momentanément fermée), elle se réarme au lieu de
    // mourir en silence ; l'enregistrement reste en attente dans le stockage
    // durable, visible aux Tâches. Une sauvegarde jamais lancée n'est pas
    // armée ici : elle attend les événements de reprise (voir syncRecord).
    if(!canWrite()||!isOnline()){schedule(id,5000);return;}
    syncRecord(record);},delay));}
  return {
 async beginEditV2816({context,fields,name,imported=false}){
  const account=getAccount(),meta=reportContextV2754(context),stamp=generation;
  if(!account||!meta||!canWrite())throw Error('Déverrouillez CDQ pour modifier.');
  const expected=await storage.get(key(account,meta.reportId));
  if(stamp!==generation||account!==getAccount())throw Error('Le compte a changé.');
  if(imported?!!expected:!expected||recordTokenV2816(expected.context)!==recordTokenV2816(meta)||recordTokenV2816(expected.fields)!==recordTokenV2816(reportFieldsV2754(fields))||expected.name!==name)throw conflictV2816('Les réponses ont changé pendant l’ouverture. Rouvrez le rapport pour charger leur version actuelle.');
  const token=crypto.randomUUID();editorsV2816.set(token,{account,context:meta,expected:structuredClone(expected),lastRequestId:null,payloads:new Map()});
  return {...meta,localOpeningV2816:token};
 },
 endEditV2816(context){if(context?.localOpeningV2816)editorsV2816.delete(context.localOpeningV2816);},
 hasEditorV3042(context){const editor=editorsV2816.get(context?.localOpeningV2816);return !!editor&&editor.account===getAccount();},
 async save(context,fields,requestId,name,preparedPdf){
  const account=getAccount(),token=context?.localOpeningV2816,editor=editorsV2816.get(token),stamp=generation;
  if(!account||!canWrite()||!editor||editor.account!==account)throw conflictV2816('Cette ouverture ne permet plus de sauvegarder. Conservez le PDF depuis le lecteur, puis rouvrez le rapport.');
  const valid=()=>stamp===generation&&account===getAccount()&&canWrite(),id=key(account,editor.context.reportId);
  const record=await serial(id,async()=>{
   if(!valid())throw Error('Le compte ou l’accès Drive a changé.');
   const observed=await storage.get(id);
   if(ownReceiptAdvanceV20261103(editor.expected,observed)){editor.expected=structuredClone(observed);editor.context=structuredClone(observed.context);}
   const prior=editor.payloads.get(String(requestId).replace(/^save-/,''));
   const payload=reportPayloadV2754(prior?.context||editor.context,fields,requestId,name);
   if(preparedPdf)payload.preparedPdfV2759=await prepareReportPdfV2759(payload,preparedPdf);
   const updated={key:id,account,context:structuredClone(editor.context),payload,fields:payload.fields,name,unresolvedAncestorV20261103:captureUnresolvedAncestorV20261103(observed),pending:true,dataSaved:false,blocked:false,error:'',savedAt:Date.now(),pdf:editor.expected?.pdf||{status:'pending'},localEditorV2816:token,parentRequestsV2816:editor.expected?.pending&&!editor.expected.dataSaved?[...(editor.expected.parentRequestsV2816||[]),editor.expected.payload.requestId]:[]};
   const kept=await journal.preserve(updated,token);updated.draftKeyV2816=kept.key;
   try{
    if(!valid())throw Error('Le compte ou l’accès a changé.');
    if(kept.reused)throw Object.assign(Error('Cet identifiant a déjà servi à une autre sauvegarde. Les deux copies restent conservées dans Documents hors ligne.'),{code:'IDEMPOTENCY_LOCAL_CONFLICT'});
    const old=await storage.get(id);
    if(old?.payload.requestId===payload.requestId){if(!sameIntentV2816(old.payload,payload)||!old.lineageReceiptV2816&&recordTokenV2816(old.payload)!==recordTokenV2816(payload))throw conflictV2816();return old;}
    if(editBasisV2816(old)!==editBasisV2816(editor.expected))throw conflictV2816();
    if(old?.deleted||old?.remoteDeletedV2784)throw Object.assign(Error(DELETED_REPORT_MESSAGE_V2784),{code:'REPORT_DELETED'});
    updated.listBasis2970=unchangedListBasis2970(old,payload);
    await storage.commit(updated,true,old);
    editor.expected=structuredClone(updated);editor.lastRequestId=payload.requestId;editor.payloads.set(payload.requestId,{context:structuredClone(updated.context)});
    notify(updated);return updated;
   }catch(error){await journal.mark(kept.key,'conflict',error.message);error.localDraftV2816=updated;throw error;}
  });
  queueMicrotask(()=>syncRecord(record));return {queued:true,reportEngineV2754:{...record.context,localOpeningV2816:token},reportSnapshotV2754:record.fields};
 },async recoverAsNewV2784(context){
 const account=getAccount(),stamp=generation,id=key(account,context?.reportId),valid=()=>account&&getAccount()===account&&generation===stamp&&canWrite();
 if(!valid())throw Error('Déverrouillez CDQ pour récupérer la copie.');
 const record=await serial(id,async()=>{
  let old=await storage.get(id);if(!valid())throw Error('Le compte ou l’accès a changé.');
  if(!old||old.account!==account||old.context.clientId!==context.clientId||old.context.destinationId!==context.destinationId||!old.remoteDeletedV2784||!old.fields)throw Error('La copie locale de ce rapport supprimé est introuvable.');
  let plan=old.recoveryPlanV2784;
  if(!plan){plan={reportId:crypto.randomUUID(),requestId:crypto.randomUUID(),at:Date.now()};const prior=old;old={...old,recoveryPlanV2784:plan};await storage.commit(old,true,prior);if(!valid())throw Error('Le compte a changé.');}
  const recoveredKey=key(account,plan.reportId),existing=await storage.get(recoveredKey);if(!valid())throw Error('Le compte a changé.');
  if(existing){if(existing.recoveredFromReportIdV2784!==old.context.reportId||existing.account!==account)throw Error('Identité de récupération différente.');if(old.remoteDeletedV2784){const prior=old;old={...old,remoteDeletedV2784:false,recoveredIntoV2784:plan.reportId,pending:false,blocked:false,error:'',errorDetailsV2979:null,blockedCodeV378:''};await storage.commit(old,true,prior);if(!valid())throw Error('Le compte a changé.');notify(old);}return existing;}
  const meta=reportContextV2754(recoveryContextV2784(old.context,plan.reportId));if(!meta)throw Error('Le modèle de la copie ne peut pas être confirmé.');
  const name=recoveryNameV2784(old.name),payload=reportPayloadV2754(meta,old.fields,plan.requestId,name);
  const recovered={key:recoveredKey,account,context:meta,fields:payload.fields,name,payload,pending:true,dataSaved:false,blocked:false,error:'',pdf:{status:'pending'},savedAt:plan.at,recoveredFromReportIdV2784:old.context.reportId};
  // Persist the new copy before any request. The old fields and prepared PDF
  // stay intact even if publication or acknowledgement fails; the deletion
  // marker is retired because the new copy now carries the report.
  await storage.commit(recovered,true,null);if(!valid())throw Error('Le compte a changé.');notify(recovered);
  const prior=old;old={...old,remoteDeletedV2784:false,recoveredIntoV2784:plan.reportId,pending:false,blocked:false,error:'',errorDetailsV2979:null,blockedCodeV378:''};await storage.commit(old,true,prior);if(!valid())throw Error('Le compte a changé.');notify(old);return recovered;
 });
 if(valid()&&record.pending&&!record.blocked)queueMicrotask(()=>syncRecord(record));return record;
},
async keepChangedReport3008({reportId,fileId,clientId,requestId,owner,queueId},current){
    const account=getAccount(),stamp=generation,id=key(account,reportId);
    const valid=()=>owner===account&&account===getAccount()&&stamp===generation&&canWrite()&&current();
    if(!account||!uuid(reportId)||!fileId||!clientId||!requestId||!queueId||!valid())return false;
    const prior=await storage.get(id),ctx=prior?.context,op=prior?.payload;
    if(!valid()||prior?.account!==account||prior.key!==id||ctx?.reportId!==reportId||ctx.clientId!==clientId||
       (ctx.fileId||prior.pdf?.fileId)!==fileId||prior.pdf?.fileId&&prior.pdf.fileId!==fileId)return false;
    // A restart between IndexedDB commit and removal of the localStorage ticket
    // may only finish that same retirement, never submit another deletion.
    if(prior.keptDeletion3008===queueId&&prior.keptRequest3008===requestId&&!prior.deleted&&!prior.pending)return true;
    if(!isOnline()||!prior.deleted||prior.deleteAck||!prior.blocked||!prior.pending||prior.remoteDeletedV2784||
       prior.unresolvedAncestorV20261103||op?.requestId!==requestId||op.reportId!==reportId||op.clientId!==clientId||
       op.fileId&&op.fileId!==fileId||op.fields||!Number.isSafeInteger(ctx.baseRevision)||ctx.baseRevision<0||
       op.baseRevision!==ctx.baseRevision||!['CONFLICT_REVISION','REVISION_CONFLICT'].includes(
         String(prior.errorDetailsV2979?.code||prior.blockedCodeV378||prior.error).toUpperCase()))return false;
    const result=await rpc('read',{fileId,clientId});
    const r=result?.report||result,s=r?.snapshot,p=r?.pdf,name=r?.row?.name||s?.name;
    if(!valid()||result?.ok!==true||result.engine!==2754||result.found!==true||result.deleted||r.deleted||
       r.kind==='list'||r.dataSaved!==true||r.reportId!==reportId||r.row?.reportId!==reportId||
       r.row.clientId!==clientId||s?.reportId!==reportId||s.clientId!==clientId||s.destinationId!==ctx.destinationId||
       r.clientId&&r.clientId!==clientId||r.destinationId&&r.destinationId!==ctx.destinationId||
       !s.template||s.template.modeleId!==ctx.template?.modeleId||!s.fields||!safeName(name)||!name.toLowerCase().endsWith('.pdf')||
       !Number.isSafeInteger(r.revision)||r.revision<=ctx.baseRevision||r.revision!==r.currentRevision||
       r.revision<Number(prior.serverRevision||0)||p?.status!=='confirmed'||p.fileId!==fileId||p.revision!==r.revision||!p.driveRevision)return false;
    const context=reportContextV2754({...ctx,template:s.template,fileId,baseRevision:r.revision,expectedDriveRevision:p.driveRevision});
    if(!context)return false;
    const fields=reportFieldsV2754(s.fields);
    return serial(id,async()=>{
      const latest=await storage.get(id);
      if(!valid()||!latest||sends.has(id)||recordTokenV2816(latest)!==recordTokenV2816(prior))return false;
      // Observe the existing, confirmed report. No write to Drive and no save or trash receipt.
      const next={key:id,account,context,name,fields,pdf:p,serverRevision:r.revision,observationOnlyV2784:true,
        deleted:false,deleteAck:false,pending:false,blocked:false,dataSaved:true,error:'',savedAt:Date.now(),
        payload:reportPayloadV2754(context,fields,crypto.randomUUID(),name),keptDeletion3008:queueId,keptRequest3008:requestId};
      await storage.commit(next,false,latest);
      if(!valid())return false;
      notify(next);return true;
    });
  },async reviewDeletionAO({reportId,clientId,fileId},ask){
    // Never infer consent from a retry timer or from a newer Drive revision.
    const account=getAccount(),stamp=generation,id=key(account,reportId);
    const valid=()=>account&&account===getAccount()&&stamp===generation&&canWrite()&&isOnline();
    const stop=(message='La version actuelle du rapport reste à vérifier. Aucune suppression confirmée.')=>{
      throw Object.assign(Error(message),{code:'CDQ_DELETE_REVIEW_REQUIRED'});
    };
    if(!valid()||!uuid(reportId)||!clientId||!fileId||typeof ask!=='function')stop();
    const prior=await storage.get(id),ctx=prior?.context;
    if(!valid()||prior?.account!==account||!prior.deleted||!prior.pending||!prior.blocked||prior.deleteAck||
       prior.remoteDeletedV2784||prior.unresolvedAncestorV20261103||!prior.payload?.requestId||
       ctx?.reportId!==reportId||ctx.clientId!==clientId||ctx.fileId!==fileId||
       prior.payload.reportId!==reportId||prior.payload.clientId!==clientId||prior.payload.fileId!==fileId||
       prior.payload.baseRevision!==ctx.baseRevision||!Number.isSafeInteger(ctx.baseRevision)||ctx.baseRevision<0||
       !['CONFLICT_REVISION','REVISION_CONFLICT'].includes(String(prior.errorDetailsV2979?.code||prior.blockedCodeV378||prior.error).toUpperCase()))stop();
    const read=async()=>{
      if(!valid())stop();
      const r=await rpc('read',{fileId,clientId});
      const s=r?.snapshot,p=r?.pdf,name=r?.row?.name;
      if(!valid()||r?.ok!==true||r.engine!==2754||r.found!==true||r.deleted||r.kind==='list'||r.dataSaved!==true||
         r.reportId!==reportId||r.row?.reportId!==reportId||r.row.clientId!==clientId||
         s?.reportId!==reportId||s.clientId!==clientId||s.destinationId!==ctx.destinationId||
         r.clientId&&r.clientId!==clientId||r.destinationId&&r.destinationId!==ctx.destinationId||
         s.template?.modeleId!==ctx.template?.modeleId||s.template?.sha256!==ctx.template?.sha256||
         !Number.isSafeInteger(r.revision)||r.revision<=ctx.baseRevision||r.currentRevision!==r.revision||
         p?.status!=='confirmed'||p.revision!==r.revision||p.fileId!==fileId||!p.driveRevision||
         !safeName(name)||!name.toLowerCase().endsWith('.pdf'))stop();
      return {name,revision:r.revision,driveRevision:p.driveRevision};
    };
    const seen=await read();
    if(await ask(Object.freeze({...seen,oldRevision:ctx.baseRevision}))!==true)
      stop('Le rapport est conservé. La suppression reste en attente.');
    const next=await read();
    if(recordTokenV2816(seen)!==recordTokenV2816(next))stop('Le rapport a encore changé. Vérifiez la nouvelle version.');
    const updated=await serial(id,async()=>{
      const current=await storage.get(id);
      if(!valid()||recordTokenV2816(current)!==recordTokenV2816(prior)||sends.has(id))stop();
      const context={...ctx,baseRevision:next.revision,expectedDriveRevision:next.driveRevision};
      const payload={reportId,clientId,fileId,baseRevision:next.revision,requestId:crypto.randomUUID()};
      const row={...current,context,payload,name:next.name,blocked:false,error:'',errorDetailsV2979:null,blockedCodeV378:'',savedAt:Date.now()};
      await storage.commit(row,true,current);
      if(valid())notify(row);
      return row;
    });
    if(!valid())stop();
    await syncRecord(updated);
  },async remove(context){
    const account=getAccount(),meta=reportContextV2754(context),stamp=generation;if(!account||!canWrite()||!meta)throw Error('Déverrouillez CDQ pour supprimer ce rapport.');const id=key(account,meta.reportId);
    let previousDeletionV2782=false;const record=await serial(id,async()=>{if(stamp!==generation||account!==getAccount()||!canWrite())throw Error('Le compte ou l’accès Drive a changé.');const old=await storage.get(id);
      if(stamp!==generation||account!==getAccount()||!canWrite())throw Error('Le compte ou l’accès Drive a changé.');
      if(old&&(old.account!==account||old.context.clientId!==meta.clientId||old.context.destinationId!==meta.destinationId||
         !old.deleted&&(old.context.baseRevision!==meta.baseRevision||(old.context.fileId||'')!==meta.fileId)))
        throw Object.assign(Error('Le rapport a changé. Actualisez le dossier avant de le supprimer.'),{code:'CONFLICT_REVISION'});
      if(old?.deleted){previousDeletionV2782=true;return old;}const normalized=old?.context||meta,payload={reportId:normalized.reportId,clientId:normalized.clientId,baseRevision:normalized.baseRevision,fileId:normalized.fileId||'',requestId:crypto.randomUUID()};
      const updated={...old,...(context.fields?{fields:reportFieldsV2754(context.fields),name:context.name||old?.name}:{}),key:id,account,context:normalized,payload,deleted:true,deleteAck:false,dataSaved:false,pending:true,blocked:false,error:'',savedAt:Date.now(),pdf:{status:'deleting',fileId:normalized.fileId||''}};await storage.commit(updated,true,old);notify(updated);return updated;});
    if(previousDeletionV2782&&record.deleted&&record.pending){const recovered=await reconcileDeletedV2760(record);if(recovered?.pending&&!recovered.blocked)queueMicrotask(()=>syncRecord(recovered));return recovered;}
    // Indice éphémère. Le journal durable et les reprises restent compatibles avec la 30.52.
    queueMicrotask(()=>syncRecord(record,context.waitList3053===true));return record;
  },async restore(context){
    const account=getAccount(),stamp=generation;if(!account||!canWrite()||!uuid(context?.reportId)||!context.clientId||!Number.isSafeInteger(context.baseRevision)||context.baseRevision<0)throw Error('Restauration de rapport non autorisée.');const id=key(account,context.reportId);
    const record=await serial(id,async()=>{
      const valid=()=>stamp===generation&&account===getAccount()&&canWrite();if(!valid())throw Error('Le compte ou l’accès Drive a changé.');const old=await storage.get(id);
      if(!valid())throw Error('Le compte ou l’accès Drive a changé.');
      if(old&&(old.account!==account||old.context.clientId!==context.clientId))throw conflictV2816();
      // Une ancienne action Annuler ne doit jamais viser la suppression suivante.
      const localRevision=Math.max(old?.serverRevision||0,old?.context.baseRevision||0);
      if(old&&context.fileId&&(old.context.fileId&&old.context.fileId!==context.fileId||
         old.context.destinationId!==context.destinationId||old.remoteDeletedV2784||
         old.deleted&&(old.pending||old.blocked||!old.deleteAck||localRevision>context.baseRevision)))throw conflictV2816();
      if(old&&!old.deleted&&(old.pending||old.blocked||old.dataSaved===false||localRevision>context.baseRevision+1))throw conflictV2816();
      if(old?.restoredAsReportId){const restored=await storage.get(key(account,old.restoredAsReportId));if(restored)return restored;}
      let baseRevision=context.baseRevision||old?.context.baseRevision||0;if(baseRevision===0){const latest=await rpc('status',{reportId:context.reportId,clientId:context.clientId});if(!valid())throw Error('Le compte ou l’accès Drive a changé.');if(latest?.deleted&&Number.isSafeInteger(latest.revision))baseRevision=latest.revision;}const request={reportId:context.reportId,clientId:context.clientId,baseRevision,fileId:context.fileId||old?.context.fileId||'',...(context.restoredFolderId?{restoredFolderId:context.restoredFolderId,destinationId:context.destinationId||old?.context.destinationId}:{})};
      let result;
      try{result=await rpc('restore',request);}
      catch(error){
        // Le pont de mutation peut restituer le code seul dans le message.
        const code=error?.code||error?.message||String(error);
        if(['CDQ_RESTORE_INCOMPLETE','RESTORE_NOT_CONFIRMED','ENGINE_UNAVAILABLE'].includes(code)||
           /network|failed to fetch|timeout|délai|réseau/i.test(code))throw incompleteRestoreV3053();
        if(code!=='RESTORE_LOCAL_DRAFT')throw error;
        result={ok:false,code};
      }
      if(!valid())throw Error('Le compte ou l’accès Drive a changé.');
      if(result?.code==='RESTORE_LOCAL_DRAFT'){
        if(baseRevision!==0||!context.restoredFolderId||!old?.fields)throw Error('Les réponses du brouillon à restaurer sont introuvables.');
        const restoredId=old.restoredAsReportId||crypto.randomUUID(),requestId=old.restoreRequestId||crypto.randomUUID(),meta=reportContextV2754({...old.context,reportId:restoredId,fileId:'',baseRevision:0,expectedDriveRevision:''});if(!meta)throw Error('Le modèle du brouillon ne peut pas être restauré.');
        // Persist the replacement identity first. A failed second commit retries
        // that same new report, while the cancelled identity stays tombstoned.
        await storage.commit({...old,pending:false,deleteAck:true,restoredAsReportId:restoredId,restoreRequestId:requestId},false,old);if(!valid())throw Error('Le compte a changé.');
        const payload=reportPayloadV2754(meta,old.fields,requestId,old.name),record={key:key(account,restoredId),account,context:meta,fields:payload.fields,name:old.name,payload,pending:true,dataSaved:false,blocked:false,error:'',pdf:{status:'pending'},restoredFromReportId:context.reportId,savedAt:Date.now()};
        await storage.commit(record,true,null);notify(record);return record;
      }
      const restoredFile=request.fileId||result?.pdf?.fileId;
      if(restoredFile&&baseRevision>0){
        const scope={...request,fileId:restoredFile};
        requireRestoreReceiptV3053(result?.restoreReceipt,scope,baseRevision+1);
        checkActiveReportV3053(result,scope);
        if(result.restored!==true||result.revision!==baseRevision+1||result.snapshot.baseRevision!==baseRevision||
           result.snapshot.destinationId!==context.destinationId||result.restoreReceipt.pdfPending!==(result.pdf.status!=='confirmed'))
          throw incompleteRestoreV3053();
      }
      if(!result?.ok||!result.restored||result.reportId!==context.reportId||!Number.isSafeInteger(result.revision)||result.revision<=baseRevision||
        result.clientId&&result.clientId!==context.clientId||result.row?.clientId&&result.row.clientId!==context.clientId||
        result.snapshot?.clientId&&result.snapshot.clientId!==context.clientId||result.snapshot?.reportId&&result.snapshot.reportId!==context.reportId||
        result.pdf?.fileId&&request.fileId&&result.pdf.fileId!==request.fileId||
        result.pdf?.status==='confirmed'&&(result.pdf.revision!==result.revision||!result.pdf.fileId||!result.pdf.driveRevision))
        throw Object.assign(Error(result?.message||result?.error||'La restauration du rapport n’a pas été confirmée.'),{code:result?.code||'RESTORE_UNCONFIRMED'});
      const source=result.snapshot||{},meta=reportContextV2754({...old?.context,...context,...source,reportId:context.reportId,clientId:context.clientId,baseRevision:result.revision,fileId:result.pdf?.fileId||source.fileId||context.fileId||old?.context.fileId||'',expectedDriveRevision:result.pdf?.driveRevision||old?.context.expectedDriveRevision||''});
      if(!meta)throw Error('La restauration ne confirme pas le modèle du rapport.');const fields=reportFieldsV2754(source.fields||old?.fields),pdf=result.pdf||{status:'pending'},pending=pdf.status!=='confirmed'||Number(pdf.revision)!==result.revision,name=source.name||old?.name;
      const updated={...old,key:id,account,context:meta,name,fields,payload:reportPayloadV2754(meta,fields,crypto.randomUUID(),name),deleted:false,deleteAck:false,remoteDeletedV2784:false,restoredFromRevision:baseRevision,restoreReceipt:result.restoreReceipt,serverRevision:result.revision,dataSaved:true,pending,blocked:false,error:'',pdf,savedAt:Date.now()};await storage.commit(updated,pending,old);notify(updated);return updated;
    });if(record.pending)queueMicrotask(()=>syncRecord(record));return record;
  },async refreshRestoredV3053(proof,{owner,clientId,fileId}){
    const account=getAccount(),stamp=generation,scope={owner,clientId,fileId,reportId:proof?.reportId};
    const valid=()=>account&&owner===account&&account===getAccount()&&stamp===generation&&canWrite();
    if(!valid())throw Error('Le compte ou l’accès Drive a changé.');
    requireRestoreReceiptV3053(proof,scope,proof?.revision);
    const result=await rpc('read',{clientId,fileId,reportId:proof.reportId});
    if(!valid())throw Error('Le compte ou l’accès Drive a changé.');
    if(result?.revision!==proof.revision)throw incompleteRestoreV3053();
    return this.acceptRestoredReadV3053(result,scope);
  },async acceptRestoredReadV3053(result,scope){
    if(scope.owner!==getAccount()||result?.found!==true)throw incompleteRestoreV3053();
    checkActiveReportV3053(result,scope);
    const {snapshot,pdf,revision}=result;
    return this.remember({context:{...snapshot,baseRevision:revision,expectedDriveRevision:pdf.driveRevision},
      fields:snapshot.fields,name:snapshot.name,pdf,serverRevision:revision,[restoredRead]:true});
  },async remember({context,fields,name,pdf,serverRevision,[restoredRead]:reactivated=false}){
    const account=getAccount(),meta=reportContextV2754(context),stamp=generation;if(!account||!meta)throw Error('Identité du rapport invalide.');const id=key(account,meta.reportId);
    return serial(id,async()=>{const old=await storage.get(id);if(stamp!==generation||account!==getAccount())throw Error('Le compte a changé.');
      const moved=old&&(old.context.clientId!==meta.clientId||old.context.destinationId!==meta.destinationId),revision=Number(serverRevision??meta.baseRevision)||0;
      // Serial with saves: a location refresh may never consume an outbox item,
      // including one accepted by the server but still awaiting its Drive PDF.
      if(moved&&!old.deleted&&(old.pending||old.blocked||old.dataSaved===false||old.serverRevision>revision))throw Object.assign(Error('Ce rapport a changé de dossier alors que des réponses locales sont en attente. Elles restent conservées; terminez leur vérification avant de rouvrir le fichier.'),{code:'REPORT_LOCATION_CONFLICT'});
      if(reactivated&&old){
        // Ne remplacer qu’une suppression confirmée et dépassée, jamais une
        // intention en attente, une copie à récupérer ou une révision récente.
        if(old.account!==account||moved||old.context.fileId!==meta.fileId||old.remoteDeletedV2784||old.blocked||
           old.pending||!old.deleted&&old.dataSaved===false||old.deleted&&!old.deleteAck||
           Math.max(old.serverRevision||0,old.context.baseRevision||0)+(old.deleted?1:0)>revision)throw conflictV2816();
      }else if(old?.remoteDeletedV2784||old?.deleted||old?.pending&&!old.dataSaved)return old;
      if(old&&old.serverRevision>revision)return old;
      const normalized=reportFieldsV2754(fields),observation=observedReportStateV2784(old,{revision,fields:normalized,name}),publication=pdf||{status:'confirmed',fileId:meta.fileId,revision},pending=publication.status!=='confirmed'||Number(publication.revision)!==revision,record={key:id,account,...(observation.requestId&&old.draftKeyV2816?{draftKeyV2816:old.draftKeyV2816}:{}),context:{...meta,baseRevision:revision},fields:normalized,name,serverRevision:revision,dataSaved:true,pending,blocked:!!(observation.requestId&&old.blocked),error:observation.requestId?old.error||'':'',savedAt:observation.savedAt,observationOnlyV2784:observation.observationOnlyV2784,pdf:publication,payload:observation.requestId?old.payload:{...meta,baseRevision:revision,requestId:crypto.randomUUID(),name,fields:normalized}};
      await storage.commit(record,pending,old);if(!pending&&observation.requestId)await journal.mark(record.draftKeyV2816,'confirmed');notify(record);if(pending)queueMicrotask(()=>syncRecord(record));return record;
    });
  },async get(context){const account=getAccount();if(!account)return null;if(typeof context==='string')return storage.get(key(account,context));if(context?.reportId)return storage.get(key(account,context.reportId));if(context?.fileId)return storage.byFileId?storage.byFileId(account,context.fileId):(await storage.all(account)).find(record=>record.account===account&&(record.context.fileId===context.fileId||record.pdf?.fileId===context.fileId))||null;return null;},async all(){const account=getAccount();return account?(await storage.all(account)).filter(record=>record.account===account):[];},async metadata({clientId}={}){const account=getAccount();if(!account)return [];return storage.metadata?storage.metadata(account,clientId):(await storage.all(account)).filter(record=>record.account===account&&(!clientId||record.context?.clientId===clientId));},async synchronizeReportV2789(reportId){
    const account=getAccount(),stamp=generation;if(!account)return;
    let record=await storage.get(key(account,reportId));
    if(stamp!==generation||account!==getAccount()||!canWrite()||!record?.pending)return;
    if(record.deleted&&record.blocked)record=await reconcileDeletedV2760(record);
    else if(templateBlockedV2979(record))record=await recoverTemplateBlockedV2979(record);
    // Only an exact targeted resume, never a mass unblock on reconnect.
    if(record?.blocked && !record.deleted && !record.remoteDeletedV2784 && !record.dataSaved && record.payload?.preparedPdfV2759 && preparedRefusalV378({code:record.blockedCodeV378,message:record.error})){
      const seen=record;record=await serial(record.key,async()=>{
        const current=await storage.get(seen.key);
        if(stamp!==generation||account!==getAccount()||!canWrite()||recordTokenV2816(current)!==recordTokenV2816(seen))return null;
        const next={...current,blocked:false};await storage.commit(next,true,current);return next;
      });
    }
    if(stamp!==generation||account!==getAccount()||!canWrite()||!record?.pending||record.blocked)return;
    await syncRecord(record);
  },async resume({reportIds}={}){const account=getAccount(),selected=Array.isArray(reportIds)?new Set(reportIds):null;if(!account)return;const records=storage.pending?await storage.pending(account,reportIds):await storage.all(account);for(const record of records)if(record.account===account&&record.pending&&(!selected||selected.has(record.context.reportId))){notify(record);if(record.deleted)reconcileDeletedV2760(record).then(recovered=>{if(recovered?.pending&&!recovered.blocked)syncRecord(recovered);}).catch(()=>{});else if(!record.blocked)syncRecord(record);}},lock(){generation++;editorsV2816.clear();for(const timer of timers.values())clearTimeout(timer);timers.clear();},stats:()=>({inflight:sends.size,queuedTimers:timers.size})};
}
