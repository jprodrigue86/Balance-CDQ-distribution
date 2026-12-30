import {verifiedTemplateSha3011} from './report-template-pins-v2788.mjs';
import {BUNDLED_OPENING_MANIFEST_V2753} from './reader-bundled-opening-manifest-v2753.mjs';
import {REPORT_TEMPLATES} from './report-templates-v2636.mjs';

const sha=/^[a-f0-9]{64}$/;
const digest=async bytes=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(value=>value.toString(16).padStart(2,'0')).join('');
const encoded=value=>new TextEncoder().encode(JSON.stringify(value));
const pdf=bytes=>bytes instanceof Uint8Array&&bytes.length>=8&&bytes[0]===37&&bytes[1]===80&&bytes[2]===68&&bytes[3]===70&&bytes[4]===45;
const record=value=>value&&typeof value==='object'&&!Array.isArray(value);
const snapshot=value=>{try{return JSON.parse(JSON.stringify(value));}catch{return null;}};
const asset=value=>record(value)&&Number.isSafeInteger(value.bytes)&&value.bytes>=8&&value.bytes<=32*1024*1024&&sha.test(value.sha256)&&typeof value.path==='string';

async function loadAsset(path,expectedBytes,{signal,reload}={}){
 const response=await fetch(new URL(path,import.meta.url),{cache:reload?'reload':'force-cache',credentials:'same-origin',redirect:'error',signal});
 if(!response.ok)throw Error('Bundled opening asset unavailable');
 const length=response.headers?.get('content-length'),encoding=response.headers?.get('content-encoding');if(length&&(!encoding||encoding==='identity')&&Number(length)!==expectedBytes)throw Error('Bundled opening asset size changed');
 if(!response.body?.getReader)return new Uint8Array(await response.arrayBuffer());
 const reader=response.body.getReader(),chunks=[];let total=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>expectedBytes)throw Error('Bundled opening asset is too large');chunks.push(value);}}
 catch(error){try{await reader.cancel();}catch{}throw error;}
 finally{reader.releaseLock();}
 if(total!==expectedBytes)throw Error('Bundled opening asset is incomplete');
 const bytes=new Uint8Array(total);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}return bytes;
}

