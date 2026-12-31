// The caller supplies the storage policy: RAM, a temporary client cache,
// explicit offline selection, or durable work awaiting Drive.
export function confirmedLocalCopyV2755(c) {
  if(!c || c.removed || !c.driveId || c.status !== 'synced' || c.error ||
    (c.uploadId || '') !== (c.syncedUploadId || ''))return false;
  if(!c.reportEngineV2754)return true;
  const pdf=c.enginePdfV2754,revision=Number(c.reportRevisionV2754);
  return pdf?.status === 'confirmed' && pdf.fileId === c.driveId &&
    Number.isSafeInteger(revision) && revision > 0 && Number(pdf.revision) === revision;
}

export function completedWorkCopyV2664(c) {
  return confirmedLocalCopyV2755(c) && c.kind !== 'prepared' && c.kind !== 'sheet' &&
    c.offlineSelected !== true && c.offlinePrepared !== true;
}

export function decodePdfRecordV2664(raw){
  if(!raw)return raw;const r={...raw};
  if(raw.pdfBytesV2664 instanceof ArrayBuffer)r.blob=new Blob([raw.pdfBytesV2664],{type:raw.pdfTypeV2664||'application/pdf'});
  if(raw.templateBytesV2664 instanceof ArrayBuffer)r.templateBlob=new Blob([raw.templateBytesV2664],{type:'application/pdf'});
  if(raw.templateSameV2664)r.templateBlob=r.blob;
  delete r.pdfBytesV2664;delete r.pdfTypeV2664;delete r.templateBytesV2664;delete r.templateSameV2664;return r;
}

export async function encodePdfRecordV2664(value){
  const r={...value};
  if(value.blob instanceof Blob){r.pdfBytesV2664=await value.blob.arrayBuffer();r.pdfTypeV2664=value.blob.type;r.blob=null;}
  if(value.templateBlob instanceof Blob){
    if(value.templateBlob===value.blob)r.templateSameV2664=true;
    else r.templateBytesV2664=await value.templateBlob.arrayBuffer();
    r.templateBlob=null;
  }
  return r;
}

