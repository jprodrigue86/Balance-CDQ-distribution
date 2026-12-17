// Local to a single synchronous appearance pass. Fields can change values,
// flags and widgets here, but these adapters never add or rename fields.
// Return the native first match and native errors for missing required fields.
function appearanceFields3007(form){
  const fields=form.getFields(), first=new Map();
  for(const field of fields){
    const name=field.getName();
    if(!first.has(name))first.set(name,field);
  }
  return {
    acroForm:form.acroForm,
    getFields:()=>fields.slice(),
    getFieldMaybe:name=>first.get(name),
    getField:name=>first.get(name)??form.getField(name)
  };
}
import {conclusionRows} from './conclusion-detail-2946.mjs';
import {authoredUniformPdfTextStyleV2935} from './reader-authored-text-v2935.mjs';
import {isCorrectionReadingV2736} from './reader-measurements-v2736.mjs';
import {cdqPlainProblemLabelV3,cdqProblemCaptionV3,cdqFitDetailTextV2864,cdqFitTrialTextV4,cdqTrialTextSpecV4,cdqWinAnsiCodeV4} from './reader-choices-v2572.mjs';
function nativeTrialChoiceAppearanceV2(pdf,form,L,field,text){
  const N=L.PDFName.of,dr=form.acroForm.dict.lookupMaybe(N('DR'),L.PDFDict);
  const authored=authoredUniformPdfTextStyleV2935(pdf,form,L,field);
  const fonts=dr?.lookupMaybe(N('Font'),L.PDFDict),fontRef=authored?.fontRef||fonts?.get(N('FRC')),fontName=authored?.fontName||'FRC';
  const font=fontRef?pdf.context.lookup(fontRef,L.PDFDict):null;
  if(!font||font.lookup(N('Encoding'))?.toString()!=='/WinAnsiEncoding')return false;
  const first=font.lookup(N('FirstChar'),L.PDFNumber).asNumber(),widths=font.lookup(N('Widths'),L.PDFArray);
  const codes=value=>Array.from(value,cdqWinAnsiCodeV4);
  const valid=value=>codes(value).every(code=>code!==null&&code>=first&&code-first<widths.size());
  const textWidth=(value,size)=>codes(value).reduce((sum,code)=>sum+(code===null?500:widths.lookup(code-first,L.PDFNumber).asNumber()),0)*size/1000;
  if(!valid(String(text).replace(/[\r\n\t]/g,' ')))return false;
  const color=(array,stroke=false)=>{
    if(!(array instanceof L.PDFArray)||![1,3,4].includes(array.size()))return '';
    const values=Array.from({length:array.size()},(_,i)=>array.lookup(i,L.PDFNumber).asNumber());
    const op={1:'g',3:'rg',4:'k'}[values.length];return values.join(' ')+' '+(stroke?op.toUpperCase():op);
  };
  const spec=cdqTrialTextSpecV4(field.getName());
  for(const widget of field.acroField.getWidgets()){
    const {width:w,height:h}=widget.getRectangle();
    const da=(widget.dict.lookup(N('DA'))||field.acroField.dict.lookup(N('DA')))?.decodeText?.()||'';
    const nativeSize=(widget.dict.lookupMaybe(N('CDQAutoFitBaseSize'),L.PDFNumber)||field.acroField.dict.lookupMaybe(N('CDQAutoFitBaseSize'),L.PDFNumber))?.asNumber();
    const base=authored?.base||nativeSize||spec?.base||Number(/\/FRC\s+([\d.]+)\s+Tf/.exec(da)?.[1]);
    if(!(base>0))return false;
    const fit=field.getName()==='essai_cdq_problemes_detail'?cdqFitDetailTextV2864(text,w,h,base,textWidth):cdqFitTrialTextV4(text,w,h,base,!!spec?.multiline,textWidth),size=fit.size;
    const align=(widget.dict.lookup(N('Q'))||field.acroField.dict.lookup(N('Q')))?.asNumber?.()??0;
    const mk=widget.dict.lookupMaybe(N('MK'),L.PDFDict),bs=widget.dict.lookupMaybe(N('BS'),L.PDFDict);
    const fill=color(mk?.lookup(N('BG'))),stroke=color(mk?.lookup(N('BC')),true),border=bs?.lookup(N('W'))?.asNumber?.()??0;
    const commands=['/Tx BMC q'];
    if(fill)commands.push(fill+` 0 0 ${w} ${h} re f`);
    if(stroke&&border>0)commands.push(stroke+` ${border} w ${border/2} ${border/2} ${w-border} ${h-border} re S`);
    const clip=fit.lineHeight===1.03?.2:1;commands.push(`${clip} ${clip} ${Math.max(0,w-2*clip)} ${Math.max(0,h-2*clip)} re W n`);
    const split=field.getName()==='essai_cdq_problemes_detail' && pdf.catalog.lookupMaybe(N('CDQConclusionV2946'),L.PDFNumber)?.asNumber()===2946
      ?conclusionRows(text,w,h,textWidth):null;
    if(split){
      for(const row of split){
        const encoded='<'+codes(row.text).map(code=>code.toString(16).padStart(2,'0')).join('')+'>';
        commands.push('BT',`/${fontName} ${row.size} Tf 0 g`,`1 0 0 1 ${row.x} ${h-row.y} Tm ${encoded} Tj`,'ET');
      }
    }else{
    const rowBaseline3013=authored&&!spec?.multiline&&spec
      ?h/2-base*(field.getName()==='essai_cdq_commentaire'?746:700)/2048
      :null;
    const firstY=rowBaseline3013!==null?rowBaseline3013:spec?.multiline?h-(fit.padding??3)-size*(fit.ascent??.83):(h-size)/2+size*.22;
    fit.lines.forEach((line,index)=>{
      const length=textWidth(line,size),x=align===1?(w-length)/2:align===2?w-3-length:3,y=firstY-index*size*(fit.lineHeight??1.19);
      const encoded='<'+codes(line).map(code=>code.toString(16).padStart(2,'0')).join('')+'>';
      commands.push('BT',`/${fontName} ${size.toFixed(3)} Tf 0 g`,`1 0 0 1 ${x.toFixed(3)} ${y.toFixed(3)} Tm ${encoded} Tj`,'ET');
    });
    }
    commands.push('Q EMC');
    const stream=pdf.context.flateStream(commands.join('\n'),{
      Type:'XObject',Subtype:'Form',BBox:[0,0,w,h],Resources:{Font:{[fontName]:fontRef}}
    });
    widget.dict.set(N('AP'),pdf.context.obj({N:pdf.context.register(stream)}));
    // Keep the authoring size independent of each currently fitted appearance.
    if(spec)widget.dict.set(N('DA'),L.PDFString.of(`/${fontName} ${base.toFixed(3)} Tf 0 g`));
  }
  return true;
}
function fitTrialTextAppearancesV4(pdf,form,L){
  const menu=form.getFieldMaybe('essai_cdq_probleme_constate');
  if(menu?.isMultiselect?.()!==true)return;
  for(const field of form.getFields()){
    if(!cdqTrialTextSpecV4(field.getName()))continue;
    let text;
    if(field.getName()==='essai_cdq_probleme_constate'){
      const options=field.acroField.getOptions();
      text=field.getSelected().map(value=>{const option=options.find(item=>item.value.decodeText()===value);return cdqPlainProblemLabelV3(option?.display?.decodeText()||value);});
      text=cdqProblemCaptionV3(text,Infinity,10.008).text;
    }else if(typeof field.getText==='function')text=field.getText()||'';
    else continue;
    nativeTrialChoiceAppearanceV2(pdf,form,L,field,text);
  }
}

