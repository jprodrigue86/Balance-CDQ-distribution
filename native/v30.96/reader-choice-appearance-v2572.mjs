import {installerSections3090,originalSections3090} from './reader-sections-v3090.mjs';
import {alignerTremie3090} from './reader-tremie-v3090.mjs';
import {alignerFlechesConvoyeur3090} from './reader-convoyeur-v3090.mjs';
import {saveHeaderInk} from './reader-header-ink.mjs';
import {applyAuthoredTableGeometryV2935} from './reader-authored-table-geometry-v2935.mjs';
import {repairTableArt} from './table-art-v2906.mjs';
import {fitBacklogStatusCaptionsV2868} from './footer-status-fit-v2868.mjs';
import {normalizePdfLayoutBordersV2872} from './pdf-layout-borders-v2872.mjs';
import {restoreBacklogCommentBorderV2866} from './reader-backlog-save-v2866.mjs';
import {normalizeConformityV2823} from './reader-conformity-v2823.mjs';
import {nativeV34Form,prepareV34Save} from './reader-v34-appearance-v2819.mjs';
import {t05Family,prepareT05Save,centerSerializedT05Text} from './reader-t05.mjs';
import {normalizeMeasurementRulesV2736} from './reader-measurements-v2736.mjs';
import {compactApprovedFloorToleranceV2739} from './reader-floor-tolerance-v2739.mjs';
import {normalizeReportVisualV2736} from './reader-report-visual-v2736.mjs';
import {applyEquipmentHeaderGapV2736} from './reader-equipment-gap-v2736.mjs';
import {approvedReportFamilyV2735} from './reader-approved-reports-v2735.mjs';
import {normalizeCamionDisplayV2741,repairLegacyCamionDisplayGeometryV2741} from './reader-camion-display-v2741.mjs';
import {normalizeTableColumnV2737} from './reader-table-column-v2737.mjs';
import {normalizeReportLayoutV2721} from './reader-report-layout-v2721.mjs';
import {approvedReportFamilyV2731} from './reader-approved-reports-v2731.mjs';
import {normalizeReportMicroV2725} from './reader-report-micro-v2725.mjs';
import {normalizeReportCorrectionsV2728} from './reader-report-corrections-v2728.mjs';
import {pruneInvisibleReportHeadingV2730} from './reader-heading-prune-v2730.mjs';
import {normalizeReportTypographyV2719} from './reader-report-typography-v2719.mjs';
import {normalizeReportMicroV2716} from './reader-report-micro-v2716.mjs';
import {normalizeReportLayoutV2713} from './reader-report-layout-v2713.mjs';
import {normalizeReportPresentationV2695} from './reader-report-presentation-v2695.mjs';
import {normalizePrecisionFontsV2700} from './reader-precision-fonts-v2700.mjs';
import {normalizeReportLayoutV2704} from './reader-report-layout-v2704.mjs';
import {normalizeDecimalPrecisionV2695} from './reader-decimals-v2695.mjs';
import {normalizeFloorStatusV2691} from './reader-floor-status-v2691.mjs';
import {normalizeCalculationsV2694} from './reader-calculations-v2694.mjs';
import {normalizePrecisionEquipmentV2691} from './reader-precision-equipment-v2691.mjs';
import {compactReportV2682,compactReportReadyV2682} from './pdf-compact-v2682.mjs';
import {normalizeVesselLayoutV2678} from './reader-vessel-layout-v2678.mjs';
import {normalizeReportLayoutV2677} from './reader-report-layout-v2677.mjs';
import {alignStatusAppearances} from './reader-status-v2656.mjs';
import {normalizePrecisionAppearanceV2665} from './reader-precision-appearance-v2665.mjs';
import {repairReportFormV2676} from './reader-report-repair-v2676.mjs';
// Preserve an editable AcroForm when CDQ saves a client master PDF.
// The client-facing copy may be flattened separately by the send workflow.
import {compactToleranceActions,centerSingleLineAppearances,textInkMetrics} from './reader-layout-v2653.mjs';
let library;
async function pdfLibrary(){
  if(globalThis.PDFLib)return globalThis.PDFLib;
  library??=import('./vendor/pdf-lib-1.17.1.min.js').then(()=>globalThis.PDFLib);
  return library;
}

function rawNeedsAppearanceRepair(bytes){
  // CDQ PDFs keep AcroForm in a normal (non-object-stream) dictionary. Avoid
  // loading pdf-lib at all for clean files so normal opens stay fast.
  const needle='/NeedAppearances true';
  const data=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);
  outer:for(let i=0;i<=data.length-needle.length;i++){
    for(let j=0;j<needle.length;j++)if(data[i+j]!==needle.charCodeAt(j))continue outer;
    return true;
  }
  return false;
}

// Only the exact approved V27.37 Multi-têtes may retain its own 230 native
// Calculate/Blur actions. The V27.36 normalizer must never rewrite them on
// open or save; other families keep the tested legacy safeguards.
function preserveNativeMultiHeadV2737(pdf,L,approved){
 if(approved!=='multitete')return false;
 const N=L.PDFName.of;
 const revision=pdf.catalog.lookupMaybe(N('CDQNativeMultiHeadV2763'),L.PDFNumber)?.asNumber();
 const numeric=pdf.catalog.lookupMaybe(N('CDQMultiHeadPdfjsNumericV2737'),L.PDFNumber)?.asNumber();
 if(revision!==2763||numeric!==2737||pdf.catalog.lookupMaybe(N('CDQMultiHeadSkipOverloadV2737'),L.PDFNumber)?.asNumber()!==2737||!pdf.catalog.has(N('CDQApprovedReportV2737')))return false;
 if(pdf.catalog.has(N('CDQMeasurementRulesV2736')))
  throw Error('Two Multi-têtes measurement engines detected; refusing to modify approved report');
 return true;
}

