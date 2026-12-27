import './deadline-focus-2992.mjs';
import {indexedRows,localDay} from './deadline-model.mjs';
import {deadlineGroup} from './dates-echeance.mjs';
import {calibrationRpc} from './calibration-feedback-v2566.mjs';

const nav=document.querySelector('.bottom-nav');
const button=nav?.querySelector('[data-open-deadlines]');
const panel=document.querySelector('#deadline-panel');
const field=name=>panel.querySelector('[data-field="'+name+'"]');
// Keep scan status visible above long client lists on both platforms.
panel.querySelector('.deadline-body').prepend(field('coverage'));
// Relevé 2026-12-24 (E) : le slogan « La qualité, un souci partagé » ferme
// aussi le panneau Échéances, au bout du défilement — clone du pied de
// l'accueil du sélecteur (même œuvre, styles du document hôte).
{const src=document.querySelector('.brand-footer');if(src){const f=src.cloneNode(true);f.removeAttribute('id');panel.querySelector('.deadline-body').append(f);}}
const text=(tag,value)=>{const el=document.createElement(tag);el.textContent=value;return el;};
const command=(label,run)=>{const b=text('button',label);b.type='button';b.addEventListener('click',run);return b;};
const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const owner=()=>window.cdqDeadlineSession?.()?.owner||'';
const records=new Map();
let identity='',generation=0,mode='red',companies=[],loading=false,timer,paint;
let database,hydrated='',syncToken=0,scan=null;
let syncFailed=false,refreshTimer3011=0,dirty3011=false,deferredPaint3011=false;
const editing3011=()=>!!panel.querySelector('details[data-plan][open]');
function queueRefresh3011(){
  if(!available())return;
  dirty3011=true;
  if(!loading&&!refreshTimer3011&&!document.hidden&&navigator.onLine!==false)
    refreshTimer3011=setTimeout(()=>{
      refreshTimer3011=0;
      if(dirty3011&&available()&&!document.hidden&&navigator.onLine!==false)void refresh();
    },120);
}
function openCache(){
 if(!database)database=new Promise((resolve,reject)=>{
   const request=indexedDB.open('cdq-deadlines-active-reports-v3',1);
   request.onupgradeneeded=()=>{const store=request.result.createObjectStore('clients',{keyPath:['owner','id']});store.createIndex('owner','owner');};
   request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
 }).catch(error=>{database=null;throw error;});
 return database;
}
async function loadCache(account){
 const db=await openCache();
 return new Promise((resolve,reject)=>{
   const req=db.transaction('clients').objectStore('clients').index('owner').getAll(account);
   req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
 });
}
async function saveCache(account,changed,removed){
 if(!changed.length&&!removed.length)return;
 const db=await openCache();
 await new Promise((resolve,reject)=>{
   const tx=db.transaction('clients','readwrite'),store=tx.objectStore('clients');
   for(const entry of changed)store.put({...entry,owner:account});
   for(const id of removed)store.delete([account,id]);
   tx.oncomplete=resolve;tx.onabort=tx.onerror=()=>reject(tx.error);
 });
}
const planStates=['À contacter','Contacté / à planifier','Rendez-vous fixé'];
// Keep a return point for the Sheet activity in this tab and app session.
const sheetReturnKey='cdq.deadline.sheet-return.2970';
let sheetReturn=null,restorePosition=false,sourceIntent=0;
function forgetSheet(){
  sheetReturn=null;restorePosition=false;
  try{sessionStorage.removeItem(sheetReturnKey);}catch{}
}
function rememberSheet(clientId,fileId){
  const s=window.cdqDeadlineSession?.();
  if(!s||s.owner!==identity||!s.clients.some(c=>c.id===clientId))return;
  sheetReturn={owner:s.owner,sessionId:s.sessionId,folderId:s.folderId,clientId,fileId,
    band:mode,search:field('search').value,follow:field('follow').value,
    archives:field('archives').checked,management:field('management').checked,
    groups:[...field('rows').querySelectorAll(':scope > details[open]')].map(d=>d.dataset.client),top:panel.scrollTop};
  restorePosition=true;
  if(s.sessionId)try{sessionStorage.setItem(sheetReturnKey,JSON.stringify(sheetReturn));}catch{}
}
function returnIsCurrent(r,s){
  return !!r&&!!s&&r.owner===s.owner&&r.sessionId===s.sessionId&&r.folderId===s.folderId&&
    s.clients.some(c=>c.id===r.clientId);
}
function positionSheet(){
  if(!restorePosition||!panel.open||document.hidden||document.getElementById('cdqOfflineSheetViewerV2863'))return;
  if(!returnIsCurrent(sheetReturn,window.cdqDeadlineSession?.())){forgetSheet();return;}
  const group=[...field('rows').children].find(d=>d.dataset.client===sheetReturn.clientId);
  const row=group&&[...group.querySelectorAll('[data-deadline-file]')].find(b=>b.dataset.deadlineFile===sheetReturn.fileId);
  if(!row)return;
  group.open=true;
  row.focus({preventScroll:true});
  panel.scrollTop=sheetReturn.top;
  restorePosition=false;
}
function resumeSheet(){
  if(document.hidden)return;
  if(panel.open){
    if(sheetReturn){restorePosition=true;positionSheet();}
    return;
  }
  let saved;try{saved=JSON.parse(sessionStorage.getItem(sheetReturnKey)||'null');}catch{return;}
  const s=window.cdqDeadlineSession?.();
  if(!saved||!s||!s.clients.length)return;
  if(!s.sessionId||!returnIsCurrent(saved,s)||!Array.isArray(saved.groups)){forgetSheet();return;}
  void open(saved);
}

