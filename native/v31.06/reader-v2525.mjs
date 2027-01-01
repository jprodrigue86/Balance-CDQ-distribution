import {calculTiret3086} from './reader-conformity-v2823.mjs';
import {nombreSections3090,verifierSections3090,adapterSections3090} from './reader-sections-v3090.mjs';
import {nombrePattes3090,transfererSilo3090,modelePattes3090,verifierOrigine3090,liaisonPattes3090} from './reader-silo-points-v3090.mjs';
import {protegerSiloSansPreuve} from './bris-silo-v3087.mjs';
import {displayHeaderInk} from './reader-header-ink.mjs';
import {suivreBris3013,repriseBris3013} from './bris-3013.mjs';
import {weightNextDate as cdqNextDate3012} from './reader-weights-v2871.mjs';
// Prepare the PDF library only after this editable document is ready.
// No field, document bytes, validation, or acknowledgement are sent here.
function prepareFirstSave3007(work,workEpoch,generation){
  if(readOnly||staticDocumentV2788||typeof Worker!=='function')return;
  const opened=doc;
  function idle(){
    try{
      if(!opened||doc!==opened||generation!==documentGenerationV2730||opening||closed||saving||readOnly||
         staticDocumentV2788||document.hidden||resumeSavedV2767?.conflict||touch?.active)return;
      const status=work.stats();
      if(status.epoch!==workEpoch||status.worker||status.pending)return;
      void work.warm().catch(()=>{});
    }catch{/* The ordinary save path can initialize independently. */}
  }
  try{
    if(typeof requestIdleCallback==='function')requestIdleCallback(idle,{timeout:1800});
    else setTimeout(idle,500);
  }catch{/* An unavailable scheduler must not affect opening. */}
}
// Bounded durations only. No client, file, field, email, URL or document data.
function cdqPerfReader3025(){
  try {
    if(parent===window||parent.location.origin!==location.origin)return;
    if(parent.cdqPerf)return parent.cdqPerf;
    const selector=parent.document.getElementById('app')?.contentWindow;
    if(selector?.location.origin===location.origin)return selector.cdqPerf;
  } catch {}
}
let cdqPerfPending3025;
function cdqPerfFinish3025(state){
  const token=cdqPerfPending3025;
  cdqPerfPending3025=undefined;
  try { if(token!=null) cdqPerfReader3025()?.end(token,state); } catch {}
}
const timing3007=[];
let lastPhase3007='',phaseStart3007=0,openingStart3007=0;
function phase3007(next){
  const now=performance.now();
  if(next==='preparing'){lastPhase3007='';openingStart3007=now;}
  if(lastPhase3007)timing3007.push({phase:lastPhase3007,ms:Math.round(now-phaseStart3007)});
  if(next==='ready'){
    timing3007.push({phase:'ready',ms:Math.round(now-openingStart3007)});
    try { cdqPerfReader3025()?.measure('pdfOpen',timing3007[timing3007.length-1].ms,'local','ok'); } catch {}
    lastPhase3007='';
  }else lastPhase3007=next;
  phaseStart3007=now;
  if(timing3007.length>64)timing3007.splice(0,timing3007.length-64);
}
window.cdqReaderTimings3007=()=>timing3007.map(v=>({...v}));
import {acquireRetirementReader} from './offline-retirement-lock-v186.mjs';
let releaseRetirementReaderV186=()=>{};
import {isWeightsV6FieldsV2866 as contactWeightForm,weightsCreationIdentityV2866 as contactWeightValues} from './report-field-aliases-v2819.mjs';
import {LAYOUT2950} from './working-layout-2950.mjs';
import {LAYOUT2949} from './working-layout-2949.mjs';
import {LAYOUT2946} from './working-layout-2946.mjs';
import {showConclusionRows} from './conclusion-detail-2946.mjs';
import {LAYOUT2940} from './working-layout-2940.mjs';
import {authoredUniformTrialTextSpecV2935} from './reader-authored-text-v2935.mjs';
import {LAYOUT2935} from './working-layout-2935.mjs';
const authoredTemplateSHAsV2935=new Set([...Object.values(LAYOUT2950),...Object.values(LAYOUT2949),...Object.values(LAYOUT2946),...Object.values(LAYOUT2940),...Object.values(LAYOUT2935)].map(meta=>meta.sha256));
import {measurementDisplayV2871,problemLocksV2871,calculatedOpeningFields,problemHistory3065,installerReprise3088} from './reader-ne-v2871.mjs';
let fieldFontNamesV2871=new Map();
import {installWeightsControlsV2871,weightsDateParts} from './reader-weights-v2871.mjs';
import {isWeightCreationFieldV2872,isWeightCreationDraftV2872} from './weights-catalog-v2872.mjs';
let cleanupWeightsV2871=()=>{};
import {installAutofillPaletteV2871} from './reader-autofill-v2871.mjs';
import {reportFieldNameV2819,legacyReportFieldNameV2819} from './report-field-aliases-v2819.mjs';
import {ECHELON_FIELD_V22,isEchelonDraftV22,echelonErrorV22,echelonAvis3088} from './reader-echelon-v2819.mjs';
import {installV34Commits} from './reader-v34-commits-v2819.mjs';
import {alignHeaderCanvasesV2788R4,invalidateHeaderArtworkV2812} from './reader-header-alignment-v2788r4.mjs';
import {installT05Font,styleT05Fields} from './reader-t05.mjs';
installT05Font();
import {restoredReaderNeedsSaveV2784} from './file-observation-v2784.mjs';
import {reportValueSignatureV2782} from './file-operation-state-v2782.mjs';
import {createReaderResumeV2767} from './reader-resume-v2767.mjs';
import {alignResultCanvasesV2767} from './reader-result-alignment-v2767.mjs';
import {normalizeTechniciansV2767,technicianFieldV2767} from './reader-technicians-v2767.mjs';
import {createReaderSaveProgressV2758} from './reader-save-progress-v2758.mjs';
import {createReaderSavePreparationV20261103,annotationStateKeyV20261103} from './reader-save-preparation-v20261103.mjs';
import {installVerifiedRangeV2756,useReaderLoads3013} from './verified-range-v2756.mjs';
import {installFirstTapV2756} from './first-tap-v2756.mjs';
import {prepareCamionCanvasBoundaryV2755,installCamionCanvasBoundaryV2755,prepareTrainCalendarBoundaryV2755,installTrainCalendarBoundaryV2755} from './reader-canvas-boundary-v2755.mjs';
import {trialReportMetadataFamilyV2743} from './reader-trial-reports-v2743.mjs';
import {refreshResultGeometryV2743,restoreBlankResultConclusionV2743} from './reader-result-geometry-v2743.mjs';
import {captureReportFieldsV2754,restoreReportFieldsV2754,reportFieldsV2754,reportContextV2754} from './report-engine-client-v2754.mjs';

import {approvedReportMetadataFamilyV2735} from './reader-approved-reports-v2735.mjs';
import {createReaderEquipmentEmitterV2746} from './reader-equipment-edits-v2746.mjs';
import {refreshReaderCamionDisplayV2741} from './reader-camion-display-v2741.mjs';
import {installReaderTableColumnV2737} from './reader-table-column-v2737.mjs';
import {installFirstPageRenderLeaseV2731} from './reader-first-paint-scheduler-v2731.mjs';
let qaFirstPageLeaseCleanupV2731=()=>{},qaFirstPaintOwnerV2731=null;
import {validMeasurementStep3097,installMeasurementValidationV2736,measurementErrorV2736,isCorrectionReadingV2736,isCompleteMeasurementInputV2736} from './reader-measurements-v2736.mjs';
import {refreshReportVisualV2736} from './reader-report-visual-v2736.mjs';
import {firstReaderPaintV2682} from './reader-first-paint-v2682.mjs';
import {paintReaderResults} from './reader-results-v2648.mjs';
import {identificationReportName} from './report-name-v2648.mjs';
import {createZoomSchedulerV2809,installTouchNavigation,installFormNavigation,installNativeTextInput} from './reader-interactions-v2525.mjs';
import {installReaderCalibration} from './reader-calibration-v2565.mjs';
import {installReaderChoices,cdqFitTrialDomTextV4,cdqFitDetailTextV2864,cdqTrialTextSpecV4,cdqTrialDomTextWidthV2935} from './reader-choices-v2572.mjs';
import {installReaderTheme,applyReaderTheme} from './reader-theme-v2572.mjs';
import {pdfWorkV2729,validatedPdfSaveInfoV2753} from './pdf-work-v2729.mjs';
import {readReaderOpeningBytesV2753} from './reader-opening-source-v2753.mjs';
import {blankReaderPaint3011,readerTemplatePaintAvailableV2753,prepareReaderTemplatePaintV2753,installReaderTemplatePaintV2753,clearReaderTemplatePaintV2753} from './reader-template-paint-v2753.mjs';
import {centerFieldsGlyphs} from './reader-layout-v2653.mjs';
import {downloadPdf} from './pdf-download-v2657.mjs';
import {readReaderMetadataV2724} from './pdf-metadata-v2724.mjs';
import {precisionToleranceDisplayV2726} from './reader-precision-excentricity-v2726.mjs';
import {createReaderMotionRefreshV2820} from './reader-motion-refresh-v2820.mjs';
import {dispatchReaderSandboxEventV2731,awaitReaderPageActionsV2731} from './reader-scripting-fence-v2731.mjs';
import {isCacheableReaderDraftV2730,isCacheableReaderDocumentV2730,hasPristineIdentityV2730,readerSourceKeyV2730,protectReaderSnapshotsV2730,readerViewportV2730,sameReaderViewportV2730,readerOpeningLeaseIsCurrentV2730,readerCanvasGeometryMatchesV2730,serializeReaderScriptingV2730,cancellableReaderPaintV2730,
  captureReaderCanvasesV2730,canRetainReaderCanvasV2730,canReuseReaderCanvasV2730,clearReaderAnnotationStorageV2730,rebuildReaderAnnotationsV2730} from './reader-canvas-cache-v2730.mjs';
installReaderTheme();
const assets=new URL('./vendor/pdfjs-6.3.289/',import.meta.url).href;
function loadReaderModulesV2730(load,base){
  // pdf_viewer.mjs reads the global installed by pdf.mjs during evaluation.
  // The sandbox module is independent and can load alongside the core.
  const core=load(base+'build/pdf.mjs'),sandbox=load(base+'build/pdf.sandbox.mjs');
  const ui=core.then(()=>load(base+'web/pdf_viewer.mjs'));
  return Promise.all([core,ui,sandbox]);
}
const $=id=>document.getElementById(id),hosted=parent!==window;
installAutofillPaletteV2871($('viewer'));
let parentOrigin='',autoReportName=false;
const formattedFields=new Map(),fieldTypography=new Map();
// Measure only populated identity fields. Work in PDF coordinates instead
// of forcing a layout for each widget during a refresh. No value is cached.
function clientExamen3096(field){
  if(field.name!=='client'||field.maxLength!==80)return false;
  const rect=cdqFieldDefinitionsV2581('client')[0]?.rect;
  return rect?.length===4&&Math.abs(rect[2]-rect[0]-213)<.01&&
    ['gravite','archive','resultat','rs','ville'].every(n=>cdqFieldDefinitionsV2581(n).length);
}
function identitySize3007(field,base){
  if(field.value&&clientExamen3096(field)){
    const css=getComputedStyle(field);
    const width=cdqTrialDomTextWidthV2935(field,field.value,base*16,
      {cssFontWeight:css.fontWeight,cssFontFamily:css.fontFamily})/16;
    if(width>207)return Math.floor(100*base*207/width)/100;
  }
  if(!field.value||field.tagName!=='INPUT'||
     !/^(?:essai_cdq_)?client_(?:nom|adresse|ville)$/.test(field.name)||
     !/^(?:FUniform|FRCB)$/.test(fieldFontNamesV2871.get(field.name)))return base;
  const rect=cdqFieldDefinitionsV2581(field.name)[0]?.rect;
  if(rect?.length!==4)return base;
  const available=Math.abs(rect[2]-rect[0])-6;
  const width=cdqTrialDomTextWidthV2935(field,field.value,base,
      {cssFontWeight:'700',cssFontFamily:'CDQForm2918, sans-serif'});
  if(!(available>0 && Number.isFinite(width) && width>available))return base;
  const size=Math.floor(100*base*available/width)/100;
  return size>0?size:base;
}

function cdqConclusionLine3013(field,spec,rect,fit,scale){
  if(!spec.authoredUniform||rect?.length!==4)return;
  const h=Math.abs(rect[3]-rect[1]),w=Math.abs(rect[2]-rect[0]);
  if(!(scale>0&&w>0&&h>0))return;
  if(field.tagName==='INPUT'&&/^(?:essai_cdq_commentaire|essai_cdq_precisions)$/.test(field.name)){
    // The editable control remains visible, including its caret and selection.
    const factor=field.name==='essai_cdq_commentaire'?746:700;
    const adjust=Math.max(0,(spec.base*scale*factor-fit.size*700)/1024);
    field.style.setProperty('line-height',String(2400/2048),'important');
    field.style.setProperty('padding-top',Math.min(adjust,Math.max(0,h*scale-fit.size*2400/2048))+'px','important');
    return;
  }
  if(!/^essai_cdq_resume_texte_(?:central|ecc|state)$/.test(field.name)||
     field.tagName!=='TEXTAREA'||(!field.disabled&&!field.readOnly))return;
  const parent=field.closest('section');
  if(!parent)return;
  const text=String(field.value||'').replace(/[\r\n\t]/g,' ');
  let svg=parent.querySelector('svg[data-cdq-summary-line]');
  if(!text){svg?.remove();field.style.removeProperty('opacity');return;}
  const ns='http://www.w3.org/2000/svg';
  if(!svg){
    svg=document.createElementNS(ns,'svg');
    svg.setAttribute('data-cdq-summary-line','');
    svg.setAttribute('aria-hidden','true');
    svg.setAttribute('preserveAspectRatio','none');
    svg.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:hidden;';
    parent.append(svg);
  }
  // PDF.js hides the textarea while displaying its saved appearance.
  // Its computed width can then be "100%" regardless of the zoom. Measure
  // the SVG in the PDF coordinate system, including the two 3 pt insets.
  const measured=cdqTrialDomTextWidthV2935(field,text,spec.base*16,spec)/16;
  const size=measured>w-6&&w>6 ? Math.floor(spec.base*(w-6)/measured*1000)/1000 : spec.base;
  const key=JSON.stringify([w,h,text,size,spec.base]);
  if(svg.dataset.geometry!==key){
    svg.setAttribute('viewBox',[0,0,w,h].join(' '));
    const row=document.createElementNS(ns,'text');
    const style={x:3,y:h/2+spec.base*700/2048,'font-size':size,'font-weight':700,'font-family':'CDQForm2918, sans-serif',fill:'black'};
    for(const [k,v] of Object.entries(style))row.setAttribute(k,v);
    row.textContent=text;
    svg.replaceChildren(row);
    svg.dataset.geometry=key;
  }
  if(field.style.opacity!=='0')field.style.setProperty('opacity','0','important');
}
function fitTrialTextFieldV4(field,spec){
  if(!spec||!field.matches('input,textarea'))return false;
  const definition=cdqFieldDefinitionsV2581(field.name)[0],rect=definition?.rect;
  const height=rect?.length===4?Math.abs(rect[3]-rect[1]):spec.height;
  const pageIndex=Math.max(0,Number(field.closest('.page')?.dataset.pageNumber||1)-1);
  const scale=viewer?.getPageView?.(pageIndex)?.viewport?.scale||field.getBoundingClientRect().height/height||1;
  if(field.name==='essai_cdq_problemes_detail' && field.closest('section')?.title==='Conclusion — problèmes corrigés et non corrigés'){
    const width=Math.abs(rect[2]-rect[0]);
    if(showConclusionRows(field,width,height,(text,size)=>cdqTrialDomTextWidthV2935(field,text,size,spec)))return true;
  }
  let fit=cdqFitTrialDomTextV4(field.value,field,spec,scale);
  if(field.name==='essai_cdq_problemes_detail'){
    const detailed=cdqFitDetailTextV2864(field.value,fit.width/scale,fit.height/scale,spec.base,spec.authoredUniform?(text,size)=>cdqTrialDomTextWidthV2935(field,text,size,spec):undefined);
    fit={...fit,...detailed,padding:detailed.lines.length===4&&detailed.size===spec.base?0:detailed.padding,size:detailed.size*scale};
  }
  const set=(name,value)=>{if(field.style.getPropertyValue(name)!==value||field.style.getPropertyPriority(name)!=='important')field.style.setProperty(name,value,'important');};
  set('font-family',spec.cssFontFamily||'CDQSummary, Arial, sans-serif');set('font-weight',spec.cssFontWeight||'400');set('font-size',fit.size+'px');
  set('box-sizing','border-box');set('text-align','left');set('text-overflow','clip');set('overflow','hidden');
  set('white-space',spec.multiline?'pre-wrap':'pre');set('word-break','normal');set('overflow-wrap','normal');set('hyphens','none');
  const padding=spec.multiline?((fit.padding??3)*scale)+'px':'0 '+(3*scale)+'px';
  // Compact the vertical leading only; keep the same 3pt horizontal inset
  // used by the PDF appearance and its width calculation (width minus 6pt).
  set('padding',field.name==='essai_cdq_problemes_detail'&&fit.padding!==3?((fit.padding??3)*scale)+'px '+(3*scale)+'px':padding);
  set('line-height',spec.multiline?(fit.size*(fit.lineHeight??1.19))+'px':fit.height+'px');
  if(field.tagName==='TEXTAREA')field.wrap=spec.multiline?'soft':'off';
  field.scrollLeft=0;field.scrollTop=0;
  cdqConclusionLine3013(field,spec,rect,fit,scale);
  field.dataset.cdqAutoFitBase=String(spec.base);field.dataset.cdqAutoFitSize=String(fit.size/scale);
  return true;
}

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

function cdqEccentricAlign3013(field){
  // hhea ascent 1900, descent -500. Relative units follow transient pinch zoom
  // too, without storing stale pixel offsets or changing the widget rectangle.
  const shift=cdqEccentricInk3013(field.value)-1400/2048;
  const set=(key,value)=>{
    if(field.style.getPropertyValue(key)!==value||field.style.getPropertyPriority(key)!=='important')
      field.style.setProperty(key,value,'important');
  };
  set('box-sizing','border-box');
  set('text-align','center');
  set('line-height',String(2400/2048));
  set('padding-top',Math.max(0,shift)+'em');
  set('padding-bottom',Math.max(0,-shift)+'em');
}
function applyFieldTypography(){
  const t05=styleT05Fields($('viewer'),fieldFontNamesV2871);
  const fields=[];
  for(const field of $('viewer').querySelectorAll('input,textarea,select,button.cdq-choice-field')){
    if(isCorrectionReadingV2736(field.name)||chargeTiret3086(field.name))field.inputMode='text';
    if(field.name===ECHELON_FIELD_V22)field.inputMode='decimal';
    const authoredText=authoredUniformTrialTextSpecV2935(cdqTrialTextSpecV4(field.name),fieldFontNamesV2871.get(field.name),fieldTypography.get(field.name));
    if(authoredText?.authoredUniform){field.dataset.cdqAuthoredTextFont='FUniform';field.dataset.cdqAuthoredTextBase=String(authoredText.base);}else{delete field.dataset.cdqAuthoredTextFont;delete field.dataset.cdqAuthoredTextBase;}
    if(authoredText&&fitTrialTextFieldV4(field,authoredText))continue;
    if(field.matches('button.cdq-choice-field[name="essai_cdq_probleme_constate"]')&&$('viewer').querySelector('select[name="essai_cdq_probleme_constate"]')?.multiple)continue;
    if(!fieldTypography.has(field.name)||field.name.startsWith('_')||/statut/i.test(field.name)||tableColumnV2737?.isSans()&&field.name.startsWith('indicateur_'))continue;
    const size=identitySize3007(field,fieldTypography.get(field.name));
    const desired='calc('+size+'px * var(--total-scale-factor))';
    if(field.style.getPropertyValue('font-size')!==desired||field.style.getPropertyPriority('font-size')!=='important')field.style.setProperty('font-size',desired,'important');
    if(!cdqEccentricName3013.test(field.name)||fieldFontNamesV2871.get(field.name)!=='FUniform')fields.push(field);
  }
  const centerAll=t05||!approvedReportMetadataFamilyV2735(fieldDefinitions);
  refreshReaderCamionDisplayV2741({surface:$('viewer'),document:doc,fields:fieldDefinitions,typography:fieldTypography});
  refreshReportVisualV2736({surface:$('viewer'),fields:fieldDefinitions});
  if(trialReportMetadataFamilyV2743(fieldDefinitions))refreshResultGeometryV2743($('viewer'));
  const host=$('viewer');
  if(host.dataset.cdqFamily || trialReportMetadataFamilyV2743(fieldDefinitions) || cdqFieldDefinitionsV2581('poids_01_01').length || cdqFieldDefinitionsV2581('essai_cdq__recalcul').length){
    for(const field of host.querySelectorAll('input[name],textarea[name],select[name],button.cdq-choice-field[name]')){
      if(field.matches('input[type=checkbox],input[type=radio],input[type=button]'))continue;
      if(field.style.fontFamily!=='CDQForm2918, sans-serif')field.style.setProperty('font-family','CDQForm2918, sans-serif','important');
      if(field.style.fontWeight!=='700')field.style.setProperty('font-weight','700','important');
      if(field.tagName==='INPUT'&&cdqEccentricName3013.test(field.name)&&fieldFontNamesV2871.get(field.name)==='FUniform')
        cdqEccentricAlign3013(field);
      // R9 values keep their authored black; status artwork and head labels retain their colours.
      if(host.dataset.cdqAuthoredR9V2935==='true'&&!field.name.startsWith('_')&&!/(?:statut|conforme|_numero_tete$)/i.test(field.name)){field.style.setProperty('color','#000000','important');field.style.setProperty('-webkit-text-fill-color','#000000','important');}
    }
  }
  const numeric=field=>field.tagName==='INPUT' &&
    (isCorrectionReadingV2736(field.name)||field.inputMode==='decimal'||
     /^[\s+−±-]*\d+(?:[.,]\d+)?(?:\s*(?:kg|g|lb|e))?$/i.test(field.value));
  centerFieldsGlyphs(centerAll?fields:fields.filter(numeric));
}
function refreshResults(){if(!doc)return;if(trialReportMetadataFamilyV2743(fieldDefinitions)){restoreBlankResultConclusionV2743($('viewer'));refreshResultGeometryV2743($('viewer'));}else paintReaderResults($('viewer'));alignResultCanvasesV2767($('viewer'),fieldDefinitions);alignHeaderCanvasesV2788R4($('viewer'),fieldDefinitions);}
// Input, change and sandbox updates share the same cancellable frame.
$('viewer').addEventListener('input',()=>visualRefreshV2730.scheduleInput());
$('viewer').addEventListener('change',refreshCommittedInput3007);
$('viewer').addEventListener('focusout',refreshCommittedInput3007);
// A pending display scan includes conditional field locks. Apply it before
// the next target receives focus, including keyboard navigation and taps.
for(const event of ['pointerdown','focusin'])$('viewer').addEventListener(event,e=>{if(!touch?.active && e.isPrimary!==false && e.target.closest?.('input,textarea,select,button'))visualRefreshV2730.flush();},true);
document.fonts?.ready.then(()=>visualRefreshV2730.schedule());
document.fonts?.addEventListener('loadingdone',()=>visualRefreshV2730.schedule());