// Les fiches légales ont leurs propres boutons radio. PDF.js écrit déjà leurs
// valeurs et apparences. Les traitements d’étalonnage ciblent d’autres modèles.
// Le formulaire d'un silo contient déjà la grille finale et le moteur
// de saisie. La mise en page historique d'une cuve recouvrirait les pattes.
function preserveSiloFrames3086(pdf,L){
  // PDF.js redessine parfois le contour sur le bord de la boîte et utilise
  // MK/BC au lieu du trait du modèle. Réutiliser le tracé original de Cuve
  // et garder les octets du texte natif, dont le signe ± et les décimales.
  const N=L.PDFName.of;
  for(const key of ['charge_excentricite','tolerance_excentricite']){
    const widgets=pdf.getForm().getField(key).acroField.getWidgets();
    if(widgets.length!==1)continue;
    const widget=widgets[0],{width,height}=widget.getRectangle();
    if(Math.abs(width-88.53)>.001||Math.abs(height-14.5)>.001)continue;
    const ap=widget.dict.lookupMaybe(N('AP'),L.PDFDict),ref=ap?.get(N('N'));
    if(!(ref instanceof L.PDFRef))continue;
    const stream=pdf.context.lookup(ref);
    if(!(stream instanceof L.PDFRawStream)||stream.dict.has(N('Filter'))||stream.dict.has(N('Matrix')))continue;
    const raw=stream.getContents();
    const front=new TextDecoder().decode(raw.subarray(0,210));
    const found=/^\/Tx BMC q 1 g 0 0 88\.\d+ 14\.5 re f 0\.6 w [\d.]+ [\d.]+ [\d.]+ RG 0 0 88\.\d+ 14\.5 re S (?=BT )/.exec(front);
    if(!found)continue;
    const frame=new TextEncoder().encode('/Tx BMC q 1 g 0 0 88.53 14.5 re f 0.34902 0.552941 0.768628 RG .6 w .3 .3 87.93 13.9 re S ');
    const kept=raw.subarray(found[0].length),next=new Uint8Array(frame.length+kept.length);
    next.set(frame);next.set(kept,frame.length);
    pdf.context.assign(ref,L.PDFRawStream.of(stream.dict.clone(),next));
  }
}
// Les six modèles approuvés portent le même titre dans le formulaire
// graphique du bloc 2. Modifier ce seul opérateur, sans recouvrir le PDF.
function titreSilo3090(pdf,L){
  const N=L.PDFName.of, ctx=pdf.context;
  const before='BT/F2+0 9.5 Tf 282.7191 530.5699 TD (Pattes)Tj ET';
  // Police F2+0 d’origine, largeur de « Points de test » 52,7417 pt, centre x=295.
  const after='BT/F2+0 9.5 Tf 268.62915 530.5699 TD (Points de test)Tj ET';
  for(const [ref,obj] of ctx.enumerateIndirectObjects()){
    if(!(obj instanceof L.PDFRawStream)||obj.dict.get(N('Subtype'))!==N('Form')||
       obj.dict.get(N('Filter'))!==N('FlateDecode')||obj.dict.has(N('DecodeParms'))||
       !obj.dict.lookupMaybe(N('Resources'),L.PDFDict)?.lookupMaybe(N('Font'),L.PDFDict)?.has(N('F2+0')))continue;
    const raw=L.decodePDFRawStream(obj).decode();
    if(raw.length>4096||raw.some(b=>b>127))continue;
    const content=String.fromCharCode(...raw);
    if(!content.includes(before))continue;
    const stream=ctx.flateStream(content.replace(before,after));
    for(const [k,v] of obj.dict.entries())if(k!==N('Length')&&k!==N('Filter'))stream.dict.set(k,v);
    ctx.assign(ref,stream);
    pdf.getForm().getField('points_test').acroField.dict.set(N('TU'),L.PDFString.of('Nombre de points de test'));
    if(/^Balance à silo [3-8] pattes$/.test(pdf.getTitle()||''))pdf.setTitle('Balance à silo');
    return true;
  }
  return false;
}
function isSilo3086(pdf,L){
  const count=pdf.catalog.lookupMaybe(L.PDFName.of('CDQSilo3086'),L.PDFNumber)?.asNumber();
  if(!Number.isInteger(count)||count<3||count>8)return false;
  const form=pdf.getForm();
  if(form.getFieldMaybe('type_balance')?.getText?.()!=='Balance à silo'||
     form.getFieldMaybe('points_test')?.getText?.()!==String(count))return false;
  const fields=new Set(form.getFields().map(f=>f.getName()));
  if(!['identification_balance','charge_excentricite','tolerance_excentricite','charge_point_6_charge_utilisee','Statut_conformite'].every(k=>fields.has(k)))return false;
  if([...fields].filter(k=>/^excentricite_(?:avant|apres)_/.test(k)).length!==count*2)return false;
  for(const side of ['avant','apres'])for(let n=1;n<=count;n++)
    if(!fields.has('excentricite_'+side+'_p'+n))return false;
  return true;
}
function isExam3086(pdf){
  if(pdf.getSubject()!=='Fiche d’examen — Balance CDQ'||
     !/^Fiche examen balance (?:(?:2-10 à 2-30|3-13|4-10|7-10|9-[123]0) CDQ  V2|3-10 CDQ  V3)$/.test(pdf.getTitle()))return false;
  const form=pdf.getForm();
  return ['client','ville','rs','date','lieu','type','resultat','gravite','archive'].every(n=>form.getFieldMaybe(n))&&
    !form.getFieldMaybe('identification_balance')&&!form.getFieldMaybe('essai_cdq_identification_balance');
}
// Les fiches d’examen réservent 213 pt au nom du client. Conserver le
// widget, ses actions, son texte et sa police. Ajuster uniquement les trois
// nombres du dessin PDF.js si le nom dépasse réellement le cadre.
function ajusterClientExamen3096(pdf,L){
  const N=L.PDFName.of,field=pdf.getForm().getFieldMaybe('client');
  if(!(field instanceof L.PDFTextField)||field.getMaxLength()!==80||field.getAlignment()!==1)return false;
  const value=field.getText(),widgets=field.acroField.getWidgets();
  if(!value||widgets.length!==1)return false;
  const widget=widgets[0],{width,height}=widget.getRectangle();
  if(Math.abs(width-213)>.01||Math.abs(height-18)>.01)return false;
  const ap=widget.dict.lookupMaybe(N('AP'),L.PDFDict),ref=ap?.get(N('N'));
  if(!(ref instanceof L.PDFRef))return false;
  const stream=pdf.context.lookup(ref);
  if(!(stream instanceof L.PDFRawStream))return false;
  let raw,unit;
  try{
    unit=L.StandardFontEmbedder.for(L.StandardFonts.Helvetica).widthOfTextAtSize(value,1);
    if(!(unit*9>width-6))return false;
    raw=L.decodePDFRawStream(stream).getBytes(8193);
  }catch{return false;}
  if(!raw.length||raw.length>8192)return false;
  // Lire comme des octets, le texte de PDF.js est encodé en WinAnsi.
  const text=String.fromCharCode(...raw);
  const match=/\/Helv 9 Tf ([\d. ]+rg 1 0 0 1 0 0 Tm )-?[\d.]+ ([\d.]+) Td (?=\()/.exec(text);
  if(!match||!text.startsWith('/Tx BMC ')||!text.endsWith(' Tj ET Q EMC'))return false;
  const size=Math.floor(100*(width-6)/unit)/100;
  const x=(width-unit*size)/2,y=height/2+(Number(match[2])-height/2)*size/9;
  const adjusted=text.replace(match[0],'/Helv '+size+' Tf '+match[1]+x.toFixed(2)+' '+y.toFixed(2)+' Td ');
  const dict=stream.dict.clone();
  dict.delete(N('Filter'));dict.delete(N('DecodeParms'));
  pdf.context.assign(ref,L.PDFRawStream.of(dict,Uint8Array.from(adjusted,c=>c.charCodeAt(0))));
  return true;
}
async function keepExam3086(pdf,bytes,onPrepared,examLib){
  const observed=typeof onPrepared==='function'?await onPrepared(pdf):null;
  if((examLib&&ajusterClientExamen3096(pdf,examLib))||observed?.nativeWidgetPaletteRestoredV2755===true)return pdf.save({updateFieldAppearances:false,useObjectStreams:true});
  return bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);
}