function close(preserve=false){stopSchedule();if(preserve!==true)forgetSheet();generation++;syncToken++;loading=false;
 clearTimeout(refreshTimer3011);refreshTimer3011=0;dirty3011=false;deferredPaint3011=false;
 clearTimeout(timer);cancelAnimationFrame(paint);paint=0;if(panel.open)panel.close();button.setAttribute('aria-expanded','false');}
function reset(preserve=false){close(preserve===true);scan=null;syncFailed=false;records.clear();companies=[];identity='';hydrated='';field('rows').replaceChildren();field('notice').textContent='';}
function available(){return !!identity && owner()===identity && panel.open;}
function hasClient(id){return window.cdqDeadlineSession?.()?.clients.some(c=>String(c.id)===id);}
function planning(row,parent){
 const details=text('details','');details.append(text('summary','Suivi du rendez-vous'));
 const status=document.createElement('select'),contact=document.createElement('input'),rdv=document.createElement('input');
 const plan=row.plan||{};details.dataset.plan='true';for(const state of planStates)status.add(new Option(state,state));status.value=plan.state||planStates[0];
 for(const [label,input,value] of [['État',status],['Dernier contact',contact,plan.contact],['Rendez-vous',rdv,plan.rdv]]){
   const wrapper=text('label',label);if(input!==status){input.type='date';input.value=value||'';}wrapper.append(input);details.append(wrapper);
 }
 const save=command('Enregistrer le suivi',async()=>{
   if(!available()||!hasClient(row.clientId))return;
   if(status.value===planStates[2]&&!rdv.value){rdv.focus();rdv.setCustomValidity('Choisissez la date du rendez-vous.');rdv.reportValidity();rdv.setCustomValidity('');return;}
   const account=identity,stamp=generation;
   const request={clientId:row.clientId,identity:row.identity,revision:plan.revision||0,requestId:crypto.randomUUID(),state:status.value,contact:contact.value,rdv:rdv.value};
   save.disabled=true;
   try{
     const result=await calibrationRpc('cdqEnregistrerSuiviEcheanceV1',row.clientId,request);
     if(!available()||account!==identity||stamp!==generation)return;
     if(!result?.ok||result.clientId!==request.clientId||result.identity!==request.identity||result.plan?.requestId!==request.requestId||result.plan?.revision!==request.revision+1)throw Error('Reçu invalide');
     const record=records.get(row.clientId),stored=record?.rows.find(r=>r.identity===row.identity);
     if(stored)stored.plan=result.plan;
     // Keep the server revision. The next delta retrieves the saved plan for every device.
     field('notice').textContent='Suivi enregistré.';details.open=false;scheduleRender();
   }catch(error){if(account===identity && stamp===generation){field('notice').textContent=/CONFLICT/.test(String(error.code||error.message))?'Le suivi a changé. La liste se mettra à jour automatiquement; vérifiez avant de saisir votre modification.':'Enregistrement non confirmé. La liste se mettra à jour automatiquement; vérifiez le suivi.';}}
   finally{save.disabled=false;}
 });
 if(window.cdqDeadlineSession?.()?.canWrite)details.append(save);
 else for(const input of [status,contact,rdv])input.disabled=true;
 parent.append(details);
}
const bands = [
  ['red','Dépassé','Échéances dépassées'],
  ['orange','1 mois ou moins','Échéances d’ici un mois'],
  ['yellow','Plus de 1 à moins de 6 mois','Échéances entre un et six mois'],
  ['green','6 mois et plus','Échéances dans six mois et plus']
];
const shortDate=new Intl.DateTimeFormat('fr-CA',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const monthDate=new Intl.DateTimeFormat('fr-CA',{month:'long',year:'numeric',timeZone:'UTC'});
function dueText(due){
 if(!due.date)return 'Date à vérifier';
 return due.partial?monthDate.format(new Date(due.date+'-01T12:00:00Z')):shortDate.format(new Date(due.date+'T12:00:00Z'));
}
function showBand(next){
 if(mode!==next){mode=next;field('rows').replaceChildren();}
 render();
}
// A visit is associated with an order, never with the due date in a report.
// Keep the native company counts and use the full company index as denominator.
const visibilityControl=text('label','');
visibilityControl.className='cdq-schedule-filter';
const hidePlanned=document.createElement('input');
hidePlanned.type='checkbox';
hidePlanned.dataset.cdqHidePlanned='';
const hiddenSummary=text('span','');
hiddenSummary.setAttribute('aria-live','polite');
visibilityControl.append(hidePlanned,text('span','Masquer les interventions planifiées'),hiddenSummary);
field('rows').before(visibilityControl);
const visitDate=new Intl.DateTimeFormat('fr-CA',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'});
function appointmentState(agenda,id,entry,healthy){
  const jobs=agenda.clients.get(id)||[];
  const times=jobs.flatMap(job=>job.visits).sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start));
  const total=entry?.rows?.length||0;
  const ready=healthy&&agenda.confirmed&&entry?.complete&&total>0;
  const booked=jobs.filter(job=>job.visits.length);
  const missed=jobs.some(job=>job.missed);
  if(!times.length){
    const state=missed||jobs.some(job=>job.completed)?'À vérifier':jobs.length?'Bon créé · À planifier':
      agenda.role==='terrain'?'À planifier · Aucun rendez-vous visible':'À planifier';
    return {message:state,kind:missed?'review':'open',complete:false};
  }
  const first=times[0];
  const date=visitDate.format(new Date(first.date+'T12:00:00Z'));
  const tech=first.tech?' · '+first.tech:'';
  const count=booked.length===1?booked[0].count:null;
  const known=Number.isSafeInteger(count)&&count>0;
  // Multiple visits for one order must never be added together. Several
  // separate orders could refer to the same scales, so never sum them either.
  const quantity=booked.length>1?booked.length+' bons':
    known&&ready&&count<=total?count+'/'+total+' balance'+(total>1?'s':''):
    known?count+' balance'+(count>1?'s':''):'Quantité à vérifier';
  const label=ready&&known&&count<total?'Planifié en partie':'Planifié';
  const more=times.length>1?' · +'+(times.length-1)+' autre'+(times.length>2?'s':''):'';
  const history=missed?' · Visite passée à vérifier':'';
  return {message:label+' · '+date+' à '+first.start.replace(':',' h ')+tech+' · '+quantity+more+history,
    kind:missed?'review':label==='Planifié en partie'?'partial':'planned',
    complete:!!(ready&&known&&jobs.length===1&&count===total&&!missed&&!jobs[0].completed)};
}
let lastAgenda,agendaTimer;
function readSchedule(){
  try{return window.cdqTerrainHost?.deadlineSchedule?.()??null}catch{return null}
}
function paintSchedule(){
  if(!available())return;
  const agenda=lastAgenda=readSchedule(),healthy=!syncFailed&&hydrated===identity&&!scan?.initial&&!scan?.paused;
  const certified=!!agenda?.confirmed&&healthy;
  hidePlanned.disabled=!certified;
  let hidden=0;
  for(const row of field('rows').querySelectorAll(':scope > details[data-client]')){
    const id=row.dataset.client,heading=row.querySelector('summary strong');
    const badge=heading.querySelector('[data-cdq-appointment]')||text('small','');
    badge.dataset.cdqAppointment='';
    if(!badge.parentNode)heading.append(badge);
    const state=agenda?appointmentState(agenda,id,records.get(id),healthy):null;
    const pending=agenda&&!agenda.confirmed;
    badge.textContent=state?state.message+(pending?' · Horaire à confirmer':''):'Horaire indisponible';
    badge.dataset.state=state&&!pending?state.kind:'open';
    row.hidden=!!(state?.complete&&hidePlanned.checked&&!row.querySelector('details[data-plan][open]'));
    if(row.hidden)hidden++;
  }
  visibilityControl.hidden=!field('rows').querySelector('details[data-client]');
  hiddenSummary.textContent=hidden?hidden+' masquée'+(hidden>1?'s':''):'';
}
hidePlanned.addEventListener('change',paintSchedule);
function stopSchedule(){
  clearInterval(agendaTimer);agendaTimer=null;lastAgenda=null;hidePlanned.checked=false;
}
function watchSchedule(){
  stopSchedule();
  // One's existing authenticated sync remains the only remote reader.
  agendaTimer=setInterval(()=>{
    if(!available()){stopSchedule();return}
    if(!document.hidden&&readSchedule()!==lastAgenda)paintSchedule();
  },2000);
}
window.addEventListener('cdq:schedule-reset',()=>{
  lastAgenda=null;hidePlanned.checked=false;
  for(const badge of panel.querySelectorAll('[data-cdq-appointment]'))badge.remove();
  for(const row of field('rows').querySelectorAll('details[data-client][hidden]'))row.hidden=false;
  if(available())paintSchedule();
});