try{const o=new URL(document.referrer).origin;if(o!=='null'&&o===location.origin)parentOrigin=o;}catch(_){}
const tell=data=>{if(hosted&&parentOrigin)parent.postMessage(data,parentOrigin)};
let api,viewer,scripting,doc,touch,form,documentTask,pdfWorker,sandboxReady,sandboxModule,readerUIV2730,readOnly=false,dirty=false,version=0,savedVersion=0,saving=false;
let canvasCandidateV2730=null,closedCanvasV2730=null,closedViewportV2730=null,documentPaintV2730=null,documentGenerationV2730=0,resetPromiseV2730=Promise.resolve();
const destroyedReaderTasksV2730=new WeakMap();
const readerSaveProgressV2758=createReaderSaveProgressV2758();
let staticDocumentV2788=false,staticSourceBlobV2788=null;
let lastAttempt=null,fieldDefinitions=null,nativeInput,readerCalibration=null,choices=null,decimalGuard=null,tableColumnV2737=null;
const visualRefreshV2730=createReaderMotionRefreshV2820(()=>{
  if(!doc||closed)return;
  cdqRefreshProblemLocksV2819();choices?.refresh();tableColumnV2737?.refresh();cdqRestorePrecisionToleranceV2726();refreshResults();applyFieldTypography();
},{container:$('container'),defer:()=>opening,isBusy:()=>!!touch?.active});
const touchedIdentity=new Set();let lateIdentity=null;
let documentTiret3086=null,documentReprise3088=null;
const chargeTiret3086=name=>!!doc&&doc===documentTiret3086&&/^(?:essai_cdq_)?charge_excentricite$/.test(name);
let reportEngineV2754=null,reportSnapshotV2754=null,snapshotUpdatesV2754=[],engineDefaultsAppliedV2754=false;
let bris3013=null,choixStatutBris3013=false,protectionSilo3087=null;
const resumeJournalV2767=createReaderResumeV2767();
let resumeContextV2767=null,resumeSavedV2767=null,resumeTimerV2767=null;
function verifyReaderDraft3013(){
 bris3013?.assertCurrent();
 if(resumeContextV2767&&!resumeJournalV2767.current(resumeContextV2767))
   throw Error('La copie du bris a changé dans un autre lecteur. Rouvrez le rapport.');
}
function rememberReaderV2767(allowClearV3045=false,edit3088=false){
 if(pending?.discard||!doc||closed||opening||!resumeContextV2767||resumeSavedV2767?.conflict||readOnly&&resumeSavedV2767?.interventionCDQ)return false;
 const fields=!staticDocumentV2788&&!readOnly&&(mustSaveV2782||userEditedV2783||bris3013?.tracked())?capturePreparedReaderFieldsV2759():null;
 const active=document.activeElement;
 if(fields&&active&&active===editingBuffer3011&&$('viewer').contains(active)&&fields[active.name]&&cdqTextEntryFieldV2550(active)){
  const field=fields[active.name];field.value=active.value;delete field.formattedValue;
  for(const widget of field.widgets||[]){widget.value=active.value;delete widget.formattedValue;}
 }
 const meaningfulDirtyV2783=!!fields&&!untouchedLocalDraft3092()&&hasChangesV2782(fields);
 if(meaningfulDirtyV2783)for(const key of reprises3098.keys()){
  if(fields[key])fields[key].saisieInterrompue3098=true;
 }
 try{const interventionCDQ=bris3013?.state();const ok=resumeJournalV2767.write(resumeContextV2767,{fields,interventionCDQ,dirty:meaningfulDirtyV2783||!!interventionCDQ,clearDirty:allowClearV3045===true,edit3088:edit3088===true&&userEditedV2783&&!mustSaveV2782&&!resumeSavedV2767?.dirty&&!!fields,viewport:{scale:viewer.currentScale,page:viewer.currentPageNumber,left:$('container').scrollLeft,top:$('container').scrollTop}});if(ok&&interventionCDQ)bris3013.pointer();return ok;}
 catch(error){status(error.message);return false;}
}
function scheduleReaderResumeV2767(){clearTimeout(resumeTimerV2767);resumeTimerV2767=setTimeout(rememberReaderV2767,250);}
window.cdqReaderResumeV2767={remember:rememberReaderV2767};
document.addEventListener('visibilitychange',()=>{if(document.hidden)rememberReaderV2767();});
window.addEventListener('pagehide',rememberReaderV2767);
$('container').addEventListener('scroll',scheduleReaderResumeV2767,{passive:true});
let editingBuffer3011=null;
$('viewer').addEventListener('beforeinput',verifierInsertion3096,true);
$('viewer').addEventListener('keydown',e=>{
  if(!e.target.value&&(['Backspace','Delete'].includes(e.key)||((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='a')))reprendreSaisie3098(e.target);
},true);
$('viewer').addEventListener('beforeinput',e=>{
  if(!e.target.value&&e.inputType?.startsWith('delete'))reprendreSaisie3098(e.target);
},true);
$('viewer').addEventListener('input',e=>{
  if(e.isTrusted&&e.inputType?.startsWith('delete'))reprendreSaisie3098(e.target);
},true);
$('viewer').addEventListener('focusout',e=>{
  effacerAvisInsertion3097();
  const message=erreurSaisie3098(e.target);
  if(message)signalerSaisie3098(e.target,message);
},true);
for(const event of ['beforeinput','input','change'])$('viewer').addEventListener(event,e=>{
 if(cdqTextEntryFieldV2550(e.target))editingBuffer3011=e.target;
 scheduleReaderResumeV2767();
},{capture:true});
$('viewer').addEventListener('focusout',()=>{editingBuffer3011=null;},true);
let techniciansV2767=null, technicianReaderId='';
let initialValuesV2730=null,initialAppliedV2730=false,initialUpdatesV2730=[],initialPreparedDraftV2730=false;
// V27.79: only a brand-new report may adopt the signed-in technician.
const cdqNewReportIdentityV2779=()=>initialPreparedDraftV2730&&!reportSnapshotV2754&&!resumeSavedV2767?.fields;
// V3042 (décision du 2026-12-23) : à la création seulement, l'identité du
// client ET l'identification d'une balance déjà au dossier peuvent remplir
// les champs encore vides. On remplit ce qu'on sait, on n'invente rien : les
// données d'essai ne sont jamais admises ici, et la protection « seulement si
// vide » plus bas s'applique à chaque valeur.
const SANDBOX_EQUIPMENT_IDENTITY_V3042=new Set(['indicateur_fabricant','indicateur_modele','indicateur_numero_serie','indicateur_numero_am','base_balance_fabricant','base_balance_modele','base_balance_numero_serie','base_balance_numero_am','imprimante_fabricant','imprimante_modele','imprimante_numero_serie','identification_balance','type_balance','type_plateau','resolution','etendue_verifiee','legal_pour_commerce','capacite_maximale','unite_mesure','echelon','etalon_utilise','frequence_etalonnage']);
function initializeSandboxIdentityV2730(data,values,document,locked,preparedDraft=false){
  const updates=[];if(locked||reportSnapshotV2754||resumeSavedV2767?.fields)return updates;
  if(preparedDraft&&contactWeightForm(data.objects))values=contactWeightValues(values,data.objects);
  for(const [name,value] of Object.entries(values||{})){
    const weights=!!(data.objects?.get?.('poids_14_06')||data.objects?.poids_14_06);
    const weightDate=name==='date_etalonnage'&&weightsDateParts(value)&&weights;
    const weightChoice=preparedDraft&&weights&&isWeightCreationFieldV2872(name,value);
    if((!/^client_(nom|telephone|technicien|adresse|ville|province|code_postal)$/.test(name)&&!SANDBOX_EQUIPMENT_IDENTITY_V3042.has(name)&&!weightDate&&!weightChoice)||typeof value!=='string'||value.length>1000||!value.trim())continue;
    const actualName=reportFieldNameV2819(data.objects,name),raw=data.objects?.get?.(actualName)||data.objects?.[actualName],defs=raw?(Array.isArray(raw)?raw:[raw]):[];
    // CREATE historically replaced the approved template's static Qc default.
    // Keep onlyEmpty protection for every private value and untrusted report.
    const newReference=weightChoice&&/^(?:reference_0[1-3]_0[3-5]|valise_[12]_[0-4])$/.test(name)&&!reportSnapshotV2754&&!resumeSavedV2767?.fields;
    const blankProvince=preparedDraft&&name==='client_province'&&defs.length>0&&defs.every(def=>def.value==='Qc'&&def.defaultValue==='Qc');
    if(!defs.length||defs.every(def=>def.editable===false||def.readOnly)||(!newReference&&!blankProvince&&defs.some(def=>String(def.value??def.defaultValue??'').trim())))continue;
    for(const def of defs){
      if(def.editable===false||def.readOnly)continue;
      const state={value};if(Array.isArray(def.items)){const items=def.items.map(item=>({...item}));if(!items.some(item=>item.exportValue===value))items.push({displayValue:value,exportValue:value});def.items=items;state.items=items;}
      def.value=value;document.annotationStorage.setValue(def.id,state);updates.push({id:def.id,name:actualName,...state});
    }
  }
  return updates;
}
function restoreSnapshotV2754(updates=snapshotUpdatesV2754){
  for(const {id,name,...state}of updates){
    if(state.items)viewer.eventBus.dispatch('updatefromsandbox',{source:window,detail:{id,items:state.items}});
    const definition=cdqFieldDefinitionsV2581(name).find(item=>item.id===id),button=['checkbox','radiobutton'].includes(definition?.type);
    viewer.eventBus.dispatch('updatefromsandbox',{source:window,detail:{id,...state,...(button?{value:state.value?definition.exportValues||'Yes':'Off'}:{}),...(state.noView!==undefined||state.noPrint!==undefined?{display:state.noView?(state.noPrint?1:3):(state.noPrint?2:0)}:{})}});
    doc.annotationStorage.setValue(id,state);
    if(state.formattedValue!==undefined)formattedFields.set(id,state.formattedValue);
    for(const definition of cdqFieldDefinitionsV2581(name))if(definition.id===id){definition.value=button?(state.value?definition.exportValues||'Yes':'Off'):state.value;if(state.items)definition.items=state.items;}
  }
}
function restoreInitialIdentityV2730(){
  for(const update of initialUpdatesV2730){
    const {id,name,value,items}=update;
    // PDF.js processes dropdown items by resetting selection to item zero.
    // Send the items first and the wanted value in a separate event, including
    // after a layer that was absent when sandbox initialization ran.
    if(items)viewer.eventBus.dispatch('updatefromsandbox',{source:window,detail:{id,items}});
    viewer.eventBus.dispatch('updatefromsandbox',{source:window,detail:{id,value}});
    doc.annotationStorage.setValue(id,{value,...(items?{items}:{})});
    for(const definition of cdqFieldDefinitionsV2581(name))if(definition.id===id){definition.value=value;if(items)definition.items=items;}
  }
}
function applyLateIdentity(){
  if(!lateIdentity||!doc||opening||readOnly||closed)return;
  if(!initialPreparedDraftV2730){lateIdentity=null;return;} // Consultation never prefills or resaves an existing report.
  const values=lateIdentity;lateIdentity=null;
  for(const [name,value] of Object.entries(values)){
    if(!/^client_(adresse|ville|province|code_postal|telephone)$/.test(name)||typeof value!=='string'||value.length>1000||!value.trim()||touchedIdentity.has(name)||touchedIdentity.has(reportFieldNameV2819(fieldDefinitions,name)))continue;
    const state=cdqStoredFieldStateV2581(name);if(state.readOnly||String(state.value||'').trim())continue;
    const defs=cdqFieldDefinitionsV2581(name);if(!defs.length)continue;
    for(const def of defs)doc.annotationStorage.setValue(def.id,{value});
    for(const input of $('viewer').querySelectorAll('input,textarea'))if(input.name===reportFieldNameV2819(fieldDefinitions,name)&&!input.disabled&&!input.readOnly){input.value=value;input.dispatchEvent(new Event('change',{bubbles:true}));}
    dirty=true;version++;
  }
}
let cdqStableLayerHoldUntilV2556=0;
function cdqWrapStableAnnotationLayerV2556(pageView){
  const layer=pageView?.annotationLayer;
  if(!layer||layer.__cdqStableHideV2556||typeof layer.hide!=='function')return;
  const originalHide=layer.hide.bind(layer);
  layer.__cdqStableHideV2556=originalHide;
  layer.hide=function(){
    if(performance.now()<cdqStableLayerHoldUntilV2556&&pageView?.div?.dataset?.cdqPaintedV2556==='true')return;
    return originalHide();
  };
}
function cdqHoldRenderedLayersV2556(duration=1800){
  cdqStableLayerHoldUntilV2556=Math.max(cdqStableLayerHoldUntilV2556,performance.now()+duration);
  const count=Number(viewer?.pagesCount||0);
  for(let i=0;i<count;i++)cdqWrapStableAnnotationLayerV2556(viewer.getPageView?.(i));
}
// Blurring an edited input can synchronously fire change AND focusout.
// Only batch the display work during this explicit move to the status line.
// All field handlers, calculations and validations still run immediately.
let committingInput3007=false, displayDue3007=false;
// Une modification suivie d'une sortie du même champ arrive dans le même tour.
let lastChange3027=null;
function refreshCommittedInput3007(event){
  if(committingInput3007){displayDue3007=true;return;}
  const prior=lastChange3027;
  lastChange3027=null;
  if(event.type==='focusout' && prior?.target===event.target){
    // Des calculs peuvent avoir demandé un nouvel affichage depuis change.
    visualRefreshV2730.flush();
    return;
  }
  if(event.type==='change'){
    lastChange3027=event;
    setTimeout(()=>{if(lastChange3027===event)lastChange3027=null;},0);
  }
  visualRefreshV2730.commitInput();
}
function commitActive(){
  zoomSchedulerV2809.flush();
  if(!$('viewer').contains(document.activeElement)||committingInput3007)return;
  const sink=$('status');
  sink.tabIndex=-1;
  committingInput3007=true;
  try{sink.focus({preventScroll:true});}
  finally{
    committingInput3007=false;
    if(displayDue3007){
      displayDue3007=false;
      visualRefreshV2730.commitInput();
    }
  }
}

function cdqTextEntryFieldV2550(el){return !!el&&el.matches?.('.textWidgetAnnotation input,.textWidgetAnnotation textarea')&&!el.disabled&&!el.readOnly&&el.dataset.cdqAutoField!=='true';}
function cdqFieldDefinitionsV2581(name){
  if(!(fieldDefinitions instanceof Map?fieldDefinitions.has(name):Object.hasOwn(fieldDefinitions||{},name)))name=reportFieldNameV2819(fieldDefinitions,name);
  const raw=fieldDefinitions instanceof Map?fieldDefinitions.get(name):fieldDefinitions?.[name];
  return raw?Array.isArray(raw)?raw:[raw]:[];
}
function useProblemHistory3065(){
  return !readOnly&&!staticDocumentV2788&&problemHistory3065(reportEngineV2754,cdqFieldDefinitionsV2581);
}
function cdqStoredFieldStateV2581(name){
  const definitions=cdqFieldDefinitionsV2581(name);
  let value='',formattedValue,items,hasValue=false,pdfReadOnly=definitions.length>0;
  for(const definition of definitions){
    let stored=definition;
    try{if(definition?.id)stored=doc?.annotationStorage?.getValue(definition.id,definition)||definition;}catch(_){}
    const candidate=stored?.value??definition?.value??definition?.defaultValue;
    if(formattedValue===undefined)formattedValue=stored?.formattedValue??formattedFields.get(definition.id);
    if(items===undefined)items=stored?.items;
    if(!hasValue&&candidate!==undefined&&candidate!==null){value=candidate;hasValue=true;}
    const flags=Number(stored?.fieldFlags??definition?.fieldFlags??stored?.flags??definition?.flags??0);
    const locked=definition?.editable===false||Boolean(stored?.readOnly??definition?.readOnly) || !!(flags&1);
    if(!locked)pdfReadOnly=false;
  }
  const state={value:hasValue?value:'',formattedValue,readOnly:pdfReadOnly,...(items?{items}: {})};
  if(typeof value==='string'&&formattedValue!=null&&formattedValue!==value&&!pdfReadOnly&&plainIdentity3011(name,definitions)){
    const id=definitions[0].id;
    doc.annotationStorage.setValue(id,{formattedValue:value});
    formattedFields.set(id,value);
    state.formattedValue=value;
  }
  const precision=name==='tolerance_excentricite'&&cdqFieldDefinitionsV2581('type_plateau').length>0&&cdqFieldDefinitionsV2581('charge_point_7_charge_utilisee').length>0;
  const display=measurementDisplayV2871(name,precisionToleranceDisplayV2726(name,state,precision),
    state.formattedValue===''&&isCorrectionReadingV2736(name)&&useProblemHistory3065());
  if(display!==state)for(const definition of definitions)if(definition?.id){
    // Persist the repaired format too: PDF.js uses it for the saved AP stream.
    doc.annotationStorage.setValue(definition.id,{formattedValue:display.formattedValue});
    formattedFields.set(definition.id,display.formattedValue);
  }
  return display;
}
function cdqRestorePrecisionToleranceV2726(){
  if(!doc||!fieldDefinitions||!cdqFieldDefinitionsV2581('type_plateau').length)return;
  const state=cdqStoredFieldStateV2581('tolerance_excentricite');
  for(const field of $('viewer').querySelectorAll('[name="tolerance_excentricite"]'))if(document.activeElement!==field){
    const wanted=state.formattedValue??String(state.value??'');
    if(field.value!==wanted)field.value=wanted;
  }
}
function cdqApplyConstraintDefaultsV2583(){
  if(!doc||!fieldDefinitions)return;
  const entries=fieldDefinitions instanceof Map?fieldDefinitions.entries():Object.entries(fieldDefinitions||{});
  for(const [name,raw] of entries){
    if(!/^charge_point_\d+_charge_contrainte$/.test(String(name||'')))continue;
    const definitions=Array.isArray(raw)?raw:[raw];
    for(const definition of definitions){
      if(!definition)continue;
      let stored=definition;
      try{if(definition.id)stored=doc.annotationStorage.getValue(definition.id,definition)||definition;}catch(_){}
      const value=stored?.value??definition.value??definition.defaultValue??'';
      if(String(value).trim())continue;
      try{
        if(definition.id)doc.annotationStorage.setValue(definition.id,{value:'-'});
        definition.value='-';
      }catch(_){}
    }
  }
}

// The V34 actions own both the problem transitions and the calculation.
// Adapt them before Open so the annotations, saved snapshot and arithmetic
// see the same marker. Do not rewrite the template or infer use from row count.
// Décision propre au document ouvert dans CDQ. Les modèles originaux restent intacts.
const rapportsTiret3086=new Set(['plancher','precision','table','chariot','convoyeur','cuve3','cuve4','tremie3','tremie4','camion','train','trackscale']);
// Le formulaire de silo est un document éditable, avec le calcul du tiret
// déjà inclus. Limiter la validation de charge à sa véritable grille.
function grilleSilo3086(data){
  const fields=data.objects;
  const items=name=>fields instanceof Map?fields.get(name):fields?.[name];
  const value=name=>items(name)?.find(f=>f?.page>=0)?.value;
  if(value('type_balance')!=='Balance à silo'||!(/^[3-8]$/).test(String(value('points_test'))))return false;
  const count=Number(value('points_test'));
  for(const side of ['avant','apres'])for(let p=1;p<=9;p++){
    if(!!items('excentricite_'+side+'_p'+p)!==(p<=count))return false;
  }
  const a=data.docInfo?.actions;
  return !!items('charge_excentricite')&&!!items('charge_point_6_charge_utilisee')&&
    Array.from(a instanceof Map?a.values():Object.values(a||{})).some(list=>Array.isArray(list)&&
      list.some(js=>typeof js==='string'&&js.includes('function CDQ_update(d,selectedProblem)')&&js.includes('omis:tiret4')));
}
function installerTiret3086(scriptsByEvent,family){
  if(!scriptsByEvent||family&&!rapportsTiret3086.has(family))return false;
  const pending=[];
  for(const scripts of scriptsByEvent instanceof Map?scriptsByEvent.values():Object.values(scriptsByEvent)){
    if(!Array.isArray(scripts))continue;
    for(const [i,js] of scripts.entries()){
      if(typeof js!=='string'||!js.includes('function CDQ_update(d,selectedProblem)'))continue;
      const pont=js.includes('// CDQSections3095')&&js.includes('omis:tiret4');
      if(!family&&!pont)return false;
      const next=pont?js:calculTiret3086(js,family);
      if(!next)return false;
      pending.push({scripts,i,next});
    }
  }
  if(pending.length!==1)return false;
  const {scripts,i,next}=pending[0];
  scripts[i]=next;
  return true;
}
function cdqInstallPointNE3013(actions){
  if(!actions)return;
  const helpers=String.raw`
var CDQ_neOwned3013=Object.create(null);
function CDQ_neRow3013(n){
  return /^(charge_point_\d+)_(avant|apres)_correction(_2)?$/.exec(n);
}
function CDQ_neHasLoad3013(f){
  var s=String(f&&f.value!=null?f.value:"").replace(/[\s\u00a0\u202f]/g,"").replace(",",".");
  var m=/^([+]?(?:\d+(?:\.\d*)?|\.\d+))(?:mg|g|gr|grammes?|kg|kgs|kilogrammes?|kilos?|t|tonnes?|lb|lbs|livres?|oz|onces?)?$/i.exec(s);
  return !!m&&isFinite(Number(m[1]));
}
function CDQ_nePoint3013(d,n,blocked,prefix,previous){
  var row=CDQ_neRow3013(n);
  if(!row)return false;
  var f=d.getField(prefix+n);
  if(!f)return true;
  var marker="N/É",raw=String(f.value==null?"":f.value);
  // The measurement validator reserves this literal for the problem action.
  // Adopt a restored marker only when its saved phase was actually blocked.
  if(CDQ_neOwned3013[n]===undefined){
    var saved=CDQ_normalizeProblems(previous||"aucun");
    CDQ_neOwned3013[n]=raw===marker&&CDQ_blockingProblems(saved).length>0&&
      (row[2]==="avant"||CDQ_problemFacts(saved).unresolved.length>0);
  }
  if(raw!==marker)CDQ_neOwned3013[n]=false;
  var needed=blocked&&CDQ_neHasLoad3013(d.getField(prefix+row[1]+"_charge_utilisee"+(row[3]||"")));
  if(needed&&raw===""){
    CDQ_neOwned3013[n]=true;
    f.value=marker;
  }else if(!needed&&CDQ_neOwned3013[n]){
    CDQ_neOwned3013[n]=false;
    f.value="";
  }
  return true;
}
function CDQ_nonPointMeasures3013(names){
  return names.filter(function(n){return !CDQ_neRow3013(n);});
}
`;
  const anchor='function CDQ_update(d,selectedProblem)';
  const floorMark='if(nvProblem&&(isBefore||!corrected))CDQ_set(d,names[i],"N/É");';
  const nativeMark="if(blocked&&f.value!=='N/É')f.value='N/É';";
  const nativeResult='return {complete:parameters&&needed>0&&count===needed,';
  const nativeClear="else if(!blocked&&f.value==='N/É')f.value='';";
  const floorReset='CDQ_clearMeasures(d,names);',nativeReset='d.resetForm(names);';
  for(const scripts of actions instanceof Map?actions.values():Object.values(actions)){
    if(!Array.isArray(scripts))continue;
    for(let i=0;i<scripts.length;i++){
      const js=scripts[i];
      if(typeof js!=='string'||!js.includes('var CDQ_prefix = "essai_cdq_";')||
          !js.includes(anchor)||js.includes('function CDQ_nePoint3013('))continue;
      // Keep the original archive step. A change of problem must not reset
      // a technician's measurement. In Acrobat resetForm([]) resets ALL fields.
      if(js.includes(floorMark)&&js.includes(floorReset)){
        scripts[i]=js.replace(anchor,()=>helpers+anchor)
          .replace(floorReset,'var otherNE3013=CDQ_nonPointMeasures3013(names);if(otherNE3013.length)CDQ_clearMeasures(d,otherNE3013);')
          .replace(floorMark,'if(CDQ_nePoint3013(d,names[i],nvProblem&&(isBefore||!corrected),CDQ_prefix,previousRaw))continue;\n      '+floorMark);
      }else if(js.includes(nativeMark)&&js.includes(nativeClear)&&js.includes(nativeReset)&&js.includes(nativeResult)){
        scripts[i]=js.replace(anchor,()=>helpers+anchor)
          .replace(nativeReset,'var otherNE3013=CDQ_nonPointMeasures3013(names);if(otherNE3013.length)d.resetForm(otherNE3013);')
          .replace(nativeMark,"if(!CDQ_nePoint3013(d,n,blocked,'',previous)){"+nativeMark)
          .replace(nativeClear,nativeClear+"}")
          // Retained readings are evidence, not a successful blocked test.
          .replace(nativeResult,"var selectionNE3013=CDQ_problemSelection(d),blockedNE3013=CDQ_blockingProblems(selectionNE3013).length>0&&(!after||CDQ_problemFacts(selectionNE3013).unresolved.length>0);\n return {complete:!blockedNE3013&&parameters&&needed>0&&count===needed,");
      }
    }
  }
}
function cdqTrialProblemLocksV2(){
  const menu=$('viewer').querySelector('select[name="essai_cdq_probleme_constate"]');
  if(!menu?.multiple)return null;
  return problemLocksV2871(Array.from(menu.selectedOptions,option=>String(option.value)));
}
function cdqTrialReadingLockedV2819(name,locks){
  const state=cdqStoredFieldStateV2581(name);
  const nativeHiddenLock=!name.startsWith('essai_cdq_')&&state.noView===true&&state.readOnly===true;
  return readOnly||nativeHiddenLock||locks[/_avant_correction(?:_2)?$|(?:^|_)excentricite_avant_|_AvantCorrection$/.test(name)?'avant':'apres'];
}
function cdqRefreshProblemLocksV2819(){
  const locks=cdqTrialProblemLocksV2();if(!locks)return;
  // Native shape actions may already hold readonly=false in the sandbox while
  // a saved problem made the DOM disabled. A new selection still needs a DOM
  // refresh even when PDF.js suppresses that redundant readonly notification.
  for(const field of $('viewer').querySelectorAll('input,textarea'))if(isCorrectionReadingV2736(field.name)){
    const disabled=cdqTrialReadingLockedV2819(field.name,locks);
    const state=cdqStoredFieldStateV2581(field.name);
    if((state.value==='N/É'||field.value==='N/É')&&(disabled||document.activeElement!==field)){const wanted=state.formattedValue??String(state.value??'');if(field.value!==wanted)field.value=wanted;}
    if(field.disabled!==disabled)field.disabled=disabled;
    if(field.readOnly)field.readOnly=false;
  }
}
// PDF.js 6.3.289 exposes only the first choice in getFieldObjects().
// Recover the native V34 kit array before sandbox creation and snapshot restore.
const nativeKitHydrationV2819=new WeakMap();
function hydrateNativeKitV2819(document,objects,displayPages){
  const definitions=objects?.get?.('essai_cdq_etalon_utilise')||objects?.essai_cdq_etalon_utilise;
  const marker=objects?.get?.('essai_cdq__recalcul')||objects?.essai_cdq__recalcul;
  if(!marker||!Array.isArray(definitions)||!definitions.some(d=>d.multipleSelection))return Promise.resolve();
  if(nativeKitHydrationV2819.has(document))return nativeKitHydrationV2819.get(document);
  const pending=(async()=>{
    for(const definition of definitions){
      if(!definition.multipleSelection||!Number.isInteger(definition.page)||definition.page<0)continue;
      const annotations=displayPages?.[definition.page]??await (await document.getPage(definition.page+1)).getAnnotations({intent:'display'});
      const native=annotations.find(a=>a.id===definition.id&&a.fieldName==='essai_cdq_etalon_utilise'&&a.multiSelect);
      if(!native||!Array.isArray(native.fieldValue))throw Error('Les kits du rapport ne peuvent pas être restaurés.');
      definition.value=[...native.fieldValue];
    }
  })();
  nativeKitHydrationV2819.set(document,pending);
  return pending;
}
function cdqRestoreInteractiveFieldsV2581(){
  if(!doc||!fieldDefinitions)return;
  const trialLocks=cdqTrialProblemLocksV2();
  const controls=$('viewer').querySelectorAll('.textWidgetAnnotation input,.textWidgetAnnotation textarea,.choiceWidgetAnnotation select');
  for(const field of controls){
    const name=String(field.name||'');if(!name)continue;
    const state=cdqStoredFieldStateV2581(name);
    if(name===reportFieldNameV2819(fieldDefinitions,'client_technicien')&&techniciansV2767&&field.tagName==='SELECT'&&cdqNewReportIdentityV2779()){
      const next=technicianFieldV2767({},techniciansV2767,{currentValue:state.value});
      state.items=next.items;
      for(const definition of cdqFieldDefinitionsV2581(name)){definition.items=next.items;doc.annotationStorage.setValue(definition.id,{items:next.items});}
      const allowed=new Set(next.items.map(item=>item.exportValue));
      for(const option of [...field.options])if(!allowed.has(option.value))option.remove();
    }
    // Existing reports retain their authored PDF choices and selection.
    // Extra directory names are displayed only in the HTML control, not
    // written to PDF /Opt or the persistent report fields until user choice.
    if(name===reportFieldNameV2819(fieldDefinitions,'client_technicien')&&techniciansV2767&&field.tagName==='SELECT'&&!cdqNewReportIdentityV2779()){
      const choices=technicianFieldV2767({},techniciansV2767,{currentValue:state.value})?.items||[];
      for(const item of choices)if(![...field.options].some(option=>option.value===item.exportValue))field.add(new Option(item.displayValue,item.exportValue));
    }
    if(document.activeElement!==field){
      if(field.tagName==='SELECT'){
        // A new technician may be absent from the bundled dropdown. These
        // option changes are included in PDF.js' saved Opt dictionary too.
        if(Array.isArray(state.items))for(const item of state.items)if(![...field.options].some(option=>option.value===item.exportValue))field.add(new Option(item.displayValue,item.exportValue));
        const wanted=new Set(Array.isArray(state.value)?state.value.map(String):[String(state.value??'')]);
        for(const option of field.options)option.selected=wanted.has(String(option.value));
      }else{
        const raw=Array.isArray(state.value)?state.value.join(' + '):String(state.value??'');
        const wanted=state.formattedValue??raw;
        if(field.value!==wanted)field.value=wanted;
      }
    }
    // The full V34 and hybrid family measurements have dynamic NV locks. The saved /Ff
    // describes the previous save; current problems determine their state
    // after a correction, an opening or an annotation-layer rebuild/zoom.
    const trialMeasure=trialLocks&&isCorrectionReadingV2736(name);
    if(trialMeasure){
      const locked=cdqTrialReadingLockedV2819(name,trialLocks);
      field.disabled=locked;
      // PDF.js synchronizes runtime readonly changes through disabled only.
      // A second HTML readOnly lock would survive the next corrected/none
      // selection even after the PDF script has made this field editable.
      field.readOnly=false;
      continue;
    }
    // Only the PDF's own read-only flag (or the user's Lecture role) may lock
    // a master field. Re-rendering/zooming must never turn editable client
    // fields into a blank disabled overlay.
    if(!readOnly&&!state.readOnly){
      field.disabled=false;
      field.readOnly=false;
    }
  }
}

let cdqViewportFieldTimerV2550=0,cdqDirectTextFieldV2557=null,cdqNavigationTextFieldV2562=null;
function cdqKeyboardVisibleV2560(){
  const viewport=window.visualViewport;
  if(!viewport)return false;
  const layoutHeight=Math.max(window.innerHeight||0,document.documentElement?.clientHeight||0);
  if(!layoutHeight)return false;
  return layoutHeight-viewport.height>Math.max(120,layoutHeight*.16);
}
function cdqSetKeyboardLayoutV2560(active){
  const want=!!active,body=document.body,container=$('container');
  if(body.classList.contains('cdq-keyboard-field')===want)return;
  const before=container?.getBoundingClientRect?.();
  body.classList.toggle('cdq-keyboard-field',want);
  const after=container?.getBoundingClientRect?.();
  if(!before||!after)return;
  const dx=after.left-before.left,dy=after.top-before.top;
  if(Math.abs(dx)>.5)container.scrollLeft+=dx;
  if(Math.abs(dy)>.5)container.scrollTop+=dy;
}
function cdqRevealFieldV2552(field,center=false){
  if(!field||!field.isConnected)return;
  const container=$('container'),rect=field.getBoundingClientRect(),host=container.getBoundingClientRect();
  if(!rect.width||!rect.height||!host.width||!host.height)return;
  const nav=$('formNav'),navInset=nav&&!nav.hidden?nav.getBoundingClientRect().height:0;
  const safeLeft=host.left+12,safeRight=host.right-12,safeTop=host.top+12,safeBottom=host.bottom-12-navInset;
  const visible=rect.left>=safeLeft&&rect.right<=safeRight&&rect.top>=safeTop&&rect.bottom<=safeBottom;
  if(!center){
    if(visible)return;
    let dx=0,dy=0;
    if(rect.left<safeLeft)dx=rect.left-safeLeft;
    else if(rect.right>safeRight)dx=rect.right-safeRight;
    if(rect.top<safeTop)dy=rect.top-safeTop;
    else if(rect.bottom>safeBottom)dy=rect.bottom-safeBottom;
    if(Math.abs(dx)>2)container.scrollLeft+=dx;
    if(Math.abs(dy)>2)container.scrollTop+=dy;
    return;
  }
  const targetX=host.left+host.width*.5,targetY=safeTop+(safeBottom-safeTop)*.42;
  const centerX=rect.left+rect.width/2,centerY=rect.top+rect.height/2;
  const dx=centerX-targetX,dy=centerY-targetY;
  if(Math.abs(dx)>1)container.scrollLeft+=dx;
  if(Math.abs(dy)>1)container.scrollTop+=dy;
}
function cdqKeyboardFieldV2550(active,field,reveal=true){
  clearTimeout(cdqViewportFieldTimerV2550);
  if(!active||!field){
    cdqSetKeyboardLayoutV2560(false);
    return;
  }
  if(cdqKeyboardVisibleV2560())cdqSetKeyboardLayoutV2560(true);
  if(!reveal)return;
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    if(document.activeElement===field&&cdqDirectTextFieldV2557===field)cdqRevealFieldV2552(field,false);
  }));
}
function cdqScheduleViewportFieldV2550(){
  clearTimeout(cdqViewportFieldTimerV2550);
  cdqViewportFieldTimerV2550=setTimeout(()=>{
    const active=document.activeElement;
    const manual=cdqTextEntryFieldV2550(active)&&active===cdqDirectTextFieldV2557;
    const navigated=cdqTextEntryFieldV2550(active)&&active===cdqNavigationTextFieldV2562;
    const tracked=manual||navigated;
    const keyboard=tracked&&cdqKeyboardVisibleV2560();
    cdqSetKeyboardLayoutV2560(keyboard);
    if(tracked&&keyboard)requestAnimationFrame(()=>cdqRevealFieldV2552(active,navigated));
  },90);
}
let name='Rapport.pdf',fileId='',pending=null,opening=false,closeAfterSave=false,closed=false;
let cdqFitWidthV2753=window.innerWidth,cdqFitFrameV2753=0;
function cdqScheduleWidthFitV2753(){
  const width=window.innerWidth;
  if(width<=0||width===cdqFitWidthV2753||opening)return;
  cdqFitWidthV2753=width;
  if(cdqFitFrameV2753)window.cancelAnimationFrame(cdqFitFrameV2753);
  cdqFitFrameV2753=0;
  if(!viewer||!doc||closed||viewer.currentScaleValue!=='page-width')return;
  const current=doc,currentViewer=viewer,generation=documentGenerationV2730,epoch=pdfWorkV2729().stats().epoch;
  cdqFitFrameV2753=window.requestAnimationFrame(()=>{
    cdqFitFrameV2753=0;
    if(doc!==current||viewer!==currentViewer||viewer.pdfDocument!==current||opening||viewer.currentScaleValue!=='page-width'||viewer.container.clientWidth<=0||!readerOpeningLeaseIsCurrentV2730({generation,currentGeneration:documentGenerationV2730,epoch,currentEpoch:pdfWorkV2729().stats().epoch,closed}))return;
    // Reapply PDF.js' own width preset after layout, preserving its native
    // page and annotation tasks. Keyboard-height changes and manual zoom skip it.
    cdqHoldRenderedLayersV2556(2200);viewer.currentScaleValue='page-width';
  });
}
const readerEquipmentV2746=createReaderEquipmentEmitterV2746({surface:$('viewer'),
  canEmit:()=>!!doc&&!readOnly&&!opening&&!closed,
  getWidgets:name=>cdqFieldDefinitionsV2581(name).map(def=>doc.annotationStorage.getValue(def.id,{...def})),
  getValue:fieldName=>{
    fieldName=reportFieldNameV2819(fieldDefinitions,fieldName);
    const input=[...$('viewer').querySelectorAll('input,textarea,select')].find(field=>field.name===fieldName);
    if(input?.type==='checkbox'){
      // Blank-report recovery selects a green artwork canvas in the DOM only.
      // Keep that visual placeholder out of the equipment/conformity snapshot.
      const stored=cdqStoredFieldStateV2581(fieldName).value;
      return stored===true||stored==='Yes'?'Yes':'Off';
    }
    return input?.value??cdqStoredFieldStateV2581(fieldName).value;
  },send:tell});
