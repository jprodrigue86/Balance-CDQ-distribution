// Métadonnées d'affichage seulement. Jamais les deux premières valeurs de la
// signature de liste : elles peuvent décrire la BASE et non l'indicateur.
const fold=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
  .replace(/[’']/g,' ').replace(/[_\s]+/g,' ').trim().replace(/\s*[:：]\s*$/,'').trim();
function text(v){
  if(typeof v!=='string'&&!(typeof v==='number'&&Number.isFinite(v)))return '';
  const s=String(v).trim();
  return !s||s.length>240||/[\x00-\x1f\x7f]/.test(s)||/^(?:[-–—]+|n\/?a|inconnu[e]?|non renseign[eé]e?|true|false|vrai|faux|#(?:ref!|n\/a|value!|erreur!))$/i.test(s)?'':s;
}
const agreed=vs=>{const a=vs.filter(Boolean);return a.every(v=>v===a[0])?(a[0]||''):'';};
const result=(a,b)=>({indicatorReadVersion:2972,indicatorMake:agreed(a),indicatorModel:agreed(b)});
export function hasIndicatorRead(m){return m?.indicatorReadVersion===2972&&['indicatorMake','indicatorModel'].every(k=>typeof m[k]==='string'&&m[k]===text(m[k]));}
export function pdfHeaderColumns(f={}){
  const get=k=>{const v=f[k];return text(v&&typeof v==='object'?v.value:v);};
  const read=names=>['','essai_cdq_'].flatMap(p=>names.map(n=>get(p+'indicateur_'+n)));
  return result(read(['fabricant','marque']),read(['modele']));
}
const prop=v=>/^(?:fabricant|manufacturier|marque)$/.test(fold(v))?'make':fold(v)==='modele'?'model':'';
const device=v=>/^(?:indicateur|balance\s*\/\s*indicateur)$/.test(fold(v))?'indicator':/^(?:base(?: (?:de la )?balance)?|base\s*\/\s*balance|imprimante|cellules?(?: de charge)?)$/.test(fold(v))?'other':'';
const direct=v=>fold(v).match(/^(fabricant|manufacturier|marque|modele) (?:de l |d |de )?indicateur$/)?.[1]||'';
function cell(v){return prop(v)||device(v)||direct(v)||/[:：]\s*$/.test(String(v??''))?'':text(v);}
// Only within a labelled slot; never walk into the base/printer slot on a
// merged row and never infer a manufacturer from a filename.
function first(row,start,end){
  for(let i=start;i<Math.min(end,row.length);i++)if(row[i]!=null&&String(row[i]).trim()!=='')return cell(row[i]);
  return '';
}
export function sheetHeaderColumns(snapshot){
  const found={make:[],model:[]};
  for(const tab of Array.isArray(snapshot?.onglets)?snapshot.onglets:[]){
    if(!tab||tab.hidden||tab.masque||tab.isSheetHidden)continue;
    const rows=(Array.isArray(tab.valeurs)?tab.valeurs:[]).slice(0,100).map(r=>Array.isArray(r)?r.slice(0,128):[]);
    // Known merged legacy report: K26/K27, not AO26/AO27 (base). A
    // similarly named worksheet by itself does not prove this layout.
    const legacy=fold(tab.nom??tab.name??tab.title)==='feuil1' && (
      (rows[25]?.slice(0,10).some(v=>prop(v)==='make')&&rows[26]?.slice(0,10).some(v=>prop(v)==='model')&&
       !rows.slice(18,26).some(r=>r.slice(0,11).some(v=>device(v)==='other'))) ||
      (rows[22]?.some((v,i)=>fold(v)==='type'&&fold(first(rows[22],i+1,i+12))==='balance de plancher')&&
       rows.some(r=>fold(r[5])==='poids'&&fold(r[43])==='avant correction'&&fold(r[81])==='apres correction')));
    if(legacy){found.make.push(cell(rows[25]?.[10]));found.model.push(cell(rows[26]?.[10]));}
    let header=null;
    for(const [r,row] of rows.entries()){
      const devices=row.flatMap((v,c)=>device(v)?[{c,d:device(v)}]:[]);
      if(devices.length)header={r,devices};
      for(const [c,v] of row.entries()){
        // Newer report with explicitly qualified field labels, in one or two cells.
        const inline=typeof v==='string'&&v.match(/^(.+?)\s*[:：]\s*(\S.*)$/);
        const explicit=direct(inline?inline[1]:v);
        if(explicit){found[prop(explicit)].push(inline?cell(inline[2]):first(row,c+1,c+20));continue;}
        const k=prop(v);
        if(!k||!header||r<=header.r||r-header.r>8)continue;
        if(legacy&&(r===25||r===26))continue;
        const heads=header.devices,inds=heads.filter(d=>d.d==='indicator');
        if(inds.length!==1)continue;
        const h=inds[0];
        const nextHead=heads.find(d=>d.c>h.c)?.c??row.length;
        // Matrix: label at left, value in the column *under* Indicateur.
        // Section: a standalone Indicateur heading over label + value.
        if(c<h.c && !heads.some(d=>d.c<h.c&&d.c<=c))found[k].push(cell(row[h.c]));
        else if(c===h.c || (heads.length===1&&h.c<c&&c-h.c<=2))found[k].push(first(row,c+1,Math.min(c+20,nextHead)));
      }
    }
  }
  return result(found.make,found.model);
}
export function columnValues(metadata,signature){
  let v=null;try{v=JSON.parse(signature);}catch{/* absent */}
  // V3042: capacity and division keep positions 2 and 3 in both formats.
  const valid=Array.isArray(v)&&(v.length===6||v.length===22)&&v.slice(0,5).every(x=>typeof x==='string');
  // No fallback to fabricant de base, modèle de base, identification, etc.
  return {make:hasIndicatorRead(metadata)?metadata.indicatorMake:'',model:hasIndicatorRead(metadata)?metadata.indicatorModel:'',capacity:valid?v[2]:'',division:valid?v[3]:''};
}