function render(){
 if(!available())return;
 const today=localDay();
 const scoped=companies.filter(c=>field('archives').checked||!(c.archived===true||c.archive===true));
 const term=norm(field('search').value),follow=field('follow').value;
 const sorted=scoped.flatMap(c=>records.get(c.id)?.rows||[]).map(r=>({...r,due:deadlineGroup(r.prochaineDate,today),plan:r.plan||{}}))
  .filter(r=>(!follow||(r.plan.state||planStates[0])===follow)&&norm([r.client,r.city,r.region,r.site,r.lot,r.identification].join(' ')).includes(term))
  .sort((a,b)=>(a.due.date||'9999').localeCompare(b.due.date||'9999')||a.client.localeCompare(b.client,'fr')||String(a.identification||'').localeCompare(String(b.identification||''),'fr',{numeric:true}));
 const groups=new Map([...bands.map(([key])=>[key,new Map()]),['verify',new Map()]]);
 for(const row of sorted){
   const group=groups.get(row.due.group);
   if(!group.has(row.clientId))group.set(row.clientId,[]);
   group.get(row.clientId).push(row);
 }
 const toolbar=field('bands');
 if(!toolbar.childElementCount){
  for(const [key,label] of bands){
   const b=command('',()=>showBand(key));b.dataset.band=key;
   const name=text('span',label),count=text('span','');count.className='count-line';
   count.append(text('strong',''),text('small',''));b.append(name,count);toolbar.append(b);
  }
 }
 for(const b of toolbar.children){
   const n=groups.get(b.dataset.band).size;b.setAttribute('aria-pressed',String(b.dataset.band===mode));
   b.querySelector('strong').textContent=hydrated===identity ? String(n) : '—';b.querySelector('small').textContent=n>1?'compagnies':'compagnie';
 }
 field('heading').textContent=bands.find(([key])=>key===mode)?.[2]||'Dates à vérifier';
 const unknown=field('unknown'),verifyCount=groups.get('verify').size;
 unknown.hidden=!verifyCount;
 unknown.textContent='Dates à vérifier ('+verifyCount+')';
 const area=field('rows'),focus=area.contains(document.activeElement)?document.activeElement.dataset.deadlineFile:'';
 const top=panel.scrollTop,open=new Set([...area.querySelectorAll(':scope > details[open]')].map(el=>el.dataset.client));area.replaceChildren();
 if(restorePosition&&sheetReturn)for(const id of sheetReturn.groups)open.add(id);
 for(const [id,rows] of groups.get(mode)){
   const box=document.createElement('details');box.dataset.client=id;box.open=open.has(id);
   const summary=document.createElement('summary');summary.append(text('strong',rows[0].client),text('span',dueText(rows[0].due)));box.append(summary);
   const items=text('div','');items.className='equipment-list';
   for(const r of rows){
     const clean = value => typeof value === 'string' ? value.trim() : '';
     const fileTitle = [r.name, r.source].map(clean).find(Boolean);
     const identification = clean(r.identification);
     const title = !identification || identification === 'Balance'
       ? fileTitle || clean(r.type) || 'Balance'
       : [identification, clean(r.type)].filter((v, i, all) => v && all.indexOf(v) === i).join(' · ');
     const linkable=/^[\w-]{8,200}$/.test(r.fileId||'');
     const item=linkable?command('',async()=>{
       const intent=++sourceIntent,stamp=generation,account=identity,session=window.cdqAppSessionV2661?.id,current=()=>intent===sourceIntent&&session===window.cdqAppSessionV2661?.id&&stamp===generation&&account===identity&&available()&&hasClient(id);
       if(!current()||item.disabled)return;item.disabled=true;
       try{
         const opened=await window.cdqDeadlineSource(id,r.fileId,current,r.sourceKind,()=>rememberSheet(id,r.fileId));
         if(opened&&opened!=='sheet'&&current())close();
       }catch{if(current()){forgetSheet();field('notice').textContent='Ouverture du certificat impossible.';}}
       finally{item.disabled=false;}
     }):text('div','');
     if(linkable)item.dataset.deadlineFile=r.fileId;
     item.className='equipment-row';item.append(text('span',title),text('time',dueText(r.due)));items.append(item);
     if(field('management').checked)planning(r,items);
   }
   box.append(items);area.append(box);
 }
 if(!area.childElementCount && hydrated===identity && !scan?.initial)area.append(text('p','Aucune compagnie dans cette période.'));
 const represented = scoped.filter(company => records.get(company.id)?.rows.length > 0).length;
 const coverage = represented + ' dossier' + (represented === 1 ? '' : 's') + ' avec documents sur ' + scoped.length;
 const progress = scan?.paused ? 'Indexation en pause. Reprise automatique.' :
   scan?.initial ? 'Préparation de l’index en arrière-plan…' : '';
 field('coverage').textContent = hydrated===identity ? [coverage,progress].filter(Boolean).join(' · ') :
   syncFailed ? 'Compteurs indisponibles' : 'Chargement de l’index…';
 if(focus){const item=[...area.querySelectorAll('[data-deadline-file]')].find(b=>b.dataset.deadlineFile===focus);item?.focus({preventScroll:true});}
 paintSchedule();panel.scrollTop=top;positionSheet();
}