function paintBeforePdfWorkV2766(){return new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));}
function measureReaderToolbarV20261208(){
  document.documentElement.style.setProperty('--cdq-reader-toolbar-bottom-v20261208',Math.max(0,$('readerTop').getBoundingClientRect().bottom)+'px');
}
function openingStatusV20261208(value){
  const active=!closed&&(opening||(!doc&&hosted&&['Ouverture…','Chargement du lecteur…'].includes(value)));
  const mask=$('openingMask');
  document.body.classList.toggle('cdq-opening-v20261208',active);
  mask.hidden=!active;mask.setAttribute('aria-busy',String(active));
  if(active){$('openingName').textContent=$('name').textContent||name;$('openingStatus').textContent=value||'Ouverture du PDF…';measureReaderToolbarV20261208();}
}
const toolbarObserverV20261208=new ResizeObserver(measureReaderToolbarV20261208);
toolbarObserverV20261208.observe($('readerTop'));
window.visualViewport?.addEventListener('resize',measureReaderToolbarV20261208);
const status=value=>{const el=$('status');el.textContent=value;$('savingStatus').textContent=value;el.dataset.active=String(!!value);el.dataset.busy=String(!!value&&(saving||opening));openingStatusV20261208(value);};
let readerSaveProgressRequestV2759='';
function renderReaderSaveProgressV2758(requestId,initial=false){
  const value=readerSaveProgressV2758.text({requestId,version,dirty,closed,opening,saving});
  if(!value||!initial&&$('status').textContent!==readerSaveProgressV2758.lastDisplayed())return false;
  readerSaveProgressRequestV2759=requestId;
  readerSaveProgressV2758.displayed(value);return true;
}
function busy(value){saving=value;reportHistory.controls();document.body.classList.toggle('cdq-saving-v2812',value);if(value)$('savingMask').style.setProperty('top',Math.max(0,$('readerTop').getBoundingClientRect().bottom)+'px','important');$('viewer').inert=value||opening||closed||!!bris3013?.receipt();$('savingMask').hidden=!value;for(const id of ['save','saveClose','doneFields','dismissKeyboard','discard','file'])$(id).disabled=value||!doc||opening||readOnly;}
function fail(error){
  const detail=String(error?.message||error);
  const message=/\bInvalidBlob\b/i.test(detail)
    ?'Impossible de conserver le rapport sur cet appareil. Gardez le PDF ouvert, téléchargez une copie de secours puis réessayez.'
    :detail;
  busy(false);status(message);$('closeError').textContent=message;closeAfterSave=false;
}
let cleanSignatureV2782=null,mustSaveV2782=false,userEditedV2783=false;
// L’identité d’une copie neuve est déjà conservée dans le stockage local.
// Terminer doit toujours créer le premier PDF. Retour n’a rien à enregistrer
// tant qu’aucune modification ou reprise n’est engagée.
let localDraft3092=false;
function untouchedLocalDraft3092(){
  return localDraft3092&&mustSaveV2782&&!userEditedV2783&&!lastAttempt&&!pending&&
    !resumeSavedV2767?.dirty&&!resumeSavedV2767?.conflict&&!resumeSavedV2767?.interventionCDQ&&
    !bris3013?.tracked()&&!bris3013?.pending()&&!bris3013?.receipt()&&!bris3013?.intermediate();
}
function hasChangesV2782(snapshot){if(staticDocumentV2788||readOnly)return false;return mustSaveV2782||(userEditedV2783&&(cleanSignatureV2782===null?dirty:reportValueSignatureV2782(snapshot??capturePreparedReaderFieldsV2759())!==cleanSignatureV2782));}
function modified(){if(!readOnly&&!opening){userEditedV2783=true;dirty=true;version++;status('');clearSavePreparationV20261103();scheduleSavePreparationV20261103();}}
function resetDocumentFieldsV2730(){qaFirstPaintOwnerV2731=null;qaFirstPageLeaseCleanupV2731();qaFirstPageLeaseCleanupV2731=()=>{};
  actifSilo3090=null;actifPont3090=null;clearSavePreparationV20261103();
  cleanupWeightsV2871();cleanupWeightsV2871=()=>{};
  const calibrationHelp=$('calibrationHelp');if(calibrationHelp)calibrationHelp.onclick=null;
  readerEquipmentV2746.reset();readerSaveProgressV2758.reset();readerSaveProgressRequestV2759='';
  tableColumnV2737?.dispose();tableColumnV2737=null;visualRefreshV2730.reset();choices?.cancel();form?.reset();touch?.reset();zoomSchedulerV2809.reset();cdqKeyboardFieldV2550(false);menu(true);
  documentPaintV2730?.dispose();documentPaintV2730=null;
  readerCalibration?.dispose?.();
  doc=null;documentTask=null;fieldDefinitions=null;staticDocumentV2788=false;staticSourceBlobV2788=null;readerCalibration=null;formattedFields.clear();fieldTypography.clear();touchedIdentity.clear();lateIdentity=null;
  cdqPerfFinish3025('cancel');
  editingBuffer3011=null;localDraft3092=false;lastAttempt=null;pending=null;dirty=false;version=0;savedVersion=0;cleanSignatureV2782=null;mustSaveV2782=false;userEditedV2783=false;closeAfterSave=false;initialAppliedV2730=false;initialUpdatesV2730=[];
  cdqDirectTextFieldV2557=null;cdqNavigationTextFieldV2562=null;delete $('viewer').dataset.ready;$('viewer').classList.remove('cdq-form');$('viewer').inert=true;
  $('calibrationHelp')?.setAttribute('hidden','');
}
async function destroyReaderDocumentV2730(task=documentTask){qaFirstPaintOwnerV2731=null;qaFirstPageLeaseCleanupV2731();qaFirstPageLeaseCleanupV2731=()=>{};
  documentPaintV2730?.dispose();documentPaintV2730=null;
  viewer.setDocument(null);viewer.linkService.setDocument(null);await scripting.setDocument(null);
  if(task){let taskReset=destroyedReaderTasksV2730.get(task);if(!taskReset){taskReset=Promise.resolve().then(()=>task.destroy());destroyedReaderTasksV2730.set(task,taskReset);}await taskReset;}
}
async function resetClosedDocumentV2730(){
  try{
    const candidate=canvasCandidateV2730,task=documentTask,pageView=viewer.getPageView(0),epoch=pdfWorkV2729().stats().epoch;
    const android=!!window.BalanceCDQNative||/BalanceCDQAndroid\//i.test(navigator.userAgent);
    const keep=!android&&viewer.currentScaleValue==='page-width'&&canRetainReaderCanvasV2730(candidate,{epoch,document:doc,pageView,controls:$('viewer').querySelectorAll('input,textarea,select,button').length,viewport:closedViewportV2730});
    canvasCandidateV2730=null;closedCanvasV2730=null;visualRefreshV2730.reset();
    choices?.cancel();form?.reset();touch?.reset();zoomSchedulerV2809.reset();cdqKeyboardFieldV2550(false);menu(true);
    if(keep){
      // Resolve PageClose/WillClose before destroying the sandbox, without
      // resetting PDFViewer's already-painted page. Drain queued dispatches.
      viewer.eventBus.dispatch('pagesdestroy',{source:viewer});
      await new Promise(resolve=>setTimeout(resolve,0));await new Promise(resolve=>setTimeout(resolve,0));
      await scripting.setDocument(null);await new Promise(resolve=>setTimeout(resolve,0));
      const parkedViewport={...readerViewportV2730(viewer),width:closedViewportV2730?.width,height:closedViewportV2730?.height};
      if(pdfWorkV2729().stats().epoch===epoch&&canRetainReaderCanvasV2730(candidate,{epoch,document:doc,pageView,controls:$('viewer').querySelectorAll('input,textarea,select,button').length,viewport:parkedViewport})){
        candidate.artwork.layer.cancel();clearReaderAnnotationStorageV2730(doc.annotationStorage);
        closedCanvasV2730={...candidate,document:doc,task};
      }else await destroyReaderDocumentV2730(task);
    }else await destroyReaderDocumentV2730(task);
    resetDocumentFieldsV2730();opening=false;fileId='';readOnly=false;autoReportName=false;initialValuesV2730=null;initialPreparedDraftV2730=false;documentTiret3086=null;documentReprise3088=null;reportEngineV2754=null;reportSnapshotV2754=null;snapshotUpdatesV2754=[];engineDefaultsAppliedV2754=false;closedViewportV2730=null;status('Ouverture…');
    await Promise.all([pdfWorker.promise,sandboxReady]);tell({type:'CDQ_READER_READY'});
  }catch{tell({type:'CDQ_READER_RESET_FAILED_V2730'});}
}
function close(){if(bris3013?.pending()){status('Terminez le bris de sceau avant la fermeture.');return;}protectionSilo3087?.detach();protectionSilo3087=null;bris3013?.detach();bris3013=null;releaseRetirementReaderV186();releaseRetirementReaderV186=()=>{};reportHistory.reset(null);if(resumeContextV2767&&!opening&&!closed&&doc&&!resumeSavedV2767?.conflict&&!(readOnly&&resumeSavedV2767?.interventionCDQ))resumeJournalV2767.close(resumeContextV2767);clearTimeout(resumeTimerV2767);if(closed)return;clearSavePreparationV20261103();readerSaveProgressV2758.close();clearReaderTemplatePaintV2753();qaFirstPaintOwnerV2731=null;qaFirstPageLeaseCleanupV2731();qaFirstPageLeaseCleanupV2731=()=>{};closedViewportV2730=readerViewportV2730(viewer);closed=true;documentGenerationV2730++;dirty=false;$('viewer').inert=true;$('viewer').style.opacity='0';try{$('closeDialog').close()}catch(_){};tell({type:'CDQ_READER_CLOSE',reusable:hosted});if(hosted)resetPromiseV2730=resetClosedDocumentV2730();else history.back();}
// Limiter le contrôle aux formulaires CDQ reconnus et aux saisies du lecteur.
// La validation embarquée peut ouvrir deux alertes natives au départ de la
// case. Intercepter les insertions invalides avant PDF.js et le journal de saisie.
function mesureRapport3096(field){
  const name=String(field?.name??'');
  const match=/^(essai_cdq_)?(?:capacite_maximale|echelon|charge_excentricite|charge_point_\d+_charge_(?:utilisee|contrainte)(?:_2)?)$/.exec(name);
  if(!match&&!isCorrectionReadingV2736(name))return false;
  if(reportEngineV2754?.family||actifSilo3090||actifPont3090)return true;
  // Ouverture du fichier autonome, sans le contexte du dossier client.
  const prefix=name.startsWith('essai_cdq_')?'essai_cdq_':'';
  return cdqFieldDefinitionsV2581('essai_cdq_statut_global').length>0&&
    ['capacite_maximale','echelon','etendue_verifiee','identification_balance']
      .every(name=>cdqFieldDefinitionsV2581(prefix+name).length);
}
let avisInsertion3097='';
function effacerAvisInsertion3097(){
  if(avisInsertion3097&&$('status').textContent===avisInsertion3097)status('');
  avisInsertion3097='';
}
// Un caractère écarté au milieu d’une frappe ne doit pas produire un autre nombre.
// La couche PDF peut recréer les widgets. Le refus suit le champ du
// document ouvert et sa copie locale, jamais le PDF remis au client.
const reprises3098=new Map();
function messageReprise3098(name){
  const label=name.endsWith('echelon')?'Échelon':name.endsWith('capacite_maximale')?'Capacité':
    isCorrectionReadingV2736(name)?'Lecture':'Charge';
  return label+' · Saisie interrompue. Effacez ou sélectionnez la valeur complète pour la corriger.';
}
function controleSaisie3098(field){
  if(!field?.name||!doc||!mesureRapport3096(field))return false;
  return reportEngineV2754?.family!=='precision'&&!cdqFieldDefinitionsV2581('type_plateau').length;
}
function erreurSaisie3098(field){
  if(reprises3098.has(field?.name))return reprises3098.get(field.name);
  const name=String(field?.name||'').replace(/^essai_cdq_/,'');
  if(!/^(?:charge_excentricite|charge_point_\d+_charge_(?:contrainte|utilisee)(?:_2)?)$/.test(name)||!controleSaisie3098(field))return '';
  const v=String(field.value??'').replace(/\s/g,'');
  if(!v||v==='-'&&(name.includes('_contrainte')||chargeTiret3086(field.name)))return '';
  if(/[a-zé]/i.test(v))return 'Charge · Saisissez seulement le nombre dans l’unité du rapport.';
  return /^\+?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(v)?'':'Charge · Entrez un nombre complet ou effacez le champ.';
}
function signalerSaisie3098(field,message){
  field.dataset.invalidCharge3098='1';
  field.setCustomValidity(message);
  field.setAttribute('aria-invalid','true');
  status(message);
}
function reprendreSaisie3098(field){
  if(!reprises3098.delete(field.name))return;
  delete field.dataset.invalidCharge3098;
  field.setCustomValidity('');
  field.removeAttribute('aria-invalid');
  effacerAvisInsertion3097();
}
function verifierInsertion3096(event){
  effacerAvisInsertion3097();
  const field=event.target;
  if(!event.cancelable||event.isComposing||!event.inputType?.startsWith('insert')||
     !doc||opening||saving||readOnly||closed||field.disabled||field.readOnly)return;
  if(reprises3098.has(field?.name)){
    if(field.value.length&&field.selectionStart===0&&field.selectionEnd===field.value.length)reprendreSaisie3098(field);
    else{
      event.preventDefault();event.stopImmediatePropagation();
      signalerSaisie3098(field,reprises3098.get(field.name));return;
    }
  }
  const client=clientExamen3096(field);
  if(!client&&!mesureRapport3096(field))return;
  const text=event.data??event.dataTransfer?.getData('text/plain');
  if(!text)return;
  const value=field.value.slice(0,field.selectionStart)+text+field.value.slice(field.selectionEnd);
  if(client){
    if(value.length<=field.maxLength)return;
    event.preventDefault();
    event.stopImmediatePropagation();
    status('Nom du client · 80 caractères maximum. Raccourcis le nom pour le saisir en entier.');
    return;
  }
  // Conserver les formes en cours de saisie comme « 0, ». Les règles métier
  // (valeur, précision, avertissements) restent celles du rapport à la validation.
  const raw=value.replace(/\s/g,'');
  const lecture=isCorrectionReadingV2736(field.name);
  // Une lecture refusée ne doit jamais parvenir au compteur du formulaire.
  if(lecture&&/^[+-]?(?:\d|[.,]\d)/.test(raw)){
    const source=field.name.startsWith('essai_cdq_')?'essai_cdq_echelon':'echelon';
    const echelon=$('viewer').querySelector('[name="'+source+'"]')?.value??cdqStoredFieldStateV2581(source).value;
    if(!validMeasurementStep3097(echelon)){
      event.preventDefault();event.stopImmediatePropagation();
      avisInsertion3097='Lecture · Entrez un échelon valide avant de saisir cette mesure.';
      status(avisInsertion3097);return;
    }
  }
  const charge=/(?:^|_)charge_(?:excentricite|utilisee(?:_2)?)$/.test(field.name);
  const contrainte=/_charge_contrainte(?:_2)?$/.test(field.name);
  // Le clavier doit pouvoir construire une surcharge, une mesure signée ou
  // une charge suivie de son unité. La validation complète reste à la sortie.
  if(lecture&&(/^[+-]?\d*(?:[.,]\d*)?$/.test(raw)||/^o(?:\.(?:l)?)?$/i.test(raw)))return;
  if(!lecture&&/^\+?\d*(?:[.,]\d*)?$/.test(raw))return;
  if((contrainte||chargeTiret3086(field.name))&&raw==='-')return;
  if(charge&&/^\d+(?:[.,]\d*)?[a-zé]+$/i.test(raw))return;
  event.preventDefault();
  event.stopImmediatePropagation();
  const label=field.name.endsWith('echelon')?'Échelon':charge||contrainte?'Charge':lecture?'Lecture':'Capacité';
  const remplaceTout=field.selectionStart===0&&field.selectionEnd===field.value.length;
  if(controleSaisie3098(field)&&((!remplaceTout&&/\d/.test(field.value))||text==='-'||text==='−')){
    avisInsertion3097=messageReprise3098(field.name);
    reprises3098.set(field.name,avisInsertion3097);
    field.setSelectionRange(field.selectionEnd,field.selectionEnd);
    signalerSaisie3098(field,avisInsertion3097);return;
  }
  avisInsertion3097=lecture?'Lecture · Entrez un nombre, un tiret (-) ou O.L pour une surcharge.':
    label+' · Entrez un nombre avec une seule virgule ou un seul point décimal.';
  status(avisInsertion3097);
}
function isDivision3088(field){
  return !!field&&(field.name===ECHELON_FIELD_V22||
    field.name==='echelon'&&(rapportsTiret3086.has(reportEngineV2754?.family)||chargeTiret3086('charge_excentricite')));
}
function divisionField3088(){
  return $('viewer').querySelector('input[name="essai_cdq_echelon"],input[name="echelon"]');
}
function validateEchelonV22(field){
  if(!isDivision3088(field)||field.disabled||field.readOnly)return true;
  const message=echelonErrorV22(field.name,field.value);
  field.setCustomValidity(message);
  if(!message){field.removeAttribute('aria-invalid');return true;}
  field.setAttribute('aria-invalid','true');status(message);
  field.focus({preventScroll:true});field.reportValidity();return false;
}

