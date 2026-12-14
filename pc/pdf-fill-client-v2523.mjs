import {pdfWorkV2729} from './pdf-work-v2729.mjs';
import {createBundledOpeningV2753} from './reader-bundled-opening-v2753.mjs';
const display3007=createBundledOpeningV2753({pin:{"build":"30.07-pc-terrain","manifestSha256":"a92ffa2aa28ccefdbf00d212bf4ff5aba15a1b8b1c31addd6870945a232c4206","normalizerSha256":"c6c180c95f6708f545451785e8e2b7c0799f105a326f6a737414586305199d21"}});
export async function fillInFrame(values,options={}){
  const worker=pdfWorkV2729();
  if(options.blob instanceof Blob){
    const epoch=worker?.stats().epoch??0;
    const print=await display3007.prepare(options.blob,{epoch,getEpoch:()=>worker?.stats().epoch??0,
      requireEdition:true,fetchBudgetMs:1000});
    if(print)options={...options,blob:print.blob};
  }
  if(worker&&options.blob&&Object.keys(values||{}).every(name=>/^client_/.test(name)))return worker.requestBlob('prefill',options.blob,{values,strict:options.strict!==false,onlyEmpty:options.onlyEmpty===true}).then(result=>new Blob([result.bytes],{type:'application/pdf'}));
  return new Promise((resolve,reject)=>{
    const frame=document.createElement('iframe'),url=new URL('./pdf-fill-v2523.html',import.meta.url),requestId=crypto.randomUUID();
    frame.hidden=true;frame.title='Préparation du PDF';frame.src=url.href;
    const finish=(err,blob)=>{clearTimeout(timer);window.removeEventListener('message',receive);frame.remove();err?reject(Error(err)):resolve(blob);};
    const timer=setTimeout(()=>finish('La préparation du PDF a expiré. Réessayez.'),60000);
    function receive(e){if(e.source!==frame.contentWindow||e.origin!==url.origin)return;const d=e.data||{};if(d.type==='CDQ_FILL_READY_V2523')frame.contentWindow.postMessage({type:'CDQ_FILL_V2523',requestId,values,blob:options.blob,strict:options.strict!==false,onlyEmpty:options.onlyEmpty===true},url.origin);if(d.type==='CDQ_FILLED_V2523'&&d.requestId===requestId)finish(d.error,d.blob);}
    window.addEventListener('message',receive);document.body.append(frame);
  });
}
