import {calibrationRpc} from './calibration-feedback-v2566.mjs';

// A hint is a request to reread one already authorized source, not a local
// overwrite of the deadline. It survives app restarts and never stores dates.
const TTL=2*60*60*1000,MAX=12;
const validId=v=>typeof v==='string'&&/^[-\w]{10,200}$/.test(v);
const key=(owner)=>'cdq.deadline.focus.2992.'+owner;
const sess=()=>window.cdqDeadlineSession?.();
const account=()=>String(sess()?.owner||'').trim().toLowerCase();
function read(owner){
  try{const v=JSON.parse(localStorage.getItem(key(owner))||'[]');return Array.isArray(v)?v.filter(x=>validId(x.clientId)&&validId(x.fileId)&&Number.isFinite(x.at)&&Date.now()-x.at<TTL&&x.at<=Date.now()+1000&&['sheet','confirmed'].includes(x.kind)).slice(-MAX):[];}catch{return [];}
}
function write(owner,items){try{localStorage.setItem(key(owner),JSON.stringify(items.slice(-MAX)));}catch{}}
const identity=x=>x.clientId+'|'+x.fileId;
export function rememberDeadlineFocus2992(detail,kind){
  const s=sess(),owner=account();
  const clientId=String(detail?.clientId||''),fileId=String(detail?.fileId||detail?.id||'');
  if(!owner||!s?.canWrite||!validId(clientId)||!validId(fileId)||!s.clients.some(c=>c.id===clientId))return;
  if(detail.owner&&String(detail.owner).trim().toLowerCase()!==owner)return;
  const revision=typeof detail.revision==='string'&&Number.isFinite(Date.parse(detail.revision))?detail.revision:'';
  const entry={clientId,fileId,kind,revision,at:Date.now()};
  write(owner,[...read(owner).filter(x=>identity(x)!==identity(entry)),entry]);
}
let timer,flight=false,queued=false;
function schedule(delay=300){
  queued=true;clearTimeout(timer);
  if(!flight&&!document.hidden&&navigator.onLine!==false)timer=setTimeout(run,delay);
}
function sameSession(owner,sessionId){const s=sess();return !!s&&account()===owner&&s.sessionId===sessionId&&s.canWrite;}
async function run(){
  if(flight||document.hidden||navigator.onLine===false)return;
  const s=sess(),owner=account();if(!owner||!s?.canWrite||!s.clients.length)return;
  flight=true;queued=false;
  try{
    for(const entry of read(owner)){
      if(!sameSession(owner,s.sessionId)||document.hidden||navigator.onLine===false)break;
      if(!sess().clients.some(c=>c.id===entry.clientId))continue;
      // Bounded checks catch late Sheets autosave, contention with the scan
      // lease, or an immediately confirmed native PDF revision.
      for(const delay of [0,1800,4500,10000]){
        if(delay)await new Promise(resolve=>setTimeout(resolve,delay));
        if(!sameSession(owner,s.sessionId)||document.hidden||navigator.onLine===false)break;
        const live=read(owner).find(x=>identity(x)===identity(entry));
        if(!live||live.at!==entry.at)break;
        let receipt;
        try{receipt=await calibrationRpc('cdqActualiserEcheanceFichierV2992',{clientId:entry.clientId,fileId:entry.fileId,expectedRevision:entry.revision});}
        catch{break;} // Do not spin on missing server capability or network.
        if(!sameSession(owner,s.sessionId))break;
        if(receipt?.ok!==true||receipt.clientId!==entry.clientId||receipt.fileId!==entry.fileId)break;
        if(receipt.state==='confirmed'||receipt.state==='ignored'||receipt.state==='unchanged'&&(entry.kind==='confirmed'||delay===10000)){
          write(owner,read(owner).filter(x=>identity(x)!==identity(entry)||x.at!==entry.at));
          if(receipt.state!=='ignored')window.dispatchEvent(new CustomEvent('cdq:deadline-focus-confirmed',{detail:{clientId:entry.clientId,fileId:entry.fileId}}));
          break;
        }
        if(receipt.state!=='pending'&&receipt.state!=='unchanged')break;
      }
    }
  }finally{flight=false;if(queued)schedule();}
}
window.addEventListener('cdq:deadline-source-opened-v2992',event=>rememberDeadlineFocus2992(event.detail,'sheet'));
for(const type of ['cdq:renamed','cdq:report-pdf-confirmed-v2754']){
  window.addEventListener(type,event=>{
    const d=event.detail||{};
    if(type==='cdq:renamed'&&!['google-sheet','editable-pdf'].includes(d.sourceKind))return;
    rememberDeadlineFocus2992({...d,fileId:d.fileId||d.pdf?.fileId||d.id,revision:d.pdf?.driveRevision||d.revision},'confirmed');
    schedule();
  });
}
for(const type of ['focus','pageshow','online','cdq:access-ready','cdq:drive-ready-v2632','cdq:deadline-sheet-closed'])window.addEventListener(type,()=>schedule());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule();});
window.addEventListener('cdq:drive-cleared-v2632',()=>{clearTimeout(timer);queued=false;});
void Promise.resolve(window.cdqClientsReadyV2658).then(()=>schedule(),()=>{});
