import {sauvegarderSilo3087} from './silo-upload-v3087.mjs';
import {contexteBris3013,actionBris3013,verifierPauseBris3013,ouvrirBrisSilo3087,preuveSilo3087,intermediaireSilo3087,validerFinSilo3087,cleSilo3087} from './bris-3013-host.mjs';
import {captureSavedCalibration,retainSavedCalibration,calibrationSavedFileId} from './calibration-save-v2784.mjs';
import {createReaderSaveProgressV2758} from './reader-save-progress-v2758.mjs';
import {reportContextV2754,reportFieldsV2754} from './report-engine-client-v2754.mjs';
import {validatedPdfSaveInfoV2753} from './pdf-work-v2729.mjs';
import {createReaderEquipmentGateV2746} from './reader-equipment-edits-v2746.mjs';
import {recognizeBundledReaderSourceV2730} from './reader-bundled-source-v2730.mjs';
import {createBundledOpeningV2753} from './reader-bundled-opening-v2753.mjs';
import {validatedReaderStaticArtworkV2753} from './reader-static-artwork-binding-v2753.mjs';

// Filled only by the final package builder; source checkouts use worker OPEN.
const BUNDLED_OPENING_PIN_V2753=Object.freeze({"build":"private-v30.45-terrain-bleu-09-prive","manifestSha256":"56643aeb221ad49fce7c8f0a86524eccff0a052c57230ed7ac269e175314fe43","normalizerSha256":"c19ebba8376fad0477f4905a369779487ff78503e4f17fc3835059d6c0db0ba5"});
const bundledOpeningV2753=createBundledOpeningV2753({pin:BUNDLED_OPENING_PIN_V2753});

