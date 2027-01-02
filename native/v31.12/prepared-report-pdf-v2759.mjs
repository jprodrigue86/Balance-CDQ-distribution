import {v34FamilyMetadataV2819} from './reader-v34-family-provenance-v2819.mjs';
function decodeReport3007(base64){
  if(typeof Uint8Array.fromBase64==='function')return Uint8Array.fromBase64(base64);
  const raw=atob(base64),bytes=new Uint8Array(raw.length);
  for(let i=0;i<bytes.length;i++)bytes[i]=raw.charCodeAt(i);
  return bytes;
}
// A prepared PDF is a durable companion to the exact field snapshot. The
// server still owns authorization, revision ordering and the Drive receipt.
const MAX_BYTES=16*1024*1024;
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const digest=async bytes=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)));
export function canonicalReportFieldsV2759(value){
  if(Array.isArray(value))return value.map(canonicalReportFieldsV2759);
  if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonicalReportFieldsV2759(value[key])]));
  return value;
}
function encodePreparedPdf(bytes){
  if(typeof bytes.toBase64==='function')return bytes.toBase64();
  // Older WebViews lack toBase64. Avoid spreading a large typed array into
  // JS arguments. Each intermediate block is bounded and divisible by three.
  const chars=new TextEncoder().encode('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/');
  const ascii=new TextDecoder(),block=new Uint8Array(65536),parts=[];
  let at=0;
  for(;at+2<bytes.length;){
    const end=at+Math.min(49152,bytes.length-at-(bytes.length-at)%3);
    let n=0;
    while(at<end){
      const triple=(bytes[at++]<<16)|(bytes[at++]<<8)|bytes[at++];
      block[n++]=chars[triple>>>18];
      block[n++]=chars[(triple>>>12)&63];
      block[n++]=chars[(triple>>>6)&63];
      block[n++]=chars[triple&63];
    }
    parts.push(ascii.decode(block.subarray(0,n)));
  }
  if(at<bytes.length)parts.push(btoa(String.fromCharCode(...bytes.subarray(at))));
  return parts.join('');
}
export async function prepareReportPdfV2759(payload,source){
  if(source==null)return null;
  if(!payload?.requestId||!payload.reportId||!payload.template?.sha256||!payload.fields)throw Error('Le PDF préparé doit correspondre à une sauvegarde précise.');
  const identity=()=>JSON.stringify([payload.requestId,payload.reportId,payload.clientId,payload.destinationId,payload.baseRevision,payload.expectedDriveRevision,payload.template,payload.family,payload.fileId,payload.name]);
  const fields=()=>JSON.stringify(canonicalReportFieldsV2759(payload.fields));
  const bound=identity(),fieldText=fields();
  if((source instanceof Blob?source.size:source.byteLength)>MAX_BYTES)throw Error('PDF préparé trop volumineux.');
  let bytes;
  if(source instanceof Blob)bytes=new Uint8Array(await source.arrayBuffer());
  else if(source instanceof Uint8Array)bytes=new Uint8Array(source);
  else if(source instanceof ArrayBuffer)bytes=new Uint8Array(source.slice(0));
  else throw Error('Le contenu du PDF préparé est invalide.');
  if(bytes.length<8||bytes.length>MAX_BYTES||new TextDecoder().decode(bytes.subarray(0,5))!=='%PDF-')throw Error('La taille ou la signature du PDF préparé est invalide.');
  const started=performance.now();
  const [sha256,fieldsSha256]=await Promise.all([digest(bytes),digest(new TextEncoder().encode(fieldText))]);
  if(bound!==identity()||fieldText!==fields())throw Object.assign(Error('Les réponses ont changé pendant la préparation du PDF.'),{code:'STALE_SAVE_PREPARATION'});
  const encoding=performance.now(),base64=encodePreparedPdf(bytes),finished=performance.now();
  const prepared={base64,size:bytes.length,sha256,requestId:payload.requestId,reportId:payload.reportId,templateSha256:payload.template.sha256,fieldsSha256};
  try{
    const perf=window.cdqPerf||document.getElementById('app')?.contentWindow?.cdqPerf;
    perf?.measure('pdfSave',encoding-started,'binding');
    perf?.measure('pdfSave',finished-encoding,'encoding');
  }catch{}
  return prepared;
}

