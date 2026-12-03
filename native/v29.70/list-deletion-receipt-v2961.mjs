import {sourceRevisions,sameSaveContext,matchesSources,confirmedFolder} from './list-receipt-v2955.mjs';

const revision=f=>f?.modifiedTime||f?.dateModification||f?.revision||'';
const name=f=>String(f?.nom||f?.name||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim().toLowerCase();
const complete=r=>!!r?.contenu&&(!r.source||String(r.source).toLowerCase()==='drive')&&
  Array.isArray(r.contenu.fichiers)&&Array.isArray(r.contenu.dossiers)&&
  ![r,r.contenu].some(x=>x.complete===false||x.charge===false||x.nextPageToken||x.partial||x.truncated||x.tronque||x.incomplete);
const sameIds=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&new Set(a).size===a.length&&a.every(id=>b.includes(id));
const confirmed=r=>r?.indexFormatVersion===2885&&r.pdf?.formatVersion===2885&&r.pdf.status==='confirmed'&&
  !r.pdf.errorCode&&Number.isSafeInteger(r.revision)&&r.revision>0&&r.pdf.revision===r.revision;

// Memory-only optimization for one acknowledged batch removing ALL managed sources.
// A restart, surviving source, partial batch or missing authority baseline uses the full scan.
export function deletionTicket2961(detail,baseline,{owner,epoch,name:clientName,now=Date.now()}={}){
  const ids=detail?.ids;
  if(detail?.owner!==owner||!owner||!detail.clientId||typeof detail.requestId!=='string'||!detail.requestId||!clientName||detail.pending!==true||
     !Array.isArray(ids)||!ids.length||ids.length>500||new Set(ids).size!==ids.length||ids.some(id=>typeof id!=='string'||!id)||
     detail.folderIds?.length||detail.descendantIds?.length||!confirmed(baseline)||!sameSaveContext({clientId:detail.clientId},baseline))return null;
  const before=sourceRevisions(baseline,detail.clientId),managed=baseline.managedReports;
  if(!before||!sameIds([...before.keys()],ids)||!sameIds(managed.map(row=>row.fileId),ids)||
     managed.some(row=>!row.reportId||!Number.isSafeInteger(row.revision)||row.revision<1))return null;
  if(!Number.isFinite(Date.parse(baseline.pdf.driveRevision)))return null;
  return {owner,epoch,start:now,clientId:detail.clientId,requestId:detail.requestId,ids:[...ids],name:clientName,
    listId:baseline.reportId,listFile:baseline.pdf.fileId,folder:baseline.destinationId,revision:baseline.revision,
    driveRevision:baseline.pdf.driveRevision,reports:managed.map(row=>({fileId:row.fileId,reportId:row.reportId,revision:row.revision})),settled:false};
}

export function settledDeletion2961(ticket,detail){
  return !!ticket&&detail?.owner===ticket.owner&&detail.clientId===ticket.clientId&&detail.requestId===ticket.requestId&&
    detail.ok===true&&detail.pending===false&&detail.engineDeletionV2754===true&&detail.restored!==true&&
    !detail.folderIds?.length&&!detail.requestedFolderIds?.length&&!detail.descendantIds?.length&&
    sameIds(detail.ids,ticket.ids)&&sameIds(detail.requestedIds,ticket.ids);
}

export function deletionReceipts2961(ticket,records){
  if(!Array.isArray(records))return null;
  const relevant=records.filter(r=>r.account===ticket.owner&&r.context?.clientId===ticket.clientId);
  if(relevant.some(r=>r.pending||r.blocked))return null;
  const receipts=[];
  for(const prior of ticket.reports){
    const matches=relevant.filter(r=>r.context?.fileId===prior.fileId||r.pdf?.fileId===prior.fileId);
    if(matches.length!==1)return null;
    const r=matches[0];
    if(r.context.reportId!==prior.reportId||r.context.fileId!==prior.fileId||r.pdf?.fileId&&r.pdf.fileId!==prior.fileId||
       r.deleted!==true||r.deleteAck!==true||r.pending!==false||r.blocked||typeof r.payload?.requestId!=='string'||!r.payload.requestId||
       !Number.isSafeInteger(r.serverRevision)||r.serverRevision!==prior.revision||r.context.baseRevision!==r.serverRevision)return null;
    receipts.push([prior.fileId,prior.reportId,r.payload.requestId,r.serverRevision]);
  }
  return receipts.sort((a,b)=>a[0].localeCompare(b[0]));
}

export function emptyDeletedList2961(ticket,result){
  return sameSaveContext(ticket,result)&&confirmed(result)&&result.revision>ticket.revision&&
    Date.parse(result.pdf.driveRevision)>Date.parse(ticket.driveRevision)&&sourceRevisions(result,ticket.clientId)?.size===0;
}

// All capabilities supplied here are reads. Reuse the save-observation contract:
// one exhaustive inventory, then the actual List folder and authority in parallel.
export async function confirmEmptyDeletion2961({ticket,initial,readRecords,readSnapshot,readFolder,readList,guard,measure=(_phase,run)=>run()}){
  guard();if(!ticket.settled||!emptyDeletedList2961(ticket,initial))return null;
  const receipts=deletionReceipts2961(ticket,await measure('deletion-receipts',readRecords));guard();
  if(!receipts)return null;
  const snapshot=await measure('source-inventory',readSnapshot);guard();
  if(!matchesSources(snapshot,initial,ticket)||snapshot.files.length!==0||revision(snapshot.list)!==initial.pdf.driveRevision)return null;
  const [folder,final]=await measure('destination-confirmation',()=>Promise.all([readFolder(),readList()]));guard();
  if(!emptyDeletedList2961(ticket,final)||!matchesSources(snapshot,final,ticket)||!confirmedFolder(folder,ticket,final)||
     final.revision!==initial.revision||final.pdf.driveRevision!==initial.pdf.driveRevision)return null;
  const after=deletionReceipts2961(ticket,await measure('deletion-receipts',readRecords));guard();
  if(!after||JSON.stringify(after)!==JSON.stringify(receipts))return null;
  return {result:final,snapshot};
}

// A read-only authority response does not prove that the Drive PDF still exists.
// Check its real parent and destination before deciding whether a repair is needed.
export function listRepairNeeded2961(result,rootReply,folderReply){
  if(!complete(rootReply)||rootReply.contenu.id!==result.clientId||!complete(folderReply)||folderReply.contenu.id!==result.destinationId)
    throw Object.assign(Error('Le dossier de la liste n’a pas été confirmé intégralement.'),{code:'ENGINE_LIST_INCOMPLETE'});
  const destination=rootReply.contenu.dossiers.find(f=>f.id===result.destinationId&&name(f)==='liste de balance');
  if(!destination)throw Object.assign(Error('Le dossier Liste de balance a été déplacé ou supprimé.'),{code:'LIST_FOLDER_CHANGED'});
  if(result.reconciliationRequired===true&&!result.externalImportPrepared)return true;
  const files=folderReply.contenu.fichiers.filter(f=>name(f)==='liste de balance.pdf');
  return files.length!==1||files[0].id!==result.pdf?.fileId||!['PDF','application/pdf'].includes(files[0].mimeType||files[0].type)||
    revision(files[0])!==result.pdf?.driveRevision;
}

// Bounded timings only: no client identifiers, file names, receipts or error payloads.
export function listPhaseTrace2961(clock=()=>Date.now()){
  const phases=new Set(['authority-read','authority-repair','empty-deletion','deletion-receipts','source-inventory','destination-confirmation','location-read','full-reconciliation','index-import']);
  const entries=[];
  return {snapshot:()=>entries.map(x=>({...x})),clear:()=>{entries.length=0;},
    async measure(phase,run){const start=clock();let outcome='ok';try{const result=await run();if(phase==='empty-deletion'&&result===null)outcome='fallback';return result;}catch(error){outcome='error';throw error;}
      finally{if(phases.has(phase)){entries.push({phase,durationMs:Math.max(0,clock()-start),outcome});if(entries.length>64)entries.shift();}}}};
}