export async function normalizeEditableFormOnOpen(bytes,providedLibrary,onPrepared){
  const data=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);
  const L=providedLibrary||await pdfLibrary();
  const {PDFDocument,PDFName}=L;
  const pdf=await PDFDocument.load(data,{updateMetadata:false});
  if(isExam3086(pdf))return keepExam3086(pdf,data,onPrepared,L);
  if(isSilo3086(pdf,L)){
    if(!titreSilo3090(pdf,L))return keepExam3086(pdf,data,onPrepared);
    if(typeof onPrepared==='function')await onPrepared(pdf);
    return pdf.save({updateFieldAppearances:false,useObjectStreams:true});
  }
  // Observe this exact repaired document before choosing original bytes or
  // serialization. Only a verified palette-restoration marker forces a save.
  const prepared=async changed=>{const camionChanged=repairLegacyCamionDisplayGeometryV2741(pdf,L);changed=camionChanged||changed;const artChanged=await repairTableArt(pdf,L);changed=changed||artChanged;const captions=pdf.catalog.lookupMaybe(PDFName.of('CDQGeometryV2871'),L.PDFNumber)?.asNumber()===2871?false:fitBacklogStatusCaptionsV2868(pdf,L);changed=normalizeConformityV2823(pdf,L)||captions||changed;const observed=typeof onPrepared==='function'?await onPrepared(pdf):null;return changed||observed?.nativeWidgetPaletteRestoredV2755===true?pdf.save({updateFieldAppearances:false,useObjectStreams:true}):data;};
  if(pdf.catalog.lookupMaybe(PDFName.of('CDQGeometryV2871'),L.PDFNumber)?.asNumber()===2871){
    if(await originalSections3090(data))return prepared(await installerSections3090(pdf,L,data));
    return prepared(alignerFlechesConvoyeur3090(pdf,L)||alignerTremie3090(pdf,L));
  }
  if(pdf.catalog.lookupMaybe(PDFName.of('CDQWeightsV2871'),L.PDFNumber)?.asNumber()===2871&&pdf.getForm().getFieldMaybe('poids_14_06')&&pdf.getForm().getFieldMaybe('classe'))return prepared(false);
  if(pdf.catalog.has(PDFName.of('AcroForm'))&&nativeV34Form(pdf.getForm())||t05Family(pdf,L))return prepared(false);
  const correctedFamilyV2736=approvedReportFamilyV2735(pdf,L);
  if(correctedFamilyV2736){
    const nativeMulti=preserveNativeMultiHeadV2737(pdf,L,correctedFamilyV2736);
    const changed=normalizeTableColumnV2737(pdf,L)|(!nativeMulti&&normalizeMeasurementRulesV2736(pdf,L,correctedFamilyV2736))|normalizeReportVisualV2736(pdf,L,correctedFamilyV2736)|applyEquipmentHeaderGapV2736(pdf,L,correctedFamilyV2736)|compactApprovedFloorToleranceV2739(pdf,L,correctedFamilyV2736);
    return prepared(changed);
  }
  if(approvedReportFamilyV2731(pdf,L))return prepared(false);
  const form=pdf.getForm();
  const floorChanged=normalizeFloorStatusV2691(pdf,L),precisionChanged=normalizePrecisionEquipmentV2691(pdf,L);
  const presentationChanged=await normalizeReportPresentationV2695(pdf,L);
  const decimalsChanged=normalizeDecimalPrecisionV2695(pdf,L);
  const calculationsChanged=normalizeCalculationsV2694(pdf,L);
  if(compactReportReadyV2682(pdf,L)){
    const fontsChanged=await normalizePrecisionFontsV2700(pdf,L);
    const layoutChanged=(await normalizeReportLayoutV2704(pdf,L))|(await normalizeReportLayoutV2713(pdf,L))|(await normalizeReportMicroV2716(pdf,L))|(await normalizeReportTypographyV2719(pdf,L))|(await normalizeReportLayoutV2721(pdf,L))|(await normalizeReportMicroV2725(pdf,L))|(await normalizeReportCorrectionsV2728(pdf,L));
    const headingChanged=pruneInvisibleReportHeadingV2730(pdf,L);
    return prepared(floorChanged||precisionChanged||calculationsChanged||decimalsChanged||presentationChanged||fontsChanged||layoutChanged||headingChanged);
  }
  normalizeReportLayoutV2677(pdf,L);
  const changed=normalizePrecisionAppearanceV2665(pdf,L)|repairReportFormV2676(pdf,L)|compactToleranceActions(pdf,L)|centerSingleLineAppearances(pdf,L)|await alignStatusAppearances(pdf,L);
  normalizeReportLayoutV2677(pdf,L);
  const vesselChanged=normalizeVesselLayoutV2678(pdf,L);
  const equipmentChanged=normalizePrecisionEquipmentV2691(pdf,L);
  const finalCalculationsChanged=normalizeCalculationsV2694(pdf,L);
  const finalPresentationChanged=await normalizeReportPresentationV2695(pdf,L);
  const fontsChanged=await normalizePrecisionFontsV2700(pdf,L);
  const layoutChanged=(await normalizeReportLayoutV2704(pdf,L))|(await normalizeReportLayoutV2713(pdf,L))|(await normalizeReportMicroV2716(pdf,L))|(await normalizeReportTypographyV2719(pdf,L))|(await normalizeReportLayoutV2721(pdf,L))|(await normalizeReportMicroV2725(pdf,L))|(await normalizeReportCorrectionsV2728(pdf,L));
  const headingChanged=pruneInvisibleReportHeadingV2730(pdf,L);
  if(!changed&&!vesselChanged&&!floorChanged&&!precisionChanged&&!equipmentChanged&&!calculationsChanged&&!finalCalculationsChanged&&!decimalsChanged&&!presentationChanged&&!finalPresentationChanged&&!fontsChanged&&!layoutChanged&&!headingChanged&&!rawNeedsAppearanceRepair(data))return prepared(false);
  form.acroForm.dict.set(PDFName.of('NeedAppearances'),pdf.context.obj(false));
  compactReportV2682(pdf,L);
  return prepared(true);
}