// The generated host pin and manifest share the verified package's trust
// boundary. Qualification authenticates the complete emitted OPEN module graph;
// report opening performs no network checks of executable module sources.
export function createBundledOpeningV2753({pin,manifest=BUNDLED_OPENING_MANIFEST_V2753,catalog=REPORT_TEMPLATES,hashBytes=digest,loadBytes=loadAsset,cacheLimit=16*1024*1024,fetchBudgetMs=200}={}){
 // No exported nested manifest/catalog object is retained across an await.
 pin=snapshot(pin);manifest=snapshot(manifest);catalog=snapshot(catalog);
 const limit=Math.min(16*1024*1024,Math.max(0,Number(cacheLimit)||0)),cache=new Map(),pending=new Map();let size=0,verified=null;
 async function verify(){
  if(!record(pin)||!record(manifest)||manifest.version!==2753||typeof pin.build!=='string'||pin.build!==manifest.build||!sha.test(pin.manifestSha256)||!sha.test(pin.normalizerSha256)||pin.normalizerSha256!==manifest.normalizer?.sha256||!record(catalog)||!record(manifest.families)||Object.keys(catalog).length<1||Object.keys(catalog).length>64||Object.keys(manifest.families).sort().join()!==Object.keys(catalog).sort().join())return null;
  if(await hashBytes(encoded(manifest))!==pin.manifestSha256||await hashBytes(encoded(catalog))!==manifest.catalogSha256)return null;
  for(const [family,value]of Object.entries(manifest.families)){
   const meta=catalog[family];if(!/^[a-z][a-z0-9_-]{0,39}$/.test(family)||!record(value)||!asset(value.source)||value.source.path!==meta.path||value.source.bytes!==meta.taille||value.source.sha256!==meta.sha256)return null;
   // Families without an exact emitted-engine fixed point keep the existing
   // normalizer. Their presence never disables independently qualified families.
   if(value.fixedPoint===false){if(value.normalized!==null||value.fallback!=='normalization-required')return null;continue;}
   if(value.fixedPoint!==true||!asset(value.normalized)||!(value.normalized.path===value.source.path&&value.normalized.sha256===value.source.sha256&&value.normalized.bytes===value.source.bytes||new RegExp('^assets/reader-opening-v2753/'+family+'-'+value.normalized.sha256+'\\.pdf$').test(value.normalized.path)))return null;
  }
  return manifest;
 }
 const trusted=()=>verified??=(verify().catch(()=>null));
 async function derivative(meta,budgetMs=fetchBudgetMs,reload=false){
  const key=meta.sha256,hit=cache.get(key);if(hit){cache.delete(key);cache.set(key,hit);return hit.blob;}
  if(pending.has(key))return pending.get(key);
  // A missing service-worker asset must never turn a local report opening
  // into an unbounded download. Fall back to the existing worker repair.
  const controller=new AbortController();let timer;
  const job=Promise.resolve().then(async()=>{try{
   const received=await Promise.race([Promise.resolve().then(()=>loadBytes(meta.path,meta.bytes,{signal:controller.signal,reload})),new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error('Bundled opening asset timed out'));},Math.min(1000,Math.max(1,Number(budgetMs)||200)));})]),bytes=received instanceof Uint8Array?received.slice():null;if(!pdf(bytes)||bytes.length!==meta.bytes||await hashBytes(bytes)!==meta.sha256)return null;
   const blob=new Blob([bytes],{type:'application/pdf'});
   if(blob.size<=limit){cache.set(key,{blob,bytes:blob.size});size+=blob.size;while(size>limit&&cache.size){const oldest=cache.keys().next().value;size-=cache.get(oldest).bytes;cache.delete(oldest);}}
   return blob;
  }catch{controller.abort();return null;}finally{clearTimeout(timer);pending.delete(key);}});pending.set(key,job);return job;
 }
 return {async prepare(blob,{epoch,getEpoch,checkCurrent=()=>{},fetchBudgetMs:requestBudgetMs,requireEdition=false}={}){
  if(!Number.isInteger(epoch)||epoch<0||typeof getEpoch!=='function')return null;
  const guard=()=>{if(getEpoch()!==epoch)throw Error('Le compte ou l’accès Drive a changé.');checkCurrent();};guard();
  if(!(blob instanceof Blob)||blob.size<8||blob.size>32*1024*1024)return null;
  const index=await trusted();guard();
  const unavailable=()=>Error('Le modèle CDQ 05 est indisponible. Rouvrez le rapport pour réessayer.');
  if(!index){
    // An invalid display manifest never authorizes a source substitution.
    // Existing reports must still be readable, including files with the same name.
    if(requireEdition){
      // Plancher has no readerPreparedVersion. Check the catalog itself.
      const originals=Object.values(REPORT_TEMPLATES).filter(x=>x.taille===blob.size);
      if(originals.length){
        const originalSha=await digest(new Uint8Array(await blob.arrayBuffer()));guard();
        if(originals.some(x=>x.sha256===originalSha))throw unavailable();
      }
    }
    return null;
  }
  const candidates=Object.values(index.families).filter(value=>value.fixedPoint===true&&value.source.bytes===blob.size);if(!candidates.length)return null;
  // No caller-supplied name, metadata or digest is trusted here.
  // The immutable Blob was checked against the source catalog just above
  // this call in the host. The display manifest and derivative are independent.
  let sourceSha=hashBytes===digest?verifiedTemplateSha3011(blob):undefined;
  if(!sourceSha){
    let bytes;try{bytes=new Uint8Array(await blob.arrayBuffer());}catch{guard();return null;}guard();
    if(!pdf(bytes)||bytes.length!==blob.size)return null;
    try{sourceSha=await hashBytes(bytes);}catch{guard();return null;}guard();
  }
  const match=candidates.find(value=>value.source.sha256===sourceSha);if(!match)return null;
  // A qualified fixed-point template is already the exact normalized asset.
  // Reuse the bytes just authenticated instead of downloading them twice and
  // risking the 200ms network fallback into full PDF normalization.
  if(match.normalized.path===match.source.path&&match.normalized.sha256===sourceSha&&match.normalized.bytes===blob.size){
   guard();return {blob,normalized:true,preparedEpoch:epoch,sourceSha256:sourceSha,normalizedSha256:sourceSha};
  }
  let normalized=await derivative(match.normalized,requestBudgetMs);guard();
  // Only a proven blank reaches this branch. Retry once without the HTTP cache.
  // Never let a missing edition silently turn into a report with the former logo.
  if(requireEdition&&!normalized){
    normalized=await derivative(match.normalized,1000,true);guard();
    if(!normalized)throw unavailable();
  }
  return normalized?{blob:normalized,normalized:true,preparedEpoch:epoch,sourceSha256:sourceSha,normalizedSha256:match.normalized.sha256}:null;
 }};
}
