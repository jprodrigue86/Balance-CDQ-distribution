// Dans la coquille, le lecteur et la file des copies préparées partagent ce
// module. Un retour du réseau pendant l’ouverture peut faire attester un silo
// chargé depuis la copie locale. Conserver alors la demande du lecteur dans
// le journal Drive. Cette correspondance temporaire ne vaut jamais reçu.
const transferts=new Map();

export async function sauvegarderSilo3087(contexte,id,sauvegarder){
  if(!contexte?.silo)return sauvegarder();
  if(typeof id!=='string'||!/^save-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)||transferts.has(id))
    throw Error('Demande de sauvegarde du silo invalide. Gardez le brouillon.');
  const {owner,clientId,fileId,driveRevision}=contexte;
  transferts.set(id,{owner,clientId,fileId,driveRevision});
  try{return await sauvegarder();}
  finally{transferts.delete(id);}
}

export function uploadPrepare3087(copie,id){
  const c=transferts.get(id);
  if(!c)return 'pdf_'+crypto.randomUUID();
  if(copie.kind!=='prepared'||copie.removed||copie.reportEngineV2754||
     c.owner!==String(copie.email||'').trim().toLowerCase()||c.clientId!==copie.destination?.clientId||
     c.fileId!==copie.driveId||c.driveRevision!==copie.revision)
    throw Error('La copie du silo a changé. Gardez le brouillon et rouvrez le rapport.');
  return id;
}
