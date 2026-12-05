const clean=value=>{
  const raw=value&&typeof value==='object'?value.value:value;
  const s=String(raw??'').trim();
  return s.length<=240&&!/^(?:[-–—]+|n\/?a|true|false|vrai|faux)$/i.test(s)?s:'';
};
const agreed=values=>{
  const nonempty=values.map(clean).filter(Boolean);
  return nonempty.every(v=>v===nonempty[0])?nonempty[0]||'':'';
};
export function pdfIndicator(fields) {
  const read=key=>agreed(['','essai_cdq_'].map(p=>fields[p+'indicateur_'+key]));
  return {indicatorMake:read('fabricant'),indicatorModel:read('modele')};
}
export function sheetIndicator(snapshot) {
  const make=[],model=[];
  const label=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s*:\s*$/,'').trim();
  for(const sheet of snapshot.onglets||[]){
    if(sheet.hidden||sheet.masque||sheet.isSheetHidden)continue;
    const rows=(sheet.valeurs||[]).slice(0,60);
    for(const [r,row] of rows.entries()){
      for(const [c,v] of row.entries()){
        if(!/^(?:indicateur|balance\s*\/\s*indicateur)$/.test(label(v)))continue;
        for(const line of rows.slice(r+1,r+9)){
          const tags=line.map(label);
          const field=tags.findIndex(x=>/^(?:fabricant|manufacturier|marque|modele)$/.test(x));
          if(field<0)continue;
          const target=tags[field]==='modele'?model:make;
          if(field!==c && clean(line[c])) target.push(line[c]);
        }
      }
    }
  }
  return {indicatorMake:agreed(make),indicatorModel:agreed(model)};
}
