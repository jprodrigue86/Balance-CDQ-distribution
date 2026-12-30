import {withRetirementWrite} from './offline-retirement-lock-v186.mjs';
import {recordTokenV2816,conflictV2816} from './report-edit-guard-v2816.mjs';
// Keep the deployed v1 database compatible with already-open windows and rollback.
// Pending lookups hydrate only the outbox; metadata retains one PDF at a time.
const NAME='cdq-report-engine-v2754',VERSION=1;
const contextKeys=['engine','reportId','clientId','destinationId','fileId','family','template','baseRevision','expectedDriveRevision'];
export function reportMetadataV20261028(record){
 const context=Object.fromEntries(contextKeys.filter(k=>record.context?.[k]!==undefined).map(k=>[k,record.context[k]]));
 return {key:record.key,account:record.account,context,
  ...Object.fromEntries(['name','pending','dataSaved','blocked','error','errorDetailsV2979','pdf','serverRevision','savedAt','deleted','deleteAck','remoteDeletedV2784','restoredFromReportId','restoredFromRevision'].filter(k=>record[k]!==undefined).map(k=>[k,record[k]])),
  payload:{requestId:record.payload?.requestId},clientKey:[record.account,context.clientId||''],
  fileKeys:[...new Set([context.fileId,record.pdf?.fileId].filter(Boolean))].map(id=>record.account+'|'+id)};
}
export function createReportEngineStorageV20261028({factory=globalThis.indexedDB,ranges=globalThis.IDBKeyRange}={}){
 function open(){return new Promise((resolve,reject)=>{
  let abandoned=false;const request=factory.open(NAME,VERSION);
  request.onupgradeneeded=()=>{
   const db=request.result;
   for(const name of ['reports','outbox'])if(!db.objectStoreNames.contains(name))db.createObjectStore(name,{keyPath:'key'});
  };
  request.onblocked=()=>{abandoned=true;reject(Object.assign(Error('Une autre fenêtre CDQ utilise encore le stockage. Fermez cette fenêtre après avoir conservé son travail, puis réessayez.'),{code:'LOCAL_UPGRADE_BLOCKED'}));};
  request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>db.close();if(abandoned){db.close();return;}resolve(db);};
  request.onerror=()=>reject(request.error||Error('Stockage local indisponible.'));
 });}
 async function transaction(stores,mode,read){
  const db=await open();return new Promise((resolve,reject)=>{
   let result,tx;
   try{tx=db.transaction(stores,mode);read(tx,value=>result=value);}
   catch(error){try{tx?.abort();}catch{}db.close();reject(error);return;}
   tx.oncomplete=()=>{db.close();resolve(result);};
   tx.onerror=tx.onabort=()=>{db.close();reject(tx.error||Error(mode==='readwrite'?'Enregistrement local impossible. Le rapport reste ouvert.':'Lecture locale impossible.'));};
  });
 }