const androidReaderV2956=!!window.BalanceCDQNative||/BalanceCDQAndroid\//i.test(navigator.userAgent);
export function readerSlotOccupiedV2956(){
  return !!(active||pendingReaderV2730||preparedReaderV2730||parkedReaderV2730);
}
let active=null;
export const currentReader=()=>active;
let openQueue=Promise.resolve();
let parkedReaderV2730=null,pendingReaderV2730=null,poolEpochV2730=0;
let secondEngineTimerV2731=null;
let preparedReaderV2730=window.cdqPreparedReaderV2729||null;
function retireReaderSlotV2730(prepared){prepared?.cancel?.();prepared?.frame?.remove();}
// The legacy menu prewarm writes this public slot directly. Adopt that write
// before its append, retiring the idle LRU so an active reader cannot gain a
// third iframe even when the initial prewarm is retried after a failure.
Object.defineProperty(window,'cdqPreparedReaderV2729',{configurable:true,get:()=>preparedReaderV2730,set:prepared=>{
  if(prepared===preparedReaderV2730)return;
  const prior=preparedReaderV2730;preparedReaderV2730=prepared;
  if(!prepared)return;
  if(prior){
    if(active||pendingReaderV2730)retireReaderSlotV2730(prior);
    else{retireReaderSlotV2730(parkedReaderV2730);parkedReaderV2730=prior;prior.frame.id='cdq-reader-parked-v2730';}
  }
  if(active||pendingReaderV2730){retireReaderSlotV2730(parkedReaderV2730);parkedReaderV2730=null;}
}});
function retirePreparedReaderV2730(){
  clearTimeout(secondEngineTimerV2731);secondEngineTimerV2731=null;
  poolEpochV2730++;
  const retained=new Set([preparedReaderV2730,parkedReaderV2730,pendingReaderV2730]);
  preparedReaderV2730=parkedReaderV2730=pendingReaderV2730=null;
  // Access checks may temporarily suspend the workspace. Retire every idle
  // cache, but keep the active form and its unsaved answers under its existing
  // layout/access contract. The epoch still fences queued replacement opens.
  for(const prepared of retained)retireReaderSlotV2730(prepared);
}
for(const type of ['pagehide','cdq:drive-cleared-v2632'])window.addEventListener(type,retirePreparedReaderV2730);
window.addEventListener('cdq:access-state-v2527',event=>{if(event.detail!=='ready')retirePreparedReaderV2730();});
function readerRouteV2730(data,sourceBlob){
  if(data.readerPreparedVersion===2730&&data.initialValues&&Object.values(data.initialValues).some(value=>String(value??'').trim()))return 'draft:'+sourceBlob.size;
  return data.fileId?'file:'+String(data.fileId):null;
}
function prepareClosedReaderV2730(frame,route){
  if(androidReaderV2956&&preparedReaderV2730){retireReaderSlotV2730(preparedReaderV2730);preparedReaderV2730=null;}
  if(preparedReaderV2730){retireReaderSlotV2730(parkedReaderV2730);parkedReaderV2730=preparedReaderV2730;parkedReaderV2730.frame.id='cdq-reader-parked-v2730';}
  frame.hidden=true;frame.id='cdq-reader-prewarm-v2554';frame.setAttribute('aria-hidden','true');
  frame.style.cssText='position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none;border:0';
  let settle,timer,finished=false;const prepared={frame,route,ready:false,readyPromise:new Promise(resolve=>{settle=resolve;})};
  const done=ready=>{if(finished)return;finished=true;clearTimeout(timer);window.removeEventListener('message',receive);prepared.ready=ready;settle(ready);if(!ready){if(preparedReaderV2730===prepared)preparedReaderV2730=null;if(parkedReaderV2730===prepared)parkedReaderV2730=null;frame.remove();}};
  const receive=event=>{if(event.source!==frame.contentWindow||event.origin!==location.origin)return;if(event.data?.type==='CDQ_READER_READY')done(true);if(event.data?.type==='CDQ_READER_RESET_FAILED_V2730')done(false);};
  prepared.cancel=()=>done(false);timer=setTimeout(()=>done(false),8000);window.addEventListener('message',receive);preparedReaderV2730=prepared;
}
function prepareSecondEngineV2731(owner,ownerFrame,valid){
  if(androidReaderV2956||secondEngineTimerV2731!==null||preparedReaderV2730||parkedReaderV2730||pendingReaderV2730)return;
  // Compile only the empty worker/sandbox after the current report is editable.
  // No PDF bytes, fields or canvas are requested until a later explicit open.
  secondEngineTimerV2731=setTimeout(()=>{
    secondEngineTimerV2731=null;
    if(!valid()||!ownerFrame.isConnected||pendingReaderV2730||(active&&active!==owner))return;
    const frames=new Set([ownerFrame,preparedReaderV2730?.frame,parkedReaderV2730?.frame].filter(frame=>frame?.isConnected));
    if(frames.size>=2)return;
    const frame=document.createElement('iframe');frame.id='cdq-reader-prewarm-v2554';frame.title='Lecteur PDF CDQ';
    frame.hidden=true;frame.setAttribute('aria-hidden','true');frame.referrerPolicy='origin';
    frame.style.cssText='position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none;border:0';
    frame.src=new URL('./reader-v2525.html',import.meta.url).href;
    let settle,timer,finished=false;const prepared={frame,ready:false,readyPromise:new Promise(resolve=>{settle=resolve;})};
    const done=ready=>{if(finished)return;finished=true;clearTimeout(timer);window.removeEventListener('message',receive);prepared.ready=ready;settle(ready);if(!ready){if(preparedReaderV2730===prepared)preparedReaderV2730=null;if(parkedReaderV2730===prepared)parkedReaderV2730=null;frame.remove();}};
    const receive=event=>{if(event.source!==frame.contentWindow||event.origin!==location.origin)return;if(!valid())return done(false);if(event.data?.type==='CDQ_READER_READY')done(true);if(event.data?.type==='CDQ_READER_INIT_FAILED_V2731')done(false);};
    prepared.cancel=()=>done(false);timer=setTimeout(()=>done(false),8000);window.addEventListener('message',receive);
    window.cdqPreparedReaderV2729=prepared;document.body.append(frame);
  },320);
}
export function openReader(data){
  // Bind provenance, access mode and the flat identity sidecar to the same
  // immutable Blob before queuing or hashing. The caller may refresh its record.
  const request={...data};
  request.reportEngineV2754=(typeof request.onSaveSnapshot==='function'||request.readOnly&&request.reportSnapshotV2754)?reportContextV2754(request.reportEngineV2754):null;
  if(request.reportSnapshotV2754)request.reportSnapshotV2754=reportFieldsV2754(request.reportSnapshotV2754);
  if(request.initialValues&&typeof request.initialValues==='object')request.initialValues={...request.initialValues};
  const work=window.cdqPdfWorkV2729,context={sourceBlob:request.blob,poolEpoch:poolEpochV2730,work,workEpoch:work?.stats().epoch};
  const result=openQueue.then(async()=>{
    const checkCurrent=()=>{if(request.isCurrentOpeningV2757?.()===false||context.poolEpoch!==poolEpochV2730||context.work&&(window.cdqPdfWorkV2729!==context.work||context.work.stats().epoch!==context.workEpoch))throw Error('Le compte ou l’accès Drive a changé.');};
    checkCurrent();
    if(request.reportEngineV2754&&request.reportSnapshotV2754){
      const {loadPinnedReportTemplateV2788}=await import('./report-template-pins-v2788.mjs');checkCurrent();
      const template=await loadPinnedReportTemplateV2788(request.reportEngineV2754.template,{family:request.reportEngineV2754.family,blob:context.sourceBlob,checkCurrent});checkCurrent();
      // The registry and bytes must match the original pin, including history.
      request.blob=template.blob;request.readerPreparedVersion=2730;context.sourceBlob=template.blob;
    }
    return openReaderInternal(request,context);
  });openQueue=result.then(()=>undefined,()=>undefined);return result;
}
async function openReaderInternal(data,context){
  const valid=()=>data.isCurrentOpeningV2757?.()!==false&&context.poolEpoch===poolEpochV2730&&(!context.work||(window.cdqPdfWorkV2729===context.work&&context.work.stats().epoch===context.workEpoch));
  const guardContext=()=>{if(!valid())throw Error('Le compte ou l’accès Drive a changé.');};
  guardContext();
  // Metadata refreshes and duplicate open messages must not replace this form.
  if(data.fileId&&active&&active.fileId===String(data.fileId)){if(data.replacePreviewV2757&&active.previewV2757&&active.readerSessionV2757===data.readerSession&&active.readerPhaseV2757===data.priorPhaseV2757)active.disposePreviewV2757(true);else return active;}
  if(active){
    await active.requestClose();
    guardContext();
  }
  let bris3013=null,brisPending3013=false,brisArchived3013=false,intermediate3013=null;
  let brisSiloErreur='',siloSave3087='',siloProof3087=null,pointsEnAttente3090=null;
  const technicianSourceV2767=data.workspaceSource||document.getElementById('app')?.contentWindow;
  const workspaceContextV2767=()=>{try{return technicianSourceV2767?.cdqReaderWorkspaceV2767?.()||null;}catch{return null;}};
  const technicianContextV2767=()=>{try{return technicianSourceV2767?.cdqTechniciansV2767?.()||null;}catch{return null;}};
  const {sourceBlob}=context;
  if(!(sourceBlob instanceof Blob)||sourceBlob.type!=='application/pdf'||!sourceBlob.size||sourceBlob.size>32*1024*1024)throw Error('PDF invalide.');
  // Prepare the PDF while the retained viewer/worker/sandbox is becoming ready,
  // rather than starting this only after the iframe's READY round trip.
  const {work,workEpoch}=context,route=readerRouteV2730(data,sourceBlob);
  const pdfPreparation=(async()=>{
    const derived=await bundledOpeningV2753.prepare(sourceBlob,{epoch:workEpoch??0,getEpoch:()=>work?.stats().epoch??0,checkCurrent:guardContext,fetchBudgetMs:1000,requireEdition:true});guardContext();
    if(derived)return {blob:derived.blob,preparedVersion:2730,knownNonSilo3087:true,normalized:true,sourceSha256:derived.sourceSha256,normalizedSha256:derived.normalizedSha256};
    if(data.readerPreparedVersion===2730)return {blob:sourceBlob,preparedVersion:2730};
    // Only the packaged catalog can establish missing local provenance. A
    // remote name, revision or metadata flag never substitutes for these bytes.
    const {REPORT_TEMPLATES}=await import('./report-templates-v2636.mjs');guardContext();
    const canonical=await recognizeBundledReaderSourceV2730(sourceBlob,REPORT_TEMPLATES);guardContext();
    if(canonical)return {blob:sourceBlob,preparedVersion:2730,knownNonSilo3087:true};
    if(!work)return null;
    const result=await work.requestBlob('open',sourceBlob,{summary:false},{epoch:workEpoch,valid});guardContext();
    const artwork=validatedReaderStaticArtworkV2753(result.info?.staticArtworkV2753);
    return {blob:new Blob([result.bytes],{type:'application/pdf'}),normalized:true,...(artwork&&artwork.bytesLength===result.bytes.byteLength?{staticArtworkV2753:artwork}:{})};
  })().catch(error=>({error}));
  let prepared=null;
  // Android ne reprend que le lecteur préchargé qui n'a encore ouvert aucun PDF.
  if(androidReaderV2956&&preparedReaderV2730){prepared=preparedReaderV2730;preparedReaderV2730=null;}
  else if(route&&preparedReaderV2730?.route===route){prepared=preparedReaderV2730;preparedReaderV2730=null;}
  else if(route&&parkedReaderV2730?.route===route){prepared=parkedReaderV2730;parkedReaderV2730=null;}
  else if(preparedReaderV2730&&!Object.hasOwn(preparedReaderV2730,'route')){prepared=preparedReaderV2730;preparedReaderV2730=null;}
  else if(parkedReaderV2730){prepared=parkedReaderV2730;parkedReaderV2730=null;}
  // With only a different MRU retained, create the second frame. Once both
  // slots exist, the parked LRU above is recycled instead of allocating more.
  pendingReaderV2730=prepared;
  if(prepared?.readyPromise&&!prepared.ready)await prepared.readyPromise;
  if(!valid()){if(pendingReaderV2730===prepared)pendingReaderV2730=null;retireReaderSlotV2730(prepared);guardContext();}
  const reused=!!prepared?.ready&&prepared.frame?.isConnected;
  if(prepared&&!reused)retireReaderSlotV2730(prepared);
  const frame=reused?prepared.frame:document.createElement('iframe');frame.id='legacy-pdf-reader';frame.title='Lecteur PDF CDQ';
  pendingReaderV2730={frame};
  if(!reused)frame.src=new URL('./reader-v2525.html',import.meta.url).href;frame.referrerPolicy='origin';frame.removeAttribute('aria-hidden');
  frame.style.cssText='position:fixed;inset:0;width:100%;height:100%;border:0;z-index:2147483000;background:#101820';
  frame.hidden=false;
  function captureCalibrationV2784(m){if(calibrationSavesV2784.has(m.requestId))return;const c=workspaceContextV2767();calibrationSavesV2784.set(m.requestId,captureSavedCalibration({owner:c?.ready?c.owner:'',fileId:calibrationSavedFileId({fileId:data.fileId,copy:data.editCopyV2756}),saveId:m.requestId,name:m.name||data.name,items:m.calibrationDevicesV2784,readOnly:data.readOnly}));}
  function retainCalibrationV2784(m,result){const c=workspaceContextV2767();retainSavedCalibration(calibrationSavesV2784.get(m.requestId),{currentOwner:c?.ready?c.owner:'',isCurrent:valid,result,retain:detail=>technicianSourceV2767?.cdqCalibrationV2565?.recordSaved?.(detail)});}
  const origin=new URL(frame.src).origin,saves=new Map(),calibrationSavesV2784=new Map();let closed=false,guard=false,ready=false,opened=false,prefillValues=null,closeWaiters=[],pendingClose=false,handle=null;
  let workspaceOwner=null,lastWorkspaceLayout=null;
  function layout(message){
    if(!data.workspaceSource)return;
    if(message)lastWorkspaceLayout=message;
    else message=lastWorkspaceLayout;
    try{
      const source=data.workspaceSource,doc=source.document,root=doc.documentElement;
      if(!root.classList.contains('cdq-mobile-layout'))return;
      workspaceOwner??=root.dataset.cdqWorkspaceOwner||'';
      // Access checks temporarily blank the public identity. Keep the document
      // and its fields alive; genuine loss of access suspends their display.
      const state=message?.accessState||'ready',pending=['pending','checking'].includes(state);
      const account=String(message?.account||message?.owner?.split('|')[0]||'');
      const original=String(workspaceOwner||'').split('|')[0];
      if(message&&((account&&original&&account!==original)||(!pending&&!message.canRead))){
        frame.hidden=true;return;
      }
      // Delayed report/list renders may change the workspace route. Access loss
      // suspends the reader; only an explicit close destroys its form.
      frame.hidden=false;root.classList.add('cdq-workspace-reader-open');
      root.dataset.cdqReaderSessionV2679=marker;
      const bounds=source.frameElement?.getBoundingClientRect(),offset=bounds?.top||0,viewport=window.visualViewport?.height||innerHeight;
      const top=root.classList.contains('cdq-desktop-v2676')?(parseFloat(getComputedStyle(root).getPropertyValue('--cdq-pc-top'))||152):Math.max(0,offset+(doc.getElementById('appHeader')?.getBoundingClientRect().bottom||0)),bottom=root.classList.contains('cdq-desktop-v2676')?10:Math.max(0,viewport-offset-(doc.querySelector('.bottom-nav')?.getBoundingClientRect().top||viewport));
      if(root.classList.contains('cdq-desktop-v2676')){
        source.cdqDesktopModel2?.layout();
        const safeTop=Math.max(top,Math.ceil(offset+(doc.getElementById('appHeader')?.getBoundingClientRect().bottom||0)+12));
        const left=(bounds?.left||0)+(parseFloat(getComputedStyle(root).getPropertyValue('--cdq-pc-left'))||232);
        for(const [key,value]of Object.entries({top:safeTop+'px',left:left+'px',right:'10px',bottom:'10px',width:Math.max(0,innerWidth-left-10)+'px',height:Math.max(0,viewport-safeTop-10)+'px'}))frame.style.setProperty(key,value,'important');
        document.documentElement.style.setProperty('--cdq-pc-shell-top',safeTop+'px');document.documentElement.style.setProperty('--cdq-pc-shell-left',left+'px');
      }else{frame.style.inset=top+'px 0 '+bottom+'px';frame.style.height=Math.max(0,viewport-top-bottom)+'px';}
    }catch{}
  }
  const marker='cdq-reader-'+crypto.randomUUID();
  const saveProgressV2758=createReaderSaveProgressV2758();
  saveProgressV2758.open({owner:data.saveProgressOwnerV2758,readerRequestId:marker,readerPhaseV2757:data.readerPhaseV2757||0});
  let equipmentDispositionV2746='close';
  const equipmentGateV2746=createReaderEquipmentGateV2746({readerSession:marker,sourceId:String(data.fileId||''),
    canReceive:()=>opened&&!closed&&!data.readOnly&&valid(),
    onEdit:detail=>data.onEquipmentEdit?.(detail),onEnd:detail=>data.onEquipmentEditEnded?.(detail)});
  const tell=message=>{if(!closed)frame.contentWindow?.postMessage(message,origin)};
  let pendingTechnicianDirectory = false;
  function techniciansChangedV2767(){
    if(closed || !valid())return;
    pendingTechnicianDirectory = !opened;
    if(opened)tell({type:'CDQ_READER_TECHNICIANS_V2767',context:technicianContextV2767(),readerRequestId:marker});
  }
  try{technicianSourceV2767?.addEventListener('cdq:technicians-v2767',techniciansChangedV2767);}catch{}
  // L'éditeur peut déjà recevoir des saisies avant la livraison de OPENED.
  // En cas de doute, garder le dialogue normal et toutes ses protections.
  let ordreOuvertureEnvoye=false;
  function chargementAndroid(){
    if(closed||opened||!androidReaderV2956||!data.workspaceSource||!data.fileId||
       data.editCopyV2756||brisPending3013||saves.size)return false;
    // Avant cet envoi, aucun champ du rapport ne peut être modifié, même
    // si le cadre est vide ou que son moteur de calcul démarre encore.
    if(!ordreOuvertureEnvoye)return true;
    try{
      const viewer=frame.contentDocument?.getElementById('viewer');
      return !!viewer&&viewer.dataset.ready!=='true'&&viewer.inert===true;
    }catch{return false;}
  }
  function requestClose(){
    if(chargementAndroid()){close(false);return;}
    if(opened)tell({type:'CDQ_READER_REQUEST_CLOSE'});else pendingClose=true;
  }
  // Retour Android est consommé immédiatement. Un retour dans un menu
  // ne doit créer ni attente de fermeture ni navigation différée.
  function requestBack(){
    if(closed)return true;
    if(opened)tell({type:'CDQ_READER_REQUEST_CLOSE',back3103:true});
    else if(chargementAndroid())close(false);
    else if(!pendingClose)pendingClose='back';
    return true;
  }
  function pop(){if(closed)return;history.pushState({cdqReader:marker},'',location.href);requestBack();}
  let replacingPreviewV2757=false;
  function close(reusable=false,failure=null){
    if(closed)return;closed=true;try{technicianSourceV2767?.removeEventListener('cdq:technicians-v2767',techniciansChangedV2767);}catch{}saveProgressV2758.close();if(active===handle)active=null;clearTimeout(timer);
    equipmentGateV2746.end(equipmentDispositionV2746);
    window.removeEventListener('message',receive);window.removeEventListener('popstate',pop);window.removeEventListener('resize',resize);window.removeEventListener('cdq:keyboard-insets-v2653',resize);window.visualViewport?.removeEventListener('resize',resize);
    clearTimeout(delaiAndroid);
    // Le cadre conserve aussi son worker PDF et son moteur de calcul.
    // Libérer les trois ensemble avant le prochain rapport Android.
    if(!androidReaderV2956&&reusable&&opened&&valid())prepareClosedReaderV2730(frame,route);
    else frame.remove();
    try{const root=data.workspaceSource?.document.documentElement;if(root?.dataset.cdqReaderSessionV2679===marker)delete root.dataset.cdqReaderSessionV2679;root?.classList.remove('cdq-workspace-reader-open');data.workspaceSource?.cdqWorkspaceV2638?.readerClosed();data.workspaceSource?.cdqWorkspaceV2638?.measure();}catch{}
    // A delayed history.back() could otherwise reach and close the next PDF.
    if(guard&&history.state?.cdqReader===marker)history.replaceState(null,'',location.href);
    if(!replacingPreviewV2757)data.onClose?.();
    try{data.workspaceSource?.dispatchEvent?.(new CustomEvent('cdq:reader-closed-v2703'));}catch{}
    for(const waiter of closeWaiters){clearTimeout(waiter.timer);if(failure)waiter.reject(failure);else waiter.resolve();}closeWaiters=[];
  }
  function openingFailed(error){
    // A failed parse/sandbox must release the new-report request immediately,
    // rather than keeping the workspace busy until the 30-second watchdog.
    try{data.onError?.(error);}finally{close(false,error);}
  }
  async function receive(event){
    if(!closed&&data.workspaceSource&&event.source===data.workspaceSource&&event.origin===location.origin&&event.data?.type==='CDQ_WORKSPACE_LAYOUT_V2638'){layout(event.data);return;}
    if(!closed&&data.workspaceSource&&event.source===data.workspaceSource&&event.origin===location.origin&&['CDQ_WORKSPACE_READER_HOME_V2640','CDQ_WORKSPACE_READER_NAV_V2677'].includes(event.data?.type)){
      if(event.data.userInitiated===true&&event.data.readerSession===marker)requestClose();return;
    }
    if(closed||event.source!==frame.contentWindow||event.origin!==origin)return;
    const m=event.data||{};
    if(!opened&&((m.type==='CDQ_READER_OPEN_FAILED_V2731'&&m.readerRequestId===marker)||(m.type==='CDQ_READER_INIT_FAILED_V2731'&&!ready))){
      openingFailed(new Error(String(m.error||'Le lecteur n’a pas pu ouvrir ce PDF. Réessayez son ouverture.').slice(0,500)));return;
    }
    if(m.type==='CDQ_READER_READY'){
      if(ready)return;
      ready=true;
      if(!guard&&!window.BalanceCDQNative&&!/BalanceCDQAndroid\//i.test(navigator.userAgent)){history.pushState({cdqReader:marker},'',location.href);guard=true;window.addEventListener('popstate',pop);}
      const result=pdfPreparation?await pdfPreparation:null;if(closed)return;if(result?.error){openingFailed(result.error);return;}
      if(!valid()){openingFailed(Error('Le compte ou l’accès Drive a changé.'));return;}
      try{
        bris3013=contexteBris3013(data,result,workspaceContextV2767(),technicianContextV2767());
        if(!bris3013&&!result?.knownNonSilo3087&&data.siloClient3087&&!data.reportEngineV2754){
          const silo=await ouvrirBrisSilo3087(data,technicianSourceV2767,()=>!closed&&valid(),technicianContextV2767());
          if(closed)return;
          guardContext();
          brisSiloErreur=silo.error||'';
          if(silo.context||silo.error)data.reportEngineImportV2754=null;
          if(silo.context){
            bris3013=silo.context;
            siloSave3087=bris3013.request;
            if(bris3013.siloArchived)brisArchived3013=brisPending3013=true;
          }
        }
      }catch(error){openingFailed(error);return;}
      ordreOuvertureEnvoye=true;
      tell({type:'CDQ_READER_OPEN',readerRequestId:marker,localDraft3092:data.localDraft3092===true,bris3013,brisSiloErreur,readerPhaseV2757:data.readerPhaseV2757||0,saveProgressOwnerV2758:data.saveProgressOwnerV2758,blob:sourceBlob,preparedBlob:result?.blob,readerPreparedVersion:result?.preparedVersion===2730?2730:undefined,readerNormalizedV2730:result?.normalized===true,preparedEpoch:workEpoch,staticArtworkV2753:result?.staticArtworkV2753,resumeContextV2767:(()=>{const c=workspaceContextV2767();return c?.ready?{owner:c.owner,sessionId:c.sessionId,clientId:data.reportEngineV2754?.clientId||data.editCopyV2756?.destination?.clientId||c.clientId,fileId:String(data.fileId||''),fileName:typeof data.name==='string'?data.name.trim():'',localCopy:!!data.editCopyV2756,revision:JSON.stringify([data.reportEngineV2754?.reportId||'',data.reportEngineV2754?.baseRevision??null,data.sourceRevisionV2767||''])}:null;})(),techniciansV2767:technicianContextV2767(),initialValues:data.initialValues,modeleId:data.modeleId,reportEngineV2754:data.reportEngineV2754,reportEngineImportV2754:typeof data.onSaveSnapshot==='function'?data.reportEngineImportV2754:null,reportSnapshotV2754:data.reportSnapshotV2754,name:data.name,theme:data.theme,fileId:data.onSave||data.onSaveSnapshot?String(data.fileId||'local-copy'):'',readOnly:!!data.readOnly,autoReportName:data.autoReportName===true,desktop:!!data.workspaceSource?.document.documentElement.classList.contains('cdq-desktop-v2676')});
    }
    if(m.type==='CDQ_READER_OPENED'&&m.readerRequestId===marker){opened=true;clearTimeout(timer);if(pendingTechnicianDirectory)techniciansChangedV2767();if(data.reportEngineImportV2754&&m.reportEngineV2754){const imported=reportContextV2754(m.reportEngineV2754),candidate=data.reportEngineImportV2754;if(imported&&imported.reportId===candidate.reportId&&imported.fileId===candidate.fileId&&imported.clientId===candidate.clientId&&imported.destinationId===candidate.destinationId)data.reportEngineV2754=imported;}data.onOpened?.({reportEngineV2754:data.reportEngineV2754});if(prefillValues)tell({type:'CDQ_READER_PREFILL_V2642',fileId:String(data.fileId||''),values:prefillValues});if(pendingClose==='back')requestBack();else if(pendingClose)requestClose();prepareSecondEngineV2731(handle,frame,valid);}
    if(m.type==='CDQ_SILO_PREPARE_3090'&&m.readerRequestId===marker){
      const response={type:'CDQ_SILO_RESULT_3090',readerRequestId:marker,requestId:m.requestId};
      const current=bris3013;
      const alive=()=>!closed&&valid()&&current===bris3013&&current?.silo&&!data.readOnly&&
        !current.confirmOnly&&!brisPending3013&&!brisArchived3013&&!siloSave3087&&!intermediate3013;
      try{
        if(!alive())throw Error('Terminez l’enregistrement ou le bris de sceau et rouvrez le rapport avant de modifier le nombre de points de test.');
        const {changerPointsSilo3090}=await import('./bris-3013-host.mjs');
        const context=await changerPointsSilo3090(current,m.count,technicianSourceV2767,alive);
        if(!alive())throw Error('La révision du silo a changé.');
        pointsEnAttente3090={requestId:m.requestId,context,alive};
        tell({...response,context});
      }catch(error){if(!closed)tell({...response,error:error.message});}
      return;
    }
    if(m.type==='CDQ_SILO_APPLY_3090'&&m.readerRequestId===marker){
      if(pointsEnAttente3090?.requestId===m.requestId&&pointsEnAttente3090?.alive()){
        bris3013=pointsEnAttente3090.context;pointsEnAttente3090=null;
      }
      return;
    }
    if(m.type==='CDQ_READER_BRIS_3013'&&opened&&m.readerRequestId===marker&&bris3013){
      const response={type:'CDQ_READER_BRIS_RESULT_3013',readerRequestId:marker,requestId:m.requestId};
      try{
        if(bris3013.silo&&!cleSilo3087(bris3013,m.payload))throw Error('Cette intervention ne correspond pas au silo ouvert.');
        if(m.action==='intermediate'){
          const {owner,clientId,reportId,readerSession}=bris3013;
          const saveId=m.payload?.saveId;
          const same=()=>{
            const w=workspaceContextV2767();
            return opened&&!closed&&valid()&&!brisPending3013&&!brisArchived3013&&!bris3013.confirmOnly&&
              w?.ready&&w.owner===owner&&(!readerSession||w.sessionId===readerSession)&&
              (intermediate3013===saveId||!intermediate3013&&bris3013.request===saveId);
          };
          const retry='Confirmation de la sauvegarde en attente. Gardez le rapport ouvert et réessayez.';
          if(!same()||!/^save-[0-9a-f-]{36}$/i.test(saveId))throw Error(retry);
          if(bris3013.silo){
            const current=bris3013;
            const proof=await intermediaireSilo3087(current,saveId,technicianSourceV2767,()=>same()&&bris3013===current);
            if(!same()||bris3013!==current)throw Error(retry);
            bris3013={...current,baseRevision:proof.revision,driveRevision:proof.driveRevision,request:'',confirmOnly:false};
            delete bris3013.modeleAvantPoints3090;delete bris3013.revisionAvantPoints3090;
            intermediate3013=null;siloSave3087='';siloProof3087=null;
            tell({...response,result:proof});
            return;
          }
          const requestId=saveId.slice(5);
          const fileId=bris3013.fileId||data.reportEngineV2754?.fileId||'';
          const r=await technicianSourceV2767.cdqReportEngineActionsV2754?.saveStatus({owner,clientId,reportId,requestId,fileId});
          if(!same()||r?.ok!==true||r.status!=='acknowledged'||r.reportId!==reportId||r.clientId!==clientId||
             r.requestId!==requestId||!r.fileId||fileId&&fileId!==r.fileId||!Number.isSafeInteger(r.revision)||
             r.revision<1||r.revision>=Number.MAX_SAFE_INTEGER||r.revision<bris3013.baseRevision)throw Error(retry);
          const current=await technicianSourceV2767.cdqReportEngineSelectorV2754?.call('status',{clientId,reportId});
          const pdf=current?.pdf;
          if(!same()||current?.deleted||current?.reportId!==reportId||current.revision!==r.revision||
             current.ok===false||current.found===false||current.dataSaved===false||current.currentRevision!=null&&current.currentRevision!==r.revision||
             (current.clientId??current.row?.clientId)!==clientId||current.row&&
               (current.row.clientId!==clientId||current.row.reportId!==reportId||current.row.revision!==r.revision)||
             current.requestId&&current.requestId!==requestId||
             pdf?.status!=='confirmed'||pdf.revision!==r.revision||pdf.fileId!==r.fileId||!pdf.driveRevision||
             bris3013.fileId&&bris3013.fileId!==r.fileId||r.revision<bris3013.baseRevision)throw Error(retry);
          bris3013={...bris3013,fileId:r.fileId,baseRevision:r.revision,fresh:false,request:'',confirmOnly:false};
          tell({...response,result:{ok:true,saveId,clientId,reportId,revision:r.revision,fileId:r.fileId}});
          return;
        }
        if(m.action==='pause'){
          if(!valid()||!brisPending3013||brisArchived3013)throw Error('Reprise du brouillon à vérifier.');
          verifierPauseBris3013(bris3013,m.payload,data.fileId,workspaceContextV2767());
          // Retirer cette vue sans abandon, enregistrement, ni effacement du journal.
          close(false);
          return;
        }
        if(bris3013.silo&&m.action==='receipt'){
          const request=m.payload?.requestId,current=bris3013;
          const stillHere=()=>!closed&&opened&&valid()&&current===bris3013&&siloSave3087===request;
          if(!stillHere()||!request||intermediate3013)throw Error('Enregistrement du silo non confirmé.');
          const proof=await preuveSilo3087(current,request,technicianSourceV2767,stillHere);
          if(!stillHere())throw Error('Le silo a changé.');
          siloProof3087=proof;
          tell({...response,result:proof});
          return;
        }
        if(bris3013.silo&&m.action==='finish')validerFinSilo3087(bris3013,m.payload,siloProof3087);
        if(m.action==='begin'||m.action==='read')brisPending3013=true;
        const result=await actionBris3013(bris3013,m,technicianSourceV2767,()=>!closed&&opened&&valid());
        const record=m.action==='archive'?result.record:m.action==='read'?result.draft?.record:null;
        if(record?.saved&&record.completed&&record.driveId&&record.driveRevision)brisArchived3013=true;
        if(m.action==='finish'&&result.ok===true){
          brisPending3013=false;brisArchived3013=false;
          if(bris3013.silo){
            bris3013={...bris3013,driveRevision:siloProof3087.driveRevision,siloArchived:false};
            delete bris3013.modeleAvantPoints3090;delete bris3013.revisionAvantPoints3090;
            siloSave3087='';siloProof3087=null;intermediate3013=null;
          }
          bris3013={...bris3013,baseRevision:bris3013.baseRevision+1,fresh:false,request:'',confirmOnly:false};
        }
        tell({...response,result});
      }catch(error){if(!closed)tell({...response,error:error.message||'Reconnexion au dossier nécessaire.'})}
      return;
    }
    if(brisPending3013&&(m.type==='CDQ_READER_CLOSE'||m.type==='CDQ_READER_DISCARD'||!brisArchived3013&&
      ['CDQ_READER_SAVE_SNAPSHOT_V2754','CDQ_READER_SAVE'].includes(m.type))){
      if(m.requestId)tell({type:'CDQ_READER_SAVED',requestId:m.requestId,ok:false,error:'Terminez le bris de sceau.'});
      return;
    }
    if(m.type==='CDQ_READER_CLOSE')close(m.reusable===true);
    if(m.type==='CDQ_READER_EQUIPMENT_EDIT_V2746'){equipmentGateV2746.accept(m);return;}
    if(m.type==='CDQ_READER_CLOSE_CANCELLED_V2640'){data.workspaceSource?.cdqWorkspaceV2638?.readerCancelled();for(const waiter of closeWaiters){clearTimeout(waiter.timer);waiter.reject(Error('Le rapport courant reste ouvert. Enregistrez-le ou fermez-le avant d’ouvrir le suivant.'));}closeWaiters=[];}
    if(m.type==='CDQ_READER_DISCARD'&&/^discard-[\w-]{8,80}$/.test(String(m.requestId||''))){
      try{await data.onDiscard?.();equipmentDispositionV2746='discard';tell({type:'CDQ_READER_SAVED',requestId:m.requestId,ok:true});}
      catch(e){tell({type:'CDQ_READER_SAVED',requestId:m.requestId,ok:false,error:e.message||String(e)});}
    }
    if(m.type==='CDQ_READER_SAVE_SNAPSHOT_V2754'&&data.onSaveSnapshot&&data.reportEngineV2754&&!data.readOnly){
      if(!valid()||!/^save-[\w-]{8,80}$/.test(String(m.requestId||'')))return;
      captureCalibrationV2784(m);
      try{
        if(!saves.has(m.requestId)){
          const fields=reportFieldsV2754(m.reportSnapshotV2754);
          saveProgressV2758.begin(m.requestId,0,data.reportEngineV2754);
          const preparedPdfV2759=m.preparedPdfV2759;
          // Reserve the request synchronously, before validating Blob bytes.
          // Concurrent messages with the same id must share one save promise.
          saves.set(m.requestId,Promise.resolve().then(async()=>{
            if(!(preparedPdfV2759 instanceof Blob)||preparedPdfV2759.type!=='application/pdf'||preparedPdfV2759.size<8||preparedPdfV2759.size>16*1024*1024||(await preparedPdfV2759.slice(0,5).text())!=='%PDF-')throw Error('Le PDF préparé est absent ou invalide. Le rapport reste ouvert.');
            if(!opened||!valid())throw Error('Le rapport ou le compte a changé pendant son enregistrement.');
            return data.onSaveSnapshot(fields,m.requestId,m.name,data.reportEngineV2754,preparedPdfV2759);
          }));
        }
        const result=await saves.get(m.requestId);if(!valid())throw Error('Le compte ou l’accès Drive a changé.');
        if(bris3013&&!brisPending3013)intermediate3013=m.requestId;
        equipmentDispositionV2746='saved';retainCalibrationV2784(m,result);
        tell({type:'CDQ_READER_SAVED',requestId:m.requestId,ok:true,queued:result?.queued!==false,reportEngineV2754:result?.reportEngineV2754});
      }catch(e){saves.delete(m.requestId);tell({type:'CDQ_READER_SAVED',requestId:m.requestId,ok:false,error:e.message||String(e)});}
      return;
    }
    if(m.type==='CDQ_READER_SAVE'&&data.onSave&&!data.readOnly){
      if(!/^save-[\w-]{8,80}$/.test(String(m.requestId||''))||!(m.blob instanceof Blob)||m.blob.type!=='application/pdf'||m.blob.size<8||m.blob.size>32*1024*1024)return;
      captureCalibrationV2784(m);
      if(!saves.has(m.requestId))saves.set(m.requestId,Promise.resolve().then(()=>sauvegarderSilo3087(bris3013,m.requestId,()=>data.onSave(m.blob,m.requestId,m.name,{readerPreparedVersion:m.readerPreparedVersion===2730?2730:undefined,pdfSaveInfoV2753:m.pdfSaveInfoV2753?validatedPdfSaveInfoV2753(m.pdfSaveInfoV2753):null}))));
      try{
        const result=await saves.get(m.requestId);
        if(bris3013?.silo){
          if(!valid()||closed||!opened)throw Error('Le dossier du silo a changé.');
          // L’écriture locale ne vaut pas reçu Drive. Seul le serveur peut
          // confirmer le transfert de cette demande précise avant finish.
          siloProof3087=null;siloSave3087=m.requestId;
          if(!brisPending3013&&!brisArchived3013)intermediate3013=m.requestId;
        }
        equipmentDispositionV2746='saved';retainCalibrationV2784(m,result);
        tell({type:'CDQ_READER_SAVED',requestId:m.requestId,ok:true,queued:!!result?.queued});
      }
      catch(e){saves.delete(m.requestId);tell({type:'CDQ_READER_SAVED',requestId:m.requestId,ok:false,error:e.message||String(e)});}
    }
  }
  const delaiAndroid=androidReaderV2956?setTimeout(()=>{
    if(!chargementAndroid())return;
    const phase=frame.contentDocument?.getElementById('openingStatus')?.textContent||'Ouverture du PDF';
    openingFailed(Error(phase.slice(0,100)+' Le lecteur ne répond pas. La copie est conservée. Rouvrez le rapport.'));
  },30000):null;
  const timer=setTimeout(()=>{if(!opened)openingFailed(new Error('Le lecteur n’a pas ouvert le PDF. La copie reste conservée; réessayez son ouverture.'));},110000);
  const resize=()=>layout();
  window.addEventListener('resize',resize);window.addEventListener('cdq:keyboard-insets-v2653',resize);window.visualViewport?.addEventListener('resize',resize);
  handle={saveProgressV2758:(progress,source)=>{if(closed||!opened||data.readOnly||!valid()||!data.saveProgressSourceV2758||source!==data.saveProgressSourceV2758)return false;const accepted=saveProgressV2758.accept({...progress,readerRequestId:marker,readerPhaseV2757:data.readerPhaseV2757||0});if(!accepted)return false;
    if(bris3013&&!brisPending3013&&accepted.stage==='drive'&&accepted.reportId===bris3013.reportId&&
      accepted.clientId===bris3013.clientId&&accepted.revision>bris3013.baseRevision){
      const previous=bris3013.fileId||data.reportEngineV2754?.fileId;
      if(previous&&accepted.fileId!==previous)return false;
      bris3013={...bris3013,fileId:accepted.fileId,baseRevision:accepted.revision,fresh:false,request:'',confirmOnly:false};
    }
    tell(accepted);return true;},previewV2757:data.previewV2757===true&&data.readOnly===true,readerSessionV2757:data.readerSession,readerPhaseV2757:data.readerPhaseV2757,disposePreviewV2757:replacing=>{if(!(data.previewV2757===true&&data.readOnly===true)&&opened)return false;replacingPreviewV2757=replacing===true;close(false);return true;},fileId:String(data.fileId||''),requestBack,requestClose:()=>closed?Promise.resolve():new Promise((resolve,reject)=>{const waiter={resolve,reject,timer:null};waiter.timer=setTimeout(()=>{closeWaiters=closeWaiters.filter(w=>w!==waiter);reject(Error('Fermez le rapport courant avant d’ouvrir le suivant.'));},30000);closeWaiters.push(waiter);requestClose();}),prefill:values=>{prefillValues={...prefillValues,...values};if(opened)tell({type:'CDQ_READER_PREFILL_V2642',fileId:String(data.fileId||''),values:prefillValues});}};active=handle;pendingReaderV2730=null;window.addEventListener('message',receive);if(!reused)document.body.append(frame);layout();if(reused)queueMicrotask(()=>receive({source:frame.contentWindow,origin,data:{type:'CDQ_READER_READY'}}));return handle;
}
