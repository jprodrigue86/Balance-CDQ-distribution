// Legacy index entries and managed reports together describe the rows used by the publisher.
export function sourceRevisions(result,clientId,forSave=false) {
  if(result?.clientId!==clientId||result.baselineComplete!==true||
     !Array.isArray(result.sources)||!Array.isArray(result.managedReports))return null;
  const revisions=new Map(),managed=new Set();
  for(const source of result.sources){
    if(!source.id||!source.revision||revisions.has(source.id))return null;
    revisions.set(source.id,source.revision);
  }
  for(const row of result.managedReports){
    const pdf=row.pdf;
    if(row.clientId!==clientId||row.deletionPending||!pdf?.fileId||!pdf.driveRevision||
       pdf.fileId!==row.fileId||managed.has(pdf.fileId))return null;
    // Le moteur peut prouver les sept colonnes d'une ancienne ligne sans
    // confirmer le nouveau PDF voisin. Jamais pour un retrait ou le PDF visé.
    const proof=row.listSource3092;
    const voisin=forSave&&pdf.status==='conflict'&&proof&&proof.reportId===row.reportId&&
       proof.fileId===row.fileId&&Number.isSafeInteger(pdf.revision)&&pdf.revision>0&&
       proof.revision===pdf.revision&&row.revision===pdf.revision+1&&proof.driveRevision===pdf.driveRevision;
    if(!voisin&&(pdf.status!=='confirmed'||pdf.revision!==row.revision))return null;
    managed.add(pdf.fileId);revisions.set(pdf.fileId,pdf.driveRevision);
  }
  return revisions;
}
export function sameSaveContext(t,r){
 return r?.ok===true&&r.kind==='list'&&r.baselineComplete===true&&r.clientId===t.clientId&&
    !!r.reportId&&(!t.listId||r.reportId===t.listId)&&!!r.destinationId&&(!t.folder||r.destinationId===t.folder)&&
    !!r.pdf?.fileId&&(!t.listFile||r.pdf.fileId===t.listFile)&&!r.reconciliationRequired&&!r.externalImportPrepared;
}
export function matchesReceipt(t,r){
 if(!sameSaveContext(t,r)||r.pdf.errorCode||r.pdf.status!=='confirmed'||r.pdf.revision!==r.revision||
    !Number.isSafeInteger(r.revision)||!(Date.parse(r.pdf.driveRevision)>Date.parse(t.fileRevision)))return false;
 const actual=sourceRevisions(r,t.clientId,true);
 if(!actual||actual.get(t.file)!==t.fileRevision||!r.managedReports.some(row=>row.reportId===t.report&&
       row.fileId===t.file&&row.revision===t.reportRevision&&row.pdf?.status==='confirmed'&&
       row.pdf.revision===t.reportRevision))return false;
 // A known baseline must match all files except the one just saved. With a cold
 // session the subsequent exhaustive Drive comparison and published revision are required.
 if(!t.prior)return true;
 const previous=t.prior;
 if(previous.listId!==r.reportId||previous.listFile!==r.pdf.fileId||previous.folder!==r.destinationId||
    previous.revision+1!==r.revision)return false;
 const expected=new Map(previous.before);expected.set(t.file,t.fileRevision);
 return expected.size===actual.size&&[...expected].every(([id,rev])=>actual.get(id)===rev);
}
export function matchesSources(snapshot,result,ticket){
 const expected=sourceRevisions(result,ticket.clientId,!!ticket.report&&!!ticket.reportRevision);
 if(!expected||!snapshot||!ticket.name||snapshot.name!==ticket.name||snapshot.listFolderId!==ticket.folder||
    snapshot.list?.id!==ticket.listFile||!Array.isArray(snapshot.files))return false;
 return snapshot.files.length===expected.size&&new Set(snapshot.files.map(f=>f.id)).size===expected.size&&
    snapshot.files.every(f=>expected.has(f.id)&&expected.get(f.id)===(f.modifiedTime||f.dateModification||f.revision));
}
export function confirmedFolder(reply,ticket,r){
 const folder=reply?.contenu;
 if(reply?.source&&String(reply.source).toLowerCase()!=='drive'||folder?.id!==ticket.folder||
    !Array.isArray(folder.fichiers)||!Array.isArray(folder.dossiers)||[reply,folder].some(x=>
    x.complete===false||x.charge===false||x.nextPageToken||x.partial||x.truncated||x.tronque||x.incomplete))return false;
 const files=folder.fichiers.filter(f=>String(f.nom||f.name).trim().toLowerCase()==='liste de balance.pdf');
 return files.length===1&&files[0].id===ticket.listFile&&['PDF','application/pdf'].includes(files[0].mimeType||files[0].type)&&
    (files[0].modifiedTime||files[0].dateModification||files[0].revision)===r.pdf.driveRevision;
}
