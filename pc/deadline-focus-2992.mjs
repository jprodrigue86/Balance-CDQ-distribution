import {calibrationRpc} from './calibration-feedback-v2566.mjs';

// A hint is a request to reread one already authorized source, not a local
// overwrite of the deadline. It survives app restarts and never stores dates.
const TTL=2*60*60*1000,MAX=12;
const validId=v=>typeof v==='string'&&/^[-\w]{10,200}$/.test(v);
const key=(owner)=>'cdq.deadline.focus.2992.'+owner;
const sess=()=>window.cdqDirectorySession3059?.();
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
  const items=read(owner),previous=items.find(x=>x.clientId===clientId&&x.fileId===fileId);
  if(kind==='confirmed'&&previous?.kind===kind&&revision&&Date.parse(revision)<=Date.parse(previous.revision))return;
  const at=Math.max(Date.now(),(previous?.at||0)+1);
  const entry={clientId,fileId,kind,revision,at};
  write(owner,[...items.filter(x=>identity(x)!==identity(entry)),entry]);
}
let timer,flight=false,queued=false,epoch3011=0;
const waits3011=new Map(),delays3011=[0,1800,4500,10000];
const hidden3011=()=>document.hidden||navigator.onLine===false;
function schedule(delay=300){
  queued=true;clearTimeout(timer);
  if(!flight&&!hidden3011())timer=setTimeout(run,delay);
}
function sameSession(owner,sessionId,epoch,entry){
  const s=sess();
  return !!s&&epoch===epoch3011&&String(s.owner||'').trim().toLowerCase()===owner&&
    s.sessionId===sessionId&&s.canWrite&&s.clients.some(c=>c.id===entry.clientId);
}
async function run(){
  if(flight||hidden3011())return;
  const s=sess(),owner=account(),epoch=epoch3011;
  if(!owner||!s?.canWrite||!s.clients.length)return;
  queued=false;
  const key=x=>JSON.stringify([owner,s.sessionId,identity(x),x.at,x.kind,x.revision]);
  const entries=read(owner).filter(x=>s.clients.some(c=>c.id===x.clientId));
  const current=new Set(entries.map(key));
  for(const k of waits3011.keys())if(!current.has(k))waits3011.delete(k);
  let next=Infinity,entry;
  for(const item of entries){
    const due=waits3011.get(key(item))?.due??0;
    if(due<next){next=due;entry=item;}
  }
  if(!entry){
    // Failed/exhausted entries can be examined on a future genuine wake-up.
    waits3011.clear();
    return;
  }
  if(next>Date.now()){timer=setTimeout(run,next-Date.now());return;}
  const id=key(entry),step=waits3011.get(id)?.step||0;
  flight=true;
  waits3011.set(id,{due:Infinity,step});
  try{
    const receipt=await calibrationRpc('cdqActualiserEcheanceFichierV2992',{clientId:entry.clientId,fileId:entry.fileId,expectedRevision:entry.revision});
    if(!sameSession(owner,s.sessionId,epoch,entry)||!read(owner).some(x=>key(x)===id))return;
    if(receipt?.ok!==true||receipt.clientId!==entry.clientId||receipt.fileId!==entry.fileId)return;
    if(receipt.state==='confirmed'||receipt.state==='ignored'||receipt.state==='unchanged'&&(entry.kind==='confirmed'||step===delays3011.length-1)){
      write(owner,read(owner).filter(x=>key(x)!==id));
      if(receipt.state!=='ignored')window.dispatchEvent(new CustomEvent('cdq:deadline-focus-confirmed',{detail:{owner:s.owner,clientId:entry.clientId,fileId:entry.fileId}}));
    }else if((receipt.state==='pending'||receipt.state==='unchanged')&&step+1<delays3011.length){
      waits3011.set(id,{step:step+1,due:Date.now()+delays3011[step+1]});
    }
  }catch{/* Preserve the hint for the next wake, without a retry loop. */}
  finally{
    flight=false;
    if(!hidden3011()&&(epoch===epoch3011||queued))timer=setTimeout(run,0);
  }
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
window.addEventListener('cdq:drive-cleared-v2632',()=>{epoch3011++;clearTimeout(timer);queued=false;waits3011.clear();});
void Promise.resolve(window.cdqClientsReadyV2658).then(()=>schedule(),()=>{});
