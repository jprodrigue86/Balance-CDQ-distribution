import {indexedRows,localDay,periodGroups,pageOfClients,contactNumber} from './deadline-model.mjs';
import {reportDate} from './dates-echeance.mjs';
import {selectedSite} from './creation-contact.mjs';
import {calibrationRpc} from './calibration-feedback-v2566.mjs';
import './deadline-focus-2992.mjs';

const nav=document.querySelector('.bottom-nav');
const button=nav?.querySelector('[data-open-deadlines]');
const panel=document.querySelector('#deadline-panel');
const field=name=>panel.querySelector('[data-field="'+name+'"]');
// Relevé 2026-12-24 (E) : le slogan « La qualité, un souci partagé » ferme
// aussi le panneau Échéances, au bout du défilement — clone du pied de
// l'accueil du sélecteur (même œuvre, styles du document hôte).
{const src=document.querySelector('.brand-footer');if(src){const f=src.cloneNode(true);f.removeAttribute('id');panel.querySelector('.deadline-body').append(f);}}
const text=(tag,value)=>{const el=document.createElement(tag);el.textContent=value;return el;};
const command=(label,run)=>{const b=text('button',label);b.type='button';b.addEventListener('click',run);return b;};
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
const planStates=['À contacter','Contacté / à planifier','Rendez-vous fixé','Message laissé','À rappeler','En attente','Refusé'];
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
    groups:[...field('rows').querySelectorAll(':scope > details[open]')].map(d=>d.dataset.client),top:scrollView().scrollTop,sector:sector.value,hidePlanned:hidePlanned.checked};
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
  scrollView().scrollTop=sheetReturn.top;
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
function reset(preserve=false){
 close(preserve===true);scan=null;syncFailed=false;records.clear();companies=[];identity='';activeSession='';hydrated='';
 for(const key of ['rows','bands','notice','coverage'])field(key).replaceChildren();
 for(const key of ['search','follow'])field(key).value='';
 for(const key of ['archives','management'])field(key).checked=false;
 field('unknown').textContent='';field('unknown').hidden=true;
 pager.replaceChildren();headCount.textContent='';hiddenSummary.textContent='';resetControls();
}
function available(){
 const session=window.cdqDeadlineSession?.();
 return !!identity&&session?.owner===identity&&session.sessionId===activeSession&&panel.open;
}
window.addEventListener('cdq:deadline-access',()=>{
 if(!owner()||identity&&!available())reset(typeof cdqAccessState!=='undefined'&&['pending','checking'].includes(cdqAccessState));
});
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
 parent.append(details);return details;
}
const bands = [
  ['red','En retard','Échéances dépassées'],
  ['orange','1 mois ou moins','Échéances d’ici un mois'],
  ['yellow','Entre 1 et 6 mois','Échéances entre un et six mois'],
  ['green','6 mois et plus','Échéances dans six mois et plus']
];
const shortDate=new Intl.DateTimeFormat('fr-CA',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const monthDate=new Intl.DateTimeFormat('fr-CA',{month:'long',year:'numeric',timeZone:'UTC'});
function dueText(due){
 if(!due.date)return 'Date à vérifier';
 return due.partial?monthDate.format(new Date(due.date+'-01T12:00:00Z')):shortDate.format(new Date(due.date+'T12:00:00Z'));
}
let periods3103=[];
function showBand(next){
 if(mode!==next){
   periods3103.push({mode,page:currentPage,top:panel.scrollTop});
   if(periods3103.length>60)periods3103.shift();
 }
 if(mode!==next){mode=next;currentPage=0;field('rows').replaceChildren();}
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
visibilityControl.append(hidePlanned,text('span','Masquer les visites planifiées'),hiddenSummary);
const body=panel.querySelector('.deadline-body');
const scrollView=()=>body.scrollHeight>body.clientHeight+1?body:panel;
const sector=document.createElement('select'),follow=field('follow'),search=field('search');
const filters=text('div',''),advanced=text('div',''),controls=text('div','');
let currentPage=0,restoreSector='',activeSession='';
const filterToggle=command('Filtres',()=>expandFilters(!controls.classList.contains('expanded')));
function expandFilters(show){
 controls.classList.toggle('expanded',show);
 filterToggle.setAttribute('aria-expanded',String(show));
}
function symbol(path){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
 const line=document.createElementNS(svg.namespaceURI,'path');
 line.setAttribute('d',path);svg.append(line);return svg;
}
filterToggle.className='due-filter-toggle';
filterToggle.prepend(symbol('M3 6h4m4 0h10M3 12h11m4 0h3M3 18h5m4 0h9M8 4v4m8 2v4m-6 2v4'));
expandFilters(false);
controls.className='due-tools';filters.className='due-filters';advanced.className='due-extra';
sector.dataset.field='sector';sector.setAttribute('aria-label','Ville ou secteur');
follow.setAttribute('aria-label','Suivi');follow.options[0].textContent='Tous les suivis';
for(const state of planStates.slice(3))follow.add(new Option(state,state));
search.placeholder='Client, ville ou balance…';search.setAttribute('aria-label','Rechercher un client, une ville ou une balance');
filters.append(sector,follow,visibilityControl);
advanced.append(field('archives').parentElement,field('management').parentElement);
controls.append(search,filters,filterToggle,advanced);
panel.querySelector('.deadline-tools').replaceWith(controls);
field('bands').after(controls);
const columns=text('div',''),pager=text('div',''),caption=text('div',''),headCount=text('span','');
columns.className='due-columns';pager.className='due-pager';caption.className='due-caption';
for(const name of ['Compagnie','Balances','Échéance ↑','Suivi','Contact','Actions'])columns.append(text('span',name));
columns.setAttribute('aria-hidden','true');
field('rows').before(field('notice'),caption,columns);
caption.append(field('heading'),headCount,field('unknown'));
field('rows').after(pager);
caption.insertBefore(field('coverage'),field('unknown'));
function resetControls(){
 currentPage=0;restoreSector='';sector.replaceChildren();hidePlanned.checked=false;
 expandFilters(false);scrollView().scrollTop=0;body.scrollTop=0;
}
panel.addEventListener('cdq:deadline-root',resetControls);
function filterChange(){currentPage=0;render();}
function updateSectors(scoped){
 const active=restoreSector||sector.value;
 const choices=[...new Set(scoped.map(c=>(c.ville||c.region||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'fr'));
 if(choices.length!==sector.options.length-1||choices.some((name,i)=>sector.options[i+1].value!==name)){
   sector.replaceChildren(new Option('Tous les secteurs',''));
   for(const name of choices)sector.add(new Option(name,name));
 }
 sector.value=choices.includes(active)?active:'';
 if(hydrated===identity)restoreSector='';
 const extra=field('archives').checked||field('management').checked;
 const narrowed=!!(sector.value||follow.value||hidePlanned.checked||extra);
 filterToggle.lastChild.textContent=narrowed?'Filtres •':'Filtres';
}
function pagination(total,{page,pages,start,items}){
 currentPage=page;pager.replaceChildren();
 headCount.textContent=total+' compagnie'+(total>1?'s':'');
 if(!total)return;
 pager.append(text('span',(start+1)+' à '+(start+items.length)+' sur '+headCount.textContent));
 if(pages<2)return;
 function add(label,index,name){
   const jump=command(label,()=>{
     currentPage=index;render();scrollView().scrollTop=0;
     pager.querySelector('[aria-current]')?.focus({preventScroll:true});
   });
   jump.setAttribute('aria-label',name);jump.disabled=index<0||index>=pages;
   if(index===page)jump.setAttribute('aria-current','page');
   pager.append(jump);
 }
 add('‹',page-1,'Page précédente');
 const first=Math.max(0,Math.min(page-1,pages-3));
 for(let i=first;i<Math.min(first+3,pages);i++)add(String(i+1),i,'Page '+(i+1)+' sur '+pages);
 add('›',page+1,'Page suivante');
}
function balanceLabel(count){
 if(mode==='verify')return count+' date'+(count>1?'s':'')+' à vérifier';
 return count+(count>1?' balances dues':' balance due');
}
async function phoneFor(target,id,contact){
 const stamp=generation;
 target.textContent='Lecture des coordonnées…';
 let phone=contact?.phone,site=contact?.site;
 if(!contactNumber(phone)){
   try{
     const card=selectedSite(await calibrationRpc('cdqLireCoordonneesClientV2866',id),id);
     phone=card.values.client_telephone;site=card.values.client_ville;
   }catch{phone='';}
 }
 if(!target.isConnected||stamp!==generation||!available()||!hasClient(id))return;
 const digits=contactNumber(phone);
 target.textContent=[contact?.contact,site].filter(Boolean).join(' · ');
 if(!digits){target.append(text('span','Aucun numéro confirmé pour ce dossier.'));return;}
 const link=text('a',phone);link.href='tel:'+digits;target.append(link);
}
function planFor(target,id,count,agenda){
 if(!agenda?.confirmed||agenda.role!=='bureau'||!window.cdqDeadlineSession?.()?.canWrite||!window.cdqTerrainHost?.planDeadline){
   target.textContent='Ouvrez une session Bureau synchronisée pour planifier une visite.';return;
 }
 const orders=agenda.clients.get(id)||[];
 const message=text('span','');message.setAttribute('role','status');
 function choice(name,orderId){
   const action=command(name,async()=>{
     if(!available()||!hasClient(id)||!action.isConnected||action.disabled)return;
     if(editing3011()){message.textContent='Terminez le suivi en cours avant de planifier.';return;}
     action.disabled=true;
     let opened=false;
     try{
       opened=await window.cdqTerrainHost.planDeadline(id,count,orderId,()=>{
         if(!available()||!action.isConnected||!hasClient(id))return false;
         close();return true;
       });
     }catch{/* La navigation peut être refusée si un autre formulaire est actif. */}
     if(!opened)message.textContent='Horaire indisponible. Vérifiez la connexion Bureau et les formulaires en cours.';
     action.disabled=false;
   });
   target.append(action);
 }
 for(const order of orders)choice('Rendez-vous · '+order.number,order.id);
 choice('Nouveau bon · '+count+' balance'+(count>1?'s':''),'');
 target.append(message);
}
function clientHeading(box,id,rows,agenda,healthy,visit){
 const initiallyOpen=box.open;
 // Garder la ligne du client à l'écran quand on déplie le bas de la page.
 function revealList(){
   const view=scrollView(),frame=view.getBoundingClientRect(),bounds=box.getBoundingClientRect();
   const head=view===panel?panel.querySelector('.deadline-head').getBoundingClientRect().height:0;
   const space=bounds.top-frame.top-head-6;
   if(space>0&&bounds.bottom>frame.bottom)view.scrollTop+=Math.min(space,bounds.bottom-frame.bottom+8);
 }
 const row=rows[0],count=rows.length,entry=records.get(id);
 const summary=text('summary',''),name=text('strong',row.client);
 const city=text('small',row.city||row.region||''),contact=agenda?.contacts?.get(id);
 name.className='due-company';city.className='due-city';
 const quantity=command(String(count),event=>{
   event.preventDefault();event.stopPropagation();box.open=!box.open;
 });
 quantity.dataset.dueCount=String(count);
 quantity.setAttribute('aria-label',balanceLabel(count)+' · '+row.client);
 quantity.append(text('span',balanceLabel(count).slice(String(count).length)));
 quantity.append(symbol('m6 9 6 6 6-6'));
 const date=text('time',dueText(row.due));date.title='Première échéance de cette période';
 const states=new Set(rows.map(r=>r.plan.state||planStates[0]));
 const state=states.size===1?[...states][0]:'Suivis variés';
 const badge=text('span',state);badge.className='due-status';badge.dataset.follow=String(planStates.indexOf(state));
 const person=text('span',contact?.contact||contact?.phone||'—');person.className='due-contact';
 const actions=text('span',''),drawer=text('div','');
 actions.className='due-actions';drawer.className='due-drawer';drawer.setAttribute('aria-live','polite');
 function reveal(kind,run){
   if(!available()||!hasClient(id))return;
   const same=box.open&&drawer.dataset.kind===kind;
   drawer.replaceChildren();drawer.dataset.kind=same?'':kind;box.open=true;
   if(!same){const target=text('div','');drawer.append(target);run(target);}
 }
 const call=command('Appeler',e=>{e.preventDefault();reveal('call',target=>phoneFor(target,id,contact));});
 call.dataset.call='';call.prepend(symbol('M4 3h4l2 5-3 2q2 5 7 7l2-3 5 2v4q0 2-3 1C10 20 4 14 3 6q0-3 1-3Z'));
 const plan=command('Planifier',e=>{e.preventDefault();reveal('plan',target=>planFor(target,id,count,agenda));});
 plan.dataset.planClient='';plan.prepend(symbol('M20 11V5H3v15h9M7 3v4m9-4v4M3 10h17m-2 4v8m-4-4h8'));
 actions.append(call,plan);summary.append(name,city,quantity,date,badge,person,actions);
 // Une réparation seule ne réserve aucune visite d’étalonnage.
 if(visit&&(agenda.clients.get(id)?.length||state===planStates[0])){
   const info=text('small',visit.message+(agenda.confirmed?'':' · Horaire à confirmer'));
   info.dataset.cdqAppointment='';info.dataset.state=visit.kind;
   if(agenda.clients.get(id)?.length)summary.append(info);
   else city.append(info);
 }
 const note=text('div','');
 note.append(text('strong',balanceLabel(count)+(healthy&&entry.complete?' sur '+entry.rows.length:' · Index partiel')));
 if(!field('management').checked){
   const manage=command('Suivi par balance',()=>{
     if(!available()||!hasClient(id))return;
     manage.remove();
     const list=box.querySelector('.equipment-list');
     for(const [i,item] of [...list.querySelectorAll('.equipment-row')].entries()){
       const plan=planning(rows[i],list);
       item.after(plan);
     }
   });
   note.append(manage);
 }
 note.className='due-note';
 const update=()=>{
   quantity.setAttribute('aria-expanded',String(box.open));
   if(!box.open){drawer.replaceChildren();drawer.dataset.kind='';}
 };
 let restoring=initiallyOpen;
 box.addEventListener('toggle',()=>{
   update();
   if(!restoring&&box.open&&box.isConnected)revealList();
   restoring=false;
 });
 update();box.append(summary,drawer,note);
}

const visitDate=new Intl.DateTimeFormat('fr-CA',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'});
// L'horaire donne le nombre de balances du bon, sans dire quelle visite
// couvre chaque balance. Comparer les dates de la période affichée seulement.
function appointmentTiming3065(times,rows){
  let late=false,uncertain=!rows?.length;
  for(const row of rows||[]){
    const due=row.due?.date||reportDate(row.prochaineDate);
    if(!due){uncertain=true;continue;}
    const partial=due.length===7;
    const first=times[0].date.slice(0,due.length),last=times.at(-1).date.slice(0,due.length);
    if(first>due)late=true;
    else if(last>due||partial&&last===due)uncertain=true;
  }
  if(late)return 'Visite après échéance';
  if(uncertain)return 'Couverture de l’échéance à vérifier';
  return '';
}
function appointmentState(agenda,id,entry,healthy,rows=entry?.rows){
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
  if(times.some(t=>!t.date||reportDate(t.date,false)!==t.date))
    return {message:'Date de visite à vérifier',kind:'review',complete:false};
  const timing=appointmentTiming3065(times,rows);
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
  return {message:(timing?timing+' · ':'')+label+' · '+date+' à '+first.start.replace(':',' h ')+tech+' · '+quantity+more+history,
    kind:missed||timing?'review':label==='Planifié en partie'?'partial':'planned',
    complete:!!(ready&&known&&jobs.length===1&&count===total&&!timing&&!missed&&!jobs[0].completed)};
}
let lastAgenda,agendaTimer;
function readSchedule(){
  try{return window.cdqTerrainHost?.deadlineSchedule?.()??null}catch{return null}
}
function paintSchedule(){if(available())scheduleRender();}
hidePlanned.addEventListener('change',filterChange);
function stopSchedule(){
  clearInterval(agendaTimer);agendaTimer=null;lastAgenda=null;hidePlanned.checked=false;
}
function watchSchedule(){
  stopSchedule();
  // One's existing authenticated sync remains the only remote reader.
  agendaTimer=setInterval(()=>{
    if(!available()){if(panel.open)reset();else stopSchedule();return}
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
 updateSectors(scoped);
 const groups=periodGroups(scoped,records,today,{term:search.value,follow:follow.value,sector:sector.value});
 const agenda=lastAgenda=readSchedule();
 const healthy=!syncFailed&&hydrated===identity&&!scan?.initial&&!scan?.paused;
 hidePlanned.disabled=!agenda?.confirmed||!healthy;
 visibilityControl.title=hidePlanned.disabled?'Horaire ou index non confirmé':'';
 const toolbar=field('bands');
 if(!toolbar.childElementCount){
  for(const [key,label] of bands){
   const b=command('',()=>showBand(key));b.dataset.band=key;
   // A due period is semantic even when all structural frames share a personal color.
   b.style.setProperty('border-color','var(--band)','important');
   const name=text('span',label),count=text('span','');count.className='count-line';
   count.append(text('strong',''),text('small',''));b.append(name,count);toolbar.append(b);
  }
 }
 for(const b of toolbar.children){
   const n=groups.get(b.dataset.band).size;b.setAttribute('aria-pressed',String(b.dataset.band===mode));
   b.querySelector('strong').textContent=hydrated===identity ? String(n) : '—';b.querySelector('small').textContent=n>1?'compagnies':'compagnie';
 }
 field('heading').textContent=bands.find(([key])=>key===mode)?.[2]||'Dates à vérifier';
 panel.dataset.period=mode;
 const unknown=field('unknown'),verifyCount=groups.get('verify').size;
 unknown.hidden=!verifyCount&&mode!=='verify';
 unknown.setAttribute('aria-pressed',String(mode==='verify'));
 unknown.textContent='Dates à vérifier ('+verifyCount+')';
 const area=field('rows'),focus=area.contains(document.activeElement)?document.activeElement.dataset.deadlineFile:'';
 const view=scrollView(),top=view.scrollTop,open=new Set([...area.querySelectorAll(':scope > details[open]')].map(el=>el.dataset.client));area.replaceChildren();
 if(restorePosition&&sheetReturn)for(const id of sheetReturn.groups)open.add(id);
 const visits=new Map();
 const entries=[...groups.get(mode)].filter(([id,rows])=>{
   const visit=agenda&&appointmentState(agenda,id,records.get(id),healthy,rows);
   visits.set(id,visit);
   return !(hidePlanned.checked&&visit?.complete);
 });
 const hidden=groups.get(mode).size-entries.length;
 hiddenSummary.textContent=hidden?hidden+' masquée'+(hidden>1?'s':''):'';
 const page=pageOfClients(entries,currentPage,restorePosition&&sheetReturn?.clientId);
 pagination(entries.length,page);
 columns.hidden=!page.items.length;
 for(const [id,rows] of page.items){
   const box=document.createElement('details');box.dataset.client=id;box.open=open.has(id);
   clientHeading(box,id,rows,agenda,healthy,visits.get(id));
   const mixed=rows.some(r=>(r.plan.state||planStates[0])!==(rows[0].plan.state||planStates[0]));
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
     item.className='equipment-row';const description=text('span',title);
     const location=[r.site,r.lot].filter(Boolean).join(' · ');
     const status=mixed?r.plan.state||planStates[0]:'';
     if(location||status)description.append(text('small',[location,status].filter(Boolean).join(' · ')));
     item.append(description,text('time',dueText(r.due)));items.append(item);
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
 view.scrollTop=top;positionSheet();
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
async function open(saved=null,resume=null){if(panel.open)return;const next=owner();if(next!==identity)reset();if(!next){button.title='Ouvrez une session CDQ pour voir les échéances';return;}
 // The non-modal calendar must not leave a previous page in front of it.
 // Keep the selected company and the controls of the previous page intact.
 const space=window.cdqWorkspaceV2638;
 if(document.documentElement.classList.contains('cdq-workspace-reader-open')){
   if(!saved)space?.navigate('deadlines',{userInitiated:true});
   return;
 }
 if(!saved&&!resume)window.cdqReturn3103?.toCalendar();
 if(space?.active())space.navigate('');
 periods3103=resume?.periods||[];
 const openedAt=generation;identity=next;activeSession=window.cdqDeadlineSession().sessionId;currentPage=resume?.page||0;mode=resume?.mode||saved?.band||'red';
 if(saved){
   sheetReturn=saved;restorePosition=true;restoreSector=saved.sector||'';
   try{sessionStorage.setItem(sheetReturnKey,JSON.stringify(saved));}catch{}
   for(const k of ['search','follow'])field(k).value=saved[k]||'';
   for(const k of ['archives','management'])field(k).checked=saved[k]===true;
 }
 field('rows').replaceChildren();fitPage();panel.show();watchSchedule();hidePlanned.checked=(resume||saved)?.hidePlanned===true;button.setAttribute('aria-expanded','true');field('notice').textContent='';render();if(resume)panel.scrollTop=resume.top;await window.cdqClientsReadyV2658;if(openedAt!==generation||!available())return;refresh();
 let day=localDay();function tick(){if(!available())return;const now=localDay();if(now!==day){day=now;scheduleRender();}if(!document.hidden&&!loading&&!panel.querySelector('details[data-plan][open]'))refresh();timer=setTimeout(tick,15000);}timer=setTimeout(tick,15000);
}
function fitPage(){
 const bar=nav.getBoundingClientRect(),banner=document.querySelector('#appHeader')?.getBoundingClientRect();
 const side=bar.height>bar.width && bar.height>innerHeight/2;
 panel.style.setProperty('--deadline-left',(side?Math.max(0,bar.right):0)+'px');
 if(banner?.height)panel.style.setProperty('--deadline-top',Math.max(0,banner.bottom)+'px');
 panel.style.setProperty('--deadline-bottom',(side?0:Math.max(0,innerHeight-bar.top))+'px');
 // Le dégradé des cartes peut laisser le fond du dialogue transparent
 // pendant le chargement. Conserver le décor au-dessus d'un fond opaque.
 panel.style.setProperty('background-color','var(--cdq-bg-base-v2793,var(--cdq-page,#05070a))','important');
}
window.addEventListener('resize',()=>{if(panel.open)fitPage();});
field('unknown').onclick=()=>showBand('verify');
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&panel.open){e.preventDefault();close();button.focus();}});
function calendarRoot(){
 if(!available()||editing3011()||document.getElementById('cdqOfflineSheetViewerV2863'))return;
 forgetSheet();
 periods3103=[];mode='red';
 panel.dispatchEvent?.(new Event('cdq:deadline-root'));
 for(const key of ['search','follow'])field(key).value='';
 for(const key of ['archives','management'])field(key).checked=false;
 field('rows').replaceChildren();panel.scrollTop=0;
 render();
}
button.addEventListener('click',()=>panel.open?calendarRoot():open());
document.addEventListener('click',e=>{
 const tab=e.target.closest?.('.bottom-nav-item,#cdqPcSettingsNavV2871');
 if(tab&&tab!==button){if(panel.open)close();else forgetSheet();}
},true);
// Un autre onglet ferme le calendrier avant d'adopter la nouvelle page.
function leaveCalendar3103(){
 if(!panel.open)return;
 const state={mode,page:currentPage,periods:periods3103.slice(),top:panel.scrollTop,hidePlanned:hidePlanned.checked};
 window.cdqReturn3103?.fromCalendar(()=>open(null,state));
 close();
}
panel.addEventListener('cdq:leave-calendar',leaveCalendar3103);
field('close').onclick=close;panel.addEventListener('cancel',close);
for(const key of ['search','follow','sector','archives','management'])field(key).addEventListener('input',filterChange);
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
 if(panel.open){
  if(workspace.overlayBack?.())return true;
  const plan=panel.querySelector('details[data-plan][open]');
  if(plan){plan.open=false;return true;}
  const box=[...panel.querySelectorAll('details[data-client][open]')].filter(el=>el.getClientRects().length).at(-1);
  if(box){
   const drawer=box.querySelector('.due-drawer');
   if(drawer?.dataset.kind){drawer.replaceChildren();drawer.dataset.kind='';}
   else box.open=false;
   return true;
  }
  const prior=periods3103.pop();
  if(prior){
    mode=prior.mode;currentPage=prior.page;field('rows').replaceChildren();render();panel.scrollTop=prior.top;
    return true;
  }
  close();window.cdqReturn3103?.pop();return true;
 }
 return previous.apply(this,args);};}
