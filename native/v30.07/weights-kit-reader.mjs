import {referenceLabels,kitRows,columnLabels} from './weight-reference-data.mjs';

// The PDF carries a snapshot of both kits. Opening an archived document never reads team defaults.
export function installKitReader({surface,definitions,read,write,signal}) {
  if (!definitions('valise_2_0').length) return;
  const serials=kitRows.map(i=>referenceLabels[i][1]);
  const selected='reference_01_02';
  function profile(i) { return columnLabels.map((_,col)=>read('valise_'+(i+1)+'_'+col)); }
  surface.addEventListener('change',event=>{
    if(event.target.name!==selected)return;
    const i=serials.indexOf(event.target.value);
    if(i<0)return;
    profile(i).slice(0,3).forEach((value,col)=>write('reference_01_0'+(col+3),value));
  },{signal});
  // Show the certificate name and issue date alongside the saved dates in the kit chooser.
  surface.addEventListener('cdq:weight-kit-option',event=>{
    const {choice,serial}=event.detail;
    const i=serials.indexOf(serial);
    if(i<0)return;
    const [number,calibration,renewal,title,issue]=profile(i);
    const detail=document.createElement('small');
    detail.style.cssText='display:block;white-space:normal;font-weight:normal';
    detail.textContent=title+' · '+number+' · Émis le '+issue+' · Étalonnage '+calibration+' · Renouvellement '+renewal;
    choice.querySelector('.choice-text').append(detail);
  },{signal});
}
