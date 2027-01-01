// Copies explicitement enregistrées sur cet appareil. Aucune écriture Drive.
// Les clés isolent les copies par compte et rôle. Le nom seul ne sert jamais de clé.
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
      // Deux onglets peuvent conserver la même copie. L'identité inclut le nom
      // et les octets vérifiés, dans l'espace du compte et du rôle courants.
      const digest=await crypto.subtle?.digest('SHA-256',bytes);
      const id=digest?Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')+':'+name:crypto.randomUUID();
      const key=fileKey(id);
      await run('readwrite',(index,data)=>{
        if(!live())throw Error('CHANGED');
        const existing=index.get(key);
        existing.onsuccess=()=>{
          if(existing.result || !live())return;
          index.add({id,name,created:Date.now()},key);
          data.add(bytes,key);
        };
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
export function offerFile(box,file,current,fromShelf=false){
  const note=document.createElement('span');
  note.setAttribute('role','status');
  // Les copies conservées dans IndexedDB n'existent pas dans Téléchargements.
  // Le pont PDF et la WebView Android ne téléchargent pas les liens blob.
  const download=fromShelf&&file?.type===mime&&/\.xlsx$/i.test(file.name)&&
    !window.BalanceCDQNative&&!/BalanceCDQAndroid\/|;\s*wv\)/i.test(navigator.userAgent)&&
    'download' in document.createElement('a')&&typeof URL.createObjectURL==='function';
  if(download){
    const save=document.createElement('button');
    save.type='button';save.textContent='Télécharger la copie conservée';
    save.onclick=()=>{
      if(!current())return;
      const link=document.createElement('a');
      try{
        link.href=URL.createObjectURL(file);
        link.download=file.name;
        box.append(link);link.click();
        note.textContent='Téléchargement demandé. Vérifie la copie dans Téléchargements. L’original dans CDQ Drive reste intact.';
      }catch{note.textContent='Téléchargement impossible. La copie reste disponible sur cet appareil.';}
      finally{link.remove();if(link.href)setTimeout(()=>URL.revokeObjectURL(link.href),30000);}
    };
    box.append(save);
  }
  if(!file||!canExport(file)){
    note.textContent=download?'Ouvre la copie téléchargée dans ton tableur. Aucun envoi à CDQ Drive.':
      fromShelf?'Cette copie reste dans CDQ sur cet appareil. Le système ne propose pas d’application compatible.':
      'Ouverture directe indisponible. Ouvre le XLSX téléchargé avec ton tableur. Les copies conservées dans CDQ restent dans CDQ.';
    box.append(note);
    return;
  }
  const share=document.createElement('button');
  share.type='button'; share.textContent='Ouvrir la copie avec…';
  note.textContent='Choisis un tableur pour ouvrir une copie. L’original reste intact.';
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