// Les fenêtres du lecteur ont leurs propres annulations. Respecter la
// sélection antérieure et ne jamais choisir Enregistrer ou Abandonner ici.
function backInReader3103(){
  if(changementSilo3090||closed)return;
  if(bris3013?.visible())return requestClose();
  if($('closeDialog').open){
    if(!saving)$('keepEditing').click();
    return;
  }
  if(choices?.isOpen()){choices.cancel();return;}
  if(readerCalibration?.dismiss?.())return;
  // Calendrier du certificat et autres dialogues natifs du rapport.
  const dialog=document.activeElement?.closest?.('dialog[open]')||document.querySelector('dialog[open]');
  if(dialog){
    if(dialog.dispatchEvent(new Event('cancel',{cancelable:true}))&&dialog.open)dialog.close();
    return;
  }
  if(!$('more').hidden){$('cancelMenu').click();return;}
  return requestClose();
}
async function requestClose(finaliser3013=false){
  if(changementSilo3090)return;
  if(readerCalibration?.dismiss?.()){tell({type:'CDQ_READER_CLOSE_CANCELLED_V2640'});return;}
  if(opening&&hosted&&!finaliser3013&&!saving&&!pending&&fileId&&$('viewer').inert&&
     !bris3013?.pending()&&$('viewer').dataset.ready!=='true'){
    // Le masque est encore affiché. Aucun champ n'a été rendu modifiable.
    // Ne pas clôturer le journal d'un brouillon en cours de récupération.
    closed=true;documentGenerationV2730++;clearTimeout(resumeTimerV2767);
    releaseRetirementReaderV186();releaseRetirementReaderV186=()=>{};
    tell({type:'CDQ_READER_CLOSE',reusable:false});return;
  }
  if(bris3013?.visible()){await bris3013.back();return;}
  if(saving){status('');return;}
  if((finaliser3013===true||bris3013?.intermediate()&&!hasChangesV2782())&&bris3013&&doc&&!opening&&!closed&&!pending&&!readOnly){
    // Terminer doit offrir la déclaration même si le PDF est inchangé.
    const fields=capturePreparedReaderFieldsV2759();
    if(bris3013.legal(fields)||finaliser3013===true&&bris3013.statutManquant(fields)){await finishDocument();return;}
  }
  if(!bris3013?.tracked()&&doc&&!opening&&!closed&&!pending&&!lastAttempt&&!mustSaveV2782&&!dirty&&!userEditedV2783&&!$('viewer').contains(document.activeElement)){
    close();return;
  }
  const closeDocV2782=doc,closeGenerationV2782=documentGenerationV2730;
  commitActive();await new Promise(r=>setTimeout(r,120));
  if(doc!==closeDocV2782||documentGenerationV2730!==closeGenerationV2782||closed||opening||saving)return;
  if(readOnly||(!bris3013?.tracked()&&!hasChangesV2782())||(!finaliser3013&&untouchedLocalDraft3092())){close();return;}
  if(!validateEchelonV22(divisionField3088()))return;
  if(decimalGuard&&!decimalGuard.validate())return;
  if(bris3013?.tracked()){
    try{
      await visualRefreshV2730.flush();
      if(doc!==closeDocV2782||closed||opening||saving)return;
      if(bris3013.assess(capturePreparedReaderFieldsV2759())){
        if(finaliser3013===true||bris3013.receipt()){await finishDocument();return;}
        busy(true);
        if(!bris3013.receipt()&&!await bris3013.gate(capturePreparedReaderFieldsV2759(),'close')){
          busy(false);tell({type:'CDQ_READER_CLOSE_CANCELLED_V2640'});return;
        }
        busy(false);
      }
    }catch(error){fail(error);tell({type:'CDQ_READER_CLOSE_CANCELLED_V2640'});return}
  }
  $('discard').disabled=!!bris3013?.pending();
  $('closeError').textContent='';if(!$('closeDialog').open)$('closeDialog').showModal();
  $('keepEditing').focus();
}
// V27.58: older snapshots can contain the current field format beside a
// stale widget format. For one text widget with the same value, both describe
// the same annotation. Restore the canonical format without changing answers,
// template actions, widget flags, choices, buttons or multi-widget fields.
function plainIdentity3011(name,defs){
  if(!/^(?:essai_cdq_)?client_(?:nom|adresse|ville|telephone|province|code_postal)$/.test(name)||defs.length!==1)return false;
  const d=defs[0];
  return d?.type==='text'&&!!d.id&&!d.password&&!d.hidden&&!d.datetimeFormat&&!d.hasDatetimeHTML&&
    d.editable!==false&&!d.readOnly&&!d.actions?.Format&&!d.actions?.has?.('Format')&&
    !d.actions?.Calculate&&!d.actions?.has?.('Calculate');
}
function cdqPointErrors3013(fields){
  if(!fields?.essai_cdq__recalcul)return fields;
  let updated=fields;
  for(const [name,state] of Object.entries(fields)){
    if(state.value!=='N/É')continue;
    const match=/^(charge_point_\d+)_(avant|apres)_correction(_2)?$/.exec(name);
    if(!match)continue;
    const [,point,phase,slot='']=match;
    const errorName=point+'_erreur_'+phase+slot,error=fields[errorName];
    const mass=String(fields[point+'_charge_utilisee'+slot]?.value??'').trim();
    if(!mass||mass==='-'||!error||!['','-'].includes(String(error.value??'')))continue;
    const correct=e=>e.value==='-'&&e.formattedValue==='-';
    if(correct(error)&&(!error.widgets||error.widgets.every(correct)))continue;
    const pair={value:'-',formattedValue:'-'};
    if(updated===fields)updated={...fields};
    updated[errorName]={...error,...pair,...(error.widgets?{widgets:error.widgets.map(w=>({...w,...pair}))}:{})};
  }
  return updated;
}
function coherentReportFormatsV2758(fields,objects){
  let coherent=fields;
  for(const [name,state]of Object.entries(fields||{})){
    const raw=objects instanceof Map?objects.get(name):objects?.[name];
    const defs=raw?Array.isArray(raw)?raw:[raw]:[];
    if(plainIdentity3011(name,defs)&&typeof state.value==='string'&&!state.readOnly){
      const widgets=state.widgets||[],w=widgets[0];
      if((!widgets.length||widgets.length===1&&w.id===defs[0].id&&!w.readOnly)&&
         (state.formattedValue!=null&&state.formattedValue!==state.value||
          w&&(w.value!==state.value||w.formattedValue!=null&&w.formattedValue!==state.value))){
        if(coherent===fields)coherent={...fields};
        coherent[name]={...state,formattedValue:state.value,...(w?{widgets:[{...w,value:state.value,formattedValue:state.value}]}:{})};
        continue;
      }
    }
    if(defs.length!==1||defs[0]?.type!=='text'||!Array.isArray(state.widgets)||state.widgets.length!==1)continue;
    const widget=state.widgets[0];
    if(widget.id!==defs[0].id||widget.value!==state.value||typeof state.formattedValue!=='string'||typeof widget.formattedValue!=='string'||widget.formattedValue===state.formattedValue)continue;
    if(coherent===fields)coherent={...fields};
    coherent[name]={...state,widgets:[{...widget,formattedValue:state.formattedValue}]};
  }
  return cdqPointErrors3013(coherent);
}
// Réévaluer le bilan dans le même moteur que celui du modèle, après
// restauration des mesures et avant la capture commune du PDF et de la liste.
async function recalculerReprise3088(current){
  if(!current||current!==doc||current!==documentReprise3088||!useProblemHistory3065())return;
  const calc=cdqFieldDefinitionsV2581('essai_cdq__recalcul')[0];
  if(!calc?.id)return;
  const ready=sandboxReady,generation=documentGenerationV2730;
  await dispatchReaderSandboxEventV2731(ready,{id:calc.id,name:'Calculate',value:''});
  if(closed||current!==doc||generation!==documentGenerationV2730||ready!==sandboxReady)
    throw Error('Le rapport a changé pendant le calcul.');
}
async function outputSnapshotV2754(){
  if(decimalGuard&&!decimalGuard.validateAll())throw Error('Corrigez la valeur signalée avant d’enregistrer.');
  const current=doc,generation=documentGenerationV2730;
  commitActive();await new Promise(resolve=>setTimeout(resolve,120));
  await scripting.dispatchWillSave();await new Promise(resolve=>setTimeout(resolve,0));
  await recalculerReprise3088(current);await visualRefreshV2730.flush();
  if(current!==doc||generation!==documentGenerationV2730||closed)throw Error('Le rapport a changé pendant son enregistrement.');
  const fields=capturePreparedReaderFieldsV2759();
  return {reportSnapshotV2754:fields};
}
function capturePreparedReaderFieldsV2759(){
  const fields=captureReportFieldsV2754(fieldDefinitions,cdqStoredFieldStateV2581,definition=>{
    const state=doc.annotationStorage.getValue(definition.id,definition)||definition;
    // PDF.js updates annotationStorage before external sandbox listeners. Its
    // internal listener removes detail.id, so the display cache may be older.
    const formattedValue=state.formattedValue??formattedFields.get(definition.id);
    return {...definition,...state,...(formattedValue!==undefined?{formattedValue}:{})};
  });
  return cdqPointErrors3013(fields);
}
// Undo covers one committed field edit and all values calculated from it.
// Keep only changed field records for each edit, never an extra PDF or canvas.
const reportHistory = (() => {
  let owner = null, baseline = null, field = '', inputKind = '', pendingEdit = false, applying = false;
  let provenance3013=null, groupingProblem=false;
  let past = [], future = [], settleTimer, activeSandbox = null;
  const queued = new Map();
  const surface = $('viewer'), undo = $('undoEdit'), redo = $('redoEdit');
  function available() {
    return !!doc && doc === owner && !closed && !opening && !readOnly && !staticDocumentV2788 && !bris3013?.receipt();
  }
  function controls() {
    const locked = !available() || saving || applying;
    undo.disabled = locked || !(past.length || pendingEdit);
    redo.disabled = locked || !future.length;
  }
  function reset(current) {
    clearTimeout(settleTimer);
    owner = current; baseline = null; field = ''; inputKind = ''; pendingEdit = false; applying = false;
    activeSandbox = null;
    if (current && sandboxReady) {
      const ready = sandboxReady;
      ready.then(sandbox => {
        if (owner === current && sandboxReady === ready) activeSandbox = sandbox;
      }, () => {});
    }
    past = []; future = []; controls();
  }
  function collect() {
    if (!pendingEdit || !baseline || !available() || applying) return;
    // Les événements PDF de la liste sont différés. Finir leur validation avant
    // de figer le détail, les mesures affectées, les voyants et le bilan.
    if(field==='essai_cdq_probleme_constate'&&useProblemHistory3065()){
      for (const [run, sandbox] of queued) if (sandbox === activeSandbox) run();
    }
    const current = capturePreparedReaderFieldsV2759(), before = Object.create(null), after = Object.create(null);
    for (const name of Object.keys(current)) {
      if (JSON.stringify(baseline[name]) === JSON.stringify(current[name])) continue;
      before[name] = baseline[name]; after[name] = current[name];
    }
    if (Object.keys(before).length) {
      past.push({field,before,after,sealBefore:provenance3013,sealAfter:bris3013?.measure(field)});
      future = [];
    }
    baseline = null; field = ''; inputKind = ''; pendingEdit = false; controls();
  }
  function begin(event) {
    if (!available() || saving || applying || groupingProblem) return;
    const target = event.target.closest?.('input,textarea,select,button,[data-element-id]');
    if (!target || target.disabled || target.readOnly) return;
    const name = target.name || target.getAttribute('data-element-id') || '';
    if (!name) return;
    const kind = event.type === 'beforeinput' ? event.inputType : '';
    if (pendingEdit && (field !== name || event.type === 'pointerdown' ||
        (kind && inputKind && (kind !== inputKind || kind === 'insertFromPaste')))) collect();
    if (!baseline || field !== name) {
      field = name;
      baseline = capturePreparedReaderFieldsV2759();
      provenance3013=bris3013?.measure(field);
    }
    clearTimeout(settleTimer);
    if (kind) inputKind = kind;
    if (event.type !== 'focusin') pendingEdit = true;
    controls();
  }
  for (const type of ['focusin','pointerdown','beforeinput','change','input']) surface.addEventListener(type, begin, true);
  surface.addEventListener('focusout', () => {
    clearTimeout(settleTimer);
    settleTimer = setTimeout(collect, 160);
  });
  // PDF.js normally dispatches field actions on the next task. Retain that
  // order, but let Undo/Redo finish earlier blur, format and calculation
  // actions before taking the history snapshot, in the same turn as the click.
  function dispatch(ready, event) {
    if (!available() || !activeSandbox || ready !== sandboxReady ||
        !event.id || event.id === 'doc' || event.id === 'page') {
      return dispatchReaderSandboxEventV2731(ready, event);
    }
    const sandbox = activeSandbox, current = doc, generation = documentGenerationV2730;
    return new Promise((resolve, reject) => {
      function run() {
        if (!queued.delete(run)) return;
        if (current !== owner || current !== doc || closed ||
            generation !== documentGenerationV2730 || ready !== sandboxReady) {
          resolve(); return;
        }
        try {
          const result=sandbox.dispatchEvent(event);
          if(event.name==='Keystroke'&&!event.willCommit&&bris3013)try{bris3013.sandbox(event.id)}catch(error){status(error.message)}
          resolve(result);
        }catch(error){reject(error);}
      }
      queued.set(run, sandbox);
      // Traiter la frappe avant qu’un clic ou Tab valide le texte antérieur.
      const actif = document.activeElement;
      // PDF.js fabrique la touche suivante depuis la valeur DOM courante.
      // Ne laisser aucune frappe de texte derrière un timer (lectures, charges,
      // identité). La file conserve l’ordre des événements du même document.
      const frappeImmediate = event.name === 'Keystroke' && !event.willCommit &&
        actif?.getAttribute('data-element-id') === event.id &&
        (actif.matches?.('.textWidgetAnnotation input,.textWidgetAnnotation textarea') || mesureRapport3096(actif));
      queueMicrotask(() => {
        if (!queued.has(run)) return;
        if (!frappeImmediate) { setTimeout(run, 0); return; }
        // Conserver l’ordre des actions (y compris Focus) jusqu’à cette frappe.
        for (const [action, moteur] of queued) {
          if (moteur === sandbox) action();
          if (action === run) break;
        }
      });
    });
  }
  // La validation du choix peut aussi effacer Précisions. Il s’agit d’un
  // seul geste, même si la boîte rend le focus avant le prochain tour.
  function commitProblem(select, commit) {
    if (!available() || saving || applying || !useProblemHistory3065()) return commit();
    clearTimeout(settleTimer);
    collect();
    field = select.name;
    baseline = capturePreparedReaderFieldsV2759();
    provenance3013 = bris3013?.measure(field);
    pendingEdit = groupingProblem = true;
    try { commit(); }
    finally { groupingProblem = false; collect(); }
  }
  function replayProblem(definition, primary, target, previous) {
    // La validation PDF de cette liste lit la sélection interne. Un simple
    // Keystroke avec willCommit ne renseigne pas changeEx dans PDF.js.
    const selected = [].concat(primary.value ?? []).map(String);
    const id = definition.id;
    activeSandbox.dispatchEvent({id, name:'Keystroke', value:previous.essai_cdq_probleme_constate?.value ?? [],
      change:selected, changeEx:selected, willCommit:false, commitKey:1, keyDown:false});
    activeSandbox.dispatchEvent({id, name:'Validate', value:selected[0] ?? ''});
    // Le changement de défaut réinitialise certains essais dans le moteur.
    // Rétablir les saisies de ce geste aussi dans le moteur pour que le
    // prochain calcul utilise les mêmes valeurs que la surface du lecteur.
    for (const [name, state] of Object.entries(target)) {
      if (!isCorrectionReadingV2736(name) && name !== 'essai_cdq_precisions' && name !== 'essai_cdq_historique_mesures') continue;
      if (state.value === previous[name]?.value || state.value === 'N/É') continue;
      const widget = cdqFieldDefinitionsV2581(name).find(item => item.id);
      if (widget) activeSandbox.dispatchEvent({id:widget.id, name:'Validate', value:state.value});
    }
  }
  function move(forward) {
    if (!available() || saving || applying) return;
    clearTimeout(settleTimer);
    try {
      commitActive();
      for (const [run, sandbox] of queued) if (sandbox === activeSandbox) run();
      visualRefreshV2730.flush();
      collect();
      const from = forward ? future : past, to = forward ? past : future;
      const edit = from.at(-1);
      if (!edit) return;
      const all = forward ? edit.after : edit.before;
      applying = true;
      const primary = all[edit.field];
      const definition = cdqFieldDefinitionsV2581(edit.field).find(widget => widget.id && !widget.readOnly);
      if (primary && definition && activeSandbox && edit.field === 'essai_cdq_probleme_constate' && definition.type === 'listbox' && useProblemHistory3065()) {
        replayProblem(definition, primary, all, forward ? edit.before : edit.after);
      } else if (primary && definition && activeSandbox) {
        activeSandbox.dispatchEvent({id:definition.id, name:'Keystroke',
          value:primary.value, willCommit:true, commitKey:1, selStart:0, selEnd:String(primary.value ?? '').length});
      }
      const updates = restoreReportFieldsV2754(all, {objects:fieldDefinitions, storage:doc.annotationStorage});
      for (const update of updates) {
        if (update.formattedValue === undefined) {
          formattedFields.delete(update.id);
          doc.annotationStorage.setValue(update.id, {formattedValue:null});
        }
      }
      restoreSnapshotV2754(updates);
      // Unscripted AcroForms have no PDF.js sandbox listener on the widget.
      // Update painted controls as well as storage, including multiple widgets
      // sharing a field name. Unpainted pages read the same annotation storage.
      for (const update of updates) {
        const control = surface.querySelector('[data-element-id="' + CSS.escape(update.id) + '"]');
        if (!control) continue;
        if (control.matches('input[type=checkbox],input[type=radio]')) control.checked = update.value === true;
        else if (control instanceof HTMLSelectElement) {
          const selected = new Set([].concat(update.value ?? '').map(String));
          for (const option of control.options) option.selected = selected.has(option.value);
        } else if (control.matches('input,textarea')) {
          control.value = String(update.formattedValue ?? update.value ?? '');
        }
      }
      from.pop(); to.push(edit);
      bris3013?.history(edit.field,forward?edit.sealAfter:edit.sealBefore);
      modified(); readerCalibration?.refresh(); choices?.refresh(); readerEquipmentV2746.changed();
      visualRefreshV2730.schedule(); scheduleReaderResumeV2767();
      rememberReaderV2767(false,true);
    } catch (error) {
      status(error.message);
    } finally {
      applying = false; controls();
    }
  }
  undo.onclick = () => move(false);
  redo.onclick = () => move(true);
  return {reset, controls, dispatch, commitProblem};
})();

