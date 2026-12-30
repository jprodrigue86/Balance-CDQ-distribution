// Essai approuvé docs/qualification-3090/convoyeur.mjs. Les originaux et
// leurs empreintes restent ceux du catalogue de création et des bris.
export async function originalConvoyeur3090(blob){
  if(blob.size!==1451254)return false;
  const bytes=await blob.arrayBuffer();
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  const sha=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
  return sha==='c7dca275e0d65584db8fa54d0f2cd8a9b0de09383b00619fb83cc52711ad7705'||
    sha==='62d33e7873d24322124f4eaaafbe29f928e80ff32709192ce1190fb5a3789b26';
}

// Coordonnées absolues des quatre angles avant correction. Le groupe après
// correction reprend exactement les mêmes repères, décalés de 300 points.
const origine=[
  [96.043,242.29157,130,255.5871],
  [184,242.29157,218.043,255.70594],
  [92.993,194.26935,124,228.8695],
  [190,194.44196,221.141,228.8695]
];
function correspond(widget,N,rect){
  const values=widget.dict.lookup(N('Rect'))?.asArray?.();
  return values?.length===4&&values.every((value,i)=>value?.asNumber?.()===rect[i]);
}
export function alignerFlechesConvoyeur3090(pdf,L){
  const N=L.PDFName.of;
  const tag=pdf.catalog.lookup(N('CDQApprovedReportV2735'));
  if(!(tag instanceof L.PDFDict)||tag.lookup(N('Family'))?.decodeText?.()!=='convoyeur'||
     tag.lookup(N('Revision'))?.asNumber?.()!==2735||
     tag.lookup(N('SourceSHA256'))?.decodeText?.()!=='fc33ea61cfc3145553d1049d2644c6f49b62b868f9c9a027c657b4cd8a6c0f57'||
     pdf.catalog.lookup(N('CDQGeometryV2871'))?.asNumber?.()!==2871||
     pdf.catalog.lookup(N('CDQConclusionV2946'))?.asNumber?.()!==2946||pdf.getPageCount()!==1)return false;
  const form=pdf.getForm(),edits=new Map();
  // Valider les 24 couples en entier avant d'écrire. Un ancien dessin,
  // un champ absent ou un document déjà aligné ne subit aucune translation.
  for(let p=12;p<=19;p++){
    const q=p%4,right=q%2===1,back=q<2,offset=p>=16?300:0;
    const left=offset+(right?221:21),bottom=back?235.04157:176.55976;
    const cadre=[left,bottom,left+72,bottom+14.5];
    const source=origine[q].map((v,i)=>i%2?v:v+offset);
    for(const color of ['neutral','green','red']){
      const field=form.getFieldMaybe('_cdq_visual_p'+p+'_'+color);
      if(!(field instanceof L.PDFCheckBox))return false;
      const widgets=field.acroField.getWidgets();
      if(widgets.length!==2||!correspond(widgets[0],N,cadre)||!correspond(widgets[1],N,source))return false;
      const arrow=widgets[1],r=arrow.getRectangle(),inside=back?2.5:4;
      const x=r.x+(right?-inside:inside),y=back?236:222-r.height;
      edits.set(arrow.dict,[x,y,x+r.width,y+r.height].map(v=>Number(v.toFixed(6))));
    }
  }
  if(edits.size!==24)return false;
  for(const [dict,rect] of edits)dict.set(N('Rect'),pdf.context.obj(rect));
  return true;
}