function scheduleRender(){
 if(editing3011()){deferredPaint3011=true;return;}
 if(!paint)paint=requestAnimationFrame(()=>{
   paint=0;deferredPaint3011=editing3011();
   if(!deferredPaint3011)render();
 });
}
panel.addEventListener('toggle',()=>{if(deferredPaint3011&&!editing3011())scheduleRender();},true);
async function refresh(){
 if(loading){dirty3011=true;return;}
 const session=window.cdqDeadlineSession?.();if(!session||session.owner!==identity){reset();return;}
 const account=identity,ticket=++syncToken;
 const active=()=>ticket===syncToken&&available()&&identity===account&&window.cdqDeadlineSession?.()?.sessionId===session.sessionId;
 dirty3011=false;clearTimeout(refreshTimer3011);refreshTimer3011=0;loading=true;
 let repaint=true;
 try{
   let previous=records;
   if(hydrated!==account){
     let cached=[];try{cached=await loadCache(account);}catch{}
     if(!active())return;
     previous=new Map(cached.filter(c=>Number.isSafeInteger(c.revision)&&Array.isArray(c.rows)).map(c=>[c.id,c]));
   }
   const known=Object.fromEntries([...previous].map(([id,entry])=>[id,entry.revision]));
   const result=await calibrationRpc('cdqLireIndexEcheancesV2',known);
   if(!active())return;
   if(result?.protocol!==2939||result.ok===false||result.partial||result.truncated||result.nextPageToken||
      !Array.isArray(result.ids)||!Array.isArray(result.changes))throw Error('Index partagé invalide');
   const latest=window.cdqDeadlineSession().clients;
   if(result.ids.length&&!latest.length)throw Error('Répertoire des compagnies en préparation');
   const authorized=new Set(result.ids),directory=new Map(latest.filter(c=>authorized.has(c.id)).map(c=>[c.id,c]));
   const removed=[...previous.keys()].filter(id=>!directory.has(id)),updated=[],seen=new Set();
   const next=new Map([...previous].filter(([id])=>directory.has(id)));
   for(const change of result.changes){
     if(!authorized.has(change.clientId)||seen.has(change.clientId)||!Number.isSafeInteger(change.revision)||change.revision<0||change.revision<(previous.get(change.clientId)?.revision??0))throw Error('Révision invalide');
     seen.add(change.clientId);
     const company=directory.get(change.clientId);if(!company)continue;
     const entry={id:company.id,revision:change.revision,complete:change.baselineComplete===true,rows:indexedRows(company,change)};
     next.set(company.id,entry);updated.push(entry);
   }
   if([...directory.keys()].some(id=>!next.has(id)))throw Error('Index partagé incomplet');
   // Leave the DOM and edits alone when a heartbeat contains no change.
   const unchanged=!syncFailed&&hydrated===account&&!updated.length&&!removed.length&&companies.length===directory.size&&
     !!scan?.initial===!!result.scan?.initial&&!!scan?.paused===!!result.scan?.paused&&
     companies.every(c=>{const d=directory.get(c.id);return d&&['nom','ville','region','archive','archived'].every(k=>d[k]===c[k]);});
   if(unchanged){scan=result.scan||null;repaint=false;return;}
   // Directory labels can change independently of an equipment revision.
   for(const [id,entry] of next){const c=directory.get(id);entry.rows=entry.rows.map(r=>({...r,client:c.nom,city:c.ville||'',region:c.region||''}));}
   companies=[...directory.values()];records.clear();for(const [id,entry] of next)records.set(id,entry);
   scan=result.scan||null;syncFailed=false;hydrated=account;field('notice').textContent='';
   try{await saveCache(account,updated,removed);}catch{/* The shared server snapshot remains available. */}
 }catch(error){
   if(!active())return;
   syncFailed=true;
   const msg=String(error.code||'')+' '+String(error.message||'');
   if(/SESSION|FORBIDDEN|DENIED|NOT_AUTHORIZED|SCOPE|CONSENT/.test(msg)){records.clear();hydrated='';scan=null;}
   field('notice').textContent='Actualisation non confirmée. Elle reprendra automatiquement.';
 }finally{
   if(ticket===syncToken){
     loading=false;
     if(!active())reset();
     else{
       if(repaint){if(!hydrated)render();else scheduleRender();}
       if(dirty3011)queueRefresh3011();
     }
   }
 }
}
async function open(saved=null){if(panel.open)return;const next=owner();if(next!==identity)reset();if(!next){button.title='Ouvrez une session CDQ pour voir les échéances';return;}
 // Leave the active workspace (including Opportunités) before showing the calendar.
 window.cdqWorkspaceV2638?.navigate('');
 const openedAt=generation;identity=next;mode=saved?.band||'red';
 if(saved){
   sheetReturn=saved;restorePosition=true;
   try{sessionStorage.setItem(sheetReturnKey,JSON.stringify(saved));}catch{}
   for(const k of ['search','follow'])field(k).value=saved[k]||'';
   for(const k of ['archives','management'])field(k).checked=saved[k]===true;
 }
 field('rows').replaceChildren();fitPage();panel.show();watchSchedule();button.setAttribute('aria-expanded','true');field('notice').textContent='';render();await window.cdqClientsReadyV2658;if(openedAt!==generation||!available())return;refresh();
 let day=localDay();function tick(){if(!available())return;const now=localDay();if(now!==day){day=now;scheduleRender();}if(!document.hidden&&!loading&&!panel.querySelector('details[data-plan][open]'))refresh();timer=setTimeout(tick,60000);}timer=setTimeout(tick,60000);
}
function fitPage(){
 const bar=nav.getBoundingClientRect(),banner=document.querySelector('#appHeader')?.getBoundingClientRect();
 const side=document.documentElement.classList.contains('cdq-desktop-v2676') || (bar.height>bar.width && bar.height>innerHeight/2);
 panel.style.setProperty('--deadline-left',(side?Math.max(0,bar.right):0)+'px');
 if(banner?.height)panel.style.setProperty('--deadline-top',Math.max(0,banner.bottom)+'px');
 panel.style.setProperty('--deadline-bottom',(side?0:Math.max(0,innerHeight-bar.top))+'px');
}
window.addEventListener('resize',()=>{if(panel.open)fitPage();});
field('unknown').onclick=()=>showBand('verify');