let savePreparationTimerV20261103=null;
function savePreparationIdentityV20261103(fields=capturePreparedReaderFieldsV2759()){
  const work=pdfWorkV2729(),epoch=work.stats().epoch,annotations=annotationStateKeyV20261103(doc?.annotationStorage);
  return {owner:doc,work,epoch,reusable:annotations!==null,key:JSON.stringify([documentGenerationV2730,epoch,version,fileId,name,reportEngineV2754,fields,annotations])};
}
const savePreparationV20261103=createReaderSavePreparationV20261103({
  isCurrent:identity=>{
    if(!doc||identity.owner!==doc||closed||opening||readOnly||!reportEngineV2754||identity.work.stats().epoch!==identity.epoch)return false;
    return identity.key===savePreparationIdentityV20261103().key;
  },
  prepare:async(identity,check,onQueued)=>{
    const writing=performance.now();
    const bytes=await identity.owner.saveDocument();check();
    const normalizing=performance.now();
    try{cdqPerfReader3025()?.measure('pdfSave',normalizing-writing,'annotations');}catch{}
    // Use the existing approved normalization, unchanged for every family.
    const prepared=await identity.work.request('save',{bytes,summary:false,prime:!saving,managedSnapshotV3053:true},{epoch:identity.epoch,onQueued,valid:()=>{try{check();return true;}catch{return false;}}});check();
    try{cdqPerfReader3025()?.measure('pdfSave',performance.now()-normalizing,'normalization');}catch{}
    const blob=new Blob([prepared.bytes],{type:'application/pdf'});
    if(blob.size<8||blob.size>16*1024*1024||(await blob.slice(0,5).text())!=='%PDF-')throw Error('Le PDF préparé est invalide ou dépasse 16 Mo.');
    check();return {preparedPdfV2759:blob,pdfSaveInfoV2753:validatedPdfSaveInfoV2753(prepared.info)};
  }
});
function clearSavePreparationV20261103(){clearTimeout(savePreparationTimerV20261103);savePreparationTimerV20261103=null;savePreparationV20261103.clear();}
function canPrepareSaveIdleV20261103(){
  const active=document.activeElement;
  return !!doc&&!opening&&!closed&&!saving&&!readOnly&&!staticDocumentV2788&&hosted&&!!fileId&&!!reportEngineV2754&&!resumeSavedV2767?.conflict&&!document.hidden&&!touch?.active&&!choices?.isOpen()&&!(active&&$('viewer').contains(active)&&active.matches?.('input,textarea,select,[contenteditable="true"]'))&&!(pdfWorkV2729().stats().pending>0);
}
function scheduleSavePreparationV20261103(){
  clearTimeout(savePreparationTimerV20261103);
  savePreparationTimerV20261103=setTimeout(async()=>{
    savePreparationTimerV20261103=null;
    // No blur, validation, WillSave or local acknowledgement in speculation.
    // A new user action during the asynchronous visual flush wins priority.
    if(!canPrepareSaveIdleV20261103())return;
    try{
      if(!hasChangesV2782())return;
      await visualRefreshV2730.flush();
      if(!canPrepareSaveIdleV20261103())return;
      const identity=savePreparationIdentityV20261103();
      if(identity.reusable)await savePreparationV20261103.get(identity);
    }catch{/* A failed anticipation leaves normal saving available. */}
  },1200);
}
async function outputPreparedSnapshotV2759(){
  const current=doc,generation=documentGenerationV2730,work=pdfWorkV2729(),epoch=work.stats().epoch;
  const check=()=>{if(!current||current!==doc||generation!==documentGenerationV2730||closed||opening||work.stats().epoch!==epoch)throw Error('Le rapport a changé pendant son enregistrement.');};
  clearTimeout(savePreparationTimerV20261103);savePreparationTimerV20261103=null;check();
  // Final validation, active-field commit and WillSave are always performed.
  // Reuse is decided afterwards, against the complete resulting snapshot.
  const snapshot=await outputSnapshotV2754();check();
  const identity=savePreparationIdentityV20261103(snapshot.reportSnapshotV2754);
  const before=savePreparationV20261103.stats(),start=performance.now();
  const prepared=await savePreparationV20261103.get(identity,{foreground:true});check();
  try{
    const after=savePreparationV20261103.stats();
    const source=after.reused>before.reused?'reuse':after.joined>before.joined?'join':'prepare';
    cdqPerfReader3025()?.measure('pdfSave',performance.now()-start,source);
  }catch{}
  if(identity.key!==savePreparationIdentityV20261103().key)throw Error('Les réponses ont changé pendant la préparation du PDF. Réessayez l’enregistrement.');
  return {...snapshot,...prepared};
}
async function output(){
  // Static lists have no report snapshot and download their original bytes.
  if(staticDocumentV2788)return {blob:staticSourceBlobV2788};
  const work=pdfWorkV2729(),workEpoch=work.stats().epoch;
  if(decimalGuard&&!decimalGuard.validateAll())throw Error("Corrigez la valeur signalée avant d’enregistrer.");
  commitActive();await new Promise(r=>setTimeout(r,120));
  await scripting.dispatchWillSave();await new Promise(r=>setTimeout(r,0));
  await visualRefreshV2730.flush();
  let bytes=await doc.saveDocument();
  const prepared=await work.request('save',{bytes,summary:false},{epoch:workEpoch});
  return {blob:new Blob([prepared.bytes],{type:'application/pdf'}),pdfSaveInfoV2753:validatedPdfSaveInfoV2753(prepared.info)};
}
function identifierChampsMesure3013(){
  for(const input of $('viewer').querySelectorAll('input[name]:not([aria-label]):not([aria-labelledby])')){
    const nom=input.name.replace(/^essai_cdq_/,'');
    const point=/^charge_point_([0-9]+)_(apres|avant)_correction$/.exec(nom);
    const titre=nom==='echelon'?'Échelon':nom==='identification_balance'?'Identification de la balance':
      point?(point[2]==='apres'?'Après':'Avant')+' correction, point '+point[1]:'';
    if(titre)input.setAttribute('aria-label',titre);
  }
}
async function finishDocument(){
  if(saving||!doc)return;
  if(readOnly||(!hosted||!fileId)&&!dirty){close();return;}
  // Close after the local durable write is acknowledged. Drive uploads continue
  // independently, and a failed local write keeps the answers in this reader.
  closeAfterSave=true;
  try{await save();}finally{if(!saving&&!pending)closeAfterSave=false;}
}
async function save(external=false){
  if(!doc||opening||closed||saving||readOnly&&!external)return;
  // Ctrl+S peut précéder la sortie du champ. Éviter que le script PDF
  // efface le préfixe refusé ou ouvre une alerte avant la correction.
  if(!readOnly&&erreurSaisie3098(document.activeElement)&&decimalGuard&&!decimalGuard.validate())return;
  const preflightDocV2782=doc,preflightGenerationV2782=documentGenerationV2730;
  commitActive();
  const confirmerSceau=()=>closeAfterSave&&!external&&bris3013?.legal(capturePreparedReaderFieldsV2759());
  if(!bris3013?.tracked()&&!confirmerSceau()&&!external&&hosted&&fileId&&!hasChangesV2782()){
    await new Promise(r=>setTimeout(r,120));
    if(doc!==preflightDocV2782||documentGenerationV2730!==preflightGenerationV2782||closed||opening||saving||readOnly)return;
    if(!hasChangesV2782()){dirty=false;status('');if(closeAfterSave){closeAfterSave=false;close();}return;}
  }
  if(!readOnly&&!validateEchelonV22(divisionField3088()))return;
  if(!readOnly&&decimalGuard&&!decimalGuard.validateAll())return;
  commitActive();busy(true);$('closeError').textContent='';status('');
  const feedbackDocV2766=doc,feedbackGenerationV2766=documentGenerationV2730;
  try{
    await paintBeforePdfWorkV2766();
    if(doc!==feedbackDocV2766||closed||feedbackGenerationV2766!==documentGenerationV2730)throw Error('Le rapport a changé pendant son enregistrement.');
    if(protectionSilo3087&&!external){
      rememberReaderV2767();
      protectionSilo3087.verifier(capturePreparedReaderFieldsV2759());
    }
    if(bris3013&&!external&&!bris3013.receipt()){
      const snapshot=version;
      await visualRefreshV2730.flush();
      if(closed||doc!==feedbackDocV2766||version!==snapshot)throw Error('Le rapport a changé. Reprenez l’enregistrement.');
      if(!await bris3013.decision(capturePreparedReaderFieldsV2759(),closeAfterSave)){
        busy(false);closeAfterSave=false;tell({type:'CDQ_READER_CLOSE_CANCELLED_V2640'});return;
      }
      if(closed||doc!==feedbackDocV2766||version!==snapshot)throw Error('Le rapport a changé. Reprenez l’enregistrement.');
      if(!bris3013.tracked()&&!hasChangesV2782()){
        dirty=false;busy(false);status('');if(closeAfterSave){closeAfterSave=false;close();}return;
      }
    }
    // A lost local acknowledgement retries the exact durable payload. Reusing
    // its request id must not serialize and repair the whole PDF again.
    if(bris3013?.receipt()){
      await bris3013.confirm(bris3013.receipt());
      lastAttempt=null;mustSaveV2782=false;userEditedV2783=false;dirty=false;
      savedVersion=version;cleanSignatureV2782=reportValueSignatureV2782(capturePreparedReaderFieldsV2759());
      busy(false);rememberReaderV2767(true);status('Rapport et bris de sceau confirmés dans Drive.');
      if(closeAfterSave){closeAfterSave=false;close()}return;
    }
    const dataOnly=!!reportEngineV2754&&hosted&&!!fileId&&!external;
    const retryIdentityV20261103=dataOnly&&lastAttempt?.version===version?savePreparationIdentityV20261103():null;
    const reusable=lastAttempt?.version===version&&(dataOnly?!!lastAttempt.reportSnapshotV2754&&lastAttempt.preparedPdfV2759 instanceof Blob&&retryIdentityV20261103.reusable&&lastAttempt.retryKeyV20261103===retryIdentityV20261103.key:!!lastAttempt.blob);
    let cdqPerfPrep3025;
    try {
      if(hosted&&!external){
        const perf=cdqPerfReader3025();
        cdqPerfPending3025=perf?.start('pdfSave');
        if(perf&&!reusable)cdqPerfPrep3025=performance.now();
      }
    } catch {}
    const prepared=reusable?lastAttempt:dataOnly?await outputPreparedSnapshotV2759():await output();
    try { if(cdqPerfPrep3025!=null) cdqPerfReader3025()?.measure(
      'pdfSave',performance.now()-cdqPerfPrep3025,'local','ok'); } catch {}
    const {blob,pdfSaveInfoV2753}=prepared,snapshot=version;
    if(bris3013?.tracked()){
      const go=await bris3013.gate(prepared.reportSnapshotV2754||capturePreparedReaderFieldsV2759(),closeAfterSave?'finish':'save');
      if(!go){cdqPerfFinish3025('cancel');busy(false);closeAfterSave=false;tell({type:'CDQ_READER_CLOSE_CANCELLED_V2640'});return;}
      if(closed||doc!==feedbackDocV2766||version!==snapshot)throw Error('Des réponses ont changé. Reprenez l’enregistrement.');
    }
    verifyReaderDraft3013();
    if(external||!hosted||!fileId){cdqPerfFinish3025('cancel');const receipt=await downloadPdf(blob,name);busy(false);
    // Phase 1.1 (E8) : un export vers Téléchargements n'est PAS un
    // enregistrement. Le message doit le dire, sinon le technicien croit
    // son rapport sauvegardé alors qu'aucun enregistrement suivi n'existe.
    status(external?receipt+' — Copie seulement : vos modifications ne sont pas enregistrées dans le dossier.':receipt);
    if(closeAfterSave){closeAfterSave=false;close();}return;}
    const requestId=reusable?lastAttempt.id:'save-'+crypto.randomUUID();
    let calibrationDevicesV2784=null;try{calibrationDevicesV2784=reusable?lastAttempt.calibrationDevicesV2784:readerCalibration?.snapshot()||null;}catch{}
    lastAttempt={id:requestId,version:snapshot,...prepared,calibrationDevicesV2784,...(dataOnly?{retryKeyV20261103:savePreparationIdentityV20261103(prepared.reportSnapshotV2754).key}:{}),semanticSignatureV2782:reportValueSignatureV2782(prepared.reportSnapshotV2754||capturePreparedReaderFieldsV2759())};
    bris3013?.beforeSend(requestId);
    pending={id:requestId,version:snapshot};
    readerSaveProgressV2758.begin(requestId,snapshot,reportEngineV2754);
    pending.timer=setTimeout(()=>{if(pending?.id!==requestId)return;cdqPerfFinish3025('error');pending=null;fail(new Error('La sauvegarde n’a pas encore été confirmée. Le PDF reste ouvert; réessayez ou téléchargez vos réponses.'));},90000);
    status('');
    if(dataOnly)tell({type:'CDQ_READER_SAVE_SNAPSHOT_V2754',reportSnapshotV2754:prepared.reportSnapshotV2754,preparedPdfV2759:prepared.preparedPdfV2759,name,requestId,calibrationDevicesV2784});
    else tell({type:'CDQ_READER_SAVE',blob,name,requestId,readerPreparedVersion:2730,pdfSaveInfoV2753,calibrationDevicesV2784});
  }catch(e){
    cdqPerfFinish3025('error');fail(e);
    if(e.code==='CDQ_BRIS_STATUT_REQUIS'&&!closed&&!opening&&!choices?.isOpen()){
      const choice=$('viewer').querySelector('button.cdq-choice-field[name="'+e.field+'"]');
      if(choice&&choices?.open(choice)){choixStatutBris3013=true;$('choiceTitle').textContent=e.message;}
      tell({type:'CDQ_READER_CLOSE_CANCELLED_V2640'});
    }
  }
}
const liaisonSilo3090=liaisonPattes3090(tell);
let actifSilo3090=null,actifPont3090=null,changementSilo3090=false;
async function changerPattes3090(n,pont=false){
  const cible=pont?actifPont3090:actifSilo3090;
  if(!cible||!doc||opening||closed||saving||readOnly||pending||changementSilo3090)return;
  const source=cible,owner=doc,epoch=pdfWorkV2729().stats().epoch;
  const check=()=>{
    if(doc!==owner||closed||pdfWorkV2729().stats().epoch!==epoch)throw Error('Le dossier du rapport a changé.');
    verifyReaderDraft3013();
    if(resumeSavedV2767?.conflict||lastAttempt||bris3013?.tracked()||bris3013?.intermediate()||bris3013?.receipt())
      throw Error('Terminez l’enregistrement ou le bris de sceau en cours et rouvrez ce rapport avant de modifier la grille.');
  };
  changementSilo3090=true;busy(true);
  try{
    check();
    const {reportSnapshotV2754:fields}=await outputSnapshotV2754();check();
    let values,blob,liaison;
    if(pont){
      if(n===nombreSections3090(fields))return;
      verifierSections3090(fields,n);
      const bytes=await owner.getData();check();
      const variante=await adapterSections3090(bytes,n);check();
      blob=new Blob([variante],{type:'application/pdf'});
      values={...fields,section:{value:String(n),readOnly:true}};
      // Le PDF commande la visibilité des mesures. Ne pas recopier les
      // indicateurs noView de la grille précédente dans la nouvelle.
      for(const [name,field] of Object.entries(values)){
        if(!/^(?:B4_|_cdq_visual_p)/.test(name)||!field.widgets)continue;
        values[name]={...field,widgets:field.widgets.map(({noView,noPrint,...widget})=>widget)};
      }
    }else{
      if(n===nombrePattes3090(fields))return;
      values=transfererSilo3090(fields,n);
      if(protectionSilo3087)protectionSilo3087.verifier(fields);
      if(await verifierOrigine3090(source.blob)!==nombrePattes3090(fields))throw Error('Le modèle ouvert a changé.');
      check();
      blob=await modelePattes3090(n);check();
      liaison=await liaisonSilo3090.prepare(source,n);check();
    }
    if(resumeContextV2767&&!rememberReaderV2767())throw Error('La copie locale du rapport ne peut pas être protégée. Réessayez.');
    const viewport={scale:viewer.currentScale,page:viewer.currentPageNumber,left:$('container').scrollLeft,top:$('container').scrollTop};
    const next={...source,blob,bris3013:pont?source.bris3013:liaison.context,readerPreparedVersion:undefined,readerNormalizedV2730:false,
      preparedBlob:null,staticArtworkV2753:null,initialValues:null};
    // Aucun message de fermeture, aucune création et aucun envoi : on remplace
    // seulement le document PDF.js dans la même session du même fichier.
    clearTimeout(resumeTimerV2767);opening=true;documentGenerationV2730++;
    bris3013?.detach();bris3013=null;protectionSilo3087?.detach();protectionSilo3087=null;
    releaseRetirementReaderV186();releaseRetirementReaderV186=()=>{};
    reportHistory.reset(null);clearReaderTemplatePaintV2753();canvasCandidateV2730=null;
    await destroyReaderDocumentV2730();
    resetDocumentFieldsV2730();opening=false;documentTiret3086=null;documentReprise3088=null;
    if(closed||pdfWorkV2729().stats().epoch!==epoch)return;
    try{
      await open(next,{fields:values,viewport,liaison});
    }catch(error){
      // Garder une voie de retour même si le nouveau rendu échoue.
      if(!closed&&!doc&&pdfWorkV2729().stats().epoch===epoch)
        await open(source,{fields,viewport});
      throw error;
    }
  }catch(error){
    if(!closed&&pdfWorkV2729().stats().epoch===epoch)fail(error);
  }finally{
    changementSilo3090=false;
    if(!closed&&pdfWorkV2729().stats().epoch===epoch)busy(false);
  }
}
async function open(data,transfer=null){
  const work=pdfWorkV2729(),workEpoch=work.stats().epoch;
  await resetPromiseV2730;
  if(work.stats().epoch!==workEpoch)throw Error('Le compte a changé pendant l’ouverture du rapport.');
  if(data.preparedEpoch!==undefined&&data.preparedEpoch!==workEpoch)throw Error('Le compte ou l’accès Drive a changé.');
  applyReaderTheme(data.theme);
  if(data.desktop===true){document.body.classList.add('cdq-reader-pc');document.body.classList.remove('cdq-reader-mobile');$('readerTop').append($('name'));$('readerNameBar')?.remove();}
  else{document.body.classList.add('cdq-reader-mobile');document.body.classList.remove('cdq-reader-pc');$('readerTop').append($('name'));}
  let blob=data.blob;
  if(!(blob instanceof Blob)||blob.size>32*1024*1024||(await blob.slice(0,5).text())!=='%PDF-')throw Error('PDF invalide (32 Mo maximum).');
  if(work.stats().epoch!==workEpoch)throw Error('Le compte a changé pendant l’ouverture du rapport.');
  if(doc||opening)return; // A repeated OPEN must never erase current answers.
  let generation=++documentGenerationV2730;
  const checkLease=()=>{if(!readerOpeningLeaseIsCurrentV2730({generation,currentGeneration:documentGenerationV2730,epoch:workEpoch,currentEpoch:work.stats().epoch,closed}))throw Error('Le compte ou le rapport a changé pendant son ouverture.');if(reuse&&(!sameReaderViewportV2730(retained?.viewport,readerViewportV2730(viewer))||!readerCanvasGeometryMatchesV2730(retained?.artwork,viewer.getPageView(0))))throw Error('Les dimensions du lecteur ont changé.');};
  visualRefreshV2730.reset();delete $('viewer').dataset.cdqFamily;delete $('viewer').dataset.cdqTemplatePaintV2753;opening=true;closed=false;autoReportName=data.autoReportName===true;
  $('viewer').inert=true;$('viewer').style.opacity='0';name=String(data.name||'Rapport.pdf');fileId=String(data.fileId||'');readOnly=!!data.readOnly;
  reportEngineV2754=reportContextV2754(data.reportEngineV2754);reportSnapshotV2754=data.reportSnapshotV2754?reportFieldsV2754(data.reportSnapshotV2754):null;snapshotUpdatesV2754=[];engineDefaultsAppliedV2754=false;
  reprises3098.clear();
  resumeContextV2767=data.resumeContextV2767||null;
  resumeSavedV2767=resumeContextV2767?resumeJournalV2767.restore(resumeContextV2767):null;
  protectionSilo3087?.detach();protectionSilo3087=null;
  bris3013?.detach();bris3013=null;
  if(!readOnly&&data.bris3013&&!resumeContextV2767&&reportEngineV2754){
    // Le profil local autorisé reste associé à sa copie quand le sélecteur
    // est hors ligne. Le service vérifiera à nouveau le compte au retour.
    const c=data.bris3013;
    resumeContextV2767={owner:c.owner,sessionId:c.readerSession||'local-'+c.reportId,
      clientId:c.clientId,fileId,localCopy:true,revision:JSON.stringify([c.reportId,reportEngineV2754.baseRevision,''])};
    resumeSavedV2767=resumeJournalV2767.restore(resumeContextV2767);
  }
  if(!readOnly&&data.bris3013)resumeSavedV2767=repriseBris3013(data.bris3013,resumeContextV2767,resumeJournalV2767,resumeSavedV2767);
  technicianReaderId=String(data.readerRequestId||'');
  techniciansV2767=normalizeTechniciansV2767(data.techniciansV2767);
  initialValuesV2730=data.initialValues||null;initialAppliedV2730=false;initialUpdatesV2730=[];initialPreparedDraftV2730=data.readerPreparedVersion===2730&&(isCacheableReaderDraftV2730({...data,bytes:blob.size})||isWeightCreationDraftV2872({...data,bytes:blob.size}));
  localDraft3092=data.localDraft3092===true&&hosted&&!!fileId&&initialPreparedDraftV2730&&
    !transfer&&!reportSnapshotV2754&&data.modeleId!=='precision'&&!readOnly;
  $('name').textContent=name;$('empty').style.display='none';delete $('viewer').dataset.ready;
  const openingPhaseV2979=(phase,label)=>{phase3007(phase);$('viewer').dataset.cdqOpeningPhaseV2979=phase;
    status(phase==='ready'?'':label);
  };
  openingPhaseV2979('preparing','Préparation du rapport…');
  let preparedBlob=data.preparedBlob instanceof Blob?data.preparedBlob:data.readerPreparedVersion===2730?blob:null;
  readerEquipmentV2746.configure(String(data.readerRequestId||data.readerSession||''));
  readerSaveProgressV2758.open({owner:data.saveProgressOwnerV2758,readerRequestId:String(data.readerRequestId||data.readerSession||''),readerPhaseV2757:data.readerPhaseV2757||0});
  let sourceBytes,retained=closedCanvasV2730,reuse=false,preparedPaintV2753=null;
  let staticArtworkV2753=data.preparedEpoch===workEpoch?data.staticArtworkV2753:null,artworkEpochV2753=data.preparedEpoch;
  const preparedInfoV2753=info=>{staticArtworkV2753=info.staticArtworkV2753||null;artworkEpochV2753=workEpoch;};
  closedCanvasV2730=null;
  // This opening owns the retained task before its first asynchronous read.
  // A concurrent close can therefore destroy it through the normal reset.
  if(retained)documentTask=retained.task;
  try{
    const release=await acquireRetirementReader(data);
    if(closed||generation!==documentGenerationV2730){release();return;}
    releaseRetirementReaderV186=release;
    openingPhaseV2979('verifying','Vérification du document…');
    if(transfer){
      resumeSavedV2767={fields:transfer.fields,viewport:transfer.viewport,dirty:true};
    }else if(!readOnly&&!reportEngineV2754&&resumeSavedV2767?.dirty){
      // Une coupure après le changement laisse le PDF Drive dans son ancienne
      // variante. Recréer d'abord la grille du brouillon, avant sa restauration.
      const n=nombrePattes3090(resumeSavedV2767.fields);
      if(n&&await verifierOrigine3090(blob)!==n){
        checkLease();
        const liaison=await liaisonSilo3090.prepare(data,n);checkLease();
        blob=await modelePattes3090(n);checkLease();
        preparedBlob=null;staticArtworkV2753=null;
        data={...data,blob,bris3013:liaison.context,preparedBlob:null,staticArtworkV2753:null,
          readerPreparedVersion:undefined,readerNormalizedV2730:false,initialValues:null};
        liaison.commit?.();
      }
    }
    const masterCDQ={"table":"ce964649208565076b24239866ff8b079a069e68d67ef2a8366b841080da6930","precision":"1bec07a4f5d3f64d4e841b004366c4e13682ccaff58f344657183ff33aa6adef","multitete":"c357a5dc830195dce68db3aff4f36edd47c7ee93db12806485a0ed11abf988f6"};
    const refCDQ=reportEngineV2754?.template;
    if(refCDQ?.version===2754&&Object.hasOwn(masterCDQ,refCDQ.modeleId)&&
       masterCDQ[refCDQ.modeleId]===refCDQ.sha256&&
       await readerSourceKeyV2730(await blob.arrayBuffer())===refCDQ.sha256){
      checkLease();
      preparedBlob=null;
      staticArtworkV2753=null;
      data={...data,readerNormalizedV2730:false};
    }
    const sectionsReprises=nombreSections3090((!readOnly&&resumeSavedV2767?.fields)||reportSnapshotV2754);
    const ouvrirSource3090=async()=>{
      const bytes=await readReaderOpeningBytesV2753({blob,preparedBlob,readerPreparedVersion:data.readerPreparedVersion,readerNormalizedV2730:data.readerNormalizedV2730,preparedEpoch:data.preparedEpoch,work,epoch:workEpoch,checkCurrent:checkLease,onPrepared:preparedInfoV2753});
      checkLease();
      if(!sectionsReprises||transfer)return bytes;
      const version=await adapterSections3090(bytes,sectionsReprises);
      checkLease();
      if(version!==bytes)staticArtworkV2753=null;
      return version;
    };
    sourceBytes=await ouvrirSource3090();
    checkLease();
    const sourceLength=sourceBytes.byteLength,cacheSource={...data,bytes:sourceLength};
    const paintDigest3011=await readerSourceKeyV2730(sourceBytes);checkLease();
    const sourceKind=preparedBlob?(isCacheableReaderDraftV2730(cacheSource)?'draft':isCacheableReaderDocumentV2730(cacheSource)?'document':null):null,eligible=!!sourceKind;
    const key=eligible?paintDigest3011:null;checkLease();
    const authoredTemplateV2935=authoredTemplateSHAsV2935.has(reportEngineV2754?.template?.sha256)||authoredTemplateSHAsV2935.has(key||paintDigest3011);checkLease();
    $('viewer').dataset.cdqAuthoredR9V2935=String(authoredTemplateV2935);
    reuse=eligible&&canReuseReaderCanvasV2730(retained,{key,epoch:workEpoch,viewport:readerViewportV2730(viewer),pageView:viewer.getPageView(0)});
    if(retained&&!reuse){await destroyReaderDocumentV2730(retained.task);retained=null;checkLease();}
    if(!reuse&&readerTemplatePaintAvailableV2753()){
      const paintKey=key||paintDigest3011;checkLease();
      preparedPaintV2753=await prepareReaderTemplatePaintV2753({sourceSha256:paintKey,sourceBytesLength:sourceLength,staticArtwork:staticArtworkV2753,preparedEpoch:artworkEpochV2753,epoch:workEpoch,targetPhysicalWidth:$('container').clientWidth*devicePixelRatio,checkCurrent:checkLease});checkLease();
    }
    openingPhaseV2979('display','Préparation de l’affichage…');
    for(let attempt=0;attempt<2;attempt++){
      let attemptTask=null;
      try{
        canvasCandidateV2730=eligible?{key,epoch:workEpoch,bytes:sourceLength,sourceKind,pristineIdentity:false}:null;
        let firstPaint;
        if(reuse){
          $('viewer').dataset.cdqTemplatePaintV2753='retained';
          doc=retained.document;documentTask=attemptTask=retained.task;
          firstPaint=documentPaintV2730={wait:async()=>{},dispose(){}};
          await rebuildReaderAnnotationsV2730({cached:retained,document:doc,pageView:viewer.getPageView(0),ui:readerUIV2730,viewer});checkLease();
          viewer.eventBus.dispatch('annotationlayerrendered',{source:viewer.getPageView(0),pageNumber:1,error:null});
          $('container').scrollTop=0;$('container').scrollLeft=0;
        }else{
          // Keep the original RGB pixels on the Canvas2D path. In particular,
          // avoid transferring OffscreenCanvas bitmaps back into a software
          // canvas before result badges sample those same page pixels.
          const camionCanvasPreparationV2755=prepareCamionCanvasBoundaryV2755({sourceBytes,staticArtwork:staticArtworkV2753,preparedEpoch:artworkEpochV2753,epoch:workEpoch,pdfjsVersion:api.version,checkCurrent:checkLease});
          const camionCanvasBoundaryV2755=camionCanvasPreparationV2755===null?null:await camionCanvasPreparationV2755;checkLease();
          const trainCalendarPreparationV2755=camionCanvasBoundaryV2755===null?prepareTrainCalendarBoundaryV2755({sourceBytes,staticArtwork:staticArtworkV2753,preparedEpoch:artworkEpochV2753,epoch:workEpoch,pdfjsVersion:api.version,checkCurrent:checkLease}):null;
          const trainCalendarBoundaryV2755=trainCalendarPreparationV2755===null?null:await trainCalendarPreparationV2755;checkLease();
          const task=documentTask=attemptTask=api.getDocument({data:sourceBytes,worker:pdfWorker,standardFontDataUrl:assets+'standard_fonts/',cMapUrl:assets+'cmaps/',cMapPacked:true,wasmUrl:assets+'wasm/',isEvalSupported:false,enableXfa:false,enableHWA:false,isOffscreenCanvasSupported:false});
          const parsed=await task.promise;checkLease();doc=parsed;
          installCamionCanvasBoundaryV2755(parsed,camionCanvasBoundaryV2755);
          installTrainCalendarBoundaryV2755(parsed,trainCalendarBoundaryV2755);
          if(eligible)protectReaderSnapshotsV2730(doc);
          qaFirstPaintOwnerV2731=Object.freeze({document:doc,generation,epoch:workEpoch,paint:preparedPaintV2753??blankReaderPaint3011(paintDigest3011,sourceLength,workEpoch,parsed.numPages)});
          firstPaint=documentPaintV2730=cancellableReaderPaintV2730(firstReaderPaintV2682(viewer.eventBus));viewer.setDocument(doc);viewer.linkService.setDocument(doc);
        }
        doc.annotationStorage.onSetModified=()=>{if(!readOnly&&!opening&&(userEditedV2783||mustSaveV2782)){dirty=true;status('');}};
        $('save').hidden=readOnly;$('saveClose').hidden=readOnly;
        // Scripting can initialise fields after the first canvas appears. Input
        // becomes available only after the canvas, widgets and calculations.
        openingPhaseV2979('fields','Préparation des champs du rapport…');
        // PDF.js peut rejeter pagesPromise avant de résoudre firstPagePromise.
        const first=viewer.firstPagePromise;
        const pageReady=viewer.pagesPromise?Promise.race([first,viewer.pagesPromise.then(()=>first)]):first;
        const [metadata]=await Promise.all([readReaderMetadataV2724(doc),pageReady]);checkLease();
        const {fields,actions,typography,firstPageHasAnnotations}=metadata;fieldDefinitions=fields;fieldFontNamesV2871=metadata.fontNames||new Map();
        await hydrateNativeKitV2819(doc,fields,metadata.displayPages);checkLease();
        $('viewer').dataset.cdqV34=String(cdqFieldDefinitionsV2581('essai_cdq__recalcul').length>0);
        staticDocumentV2788=(fields instanceof Map?fields.size:Object.keys(fields||{}).length)===0;
        if(staticDocumentV2788){
          if(reportEngineV2754||reportSnapshotV2754)throw Error('Le modèle du rapport ne contient aucun champ. Ses réponses restent conservées.');
          readOnly=true;staticSourceBlobV2788=blob;$('save').hidden=true;$('saveClose').hidden=true;
        }
        $('viewer').dataset.cdqT05=String(metadata.t05===true);
        if(!reportEngineV2754&&!readOnly&&data.reportEngineImportV2754&&artworkEpochV2753===workEpoch){
          const {matchReportTemplateV2754}=await import('./report-engine-match-v2754.mjs');
          checkLease();
          const template=matchReportTemplateV2754({staticArtworkV2753,fields});
          if(template)reportEngineV2754=reportContextV2754({...data.reportEngineImportV2754,template,family:template.modeleId});
        }
         // Select only the exact approved Suspendue field schema before restoring
         // the original cyan widget appearance in CSS; never repaint the page.
         $('viewer').dataset.cdqFamily=approvedReportMetadataFamilyV2735(fields)||'';
        tableColumnV2737?.dispose();tableColumnV2737=installReaderTableColumnV2737({surface:$('viewer'),getDocument:()=>doc,getFields:()=>fieldDefinitions,getPageView:index=>viewer.getPageView(index),afterChange:()=>{}});
        if(canvasCandidateV2730)canvasCandidateV2730.pristineIdentity=hasPristineIdentityV2730(fields);
        if(cdqFieldDefinitionsV2581('identification_balance').length)autoReportName=true;
        for(const [field,size] of typography)fieldTypography.set(field,size);
        applyFieldTypography();cdqApplyConstraintDefaultsV2583();
        readerCalibration=installReaderCalibration({surface:$('viewer'),doc,fields,requestId:technicianReaderId});
        cleanupWeightsV2871();cleanupWeightsV2871=installWeightsControlsV2871({surface:$('viewer'),doc,fields,writeReference:(name,value)=>{
          for(const definition of cdqFieldDefinitionsV2581(name)){
            if(!definition.id||readOnly||definition.readOnly)continue;
            definition.value=value;definition.formattedValue=value;
            doc.annotationStorage.setValue(definition.id,{value,formattedValue:value});
            viewer.eventBus.dispatch('updatefromsandbox',{source:window,detail:{id:definition.id,value,formattedValue:value}});
            viewer.eventBus.dispatch('dispatcheventinsandbox',{source:viewer,detail:{id:definition.id,name:'Keystroke',value,willCommit:true,commitKey:1,selStart:0,selEnd:value.length}});
          }
        }});
        nativeInput.configure(fields);$('viewer').classList.toggle('cdq-form',!!(fields?.get?.('client_nom')||fields?.client_nom)&&!!(fields?.get?.('charge_point_1_charge_utilisee')||fields?.charge_point_1_charge_utilisee));
        // Fresh artwork and sandbox startup compete for the same browser
        // thread. Let PDF.js finish its first paint before initializing actions.
        // Its automatic request shares this one sandbox; a retained canvas
        // resolves this wait immediately and keeps its existing startup path.
        openingPhaseV2979('painting','Affichage du rapport…');
        await firstPaint.wait(firstPageHasAnnotations);checkLease();
        openingPhaseV2979('calculations','Initialisation des calculs du rapport…');
        await scripting.setDocument(doc);checkLease();
        if(reuse&&(fields?.size||fields&&Object.keys(fields).length||actions)&&!scripting.ready)throw Error('Les calculs du PDF n’ont pas pu redémarrer.');
        if(fields?.size||fields&&Object.keys(fields).length||actions){const deadline=Date.now()+12000;while(!scripting.ready){checkLease();if(Date.now()>deadline)throw Error('Les calculs du PDF n’ont pas pu démarrer. Fermez le document puis réessayez.');await new Promise(r=>setTimeout(r,25));}await awaitReaderPageActionsV2731(scripting,viewer.currentPageNumber,{pdfjsVersion:api.version,checkLease});}
        if(initialAppliedV2730){restoreInitialIdentityV2730();dirty=true;version++;}
        if(reportSnapshotV2754||engineDefaultsAppliedV2754||doc===documentReprise3088&&resumeSavedV2767?.fields){
          const activeResults=reportEngineV2754&&useProblemHistory3065();
          restoreSnapshotV2754(activeResults?calculatedOpeningFields(snapshotUpdatesV2754,doc.annotationStorage,doc===documentReprise3088):snapshotUpdatesV2754);
          await recalculerReprise3088(doc);checkLease();
        }
        else if(reportEngineV2754?.family==='multitete'&&authoredTemplateV2935){
          // Use PDF.js's existing disabled text widgets for these fixed numbers.
          // Unlike identity defaults, this display update never marks a new entry.
          const labels=[];
          for(let n=1;n<=14;n++){
            const name='charge_point_'+n+'_numero_tete',defs=cdqFieldDefinitionsV2581(name);
            if(defs.length!==1||!defs[0].id)break;
            const state=cdqStoredFieldStateV2581(name);
            if(!state.readOnly||String(state.value)!==String(n)||
               (state.formattedValue!=null&&String(state.formattedValue)!==String(n)))break;
            labels.push({id:defs[0].id,value:state.value,readOnly:true});
          }
          if(labels.length===14)for(const detail of labels)
            viewer.eventBus.dispatch('updatefromsandbox',{source:window,detail});
        }
        // Libellé fixe des anciennes captures et des modèles sur rail. Le même
        // widget alimente l’écran, l’instantané transmis et la copie PDF.
        if(!readOnly&&$('viewer').dataset.cdqFamily==='trackscale'){
          const name='type_balance',defs=cdqFieldDefinitionsV2581(name),state=cdqStoredFieldStateV2581(name);
          if(defs.length===1&&defs[0].id&&state.readOnly&&state.value==='Balance track scale')
            restoreSnapshotV2754([{id:defs[0].id,name,value:'Balance sur rail',formattedValue:'Balance sur rail'}]);
        }
        if(engineDefaultsAppliedV2754&&!readOnly){dirty=true;version++;}
        cdqRestoreInteractiveFieldsV2581();choices.refresh();
        if(readOnly)for(const field of $('viewer').querySelectorAll('input,textarea,select,button'))field.disabled=true;
        readerCalibration?.refresh();
        openingPhaseV2979('finishing','Finalisation de l’ouverture…');
        visualRefreshV2730.schedule();
        await visualRefreshV2730.flush();checkLease();
        form.refresh();
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));checkLease();
        await visualRefreshV2730.flush();checkLease();
        if(canvasCandidateV2730)canvasCandidateV2730.viewport=readerViewportV2730(viewer);
        if(reuse&&!canRetainReaderCanvasV2730(canvasCandidateV2730,{epoch:workEpoch,document:doc,pageView:viewer.getPageView(0),controls:$('viewer').querySelectorAll('input,textarea,select,button').length,viewport:retained.viewport}))throw Error('Le rendu du rapport a changé pendant son ouverture.');
        if(!readOnly&&resumeSavedV2767?.dirty&&!resumeSavedV2767.conflict){
          for(const el of $('viewer').querySelectorAll('input[name],textarea[name]')){
            if(resumeSavedV2767.fields?.[el.name]?.saisieInterrompue3098!==true||!controleSaisie3098(el))continue;
            const message=messageReprise3098(el.name);
            reprises3098.set(el.name,message);
            signalerSaisie3098(el,message);
          }
        }
        const champsOuverts3097=staticDocumentV2788?null:capturePreparedReaderFieldsV2759();
        const siloInitial3097=initialAppliedV2730&&!reportEngineV2754&&doc===documentTiret3086&&champsOuverts3097&&!!nombrePattes3090(champsOuverts3097);
        mustSaveV2782=!readOnly&&(initialPreparedDraftV2730||siloInitial3097||restoredReaderNeedsSaveV2784(resumeSavedV2767));
        cleanSignatureV2782=staticDocumentV2788?null:reportValueSignatureV2782(champsOuverts3097);userEditedV2783=false;dirty=mustSaveV2782;
        if(!readOnly&&!staticDocumentV2788&&data.bris3013){
          const reference=doc,lease=generation;
          bris3013=suivreBris3013({c:data.bris3013,engine:reportEngineV2754,context:resumeContextV2767,
            saved:resumeSavedV2767,surface:$('viewer'),definitions:cdqFieldDefinitionsV2581,capture:capturePreparedReaderFieldsV2759,
            checkpoint:rememberReaderV2767,active:()=>!closed&&reference===doc&&lease===documentGenerationV2730,
            blocked:()=>opening||saving||readOnly||staticDocumentV2788,tell,marker:data.readerRequestId,api,assets,
            onError:e=>status(e.message),currentTechnician:()=>techniciansV2767?.current||''});
        }
        if(!readOnly&&!staticDocumentV2788&&!reportEngineV2754&&!bris3013&&doc===documentTiret3086){
          protectionSilo3087=protegerSiloSansPreuve(capturePreparedReaderFieldsV2759(),$('viewer'),!!resumeSavedV2767?.dirty);
        }
        if(!readOnly&&!staticDocumentV2788&&cdqFieldDefinitionsV2581('section').length&&nombreSections3090(capturePreparedReaderFieldsV2759())){
          actifPont3090=data;
          choices.refresh();form.refresh();
          if(transfer){mustSaveV2782=true;dirty=true;userEditedV2783=true;version++;}
        }else if(!readOnly&&!reportEngineV2754&&doc===documentTiret3086){
          actifSilo3090=data;
          choices.refresh();form.refresh();
          if(transfer){
            if(!nombrePattes3090(capturePreparedReaderFieldsV2759()))throw Error('Le nouveau silo ne peut pas être relu.');
            mustSaveV2782=true;dirty=true;userEditedV2783=true;version++;
            transfer.liaison?.commit?.();
          }
        }else if(transfer)throw Error('La nouvelle grille de silo n’a pas été reconnue.');
        identifierChampsMesure3013();opening=false;reportHistory.reset(doc);busy(false);$('viewer').style.opacity='';$('viewer').dataset.ready='true';openingPhaseV2979('ready','');
        cdqScheduleWidthFitV2753();applyLateIdentity();
        if(resumeSavedV2767?.viewport){const v=resumeSavedV2767.viewport;if(Number.isFinite(v.scale)&&v.scale>=.35&&v.scale<=4)viewer.currentScale=v.scale;viewer.currentPageNumber=Math.max(1,Math.min(viewer.pagesCount,Number(v.page)||1));$('container').scrollLeft=Math.max(0,Number(v.left)||0);$('container').scrollTop=Math.max(0,Number(v.top)||0);}
        if(resumeSavedV2767?.conflict)status('Une version plus récente existe. Votre brouillon local est conservé séparément.');else rememberReaderV2767();
        if(!transfer)tell({type:'CDQ_READER_OPENED',readerRequestId:data.readerRequestId,reportEngineV2754});
        scheduleSavePreparationV20261103();prepareFirstSave3007(work,workEpoch,generation);return;
      }catch(error){
        if(generation!==documentGenerationV2730)return;
        if(!reuse||attempt!==0||work.stats().epoch!==workEpoch)throw error;
        // Only a pristine opening can reach this fallback: the form has never
        // been revealed or made editable. Destroy every partial widget/sandbox
        // before parsing the immutable source again (getDocument transfers it).
        generation=++documentGenerationV2730;reuse=false;retained=null;await destroyReaderDocumentV2730(attemptTask);checkLease();
        resetDocumentFieldsV2730();canvasCandidateV2730=null;
        sourceBytes=await ouvrirSource3090();checkLease();
      }
    }
  }catch(error){
    if(generation!==documentGenerationV2730)return;
    clearReaderTemplatePaintV2753();canvasCandidateV2730=null;closedCanvasV2730=null;await destroyReaderDocumentV2730(documentTask||retained?.task);
    if(generation!==documentGenerationV2730)return;
    releaseRetirementReaderV186();releaseRetirementReaderV186=()=>{};resetDocumentFieldsV2730();opening=false;$('viewer').dataset.cdqOpeningPhaseV2979='failed';delete $('viewer').dataset.ready;throw error;
  }
}
function menu(hide=false){$('more').hidden=hide?true:!$('more').hidden;$('menu').setAttribute('aria-expanded',String(!$('more').hidden));}
const zoomSchedulerV2809=createZoomSchedulerV2809({getViewer:()=>doc?viewer:null,container:$('container'),surface:$('viewer'),onScale:()=>{},onIdle:()=>visualRefreshV2730.schedule()});
function zoom(factor,origin){zoomSchedulerV2809.zoom(factor,origin)}
// Consecutive pinches share the pending preview; no PDF reflow on touchstart.
$('menu').onclick=()=>menu();$('fit').onclick=()=>{zoomSchedulerV2809.reset();if(viewer){cdqHoldRenderedLayersV2556(2200);viewer.currentScaleValue='page-width';}menu(true);};
document.addEventListener('pointerdown',e=>{if(!$('more').hidden&&!e.target.closest('#more,#menu'))menu(true);},true);
$('cancelMenu').onclick=()=>{menu(true);$('menu').focus({preventScroll:true});};
$('quitMenu').onclick=()=>{menu(true);requestClose();};

