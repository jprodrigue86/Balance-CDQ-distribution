// IC3161F (2013/07). L'original doit être le gabarit vierge exact de CDQ.
const sourceHash='ec81ed4a5680040b8e44fa4d37422a4f49fbb3112509aca52f0235a07da1e1d9';
const layoutHash='2c761ab0a9a411ed3e68498bdfcb30e424d41fb95af35650fddf01e5c363b82b';
const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
const need=(x,why)=>{if(!x)throw Error(why)};
const val=x=>String(x??'').trim().normalize('NFC');
const validDate=s=>/^20\d\d-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
export function prepare({localDay,client={},balance={},indicateur={},etablissement={}}){
  need(validDate(localDay),'Date locale à confirmer');
  return {dateIntervention:localDay,dateBas:localDay,commercant:val(client.nom),adresse:val(etablissement.adresseComplete),
    instrument:val(balance.identification),capacite:val(balance.capaciteAvecUnite),marque:val(indicateur.marque),
    modele:val(indicateur.modele),serie:val(indicateur.numeroSerie),compteurCalibration:'',compteurConfiguration:'',
    descriptionComplementaire:'',causeReparation:[],usageCommercial:[],sceau:[],verificationApresReparation:[]};
}
export async function readLayout(bytes){
  need(bytes instanceof Uint8Array&&await sha(bytes)===layoutHash,'Disposition IC3161F non vérifiée');
  const layout=JSON.parse(new TextDecoder().decode(bytes));
  for(const f of layout.firstRow.fixedLabels)f.value=f.value.replace(/ =$/, ' :');
  return layout;
}
function split(text,field,font){
  const w=field.rect[2]-field.rect[0]-.7,lines=[];
  const fits=s=>font.widthOfTextAtSize(s,field.fontPt)<=w;
  for(const paragraph of val(text).replace(/\r\n?/g,'\n').split('\n')){
    let row='';
    for(const word of paragraph.trim().split(/\s+/)){
      need(fits(word),'Texte trop large pour le champ '+field.id);
      if(row&&!fits(row+' '+word)){lines.push(row);row=''}
      row+=row?' '+word:word;
    }
    lines.push(row);
  }
  need(lines.length<=(field.maxLines||1),'Trop de lignes dans le champ '+field.id);
  return lines;
}
export async function render({PDFLib,original,layoutBytes,values,final=false}){
  const bytes=new Uint8Array(original),input=JSON.parse(JSON.stringify(values));
  need(bytes.length===255163&&await sha(bytes)===sourceHash,'Utiliser le modèle original IC3161F');
  const spec=await readLayout(new Uint8Array(layoutBytes)),row=spec.firstRow;
  const fields=[...row.auto,...row.manual,spec.footer.editableDate];
  const validKeys=new Set([...fields,...row.manualChoices].map(x=>x.id));
  need(Object.keys(input).every(k=>validKeys.has(k)),'Champ inconnu');
  const {PDFDocument,StandardFonts,rgb}=PDFLib;
  const copy=await PDFDocument.load(bytes,{updateMetadata:false});
  const [page]=copy.getPages(),height=page.getHeight();
  need(copy.getPageCount()===1&&page.getWidth()===792&&height===612&&page.getRotation().angle===0,'Page non conforme');
  const font=await copy.embedFont(StandardFonts.Helvetica),color=rgb(11/255,31/255,62/255);
  const missing=[];
  for(const field of [...fields,...row.fixedLabels]){
    const v=field.value??input[field.id];
    need(v==null||typeof v==='string'||(typeof v==='number'&&Number.isFinite(v)),'Type de champ invalide');
    const s=val(v);
    if(!s){if(field.id!=='descriptionComplementaire')missing.push(field.id);continue}
    if(['dateIntervention','dateBas'].includes(field.id))need(validDate(s),'Date invalide');
    if(field.id.startsWith('compteur'))need(/^\d+$/.test(s),'Un nombre entier est attendu pour '+field.id);
    const lines=split(s,field,font);
    lines.forEach((line,i)=>{
      const [left,top,right,bottom]=field.rect;
      const baseline=field.baselineY+i*(field.lineStepPt||0);
      const x=field.align==='center'?(left+right-font.widthOfTextAtSize(line,field.fontPt))/2:left;
      need(baseline>top&&baseline<bottom,'Position du texte invalide');
      if(line)page.drawText(line,{x,y:height-baseline,font,size:field.fontPt,color});
    });
  }
  for(const group of row.manualChoices){
    const labels=input[group.id]??[];
    need(Array.isArray(labels)&&labels.length===new Set(labels).size,'Choix invalide');
    if(!labels.length)missing.push(group.id);
    if(group.id==='usageCommercial')need(labels.length<=1,'Un seul statut commercial');
    for(const label of labels){
      const option=group.options.find(x=>x.label===label);
      need(option,'Choix inconnu dans '+group.id);
      const [x,y]=option.center;
      for(const d of [-1,1])page.drawLine({
        start:{x:x-2.22,y:height-y-d*2.22},end:{x:x+2.22,y:height-y+d*2.22},
        thickness:1.26,color
      });
    }
  }
  need(!final||missing.length===0,'Compléter les champs obligatoires '+missing.join(', '));
  return {bytes:await copy.save({useObjectStreams:false,updateFieldAppearances:false}),missing,ready:missing.length===0&&final===true};
}
