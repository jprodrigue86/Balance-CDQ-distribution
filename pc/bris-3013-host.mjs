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
    if(ctx.silo)gardeSilo3087(ctx,source,alive);
    if(!['read','begin','template','stage','archive','finish','receipt'].includes(action))throw Error('Action de bris inconnue.');
    const expected=JSON.stringify(idsBris(ctx));
    if(!payload||payload.key!==expected||ctx.confirmOnly&&!['receipt','finish'].includes(action))throw Error('Cette intervention ne correspond pas au rapport ouvert.');
    const row=payload.record||payload.report;
    if(row&&(row.technicianId!==ctx.owner||row.clientId!==ctx.clientId||row.interventionId!==idsBris(ctx)[1]||
      row.sourceId!==ctx.reportId||row.model!==ctx.model||row.templateSha256!==ctx.templateSha256||
      (action!=='archive'&&row.date!==ctx.date)||row.revision!==String(ctx.baseRevision||0)))throw Error('Le rapport de départ a changé.');
  };
  check();
  const changement=ctx.silo&&ctx.modeleAvantPoints3090&&ctx.revisionAvantPoints3090===ctx.driveRevision;
  const send=changement&&payload.report?{...payload,report:{...payload.report,
    modeleAvantPoints3090:ctx.modeleAvantPoints3090,revisionAvantPoints3090:ctx.revisionAvantPoints3090}}:payload;
  const result=await source.cdqActionBris3013(ctx.owner,ctx.clientId,ctx.reportId,action,send,ctx.baseRevision||0);
  if(ctx.silo&&result?.ok!==true)throw Error(attenteSilo3087);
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