// Certains anciens dessins CDQ écrivent « 0.0 Tr ». Poppler exige un entier.
// Reconnaître les flux Flate exacts avant de les ouvrir. Aucun texte client,
// script, masque, profil ni image n'est interprété comme un dessin de texte.
const modesTexte3095=new Map([
  // La mise en place de la trémie inox au premier affichage réécrit son dessin.
  ['ea9f3c58d93ff8052c4f38983c939a6a4dac8baf58f12a6a7dd15c7db868632f',1312],
  ['35b3bb5272c97712c356435ed8b06f07c78a60d30890c9a2e9d4d4743f964ff1',1297],
  ['71f2132ae000b74eb27839adb34a195e49a03ba36b443d95226bc0de73db03e1',1296],
  ['32891ce3d31bbc06074a490ca98b39bb67aa7184b78878add9b398b8f83950de',404],
  ['493cda65645d6ac4e2a0d435ba14b43d52c5e1d47c1a958354f4ac2dfe3f4c09',574],
  ['c43a843dec53f8de66057b8e2064219797ebeff873d33a9c66fccf24304e87b1',7744],
  ['f35a56a1ebb544859235406a2bfc3a77ba4efc000ec178c0525ae71c20cf19be',667],
  ['062eff052f7a0baef66e1e7a791e956d5cf361c3dd3fbe4d1f0d2ece2b577955',1367],
  ['63c8125e4b4495ef3e95d4b53b9e56db6d8b2b60646e579c9f71769c1e1fe4d2',1116],
  ['cb8fae0c2f32a4c12e862017f251abfa3fcdfde5b44fde305f4882f1b3f059ea',9290],
  ['7205650d89e2d33fbbcddd03f06aac2c84f5bcfcdbe10a910158c079f3f2344e',628],
  ['9f6272539d1e031cbdb6767a6e40d24fd1398770945831ed071cbcc7160921d5',8026],
  ['41b5f62a8f21da784a6dd8389a2a91263c66ab48193c9f751b59d5247e3f7a21',481],
  ['4ac46d9612808d37fd9ea3d9e37d5ef78775bc6897621b396fec37e12937f050',8056],
  ['61bb4feb21fff760b3818aa35b77989a4c4219d437fd1d0366727b74e23ee50b',501],
  ['0be64688278fa202dc368aed593a4fc9de0de43f6f3cb280454d84b58fd7a159',1304],
  ['05af12f686e4697ead2379faab0217319ffa9009cd5654c5a878ebc851d05869',1152],
  ['b3dc527cfe0616760455705c5be62d12093d09b30b8cd1fcb945541cc02d7619',9267],
  ['a30f7c06cdfd855265c6cedd55dfb311771d19ea3b0545e85c18ce9861823679',625],
  ['bbe1ad85699a717cd2cc6d534cf8fca995c70017788243cd61d34f2d1952720c',879],
  ['715cf302beb4573a14cf8fddbf249fc55289075fc257f25ccd493e567b0a1fe2',9085],
  ['a8a55d0d96a61738233cf41b80e19f7a34f69085504672a4594ce819d08b3dc5',396],
  ['e5c83c5fff688887f88669e71eebeb6ffeceeea2e5e32c15b57faf1fb4eecc21',396],
  ['6ff28b59571df925a4c5b1aea47562257a6156a0186dff4104058e31def6259d',383],
  ['67f064d222c87f7f5f09e4834c84e7c763c556da3eba1bbc979734670e3516f1',384],
  ['b5580467e2ff0271c0f2e1260b8d069b1769a2bdce3ae6e7dbd04827bf80d466',384],
  ['2ef9db2524fbb30154a9fe35e4d53d6138bd7c14131bf8cc39760de017b3075a',370]
]);
const taillesTexte3095=new Set(modesTexte3095.values());
async function normaliserTr3095(pdf,L){
  if(!globalThis.crypto?.subtle)return;
  const N=L.PDFName.of,ctx=pdf.context,taches=[];
  for(const [ref,obj] of ctx.enumerateIndirectObjects()){
    if(!(obj instanceof L.PDFRawStream)||!taillesTexte3095.has(obj.contents.length)||
       obj.dict.get(N('Subtype'))!==N('Form')||obj.dict.get(N('Filter'))!==N('FlateDecode')||
       obj.dict.has(N('DecodeParms')))continue;
    taches.push(crypto.subtle.digest('SHA-256',obj.contents).then(hash=>{
      const cle=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
      if(modesTexte3095.get(cle)!==obj.contents.length)return;
      const original=L.decodePDFRawStream(obj).decode();
      // Conserver tels quels les octets des polices, accents et tracés.
      const s=String.fromCharCode(...original).replace(/\n0\.0 Tr\n/g,'\n0 Tr\n');
      const stream=ctx.flateStream(Uint8Array.from(s,c=>c.charCodeAt(0)));
      for(const [k,v] of obj.dict.entries())if(k!==N('Length')&&k!==N('Filter'))stream.dict.set(k,v);
      ctx.assign(ref,stream);
    }));
  }
  await Promise.all(taches);
}