// Recovery downloads must use the exact saved artifact, never a template Blob
// which can precede the latest durable field snapshot.
export async function recoveryCopyPdfV2792(copy,owner){
  const fail=(message,code)=>{throw Object.assign(Error(message),{code});};
  if(!copy||!owner||copy.email!==owner)fail('Le compte de cette copie a changé.','RECOVERY_ACCOUNT_CHANGED');
  const engine=copy.reportEngineV2754,payload=copy.reportPayloadV2754,snapshot=copy.reportSnapshotV2754;
  if(!engine&&!snapshot&&!payload){
    if(!(copy.blob instanceof Blob)||copy.blob.size<8||copy.blob.size>32*1024*1024||await copy.blob.slice(0,5).text()!=='%PDF-')fail('La copie PDF conservée est invalide.','INVALID_RECOVERY_PDF');
    return copy.blob;
  }
  if(!engine||!payload||!snapshot||!payload.preparedPdfV2759)fail('Les réponses sont conservées. Ouvrez la copie puis utilisez Télécharger dans le lecteur pour produire le PDF rempli.','RECOVERY_READER_REQUIRED');
  const prepared=payload.preparedPdfV2759;
  if(payload.reportId!==engine.reportId||payload.clientId!==engine.clientId||payload.destinationId!==engine.destinationId||
    payload.template?.sha256!==engine.template?.sha256||payload.template?.modeleId!==engine.template?.modeleId||
    copy.uploadId!=='fields_'+payload.requestId||prepared.requestId!==payload.requestId||prepared.reportId!==payload.reportId||
    prepared.templateSha256!==payload.template?.sha256||
    JSON.stringify(canonicalReportFieldsV2759(snapshot))!==JSON.stringify(canonicalReportFieldsV2759(payload.fields)))
    fail('Le PDF de récupération ne correspond pas aux réponses conservées. Ouvrez la copie dans le lecteur.','INVALID_RECOVERY_BINDING');
  if(typeof prepared.base64!=='string'||prepared.base64.length>Math.ceil(MAX_BYTES/3)*4+4||
    !Number.isSafeInteger(prepared.size)||prepared.size<8||prepared.size>MAX_BYTES||!/^[a-f0-9]{64}$/.test(prepared.sha256||'')||!/^[a-f0-9]{64}$/.test(prepared.fieldsSha256||''))
    fail('Le PDF de récupération est incomplet. Les réponses restent conservées.','INVALID_RECOVERY_PDF');
  let bytes;try{bytes=decodeReport3007(prepared.base64);}catch{fail('Le PDF de récupération est illisible. Les réponses restent conservées.','INVALID_RECOVERY_PDF');}
  let verified;try{verified=await prepareReportPdfV2759(payload,bytes);}catch{fail('Le PDF de récupération est invalide. Les réponses restent conservées.','INVALID_RECOVERY_PDF');}
  if(verified.size!==prepared.size||verified.sha256!==prepared.sha256||verified.fieldsSha256!==prepared.fieldsSha256)
    fail('Le PDF de récupération ne confirme pas les réponses conservées. Ouvrez la copie dans le lecteur.','INVALID_RECOVERY_BINDING');
  return new Blob([bytes],{type:'application/pdf'});
}

export async function downloadRecoveryCopyV2792({read,download,owner,isCurrent=()=>true}){
  const current=()=>{if(!isCurrent())throw Object.assign(Error('Le compte ou l’accès a changé.'),{code:'RECOVERY_ACCOUNT_CHANGED'});};
  current();const copy=await read();current();const blob=await recoveryCopyPdfV2792(copy,owner);current();
  const latest=await read();current();
  if(latest?.email!==owner||latest.id!==copy.id||latest.uploadId!==copy.uploadId||latest.readerRequestId!==copy.readerRequestId||
    latest.reportPayloadV2754?.requestId!==copy.reportPayloadV2754?.requestId||latest.reportPayloadV2754?.preparedPdfV2759?.sha256!==copy.reportPayloadV2754?.preparedPdfV2759?.sha256)
    throw Object.assign(Error('Une nouvelle sauvegarde est disponible. Réessayez le téléchargement de la copie.'),{code:'RECOVERY_CHANGED'});
  return download(blob,latest.name);
}

