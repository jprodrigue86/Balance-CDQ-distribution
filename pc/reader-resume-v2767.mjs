// A navigation checkpoint is not a save receipt. Never enqueue or publish it.
import {journalDraftEventV3045} from './reader-draft-journal-v3045.mjs';
const prefix='cdq-reader-draft-v2767:';
const identity=c=>c?.owner&&c?.sessionId&&c?.fileId?JSON.stringify([c.owner.toLowerCase(),c.sessionId,c.fileId]):'';
const stable=c=>c?.owner&&c?.fileId?JSON.stringify([c.owner.toLowerCase(),c.fileId]):'';
const sameDocument=(v,c)=>v?.owner===c.owner&&v.fileId===c.fileId&&
 !!v.localCopy===!!c.localCopy&&String(v.clientId)===String(c.clientId);

// La clé stable est commune à l’hôte et au lecteur. L’index garde la session
// d’écriture et la révision, même quand le lecteur suivant a changé de session.
// Une copie plus récente ne peut pas être contournée par une ancienne clé.
export function indexedDraftV2767(ref,storage=globalThis.localStorage){
 const legacy=identity(ref);
 if(!legacy||!ref.revision)return null;
 for(const key of [stable(ref),legacy]){
   const raw=storage.getItem(prefix+key);
   if(raw===null)continue;
   const value=JSON.parse(raw);
   if(value?.identity!==key||!value.dirty||!sameDocument(value.context,ref)||
      value.context.sessionId!==ref.sessionId||value.context.revision!==ref.revision||
      storage.getItem('cdq-recovered:3013:'+key)===String(value.at))return null;
   return value;
 }
 return null;
}
export function createReaderResumeV2767({storage=globalThis.localStorage,now=Date.now}={}){
 const imported=new Map();
 const pointer=context=>'cdq-reader-pointer-v2767:'+JSON.stringify([context.owner.toLowerCase(),context.sessionId]);
 function migrate(context){
   const skey=stable(context);if(!skey)return;
   try{
     if(storage.getItem(prefix+skey)!==null)return;
     let best=null,bestKey='';
     for(let i=0;i<storage.length;i++){
       const k=storage.key(i);if(!k||!k.startsWith(prefix))continue;
       let parts;try{parts=JSON.parse(k.slice(prefix.length));}catch{continue;}
       if(!Array.isArray(parts)||parts.length!==3||parts[0]!==context.owner.toLowerCase()||parts[2]!==context.fileId)continue;
       let v;try{v=JSON.parse(storage.getItem(k)||'null');}catch{continue;}
       if(v?.identity!==k.slice(prefix.length)||!sameDocument(v.context,context)||
          v.context.sessionId!==parts[1]||!v.context.revision)continue;
       const compatible=v.context.revision===context.revision;
       const priorCompatible=best?.context.revision===context.revision;
       if(!best||(compatible&&!priorCompatible)||(compatible===priorCompatible&&(v.at||0)>(best.at||0))){
         best=v;bestKey=k;
       }
     }
     // Garder une révision incompatible sous sa clé d’origine. Le lecteur
     // signale le conflit sans déplacer la copie ni rétablir ses champs.
     if(best&&best.context.revision!==context.revision)return best;
     if(best&&storage.getItem(prefix+skey)===null){
       storage.setItem(prefix+skey,JSON.stringify({...best,identity:skey}));
       // Lot G-2 : le marqueur de récupération suit le brouillon sous sa
       // nouvelle identité, sinon un brouillon déjà transféré réapparaît
       // dans les Tâches après la migration.
       const oldId=bestKey.slice(prefix.length),marker=storage.getItem('cdq-recovered:3013:'+oldId);
       if(marker!==null&&storage.getItem('cdq-recovered:3013:'+skey)===null){
         storage.setItem('cdq-recovered:3013:'+skey,marker);
         journalDraftEventV3045(storage,{owner:context.owner,cause:'migration-marqueur',identity:skey,
           fileId:context.fileId,clientId:best.context?.clientId,draftAt:best.at});
       }
       if(storage.getItem(bestKey)===JSON.stringify(best))storage.removeItem(bestKey);
     }
   }catch{}
 }
 function read(context){
   try{
     const incompatible=migrate(context);
     if(incompatible)return incompatible;
     const key=stable(context);
     if(!key)return null;
     const raw=storage.getItem(prefix+key);
     const id=raw===null?identity(context):key;
     const value=JSON.parse(raw??storage.getItem(prefix+id)??'null');
     if(value?.identity!==id||!sameDocument(value.context,context))return null;
     if(id!==key&&value.context.sessionId!==context.sessionId)return null;
     return value;
   }catch{return null;}
 }
 // Deux vues peuvent partager la même clé. Chaque vue conserve seulement
 // l'identité de la dernière saisie qu'elle a lue ou écrite elle-même.
 let observed=null;
 function revision(value){
   const trace=value?.interventionCDQ;
   if(!trace)return null;
   const transferred=storage.getItem('cdq-recovered:3013:'+value.identity)===String(value.at);
   return JSON.stringify([stable(value.context),trace.key,trace.localRevision,value.at,transferred]);
 }
 function currentStored(context){
   const key=stable(context);
   const raw=storage.getItem(prefix+key);
   const existing=raw===null?null:JSON.parse(raw);
   return (!existing||existing.identity===key&&sameDocument(existing.context,context))&&revision(existing)===(observed?.key===key?observed.token:null);
 }
 function current(context){
   migrate(context);
   return currentStored(context);
 }
 function remember(context,value){
   observed={key:stable(context),token:revision(value),raw:value?JSON.stringify(value):null};
 }
 return {
  read,current,
  write(context,{fields=null,dirty=false,viewport=null,interventionCDQ=null,clearDirty=false,edit3088=false}={}){
   const key=stable(context);if(!key)return false;
   // Lot G-2 : write() ne migre plus en passant (currentStored, sans
   // migrate). read()/restore() continuent de migrer, comme avant.
   if(!currentStored(context))throw Error('La copie du bris de sceau a changé. Rouvrez le rapport avant de continuer.');
   let existing=null;try{existing=JSON.parse(storage.getItem(prefix+key)||'null');}catch{existing=null;}
   // Une frappe effacée ou Annuler peut revenir à la valeur initiale. Le
   // dernier cliché doit être exactement celui créé ici, pour cette révision.
   const ownEdit=observed?.edit3088&&observed.key===key&&existing?.dirty&&
     existing.context.sessionId===context.sessionId&&existing.context.revision===context.revision&&
     observed.raw===storage.getItem(prefix+key);
   const reverted=edit3088===true&&ownEdit&&!dirty&&!clearDirty&&!interventionCDQ&&
     !existing.interventionCDQ&&!existing.imported&&fields&&journalDraftEventV3045(storage,{
      owner:context.owner,cause:'retour-valeur-initiale',identity:key,fileId:context.fileId,
      clientId:context.clientId,draftAt:existing.at});
   if(existing?.dirty&&!dirty&&!clearDirty&&!reverted&&!interventionCDQ&&!existing.interventionCDQ){
     // Lot G-2 : un point de contrôle propre (ouverture, défilement,
     // pagehide) ne doit pas éteindre un travail non enregistré. On ne
     // rafraîchit que le viewport; champs, dirty et at restent ceux du
     // brouillon conservé. Une réversion explicite est traitée ci-dessus.
     const kept={...existing,viewport:viewport??existing.viewport};
     storage.setItem(prefix+key,JSON.stringify(kept));
     remember(context,kept);observed.edit3088=!!ownEdit;
     storage.setItem(pointer(context),JSON.stringify({...context,at:kept.at}));return true;
   }
   if(existing?.dirty&&!dirty&&clearDirty)
     journalDraftEventV3045(storage,{owner:context.owner,cause:'enregistrement-confirme',identity:key,
       fileId:context.fileId,clientId:context.clientId,draftAt:existing.at});
   const value={identity:key,context:{...context},fields:dirty?fields:null,dirty:!!dirty,viewport,at:now(),...(interventionCDQ?{interventionCDQ}:{})};
   const bytes=JSON.stringify(value);if(bytes.length>1024*1024)throw Error('Le brouillon dépasse la taille locale autorisée. Enregistrez le rapport.');
   storage.setItem(prefix+key,bytes);
   remember(context,value);observed.edit3088=!!(dirty&&!interventionCDQ&&(edit3088===true||ownEdit));
   storage.setItem(pointer(context),JSON.stringify({...context,at:value.at}));
   const previous=imported.get(identity(context));
   if(previous&&value.dirty){
     try{storage.setItem('cdq-recovered:3013:'+previous.identity,String(previous.at));imported.delete(identity(context));
       journalDraftEventV3045(storage,{owner:context.owner,cause:'transfert-reprise',identity:previous.identity,
         fileId:context.fileId,clientId:context.clientId,draftAt:previous.at});}catch{}
   }
   return true;
  },
  restore(context){
   const saved=read(context);
   remember(context,saved);
   if(saved?.interventionCDQ&&storage.getItem('cdq-recovered:3013:'+saved.identity)===String(saved.at))return null;

   const conflict=()=>({conflict:true,fields:null});
   if(saved?.dirty)return saved.context.revision===context.revision?saved:conflict();
   // Reprise à la demande. On ne réécrit ni l'original ni la file d'envoi.
   // Le stockage de session est partagé avec le sélecteur de ce seul onglet.
   const id=identity(context);
   if(id&&context.clientId&&context.revision){
    try{
     const key='cdq-recover-draft:3013:'+id,request=JSON.parse(globalThis.sessionStorage?.getItem(key)||'null');
     if(request){
      globalThis.sessionStorage.removeItem(key);
      if(request.expires>now()&&request.expires<=now()+120000&&request.previous&&
         request.previous!==context.sessionId&&String(request.clientId)===String(context.clientId)){
       // La demande explicite vise une copie historique précise. Une
       // copie stable en attente aurait été reprise avant cette branche.
       const previousId=identity({...context,sessionId:request.previous});
       const origin=JSON.parse(storage.getItem(prefix+previousId)||'null');
       if(!origin?.dirty||origin.identity!==previousId||!origin.fields||origin.at!==request.at||!sameDocument(origin.context,context)||
          origin.context.sessionId!==request.previous||origin.context.revision!==context.revision||
          context.revision==='["",null,""]')return conflict();
       if(storage.getItem('cdq-recovered:3013:'+origin.identity)===String(origin.at))return saved||null;
       imported.set(id,{identity:origin.identity,at:origin.at});
       return {...origin,identity:id,context:{...context}};
      }
     }
    }catch{}
   }
   if(!saved)return null;
   return saved.context.revision===context.revision?saved:conflict();
  },
  // Arm only from the explicit discard button. Recheck the precise snapshot
  // after the host has acknowledged. A normal close, a crash or a late reply
  // must never erase a recovery point or cancel a queued save.
  prepareDiscard(context){
   const key=stable(context),slot=prefix+key,raw=storage.getItem(slot);
   const stale=()=>Error('La copie locale a changé. Le brouillon est conservé. Rouvrez le rapport.');
   if(!key||!context.sessionId||!context.clientId||!context.revision||
      observed?.key!==key||observed.raw!==raw||!currentStored(context))throw stale();
   const draft=raw===null?null:JSON.parse(raw);
   if(draft&&(draft.context.revision!==context.revision||draft.imported||draft.interventionCDQ||
      !Number.isSafeInteger(draft.at)||storage.getItem('cdq-recovered:3013:'+key)===String(draft.at)))throw stale();
   const check=()=>{
     if(storage.getItem(slot)!==raw||!currentStored(context)||observed?.raw!==raw||
        (draft&&storage.getItem('cdq-recovered:3013:'+key)===String(draft.at)))throw stale();
   };
   return ()=>{
     check();
     if(!draft)return;
     if(draft.dirty&&!journalDraftEventV3045(storage,{owner:context.owner,cause:'abandon-explicite',
       identity:key,fileId:context.fileId,clientId:context.clientId,draftAt:draft.at}))
       throw Error('Le journal local est indisponible. Le brouillon est conservé.');
     check();
     storage.removeItem(slot);
     if(storage.getItem(slot)!==null)throw stale();
     observed=null;
     try{
       const ptr=pointer(draft.context),p=JSON.parse(storage.getItem(ptr)||'null');
       if(sameDocument(p,draft.context)&&p.sessionId===draft.context.sessionId&&
          p.revision===draft.context.revision&&p.at===draft.at)storage.removeItem(ptr);
     }catch{}
   };
  },
  close(context){
   const key=stable(context);
   try{
     if(!key||!current(context))return false;
     let existing=null;try{existing=JSON.parse(storage.getItem(prefix+key)||'null');}catch{existing=null;}
     if(existing?.dirty){
       // Lot G-2 : fermer le lecteur sans enregistrement confirmé ne
       // supprime plus un brouillon non enregistré — c'était la perte
       // silencieuse derrière les tâches « Brouillon de rapport » qui
       // disparaissaient. Le brouillon reste listé et rouvrable; la
       // fermeture est journalisée. Seul un brouillon propre (déjà
       // éteint par un enregistrement confirmé) est retiré ici.
       journalDraftEventV3045(storage,{owner:context.owner,cause:'fermeture-lecteur',identity:key,
         fileId:context.fileId,clientId:context.clientId,draftAt:existing.at});
       try{const p=JSON.parse(storage.getItem(pointer(context))||'null');if(p?.fileId===context.fileId)storage.removeItem(pointer(context));}catch{}
       return false;
     }
     storage.removeItem(prefix+key);observed=null;
   }catch{return false}
   try{const p=JSON.parse(storage.getItem(pointer(context))||'null');if(p?.fileId===context.fileId)storage.removeItem(pointer(context));}catch{}
  },
  pointer(context){try{const p=JSON.parse(storage.getItem(pointer(context))||'null');return p?.owner===context.owner&&p.sessionId===context.sessionId?p:null;}catch{return null;}}
 };
}