export async function saveEditableFormAppearance(bytes,providedLibrary,onPrepared){
  const L=providedLibrary||await pdfLibrary();
  const {PDFDocument,PDFName,PDFArray,StandardFonts}=L;
  const pdf=await PDFDocument.load(bytes,{updateMetadata:false});
  if(isExam3086(pdf))return keepExam3086(pdf,bytes,onPrepared,L);
  alignerFlechesConvoyeur3090(pdf,L);
  alignerTremie3090(pdf,L);
  const form=pdf.getForm();
  // Réinitialiser le formulaire ne doit pas rétablir le type anglais.
  // Seules les copies déjà localisées par le lecteur sont concernées.
  const typeRail=form.getFieldMaybe('type_balance');
  if(typeRail instanceof L.PDFTextField&&typeRail.isReadOnly()&&typeRail.getText()==='Balance sur rail'&&
     typeRail.acroField.dict.lookup(PDFName.of('DV'))?.decodeText?.()==='Balance track scale'&&
     approvedReportFamilyV2735(pdf,L)==='trackscale')
    typeRail.acroField.dict.set(PDFName.of('DV'),L.PDFString.of('Balance sur rail'));
  // Extract save metadata from this already-loaded, repaired document. The
  // observer may restore only the authenticated native widget MK palette.
  const persist=async()=>{applyAuthoredTableGeometryV2935(pdf,L);await repairTableArt(pdf,L);await saveHeaderInk(pdf,L);if(pdf.catalog.lookupMaybe(PDFName.of('CDQGeometryV2871'),L.PDFNumber)?.asNumber()!==2871)fitBacklogStatusCaptionsV2868(pdf,L);normalizeConformityV2823(pdf,L);restoreBacklogCommentBorderV2866(pdf,L);if(typeof onPrepared==='function')await onPrepared(pdf);normalizePdfLayoutBordersV2872(pdf,L);centerSavedChoices3086(pdf,L);centerLocalCounterType3086(pdf,L);centrerMenus3095(pdf,L);await normaliserTr3095(pdf,L);return pdf.save({updateFieldAppearances:false,useObjectStreams:true});};
  // PDF.js saves a dynamically added technician as /V, but does not serialize
  // the dropdown's updated items into /Opt. Keep that exact saved value valid
  // for the next editable opening and other PDF viewers, without replacing the
  // existing options, ResetForm default, permissions or field actions.
  const technician=form.getFieldMaybe('client_technicien')||form.getFieldMaybe('essai_cdq_client_technicien');
  if(typeof technician?.getSelected==='function'&&typeof technician?.getOptions==='function'&&typeof technician?.addOptions==='function'){
    const options=new Set(technician.acroField.getOptions().map(option=>option.value.decodeText())),missing=[];
    for(const value of technician.getSelected())if(typeof value==='string'&&value.length<=1000&&value.trim()&&!options.has(value)){missing.push(value);options.add(value);}
    if(missing.length)technician.addOptions(missing);
  }
  if(isSilo3086(pdf,L)){
    titreSilo3090(pdf,L);
    preserveSiloFrames3086(pdf,L);
    centrerMenus3095(pdf,L,true);
    if(typeof onPrepared==='function')await onPrepared(pdf);
    return pdf.save({updateFieldAppearances:false,useObjectStreams:true});
  }
  // The V34 family adapter returns before the legacy Camion branch.
  // Refresh its native indicator here as well, preserving its original AP/font.
  if(pdf.catalog.lookupMaybe(PDFName.of('CDQWeightsV2871'),L.PDFNumber)?.asNumber()===2871&&pdf.getForm().getFieldMaybe('poids_14_06')&&pdf.getForm().getFieldMaybe('classe')){centerSerializedT05Text(pdf,L,'FRC');form.acroForm.dict.set(PDFName.of('NeedAppearances'),pdf.context.obj(false));return persist();}
  normalizeCamionDisplayV2741(pdf,L);
  if(prepareV34Save(pdf,L)||prepareT05Save(pdf,L))return persist();
  const correctedFamilyV2736=approvedReportFamilyV2735(pdf,L);
  if(correctedFamilyV2736){
    normalizeTableColumnV2737(pdf,L);
    if(!preserveNativeMultiHeadV2737(pdf,L,correctedFamilyV2736))
      normalizeMeasurementRulesV2736(pdf,L,correctedFamilyV2736);
    applyEquipmentHeaderGapV2736(pdf,L,correctedFamilyV2736);
    compactApprovedFloorToleranceV2739(pdf,L,correctedFamilyV2736);
    // PDF.js already saved this indicator's authored native appearance.
    // Normalize only a changed driver, preserving pristine master paint.
    const display=pdf.getForm().getFieldMaybe('_cdq_camion_indicateur_v2741');
    const driver=pdf.getForm().getFieldMaybe('charge_excentricite');
    if(display?.getText&&driver?.getText&&String(display.getText()||'')!==String(driver.getText()||''))normalizeCamionDisplayV2741(pdf,L);
    normalizeReportVisualV2736(pdf,L,correctedFamilyV2736);
    form.acroForm.dict.set(PDFName.of('NeedAppearances'),pdf.context.obj(false));
    return persist();
  }
  if(approvedReportFamilyV2731(pdf,L)){
    form.acroForm.dict.set(PDFName.of('NeedAppearances'),pdf.context.obj(false));
    return persist();
  }
  normalizeFloorStatusV2691(pdf,L);
  normalizeReportLayoutV2677(pdf,L);
  compactToleranceActions(pdf,L);
  normalizePrecisionAppearanceV2665(pdf,L);
  await alignStatusAppearances(pdf,L);

  // Older CDQ saves could leave NeedAppearances=true. Some viewers then paint
  // the saved appearance briefly and subsequently cover it with an empty form
  // control. Keep the actual field values and their saved AP streams authoritative.
  form.acroForm.dict.set(PDFName.of('NeedAppearances'),pdf.context.obj(false));

  // Older editable reports can still contain these display-only duplicate
  // widgets. Remove only the mirrors/tints; retain every actual data field.
  for(const field of [...form.getFields()])if(/^_cdq_(affichage_|v5_teinte)/.test(field.getName())){
    const order=form.acroForm.dict.lookupMaybe(PDFName.of('CO'),PDFArray);
    if(order)for(let i=order.size()-1;i>=0;i--)if(order.get(i).toString()===field.ref.toString())order.remove(i);
    form.removeField(field);
  }

  // A dropdown owns one text appearance. Earlier masters also contained
  // display-only mirror widgets, which produced two displaced copies on save.
  const dropdowns=form.getFields().filter(field=>typeof field.getSelected==='function');
  const font=dropdowns.length?await pdf.embedFont(StandardFonts.HelveticaBold):null;
  for(const field of dropdowns){
    const options=field.acroField.getOptions();
    const text=field.getSelected().map(value=>{const option=options.find(o=>o.value.decodeText()===value);return option?.display?.decodeText()||value;}).join(' + ');
    for(const widget of field.acroField.getWidgets()){
      let rect;try{rect=widget.getRectangle();}catch{continue;}
      const {width:w,height:h}=rect,available=w-2;
      const appearance=widget.dict.lookup(PDFName.of('DA'))||field.acroField.dict.lookup(PDFName.of('DA'));
      let size=Number(/\/\S+\s+([\d.]+)\s+Tf/.exec(appearance?.decodeText?.()||'')?.[1])||11.25,lines=[];
      function wrap(s){
        const result=[];let line='';
        for(const word of text.split(' ')){
          const candidate=line?line+' '+word:word;
          if(line&&font.widthOfTextAtSize(candidate,s)>available){result.push(line);line=word;}
          else line=candidate;
        }
        if(line)result.push(line);
        return result;
      }
      for(;size>3.5;size-=.25){lines=wrap(size);if(lines.length*size*1.15<=h-1&&lines.every(line=>font.widthOfTextAtSize(line,size)<=available))break;}
      lines=wrap(size);
      const commands=[`q 0 0 ${w} ${h} re W n BT /CDQChoice ${size} Tf 0 g`];
      const lineHeight=size*1.15,first=textInkMetrics(lines[0],size),last=textInkMetrics(lines.at(-1),size);
      const top=(h-first.ascent+last.descent-(lines.length-1)*lineHeight)/2+(lines.length-1)*lineHeight;
      lines.forEach((line,i)=>{
        const x=(w-font.widthOfTextAtSize(line,size))/2;
        commands.push(`1 0 0 1 ${Math.max(1,x)} ${top-i*lineHeight} Tm ${font.encodeText(line)} Tj`);
      });
      commands.push('ET Q');
      const stream=pdf.context.flateStream(commands.join('\n'),{
        Type:'XObject',Subtype:'Form',BBox:[0,0,w,h],Resources:{Font:{CDQChoice:font.ref}}
      });
      widget.dict.set(PDFName.of('AP'),pdf.context.obj({N:pdf.context.register(stream)}));
    }
  }

  // Never flatten the client master. PDF.js has already serialized values and
  // appearances for edited fields; preserve those streams and every widget.
  centerSingleLineAppearances(pdf,L);
  repairReportFormV2676(pdf,L);
  normalizeReportLayoutV2677(pdf,L);
  normalizeVesselLayoutV2678(pdf,L);
  normalizePrecisionEquipmentV2691(pdf,L);
  normalizeCalculationsV2694(pdf,L);
  normalizeDecimalPrecisionV2695(pdf,L);
  await normalizeReportPresentationV2695(pdf,L);
  compactReportV2682(pdf,L);
  await normalizePrecisionFontsV2700(pdf,L);
  await normalizeReportLayoutV2704(pdf,L);
  await normalizeReportLayoutV2713(pdf,L);
  await normalizeReportMicroV2716(pdf,L);
  await normalizeReportTypographyV2719(pdf,L);
  await normalizeReportLayoutV2721(pdf,L);
  await normalizeReportMicroV2725(pdf,L);
  await normalizeReportCorrectionsV2728(pdf,L);
  pruneInvisibleReportHeadingV2730(pdf,L);
  return persist();
}


