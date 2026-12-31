import {originalSections3090} from './reader-sections-v3090.mjs';
import {originalTremie3090} from './reader-tremie-v3090.mjs';
import {originalConvoyeur3090} from './reader-convoyeur-v3090.mjs';
const bundledSizes3011=new Set([263281,356188,849273,1018826,1049821,1065524,1083004,1103222,1122758,1124546,1214760,1302342,2018305]);
let editions3011;
async function prepareDirect3011(blob,work,epoch,guard){
  const {createBundledOpeningV2753}=await import('./reader-bundled-opening-v2753.mjs');
  guard();
  editions3011??=createBundledOpeningV2753({cacheLimit:0,pin:{"build":"private-v30.45-terrain-bleu-09-prive","manifestSha256":"56643aeb221ad49fce7c8f0a86524eccff0a052c57230ed7ac269e175314fe43","normalizerSha256":"c19ebba8376fad0477f4905a369779487ff78503e4f17fc3835059d6c0db0ba5"}});
  return editions3011.prepare(blob,{epoch,getEpoch:()=>work.stats().epoch,checkCurrent:guard,fetchBudgetMs:1000,requireEdition:true});
}
// Only a normalization completed by this host in the current epoch can skip
// repair. Neither the old saved-document version flag nor a packaged source
// hash proves that every current repair is present in its widget appearances.
export async function readReaderOpeningBytesV2753({blob,preparedBlob,readerNormalizedV2730,preparedEpoch,work,epoch,checkCurrent=()=>{},onPrepared=()=>{}}){
  const guard=()=>{
    if(!work||work.stats().epoch!==epoch)throw Error('Le compte ou l’accès Drive a changé.');
    checkCurrent();
  };
  guard();
  const normalized=readerNormalizedV2730===true&&Number.isInteger(preparedEpoch)&&preparedEpoch===epoch;
  let direct=preparedBlob instanceof Blob&&normalized;
  if(!direct&&preparedEpoch===undefined&&readerNormalizedV2730===undefined&&
     (!preparedBlob||preparedBlob===blob)&&blob instanceof Blob&&bundledSizes3011.has(blob.size)){
    const edition=await prepareDirect3011(blob,work,epoch,guard);guard();
    if(edition?.normalized&&edition.preparedEpoch===epoch){
      preparedBlob=edition.blob;
      direct=true;
    }
  }
  // Le catalogue atteste l'original. Même en ouverture directe, ses
  // flèches doivent passer par la réparation du lecteur avant le rendu.
  if(direct&&(await originalConvoyeur3090(preparedBlob)||await originalTremie3090(preparedBlob)||await originalSections3090(preparedBlob))){
    guard();blob=preparedBlob;direct=false;
  }
  if(!direct){
    const result=await work.requestBlob('open',blob,{summary:false},{epoch,valid:()=>{guard();return true;}});
    guard();onPrepared(result.info||{});guard();return result.bytes instanceof Uint8Array?result.bytes:new Uint8Array(result.bytes);
  }
  if(preparedBlob.size<8||preparedBlob.size>32*1024*1024)throw Error('PDF invalide (32 Mo maximum).');
  const bytes=new Uint8Array(await preparedBlob.arrayBuffer());
  guard();
  if(bytes.length!==preparedBlob.size||bytes[0]!==37||bytes[1]!==80||bytes[2]!==68||bytes[3]!==70||bytes[4]!==45)throw Error('PDF invalide (32 Mo maximum).');
  return bytes;
}
