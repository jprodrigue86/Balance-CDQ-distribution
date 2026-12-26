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
