import {withRetirementWrite} from './offline-retirement-lock-v186.mjs';
// Local concurrency is independent of the server's revision and Drive checks.
// A rejected intent is kept separately; it must never enter the upload queue.
export function canonicalV2816(value){
 if(value===null||typeof value!=='object')return JSON.stringify(value);
 if(value instanceof ArrayBuffer){const bytes=new Uint8Array(value);let text='';for(let at=0;at<bytes.length;at+=16384)text+=String.fromCharCode(...bytes.subarray(at,at+16384));return JSON.stringify({bytes:btoa(text)});}
 if(ArrayBuffer.isView(value))return canonicalV2816(value.buffer.slice(value.byteOffset,value.byteOffset+value.byteLength));
 if(value instanceof Blob)throw conflictV2816('La copie locale doit être relue avant de continuer.');
 if(Array.isArray(value))return '['+value.map(canonicalV2816).join(',')+']';
 return '{'+Object.keys(value).sort().filter(k=>value[k]!==undefined).map(k=>JSON.stringify(k)+':'+canonicalV2816(value[k])).join(',')+'}';
}
export const recordTokenV2816=record=>canonicalV2816(record||null);
export const conflictV2816=(message='Ce rapport a été modifié dans une autre fenêtre. Vos réponses restent conservées dans Documents hors ligne → Modifications à vérifier.')=>Object.assign(Error(message),{code:'LOCAL_EDIT_CONFLICT'});
export function editBasisV2816(record){
 // Fresh read-only observations may mint a local bookkeeping ID. That ID is
 // not an edit; require identity only while actual work remains outstanding.
 // Full record CAS at commit still detects races after this semantic check.
 return canonicalV2816(record?{context:record.context,fields:record.fields,name:record.name,requestId:record.pending||record.blocked||record.dataSaved===false?record.payload?.requestId:null,deleted:!!record.deleted,remoteDeleted:!!record.remoteDeletedV2784,restoredFromRevision:record.restoredFromRevision}:null);
}
export function createEditJournalV2816({factory=globalThis.indexedDB,name='cdq-report-edits-v2816',now=Date.now}={}){
 const open=()=>new Promise((resolve,reject)=>{const req=factory.open(name,1);let abandoned=false;req.onupgradeneeded=()=>{for(const key of ['drafts','requests','leases'])if(!req.result.objectStoreNames.contains(key))req.result.createObjectStore(key,{keyPath:'key'});};req.onblocked=()=>{abandoned=true;reject(Error('Le stockage des modifications est occupé. Le rapport reste ouvert.'));};req.onerror=()=>reject(req.error);req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>db.close();if(abandoned)db.close();else resolve(db);};});
 async function tx(stores,mode,run){const db=await open();return new Promise((resolve,reject)=>{let value,t;try{t=db.transaction(stores,mode);run(t,result=>value=result);}catch(error){try{t?.abort();}catch{}db.close();reject(error);return;}t.oncomplete=()=>{db.close();resolve(value);};t.onerror=t.onabort=()=>{db.close();reject(t.error||Error('Conservation locale impossible. Le rapport reste ouvert.'));};});}
 // Keep both durable operations and re-hash the exact payload on every
 // read. A duration is local and bounded, never a request or file identifier.
 async function timed(phase,action){
  const start=performance.now();
  let status='error';
  try{const value=await action();status=value===false?'error':'ok';return value;}
  finally{
   try{
    const perf=window.cdqPerf||document.getElementById('app')?.contentWindow?.cdqPerf;
    perf?.measure('pdfSave',performance.now()-start,phase,status);
   }catch{}
  }
 }
 async function preserve(record,editorId){return timed('journal',()=>withRetirementWrite(record.account,()=>preserveLockedV186(record,editorId)));}
 async function preserveLockedV186(record,editorId){
  if(!record?.account||record.key!==record.account+'|'+record.context?.reportId||!record.payload?.requestId||record.name!==record.payload.name||canonicalV2816(record.fields)!==canonicalV2816(record.payload.fields))throw Error('Copie de récupération invalide.');
  const digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonicalV2816(record.payload))))].map(n=>n.toString(16).padStart(2,'0')).join('');
  const requestKey=record.key+'|'+record.payload.requestId,key=requestKey+'|'+digest;
  return tx(['drafts','requests'],'readwrite',(t,done)=>{const requests=t.objectStore('requests'),drafts=t.objectStore('drafts'),read=requests.get(requestKey);read.onsuccess=()=>{const reused=read.result?.digest&&read.result.digest!==digest,prior=drafts.get(key);prior.onsuccess=()=>{if(!prior.result)drafts.put({key,requestKey,account:record.account,reportId:record.context.reportId,requestId:record.payload.requestId,editorId,digest,record:structuredClone(record),at:now(),state:'unconfirmed',message:reused?'Identifiant de sauvegarde déjà utilisé pour une autre modification.':''});if(!read.result?.digest)requests.put({...read.result,key:requestKey,digest,draftKey:key});done({key,reused:!!reused});};};});
 }
 async function mark(key,state,message=''){
  if(!key)return;
  return tx(['drafts'],'readwrite',(t,done)=>{const store=t.objectStore('drafts'),r=store.get(key);r.onsuccess=()=>{if(!r.result||r.result.state==='confirmed')return;
   const next={...r.result,state,message};
   // Only an exact confirmed receipt permits removing the duplicate artifact.
   // Unconfirmed and conflicting answers/PDFs remain complete and recoverable.
   if(state==='confirmed'){delete next.record;}
   store.put(next);done(next);};});
 }
 const list=account=>tx(['drafts'],'readonly',(t,done)=>{const r=t.objectStore('drafts').getAll();r.onsuccess=()=>done(r.result.filter(row=>row.account===account&&row.state!=='confirmed').sort((a,b)=>b.at-a.at));});
 // Le bail IndexedDB reste le mécanisme de compatibilité. La WebView compatible
 // détient aussi un verrou exclusif jusqu'à la fin de l'envoi ou la destruction
 // de la page. Un lecteur masqué ou suspendu ne cède pas le verrou sur minuterie.
 const held=new Map();
 async function lockWriter(reportKey){
  const manager=globalThis.navigator?.locks;
  if(typeof manager?.request!=='function')return null;
  // Ne pas exposer le compte ni le rapport dans les noms de verrous du navigateur.
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([name,reportKey])));
  const id='cdq-report-writer-v3083|'+[...new Uint8Array(bytes)].map(b=>b.toString(16).padStart(2,'0')).join('');
  return new Promise((resolve,reject)=>{
   manager.request(id,{mode:'exclusive',ifAvailable:true},lock=>{
    if(!lock){resolve(false);return;}
    return new Promise(unlock=>resolve(unlock));
   }).catch(reject);
  });
 }
 function writeLease(reportKey,requestId,owner,ttl,protectedByLock,renew){
  return tx(['leases'],'readwrite',(t,done)=>{
   const store=t.objectStore('leases'),r=store.get(reportKey);
   r.onsuccess=()=>{
    const old=r.result;
    // Un renouvellement tardif ne peut jamais recréer le bail déjà libéré.
    if(renew&&(old?.owner!==owner||old.requestId!==requestId)){done(false);return;}
    // Seule l'acquisition du même verrou exclusif prouve la disparition du
    // détenteur précédent. Garder les 90 s des baux anciens ou sans Web Locks.
    if(old&&old.until>now()&&old.owner!==owner&&!(protectedByLock&&old.webLockV3083===true)){done(false);return;}
    store.put({key:reportKey,requestId,owner,until:now()+ttl,...(protectedByLock?{webLockV3083:true}:{})});
    done(true);
   };
  });
 }
 async function claim(reportKey,requestId,owner,ttl=90000){
  const active=held.get(reportKey);
  if(active){
   if(active.closing||active.owner!==owner||active.requestId!==requestId)return false;
   return writeLease(reportKey,requestId,owner,ttl,true,true);
  }
  const unlock=await lockWriter(reportKey);
  if(unlock===false)return false;
  let claimed=false;
  try{
   claimed=await writeLease(reportKey,requestId,owner,ttl,!!unlock,false);
   if(claimed&&unlock)held.set(reportKey,{owner,requestId,unlock});
   return claimed;
  }finally{if(!claimed)unlock?.();}
 }
 async function release(reportKey,owner){
  const active=held.get(reportKey);
  if(active){
   if(active.owner!==owner||active.closing)return false;
   active.closing=true;
  }
  try{
   return await tx(['leases'],'readwrite',(t,done)=>{
    const store=t.objectStore('leases'),r=store.get(reportKey);
    r.onsuccess=()=>{if(r.result?.owner===owner)store.delete(reportKey);done(true);};
   });
  }finally{
   if(active){held.delete(reportKey);active.unlock();}
  }
 }
 async function bindWire(record){
  const key=record.key+'|'+record.payload.requestId,digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonicalV2816(record.payload))))].map(n=>n.toString(16).padStart(2,'0')).join('');
  return tx(['requests'],'readwrite',(t,done)=>{const store=t.objectStore('requests'),r=store.get(key);r.onsuccess=()=>{if(r.result?.wireDigest&&r.result.wireDigest!==digest){done(false);return;}// La PWA lie les octets avant de remettre la demande au sélecteur.
    // Cette marque est consommée une seule fois, avant le premier RPC.
    const staged=record.stagePrepared3072===true&&!r.result?.wireDigest;
    store.put({...r.result,key,wireDigest:digest,...(staged?{stagedPrepared3072:true}:{})});done(true);};});
 }
 async function markRequest(reportKey,requestId,state,message=''){const key=await tx(['requests'],'readonly',(t,done)=>{const r=t.objectStore('requests').get(reportKey+'|'+requestId);r.onsuccess=()=>done(r.result?.draftKey);});return mark(key,state,message);}
 const get=(key,account)=>tx(['drafts'],'readonly',(t,done)=>{const r=t.objectStore('drafts').get(key);r.onsuccess=()=>done(r.result?.account===account?r.result:null);});
 async function preparedModeV378(record,select=false,preferSnapshot3072=false){
  const key=record.key+'|'+record.payload.requestId;
  const digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonicalV2816(record.payload))))].map(n=>n.toString(16).padStart(2,'0')).join('');
  const mode=await tx(['requests'],'readwrite',(t,done)=>{
   const store=t.objectStore('requests'),r=store.get(key);
   r.onsuccess=()=>{
    const old=r.result;
    if(old?.wireDigest && old.wireDigest!==digest){done('conflict');return;}
    // Une préférence de session ne change jamais le mode d'un envoi ambigu.
    // Seul un refus explicite de ce PDF autorise ensuite le passage au rendu serveur.
    const first=!old?.wireDigest||old.stagedPrepared3072===true;
    const snapshot=select || old?.serverRenderV378===true || first&&preferSnapshot3072===true;
    if(first || select && !old.serverRenderV378)
      store.put({...old,key,wireDigest:digest,serverRenderV378:snapshot,stagedPrepared3072:false});
    done(snapshot?'snapshot':'prepared');
   };
  });
  if(mode==='conflict')throw Object.assign(Error('Identifiant déjà lié à une autre sauvegarde.'),{code:'IDEMPOTENCY_LOCAL_CONFLICT'});
  return mode;
 }
 return {preserve,mark,markRequest,list,get,claim,release,
  bindWire:record=>timed('verification',()=>bindWire(record)),
  preparedModeV378:(record,select,prefer)=>timed('verification',()=>preparedModeV378(record,select,prefer))
 };
}

// Rebase only a captured ancestor which has not yet been sent. Once a request
// has a wire binding its payload is immutable, including the base revision.
export function descendantV2816(current,ancestor,revision){
 return current?.parentRequestsV2816?.includes(ancestor.payload.requestId)&&current.sendStartedRequestIdV2816!==current.payload.requestId&&current.payload.baseRevision===ancestor.payload.baseRevision&&revision===ancestor.payload.baseRevision+1;
}
export function sameIntentV2816(left,right){const omit=value=>{const {baseRevision,fileId,expectedDriveRevision,...rest}=value;return rest;};return canonicalV2816(omit(left))===canonicalV2816(omit(right));}
