import {legacyReportFieldNameV2819} from './report-field-aliases-v2819.mjs';
// A partially loaded folder can prove presence. Its omissions cannot prove deletion.
export function visibleRevisions(fingerprint) {
  if (!fingerprint) return [];
  try { return JSON.parse(fingerprint).filter(row => ['PDF', 'GOOGLE_SHEETS'].includes(row[1]) && row[2]); }
  catch { return []; }
}
export function changedSources(current, baseline, seen, managed) {
  return visibleRevisions(current).filter(([id, type, revision, , , name]) => {
    const prior = seen.get(id) || baseline.get(id);
    if (prior && prior.name === name && (prior.revision === revision ||
        (Date.parse(prior.revision) > Date.parse(revision)))) return false;
    return !(type === 'PDF' && managed.get(id) === revision && (!prior || prior.name === name));
  });
}
export function sameEquipment(a, b) {
  if (!a || !b || a.signature !== b.signature || a.name !== b.name) return false;
  if (a.signature === 'null') return true;
  return a.metadata && b.metadata && ['numeroSerie','type','reportDate','nextDate','conformity']
    .every(field => (a.metadata[field] ?? '') === (b.metadata[field] ?? ''));
}
export function fieldsRecord(detail, makeSignature, metadataOf) {
  if (!detail.fields) return null;
  const values = {};
  for (const [name, field] of Object.entries(detail.fields)) {
    const key = legacyReportFieldNameV2819(name);
    if (!Object.hasOwn(values,key) || key === name) values[key] = field?.value ?? field;
  }
  const signature = makeSignature(values);
  if (!signature) return null;
  const metadata = metadataOf(detail.fields);
  const parts = JSON.parse(signature);
  parts[5] = metadata.conformity;
  return {name:detail.name || detail.nom || '', signature:JSON.stringify(parts), metadata};
}
