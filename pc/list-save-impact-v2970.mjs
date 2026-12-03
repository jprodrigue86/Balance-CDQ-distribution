import {equipmentEditSignatureV2746} from './balance-list-live-v2746.mjs';
import {nativeMetadata} from './historical-metadata-v2866.mjs';
import {legacyReportFieldNameV2819} from './report-field-aliases-v2819.mjs';

export function listDisplayFields2970(fields) {
  if (!fields || typeof fields !== 'object') return null;
  const values = {};
  for (const [name, field] of Object.entries(fields)) {
    const key = legacyReportFieldNameV2819(name);
    if (name === key || !Object.hasOwn(values, key)) values[key] = field?.value ?? field;
  }
  const signature = equipmentEditSignatureV2746(values);
  if (!signature) return null;
  const meta = nativeMetadata(fields);
  const [fabricant,modele,capacite,echelon,identification] = JSON.parse(signature);
  return {fabricant,modele,capacite,echelon,identification:identification||meta.identification||'',
    numeroSerie:meta.numeroSerie||'',type:meta.type||'',dateEtalonnage:meta.reportDate||'',
    prochaineDate:meta.nextDate||'',conformity:meta.conformity};
}

// Bind the comparison to the exact, previously confirmed Drive file being edited.
// Older drafts, partially synchronized saves and renamed files follow the ordinary path.
export function unchangedListBasis2970(previous, payload) {
  const pdf = previous?.pdf;
  if (!previous?.dataSaved || previous.pending || previous.blocked || previous.deleted ||
      previous.remoteDeletedV2784 || pdf?.status !== 'confirmed' || !pdf.driveRevision ||
      !payload.fileId || pdf.fileId !== payload.fileId || previous.context?.fileId !== payload.fileId ||
      previous.context.reportId !== payload.reportId || previous.context.clientId !== payload.clientId ||
      previous.context.destinationId !== payload.destinationId || previous.name !== payload.name ||
      !Number.isSafeInteger(pdf.revision) || pdf.revision < 1 || pdf.revision !== payload.baseRevision ||
      previous.serverRevision !== pdf.revision ||
      (payload.expectedDriveRevision && payload.expectedDriveRevision !== pdf.driveRevision)) return null;
  const before = listDisplayFields2970(previous.fields);
  if (before === null || JSON.stringify(before) !== JSON.stringify(listDisplayFields2970(payload.fields))) return null;
  return {fileId:pdf.fileId, driveRevision:pdf.driveRevision, reportRevision:pdf.revision, saveId:payload.requestId};
}

export function listContainsBasis2970(detail, entry, confirmedFormat) {
  if (!detail.saveId || entry?.clientId !== detail.clientId || entry.invalidated ||
      entry.externalImportPendingV2885 || entry.reconciliationRequired || !confirmedFormat(entry)) return null;
  let basis = detail.listBasis2970;
  const proof = detail.listImpactV2970;
  if (proof) {
    if (proof.version !== 2970 || proof.rowUnchanged !== true || proof.pdfUnchanged !== true ||
        proof.clientId !== detail.clientId || proof.reportId !== detail.reportId ||
        proof.revision !== detail.revision || proof.previousRevision + 1 !== proof.revision ||
        proof.fileId !== detail.pdf?.fileId || proof.driveRevision !== detail.pdf?.driveRevision ||
        proof.listReportId !== entry.reportId || proof.listFileId !== entry.pdf.fileId ||
        proof.listRevision !== entry.revision || proof.listDriveRevision !== entry.pdf.driveRevision) return null;
    basis = {fileId:proof.fileId, driveRevision:proof.previousDriveRevision, reportRevision:proof.previousRevision, saveId:detail.saveId};
  }
  return basis?.fileId && basis.driveRevision && basis.saveId === detail.saveId &&
    new Map(entry.managed || []).get(basis.fileId) === basis.driveRevision ? basis : null;
}
