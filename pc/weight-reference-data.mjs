export const referenceLabels = [
  ['5 kg à 1 g', 'BCDQ1882020'], ['20 kg', 'C1 à C50'],
  ['500 kg', 'B1 à B20'], ['5 kg à 1 g', 'CDQ1882022']
];
const title = 'Certificat d’étalonnage et de désignation';
export const masterReferences = [
  ['M26-0144', '2026-06-10', '2027-06-10', title, '2026-06-10'],
  ['1411759', '2026-04-08', '2027-04-08'],
  ['1411767', '2026-06-15', '2027-06-15'],
  ['M26-0559', '2026-08-19', '2027-08-19', title, '2026-08-19']
];
export const kitRows = [0, 3];
export const columnLabels = ['N° de certificat', 'Date d’étalonnage', 'Date de renouvellement', 'Nom du certificat', 'Date du certificat'];
function validDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const date = new Date(s+'T12:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(s+'T');
}
function validCell(col, value) {
  if ([1,2,4].includes(col)) return validDate(value);
  return typeof value === 'string' && value.length>0 && value.trim()===value && value.length<=80 && !/[\u0000-\u001f\u007f]/.test(value);
}
export function referenceField(name, value) {
  const saved = /^valise_([12])_([0-4])$/.exec(name);
  if (saved) return validCell(Number(saved[2]), value);
  const visible = /^reference_0[1-3]_0([3-5])$/.exec(name);
  return !!visible && validCell(Number(visible[1])-3, value);
}
// Previous versions stored exactly three rows of three cells.
export function upgradeRows(rows) {
  if (Array.isArray(rows) && rows.length===3 && rows.every(row=>Array.isArray(row)&&row.length===3)) {
    return [[...rows[0],...masterReferences[0].slice(3)],rows[1],rows[2],[...masterReferences[3]]];
  }
  return rows;
}
export function referenceValues(source) {
  const rows = upgradeRows(source);
  if (!Array.isArray(rows) || rows.length!==4) throw Error('Quatre références sont requises.');
  const fields = {};
  rows.forEach((row,i)=>{
    if (!Array.isArray(row) || row.length!==masterReferences[i].length || !row.every((value,col)=>validCell(col,value)) || row[2]<row[1])
      throw Error('Vérifiez les renseignements de '+referenceLabels[i][1]+'.');
    if (i<3) row.slice(0,3).forEach((value,col)=>{fields['reference_0'+(i+1)+'_0'+(col+3)]=value;});
    if (kitRows.includes(i)) row.forEach((value,col)=>{fields['valise_'+(kitRows.indexOf(i)+1)+'_'+col]=value;});
  });
  return fields;
}