window.addEventListener('keydown',e=>{if(e.key==='Escape'&&panel.open){e.preventDefault();close();button.focus();}});
let requested=false;
function resumeOpening(){
 if(requested&&owner()){requested=false;open();}
}
function calendarRoot(){
 if(!available()||editing3011()||document.getElementById('cdqOfflineSheetViewerV2863'))return;
 forgetSheet();
 mode='red';
 for(const key of ['search','follow'])field(key).value='';
 for(const key of ['archives','management'])field(key).checked=false;
 field('rows').replaceChildren();panel.scrollTop=0;
 render();
}
button.addEventListener('click',()=>{
 if(panel.open){requested=false;calendarRoot();return;}
 requested=true;
 if(!owner())button.title='Échéance en attente de la connexion CDQ';
 resumeOpening();
});
for(const event of ['cdq:access-ready','cdq:drive-ready-v2632'])window.addEventListener(event,resumeOpening);
document.addEventListener('pointerdown',e=>{
 const item=e.target.closest?.('.bottom-nav-item,#cdqPcSettingsNavV2871');
 if(item&&item!==button)requested=false;
},true);
window.addEventListener('cdq:drive-cleared-v2632',()=>{requested=false;});
window.addEventListener('cdq:access-state-v2527',e=>{
 if(e.detail==='ready')resumeOpening();
 else if(!['pending','checking'].includes(e.detail))requested=false;
});
// Keyboard navigation and touch both close the panel through its owner.
document.addEventListener('click',e=>{
 const tab=e.target.closest?.('.bottom-nav-item,#cdqPcSettingsNavV2871');
 if(tab&&tab!==button){requested=false;if(panel.open)close();else forgetSheet();}
},true);
field('close').onclick=close;panel.addEventListener('cancel',close);
for(const key of ['search','follow','archives','management'])field(key).addEventListener('input',render);
for(const type of ['cdq:pdf-save-retired-v2707','cdq:report-data-saved-v2754','cdq:report-pdf-confirmed-v2754','cdq:report-deleted-v2754','cdq:deleted','cdq:moved','cdq:copied','cdq:renamed','cdq:deadline-focus-confirmed']){
 window.addEventListener(type,event=>{if(event.detail?.clientId&&(!event.detail.owner||event.detail.owner===identity))queueRefresh3011();});
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)queueRefresh3011();});
window.addEventListener('online',queueRefresh3011);
window.addEventListener('cdq:drive-cleared-v2632',reset);window.addEventListener('cdq:access-state-v2527',event=>{if(event.detail!=='ready')reset(['pending','checking'].includes(event.detail));});

for(const event of ['pageshow','focus','cdq:access-ready','cdq:drive-ready-v2632','cdq:deadline-sheet-closed'])window.addEventListener(event,resumeSheet);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)resumeSheet();});
for(const e of ['wheel','pointerdown'])panel.addEventListener(e,()=>{sourceIntent++;if(sheetReturn)forgetSheet();},{capture:true,passive:true});
panel.addEventListener('keydown',e=>{if(e.key!=='Escape'){sourceIntent++;if(sheetReturn)forgetSheet();}},true);
void Promise.resolve(window.cdqClientsReadyV2658).then(resumeSheet,()=>{});

const workspace=window.cdqWorkspaceV2638;
if(workspace){const previous=workspace.back;workspace.back=function(...args){
 if(panel.open){const local=document.getElementById('cdqOfflineSheetViewerV2863');if(local){local.querySelector('[aria-label="Fermer le document hors ligne"]')?.click();return true;}}
 if(panel.open){close();return true;}return previous.apply(this,args);};}