// Les listes d'étalons utilisent Tm pour chaque ligne. Les autres menus
// utilisent Td. Garder les glyphes écrits par PDF.js, y compris les alias
// (12 mois affiché 1 an). Ne jamais reconstruire le texte à partir de /V.
const choixCentres3095=new Set([
  'type_plateau','frequence_etalonnage','legal_pour_commerce','unite_mesure','client_technicien','etalon_utilise',
  'essai_cdq_frequence_etalonnage','essai_cdq_legal_commerce','essai_cdq_unite','essai_cdq_client_technicien','essai_cdq_etalon_utilise'
]);
function centrerMenus3095(pdf,L,silo=false){
  const N=L.PDFName.of;
  if(pdf.catalog.lookupMaybe(N('CDQGeometryV2871'),L.PDFNumber)?.asNumber()!==2871)return;
  const poids=pdf.catalog.lookupMaybe(N('CDQWeightsV2871'),L.PDFNumber)?.asNumber()===2871;
  const police=poids?'FRCB':'FUniform';
  for(const champ of pdf.getForm().getFields()){
    const nom=champ.getName(),identifiant=silo&&nom==='identification_balance';
    if(!identifiant&&!(poids?nom==='frequence'||nom==='reference_01_02':choixCentres3095.has(nom)))continue;
    if(identifiant?!(champ instanceof L.PDFTextField):!(champ instanceof L.PDFDropdown||champ instanceof L.PDFOptionList))continue;
    for(const widget of champ.acroField.getWidgets()){
      const attribut=key=>widget.dict.lookup(N(key))??champ.acroField.dict.lookup(N(key));
      if(attribut('Q')?.asNumber?.()!==1||attribut('DA')?.decodeText?.()!=='/'+police+' 9.5 Tf 0 g')continue;
      const ap=widget.dict.lookupMaybe(N('AP'),L.PDFDict),flux=ap?.lookupMaybe(N('N'),L.PDFRawStream);
      if(!flux||flux.dict.has(N('Matrix')))continue;
      // PDF.js compresse parfois la liste d'étalons sur deux lignes.
      const compresse=flux.dict.has(N('Filter'));
      if(compresse&&(!['etalon_utilise','essai_cdq_etalon_utilise'].includes(nom)||
        flux.dict.lookup(N('Filter'))!==N('FlateDecode')||flux.dict.has(N('DecodeParms'))))continue;
      const {width,height}=widget.getRectangle(),box=flux.dict.lookup(N('BBox'))?.asArray?.();
      if(box?.length!==4||![0,0,width,height].every((v,i)=>Math.abs(v-box[i].asNumber?.())<.02))continue;
      const font=flux.dict.lookup(N('Resources'))?.lookup(N('Font'))?.lookup(N(police));
      const widths=font?.lookup(N('Widths')),first=font?.lookup(N('FirstChar'))?.asNumber?.();
      if(!(widths instanceof L.PDFArray)||!Number.isInteger(first))continue;
      let raw=flux.getContents();
      if(raw.length>8192)continue;
      if(compresse){
        try{raw=L.decodePDFRawStream(flux).getBytes(8193);}catch{continue;}
        if(raw.length>8192)continue;
      }
      const src=String.fromCharCode(...raw);
      if(!src.startsWith('/Tx BMC q ')&&!src.startsWith('/Tx BMC q\n'))continue;
      const bloc=/BT \/(FRCB|FUniform) ([\d.]+) Tf 0 g 1 0 0 1 ([-\d.]+) ([-\d.]+) Tm (?:([-\d.]+) ([-\d.]+) Td )?(\((?:\\[\s\S]|[^\\()])*\)|<[\da-fA-F]+>) Tj ET/g;
      const texte=src.replace(bloc,(original,face,taille,mx,my,dx,dy,token)=>{
        if(face!==police||dx!==undefined&&(Number(mx)!==0||Number(my)!==0))return original;
        const codes=(token[0]==='('?L.PDFString.of(token.slice(1,-1)):L.PDFHexString.of(token.slice(1,-1))).asBytes();
        let somme=0;
        for(const code of codes)somme+=widths.lookup(code-first)?.asNumber?.()??NaN;
        const largeur=somme/1000,pt=Math.min(Number(taille),(width-3)/largeur);
        if(!Number.isFinite(largeur)||!(largeur>0&&pt>0))return original;
        const x=(width-largeur*pt)/2;
        if(Math.abs(x-Number(dx??mx))<.02&&pt===Number(taille))return original;
        const format=n=>String(Number(n.toFixed(5)));
        const y=Number(dy??my)+(Number(taille)-pt)*.36;
        const placement=dx===undefined?format(x)+' '+format(y)+' Tm':'0 0 Tm '+format(x)+' '+format(y)+' Td';
        return 'BT /'+face+' '+(pt===Number(taille)?taille:format(pt))+' Tf 0 g 1 0 0 1 '+placement+' '+token+' Tj ET';
      });
      if(texte===src)continue;
      // Le flux peut être partagé. Ne remplacer que l'apparence du widget ciblé.
      const copie=ap.clone(),contenu=Uint8Array.from(texte,c=>c.charCodeAt(0));
      const dictionnaire=flux.dict.clone();
      if(compresse)dictionnaire.delete(N('Filter'));
      copie.set(N('N'),pdf.context.register(L.PDFRawStream.of(dictionnaire,contenu)));
      widget.dict.set(N('AP'),copie);
    }
  }
}

