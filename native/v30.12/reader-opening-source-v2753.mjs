const bundledSizes3011=new Set([290308, 565703, 1161962, 1323001, 1390442, 1401829, 1407605, 1413630, 1420405, 1495351, 1752458, 2376130, 2942266]);
let editions3011;
async function prepareDirect3011(blob,work,epoch,guard){
  const {createBundledOpeningV2753}=await import('./reader-bundled-opening-v2753.mjs');
  guard();
  editions3011??=createBundledOpeningV2753({cacheLimit:0,pin:{"build":"private-v30.09-terrain","manifestSha256":"2c4f0af2fd2e894bc4bdb083807e498159dabb8d6734e882814f884ac38ad42e","normalizerSha256":"cf261ac929042347ddcb0c0a2041b9c2c84692181523dc407b2b61bca6d4fbbd"}});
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
