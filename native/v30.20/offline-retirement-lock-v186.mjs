const writerName=owner=>'cdq-offline-writes-v186|'+owner;
const readerName=id=>'cdq-offline-reader-v186|'+id;

export function withRetirementWrite(email,write){
  return globalThis.navigator?.locks&&email?navigator.locks.request(writerName(email),{mode:'shared'},write):write();
}
// A shared lock survives backgrounding but is released when the browser destroys the editor.
export async function acquireRetirementReader(data){
  if(data.readOnly||!navigator.locks)return ()=>{};
  const ids=[...new Set([data.fileId,data.reportEngineV2754?.fileId,data.resumeContextV2767?.fileId].filter(Boolean))].sort();
  let release,acquired,failed;
  const finish=new Promise(resolve=>{release=resolve;});
  const ready=new Promise((resolve,reject)=>{acquired=resolve;failed=reject;});
  const next=i=>i===ids.length?(acquired(),finish):navigator.locks.request(readerName(ids[i]),{mode:'shared'},()=>next(i+1));
  next(0).catch(failed);await ready;return ()=>{release();try{localStorage.setItem('cdq-offline-retirement-event-v186',JSON.stringify({wake:Date.now()}));}catch{}};
}
export function withRetirementLocks(email,ids,commit){
  if(!navigator.locks)throw Error('Cet appareil ne peut pas vérifier les fenêtres ouvertes. Les copies sont conservées.');
  const names=[writerName(email),...[...new Set(ids)].sort().map(readerName)];
  const next=i=>i===names.length?commit():navigator.locks.request(names[i],{mode:'exclusive',ifAvailable:true},lock=>{
    if(!lock)throw Error('Un rapport est ouvert ou une sauvegarde est en cours. Les copies sont conservées.');
    return next(i+1);
  });
  return next(0);
}
