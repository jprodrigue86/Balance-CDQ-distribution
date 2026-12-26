// A navigation checkpoint is not a save receipt. Never enqueue or publish it.
import {journalDraftEventV3045} from './reader-draft-journal-v3045.mjs';
export function createReaderResumeV2767({storage=globalThis.localStorage,now=Date.now}={}){
 const prefix='cdq-reader-draft-v2767:';
 const identity=context=>context?.owner&&context?.sessionId&&context?.fileId?JSON.stringify([context.owner.toLowerCase(),context.sessionId,context.fileId]):'';
 // Le brouillon appartient au document, pas à la session : sa clé reste
 // stable d’un lancement à l’autre, pour survivre à une fermeture forcée.
 const stable=context=>context?.owner&&context?.fileId?JSON.stringify([context.owner.toLowerCase(),context.fileId]):'';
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
       if(v?.identity!==k.slice(prefix.length))continue;
       if(!best||(v.at||0)>(best.at||0)){best=v;bestKey=k;}
     }
     if(best){storage.setItem(prefix+skey,JSON.stringify({...best,identity:skey}));storage.removeItem(bestKey);
       // Lot G-2 : le marqueur de récupération suit le brouillon sous sa
       // nouvelle identité, sinon un brouillon déjà transféré réapparaît
       // dans les Tâches après la migration.
       const oldId=bestKey.slice(prefix.length),marker=storage.getItem('cdq-recovered:3013:'+oldId);
       if(marker!==null&&storage.getItem('cdq-recovered:3013:'+skey)===null){
         storage.setItem('cdq-recovered:3013:'+skey,marker);
         journalDraftEventV3045(storage,{owner:context.owner,cause:'migration-marqueur',identity:skey,
           fileId:context.fileId,clientId:best.context?.clientId,draftAt:best.at});
       }
     }
   }catch{}
 }
 function read(context){try{migrate(context);const key=identity(context);let v=key&&JSON.parse(storage.getItem(prefix+key)||'null');if(v?.identity===key)return v;const skey=stable(context);v=skey&&JSON.parse(storage.getItem(prefix+skey)||'null');return v?.identity===skey?v:null;}catch{return null;}}
 // Deux vues peuvent partager la même clé. Chaque vue conserve seulement
 // l'identité de la dernière saisie qu'elle a lue ou écrite elle-même.
 let observed=null;
 function revision(value){
   const trace=value?.interventionCDQ;
   if(!trace)return null;
   const transferred=storage.getItem('cdq-recovered:3013:'+value.identity)===String(value.at);
   return JSON.stringify([value.identity,trace.key,trace.localRevision,value.at,transferred]);
 }
 function currentStored(context){
   const key=stable(context);
   const raw=storage.getItem(prefix+key);
   const existing=raw===null?null:JSON.parse(raw);
   return (!existing||existing.identity===key)&&revision(existing)===(observed?.key===key?observed.token:null);
 }
 function current(context){
   migrate(context);
   return currentStored(context);
 }
 function remember(context,value){
   observed={key:stable(context),token:revision(value)};
 }
 return {
  read,current,
  write(context,{fields=null,dirty=false,viewport=null,interventionCDQ=null,clearDirty=false}={}){
   const key=stable(context);if(!key)return false;
   // Lot G-2 : write() ne migre plus en passant (currentStored, sans
   // migrate) — la migration retirée par current() détruisait la clé
   // d'origine avant la vérification de l'offre de reprise (recovery),
   // dont le transfert ne pouvait jamais aboutir. read()/restore()
   // continuent de migrer, comme avant.
   if(!currentStored(context))throw Error('La copie du bris de sceau a changé. Rouvrez le rapport avant de continuer.');
   let existing=null;try{existing=JSON.parse(storage.getItem(prefix+key)||'null');}catch{existing=null;}
   if(existing?.dirty&&!dirty&&!clearDirty&&!interventionCDQ&&!existing.interventionCDQ){
     // Lot G-2 : un point de contrôle propre (ouverture, défilement,
     // pagehide) ne doit pas éteindre un travail non enregistré. On ne
     // rafraîchit que le viewport; champs, dirty et at restent ceux du
     // brouillon conservé. Seul un enregistrement confirmé (clearDirty,
     // posé par le lecteur après le reçu) peut éteindre le brouillon.
     const kept={...existing,viewport:viewport??existing.viewport};
     storage.setItem(prefix+key,JSON.stringify(kept));
     remember(context,kept);
     storage.setItem(pointer(context),JSON.stringify({...context,at:kept.at}));return true;
   }
   if(existing?.dirty&&!dirty&&clearDirty)
     journalDraftEventV3045(storage,{owner:context.owner,cause:'enregistrement-confirme',identity:key,
       fileId:context.fileId,clientId:context.clientId,draftAt:existing.at});
   const value={identity:key,context:{...context},fields:dirty?fields:null,dirty:!!dirty,viewport,at:now(),...(interventionCDQ?{interventionCDQ}:{})};
   const bytes=JSON.stringify(value);if(bytes.length>1024*1024)throw Error('Le brouillon dépasse la taille locale autorisée. Enregistrez le rapport.');
   storage.setItem(prefix+key,bytes);
   remember(context,value);
   storage.setItem(pointer(context),JSON.stringify({...context,at:value.at}));return true;
  },
  restore(context){const saved=read(context);
   remember(context,saved);
   if(saved?.interventionCDQ&&storage.getItem('cdq-recovered:3013:'+saved.identity)===String(saved.at))return null;
   if(!saved)return null;
   if(saved.context.revision!==context.revision)return {...saved,conflict:true,fields:null};
   return saved;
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
