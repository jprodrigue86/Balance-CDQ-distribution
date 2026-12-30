// Récupération sur le même appareil et la même origine. Aucune requête réseau.
// Le sélecteur passe seulement un PDF existant, déjà autorisé et disponible hors ligne.
import {reviewPreviousDraft} from './recovery.mjs'
const hold=()=>({status:'HOLD'})
const check=ok=>{if(!ok)throw Error('REPRISE_A_VERIFIER')}
const clean=r=>r&&!r.pendingSaveId&&!r.error&&!r.conflict&&!r.driveUploadErrorV2740&&
 !r.taskCancellationV2933&&!r.remoteDeletedV2784&&!r.autoRetiredBatchV186&&!r.removed&&
 !r.readOnlyListV2755&&!r.reportEngineV2754&&!r.reportSnapshotV2754&&!r.interventionCDQ
// Une nouvelle lecture asynchrone peut être déclenchée par le geste de reprise.
// Seul un résultat explicite, complet et inactif peut ouvrir le lecteur.
async function waitForReview(native,owner,checkContext){
 for(let n=0;n<9;n++){
  checkContext()
  check(native?.isQueueOwner?.(owner)===true)
  const raw=native.nativeQueueStatus(owner)
  const s=typeof raw==='string'?JSON.parse(raw):raw
  check(s?.active===0&&s.queued===0&&s.blocked===0)
  if(s.error==='')return
  check(s.error==='local_read')
  await new Promise(resolve=>setTimeout(resolve,80))
 }
 throw Error('LECTURE_INCOMPLETE')
}
function nativeReady(native,owner){
 if(!native||native.isQueueOwner?.(owner)!==true)return false
 const raw=native.nativeQueueStatus(owner)
 const state=typeof raw==='string'?JSON.parse(raw):raw
 return state?.active===0&&state.queued===0&&state.blocked===0&&state.error===''
}
function readExisting(name,stores,inspect){
 return new Promise((resolve,reject)=>{
  let done=false
  const fail=()=>{if(!done){done=true;reject(Error('LECTURE_INCOMPLETE'))}}
  const open=indexedDB.open(name)
  open.onblocked=open.onerror=fail
  open.onupgradeneeded=()=>{open.transaction.abort();fail()}
  open.onsuccess=()=>{
   const db=open.result
   if(done){db.close();return}
   let tx
   try{
    tx=db.transaction(stores,'readonly')
    tx.onabort=tx.onerror=fail
    tx.oncomplete=()=>{if(!done){done=true;resolve()}}
    inspect(tx)
   }catch{fail()}finally{db.close()}
  }
 })
}
function visit(tx,store,range,review){
 const req=tx.objectStore(store).openCursor(range)
 req.onsuccess=()=>{
  const row=req.result
  if(!row)return
  try{review(row.value,row.key);row.continue()}catch{tx.abort()}
 }
}
async function verifyStores(c,key,version){
 let matches=0
 const {owner,fileId,clientId}=c
 const revision=JSON.parse(c.revision)[2]
 const range=IDBKeyRange.bound(owner+'|',owner+'|\uffff')
 const prefix=key('queue','actions').split('|v19-queue|')[0]+'|v19-'
 check(prefix.endsWith('|'+owner+'|v19-'))
 const ids=async()=>JSON.stringify((await indexedDB.databases()).map(d=>[d.name,d.version]).sort())
 const before=await ids()
 const names=new Set(JSON.parse(before).map(([name])=>name))
 const related=r=>r.context?.fileId===fileId||r.pdf?.fileId===fileId
 const scans=[
  ['RapportsEtalonnagesCDQ',['cache'],tx=>{
   const table=tx.objectStore('cache')
   const validate=(k,fn)=>{
    const req=table.get(k)
    req.onsuccess=()=>{try{if(req.result!==undefined){check(req.result.key===k);fn(req.result)}}catch{tx.abort()}}
   }
   validate(key('queue','actions'),r=>check(Array.isArray(r.actions)&&r.actions.length===0))
   validate(key('document-pdf',fileId),r=>check(clean(r)&&r.id===fileId&&r.clientId===clientId&&r.revision===revision))
   validate(key('pdf-save-backup-index-v2707','copies'),r=>check(Array.isArray(r.ids)&&r.ids.length===0))
   for(const kind of ['pdf-save-cancel-pending-v2707','pdf-save-recovery-v2680','pdf-save-deleted-v2707']){
    const p=prefix+kind+'|'
    const req=table.count(IDBKeyRange.bound(p,p+'\uffff'))
    req.onsuccess=()=>{if(req.result!==0)tx.abort()}
   }
  }],
  ['cdq-report-engine-v2754',['reports','outbox'],tx=>{
   visit(tx,'outbox',range,()=>check(false))
   visit(tx,'reports',range,r=>check(r.account===owner&&!related(r)))
  }],
  ['cdq-report-edits-v2816',['drafts','requests','leases'],tx=>{
   visit(tx,'drafts',range,r=>check(r.state==='confirmed'))
   visit(tx,'leases',range,()=>check(false))
   visit(tx,'requests',range,r=>check(!r.record&&!r.pending&&!r.blocked))
  }],
  ['cdq-offline-templates-v1',['copies'],tx=>visit(tx,'copies',null,r=>{
   if(r.email!==owner||![r.driveId,r.filledDriveId,r.reportEngineV2754?.fileId,r.id].includes(fileId))return
   check(++matches===1&&r.id==='prepared:'+owner+':'+fileId&&r.driveId===fileId&&
    r.destination?.clientId===clientId&&r.revision===revision&&r.editVersion===version&&
    clean(r)&&r.kind==='prepared'&&r.status==='synced'&&!r.unresolvedAncestorV20261103&&
    !r.engineDeletionV2754&&(r.uploadId||'')===(r.syncedUploadId||''))
  })]
 ]
 for(const [name,stores,inspect] of scans)if(names.has(name))await readExisting(name,stores,inspect)
 check(matches===1&&before===await ids())
 return true
}

