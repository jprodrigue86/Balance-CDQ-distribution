import {placerChampSection3090,actualiserChampSection3090} from './reader-sections-champ-v3090.mjs';
import {placerGrilleSections3090} from './reader-sections-grille-v3090.mjs';
import {camionDisplayV2741,normalizeCamionDisplayV2741} from './reader-camion-display-v2741.mjs';

// Seuls les quatre originaux approuvés reçoivent la nouvelle géométrie.
// À la réouverture, le PDF possède déjà ses six vues et reste autonome.
const originaux={
  1418294:['camion','c319909155d96972ffbb2f91038b3d87b720bccd15f75a843c08c681d87e37e6','7a5874409611057f2fb1f4a8cacf4a4b27c523324660b408e2fb23ae09f7582a'],
  1674351:['train','c42e9d423535ac38b1bd530b941a16c9863571ae9b260414656a89ee98311515','e83ccdd88150d62c018b873204cebe883a3f9682389abffba91cf1afc26881a7']
};
export const empreintesPonts3090=Object.freeze({
  camion:'cbde8ea77fc32d03b4a07403225a5a878525dd50a85657dead4af6eda7384667',
  train:'c06c2004ffa033ae0091a13685ee74f7cf2d9ad8f789bd6ed7e5c12263df49a9'
});
const empreinte=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
export async function originalSections3090(bytes){
  const liste=originaux[bytes?.byteLength??bytes?.size];
  if(!liste)return null;
  return liste.includes(await empreinte(bytes instanceof Blob?await bytes.arrayBuffer():bytes))?liste[0]:null;
}
async function ressources(famille){
  const url=new URL('./assets/templates/sections-cdq/'+famille+'.pdf',import.meta.url);
  const r=await fetch(url,{signal:AbortSignal.timeout(12000)});
  if(!r.ok)throw Error('Illustration de la balance à '+famille+' indisponible sur cet appareil.');
  return new Uint8Array(await r.arrayBuffer());
}
export function nombreSections3090(fields){
  const n=String(fields?.section?.value??'');
  // Une capture allégée peut omettre les mesures vides, notamment P6.
  // L’adaptation vérifie encore le modèle et ses ressources avant le dessin.
  return /^[1-6]$/.test(n)&&/^Balance à (camion|train)$/.test(fields?.type_balance?.value)?Number(n):0;
}
export function verifierSections3090(fields,n){
  if(!Number.isInteger(n)||n<1||n>6)throw Error('Choisissez de 1 à 6 sections.');
  for(const [name,state] of Object.entries(fields)){
    const m=/^B4_(Aller|Retour)_P([1-6])_(Avant|Apres)Correction$/.exec(name);
    if(m&&Number(m[2])>n&&[state,...(state.widgets||[])].some(item=>String(item?.value??'').trim()))
      throw Error('La section '+m[2]+' contient une mesure. Effacez-la avant de réduire le nombre de sections.');
  }
}
function remplacerFlux(pdf,L,s,texte){
  const bytes=Uint8Array.from(texte,x=>x.charCodeAt(0)),flux=pdf.context.flateStream(bytes);
  pdf.context.assign(pdf.context.getObjectRef(s),L.PDFRawStream.of(s.dict.clone(),flux.contents));
}
function lire(L,s){
  const b=L.decodePDFRawStream(s).decode();let texte='';
  for(let i=0;i<b.length;i+=8192)texte+=String.fromCharCode(...b.subarray(i,i+8192));
  return texte;
}
function retirerAnciennePhoto(pdf,L,famille){
  const N=L.PDFName.of,c=pdf.context,anciens=new Set(),liens=new Map();
  const largeur=famille==='train'?2172:2170,hauteur=famille==='train'?724:725;
  for(const [,flux] of c.enumerateIndirectObjects()){
    if(!(flux instanceof L.PDFRawStream)||flux.dict.get(N('Subtype'))!==N('Form'))continue;
    const x=flux.dict.lookup(N('Resources'))?.lookup(N('XObject'));
    if(!x)continue;
    const images=x.entries().filter(([cle,ref])=>{
      const d=c.lookup(ref)?.dict;
      return /^\/Im\d+$/.test(String(cle))&&d?.get(N('Subtype'))===N('Image')&&
        d.get(N('Width'))?.asNumber()===largeur&&d.get(N('Height'))?.asNumber()===hauteur;
    });
    if(!images.length)continue;
    let t=lire(L,flux);
    for(const [cle,ref] of images){
      t=t.replaceAll(cle+' Do','');
      anciens.add(ref);liens.set(x,[...(liens.get(x)||[]),cle]);
    }
    remplacerFlux(pdf,L,flux,t);
  }
  for(const [dict,cles] of liens)for(const cle of cles)dict.delete(cle);
  for(const ref of anciens)c.delete(ref);
}
async function installerVues(pdf,L,famille,charger){
  const b=await charger(famille);
  if(await empreinte(b)!==empreintesPonts3090[famille])throw Error('Illustration différente de la version approuvée.');
  const doc=await L.PDFDocument.load(b,{updateMetadata:false}),N=L.PDFName.of,c=pdf.context;
  const copier=L.PDFObjectCopier.for(doc.context,c);
  const vues=copier.copy(doc.getPage(0).node.Resources().lookup(N('XObject')));
  const page=pdf.getPage(0),objets=page.node.Resources().lookup(N('XObject'));
  const corps=objets.lookup(N('CDQBodyArtwork'));
  // Les repères de l’ancienne photo appartiennent au fond commun. Exclure
  // exactement la bande du bloc 4 dans son tracé sans recouvrir les autres blocs.
  retirerAnciennePhoto(pdf,L,famille);
  remplacerFlux(pdf,L,corps,'q 0 0 595.2756 892.52249 re 9.5 248.5 576.5 79 re W* n\n'+lire(L,corps)+'\nQ\n');
  const photo=c.register(c.flateStream('/Vue6 Do',{Type:'XObject',Subtype:'Form',FormType:1,
    BBox:[9,248.5,586,327.5],Resources:{XObject:vues}}));
  objets.set(N('CDQPont3090'),photo);
  page.node.addContentStream(c.register(c.flateStream('q /CDQPont3090 Do Q\n')));
}
function placerCadran(pdf,L,train){
  const N=L.PDFName.of,c=pdf.context,page=pdf.getPage(0),form=pdf.getForm();
  const {field,marker}=camionDisplayV2741;
  const k=train?517.35488/2160:574.08/2172;
  const x=train?38.82257+1917*k:10.5+1853*k,y=train?248.77249+222*k:199.46105353591156+382*k;
  const width=(train?84:77)*k,height=(train?24:22)*k;
  if(train){
    const js='var s=this.getField("charge_excentricite");event.value=s?s.valueAsString:"";';
    const d=c.obj({Type:'Annot',Subtype:'Widget',FT:'Tx',F:4,Ff:1,P:page.ref,Q:1,
      DA:L.PDFString.of('/FUniform 9.5 Tf 1 0.15 0.1 rg'),DV:L.PDFString.of(''),V:L.PDFString.of(''),
      T:L.PDFString.of(field),TU:L.PDFString.of(marker),Rect:[x,y,x+width,y+height],
      BS:{S:'S',W:0},Border:[0,0,0],MK:{BC:[],BG:[]},AA:{C:{S:'JavaScript',JS:L.PDFHexString.fromText(js)}}});
    const ref=c.register(d);
    form.acroForm.addField(ref);page.node.addAnnot(ref);
    form.acroForm.dict.lookup(N('CO'))?.push(ref);
    pdf.catalog.set(N(marker),L.PDFBool.True);
  }else form.getTextField(field).acroField.getWidgets()[0].setRectangle({x,y,width,height});
  normalizeCamionDisplayV2741(pdf,L);
}
export async function installerSections3090(pdf,L,bytes,n=6,charger=ressources){
  const N=L.PDFName.of,c=pdf.context,cle=N('CDQSections3090');
  const existe=pdf.catalog.lookupMaybe(cle,L.PDFNumber)?.asNumber()===3090;
  const famille=existe?pdf.getForm().getFieldMaybe('type_balance')?.getText()?.split(' ').at(-1):await originalSections3090(bytes);
  if(!Object.hasOwn(empreintesPonts3090,famille))return false;
  if(!Number.isInteger(n)||n<1||n>6)throw Error('Nombre de sections incorrect.');
  if(!existe){
    if(!placerChampSection3090(pdf,L,n))throw Error('Impossible de préparer le champ Section.');
    await installerVues(pdf,L,famille,charger);
    placerCadran(pdf,L,famille==='train');
    pdf.catalog.set(cle,L.PDFNumber.of(3090));
  }else{
    if(pdf.getForm().getTextField('section').getText()===String(n))return true;
    if(!actualiserChampSection3090(pdf,L,n))throw Error('Champ Section absent du rapport.');
  }
  placerGrilleSections3090(pdf,L,n);
  const ref=pdf.getPage(0).node.Resources().lookup(N('XObject')).get(N('CDQPont3090'));
  const photo=c.lookup(ref);
  if(!photo.dict.lookup(N('Resources')).lookup(N('XObject')).has(N('Vue'+n)))throw Error('Vue du pont manquante.');
  remplacerFlux(pdf,L,photo,'/Vue'+n+' Do');
  return true;
}
export async function adapterSections3090(bytes,n){
  await import('./vendor/pdf-lib-1.17.1.min.js');
  const L=globalThis.PDFLib,pdf=await L.PDFDocument.load(bytes,{updateMetadata:false});
  if(pdf.getForm().getFieldMaybe('section')?.getText?.()===String(n))return bytes;
  if(!await installerSections3090(pdf,L,bytes,n))throw Error('Ce rapport ne contient pas de pont réglable.');
  return pdf.save({updateFieldAppearances:false,useObjectStreams:true});
}