function persistTrialProblemReadOnlyV2(form){
  const menu=form.getFieldMaybe('essai_cdq_probleme_constate');
  if(menu?.isMultiselect?.()!==true||typeof menu.getSelected!=='function')return;
  const selected=menu.getSelected().filter(value=>value&&value!=='aucun');
  const invalid=selected.some(value=>value.replace(/_corrige$/,'')!=='niveau'),unresolved=selected.some(value=>!value.endsWith('_corrige'));
  for(const field of form.getFields()){
    const name=field.getName();
    if(!isCorrectionReadingV2736(name))continue;
    const before=/_avant_correction(?:_2)?$|(?:^|_)excentricite_avant_|_AvantCorrection$/.test(name);
    const nativeHiddenLock=!name.startsWith('essai_cdq_')&&field.isReadOnly()&&field.acroField.getWidgets().every(widget=>(widget.getFlags()&(2|32))!==0);
    const blocked=nativeHiddenLock||invalid&&(before||unresolved);
    // PDF.js serializes the values but can omit runtime readonly changes.
    // Persist only this trial schema's measurement policy in native /Ff.
    if(blocked)field.enableReadOnly();else field.disableReadOnly();
  }
}


// Acrobat stores multiple choice values in /V and their corresponding
// ordered /Opt indices in /I. PDF.js retains /V but may leave a stale /I
// containing only the first item; its next render then shows one selected kit.
// Repair only this authored V34 multiselect, without changing any /V value.
function repairV34KitIndices(pdf,form,L){
  const kit=form.getFieldMaybe('essai_cdq_etalon_utilise');
  if(!kit?.isMultiselect?.()||typeof kit.getSelected!=='function')return;
  const selected=kit.getSelected();
  const options=kit.acroField.getOptions();
  const indices=selected.map(value=>options.findIndex(option=>option.value.decodeText()===value));
  if(indices.some(index=>index<0)||new Set(indices).size!==indices.length)throw Error('V34 kit choices do not match approved PDF options.');
  const ordered=[...indices].sort((a,b)=>a-b);
  kit.acroField.dict.set(L.PDFName.of('I'),pdf.context.obj(ordered));
}