// CDQ_CENTRAGE_CHOIX_3086_DEBUT
// Flux de sauvegarde PDF.js des sept présentations validées. Un flux d'origine,
// un alignement déjà correct ou une autre famille reste strictement intact.
function centerSavedChoices3086(pdf,L){
  const N=L.PDFName.of,tag=pdf.catalog.lookup(N('CDQApprovedReportV2735'));
  if(!(tag instanceof L.PDFDict)||pdf.getPageCount()!==1)return;
  const family=tag.lookup(N('Family'))?.decodeText?.();
  const plan={
    table:['7e668cac3d8417d6edd68349938db91141bea657f92c2f07e3c34c9765ea58c8','Balance de table'],
    cuve4:['db6326b186d54cd83f2840734adc505c4fc538576ca3991d1f2d7beb5084d2a9','Balance à cuve'],
    tremie4:['8d62ea3768a51ec1a000ab047384151dc4fa4a90d557c1cc9ecd0794b638139e','Balance trémie']
  };
  if(!Object.hasOwn(plan,family)||tag.lookup(N('Revision'))?.asNumber?.()!==2735||
    tag.lookup(N('SourceSHA256'))?.decodeText?.()!==plan[family][0])return;
  const form=pdf.getForm(),table=family==='table';
  const field=form.getFieldMaybe(table?'colonne':'points_test'),type=form.getFieldMaybe('type_balance');
  if(!(field instanceof L.PDFDropdown)||field.acroField.getFlags()!==(table?67239936:131072))return;
  const names=table?['Sans','Avec']:['3 points','4 points'],options=field.acroField.getOptions();
  if(options.length!==2||!names.every((v,i)=>options[i].value.decodeText()===v&&options[i].display?.decodeText()===v))return;
  const selected=field.getSelected(),label=selected[0],kind=table?type?.getSelected?.()?.[0]:type?.getText?.();
  if(selected.length!==1||!names.includes(label)||
    !(kind===plan[family][1]||table&&kind==='Balance compteuse'&&label==='Sans'))return;
  const widgets=field.acroField.getWidgets();
  if(widgets.length!==1)return;
  const widget=widgets[0],props=field.acroField.dict;
  const value=key=>widget.dict.lookup(N(key))??props.lookup(N(key));
  if(value('Q')?.asNumber?.()!==1||value('DA')?.decodeText?.()!=='/FUniform 9.5 Tf 0 g')return;
  const rect=widget.getRectangle(),w=table?61.20481:106.37729,near=(a,b)=>Math.abs(a-b)<.001;
  if(!near(rect.width,w)||!near(rect.height,14.5)||!near(rect.x,table?293.36643:278.8281)||
    !near(rect.y,table?(label==='Sans'?518.28646:502.286452):512.45968))return;
  const ref=widget.dict.lookup(N('AP'))?.get?.(N('N'));
  if(!(ref instanceof L.PDFRef))return;
  const stream=pdf.context.lookup(ref);
  if(!(stream instanceof L.PDFRawStream)||stream.dict.has(N('Filter'))||stream.dict.has(N('Matrix')))return;
  const box=stream.dict.lookup(N('BBox'))?.asArray?.();
  if(box?.length!==4||![0,0,w,14.5].every((x,i)=>near(box[i].asNumber?.(),x)))return;
  const src='/Tx BMC q BT /FUniform 9.5 Tf 0 g 1 0 0 1 0 0 Tm 2 4 Td ('+label+') Tj ET Q EMC';
  const raw=stream.getContents();
  if(raw.length!==src.length||!raw.every((c,i)=>src.charCodeAt(i)===c))return;
  const font=stream.dict.lookup(N('Resources'))?.lookup?.(N('Font'))?.lookup?.(N('FUniform'));
  if(font?.lookup?.(N('BaseFont'))?.toString()!=='/RobotoCondensed-Bold'||
    font.lookup(N('Encoding'))?.toString()!=='/WinAnsiEncoding')return;
  const widths=font.lookup(N('Widths')),first=font.lookup(N('FirstChar'))?.asNumber?.();
  if(!(widths instanceof L.PDFArray)||!Number.isInteger(first))return;
  let units=0;
  for(const c of label)units+=widths.lookup(c.charCodeAt(0)-first)?.asNumber?.()??NaN;
  const x=((rect.width-units*9.5/1000)/2).toFixed(2);
  if(x!==(table?(label==='Sans'?'21.31':'21.17'):'37.83'))return;
  // Les flux d'apparence sont individuels. Ne jamais modifier une ressource
  // réutilisée par un autre champ, ni ajouter un deuxième dessin au-dessus.
  let used=0;
  for(const a of pdf.getPage(0).node.Annots()?.asArray()||[]){
    if(pdf.context.lookup(a)?.lookup?.(N('AP'))?.get?.(N('N'))===ref)used++;
  }
  if(used!==1)return;
  const next=src.replace('Tm 2 4 Td','Tm '+x+' 4 Td');
  pdf.context.assign(ref,L.PDFRawStream.of(stream.dict.clone(),new TextEncoder().encode(next)));
}
// CDQ_CENTRAGE_CHOIX_3086_FIN

