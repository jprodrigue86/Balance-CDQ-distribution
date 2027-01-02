export function installAutofillPaletteV2871(surface){
  function apply(field){
    if(!field.matches?.('input,textarea,select'))return;
    const section=field.closest('section');
    if(!section)return;
    const background=field.style.backgroundColor||'transparent';
    if(section.style.getPropertyValue('--cdq-autofill-surface')!==background)
      section.style.setProperty('--cdq-autofill-surface',background);
  }
  const refresh=()=>surface.querySelectorAll('input,textarea,select').forEach(apply);
  const observer=new MutationObserver(records=>{
    // Use the final inline colour once per control, after all PDF.js style
    // changes in this delivery. A layer rebuild already scans every control.
    if(records.some(r=>r.type==='childList')){refresh();return;}
    const touched=new Set();
    for(const r of records)if(r.type==='attributes')touched.add(r.target);
    for(const field of touched)apply(field);
  });
  refresh();observer.observe(surface,{subtree:true,childList:true,attributes:true,attributeFilter:['style']});
  return ()=>observer.disconnect();
}