export function createPdfSessionStoreV2664({read,write,remove,list,listKeys,visit,keyOf,sessionOnly,expired=()=>false,rememberPersistent=false,optionalPersistence=()=>false,keep=()=>false,limit=96*1024*1024}) {
  const memory=new Map(),jobs=new Map();let bytes=0,generation=0;
  const size=r=>(r?.blob?.size||0)+(r?.templateBlob!==r?.blob?(r?.templateBlob?.size||0):0);
  async function independent(value){
    if(!(value?.blob instanceof Blob)&&!(value?.templateBlob instanceof Blob))return value;
    const r={...value};
    if(value.blob instanceof Blob)r.blob=new Blob([await value.blob.arrayBuffer()],{type:value.blob.type});
    if(value.templateBlob instanceof Blob)r.templateBlob=value.templateBlob===value.blob?r.blob:new Blob([await value.templateBlob.arrayBuffer()],{type:value.templateBlob.type});
    return r;
  }
  function forget(key){const old=memory.get(key);if(old){bytes-=size(old);memory.delete(key);}}
  function remember(key,value){
    forget(key);memory.set(key,value);bytes+=size(value);
    for(const [id] of memory){if(bytes<=limit)break;if(id!==key&&!keep(id))forget(id);}
  }
  function serial(key,fn){
    const p=(jobs.get(key)||Promise.resolve()).catch(()=>{}).then(fn);jobs.set(key,p);
    p.finally(()=>{if(jobs.get(key)===p)jobs.delete(key);}).catch(()=>{});return p;
  }
  async function readCurrent(key){
    if(memory.has(key)){const r=memory.get(key);if(expired(r)){await remove(key,r);forget(key);return null;}remember(key,r);return r;}
    const stamp=generation,raw=await read(key);
    if(!raw||raw.cdqSessionOnlyV2664)return null;
    if(expired(raw)){await remove(key,raw);return null;}
    // Detach bytes from IndexedDB before deleting the persistent Blob resource.
    const r=await independent(decodePdfRecordV2664(raw));
    if(sessionOnly(r)){if(stamp===generation)remember(key,r);try{await remove(key,r);}catch(error){forget(key);throw error;}}
    else if(rememberPersistent&&stamp===generation)remember(key,r);
    return r;
  }
  async function commit(key,value){
    // Read each Blob once. Decode the encoded bytes into detached RAM Blobs,
    // and reuse those same bytes for durable WebKit-compatible storage.
    const stamp=generation,encoded=await encodePdfRecordV2664(value);let record=decodePdfRecordV2664(encoded);
    if(sessionOnly(value)){
      // Confirmed bytes can leave disk only after the full record is available in RAM.
      if(stamp===generation)remember(key,record);try{await remove(key,record);}catch(error){forget(key);throw error;}
    }else{
      // ArrayBuffer storage also works in WebKit environments rejecting IDB Blobs.
      try{await write(key,encoded);record=decodePdfRecordV2664(encoded);}catch(error){
        // A full temporary cache must not block opening an already received
        // cloud PDF. Unsent work and explicit offline storage stay mandatory.
        if(!optionalPersistence(value))throw error;
        if(stamp===generation)remember(key,record);return record;
      }
      if(stamp===generation){if(rememberPersistent)remember(key,record);else forget(key);}
    }
    return record;
  }
  async function keys(){
    const disk=listKeys?await listKeys():(await list()).map(keyOf);
    return [...new Set([...disk,...memory.keys()])];
  }
  // The task panel needs identifiers and status only. Existing ArrayBuffer and Blob
  // records are projected one at a time, without decoding, detaching or writing them.
  async function projectRows(project){
    const stamp=generation,records=new Map(),initial=new Map(memory),replaced=new Set();
    function take(row){
      if(stamp!==generation||!row||row.cdqSessionOnlyV2664)return;
      const key=keyOf(row),value=expired(row)?null:project(row);
      if(value!=null)records.set(key,value);else records.delete(key);
    }
    function fromDisk(row){
      if(stamp!==generation||!row||row.cdqSessionOnlyV2664)return;
      const key=keyOf(row);
      // Une copie confirmée en mémoire n'est plus sur disque. Si la même clé
      // réapparaît, sa nouvelle révision ou son retrait a priorité.
      if(initial.has(key)&&sessionOnly(initial.get(key)))replaced.add(key);
      take(row);
    }
    if(visit)await visit(fromDisk);
    else for(const row of await list())fromDisk(row);
    if(stamp!==generation)return [];
    for(const [key,row] of memory){
      if(replaced.has(key)&&initial.get(key)===row){
        if(!jobs.has(key)&&!keep(key))forget(key);
        continue;
      }
      take(row);
    }
    return [...records.values()];
  }
  async function* entries(){
    const stamp=generation;
    for(const id of await keys()){
      if(stamp!==generation)return;
      const row=await serial(id,()=>stamp===generation?readCurrent(id):null);
      if(stamp!==generation)return;
      if(row)yield row;
    }
  }
  return {
    entries,projectRows,
    get:key=>serial(key,()=>readCurrent(key)),
    put:(key,value)=>serial(key,()=>commit(key,value)),
    update:(key,fn)=>serial(key,async()=>{const r=await fn(await readCurrent(key));return r?commit(key,r):null;}),
    remove:key=>serial(key,async()=>{await remove(key);forget(key);}),
    all:async()=>{
      if(!listKeys)return (await Promise.all((await keys()).map(key=>serial(key,()=>readCurrent(key))))).filter(Boolean);
      const rows=[];
      for await(const row of entries())rows.push(row);
      return rows;
    },
    clear:()=>{generation++;memory.clear();bytes=0;},
    stats:()=>({entries:memory.size,bytes})
  };
}

export function sessionCopyStorageV2664(storage,keep) {
  const cache=createPdfSessionStoreV2664({
    read:id=>storage.get('copies',id),write:(_,r)=>storage.put('copies',r),
    remove:(id,r)=>storage.remove?storage.remove('copies',id,r):storage.put('copies',{id,email:r?.email,cdqSessionOnlyV2664:true}),
    list:()=>storage.all('copies'),listKeys:storage.copyKeys,visit:storage.visitCopies,keyOf:r=>r.id,sessionOnly:completedWorkCopyV2664,keep
  });
  return {
    get:(s,id)=>s==='copies'?cache.get(id):storage.get(s,id),
    put:(s,r)=>s==='copies'?cache.put(r.id,r):storage.put(s,r),
    all:s=>s==='copies'?cache.all():storage.all(s),
    copyEntries:cache.entries,projectCopies:cache.projectRows,clear:cache.clear
  };
}