// Copie locale seulement. La Table ordinaire et les autres familles restent intactes.
function centerLocalCounterType3086(pdf,L){
  const N=L.PDFName.of,tag=pdf.catalog.lookup(N('CDQApprovedReportV2735'));
  if(!(tag instanceof L.PDFDict)||tag.lookup(N('Family'))?.decodeText?.()!=='table'||
    tag.lookup(N('Revision'))?.asNumber?.()!==2735||pdf.getPageCount()!==1||
    tag.lookup(N('SourceSHA256'))?.decodeText?.()!=='7e668cac3d8417d6edd68349938db91141bea657f92c2f07e3c34c9765ea58c8')return;
  const form=pdf.getForm(),field=form.getFieldMaybe('type_balance'),column=form.getFieldMaybe('colonne');
  if(!(field instanceof L.PDFDropdown)||field.ref.objectNumber!==142||!(column instanceof L.PDFDropdown))return;
  const choices=['Balance de table','Balance compteuse'],options=field.acroField.getOptions();
  const kind=field.getSelected(),mode=column.getSelected();
  if(options.length!==2||!choices.every((v,i)=>options[i].value.decodeText()===v&&options[i].display?.decodeText()===v)||
    kind.length!==1||kind[0]!==choices[1]||mode.length!==1||mode[0]!=='Sans')return;
  const widgets=field.acroField.getWidgets(),dict=field.acroField.dict;
  if(widgets.length!==1||dict!==widgets[0].dict||field.acroField.getFlags()!==67239936||
    dict.lookup(N('Q'))?.asNumber?.()!==1||dict.lookup(N('DA'))?.decodeText?.()!=='/FUniform 9.5 Tf 0 g')return;
  const rect=widgets[0].getRectangle(),near=(a,b)=>Math.abs(a-b)<.001;
  if(!near(rect.width,131.0109)||!near(rect.height,14.5)||!near(rect.x,158.33548)||
    !near(rect.y,518.28646))return;
  const ref=dict.lookup(N('AP'))?.get?.(N('N'));
  if(!(ref instanceof L.PDFRef))return;
  const stream=pdf.context.lookup(ref);
  if(!(stream instanceof L.PDFRawStream)||stream.dict.has(N('Filter'))||stream.dict.has(N('Matrix')))return;
  const box=stream.dict.lookup(N('BBox'))?.asArray?.();
  if(box?.length!==4||![0,0,131.0109,14.5].every((x,i)=>near(box[i].asNumber?.(),x)))return;
  const src='/Tx BMC q BT /FUniform 9.5 Tf 0 g 1 0 0 1 0 0 Tm 2 4 Td ('+kind[0]+') Tj ET Q EMC';
  const raw=stream.getContents();
  if(raw.length!==src.length||!raw.every((c,i)=>src.charCodeAt(i)===c))return;
  const font=stream.dict.lookup(N('Resources'))?.lookup?.(N('Font'))?.lookup?.(N('FUniform'));
  if(font?.lookup?.(N('BaseFont'))?.toString()!=='/RobotoCondensed-Bold'||
    font.lookup(N('Encoding'))?.toString()!=='/WinAnsiEncoding')return;
  const widths=font.lookup(N('Widths')),first=font.lookup(N('FirstChar'))?.asNumber?.();
  if(!(widths instanceof L.PDFArray)||!Number.isInteger(first))return;
  let units=0;
  for(const c of kind[0])units+=widths.lookup(c.charCodeAt(0)-first)?.asNumber?.()??NaN;
  const x=Number(((rect.width-units*9.5/1000)/2).toFixed(5));
  if(x!==28.35095)return;
  // Un seul propriétaire et un seul objet, sans recouvrement ni nouvelle ressource.
  let used=0;
  for(const a of pdf.getPage(0).node.Annots()?.asArray()||[]){
    if(pdf.context.lookup(a)?.lookup?.(N('AP'))?.get?.(N('N'))===ref)used++;
  }
  if(used!==1)return;
  const next=src.replace('Tm 2 4 Td','Tm '+x+' 4 Td');
  pdf.context.assign(ref,L.PDFRawStream.of(stream.dict.clone(),new TextEncoder().encode(next)));
}

// Backward-compatible export used by older tests/modules.
export async function saveKitAppearance(bytes,providedLibrary){
  return saveEditableFormAppearance(bytes,providedLibrary);
}

