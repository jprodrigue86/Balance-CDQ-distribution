// Copies explicitement enregistrées sur cet appareil. Aucune écriture Drive.
// Les clés associent un compte et un rôle à chaque copie, jamais un nom de fichier.
const mime='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const dbName='cdq-classeurs-locaux-3072';
const matches=(a,b)=>a?.length===b.length && b.every((v,i)=>v===a[i]);

function canExport(file){
  try {return typeof navigator.share==='function' && navigator.canShare?.({files:[file]})===true;}
  catch {return false;}
}

export function localCopies(access,current){
  if(!access?.canWrite || access.provisionalV3042 || !['admin','technicien'].includes(access.role) ||
    typeof access.email!=='string' || !access.email.trim() || !window.indexedDB || !crypto.randomUUID)return null;
  const owner=access.email.trim().toLowerCase(), role=access.role;
  function guard(){
    if(!current() || window.cdqDriveEntryV2632?.offlineGrantV3025?.()!==access)throw Error('SESSION_CHANGED');
  }
  const fileKey=id=>[owner,role,id];
  const scope=IDBKeyRange.bound(fileKey(''),fileKey('\uffff'));
  function open(){
    guard();
    return new Promise((resolve,reject)=>{
      const request=indexedDB.open(dbName,1);
      request.onupgradeneeded=()=>{
        request.result.createObjectStore('index');
        request.result.createObjectStore('data');
      };
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error);
    });
  }
  async function run(mode,work){
    const db=await open();
    try{
      guard();
      return await new Promise((resolve,reject)=>{
        const tx=db.transaction(['index','data'],mode);
        tx.onabort=()=>reject(tx.error||Error('ABORTED'));
        let result;
        tx.oncomplete=()=>resolve(result?.result);
        try{ result=work(tx.objectStore('index'),tx.objectStore('data')); }
        catch(error){tx.abort();reject(error);}
      });
    }finally{db.close();}
  }
  const read=async id=>{
    const bytes=await run('readonly',(_,data)=>data.get(fileKey(id)));
    guard();
    if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>16*1024*1024)throw Error('COPY_MISSING');
    return bytes;
  };
  return {
    async list(){
      const rows=await run('readonly',index=>index.getAll(scope));guard();
      return rows.sort((a,b)=>b.created-a.created);
    },
    async save(name,bytes,live){
      guard();
      if(!live()||!name.toLowerCase().endsWith('.xlsx')||!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>16*1024*1024)
        throw Error('COPY_INVALID');
      const id=crypto.randomUUID(),key=fileKey(id);
      await run('readwrite',(index,data)=>{
        if(!live())throw Error('CHANGED');
        index.add({id,name,created:Date.now()},key);
        data.add(bytes,key);
      });
      if(!live())throw Error('CHANGED');
      const stored=await read(id);
      if(!live()||!matches(stored,bytes))throw Error('COPY_UNVERIFIED');
      return id;
    },
    async file(row){
      const bytes=await read(row.id);
      return new File([bytes],row.name,{type:mime});
    },
    async remove(id){
      await run('readwrite',(index,data)=>{index.delete(fileKey(id));data.delete(fileKey(id));});
      guard();
    }
  };
}

// Préparer le fichier avant le clic de l'utilisateur qui ouvre le sélecteur.
// Le retour du sélecteur ne confirme jamais l'enregistrement chez un tiers.
export function offerFile(box,file,current){
  if(!canExport(file))return;
  const share=document.createElement('button'),note=document.createElement('span');
  note.setAttribute('role','status');
  share.type='button'; share.textContent='Ouvrir la copie avec…';
  share.onclick=async()=>{
    if(!current()||share.disabled||!canExport(file))return;
    share.disabled=true;
    try{
      await navigator.share({files:[file]});
      if(current())note.textContent='Copie remise à l’application choisie. Vérifie le fichier dans cette application.';
    }catch(e){
      if(current())note.textContent=e.name==='AbortError'?'Sélection annulée.':'Aucune application compatible disponible.';
    }finally{share.disabled=false;}
  };
  box.append(share,note);
}
