import {tableArtPins} from './table-art-pins-v2906.mjs';
const sizes = new Set(Object.values(tableArtPins).map(([size])=>size));
const sha = async bytes => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
// These streams contain authored graphics. Preserve every other byte and dictionary.
export async function repairTableArt(pdf,L,onReplacement){
  const name=L.PDFName.of;
  if(!pdf.getForm().getFieldMaybe('_cdq_table_colonne_equipement_sans'))return false;
  let changed=false;
  for(const [ref,stream] of pdf.context.enumerateIndirectObjects()){
    if(!(stream instanceof L.PDFRawStream)||!sizes.has(stream.contents.length)||stream.dict.get(name('Subtype'))?.toString()!=='/Form')continue;
    const oldHash=await sha(stream.contents),pin=tableArtPins[oldHash];if(!pin)continue;
    const data=L.decodePDFRawStream(stream).decode();
    let source='';for(let i=0;i<data.length;i+=8192)source+=String.fromCharCode(...data.subarray(i,i+8192));
    let fixed;
    if(pin[1]==='line'){
      fixed=source.replace(/(?:279\.600006|319\.512115) ([\d.]+) m\s+(?:304\.600006|344\.512115) \1 l\s+S\b/g,'');
    }else{
      const lower=pin[1]==='sans'?'547.872498':'(?:532.1725|531.872498)';
      const box=new RegExp('11\\.1003561 ('+lower+') m\\s+110\\.838699 \\1 l\\s+110\\.838699 ([\\d.]+) l\\s+11\\.1003561 \\2 l\\s+h\\s+B\\b');
      fixed=source.replace(box,(_,bottom,top)=>{
        // The historical third row used the clipping boundary as its centerline.
        // Put the entire cyan border inside the visible box, including its lower edge.
        const left=10.8003561,right=111.138699,low=Math.max(531.8725,Number(bottom)-0.3),high=Number(top)+0.3;
        const rect=(x,y,w,h)=>[x,y,w,h].map(v=>v.toFixed(5)).join(' ')+' re';
        const width=right-left,height=high-low,outer=rect(left,low,width,height);
        return 'q 1 1 1 rg '+outer+' f 0.43 0.72 0.79 rg '+outer+' '+rect(left+.6,low+.6,width-1.2,height-1.2)+' f* Q';
      });
    }
    if(fixed===source)throw Error('Contour du modèle de table non reconnu.');
    const bytes=Uint8Array.from(fixed,c=>c.charCodeAt(0)),encoded=pdf.context.flateStream(bytes);
    const replacement=L.PDFRawStream.of(stream.dict.clone(pdf.context),encoded.getContents());
    pdf.context.assign(ref,replacement);changed=true;
    if(onReplacement)await onReplacement(oldHash,await sha(replacement.contents));
  }
  return changed;
}