$('container').addEventListener('wheel',e=>{if(!e.ctrlKey&&!e.metaKey)return;e.preventDefault();zoom(Math.exp(-Math.max(-100,Math.min(100,e.deltaY))*.004),[e.clientX,e.clientY]);},{passive:false});
let drag=null;
$('container').addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&(e.button===1||e.button===0&&!e.target.closest('input,textarea,select,button,a'))){e.preventDefault();$('container').classList.add('dragging');drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:$('container').scrollLeft,top:$('container').scrollTop};$('container').setPointerCapture(e.pointerId);}});
$('container').addEventListener('pointermove',e=>{if(drag?.id===e.pointerId){$('container').scrollLeft=drag.left+drag.x-e.clientX;$('container').scrollTop=drag.top+drag.y-e.clientY;}});
for(const type of ['pointerup','pointercancel'])$('container').addEventListener(type,()=>{drag=null;$('container').classList.remove('dragging')});
$('save').onclick=()=>{menu(true);save();};$('download').onclick=()=>{menu(true);save(true);};
$('saveClose').onclick=()=>{$('closeDialog').close();finishDocument();};
$('dismissKeyboard').addEventListener('pointerdown',e=>e.preventDefault());
$('dismissKeyboard').onclick=()=>{
  if(saving||!doc)return;
  if(!validateEchelonV22(divisionField3088()))return;
  if(decimalGuard&&!decimalGuard.validate())return;
  commitActive();
  cdqDirectTextFieldV2557=null;cdqNavigationTextFieldV2562=null;
  cdqKeyboardFieldV2550(false);
  $('dismissKeyboard').focus({preventScroll:true});
  void save();
};
$('doneFields').addEventListener('click',()=>{requestClose(true);});
$('keepEditing').onclick=()=>{$('closeDialog').close();closeAfterSave=false;tell({type:'CDQ_READER_CLOSE_CANCELLED_V2640'});};
$('discard').onclick=()=>{
  try{verifyReaderDraft3013();if(bris3013?.tracked()&&bris3013.assess(capturePreparedReaderFieldsV2759())){
    $('closeError').textContent='Enregistrez le rapport lié au bris de sceau ou poursuivez la saisie.';return;
  }}catch(error){fail(error);return;}
  if(saving||pending||closed||opening||readOnly)return;
  let discardLocal;
  try{
    if(resumeContextV2767){
      if(resumeSavedV2767?.conflict)throw Error('Résolvez le conflit avant d’abandonner ce brouillon.');
      discardLocal=resumeJournalV2767.prepareDiscard(resumeContextV2767);
    }
    if(!hosted||!fileId){discardLocal?.();resumeContextV2767=null;close();return;}
  }catch(error){fail(error);return;}
  busy(true);status('');
  const requestId='discard-'+crypto.randomUUID();
  pending={id:requestId,discard:true,discardLocal,timer:setTimeout(()=>{pending=null;fail(new Error('La fermeture n’a pas été confirmée. Réessayez.'));},15000)};
  tell({type:'CDQ_READER_DISCARD',requestId});
};
$('closeDialog').addEventListener('cancel',e=>{if(saving)e.preventDefault();else tell({type:'CDQ_READER_CLOSE_CANCELLED_V2640'});closeAfterSave=false;});
for(const type of ['input','change'])$('viewer').addEventListener(type,e=>{if(autoReportName&&legacyReportFieldNameV2819(e.target.name)==='identification_balance'){const next=identificationReportName(e.target.value);if(next){name=next;$('name').textContent=name;}}});
// Ouvrir un choix ne modifie aucun champ. Sa confirmation produit déjà
// les événements input/change, au contraire d'une annulation par Retour.
$('viewer').addEventListener('click',e=>{if(e.isTrusted&&e.target.closest?.('button:not([data-cdq-choice]),input[type=button],.buttonWidgetAnnotation.pushButton a'))modified();},{capture:true});
$('viewer').addEventListener('input',modified);$('viewer').addEventListener('change',modified);
// La vue peut disparaître avant le délai du défilement ou même pagehide.
// Prendre le tampon accepté dans ce tour, après modified et les écouteurs PDF.
// La copie différée reste nécessaire pour les calculs du bac à sable.
let queuedInput3088=null;
function checkpointInput3088(e){
 if(!doc||readOnly||closed||opening||e.isComposing||!e.target?.name||!cdqTextEntryFieldV2550(e.target))return;
 const source=doc;
 if(queuedInput3088===source)return;
 queuedInput3088=source;
 queueMicrotask(()=>{
  if(queuedInput3088!==source)return;
  queuedInput3088=null;
  if(doc!==source||!dirty||saving||!resumeContextV2767||userEditedV2783!==true)return;
  try{rememberReaderV2767(false,true);}catch(error){status(error.message);}
 });
}
$('viewer').addEventListener('input',checkpointInput3088);
$('viewer').addEventListener('compositionend',checkpointInput3088);
$('viewer').addEventListener('updatefromsandbox',e=>{
 if(e.target===editingBuffer3011&&e.target===document.activeElement)checkpointInput3088(e);
},true);
$('viewer').addEventListener('focusout',scheduleSavePreparationV20261103);
// Scripted PDF fields cancel native insertion and return accepted text through
// the sandbox, without emitting input/change. Capture the editing intent before
// that interception so close/save also protects those answers and their version.
$('viewer').addEventListener('beforeinput',e=>{if(cdqTextEntryFieldV2550(e.target))modified();},{capture:true});
// Copie de travail uniquement. La persistance différée reste en place pour
// les calculs et le défilement. Aucune frappe n'est transmise au serveur.
let lastEdit3013=null;
function eligibleEdit3013(field){
 return !!(field&&field===document.activeElement&&field===editingBuffer3011&&
   cdqTextEntryFieldV2550(field)&&$('viewer').contains(field)&&
   field.name&&!closed&&!opening&&!readOnly&&doc&&!staticDocumentV2788&&
   !reportEngineV2754&&!bris3013&&resumeContextV2767?.localCopy===false&&
   !resumeSavedV2767?.conflict&&userEditedV2783&&!navigator.onLine);
}
function keepEdit3013(field){
 const edit=lastEdit3013;
 if(!edit||edit.target!==field||edit.doc!==doc||edit.composing||!eligibleEdit3013(field)||
    edit.value===field.value)return;
 try{
  if(rememberReaderV2767())edit.value=field.value;
 }catch{status('Brouillon local à vérifier. Gardez le rapport ouvert.');}
}
$('viewer').addEventListener('beforeinput',e=>{
 if(!e.isTrusted||!eligibleEdit3013(e.target))return;
 lastEdit3013={target:e.target,doc,value:e.target.value,composing:e.isComposing};
},true);
$('viewer').addEventListener('input',e=>{
 if(!e.isTrusted||!eligibleEdit3013(e.target))return;
 if(lastEdit3013?.target!==e.target||lastEdit3013.doc!==doc)
   lastEdit3013={target:e.target,doc};
 lastEdit3013.composing=e.isComposing;
 keepEdit3013(e.target);
});
$('viewer').addEventListener('compositionend',e=>{
 if(e.isTrusted&&lastEdit3013?.target===e.target){
  lastEdit3013.composing=false;
  keepEdit3013(e.target);
 }
});
$('viewer').addEventListener('focusout',()=>{lastEdit3013=null;},true);
// Les formulaires scriptés acceptent la nouvelle valeur dans le bac à
// sable et peuvent ne jamais émettre « input ». Lire le contrôle après
// l'écouteur du lecteur, sans enregistrer le texte proposé à beforeinput.
window.addEventListener('updatefromsandbox',()=>{
 if(lastEdit3013)queueMicrotask(()=>keepEdit3013(document.activeElement));
});

