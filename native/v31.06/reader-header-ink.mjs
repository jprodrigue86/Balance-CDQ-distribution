// Only the first-page drawing streams from the 13 approved masters. Two
// masters share the same artwork in some editions. Neither the
// reference files nor existing stored reports are rewritten on opening.
const drawings=Object.freeze({
  "1d194650881244de9e22f91b24affe0c5c3ca3c09e37fff0077f17945f178c4d": 22203,
  "272c6793a6ab16b55ae73df4ebe6da091cfce5107f2ab39b0c56a24a6aa52b2f": 22352,
  "375dd1d4a5dce5a21c79be2674bf2b61b402ef59378d43bd3481374af841f72b": 22196,
  "40ce999b732c8719eca2f72ecab121dc5e73835c428ad34cbff1c1eea58f0caf": 22084,
  "66565711b34afa6b26cafc893a65c6739de33f739c7ce564f352f315f42d2a0a": 22206,
  "730b6d2cb3ad2c5547c622920926f3998334ba384d06c29adb389f6b2a45bebd": 22097,
  "7c979b4c85a507a2e9697eb103765a6d86707faa7e099e4c5d2c0a65e812ca0f": 25151,
  "833af17ce0c6621d661832b707753c708764c843ab8856351b8f5fbafc5b90cd": 22197,
  "a261372092f8b85c67563307ac6d830dec5b9b422297c9f89d4c9f4985e90ac8": 22318,
  "afaf27ad36883619b86cf47cce15c1b778e241f1753770f69ca6da6f3b57b2b3": 22215,
  "bb59b8d15b8682f2107768239323838d464907331eb665ef524eaf6bb4184ef5": 22208,
  "ff81403b3338b5e0a2ed12edf1b4db7daeeac5fb721296243e181f37c1252e16": 22203
});
const sizes=new Set(Object.values(drawings));
const ink='0 0.4 0.8745 rg', oldInk='0.07451 0.533333 0.776471 rg';
export async function saveHeaderInk(pdf,L){
  const pages=pdf.getPages();
  const page=pages[0],items=page?.node.Contents();
  if(!(items instanceof L.PDFArray))return false;
  for(let i=0;i<items.size();i++){
    const ref=items.get(i),stream=pdf.context.lookup(ref);
    if(!(ref instanceof L.PDFRef)||!(stream instanceof L.PDFRawStream)||
       !sizes.has(stream.contents.length)||stream.dict.get(L.PDFName.of('Filter'))?.toString()!=='/FlateDecode'||
       stream.dict.has(L.PDFName.of('DecodeParms')))continue;
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',stream.contents)),v=>v.toString(16).padStart(2,'0')).join('');
    if(drawings[hash]!==stream.contents.length)continue;
    const raw=L.decodePDFRawStream(stream).decode();
    let source='';
    for(let j=0;j<raw.length;j+=8192)source+=String.fromCharCode(...raw.subarray(j,j+8192));
    const pieces=source.split(oldInk);
    if(pieces.length!==3||!pieces[0].includes('/fzImg2 Do')||!pieces[0].includes(ink))return false;
    const next=pdf.context.flateStream(Uint8Array.from(pieces.join(ink),c=>c.charCodeAt(0)));
    // Replace only the stream of this page, never a referenced form or field.
    pdf.context.assign(ref,next);
    return true;
  }
  return false;
}

// The initial paint can be supplied by the offline preview of a blank form.
// Restrict the change to the two small symbols on the actual first page.
// No full-page readback and no write to annotationStorage.
export function displayHeaderInk(view){
  const canvas=view?.canvas;
  if(!canvas?.width||!canvas.height||view.viewport?.rotation)return;
  const context=canvas.getContext('2d');
  if(!context)return;
  const x=Math.floor(canvas.width*.716),y=Math.floor(canvas.width*.026);
  const w=Math.ceil(canvas.width*.038),h=Math.ceil(canvas.width*.1);
  if(y+h>canvas.height)return;
  const patch=context.getImageData(x,y,w,h),rgba=patch.data;
  let changed=false;
  for(let k=0;k<rgba.length;k+=4){
    const r=rgba[k],g=rgba[k+1],b=rgba[k+2];
    if(r>30||g<65||g>149||b<95||b>213||g*10<b*6||g*10>b*8)continue;
    // Include the edges antialiased against the dark CDQ header.
    const coverage=Math.min(1,(g-22)/114);
    rgba[k]=Math.max(0,r-19*coverage);
    rgba[k+1]=Math.min(102,g-34*coverage);
    rgba[k+2]=Math.min(223,b+25*coverage);
    changed=true;
  }
  if(changed)context.putImageData(patch,x,y);
}
