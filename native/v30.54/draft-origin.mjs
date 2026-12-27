// Captured by the opener, never by the rendering iframe. The display name,
// the company currently painted behind the reader and the upload title are not IDs.
export const draftKey = c => c?.id && c.email && c.destination?.clientId && c.destination.folderId && c.modeleId && c.templateId ? JSON.stringify([c.email,c.destination.clientId,c.destination.folderId,c.id,c.modeleId,c.templateId,c.reportEngineV2754?.reportId??null]) : null;
export function exactDiscard(opened,latest,ctx,isPristine){
  if(!opened||!ctx.current||!latest||draftKey(latest)!==opened||latest.email!==ctx.owner)throw Error('Le brouillon ou son propriétaire a changé. Rouvrez le rapport.');
  if(latest.removed){if(latest.retirementReason==='discarded-draft')return false;throw Error('La copie a changé.');}
  if(ctx.inflight||ctx.sent||!isPristine(latest))return false; // only discard in-memory edits
  if(latest.driveId||latest.filledDriveId||latest.readerRequestId||latest.reportPayloadV2754||latest.reportSnapshotV2754||latest.draftKeyV2816||latest.lineageReceiptV2816||latest.parentRequestsV2816?.length||latest.engineDeletionV2754||latest.cancelledDriveId||latest.taskCancellationV2933||latest.taskResumptionV2933)return false;
  return true;
}