// Un silo est un PDF ordinaire. Son identité ne vient ni de son nom ni d'un
// contexte fictif du moteur de rapports. La grille locale ne sert qu'à choisir
// le modèle à recouper avec la chaîne serveur de la révision ouverte.
const saveSilo3087=id=>typeof id==='string'&&/^save-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id);
const isoSilo3087=value=>typeof value==='string'&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString()===value;
const attenteSilo3087='La sauvegarde du silo n’est pas encore confirmée dans CDQ Drive. Gardez le brouillon et réessayez.';
const absentSilo3087='Bris de sceau indisponible. Gardez le brouillon et rouvrez le silo depuis CDQ Drive avec une connexion.';
function gardeSilo3087(c,source,alive){
  const w=source?.cdqReaderWorkspaceV2767?.();
  if(!alive()||!w?.ready||!c.owner||w.owner!==c.owner||!c.readerSession||w.sessionId!==c.readerSession||
      !c.clientId||w.clientId!==c.clientId||!c.fileId||c.fileId!==c.reportId)throw Error(absentSilo3087);
}
async function modeleSilo3087(blob){
  if(!(blob instanceof Blob)||blob.type!=='application/pdf'||blob.size<8||blob.size>32*1024*1024)return;
  const bytes=new Uint8Array(await blob.arrayBuffer());
  // Après une sauvegarde, le catalogue peut être compressé dans un ObjStm.
  // Ne jamais conclure à partir du nom du document ou d'un champ isolé.
  // Les PDF sans marqueur et sans objets compressés ne nécessitent pas de
  // seconde analyse du formulaire. Chercher par tranches pour limiter la mémoire.
  const decoder=new TextDecoder('latin1');
  let possible=false;
  for(let offset=0;offset<bytes.length;offset+=65536){
    if(/\/(?:CDQSilo3086|ObjStm)\b/.test(decoder.decode(bytes.subarray(offset,offset+65552)))){
      possible=true;break;
    }
  }
  if(!possible)return;
  const L=globalThis.PDFLib||(await import('./vendor/pdf-lib-1.17.1.min.js')).default||globalThis.PDFLib;
  const pdf=await L.PDFDocument.load(bytes,{updateMetadata:false});
  const n=pdf.catalog.lookupMaybe(L.PDFName.of('CDQSilo3086'),L.PDFNumber)?.asNumber();
  if(!Number.isInteger(n)||n<3||n>8)return;
  const form=pdf.getForm(),fields=new Set(form.getFields().map(f=>f.getName()));
  if(form.getFieldMaybe('type_balance')?.getText?.()!=='Balance à silo'||
      form.getFieldMaybe('points_test')?.getText?.()!==String(n)||
      !['charge_excentricite','tolerance_excentricite','charge_point_6_charge_utilisee','Statut_conformite'].every(k=>fields.has(k))||
      [...fields].filter(k=>/^excentricite_(avant|apres)_/.test(k)).length!==n*2)return;
  for(const side of ['avant','apres'])for(let p=1;p<=n;p++)if(!fields.has('excentricite_'+side+'_p'+p))return;
  return (await import('./silos-cdq-v3086.mjs')).silos.find(model=>model.id==='silo-'+n);
}
async function attesterSilo3087(c,source,alive,driveRevision,points3090=false){
  gardeSilo3087(c,source,alive);
  if(!isoSilo3087(driveRevision))throw Error(absentSilo3087);
  const {clientId,fileId}=c;
  const r=await source.cdqActionBris3013(c.owner,clientId,fileId,'siloContext',
    {clientId,fileId,driveRevision,...(points3090?{points3090:true}:{})});
  gardeSilo3087(c,source,alive);
  if(r?.ok!==true||points3090&&r.points3090!==true||r.reportId!==fileId||r.clientId!==clientId||r.fileId!==fileId||r.driveRevision!==driveRevision||
      r.model!==c.model||r.templateSha256!==c.templateSha256||
      !Number.isSafeInteger(r.baseRevision)||r.baseRevision<1||r.baseRevision>=Number.MAX_SAFE_INTEGER)
    throw Error(absentSilo3087);
  return r.baseRevision;
}
export async function changerPointsSilo3090(c,n,source,alive){
  if(!c?.silo||c.confirmOnly||c.siloArchived||c.request||!['number','string'].includes(typeof n)||!/^[3-8]$/.test(String(n)))throw Error(absentSilo3087);
  gardeSilo3087(c,source,alive);
  const {silos}=await import('./silos-cdq-v3086.mjs');
  const prior=c.revisionAvantPoints3090===c.driveRevision?c.modeleAvantPoints3090:c.model;
  const origin=silos.find(pin=>pin.id===prior),target=silos.find(pin=>pin.id==='silo-'+n);
  if(!origin||!target)throw Error(absentSilo3087);
  const base={...c,model:origin.id,templateSha256:origin.sha256,sourceSha256:origin.sha256};
  if(await attesterSilo3087(base,source,alive,c.driveRevision,true)!==c.baseRevision)throw Error(absentSilo3087);
  delete base.modeleAvantPoints3090;
  delete base.revisionAvantPoints3090;
  if(origin===target)return base;
  return {...base,model:target.id,templateSha256:target.sha256,sourceSha256:target.sha256,
    modeleAvantPoints3090:origin.id,revisionAvantPoints3090:c.driveRevision};
}
export async function preuveSilo3087(c,requestId,source,alive){
  if(!c?.silo||!saveSilo3087(requestId))throw Error(attenteSilo3087);
  gardeSilo3087(c,source,alive);
  const message={action:'receipt',payload:{key:JSON.stringify(idsBris(c)),requestId}};
  const r=await actionBris3013(c,message,source,alive);
  gardeSilo3087(c,source,alive);
  if(r?.ok!==true||r.fileId!==c.fileId||r.revision!==c.baseRevision+1||
      !isoSilo3087(r.driveRevision)||r.driveRevision===c.driveRevision||
      r.requestId!==undefined&&r.requestId!==requestId||r.clientId!==undefined&&r.clientId!==c.clientId||
      r.reportId!==undefined&&r.reportId!==c.reportId)throw Error(attenteSilo3087);
  return {ok:true,saveId:requestId,requestId,clientId:c.clientId,reportId:c.reportId,
    fileId:c.fileId,revision:r.revision,driveRevision:r.driveRevision};
}
export async function intermediaireSilo3087(c,requestId,source,alive){
  const proof=await preuveSilo3087(c,requestId,source,alive);
  if(await attesterSilo3087(c,source,alive,proof.driveRevision)!==proof.revision)throw Error(attenteSilo3087);
  return proof;
}
async function repriseSilo3087(c,data,source,alive){
  if(typeof localStorage==='undefined')return;
  const r=c.baseRevision;
  for(const base of r>1?[r,r-1]:[r]){
    const prior={...c,baseRevision:base},ids=idsBris(prior);
    const ref=JSON.parse(localStorage.getItem('cdq-bris-index-3013:'+JSON.stringify([c.owner,...ids]))||'null');
    if(!ref)continue;
    const entry=indexedDraftV2767(ref),trace=entry?.interventionCDQ;
    if(!trace)continue;
    const version=JSON.parse(ref.revision);
    if(ref.owner!==c.owner||!ref.sessionId||ref.fileId!==c.fileId||ref.clientId!==c.clientId||ref.localCopy!==false||
        !isoSilo3087(version?.[2])||ref.revision!==JSON.stringify(['',null,version[2]])||
        trace.key!==JSON.stringify(ids)||trace.technicianId!==c.owner||!trace.localRevision||
        !/^20\d\d-\d\d-\d\d$/.test(trace.date))throw Error(absentSilo3087);
    const final=!!trace.archived&&!!trace.sealId&&saveSilo3087(trace.requestId);
    const intermediate=!trace.archived&&!trace.sealId&&!trace.requestId&&!trace.values&&saveSilo3087(trace.intermediateSave);
    const request=final?trace.requestId:intermediate?trace.intermediateSave:'';
    if(base===r){
      if(version[2]!==c.driveRevision)throw Error(absentSilo3087);
      if(trace.model!==c.model){
        if(!/^silo-[3-8]$/.test(trace.model))throw Error(absentSilo3087);
        Object.assign(c,await changerPointsSilo3090(c,Number(trace.model.at(-1)),source,alive));
      }
      c.date=trace.date;
      if(trace.archived&&trace.sealId)c.siloArchived=true;
      if(intermediate||final&&(trace.acknowledged||request===data.siloPending3087))c.request=request;
      return;
    }
    // Le dossier a évolué pendant la fermeture. Seul le reçu de CE transfert
    // autorise une reprise. Ne pas réappliquer les champs d'une archive.
    if(!request||trace.model!==c.model)throw Error(absentSilo3087);
    const old={...prior,driveRevision:version[2]};
    const proof=await preuveSilo3087(old,request,source,alive);
    if(proof.driveRevision!==c.driveRevision||proof.revision!==r)throw Error(absentSilo3087);
    c.request=request;c.date=trace.date;
    if(final){
      c.baseRevision=base;c.confirmedDriveRevision=c.driveRevision;c.driveRevision=old.driveRevision;c.siloArchived=true;c.confirmOnly=true;
    }else{
      c.intermediateFrom={ref,base,at:entry.at,revision:trace.localRevision};
    }
    return;
  }
}
export async function ouvrirBrisSilo3087(data,source,alive,technicians){
  if(data.readOnly||data.editCopyV2756||data.reportEngineV2754||data.reportSnapshotV2754||
     !data.onSave||!data.fileId||!data.siloClient3087)return {};
  let model;
  try{model=await modeleSilo3087(data.blob);}catch{return {};}
  if(!model)return {};
  try{
    const w=source?.cdqReaderWorkspaceV2767?.();
    const now=new Date(),date=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
    const c={silo:true,fresh:false,local:false,owner:String(data.saveProgressOwnerV2758||'').trim().toLowerCase(),
      reportId:data.fileId,fileId:data.fileId,clientId:data.siloClient3087,readerSession:w?.sessionId,
      driveRevision:data.sourceRevisionV2767,model:model.id,templateSha256:model.sha256,sourceSha256:model.sha256,
      date,technician:String(technicians?.current||'').trim(),client:'',request:'',confirmOnly:false};
    c.baseRevision=await attesterSilo3087(c,source,alive,c.driveRevision);
    await repriseSilo3087(c,data,source,alive);
    gardeSilo3087(c,source,alive);
    return {context:c};
  }catch{return {error:absentSilo3087};}
}
export function cleSilo3087(c,payload){
  return !!c?.silo&&payload?.key===JSON.stringify(idsBris(c));
}
export function validerFinSilo3087(c,payload,proof){
  if(!cleSilo3087(c,payload)||!proof?.ok||proof.revision!==c.baseRevision+1||!isoSilo3087(proof.driveRevision)||
      !saveSilo3087(payload?.requestId)||payload.requestId!==proof.requestId||payload.sourceId!==c.fileId||
      c.fileId!==proof.fileId||c.reportId!==proof.reportId||c.clientId!==proof.clientId||
      payload.revision!==String(c.baseRevision)||payload.savedRevision!==String(proof.revision)||!payload.sealId)
    throw Error(attenteSilo3087);
}