// V28.71: a listbox AP shows its first options even with /V=[]. Paint only
// this native kit's selected labels, retaining its font and PDF resources.
function repairV34KitAppearanceV2871(pdf,form,L){
  const kit=form.getFieldMaybe('essai_cdq_etalon_utilise');
  if(!kit?.isMultiselect?.()||typeof kit.getSelected!=='function')return;
  const N=L.PDFName.of,options=kit.acroField.getOptions();
  const text=kit.getSelected().map(value=>{
    const option=options.find(item=>item.value.decodeText()===value);
    if(!option)throw Error('V34 kit choices do not match approved PDF options.');
    return cdqPlainProblemLabelV3(option.display?.decodeText()||value);
  }).join(' + ');
  const widgets=kit.acroField.getWidgets();
  // Unknown historical widget/font layouts keep their existing save behavior.
  if(widgets.length!==1)return;
  const fontRef=form.acroForm.dict.lookupMaybe(N('DR'),L.PDFDict)?.lookupMaybe(N('Font'),L.PDFDict)?.get(N('FRC'));
  const originals=widgets.map(widget=>{
    const ap=widget.dict.lookupMaybe(N('AP'),L.PDFDict),normal=ap?.lookup(N('N'));
    const resources=normal?.dict?.get(N('Resources'));
    const existingFont=normal?.dict?.lookupMaybe(N('Resources'),L.PDFDict)?.lookupMaybe(N('Font'),L.PDFDict)?.get(N('FRC'));
    if(resources&&existingFont?.toString()!==fontRef?.toString())return null;
    return {widget,ap,normal,resources};
  });
  if(originals.some(item=>!item)||!nativeTrialChoiceAppearanceV2(pdf,form,L,kit,text))return;
  for(const {widget,ap,normal,resources} of originals){
    const replacement=widget.dict.lookup(N('AP'),L.PDFDict).get(N('N'));
    const stream=pdf.context.lookup(replacement);
    if(resources)stream.dict.set(N('Resources'),resources);
    for(const key of ['BBox','Matrix'])if(normal?.dict?.has(N(key)))stream.dict.set(N(key),normal.dict.get(N(key)));
    if(ap){const retained=ap.clone();retained.set(N('N'),replacement);widget.dict.set(N('AP'),retained);}
  }
}

export function nativeV34Form(form){return form.getFieldMaybe('essai_cdq_probleme_constate')?.isMultiselect?.()===true&&!!form.getFieldMaybe('essai_cdq__recalcul')&&!!form.getFieldMaybe('essai_cdq_client_nom');}

