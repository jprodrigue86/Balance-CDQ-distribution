// A navigation checkpoint is not a save receipt. Never enqueue or publish it.
export function createReaderResumeV2767({storage=globalThis.localStorage,now=Date.now}={}){
 const prefix='cdq-reader-draft-v2767:',imported=new Map();
 const identity=context=>context?.owner&&context?.sessionId&&context?.fileId?JSON.stringify([context.owner.toLowerCase(),context.sessionId,context.fileId]):'';
 const pointer=context=>'cdq-reader-pointer-v2767:'+JSON.stringify([context.owner.toLowerCase(),context.sessionId]);
 function read(context){try{const key=identity(context),v=key&&JSON.parse(storage.getItem(prefix+key)||'null');return v?.identity===key?v:null;}catch{return null;}}
 return {
  read,
  write(context,{fields=null,dirty=false,viewport=null,interventionCDQ=null}={}){
   const key=identity(context);if(!key)return false;
   const value={identity:key,context:{...context},fields:dirty?fields:null,dirty:!!dirty,viewport,at:now(),...(interventionCDQ?{interventionCDQ}:{})};
   const bytes=JSON.stringify(value);if(bytes.length>1024*1024)throw Error('Le brouillon dépasse la taille locale autorisée. Enregistrez le rapport.');
   storage.setItem(prefix+key,bytes);storage.setItem(pointer(context),JSON.stringify({...context,at:value.at}));
   const previous=imported.get(key);
   if(previous&&value.dirty){
     try{storage.setItem('cdq-recovered:3013:'+previous.identity,String(previous.at));imported.delete(key);}catch{}
   }
   return true;
  },
  restore(context){
   const saved=read(context);
   const sameFile=v=>v?.owner===context.owner&&v.fileId===context.fileId&&
    !!v.localCopy===!!context.localCopy&&String(v.clientId)===String(context.clientId);
   if(saved&&!sameFile(saved.context))return null;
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
       const origin=read({...context,sessionId:request.previous});
       if(!origin?.dirty||!origin.fields||origin.at!==request.at||!sameFile(origin.context)||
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
  close(context){const key=identity(context);if(!key)return;storage.removeItem(prefix+key);
   try{const p=JSON.parse(storage.getItem(pointer(context))||'null');if(p?.fileId===context.fileId)storage.removeItem(pointer(context));}catch{}
  },
  pointer(context){try{const p=JSON.parse(storage.getItem(pointer(context))||'null');return p?.owner===context.owner&&p.sessionId===context.sessionId?p:null;}catch{return null;}}
 };
}