function ask(){
 return new Promise(resolve=>{
  const box=document.createElement('dialog'),note=document.createElement('p')
  box.setAttribute('aria-label','Brouillon local')
  box.style.cssText='color:var(--cdq-text,#f3f8ff);background:var(--cdq-bg,#0b1422);border:1px solid #438be5;border-radius:16px;width:min(86vw,360px);box-sizing:border-box;padding:20px;font:16px/1.4 system-ui'
  note.textContent='Un brouillon de ce rapport est resté sur cet appareil. Reprendre les mesures sans les envoyer ?'
  box.append(note)
  let timer
  function finish(value){clearTimeout(timer);box.remove();resolve(value)}
  for(const [text,ok] of [['Reprendre le brouillon',true],['Plus tard',false]]){
   const b=document.createElement('button')
   b.type='button';b.textContent=text
   b.style.cssText='display:block;width:100%;min-height:46px;margin-top:10px;border-radius:10px;border:1px solid #528fce;background:'+(ok?'#09569f':'#142338')+';color:white;font:600 16px system-ui'
   if(!ok)b.autofocus=true
   b.onclick=e=>{if(e.isTrusted)finish(ok)}
   box.append(b)
  }
  box.oncancel=e=>{e.preventDefault();finish(false)}
  document.body.append(box);box.showModal()
  timer=setTimeout(()=>finish(false),60000)
 })
}

// La révision provient de la copie autorisée. Aucune valeur du brouillon
// n'est utilisée pour choisir un compte, un client ou un fichier.
export async function offerOfflineDraft({record,observe,key,native}){
 try{
  check(clean(record)&&record.offlineSelected===true&&record.blob instanceof Blob&&record.blob.size>0)
  check(typeof record.revision==='string'&&Number.isFinite(Date.parse(record.revision)))
  const first=observe(),c={owner:first.owner,clientId:first.clientId,sessionId:first.sessionId,
    fileId:record.id,localCopy:false,revision:JSON.stringify(['',null,record.revision])}
  check(c.clientId===record.clientId&&first.fileId===record.id)
  const validateContext=()=>{
   const v=observe()
   check(!navigator.onLine&&!document.hidden&&v.owner===c.owner&&v.clientId===c.clientId&&
    v.fileId===c.fileId&&v.sessionId===c.sessionId&&v.epoch===first.epoch&&v.ready===true&&v.canEdit===true&&
    v.editorClean===true&&v.backgroundIdle===true)
   return v
  }
  const current=()=>{
   const v=validateContext()
   check(nativeReady(native,c.owner))
   return {context:c,epoch:v.epoch,canEdit:true,editorClean:true,noPendingWrite:true}
  }
  const verify=async()=>{
   await waitForReview(native,c.owner,validateContext)
   current()
   await verifyStores(c,key,record.offlineVersion)
   current()
   return true
  }
  await verify()
  const candidate=reviewPreviousDraft(current,localStorage,verify)
  if(candidate.status!=='OFFER')return candidate
  if(!await ask())return {status:'LATER'}
  const result=await candidate.confirm(true)
  if(result.status!=='COPY')return hold()
  current()
  return {status:'COPY',matches:fresh=>{
   current()
   return clean(fresh)&&fresh.id===c.fileId&&fresh.clientId===c.clientId&&fresh.revision===record.revision&&
    fresh.offlineSelected===true&&fresh.offlineVersion===record.offlineVersion
  }}
 }catch{return hold()}
}

export function mayRecover(owner,session,fileId){
 if(!owner||!session||!fileId)return false
 const prefix='cdq-reader-draft-v2767:',start=prefix+JSON.stringify([owner]).slice(0,-1)+','
 for(let i=0;i<localStorage.length;i++){
  const k=localStorage.key(i)
  if(!k?.startsWith(start))continue
  const id=k.slice(prefix.length),[user,previous,file]=JSON.parse(id)
  if(owner!==user||session===previous||fileId!==file)continue
  const d=JSON.parse(localStorage.getItem(k))
  if(d?.dirty===true&&localStorage.getItem('cdq-recovered:3013:'+id)!==String(d.at))return true
 }
 return false
}
