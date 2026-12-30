// localStorage can lag behind a successful setItem when Chrome stops abruptly.
// Keep a second, strictly committed record per account and client. No PDF or draft.
let database3007=null;
function openProjection3007(){
 if(database3007)return database3007;
 const pending=new Promise((resolve,reject)=>{
  const req=indexedDB.open('cdq-balance-list-state-3007',1);
  let stopped=false;
  req.onupgradeneeded=()=>req.result.createObjectStore('views');
  req.onblocked=()=>{stopped=true;reject(Error('blocked'))};
  req.onerror=()=>reject(req.error);
  req.onsuccess=()=>{
   const db=req.result;
   if(stopped){db.close();return}
   db.onversionchange=()=>{db.close();if(database3007===pending)database3007=null};
   db.onclose=()=>{if(database3007===pending)database3007=null};
   resolve(db);
  };
 });
 database3007=pending;
 pending.catch(()=>{if(database3007===pending)database3007=null});
 return pending;
}
async function copyProjection3007(key,value){
 const db=await openProjection3007();
 return new Promise((resolve,reject)=>{
  let tx;
  if(value){
   try{tx=db.transaction('views','readwrite',{durability:'strict'})}
   catch(e){if(!(e instanceof TypeError))throw e;tx=db.transaction('views','readwrite')}
  }else tx=db.transaction('views','readonly');
  const store=tx.objectStore('views'),req=store.get(key);
  let row=null;
  req.onsuccess=()=>{
   row=req.result;
   if(value&&(!row||!Number.isSafeInteger(row.stamp)||row.stamp<value.stamp))store.put(value,key);
  };
  tx.oncomplete=()=>resolve(row);
  tx.onabort=()=>reject(tx.error);
 });
}

import {pdfSerialV2876,cleanSerialV2876} from './serial-number-v2876.mjs';
import {balanceSourceRowsV2751,balanceDisplayRowsV2751} from './balance-list-index-v2751.mjs';
const norm=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim().toLowerCase();
const clean=value=>{const text=String(value??'').normalize('NFC').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,160);return /^(?:[-–—]+|n\/?a|non renseign[eé]|true|false|vrai|faux)$/i.test(text)?'':text;};
export const EQUIPMENT_FIELDS_V2746=Object.freeze(['base_balance_numero_serie','indicateur_numero_serie','base_balance_fabricant','indicateur_fabricant','base_balance_modele','indicateur_modele','capacite_maximale','echelon','unite_mesure','identification_balance','Bouton_Conforme','Bouton_NonConforme','Bouton_ACompleter','Statut_conformite','indicateur_numero_am','base_balance_numero_am','imprimante_fabricant','imprimante_modele','imprimante_numero_serie','type_balance','type_plateau','resolution','etendue_verifiee','legal_pour_commerce','etalon_utilise','frequence_etalonnage','colonne']);
export function equipmentEditSignatureV2746(values){
 if(!values||typeof values!=='object'||!Object.prototype.hasOwnProperty.call(values,'identification_balance'))return null;
 const text=name=>clean(Array.isArray(values[name])?values[name].join(', '):values[name]),checked=name=>values[name]===true||['yes','on','true','1','oui'].includes(norm(values[name]));
 const unit=text('unite_mesure'),cap=text('capacite_maximale'),inc=text('echelon'),status=norm(values.Statut_conformite);
 const bad=checked('Bouton_NonConforme')||status==='non conforme',good=!(checked('Bouton_ACompleter')||status==='a completer')&&(checked('Bouton_Conforme')||status==='conforme');
 // V3042: same 22-slot layout as equipmentValuesV2697, indicator first.
 // Fields a live edit message does not carry stay empty, never invented.
 const sans=text('colonne')==='Sans'||text('type_balance')==='Balance compteuse';
 const visible=n=>sans?'':text('indicateur_'+n);
 return JSON.stringify([visible('fabricant')||text('base_balance_fabricant'),visible('modele')||text('base_balance_modele'),cap+(cap&&unit?' '+unit:''),inc+(inc&&unit?' '+unit:''),text('identification_balance'),bad?'nonconforming':good?'conforming':'unknown',
  sans&&text('base_balance_numero_serie')?'':text('indicateur_numero_serie'),visible('numero_am'),text('base_balance_fabricant'),text('base_balance_modele'),text('base_balance_numero_serie'),text('base_balance_numero_am'),
  text('imprimante_fabricant'),text('imprimante_modele'),text('imprimante_numero_serie'),text('type_balance'),text('type_plateau'),text('resolution'),text('etendue_verifiee'),text('legal_pour_commerce'),text('etalon_utilise'),text('frequence_etalonnage')]);
}
export function equipmentSignatureRowV2746(signature,{id,source='',revision=''}={}){
 let values;try{values=JSON.parse(signature);}catch{return null;}
 if(!id||!Array.isArray(values)||!(values.length===6||values.length===22)||!values.every(value=>typeof value==='string'&&value.length<=320)||!['conforming','nonconforming','unknown'].includes(values[5]))return null;
 const[fabricant,modele,capacite,echelon,identification,conformity]=values;return {id:String(id),source:String(source).slice(0,200),revision:String(revision),fabricant,modele,capacite,echelon,identification,conformity};
}

