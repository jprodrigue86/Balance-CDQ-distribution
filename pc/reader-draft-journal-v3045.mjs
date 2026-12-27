// Lot G-2 (30.45) — journal local des sorties de brouillon du lecteur.
// Règle : aucune ligne de brouillon ne quitte les Tâches sans trace ni cause
// journalisée. Chaque événement nomme la cause, l'identité du brouillon, le
// fichier et le client. Le journal vit dans le stockage local du compte,
// plafonné aux 100 derniers événements; il ne contient aucun champ du
// rapport, seulement la provenance de la sortie.
const keyFor=owner=>'cdq-reader-draft-journal-v3045:'+String(owner||'').trim().toLowerCase();
export function journalDraftEventV3045(storage,{owner,cause,identity='',fileId='',clientId='',draftAt=0}={}){
  try{
    const key=keyFor(owner);if(!storage||!owner||!cause)return false;
    let lines=[];try{lines=JSON.parse(storage.getItem(key)||'[]');}catch{lines=[];}
    if(!Array.isArray(lines))lines=[];
    lines.push({at:Date.now(),cause:String(cause),identity:String(identity||''),
      fileId:String(fileId||''),clientId:String(clientId||''),draftAt:Number(draftAt||0)||0});
    if(lines.length>100)lines=lines.slice(-100);
    storage.setItem(key,JSON.stringify(lines));return true;
  }catch{return false;}
}
export function readDraftJournalV3045(storage,owner){
  try{const lines=JSON.parse(storage?.getItem(keyFor(owner))||'[]');return Array.isArray(lines)?lines:[];}catch{return [];}
}

// L’action des Tâches vise un seul point de reprise. Le cliché exact reste
// dans la carte en mémoire, jamais dans le DOM, la file ou le journal.
export async function discardReaderDraft({storage,task,snapshot,guard,confirm,label}){
  const {owner,fileId,clientId,createdAt}=task;
  const changed=()=>Error('Le brouillon a changé. Vérifiez la liste avant de réessayer.');
  const {key,raw}=snapshot;
  const draft=JSON.parse(raw),c=draft?.context,id=draft?.identity;
  if(task.source!=='reader-draft'||!owner||!clientId||!fileId||
     c?.owner!==owner||String(c.clientId)!==String(clientId)||c.fileId!==fileId||
     !c.sessionId||!c.revision||!Number.isSafeInteger(createdAt)||draft.at!==createdAt||
     draft.dirty!==true||draft.imported||key!=='cdq-reader-draft-v2767:'+id||
     ![JSON.stringify([owner,fileId]),JSON.stringify([owner,c.sessionId,fileId])].includes(id))throw changed();
  if(draft.interventionCDQ)throw Error('Ce brouillon contient un suivi de bris de sceau. Rouvrez le rapport pour le terminer.');
  function check(){
    guard();
    if(storage.getItem(key)!==raw||storage.getItem('cdq-recovered:3013:'+id)===String(createdAt))throw changed();
  }
  check();
  if(!await confirm('Supprimer ce brouillon local ?',label+'. Les modifications non enregistrées sur cet appareil seront perdues. Le PDF et les envois en attente seront conservés.','Supprimer le brouillon'))return false;
  const {withRetirementLocks}=await import('./offline-retirement-lock-v186.mjs');
  return withRetirementLocks(owner,[fileId],async()=>{
    check();
    // Garder la trace de la demande même si le stockage refuse le retrait.
    if(!journalDraftEventV3045(storage,{owner,cause:'suppression-demandee',identity:id,fileId,clientId,draftAt:createdAt}))
      throw Error('Journal local indisponible. Le brouillon est conservé.');
    check();
    storage.removeItem(key);
    if(storage.getItem(key)!==null)throw changed();
    // Un autre rapport peut être le dernier ouvert dans la même session.
    const pointer='cdq-reader-pointer-v2767:'+JSON.stringify([owner,c.sessionId]);
    try{
      const p=JSON.parse(storage.getItem(pointer)||'null');
      if(p?.owner===owner&&p.sessionId===c.sessionId&&p.fileId===fileId&&p.clientId===c.clientId&&
         p.revision===c.revision&&!!p.localCopy===!!c.localCopy&&p.at===createdAt)storage.removeItem(pointer);
    }catch{}
    return true;
  });
}