// A bounded session-only hint. Never cache a missing draft, never return the
// hint as data. Read and validate the durable row in this transaction.
const fileHints=new Map();
const hintKey=(account,id)=>JSON.stringify([account,id]);
function rememberFile(row,first=false){
 if(!row?.key||!row.account)return;
 for(const file of new Set([row.context?.fileId,row.pdf?.fileId])){
  if(!file)continue;
  const id=hintKey(row.account,file);
  if(first&&fileHints.has(id))continue;
  if(fileHints.size>=1024&&!fileHints.has(id))fileHints.delete(fileHints.keys().next().value);
  fileHints.set(id,row.key);
 }
}
function readByFile(account,fileId){
 return transaction(['reports'],'readonly',(tx,done)=>{
  const table=tx.objectStore('reports'),id=hintKey(account,fileId),key=fileHints.get(id);
  const matches=v=>v?.account===account&&(v.context?.fileId===fileId||v.pdf?.fileId===fileId);
  function scan(){
   const cur=table.openCursor(ownerRange(account));
   cur.onsuccess=()=>{
    const item=cur.result;
    if(!item){done(null);return;}
    const record=item.value;
    if(matches(record)){rememberFile(record);done(record);return;}
    if(record.account===account)rememberFile(record,true);
    item.continue();
   };
  }
  if(!key){scan();return;}
  const req=table.get(key);
  req.onsuccess=()=>{
   if(matches(req.result)){done(req.result);return;}
   fileHints.delete(id);scan();
  };
 });
}
 const ownerRange=account=>ranges.bound(account+'|',account+'|\uffff');
 return {
  get:key=>transaction(['reports'],'readonly',(tx,done)=>{const request=tx.objectStore('reports').get(key);request.onsuccess=()=>done(request.result||null);}),
  all:account=>transaction(['reports'],'readonly',(tx,done)=>{const request=tx.objectStore('reports').getAll(account?ownerRange(account):undefined);request.onsuccess=()=>done(request.result||[]);}),
  metadata:(account,clientId)=>transaction(['reports'],'readonly',(tx,done)=>{
   const result=[];done(result);const request=tx.objectStore('reports').openCursor(ownerRange(account));
   request.onsuccess=()=>{const row=request.result;if(!row)return;const record=row.value;if(record.account===account)rememberFile(record,true);if(record.account===account&&(!clientId||record.context?.clientId===clientId))result.push(reportMetadataV20261028(record));row.continue();};
  }),
  byFileId:readByFile,
  pending:(account,reportIds)=>transaction(['outbox','reports'],'readonly',(tx,done)=>{
   const result=[];done(result);const read=keys=>{for(const key of keys){const request=tx.objectStore('reports').get(key);request.onsuccess=()=>{const record=request.result;if(record?.account===account&&record.pending)result.push(record);};}};
   if(Array.isArray(reportIds))read([...new Set(reportIds)].map(id=>account+'|'+id));
   else{const request=tx.objectStore('outbox').getAllKeys(ownerRange(account));request.onsuccess=()=>read(request.result);}
  }),
  // Si le rapport ne figurait pas en local avant le clic, seule la tentative
  // refusée doit disparaître. La comparaison et les deux retraits sont atomiques.
  discardRefusedDeletion3084:expected=>withRetirementWrite(expected.account,async()=>{
   if(!expected.deleted||expected.deleteAck||!expected.pending||!expected.blocked||expected.fields||
      expected.beforeDelete3084?.record!==null||expected.beforeDelete3084.requestId!==expected.payload?.requestId||
      expected.uncertainDeletion3084||!['ROLE_FORBIDDEN','CDQ_ACCESS_DENIED'].includes(expected.errorDetailsV2979?.code||expected.blockedCodeV378))
     throw conflictV2816();
   const removed=await transaction(['reports','outbox'],'readwrite',(tx,done)=>{
    const table=tx.objectStore('reports'),request=table.get(expected.key);
    request.onsuccess=()=>{
     if(recordTokenV2816(request.result)!==recordTokenV2816(expected)){done(false);return;}
     table.delete(expected.key);tx.objectStore('outbox').delete(expected.key);done(true);
    };
   });
   if(!removed)throw conflictV2816();
  }),
  commit:(record,pending=true,expected)=>withRetirementWrite(record.account,async()=>{
   if(expected===undefined)throw conflictV2816('La révision locale à remplacer est manquante. Le rapport reste ouvert.');
   const token=recordTokenV2816(expected),result=await transaction(['reports','outbox'],'readwrite',(tx,done)=>{
    const reports=tx.objectStore('reports'),request=reports.get(record.key);
    request.onsuccess=()=>{if(recordTokenV2816(request.result||null)!==token){done({conflict:true});return;}
     reports.put(record);if(pending)tx.objectStore('outbox').put({key:record.key,requestId:record.payload.requestId});else tx.objectStore('outbox').delete(record.key);done({record});};
   });
   if(result.conflict)throw conflictV2816();rememberFile(result.record);return result.record;
  })
 };
}
