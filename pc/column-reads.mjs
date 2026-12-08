import {columnValues,hasIndicatorRead} from './sheet-columns.mjs';

// Read-through only for an actual, visible report row. No client-wide scan,
// persisted job or write. The host checks membership and permission at the RPC.
export function createColumnReads({scope,visible,known,read,repaint,now=Date.now}) {
  const mem=new Map(),inflight=new Map();let generation=0,previous='',active=0;
  function clear(){generation++;mem.clear();inflight.clear();}
  function current(){const s=scope()||{},id=s.owner&&s.client?JSON.stringify([s.owner,s.client,s.epoch]):'';
    if(id!==previous){clear();previous=id;}return {...s,id};}
  const stamp=f=>JSON.stringify([f.id,f.modifiedTime||f.dateModification||f.revision,f.version||'',f.sha256Checksum||f.md5Checksum||'']);
  function lookup(file,client){
    const s=current(); if(!s.id||client!==s.client||!file?.id||String(file.id).startsWith('cdq-local-')||file._cdqPendingSaveV2660||!(file.modifiedTime||file.dateModification||file.revision))return null;
    const r=known(file,client),base=columnValues(r?.metadata,r?.signature);
    if(hasIndicatorRead(r?.metadata)&&(r.metadata.indicatorMake||r.metadata.indicatorModel))return base;
    const key=stamp(file),hit=mem.get(key);if(hit&&hit.until>now())return hit.values||base;
    if(active>=2||inflight.has(key)||!visible(file,s))return base;
    const gen=generation,valid=()=>current().id===s.id&&gen===generation&&stamp(file)===key;
    const guard=()=>{if(!valid())throw Error('Lecture de colonne périmée.');};
    const token={};active++;inflight.set(key,token);
    Promise.resolve().then(()=>{guard();return read(file,client,s.owner,guard);}).then(v=>{
      guard();if(!hasIndicatorRead(v?.metadata))throw Error('En-tête non confirmé.');
      mem.set(key,{values:columnValues(v.metadata,v.signature),until:Infinity});
    }).catch(()=>{if(valid())mem.set(key,{until:now()+60000});}).finally(()=>{
      active--;if(inflight.get(key)===token)inflight.delete(key);
      while(mem.size>512)mem.delete(mem.keys().next().value);
      // Re-evaluate visible rows even when the completed request was stale.
      repaint();
    });
    return base;
  }
  return {lookup,clear};
}
