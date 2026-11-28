export const referenceLabels = [
  ['5 kg à 1 g', 'BCDQ1882020'],
  ['20 kg', 'C1 à C50'],
  ['500 kg', 'B1 à B20']
];
export const masterReferences = [
  ['M26-0144', '2026-06-10', '2027-06-10'],
  ['1411759', '2026-04-08', '2027-04-08'],
  ['1411767', '2026-06-15', '2027-06-15']
];
function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T12:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === value;
}
export function referenceField(name, value) {
  if (!/^reference_0[1-3]_0[3-5]$/.test(name)) return false;
  return name.endsWith('_03')
    ? typeof value === 'string' && value === value.trim() && value.length > 0 && value.length <= 80 && !/[\u0000-\u001f\u007f]/.test(value)
    : validDate(value);
}
export function referenceValues(rows) {
  if (!Array.isArray(rows) || rows.length !== referenceLabels.length) throw Error('Trois étalons sont requis.');
  const values = {};
  for (const [index,row] of rows.entries()) {
    if (!Array.isArray(row) || row.length !== 3) throw Error('Référence incomplète.');
    for (const [column,value] of row.entries()) {
      const key = 'reference_0'+(index+1)+'_0'+(column+3);
      if (!referenceField(key,value)) throw Error('Vérifiez le numéro et les dates de '+referenceLabels[index][1]+'.');
      values[key] = value;
    }
    if (row[2] < row[1]) throw Error('Le renouvellement précède l’étalonnage de '+referenceLabels[index][1]+'.');
  }
  return values;
}
