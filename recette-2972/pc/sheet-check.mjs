import {balanceSheetSignatureV2788} from './balance-sheet-summary-v2788.mjs';
import {readHistoricalSheet,validHistoricalMetadata} from './historical-metadata-v2866.mjs';
import {balanceEngineConfirmedReadV2874} from './balance-list-index-v2751.mjs';

// Only a revision change to an existing named Sheet can use this check.
export function changedSheets(previous,current){
 if(!previous||!current)return null;
 let before,after;
 try{before=JSON.parse(previous);after=JSON.parse(current);}catch{return null;}
 if(!Array.isArray(before)||!Array.isArray(after)||before.length!==after.length)return null;
 const changed=[];
 for(let i=0;i<after.length;i++){
  const old=before[i],next=after[i];
  if(JSON.stringify(old)===JSON.stringify(next))continue;
  if(old.length!==7||next.length!==7||!old[6]||old[6]!==next[6]||old[0]!==next[0]||old[1]!=='GOOGLE_SHEETS'||next[1]!==old[1]||
     !next[5]||old[5]!==next[5]||!old[2]||!next[2]||old[2]===next[2])return null;
  changed.push({id:next[0],before:old[2],after:next[2]});
 }
 return changed;
}

export async function compareSheets(changes,cache,clientId,read,valid){
 if(!cache||cache.clientId!==String(clientId)||!Array.isArray(cache.entries))return null;
 const revisions=new Map();
 for(const item of changes){
  const old=balanceEngineConfirmedReadV2874(cache,{id:item.id,revision:item.before},clientId);
  if(!old||typeof old.metadata?.numeroSerie!=='string'||!valid())return null;
  const identification=JSON.parse(old.signature)[4];
  const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’']/g,' ').replace(/\s+/g,' ').trim().toLowerCase();
  if(identification&&cache.entries.some(other=>other.id!==item.id&&norm(JSON.parse(other.signature)?.[4])===norm(identification)))return null;
  const report=await read(item.id,clientId,item.after);
  if(!valid())return null;
  const sig=balanceSheetSignatureV2788(report,{id:item.id,revision:item.after},{clientId});
  const metadata=readHistoricalSheet(report);
  if(sig!==old.signature||!validHistoricalMetadata(metadata)||
     ['numeroSerie','type','reportDate','nextDate','conformity'].some(field=>metadata[field]!==old.metadata[field]))return null;
  revisions.set(item.id,item.after);
 }
 return {...cache,entries:cache.entries.map(row=>revisions.has(row.id)?{...row,revision:revisions.get(row.id)}:row)};
}