function driveTime3011(value){
 if(typeof value!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(value))return NaN;
 const ms=Date.parse(value);
 return Number.isFinite(ms)&&new Date(ms).toISOString()===value.replace(/(T\d\d:\d\d:\d\d)Z$/,'$1.000Z')?ms:NaN;
}
// Bind a same-revision receipt to the exact verified rows, without keeping
// a list, a PDF or a second copy of any equipment identification alive.
const verifiedRows3011=new WeakMap();
// Count raw sources before display deduplication. Only retain timestamps, never PDFs.
export function projectionReceipt3011(account,id,result,rows){
 if(!account||result?.clientId!==String(id)||result.ok!==true||result.kind!=='list'||
    result.baselineComplete!==true||result.reconciliationRequired||result.externalImportPrepared||
    result.pdf?.status!=='confirmed'||result.pdf.errorCode||!result.reportId||!result.destinationId||!Array.isArray(result.items))return null;
 const published=driveTime3011(result.pdf?.driveRevision),sources=new Map(),times=new Map(),verified=new WeakSet();
 if(!Number.isFinite(published))return null;
 for(const item of result.items){
  const file=item?.fileId||item?.id||item?.reportId;
  if(file)sources.set(file,sources.has(file)?null:item);
  if(item?.pdf?.fileId&&item.pdf.fileId!==file)sources.set(item.pdf.fileId,null);
 }
 for(const row of rows){
  const file=row.id,item=sources.get(file),pdf=item?.pdf;
  if(!item||!item.reportId||item.local||row.local!==false||row.pdf!==pdf||
     (item.clientId!=null&&item.clientId!==result.clientId)||pdf?.status!=='confirmed'||
     pdf.errorCode||pdf.fileId!==file||row.revision!==pdf.driveRevision)continue;
  const time=driveTime3011(pdf.driveRevision);
  if(time<=published){
   times.set(file,time);
   if((row.reportId==null||row.reportId===item.reportId)&&(row.clientId==null||row.clientId===result.clientId))verified.add(row);
  }
 }
 const receipt={account,clientId:result.clientId,times};
 verifiedRows3011.set(receipt,verified);
 return receipt;
}