// Numeric and status glyph extents of CDQForm2918 / FUniform, in 2048 em units.
// Include the tail of a decimal comma and the accent of N/É.
const cdqEccentricName3013=/^(?:essai_cdq_)?(?:excentricite_(?:avant|apres)_.+|B4_.+_(?:Avant|Apres)Correction)$/;
const cdqEccentricBounds3013={
 '0':[-20,1476],'1':[0,1459],'2':[0,1477],'3':[-20,1477],'4':[0,1456],
 '5':[-20,1456],'6':[-20,1472],'7':[0,1456],'8':[-20,1477],'9':[-15,1477],
 '+':[146,1206],'-':[508,741],'.':[-11,298],',':[-366,246],
 O:[-20,1476],L:[0,1456],N:[0,1456],'/':[-125,1456],'É':[0,1849]
};
function cdqEccentricInk3013(text){
  let low=Infinity,high=-Infinity;
  for(const c of String(text??'').trim()){
    const box=cdqEccentricBounds3013[c];
    if(!box)continue;
    low=Math.min(low,box[0]);high=Math.max(high,box[1]);
  }
  return Number.isFinite(low)?(low+high)/2048:1400/2048;
}

// Only the vertical displacement of the native, single-line PDF.js appearance
// changes. Preserve its text (including display formatting), clip, font, colours
// and horizontal advance. A blank or an unfamiliar appearance is left intact.
function cdqEccentricAppearance3013(pdf,form,L){
  const N=L.PDFName.of;
  const face=form.acroForm.dict.lookupMaybe(N('DR'),L.PDFDict)
      ?.lookupMaybe(N('Font'),L.PDFDict)?.lookupMaybe(N('FUniform'),L.PDFDict);
  if(face?.get(N('BaseFont'))?.toString()!=='/RobotoCondensed-Bold'||
      face.get(N('Encoding'))?.toString()!=='/WinAnsiEncoding')return;
  for(const field of form.getFields()){
    if(!cdqEccentricName3013.test(field.getName())||!field.getText?.())continue;
    for(const widget of field.acroField.getWidgets()){
      const ap=widget.dict.lookupMaybe(N('AP'),L.PDFDict),old=ap?.lookup(N('N'));
      if(!(old instanceof L.PDFRawStream))continue;
      const source=Array.from(L.decodePDFRawStream(old).decode(),c=>String.fromCharCode(c)).join('');
      const match=/\/FUniform\s+([\d.]+)\s+Tf\s+[^()]*?1\s+0\s+0\s+1\s+0\s+0\s+Tm\s+[-.\d]+\s+([-.\d]+)(\s+Td\s+\(([\d\s\u00a0NOÉL/.,+\-]+)\)\s+Tj\s+ET)/.exec(source);
      if(!match||source.match(/\bBT\b/g)?.length!==1)continue;
      const size=Number(match[1]),height=widget.getRectangle().height;
      if(!(size>0&&height>=size))continue;
      const y=(height-size*cdqEccentricInk3013(match[4]))/2;
      if(Math.abs(y-Number(match[2]))<.00001)continue;
      const end=match.index+match[0].length-match[3].length;
      const corrected=source.slice(0,end-match[2].length)+y.toFixed(5)+source.slice(end);
      const next=pdf.context.flateStream(Uint8Array.from(corrected,c=>c.charCodeAt(0)));
      for(const [key,value] of old.dict.entries())
        if(!['/Length','/Filter','/DecodeParms'].includes(key.toString()))next.dict.set(key,value);
      const fresh=ap.clone();fresh.set(N('N'),pdf.context.register(next));widget.dict.set(N('AP'),fresh);
    }
  }
}
export function prepareV34Save(pdf,L){const form=appearanceFields3007(pdf.getForm());if(form.getFieldMaybe('essai_cdq_probleme_constate')?.isMultiselect?.()!==true||!form.getFieldMaybe('essai_cdq__recalcul'))return false;persistTrialProblemReadOnlyV2(form);repairV34KitIndices(pdf,form,L);fitTrialTextAppearancesV4(pdf,form,L);cdqEccentricAppearance3013(pdf,form,L);repairV34KitAppearanceV2871(pdf,form,L);form.acroForm.dict.set(L.PDFName.of('NeedAppearances'),pdf.context.obj(false));return nativeV34Form(form);}
