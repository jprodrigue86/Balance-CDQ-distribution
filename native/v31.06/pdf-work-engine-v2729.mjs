import {pdfMetadata} from './historical-metadata-v2866.mjs';
import {reportFieldNameV2819,reportFieldV2819,reportFieldValueV2819,isV34ReportFieldsV2819} from './report-field-aliases-v2819.mjs';
import {restoreNativeWidgetPaletteV2755} from './reader-native-widget-palette-v2755.mjs';
import {staticArtworkFingerprintV2753} from './static-artwork-fingerprint-v2753.mjs';
import {normalizeEditableFormOnOpen,saveEditableFormAppearance} from './reader-choice-appearance-v2572.mjs';
import {equipmentValuesV2697} from './equipment-list-v2697.mjs';
import {pdfReportConformityV2727} from './report-conformity-v2727.mjs';
import {identificationReportName} from './report-name-v2648.mjs';
import {renderBalanceListV2728} from './balance-list-renderer-v2728.mjs';
import {presentationListe3088} from './balance-list-index-v2751.mjs';

// The audited repairs are unchanged. Workers can process objects without
// yielding; the fallback keeps yielding so it does not monopolize the screen.
let library;
async function tools(worker){
 library??=import('./vendor/pdf-lib-1.17.1.min.js').then(module=>globalThis.PDFLib||module.default);
 const L=await library,scheduled=Object.create(L);
 scheduled.PDFDocument=new Proxy(L.PDFDocument,{get(target,name){
   if(!['load','create'].includes(name))return Reflect.get(target,name);
   return async(...args)=>{
    if(name==='load')args[1]={...args[1],parseSpeed:worker?Infinity:100};
    const pdf=await target[name](...args),save=pdf.save.bind(pdf);
    pdf.save=options=>save({...options,objectsPerTick:worker?Infinity:50});return pdf;
   };
 }});return scheduled;
}
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
export function createPdfWorkEngineV2729({limit=96*1024*1024,worker=false}={}){
 const cache=new Map();let total=0,hits=0,executed=0,epoch=0;
 const cloneInfo=info=>({...info,...(info.metadata?{metadata:{...info.metadata}}:{}),...(info.staticArtworkV2753?{staticArtworkV2753:{...info.staticArtworkV2753}}:{})});
 const copy=value=>({...value,...(value.info?{info:cloneInfo(value.info)}:{}),...(value.bytes?{bytes:value.bytes.slice()}: {})});
 function put(key,value){const prior=cache.get(key);if(prior)total-=prior.size;cache.delete(key);const size=(value.bytes?.byteLength||0)+512+(key.length+JSON.stringify(value.info||{}).length)*2;if(size>limit)return;cache.set(key,{...value,info:value.info?cloneInfo(value.info):undefined,size});total+=size;while(total>limit&&cache.size){const first=cache.keys().next().value;total-=cache.get(first).size;cache.delete(first);}}
 function get(key){const value=cache.get(key);if(!value)return null;cache.delete(key);cache.set(key,value);hits++;return value;}
 const formSummary=form=>{const verdict=pdfReportConformityV2727(form,true);return {explicitIncomplete:verdict==='incomplete',metadataVersion:2866,metadata:pdfMetadata(form),equipment:equipmentValuesV2697(form),conformity:verdict==='incomplete'?'unknown':verdict,name:identificationReportName(reportFieldValueV2819(form,'identification_balance'))};};
 const loadedSummary=(pdf,L)=>{
  // PDFDocument.getForm() can remove XFA or create an AcroForm. A summary
  // observed before serialization must never change those output bytes.
  const dict=pdf.catalog.lookupMaybe(L.PDFName.of('AcroForm'),L.PDFDict),form=dict?L.PDFForm.of(L.PDFAcroForm.fromDict(dict),pdf):{getFields:()=>[],getFieldMaybe:()=>undefined};
  // Extract the summary from one traversal of this read-only form.
  // getFieldMaybe must return the first match, even for duplicate names.
  const fields=form.getFields(), first=new Map();
  for(const f of fields){const key=f.getName();if(!first.has(key))first.set(key,f);}
  return formSummary({getFields:()=>fields.slice(),getFieldMaybe:key=>first.get(key)});
 };
 async function summary(bytes,L){return loadedSummary(await L.PDFDocument.load(bytes,{updateMetadata:false}),L);}
 async function run(type,payload){
  const generation=epoch,current=()=>{if(generation!==epoch)throw Error('Le compte a changé.');},L=await tools(worker);current();if(type==='warm')return {ready:true};
  if(type==='list'){
   if(!Array.isArray(payload.rows)||payload.rows.length>500)throw Error('Liste de balances invalide.');
   const bytes=await renderBalanceListV2728(presentationListe3088(payload.rows),payload.name,payload.author,payload.warnings||[],L,payload.notes||[]);
   current();const pdf=await L.PDFDocument.load(bytes,{updateMetadata:false});pdf.catalog.set(L.PDFName.of('CDQBalanceListV2728'),L.PDFString.of(payload.digest));
   const output=await pdf.save({updateFieldAppearances:false});current();return {bytes:output};
  }
  const bytes=new Uint8Array(payload.bytes);
  if(bytes.length<8||bytes.length>32*1024*1024||String.fromCharCode(...bytes.subarray(0,5))!=='%PDF-')throw Error('PDF invalide.');
  const hash=await digest(bytes);current();
  const foreground=payload.summary===false&&['open','save'].includes(type);
  // Managed snapshots send only the PDF and the field snapshot. A standalone
  // save or opening must never hit an entry that lacks its inspection data.
  const managed=type==='save'&&foreground&&payload.managedSnapshotV3053===true;
  const baseKey=type+'|'+hash,ordinaryKey=baseKey+(foreground?'|foreground':'');
  const key=ordinaryKey+(managed?'|snapshot':'')+(type==='prefill'?'|'+JSON.stringify([payload.values,payload.strict,payload.onlyEmpty]):'');
  const found=get(key)||(managed?get(ordinaryKey):null)||(foreground?get(baseKey):null);
  if(found)return {...copy(found),cacheHit:true};
  executed++;
  if(type==='inspect'){const info=await summary(bytes,L);current();put(key,{info});return {info};}
  if(!['open','save','prefill'].includes(type))throw Error('Traitement PDF inconnu.');
  let result,preparedInfo,preparedArtwork;
  const observePrepared=async pdf=>{
   const palettePreparationV2755=restoreNativeWidgetPaletteV2755(pdf,L,{checkCurrent:current});
   const paletteRestoredV2755=palettePreparationV2755===null?null:await palettePreparationV2755;
   // Palette authentication/repair above is still mandatory. The optional
   // artwork hint and metadata are only consumed by the other paths.
   if(managed)return paletteRestoredV2755;
   if(type==='save'||!foreground)preparedInfo=loadedSummary(pdf,L);
   // Unsupported graphs are ordinary native-renderer misses. A cache hint
   // must never make a valid PDF fail to open or save.
   try{preparedArtwork=await staticArtworkFingerprintV2753(pdf,L,{pageIndex:0});}catch{preparedArtwork=undefined;}
   return paletteRestoredV2755;
  };
  if(type==='prefill'){
   if(!Object.keys(payload.values||{}).every(name=>/^client_/.test(name)))throw Error('Les mesures utilisent le calculateur PDF approuvé.');
   const {fillPdf}=await import('./pdf-fill-v2523.mjs'),blob=await fillPdf(payload.values,{blob:new Blob([bytes],{type:'application/pdf'}),strict:payload.strict!==false,onlyEmpty:payload.onlyEmpty===true,library:L});result=new Uint8Array(await blob.arrayBuffer());
  }else result=new Uint8Array(await (type==='open'?normalizeEditableFormOnOpen(bytes,L,observePrepared):saveEditableFormAppearance(bytes,L,observePrepared)));
  // One inspection feeds the name, red marker and equipment list. A saved
  // output is not assumed to be stable under the next opening repair.
  // Opening and saving already have their own PDF.js fields. Extracting the
  // equipment/name/conformity here reparsed the entire PDF before its first
  // editable paint. Explicit inspections still use the audited summary path.
  current();
  // The sender hashes the immutable Blob together with its exact answers.
  // A later inspect still hashes the requested bytes and fills its own cache.
  if(managed){put(key,{bytes:result});return {bytes:result.slice()};}
  const resultHash=await digest(result);current();
  const staticArtworkV2753=preparedArtwork?{algorithmVersion:preparedArtwork.algorithmVersion,fingerprint:preparedArtwork.fingerprint,pageIndex:preparedArtwork.pageIndex,pageCount:preparedArtwork.pageCount,bytesSha256:resultHash,bytesLength:result.byteLength}:undefined;
  if(foreground&&!preparedInfo){const value={bytes:result,...(staticArtworkV2753?{info:{staticArtworkV2753}}:{})};put(key,value);return copy(value);}
  const info={...(preparedInfo||await summary(result,L)),...(staticArtworkV2753?{staticArtworkV2753}:{})};current();
  // Inspection keeps its existing summary-only contract. Artwork provenance is
  // available only from the exact OPEN/SAVE whose bytes were hashed above.
  const {staticArtworkV2753:_,...inspectionInfo}=info;put('inspect|'+resultHash,{info:inspectionInfo});put(key,{bytes:result,info});return {bytes:result.slice(),info:cloneInfo(info)};
 }
 return {run,clear(){epoch++;cache.clear();total=0;},stats:()=>({entries:cache.size,bytes:total,hits,executed})};
}