// V3-78. The snapshot is the durable intent. renderMode is a transport decision,
// not a second edit. An unknown outcome never authorizes changing the request.
export function preparedRefusalV378(error) {
  if (error?.acceptedEvidence || error?.dataSaved || error?.revision != null || error?.pdf != null) return false;
  const status=error?.httpStatus??error?.status??error?.statusCode;
  if (status!=null && status!==400) return false;
  if (error?.code === 'INVALID_PREPARED_PDF') return true;
  // The legacy GAS adapter can parse the wrapper itself as the code, e.g.
  // Error: INVALID_PREPARED_PDF without the trailing colon it expects.
  if (error?.code != null && !['','Error','Exception'].includes(error.code)) return false;
  const text = typeof error === 'string' ? error : error?.message || error?.error;
  return typeof text === 'string' && /^(?:(?:Error|Exception):\s*){0,2}INVALID_PREPARED_PDF(?:\s*:.*)?$/.test(text.trim());
}
const bindingError = () => Object.assign(Error('Le PDF local ne correspond pas à cette sauvegarde. Les réponses sont conservées.'), {code:'INVALID_LOCAL_PDF_BINDING'});
async function verifyLocalBinding(payload) {
  const p = payload.preparedPdfV2759;
  if (!payload.requestId || !payload.reportId || !payload.template?.sha256 || !payload.fields ||
      p.requestId !== payload.requestId || p.reportId !== payload.reportId || p.templateSha256 !== payload.template.sha256 ||
      !Number.isSafeInteger(p.size) || p.size < 8 || p.size > MAX_BYTES ||
      typeof p.base64 !== 'string' || p.base64.length !== 4 * Math.ceil(p.size / 3)) throw bindingError();
  let bytes;
  try { bytes = decodeReport3007(p.base64); } catch { throw bindingError(); }
  if (bytes.length !== p.size || new TextDecoder().decode(bytes.subarray(0,5)) !== '%PDF-') throw bindingError();
  const fields = new TextEncoder().encode(JSON.stringify(canonicalReportFieldsV2759(payload.fields)));
  const [pdfHash, fieldsHash] = await Promise.all([digest(bytes), digest(fields)]);
  if (p.sha256 !== pdfHash || p.fieldsSha256 !== fieldsHash) throw bindingError();
}
// Indice limité à l'instance du sélecteur et à la session d'accès. Aucun
// champ, identifiant de rapport ou octet du PDF n'est mis en cache ici.
function renderKey3072(account,scope,payload){
  const {family,template,engine,preparedPdfV2759:prepared}=payload;
  if(engine!==2754||template?.version!==2754||!family||family!==template.modeleId||
     /pr[eé]cision/i.test(family)||!/^[a-f0-9]{64}$/i.test(template.sha256))return '';
  let format;
  try{format=atob(prepared.base64.slice(0,12)).slice(0,8);}catch{return '';}
  if(!/^%PDF-\d\.\d$/.test(format))return '';
  return JSON.stringify([account,scope,engine,family,template.version,template.sha256,format]);
}
// Le premier PDF de ces gabarits a été refusé pour sa structure
// sur le moteur de référence et son successeur. Utiliser le rendu du
// serveur pour les saisies complètes, y compris une nouvelle modification
// dont le fichier et la révision Drive sont connus. Conserver le mode
// déjà journalisé dès qu'une requête a pu partir.
// Si le modèle change, reprendre la négociation habituelle.
const serverTemplates3077=new Map([
  ['529d3553db44953562b86f77cb6d28d80515b467aa562d886e38c5733e43a33f',['chariot',204]],
  ['317ef6c5d5ba8980451c9939c2a532a89f4c0e96817860347a79665581895315',['chariot',204]],
  ['a8e946898a0b539845c96d461859989f0a9ad1e7479cd5e6608f5f1927b90fd9',['suspendue',165]],
  ['35f8bc39637e9d16a57ca64154c27a4e579f4e8346fb8710d02da3492ba0087d',['suspendue',165]],
  ['4a19cf7997e3bc28cf4812ba602e59b5a548b294a989785127b1d9e497f4cfaa',['trackscale',201]],
  ['1c1e2a2e4823bfaacaffaba2420deefed9fbeda15a758ef87b6b5e0205d91a63',['trackscale',201]],
  ['f7b549ea6c9927e7cd93393df90a090be6e6362a0259afe6c5caabf7ac05347e',['multitete',483]],
  ['0e48108aa73a687213fd9bd9ac1a4a07a939e743a441271c391044bcf4ed8149',['multitete',483]],
  // Les deux gabarits à sections ont 280 champs, cadran compris. Les
  // trains sans section déjà enregistrés sont vérifiés à part ci-dessous.
  ['c319909155d96972ffbb2f91038b3d87b720bccd15f75a843c08c681d87e37e6',['camion',280]],
  ['7a5874409611057f2fb1f4a8cacf4a4b27c523324660b408e2fb23ae09f7582a',['camion',280]],
  ['c42e9d423535ac38b1bd530b941a16c9863571ae9b260414656a89ee98311515',['train',280]],
  ['e83ccdd88150d62c018b873204cebe883a3f9682389abffba91cf1afc26881a7',['train',280]],
  ['c7dca275e0d65584db8fa54d0f2cd8a9b0de09383b00619fb83cc52711ad7705',['convoyeur',204]],
  ['62d33e7873d24322124f4eaaafbe29f928e80ff32709192ce1190fb5a3789b26',['convoyeur',204]],
  ['af20e897adbcf5e79251883af674488716b329a23d67c9fa4d4ad2fe6261b1cb',['cuve4',249]],
  ['1c88057ef8d315a35d99d1393465cb7f03c0361af268550e6691c56e6aaaa65d',['tremie4',249]],
  ['2a5d33d53f390e85ce91b18c3c515b4527910effdbad2b9ba71da4032bff389e',['cuve4',249]],
  ['15ad166f7e0b74836f0c677afc8e22abcae062c15dbfff3bcb9f501e5b69f21b',['tremie4',249]],
  ['8236caa452f984b6e66937fae706ecff87996a0c5b040f138b14c324892bf81b',['plancher',185]],
  ['9400c2a3937e94e26f4609ab07c3f182ac1546bb35ec4d69a521b1a3fc8856ec',['plancher',185]],
  ['babc84eb417ee61286ed416d2eb0bdec9d42c5e00883808c30c1bfa1aee66554',['table',257]],
  ['ff10601998267e84a050151d80760437c217bf88e64b4299e42b150abc90aa4d',['table',257]]
]);
function completeTemplate3077(p){
  const known=serverTemplates3077.get(p.template.sha256);
  if((p.family==='camion'||p.family==='train')&&
     (!/^[1-6]$/.test(p.fields?.section?.value)||p.fields?.type_balance?.value!=='Balance à '+p.family))return false;
  return !!known&&known[0]===p.family&&Object.keys(p.fields||{}).length===known[1];
}
function serverFirst3077(p){
  // Sur un train de 278 champs déjà publié, le moteur refuse le PDF
  // préparé puis accepte les champs. Exiger le gabarit exact et la
  // révision Drive. Ni création ni reprise de journal ne changent de mode.
  const legacyTrain=p.family==='train'&&p.baseRevision>0&&
    serverTemplates3077.get(p.template.sha256)?.[0]==='train'&&
    p.fields?.type_balance?.value==='Balance à train'&&
    !Object.hasOwn(p.fields,'section')&&Object.keys(p.fields).length===278&&
    v34FamilyMetadataV2819(p.fields)==='train';
  if(!legacyTrain&&!completeTemplate3077(p))return false;
  if(p.baseRevision===0)return !p.fileId&&!p.expectedDriveRevision;
  return Number.isSafeInteger(p.baseRevision)&&p.baseRevision>0&&
    typeof p.fileId==='string'&&!!p.fileId.trim()&&
    typeof p.expectedDriveRevision==='string'&&!!p.expectedDriveRevision.trim();
}
// Entre la création et sa publication, la première révision peut déjà être
// acceptée sans identifiant Drive. Un indice de session propre à ce seul
// rapport évite de généraliser ce choix à tous les PDF du même modèle.
function pendingIdentity3083(hint,scope,p){
  if(!Number.isSafeInteger(scope)||scope<0||(p.baseRevision!==0&&p.baseRevision!==1)||
     !completeTemplate3077(p)||![p.fileId,p.expectedDriveRevision].every(v=>v===undefined||v==='')||
     ![p.requestId,p.reportId,p.clientId,p.destinationId].every(v=>typeof v==='string'&&v.trim()))return '';
  return JSON.stringify([hint,p.reportId,p.clientId,p.destinationId]);
}
function firstPending3083(result,p){
  return p.baseRevision===0&&savedSnapshot3072(result,p)&&result.engine===2754&&
    ['requestId','clientId','destinationId'].every(k=>result[k]===undefined||result[k]===p[k])&&
    result.currentRevision===1&&result.row?.revision===1&&result.row.reportId===p.reportId&&
    result.row.clientId===p.clientId&&result.pdf.revision===0&&
    result.pdf.fileId===''&&result.pdf.driveRevision===''&&['pending','running'].includes(result.pdf.status);
}
function savedSnapshot3072(result,p){
  return result?.ok===true&&result.dataSaved===true&&!result.deleted&&result.reportId===p.reportId&&
    Number.isSafeInteger(p.baseRevision)&&p.baseRevision>=0&&result.revision===p.baseRevision+1&&
    (result.currentRevision==null||result.currentRevision===result.revision)&&
    (!result.requestId||result.requestId===p.requestId)&&(!result.clientId||result.clientId===p.clientId)&&
    (!result.row?.clientId||result.row.clientId===p.clientId)&&(!result.row?.reportId||result.row.reportId===p.reportId)&&
    (!result.destinationId||result.destinationId===p.destinationId)&&
    (['pending','running'].includes(result.pdf?.status)||result.pdf?.status==='confirmed'&&
     result.pdf.revision===result.revision&&result.pdf.driveRevision&&result.pdf.fileId&&
     (!p.fileId||result.pdf.fileId===p.fileId));
}
export async function savePreparedV378({payload, account, current, save, journal,renderHints3072,scope3072,firstSend3072=false}) {
  const guard = () => { if (!account || !current()) throw Object.assign(Error('Le compte ou l’accès a changé.'), {code:'ACCESS_CHANGED'}); };
  guard();
  if (!payload.preparedPdfV2759) return save(payload);
  const key = account + '|' + payload.reportId;
  journal ??= (await import('./report-edit-guard-v2816.mjs')).createEditJournalV2816();
  guard();
  const hint=renderHints3072&&renderKey3072(account,scope3072,payload);
  const fresh=!!hint&&firstSend3072===true;
  const identity=fresh&&pendingIdentity3083(hint,scope3072,payload);
  const pendingKey=identity?'pending-1:'+await digest(new TextEncoder().encode(identity)):'';
  if(pendingKey){
    guard();
    if(hint!==renderKey3072(account,scope3072,payload)||identity!==pendingIdentity3083(hint,scope3072,payload))throw bindingError();
  }
  const second=!!pendingKey&&payload.baseRevision===1&&renderHints3072.has(pendingKey);
  const prefer=fresh&&(second||renderHints3072.has(hint)||serverFirst3077(payload));
  if(prefer){await verifyLocalBinding(payload);guard();}
  const renderMode = await journal.preparedModeV378({key,payload},false,prefer);
  let refused=false;
  guard();
  if(second&&renderMode==='snapshot')renderHints3072.delete(pendingKey);
  if (renderMode !== 'snapshot') {
    let result;
    try { result = await save(payload); }
    catch (error) { if (!preparedRefusalV378(error)) throw error; result = {ok:false, code:'INVALID_PREPARED_PDF'}; }
    if (result?.ok !== false || !preparedRefusalV378(result)) return result;
    guard();
    // No fall-through for a damaged/misbound local copy or a different intent.
    await verifyLocalBinding(payload); guard();
    refused=true;
    await journal.preparedModeV378({key,payload}, true); guard();
  }
  // Only the server renders this variant, from the approved master. Never
  // publish local bytes through the historical Drive writer. No retry here.
  const {preparedPdfV2759, ...snapshot} = payload;
  const result=await save(snapshot);
  if(pendingKey&&!refused&&current()&&firstPending3083(result,payload))renderHints3072.add(pendingKey);
  if(hint&&refused&&current()&&savedSnapshot3072(result,payload))renderHints3072.add(hint);
  return result;
}
