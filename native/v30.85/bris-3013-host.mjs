import {indexedDraftV2767} from './reader-resume-v2767.mjs';
import {modeleJumele} from './modeles-jumeles.mjs';
import {pinnedReportTemplateV2788} from './report-template-pins-v2788.mjs';

// Une copie neuve et chaque révision active ont des clés distinctes.
// Les archives, imports et documents en lecture seule n’ouvrent aucune intervention.
function idsBris(c){
 const id=c.reportId,r=c.baseRevision||0;
 return [c.clientId,r?id+'-r'+r:id,id,id+'-scale',id+'-indicator'];
}
// Une copie locale peut avoir reçu son dernier OK après l'arrêt du lecteur.
// La révision seule ne prouve ni l'auteur, ni le fichier, ni la demande.
function repriseIntermediaire(c,copy,engine){
  const r=c.baseRevision,p=copy.reportPayloadV2754,a=copy.engineAcceptedV2757,pdf=copy.enginePdfV2754;
  if(!r||!c.request||copy.remoteDeletedV2784||copy.error||copy.status!=='synced'||
    !/^save-[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(c.request)||
    p?.requestId!==c.request.slice(5)||p.reportId!==c.reportId||p.clientId!==c.clientId||
    p.destinationId!==engine.destinationId||p.template?.sha256!==engine.template.sha256||
    p.template?.modeleId!==c.model||p.baseRevision!==r-1||
    a?.requestId!==p.requestId||a.revision!==r||a.uploadId!=='fields_'+p.requestId||
    copy.uploadId!==a.uploadId||copy.syncedUploadId!==a.uploadId||copy.reportRevisionV2754!==r||
    pdf?.status!=='confirmed'||pdf.revision!==r||!pdf.driveRevision||pdf.driveRevision!==engine.expectedDriveRevision||
    !pdf.fileId||pdf.fileId!==copy.driveId||pdf.fileId!==engine.fileId||p.fileId&&p.fileId!==pdf.fileId)return;
  const prefix='cdq-bris-index-3013:'+JSON.stringify([c.owner,c.clientId]).slice(0,-1)+',';
  const suffix=','+JSON.stringify(idsBris(c).slice(2)).slice(1);
  const conflict=()=>{throw Error('Deux saisies du même rapport sont en attente. Conservez les deux versions.')};
  let candidate=null,other=false;
  // On ne lit que les index de ce rapport. Plusieurs OK peuvent avoir été
  // confirmés hors du lecteur, donc la révision de départ n'est pas forcément r-1.
  for(let i=0;i<localStorage.length;i++){
    const name=localStorage.key(i);
    if(!name?.startsWith(prefix)||!name.endsWith(suffix))continue;
    const ref=JSON.parse(localStorage.getItem(name)||'null');
    if(!ref?.sessionId||ref.owner!==c.owner||ref.clientId!==c.clientId||ref.fileId!==copy.id||!ref.localCopy){other=true;continue}
    const old=indexedDraftV2767(ref),t=old?.interventionCDQ;
    if(!t)continue;
    const [report,base,version]=JSON.parse(ref.revision);
    const key=JSON.stringify(idsBris({...c,baseRevision:base}));
    if(t.intermediateSave!==c.request||!Number.isSafeInteger(base)||base<0||base>=r||
      ref.revision!==JSON.stringify([c.reportId,base,''])||report!==c.reportId||version!==''||
      name!==prefix+JSON.stringify(idsBris({...c,baseRevision:base}).slice(1)).slice(1)){other=true;continue}
    if(candidate||JSON.stringify(old.context)!==JSON.stringify(ref)||
      !old.fields||!Object.keys(old.fields).length||!old.at||!t.localRevision||t.key!==key||
      t.technicianId!==c.owner||t.model!==c.model||!/^20[0-9]{2}-[0-9]{2}-[0-9]{2}$/.test(t.date)||
      t.sealId||t.archived||t.requestId||t.values||t.acknowledged||t.unsynced)conflict();
    candidate={ref,base,at:old.at,revision:t.localRevision,date:t.date};
  }
  if(candidate){
    if(other)conflict();
    c.intermediateFrom=candidate;c.date=candidate.date;
  }
}
export function contexteBris3013(data,prepared,workspace,technicians){
  const copy=data.editCopyV2756,engine=data.reportEngineV2754;
  if(!engine||data.readOnly||!data.onSaveSnapshot||data.reportEngineImportV2754||
     engine.template?.modeleId==='poids'||!data.fileId)return null;
  // Pour une paire attestée, le PDF préparé doit être le modèle local
  // inchangé. Le bris reste associé à l'identité du rapport d'origine.
  const pin=data.reportSnapshotV2754?pinnedReportTemplateV2788(engine.template,{family:engine.family}):null;
  const jumele=pin&&pin.sha256!==pin.localSha256;
  if(jumele&&(prepared?.normalized!==true||prepared.sourceSha256!==pin.localSha256||
     prepared.normalizedSha256!==pin.localSha256))throw Error('Le modèle de cette intervention n’a pas pu être confirmé.');
  const sourceSha256=jumele?pin.sha256:prepared?.sourceSha256;
  let baseRevision=engine.baseRevision;
  if(!Number.isSafeInteger(baseRevision)||baseRevision<0||baseRevision>=Number.MAX_SAFE_INTEGER){
    if(jumele)throw Error('La révision de cette intervention n’a pas pu être confirmée.');
    return null;
  }
  const local=!!copy;
  if(local){
    if(copy.kind||copy.recoveredFromLocalIdV2784||copy.removed||!copy.bundled||
       copy.id!==data.fileId||copy.reportEngineV2754?.reportId!==engine.reportId||
       copy.destination?.clientId!==engine.clientId)return null;
  }else if(!baseRevision||engine.fileId!==data.fileId||!data.reportSnapshotV2754||
      !workspace?.ready||!engine.expectedDriveRevision||!prepared?.normalizedSha256||
      sourceSha256!==engine.template.sha256){
    if(jumele)throw Error('Le rapport ou la séance a changé. Rouvrez le rapport.');
    return null;
  }
  const owner=String(local?copy.email:workspace.owner).toLowerCase();
  if(!owner||owner!==String(data.saveProgressOwnerV2758||'').toLowerCase()||
      workspace?.owner&&owner!==workspace.owner.toLowerCase())throw Error('La copie appartient à un autre compte.');
  const fresh=local&&baseRevision===0&&!copy.driveId&&!copy.reportPayloadV2754&&!copy.readerRequestId;
  const date=baseRevision>0?new Date():new Date(copy?.createdAt);
  if(!Number.isFinite(date.getTime()))throw Error('La date de création du rapport est à vérifier.');
  const day=[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
  const c={fresh,baseRevision,local,owner,date:day,technician:String(technicians?.current||'').trim(),
    client:String(copy?.destination?.name||'').trim(),reportId:engine.reportId,
    model:engine.template.modeleId,templateSha256:prepared?.normalizedSha256,
    clientId:engine.clientId,readerSession:workspace?.sessionId||'',
    sourceSha256,request:copy?.readerRequestId||''};
  if(pin&&prepared?.normalized===true&&prepared.sourceSha256===pin.localSha256&&
     prepared.normalizedSha256===pin.localSha256&&c.sourceSha256===pin.sha256)
    c.sealTwinSha256=modeleJumele(c.model,pin.localSha256);
  // Reprise après un reçu tardif. Seule la demande déjà enregistrée est admissible.
  if(typeof localStorage!=='undefined'){
    if(local)repriseIntermediaire(c,copy,engine);
    for(const r of baseRevision>0&&c.request?[baseRevision,baseRevision-1]:[baseRevision]){
      const ids=idsBris({...c,baseRevision:r});
      let ref=JSON.parse(localStorage.getItem('cdq-bris-index-3013:'+JSON.stringify([owner,...ids]))||'null');
    // Coupure entre l’écriture de la copie stable et celle du nouvel index.
    // Retrouver la date initiale même si le lecteur redémarre le lendemain.
    // Seule la révision courante de cette copie locale peut servir de référence.
    if(!ref&&local&&c.request&&r===baseRevision&&r>0){
      const raw=localStorage.getItem('cdq-reader-draft-v2767:'+JSON.stringify([owner,data.fileId]));
      const saved=raw&&JSON.parse(raw),ctx=saved?.context;
      if(ctx?.revision===JSON.stringify([c.reportId,r,''])&&saved?.interventionCDQ?.localRevision)
        ref=ctx;
    }
      if(!ref||ref.owner!==owner||ref.clientId!==c.clientId||ref.fileId!==data.fileId||
          ref.localCopy!==local||!ref.sessionId)continue;
      const old=indexedDraftV2767(ref);
      const trace=old?.interventionCDQ;
      if(trace?.key===JSON.stringify(ids)&&trace.technicianId===owner&&trace.model===c.model&&old.dirty&&
        (r===baseRevision||trace.archived&&trace.requestId===c.request)&&/^20[0-9]{2}-[0-9]{2}-[0-9]{2}$/.test(trace.date)){
        c.date=trace.date;c.baseRevision=r;c.confirmOnly=r!==baseRevision;break;
      }
    }
  }
  return c;
}

// Les requêtes sortantes gardent le modèle vérifié de cet appareil.
// Une réservation faite sur l'autre appareil conserve sa propre identité.
function modeleRecu(ctx,action,payload,result,seal){
  if(seal.templateSha256===ctx.templateSha256)return true;
  if(!ctx.sealTwinSha256||seal.templateSha256!==ctx.sealTwinSha256||
     seal.scaleId!==ctx.reportId+'-scale'||seal.indicatorId!==ctx.reportId+'-indicator'||!seal.sealId)return false;
  if(action==='archive')return seal.sealId===payload.record?.sealId&&seal.sha256===payload.record.sha256;
  if(action!=='read'&&action!=='begin')return false;
  const d=result.draft,b=d?.report;
  return d?.key===payload.key&&d.revision===seal.revision&&d.sealId===seal.sealId&&b?.date===ctx.date&&
    b.templateSha256===seal.templateSha256&&b.model===ctx.model&&b.revision===seal.revision&&
    b.technicianId===ctx.owner&&b.clientId===ctx.clientId&&b.sourceId===ctx.reportId&&
    b.interventionId===seal.interventionId&&b.scaleId===seal.scaleId&&b.indicatorId===seal.indicatorId;
}
export async function actionBris3013(ctx,message,source,alive){
  const {action,payload}=message;
  const check=()=>{
    if(!ctx||!alive()||!source?.cdqReaderWorkspaceV2767)throw Error('Le dossier n’est plus ouvert.');
    const c=source.cdqReaderWorkspaceV2767();
    if(!c?.ready||c.owner!==ctx.owner||ctx.readerSession&&ctx.readerSession!==c.sessionId)
      throw Error('Reconnectez le compte initial pour confirmer le bris de sceau.');
    if(!['read','begin','template','stage','archive','finish','receipt'].includes(action))throw Error('Action de bris inconnue.');
    const expected=JSON.stringify(idsBris(ctx));
    if(!payload||payload.key!==expected||ctx.confirmOnly&&!['receipt','finish'].includes(action))throw Error('Cette intervention ne correspond pas au rapport ouvert.');
    const row=payload.record||payload.report;
    if(row&&(row.technicianId!==ctx.owner||row.clientId!==ctx.clientId||row.interventionId!==idsBris(ctx)[1]||
      row.sourceId!==ctx.reportId||row.model!==ctx.model||row.templateSha256!==ctx.templateSha256||
      (action!=='archive'&&row.date!==ctx.date)||row.revision!==String(ctx.baseRevision||0)))throw Error('Le rapport de départ a changé.');
  };
  check();
  const result=await source.cdqActionBris3013(ctx.owner,ctx.clientId,ctx.reportId,action,payload,ctx.baseRevision||0);
  const seal=result?.draft?.record||result?.record;
  if(seal&&(!seal.saved||!seal.completed||seal.kind!=='seal'||!seal.driveId||!seal.driveRevision||
    seal.technicianId!==ctx.owner||seal.sourceId!==ctx.reportId||seal.clientId!==ctx.clientId||
    seal.interventionId!==idsBris(ctx)[1]||seal.revision!==String(ctx.baseRevision||0)||seal.model!==ctx.model||!modeleRecu(ctx,action,payload,result,seal)))
    throw Error('Le reçu ne correspond pas à la copie du bris de sceau attendue.');
  check();
  return result;
}

// Suspension locale uniquement. Relire la copie durable dans la fenêtre hôte.
// La demande ne transporte pas les valeurs du rapport ou du formulaire.
export function verifierPauseBris3013(c,p,fileId,workspace){
  const key=JSON.stringify(idsBris(c));
  const ref=JSON.parse(localStorage.getItem('cdq-bris-index-3013:'+JSON.stringify([c.owner,...JSON.parse(key)]))||'null');
  const entry=indexedDraftV2767(ref);
  const trace=entry?.interventionCDQ;
  if(!c.fresh||!c.owner||!fileId||!ref?.localCopy||ref.owner!==c.owner||ref.clientId!==c.clientId||
    ref.fileId!==String(fileId)||!ref.sessionId||![c.readerSession,'local-'+c.reportId].includes(ref.sessionId)||
    workspace?.owner&&workspace.owner!==c.owner||
    workspace?.ready&&workspace.sessionId!==ref.sessionId||
    p?.key!==key||!p.localRevision||p.localRevision!==trace?.localRevision||
    !entry.dirty||!entry.fields||!Object.keys(entry.fields).length||
    JSON.stringify(entry.context)!==JSON.stringify(ref)||
    trace.key!==key||trace.technicianId!==c.owner||trace.model!==c.model||trace.date!==c.date||
    trace.required!==true||trace.archived||trace.requestId)
      throw Error('Brouillon local non confirmé. Gardez le rapport ouvert.');
  return true;
}