for(const type of ['input','change'])$('viewer').addEventListener(type,e=>{if(e.isTrusted&&e.target.name)touchedIdentity.add(legacyReportFieldNameV2819(e.target.name));});
$('viewer').addEventListener('input',()=>{readerCalibration?.refresh();readerEquipmentV2746.changed();});$('viewer').addEventListener('change',()=>{readerCalibration?.refresh();readerEquipmentV2746.changed();});
$('viewer').addEventListener('pointerdown',e=>{
  if(cdqTextEntryFieldV2550(e.target)){
    cdqNavigationTextFieldV2562=null;
    cdqDirectTextFieldV2557=e.target;
    cdqKeyboardFieldV2550(true,e.target,true);
    return;
  }
  if(!e.target.closest?.('input,textarea,select,button,a')){
    cdqDirectTextFieldV2557=null;
    cdqNavigationTextFieldV2562=null;
    const active=document.activeElement;
    if(cdqTextEntryFieldV2550(active))active.blur();
    cdqKeyboardFieldV2550(false);
  }
},{capture:true});
$('viewer').addEventListener('focusin',e=>{if(cdqTextEntryFieldV2550(e.target))cdqKeyboardFieldV2550(true,e.target,false);},{capture:true});
$('viewer').addEventListener('focusout',()=>{setTimeout(()=>{const active=document.activeElement;if(!cdqTextEntryFieldV2550(active)){cdqDirectTextFieldV2557=null;cdqNavigationTextFieldV2562=null;cdqKeyboardFieldV2550(false);}},80);});
window.visualViewport?.addEventListener('resize',cdqScheduleViewportFieldV2550);
window.addEventListener('resize',cdqScheduleWidthFitV2753);
window.addEventListener('beforeunload',e=>{if(!closed&&(dirty||saving||bris3013?.pending())){e.preventDefault();e.returnValue='';}});
document.addEventListener('keydown',e=>{if(bris3013?.visible()){if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s')e.preventDefault();return;}if(choices?.isOpen())return;if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();save();}else if(e.key==='Escape'&&!$('more').hidden){e.preventDefault();menu(true);$('menu').focus({preventScroll:true});}else if(e.key==='Escape'&&!$('closeDialog').open){e.preventDefault();requestClose();}});
$('file').onchange=()=>{if(doc){status('Fermez le PDF actuel avant d’en ouvrir un autre.');return;}const f=$('file').files[0];if(f)open({blob:f,name:f.name}).catch(fail);};
// Listen before loading the engine; parent identity and source are both checked.
window.addEventListener('message',async e=>{
  if(!hosted||e.source!==parent||!parentOrigin||e.origin!==parentOrigin)return;
  const d=e.data||{};
  if(d.type==='CDQ_SILO_RESULT_3090'){liaisonSilo3090.receive(d);return;}
  if(d.type==='CDQ_READER_BRIS_RESULT_3013'){bris3013?.receive(d);return;}
  if(d.type==='CDQ_READER_TECHNICIANS_V2767'){
    if(d.readerRequestId!==technicianReaderId || closed)return;
    techniciansV2767=normalizeTechniciansV2767(d.context);
    if(doc&&!closed&&!opening&&!readOnly&&cdqNewReportIdentityV2779()){
      const name=reportFieldNameV2819(fieldDefinitions,'client_technicien');
      const current=cdqStoredFieldStateV2581(name);
      const allowDefault=!current.readOnly&&!touchedIdentity.has(name)&&!touchedIdentity.has('client_technicien')&&pending===null&&savedVersion===0;
      const state=technicianFieldV2767({},techniciansV2767,{currentValue:current.value,newReport:allowDefault});
      if(state){
        for(const definition of cdqFieldDefinitionsV2581(name)){
          if(definition.readOnly)continue;
          const initial=initialUpdatesV2730.find(update=>update.id===definition.id);
          if(initial)Object.assign(initial,state);
          Object.assign(definition,state);
          viewer.eventBus.dispatch('updatefromsandbox',{source:window,detail:{id:definition.id,items:state.items}});
          viewer.eventBus.dispatch('updatefromsandbox',{source:window,detail:{id:definition.id,value:state.value}});
          doc.annotationStorage.setValue(definition.id,state);
        }
        if(state.value!==String(current.value??''))modified();
      }
    }
    cdqRestoreInteractiveFieldsV2581();choices?.refresh();return;
  }
  if(d.type==='CDQ_READER_THEME'){applyReaderTheme(d.theme);return;}
  if(d.type==='CDQ_READER_PREFILL_V2642'&&String(d.fileId||'')===fileId){lateIdentity={...lateIdentity,...d.values};applyLateIdentity();return;}
  if(d.type==='CDQ_READER_REQUEST_CLOSE'){if(d.back3103===true)await backInReader3103();else requestClose();return;}
  if(d.type==='CDQ_READER_SAVE_PROGRESS_V2758'){if(!closed&&!opening&&readerSaveProgressV2758.accept(d)){bris3013?.progress(d);renderReaderSaveProgressV2758(d.requestId);}return;}
  if(d.type==='CDQ_READER_SAVED'&&pending&&d.requestId===pending.id){
    if(!pending.discard)cdqPerfFinish3025(d.ok?'ok':'error');
    clearTimeout(pending.timer);const snapshot=pending.version,discarding=pending.discard,discardLocal=pending.discardLocal;pending=null;
    if(!d.ok){fail(new Error(d.error||'Enregistrement impossible. Le PDF reste ouvert.'));return;}
    if(discarding){
      try{discardLocal?.();}catch(error){fail(error);return;}
      resumeContextV2767=null;busy(false);close();return;
    }
    if(bris3013?.pending()){
      try{await bris3013.confirm(d.requestId,true);}
      catch(error){fail(Error('Copie du bris enregistrée. Reprenez la confirmation du rapport. '+error.message));return;}
    }
    else bris3013?.acknowledged(d.requestId);
    const progressTrackedV2758=readerSaveProgressV2758.acknowledge(d.requestId,snapshot),savedGenerationV2758=documentGenerationV2730;
    cleanSignatureV2782=lastAttempt?.semanticSignatureV2782??cleanSignatureV2782;mustSaveV2782=false;lastAttempt=null;savedVersion=snapshot;dirty=version!==savedVersion;
    if(d.reportEngineV2754)reportEngineV2754=reportContextV2754(d.reportEngineV2754)||reportEngineV2754;
    busy(false);rememberReaderV2767(true);
    try{await scripting.dispatchDidSave();}catch{if(!closed&&savedGenerationV2758===documentGenerationV2730&&!saving){closeAfterSave=false;console.warn('CDQ_READER_DID_SAVE');}return;}
    if(closed||savedGenerationV2758!==documentGenerationV2730||saving||pending)return;
    if(progressTrackedV2758)renderReaderSaveProgressV2758(d.requestId,true);status('');
    if(closeAfterSave&&!dirty){close();}else closeAfterSave=false;
  }
  if(d.type==='CDQ_READER_OPEN'&&api&&viewer)try{await open(d)}catch(err){opening=false;fail(err);tell({type:'CDQ_READER_OPEN_FAILED_V2731',readerRequestId:d.readerRequestId,error:String(err?.message||err).slice(0,500)});}
});
try{
  const loaded=await loadReaderModulesV2730(specifier=>import(specifier),assets);api=loaded[0];const ui=loaded[1];readerUIV2730=ui;sandboxModule=loaded[2];api.GlobalWorkerOptions.workerSrc=assets+'build/pdf.worker.mjs';
  pdfWorker=new api.PDFWorker();sandboxReady=sandboxModule.QuickJSSandbox(assets+'wasm/');
  const eventBus=new ui.EventBus(),linkService=new ui.PDFLinkService({eventBus,externalLinkTarget:2});
  window.addEventListener('updatefromsandbox',event=>eventBus.dispatch('updatefromsandbox',{source:window,detail:event.detail}));
  scripting=new ui.PDFScriptingManager({eventBus,externalServices:{createScripting:()=>({
    async createSandbox(data){
      // Initial identity is already durable beside the blank template. Give
      // it to the sandbox before its Open action, without parsing/saving a
      // second PDF or overwriting any existing identity/measurement.
      const sandboxDocument=doc,generation=documentGenerationV2730,epoch=pdfWorkV2729().stats().epoch,values=initialValuesV2730,locked=readOnly,preparedDraft=initialPreparedDraftV2730;
      const sandbox=await sandboxReady;
      if ((data.objects instanceof Map ? data.objects.has('essai_cdq_etendue_verifiee') : data.objects?.essai_cdq_etendue_verifiee) && data.docInfo?.actions) {
        await updateLegacyFloorActions(data.docInfo.actions,data.objects);
        useReaderLoads3013(data.docInfo.actions);
      }
      if(!locked&&sandboxDocument===doc&&(installerTiret3086(data.docInfo?.actions,reportEngineV2754?.family||approvedReportMetadataFamilyV2735(data.objects))||(!reportEngineV2754&&grilleSilo3086(data)))){
        documentTiret3086=sandboxDocument;
      }
      documentReprise3088=!locked&&installerReprise3088(data.docInfo?.actions,reportEngineV2754,LAYOUT2949)?sandboxDocument:null;
      cdqInstallPointNE3013(data.docInfo?.actions);
      await hydrateNativeKitV2819(sandboxDocument,data.objects);
      if(doc!==sandboxDocument||!readerOpeningLeaseIsCurrentV2730({generation,currentGeneration:documentGenerationV2730,epoch,currentEpoch:pdfWorkV2729().stats().epoch,closed}))throw Error('Le compte ou le rapport a changé pendant son ouverture.');
      const defaults=!reportSnapshotV2754&&['cuve3','tremie3'].includes(reportEngineV2754?.family)?{points_test:{value:'3 points'}}:null;
      snapshotUpdatesV2754=reportSnapshotV2754||defaults?restoreReportFieldsV2754(coherentReportFormatsV2758(reportSnapshotV2754||defaults,data.objects),{objects:data.objects,storage:sandboxDocument.annotationStorage}):[];engineDefaultsAppliedV2754=!!defaults&&snapshotUpdatesV2754.length>0;
      if(resumeSavedV2767?.fields&&!readOnly){snapshotUpdatesV2754=restoreReportFieldsV2754(coherentReportFormatsV2758(resumeSavedV2767.fields,data.objects),{objects:data.objects,storage:sandboxDocument.annotationStorage});engineDefaultsAppliedV2754=true;}
      const updates=initializeSandboxIdentityV2730(data,values,sandboxDocument,locked,preparedDraft);initialAppliedV2730||=updates.length>0;initialUpdatesV2730=updates;
      const technicianNameV2819=reportFieldNameV2819(data.objects,'client_technicien'),technicianDefinitionsV2767=data.objects?.get?.(technicianNameV2819)||data.objects?.[technicianNameV2819]||[];
      if(cdqNewReportIdentityV2779())for(const definition of Array.isArray(technicianDefinitionsV2767)?technicianDefinitionsV2767:[technicianDefinitionsV2767]){
        const newTechnicianV2767=!!techniciansV2767?.current;
        const state=technicianFieldV2767(definition,techniciansV2767,{newReport:newTechnicianV2767,...(newTechnicianV2767?{currentValue:''}:{})});
        if(state){Object.assign(definition,state);sandboxDocument.annotationStorage.setValue(definition.id,state);updates.push({id:definition.id,name:technicianNameV2819,...state});}
      }
      sandbox.create(data);
      restoreInitialIdentityV2730();restoreSnapshotV2754();
    },
    dispatchEventInSandbox(event){return reportHistory.dispatch(sandboxReady,event);},
    async destroySandbox(){(await sandboxReady).nukeSandbox();sandboxReady=sandboxModule.QuickJSSandbox(assets+'wasm/');sandboxReady.catch(()=>{});}
  })}});
  serializeReaderScriptingV2730(scripting);
  viewer=new ui.PDFViewer({container:$('container'),viewer:$('viewer'),eventBus,linkService,scriptingManager:scripting,removePageBorders:true,annotationMode:api.AnnotationMode.ENABLE_FORMS,maxCanvasPixels:16777216,enableDetailCanvas:false,textLayerMode:0});
  linkService.setViewer(viewer);scripting.setViewer(viewer);
  const cdqRawUpdateScaleV2556=viewer.updateScale.bind(viewer);
  viewer.updateScale=options=>{cdqHoldRenderedLayersV2556(2200);return cdqRawUpdateScaleV2556(options);};
  $('container').addEventListener('touchstart',()=>cdqHoldRenderedLayersV2556(1800),{passive:true,capture:true});
  $('container').addEventListener('scroll',()=>cdqHoldRenderedLayersV2556(900),{passive:true});
  touch=installTouchNavigation({container:$('container'),surface:$('viewer'),getViewer:()=>viewer,zoom:zoomSchedulerV2809,onIdle:()=>visualRefreshV2730.schedule()});
  nativeInput=installNativeTextInput($('viewer'));
  choices=installReaderChoices({
    sections:{current:()=>actifPont3090?Number(cdqStoredFieldStateV2581('section').value):0,change:n=>changerPattes3090(n,true)},
    siloPoints:{current:()=>actifSilo3090?Number(cdqStoredFieldStateV2581('points_test').value):0,change:changerPattes3090},
    surface:$('viewer'),isReadOnly:()=>readOnly,commitProblem:reportHistory.commitProblem,problemWarning:useProblemHistory3065,
    onConfirm:(field,selection)=>{
      // Le choix demandé par Terminer reprend la fermeture, sans ouvrir le champ suivant.
      if(choixStatutBris3013){
        choixStatutBris3013=false;
        requestClose(true).catch(fail);
        return;
      }
      if(field.name===reportFieldNameV2819(fieldDefinitions,'client_technicien'))touchedIdentity.add('client_technicien');
      if(!selection?.problem){form.advance(field);return;}
      if(selection.hasProblems){
        const comment=$('viewer').querySelector('[name="essai_cdq_precisions"],[name="precisions"]');
        if(comment&&!comment.readOnly&&!comment.disabled){comment.focus({preventScroll:true});cdqRevealFieldV2552(comment,true);}
      }
    },
    onOpen:()=>{choixStatutBris3013=false;cdqDirectTextFieldV2557=null;cdqNavigationTextFieldV2562=null;cdqKeyboardFieldV2550(false);form?.refresh();},
    onClose:()=>form.refresh()});
  decimalGuard=installMeasurementValidationV2736({extraError:erreurSaisie3098,allowDash:chargeTiret3086,surface:$('viewer'),getEchelon:()=>cdqStoredFieldStateV2581('echelon').value,getCapacity:()=>cdqStoredFieldStateV2581('capacite_maximale').value,getUnit:()=>cdqStoredFieldStateV2581('unite_mesure').value,status});
  let lastDivisionMessage='';
  function divisionFeedback3088({target,type}){
    if(!doc||closed||opening||saving||readOnly)return;
    const capacity=target?.name==='capacite_maximale'||target?.name==='essai_cdq_capacite_maximale';
    const field=capacity?divisionField3088():target;
    if(!isDivision3088(field)||field.disabled||field.readOnly)return;
    const raw=field.value,problem=echelonErrorV22(field.name,raw);
    field.setCustomValidity(problem);
    if(problem)field.setAttribute('aria-invalid','true');else field.removeAttribute('aria-invalid');
    const cap=$('viewer').querySelector('input[name="essai_cdq_capacite_maximale"],input[name="capacite_maximale"]');
    const notice=type==='input'&&isEchelonDraftV22(ECHELON_FIELD_V22,raw)?'':problem||echelonAvis3088(raw,cap?.value);
    if(notice||lastDivisionMessage&&$('status').textContent===lastDivisionMessage)status(notice);
    lastDivisionMessage=notice;
  }
  $('viewer').addEventListener('input',divisionFeedback3088,true);
  $('viewer').addEventListener('focusout',divisionFeedback3088,true);
  form=installFormNavigation({validate:field=>validateEchelonV22(field)&&decimalGuard.validate(field),surface:$('viewer'),toolbar:$('formNav'),previous:$('previousField'),next:$('nextField'),done:$('doneFields'),openChoice:field=>choices.open(field),choiceIsOpen:()=>choices.isOpen(),reveal:field=>{
    if(cdqTextEntryFieldV2550(field)){
      cdqNavigationTextFieldV2562=field;
      cdqDirectTextFieldV2557=null;
    }else{
      cdqNavigationTextFieldV2562=null;
    }
    cdqRevealFieldV2552(field,true);
  }});
  eventBus.on('pagesinit',()=>{
    qaFirstPageLeaseCleanupV2731();
    const owner=qaFirstPaintOwnerV2731,pageView=viewer.getPageView(0),page=pageView?.pdfPage;
    const leaseCleanup=owner?installFirstPageRenderLeaseV2731({document:owner.document,page,pageView,generation:owner.generation,epoch:owner.epoch,getDocument:()=>qaFirstPaintOwnerV2731===owner?doc:null,getPage:()=>viewer.getPageView(0)?.pdfPage,getPageView:()=>viewer.getPageView(0),getGeneration:()=>documentGenerationV2730,getEpoch:()=>pdfWorkV2729().stats().epoch,isClosed:()=>closed,isOpening:()=>opening,surface:$('viewer'),pdfjsVersion:api.version,RenderingCancelledException:api.RenderingCancelledException}):()=>{};
    viewer.currentScaleValue='page-width';
    const paintCleanup=owner?installReaderTemplatePaintV2753({page,pageView,prepared:owner.paint,pdfjsVersion:api.version,RenderingCancelledException:api.RenderingCancelledException,
      checkCurrent:()=>{if(qaFirstPaintOwnerV2731!==owner||owner.document!==doc||owner.generation!==documentGenerationV2730||owner.epoch!==pdfWorkV2729().stats().epoch||viewer.getPageView(0)!==pageView||!$('viewer').contains(pageView.div)||closed||!opening)throw Error('Le compte ou le rapport a changé pendant son ouverture.');},
      onHit:()=>{$('viewer').dataset.cdqTemplatePaintV2753='ready';}}):()=>{};
    // Le WebView peut encore mesurer zéro pixel à pagesinit. Relancer une
    // page jamais démarrée quand sa zone devient visible, sans interrompre
    // un rendu en cours ni conserver un observateur après la première page.
    const surface=viewer.container;
    const relayout=()=>{
      if(!owner||qaFirstPaintOwnerV2731!==owner||owner.generation!==documentGenerationV2730||
         closed||!opening||viewer.pdfDocument!==owner.document||viewer.getPageView(0)!==pageView||
         pageView?.renderingState!==0||!surface.clientWidth||!surface.clientHeight)return;
      viewer.currentScaleValue='page-width';viewer.update();
    };
    const resize=new ResizeObserver(relayout);resize.observe(surface);
    const retry=setTimeout(relayout,750);
    qaFirstPageLeaseCleanupV2731=()=>{clearTimeout(retry);resize.disconnect();paintCleanup();leaseCleanup();};
  });
  eventBus.on('pagerendered',event=>{
    if(!event.error&&event.pageNumber===1&&event.source===viewer.getPageView(0)&&
       $('viewer').dataset.cdqAuthoredR9V2935==='true'){
      try{displayHeaderInk(event.source);}catch{/* A clipped preview must not block the reader. */}
    }
  });
  eventBus.on('pagerendered',event=>{invalidateHeaderArtworkV2812();if(event.pageNumber===1&&event.source===viewer.getPageView(0)){qaFirstPaintOwnerV2731=null;qaFirstPageLeaseCleanupV2731();qaFirstPageLeaseCleanupV2731=()=>{};}visualRefreshV2730.schedule();});
  eventBus.on('scalechanging',e=>{$('zoom').textContent=Math.round(e.scale*100)+' %';});
  eventBus.on('pagerendered',e=>{if(!e.error&&e.source?.div)e.source.div.dataset.cdqPaintedV2556='true';if(e.error)fail(e.error);});
  eventBus.on('annotationlayerrendered',e=>{if(!e.error&&e.pageNumber===1)captureReaderCanvasesV2730(canvasCandidateV2730,e.source);cdqWrapStableAnnotationLayerV2556(e.source);identifierChampsMesure3013();if(opening)return;cdqRestoreInteractiveFieldsV2581();if(readOnly)for(const field of $('viewer').querySelectorAll('input,textarea,select,button'))field.disabled=true;choices.refresh();form.refresh();nativeInput.configure(fieldDefinitions);readerCalibration?.refresh();visualRefreshV2730.schedule();});
  eventBus.on('updatefromsandbox',event=>{
    if(!doc||closed)return;
    const detail=event.detail||{};
    if(detail.id&&Object.hasOwn(detail,'formattedValue'))formattedFields.set(detail.id,detail.formattedValue??'');
    visualRefreshV2730.schedule();
    readerEquipmentV2746.changed();
  });
  // A technician can stop at the last reading without moving to another field.
  // Commit complete numbers or the explicit skip/overload tokens; partial input stays editable.
  installFirstTapV2756(document);
  installVerifiedRangeV2756({surface:$('viewer'),names:()=>Object.assign(fieldDefinitions instanceof Map?[...fieldDefinitions.keys()]:Object.keys(fieldDefinitions||{}),{identity:doc}),read:name=>cdqStoredFieldStateV2581(name).value,family:()=>reportEngineV2754?.family||approvedReportMetadataFamilyV2735(fieldDefinitions)||'',isNew:()=>initialPreparedDraftV2730&&!reportSnapshotV2754,enabled:()=>!!doc&&!readOnly&&!opening&&!saving&&!closed,
    commitDependency:async(name,value)=>{
      const currentDocument=doc,currentSandbox=sandboxReady;
      for(const definition of cdqFieldDefinitionsV2581(name)){
        if(!definition.id||definition.readOnly)continue;
        await dispatchReaderSandboxEventV2731(currentSandbox,{id:definition.id,name:'Keystroke',value,willCommit:true,commitKey:1,selStart:0,selEnd:value.length});
        if(doc!==currentDocument||closed||opening||readOnly)return false;
      }
      return true;
    },write:(name,value)=>{
      for(const definition of cdqFieldDefinitionsV2581(name)){
        if(!definition.id||definition.readOnly)continue;
        definition.value=value;formattedFields.delete(definition.id);
        doc.annotationStorage.setValue(definition.id,{value,formattedValue:null});
        eventBus.dispatch('updatefromsandbox',{source:window,detail:{id:definition.id,value}});
        eventBus.dispatch('dispatcheventinsandbox',{source:viewer,detail:{id:definition.id,name:'Keystroke',value,willCommit:true,commitKey:1,selStart:0,selEnd:value.length}});
      }
    },notify:status,changed:()=>{
      const calc=cdqFieldDefinitionsV2581('essai_cdq__recalcul')[0];
      if(calc?.id)eventBus.dispatch('dispatcheventinsandbox',{source:viewer,detail:{id:calc.id,name:'Calculate',value:''}});
      userEditedV2783=true;dirty=true;version++;readerEquipmentV2746.changed();visualRefreshV2730.schedule();clearSavePreparationV20261103();scheduleSavePreparationV20261103();}});

  // Act only on user input. Reopening a saved report must not change it.
  const cdqDateParts3012=['jour','mois','annee'];
  const cdqDateGroups3012=[
    {from:[1,2,3].map(n=>'date_etalonnage_'+n),freq:'frequence_etalonnage',to:[1,2,3].map(n=>'prochain_etalonnage_'+n)},
    {from:cdqDateParts3012.map(n=>'essai_cdq_date_'+n),freq:'essai_cdq_frequence_etalonnage',to:cdqDateParts3012.map(n=>'essai_cdq_prochain_'+n)}
  ];
  function cdqNextCalibration3012({target}){
    if(!target?.name||readOnly||opening||closed||saving||!doc)return;
    const g=cdqDateGroups3012.find(g=>target.name===g.freq||g.from.includes(target.name));
    if(!g||![g.freq,...g.from,...g.to].every(n=>fieldDefinitions instanceof Map?fieldDefinitions.has(n):Object.hasOwn(fieldDefinitions||{},n)))return;
    const get=n=>String((target.name===n?target:$('viewer').querySelector('[name="'+n+'"]'))?.value??cdqStoredFieldStateV2581(n).value??'').trim();
    const date=g.from.map(get).join('/'),freq=get(g.freq);
    if(!/^([1-6]|12|24) mois$|^1 an$|^2 ans$/.test(freq))return;
    const due=cdqNextDate3012(date,freq);
    if(!due||g.to.some(n=>cdqStoredFieldStateV2581(n).readOnly))return;
    const parts=due.split('-').reverse();
    if(g.to.every((n,i)=>get(n)===parts[i]))return;
    const writes=g.to.map((n,i)=>({value:parts[i],defs:cdqFieldDefinitionsV2581(n).filter(d=>d.id&&!d.readOnly)}));
    if(writes.some(w=>!w.defs.length))return;
    for(const {value,defs} of writes)for(const def of defs){
      const id=def.id;
      def.value=value;def.formattedValue=value;
      doc.annotationStorage.setValue(id,{value,formattedValue:value});
      eventBus.dispatch('updatefromsandbox',{source:window,detail:{id,value,formattedValue:value}});
      eventBus.dispatch('dispatcheventinsandbox',{source:viewer,detail:{id,name:'Keystroke',value,willCommit:true,commitKey:1,selStart:0,selEnd:value.length}});
    }
    modified();
  }
  $('viewer').addEventListener('change',cdqNextCalibration3012,true);
  // With PDF scripting enabled, a keystroke may be applied by the sandbox,
  // without a DOM change event. Only commit a date which actually changed.
  const previousDate3012=new WeakMap();
  $('viewer').addEventListener('focusin',({target})=>{
    if(cdqDateGroups3012.some(g=>g.from.includes(target?.name)))previousDate3012.set(target,target.value);
  },true);
  $('viewer').addEventListener('focusout',({target})=>{
    if(!previousDate3012.has(target))return;
    const before=previousDate3012.get(target),owner=doc;
    previousDate3012.delete(target);
    queueMicrotask(()=>{if(doc===owner&&target.isConnected&&before!==target.value)cdqNextCalibration3012({target});});
  },true);
  let liveCalculationTimer=0;
  $('viewer').addEventListener('input',e=>{
    const field=e.target,value=String(field.value??'');
    if(isDivision3088(field)&&echelonErrorV22(field.name,value)){clearTimeout(liveCalculationTimer);return;}
    if(isCorrectionReadingV2736(field.name))return; // V34: only blur commits a measurement.
    if(cdqFieldDefinitionsV2581('essai_cdq__recalcul').length&&(['capacite_maximale','etendue_verifiee'].includes(field.name)||isEchelonDraftV22('essai_cdq_'+field.name,value))){clearTimeout(liveCalculationTimer);return;}
    if(readOnly||opening||saving||!field.name||!(isCorrectionReadingV2736(field.name)||/^(echelon|capacite_maximale|charge_excentricite|charge_point_\d+_(charge_utilisee|charge_contrainte))$/.test(field.name)))return;
    clearTimeout(liveCalculationTimer);
    if(isCorrectionReadingV2736(field.name)&&measurementErrorV2736(value,$('viewer').querySelector('[name="echelon"]')?.value||cdqStoredFieldStateV2581('echelon').value))return;
    if(isCorrectionReadingV2736(field.name)?!isCompleteMeasurementInputV2736(value):value!==''&&!(chargeTiret3086(field.name)&&value.trim()==='-')&&!/^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(value.replace(/[\s\u00a0\u202f]/g,'')))return;
    liveCalculationTimer=setTimeout(()=>{
      if(readOnly||opening||saving||document.activeElement!==field)return;
      const definition=cdqFieldDefinitionsV2581(field.name)[0];if(!definition?.id)return;
      eventBus.dispatch('dispatcheventinsandbox',{source:viewer,detail:{id:definition.id,name:'Keystroke',value,willCommit:true,commitKey:1,selStart:0,selEnd:value.length}});
    },100);
  });
  $('viewer').addEventListener('focusout',()=>clearTimeout(liveCalculationTimer));
  installV34Commits({surface:$('viewer'),getDocument:()=>doc,getDefinitions:cdqFieldDefinitionsV2581,getEchelon:()=>cdqStoredFieldStateV2581('echelon').value,isBlocked:()=>opening||saving||closed||readOnly,dispatch:detail=>eventBus.dispatch('dispatcheventinsandbox',{source:viewer,detail})});
  eventBus.on('textlayerrendered',()=>form.refresh());
  document.addEventListener('visibilitychange',()=>{if(document.hidden)touch.reset();});
  if(hosted){$('empty').style.display='none';status('Ouverture…');}else status('Choisissez un PDF.');
  // READY now means both engines are prepared; the first report no longer
  // pays for starting the PDF worker and compiling its calculation sandbox.
  await Promise.all([pdfWorker.promise,sandboxReady]);tell({type:'CDQ_READER_READY'});
}catch(e){const message=String(e?.message||e||'Initialisation impossible.').slice(0,500);console.error('CDQ_READER_INIT_FAILED_V2730',message);fail(new Error(message));tell({type:'CDQ_READER_INIT_FAILED_V2731',error:message});$('empty').textContent='Le lecteur n’a pas pu démarrer. Fermez puis mettez à jour l’application.';}


import {updateLegacyFloorActions} from './legacy-floor-actions.mjs';