// Unsaved edits are memory-only. Durable saved signatures and deletion fences
// survive restarts, separately from confirmed Drive/list timestamps and rows.
export function createBalanceListProjectionV2746({identity,storage=globalThis.localStorage,now=Date.now,onChange=()=>{}}){
 let owner='',serial=0;const clients=new Map();
 const account=()=>String(identity()?.email??identity()??'').trim().toLowerCase();
 function sync(){const next=account();if(next!==owner){owner=next;clients.clear();serial=0;}return owner;}
 const storageKey=id=>'cdqBalanceListProjectionV2746:'+owner+'|'+id;
 function snapshot3007(record,id){
  if(!record||record.owner!==owner||record.clientId!==id||!Array.isArray(record.saved)||
     !Array.isArray(record.deleted)||!Array.isArray(record.aliases))return null;
  const saved=new Map(),deleted=new Map(),aliases=new Map();
  for(const row of record.saved)if(row?.sourceId&&row.saveId&&equipmentSignatureRowV2746(row.signature,{id:row.sourceId}))saved.set(row.sourceId,row);
  for(const row of record.deleted)if(row?.id&&typeof row.pending==='boolean')deleted.set(row.id,row);
  for(const row of record.aliases)if(Array.isArray(row)&&row.length===2&&row.every(value=>typeof value==='string'&&value))aliases.set(row[0],row[1]);
  return {saved,deleted,aliases,stamp:Number.isSafeInteger(record.stamp)?record.stamp:0};
 }
 function state(id){
  sync();id=String(id);
  if(clients.has(id))return clients.get(id);
  const who=owner,key=storageKey(id);
  const s={drafts:new Map(),saved:new Map(),deleted:new Map(),aliases:new Map(),stamp:0};
  clients.set(id,s);
  let initial=null;
  try{initial=storage?.getItem(key)??null;Object.assign(s,snapshot3007(JSON.parse(initial),id))}catch{}
  if(!who||!id||typeof indexedDB==='undefined')return s;
  s.loading=true;
  const current=()=>who===owner&&account()===who&&clients.get(id)===s;
  s.ready=copyProjection3007(key).then(row=>{
   if(!current()||s.changed||!row||!Number.isSafeInteger(row.stamp)||row.stamp<=s.stamp)return;
   const next=snapshot3007(row,id);if(!next)return;
   // A concurrent tab or a previous version may have already updated the fast copy.
   try{
    if((storage?.getItem(key)??null)!==initial)return;
    if(initial!==null&&s.stamp===0)return;
    storage?.setItem(key,JSON.stringify(row));
   }catch{}
   Object.assign(s,next);s.recovered=true;
  }).catch(()=>{}).finally(()=>{
   s.loading=false;
   if(!current())return;
   const base=s.confirmedDuringRead;delete s.confirmedDuringRead;
   if(s.recovered){
    if(base)confirmed(id,base.rows,base.index,base.receipt);
    changed(id);
   }else if(s.waitingForCheck&&!s.changed)changed(id);
  });
  return s;
 }
 function persist(id){
  const s=state(id),key=storageKey(id);
  s.changed=true;
  s.stamp=Math.max(s.stamp+1,Date.now()*1000);
  const row={owner,clientId:String(id),stamp:s.stamp,saved:[...s.saved.values()],deleted:[...s.deleted.values()],aliases:[...s.aliases]};
  let data;try{data=JSON.stringify(row);storage?.setItem(key,data)}catch{}
  if(data&&owner&&typeof indexedDB!=='undefined'){
   // Snapshot immediately. Subsequent receipts may mutate the row in place.
   s.written=copyProjection3007(key,JSON.parse(data)).then(()=>true,()=>false);
  }
 }
 async function settled3007(id){
  const s=state(id);
  if(s.ready)await s.ready;
  if(s.written)return await s.written;
  return false;
 }
 function valid(detail){sync();return !!owner&&detail?.owner===owner&&typeof detail.clientId==='string'&&!!detail.clientId&&typeof detail.sourceId==='string'&&!!detail.sourceId;}
 function changed(id){onChange(String(id));}
 function target(s,id){let result=String(id);for(let i=0;i<8&&s.aliases.has(result);i++){const next=s.aliases.get(result);if(next===result)break;result=next;}return result;}
 function savedFor(s,sourceId,saveId){const exact=s.saved.get(target(s,sourceId))||s.saved.get(sourceId);if(exact)return exact.saveId===saveId?exact:null;const matches=[...s.saved.values()].filter(row=>row.saveId===saveId);return matches.length===1?matches[0]:null;}
 function moveSaved(s,row,sourceId){const destination=target(s,sourceId);if(row.sourceId!==destination){s.aliases.set(row.sourceId,destination);s.saved.delete(row.sourceId);row.sourceId=destination;s.saved.set(destination,row);}return destination;}
 function edit(detail){if(!valid(detail)||typeof detail.readerSession!=='string'||!detail.readerSession||!Number.isSafeInteger(detail.sequence)||detail.sequence<0)return false;
  const numeroSerie=pdfSerialV2876(detail.values),signature=detail.equipmentSignature||equipmentEditSignatureV2746(detail.values);if(!equipmentSignatureRowV2746(signature,{id:detail.sourceId}))return false;
  const s=state(detail.clientId),sourceId=target(s,detail.sourceId),old=s.drafts.get(sourceId)||s.drafts.get(detail.sourceId)||(detail.localId?[...s.drafts.values()].find(row=>row.localId===detail.localId&&row.readerSession===detail.readerSession):null);if(old?.readerSession===detail.readerSession&&old.sequence>=detail.sequence)return false;
  if(s.deleted.has(detail.sourceId)||s.deleted.has(sourceId))return false;
  let savedMoved=false;if(detail.localId){const saved=[...s.saved.values()].filter(row=>row.localId===detail.localId);if(saved.length===1&&saved[0].sourceId!==sourceId){moveSaved(s,saved[0],sourceId);persist(detail.clientId);savedMoved=true;}}
  const moved=!!old&&old.sourceId!==sourceId;if(moved){s.drafts.delete(old.sourceId);s.aliases.set(old.sourceId,sourceId);}
  if(!moved&&!savedMoved&&old?.readerSession===detail.readerSession&&old.signature===signature&&old.numeroSerie===numeroSerie){old.sequence=detail.sequence;return false;}
  s.drafts.set(sourceId,{sourceId,localId:String(detail.localId||''),readerSession:detail.readerSession,sequence:detail.sequence,signature,numeroSerie,name:detail.name||'',at:now(),order:++serial});changed(detail.clientId);return true;
 }
 function sameSerial(a,b){return cleanSerialV2876(a)===cleanSerialV2876(b);}
 function saved(detail){if(!valid(detail)||typeof detail.saveId!=='string'||!detail.saveId||!equipmentSignatureRowV2746(detail.equipmentSignature,{id:detail.sourceId}))return false;
  const s=state(detail.clientId),sourceId=target(s,detail.id||detail.fileId||detail.sourceId),old=savedFor(s,detail.sourceId,detail.saveId),moved=!!old&&old.sourceId!==sourceId;
  if(detail.sourceId!==sourceId)s.aliases.set(detail.sourceId,sourceId);
  if(old?.signature===detail.equipmentSignature&&old.numeroSerie===detail.numeroSerie&&!moved)return false;
  if(moved)moveSaved(s,old,sourceId);
  s.saved.set(sourceId,{...(old?.saveId===detail.saveId?old:{}),sourceId,localId:String(detail.localId||old?.localId||''),saveId:detail.saveId,signature:detail.equipmentSignature,numeroSerie:cleanSerialV2876(detail.numeroSerie),name:detail.name||old?.name||'',at:old?.saveId===detail.saveId?old.at:now(),order:old?.saveId===detail.saveId?old.order:++serial});
  for(const [file,draft]of s.drafts)if(target(s,file)===sourceId&&draft.signature===detail.equipmentSignature&&sameSerial(draft.numeroSerie,detail.numeroSerie))s.drafts.delete(file);persist(detail.clientId);changed(detail.clientId);return true;
 }
 function acknowledge(detail){if(!valid(detail)||!detail.saveId)return false;const s=state(detail.clientId),old=savedFor(s,detail.sourceId,detail.saveId);if(!old)return false;
  const destination=target(s,detail.id||detail.fileId||detail.sourceId),existing=s.saved.get(destination);if(existing&&existing!==old&&existing.saveId!==detail.saveId)return false;
  const moved=old.sourceId!==destination;moveSaved(s,old,destination);if(detail.sourceId!==destination)s.aliases.set(detail.sourceId,destination);
  if(old.acknowledged&&!moved)return false;old.acknowledged=true;old.revision=String(detail.modifiedTime||detail.dateModification||detail.revision||'');persist(detail.clientId);changed(detail.clientId);return true;
 }
 function ended(detail){if(!valid(detail))return false;const s=state(detail.clientId),draft=s.drafts.get(detail.sourceId)||s.drafts.get(target(s,detail.sourceId))||(detail.localId?[...s.drafts.values()].find(row=>row.localId===detail.localId&&row.readerSession===detail.readerSession):null);if(draft?.readerSession!==detail.readerSession)return false;s.drafts.delete(draft.sourceId);changed(detail.clientId);return true;}
 function retire(detail){if(!valid(detail))return false;const s=state(detail.clientId),old=savedFor(s,detail.sourceId,detail.saveId);if(!old)return false;s.saved.delete(old.sourceId);persist(detail.clientId);changed(detail.clientId);return true;}
 function deletion(detail,phase='pending'){sync();if(!owner||detail?.owner!==owner||!detail.clientId)return false;const s=state(detail.clientId),ids=(phase==='settled'?detail.requestedIds:detail.ids)||[],confirmed=new Set(detail.ids||[]);let touched=false;
  for(const id of ids){if(typeof id!=='string'||!id)continue;if(phase==='settled'&&!confirmed.has(id)){touched=s.deleted.delete(id)||touched;continue;}const prior=s.deleted.get(id),pending=phase==='pending';if(!prior||prior.pending!==pending){s.deleted.set(id,{id,pending,folderIds:[...new Set([...(prior?.folderIds||[]),...(detail.folderIdsByFile?.[id]||[])].filter(v=>typeof v==='string'&&v))],at:prior?.at||now()});touched=true;}}
  if(touched){persist(detail.clientId);changed(detail.clientId);}return touched;
 }
 function restored(detail){
  sync();if(!owner||detail?.owner!==owner||detail.confirmed!==true||typeof detail.id!=='string'||!detail.id)return [];
  // File IDs are global; never guess the client from the currently open page.
  // Discover only this actor's persisted deletion fences, without reading PDFs.
  const ids=new Set(clients.keys()),prefix='cdqBalanceListProjectionV2746:'+owner+'|';
  try{for(let i=0;i<storage.length;i++){const key=storage.key(i);if(typeof key==='string'&&key.startsWith(prefix))ids.add(key.slice(prefix.length));}}catch{}
  const affected=[];
  for(const id of ids){const s=state(id);let touched=false;for(const [file,row]of s.deleted){if(file===detail.id||detail.folder===true&&Array.isArray(row.folderIds)&&row.folderIds.includes(detail.id)){s.deleted.delete(file);touched=true;}}
   if(touched){persist(id);changed(id);affected.push(id);}
  }
  return affected;
 }
 function confirmed(id,rows,index=null,receipt=null){
  const s=state(id);
  // Avoid scanning the list when there is no saved overlay. Never retain the callback.
  if(typeof receipt==='function')receipt=s.saved.size||s.loading?receipt():null;
  if(s.loading)s.confirmedDuringRead={rows,index,receipt};
  const times=!index&&receipt&&receipt.account===owner&&receipt.clientId===String(id)?receipt.times:null;
  const ids=new Set((rows||[]).map(row=>String(row.id)));
  let removed=false;
  for(const [file,row] of s.deleted)if(!row.pending&&!ids.has(file)){s.deleted.delete(file);removed=true;}
  for(const [file,row] of s.saved)if(row.acknowledged){
   const source=index?.sources?.find(source=>source.id===file);
   const displayed=source?[]:(rows||[]).filter(r=>r.id===file);
   const columns=r=>JSON.stringify([r.fabricant,r.modele,r.capacite,r.echelon,r.identification,r.conformity]);
   let matched=source
    ?source.revision===row.revision&&source.signature===row.signature&&sameSerial(source.metadata?.numeroSerie,row.numeroSerie)
    :displayed.some(r=>sameSerial(r.numeroSerie,row.numeroSerie)&&columns(r)===row.signature);
   // V3042 signatures store 22 fields. The engine only displays the first
   // six and the serial. Require proof of this exact source revision before
   // using that projection. A full source index still requires all fields.
   const r=displayed[0];
   if(!matched&&row.acknowledged===true&&displayed.length===1&&times?.get(file)===driveTime3011(row.revision)&&
      verifiedRows3011.get(receipt)?.has(r)&&r.revision===row.revision&&r.numeroSerie===row.numeroSerie){
    const values=JSON.parse(row.signature);
    matched=values.length===22&&columns(r)===JSON.stringify(values.slice(0,6))&&
      pdfSerialV2876({indicateur_numero_serie:values[6],base_balance_numero_serie:values[10]})===row.numeroSerie;
   }
   if(matched||(row.acknowledged===true&&times?.has(file)&&times.get(file)>driveTime3011(row.revision))){
    s.saved.delete(file);removed=true;
   }
  }
  if(removed)persist(id);
 }
 function project(id,base){const s=state(id),rows=new Map((balanceSourceRowsV2751(base?.sourceIndexV2751)||base?.rows||[]).map(row=>[String(row.id),{...row}]));let at=0;
  for(const [sourceId]of s.aliases)if(target(s,sourceId)!==sourceId)rows.delete(sourceId);
  for(const row of s.deleted.values()){rows.delete(row.id);at=Math.max(at,row.at||0);}
  for(const item of [...s.saved.values(),...s.drafts.values()]){const destination=target(s,item.sourceId);if(destination!==item.sourceId)rows.delete(item.sourceId);if(s.deleted.has(item.sourceId)||s.deleted.has(destination))continue;const prior=rows.get(destination),row=equipmentSignatureRowV2746(item.signature,{id:destination,source:item.name||prior?.source||'',revision:prior?.revision||''});if(row){rows.set(destination,{...row,numeroSerie:cleanSerialV2876(item.numeroSerie),local:true});at=Math.max(at,item.at||0);}}
  const sorted=balanceDisplayRowsV2751([...rows.values()]);
  const localPending=s.drafts.size>0||s.saved.size>0||s.deleted.size>0;return {...(base||{status:'local',clientId:String(id)}),rows:sorted,count:sorted.length,localPending,localUpdatedAt:at?new Date(at).toISOString():'',unsaved:s.drafts.size>0,durablePending:s.saved.size>0||[...s.deleted.values()].some(row=>row.pending),complete:base?.status==='ready',projectionStamp:JSON.stringify([base?.digest||'',sorted,localPending,at])};
 }
 function sendPending(id,accepted=[]){const s=state(id),tokens=new Set(accepted);if(s.loading&&!s.changed){s.waitingForCheck=true;return true}return s.drafts.size>0||[...s.saved.values()].some(row=>!tokens.has(row.saveId))||[...s.deleted.values()].some(row=>row.pending);}
 return {settled3007,edit,saved,acknowledge,ended,retire,deletion,restored,confirmed,project,sendPending,reset(){owner='';clients.clear();serial=0;}};
}
