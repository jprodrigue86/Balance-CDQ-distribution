/* CDQ TEAM CALENDAR 2991 MODEL BEGIN */
(function(global){
  'use strict';
  const labels=Object.freeze({christmas:'Noël','new-year':'Jour de l’An',halloween:'Halloween',valentine:'Saint-Valentin',easter:'Pâques',quebec:'Saint-Jean-Baptiste',canada:'Fête du Canada',birthday:'Bonne fête'});
  const ids=Object.keys(labels);
  const months=Object.freeze(['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre']);
  const clock=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',calendar:'gregory',numberingSystem:'latn',year:'numeric',month:'2-digit',day:'2-digit'});
  const dayAt=(at=new Date())=>{const p=Object.fromEntries(clock.formatToParts(at).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day;};
  const date=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number(value.slice(0,4))>=1900&&Number(value.slice(0,4))<=2200&&!Number.isNaN(Date.parse(value+'T12:00:00Z'))&&new Date(value+'T12:00:00Z').toISOString().slice(0,10)===value;
  const daysInMonth=month=>/^\d{2}$/.test(month)&&+month>=1&&+month<=12?new Date(Date.UTC(2000,+month,0)).getUTCDate():31;
  const monthDay=value=>typeof value==='string'&&/^\d{2}-\d{2}$/.test(value)&&date('2000-'+value);
  const leap=year=>year%4===0&&(year%100!==0||year%400===0);
  const inYear=(value,year)=>year+'-'+(value==='02-29'&&!leap(year)?'02-28':value);
  const ordinal=(value,year)=>(Date.parse(inYear(value,year)+'T00:00:00Z')-Date.UTC(year,0,1))/86400000+1;
  const format=value=>monthDay(value)?Number(value.slice(3))+' '+months[Number(value.slice(0,2))-1].toLowerCase():'';
  function occurrence(row,day){
    if(!row||!monthDay(row.startMonthDay)||!monthDay(row.endMonthDay)||!date(day))return null;
    // Recurrence order is based on the chosen month/day, before leap fallback.
    const year=Number(day.slice(0,4)),wrap=row.startMonthDay>row.endMonthDay;
    const periods=[year-1,year,year+1].map(y=>({startDate:inYear(row.startMonthDay,y),endDate:inYear(row.endMonthDay,y+(wrap?1:0))}));
    const current=[...periods].reverse().find(p=>p.startDate<=day&&day<=p.endDate);
    return current?{...current,active:true}:{...periods.find(p=>p.startDate>day),active:false};
  }
  function collisions(value){
    // The non-leap cycle matters too: 29 February falls back to 28 February.
    for(const year of [2000,2001]){
      const occupied=new Map(),days=leap(year)?366:365;
      for(const row of value.filter(row=>row.enabled)){
        const start=ordinal(row.startMonthDay,year),end=ordinal(row.endMonthDay,year),wrap=row.startMonthDay>row.endMonthDay;
        for(let day=1;day<=days;day++)if(wrap?(day>=start||day<=end):(day>=start&&day<=end)){
          if(occupied.has(day))throw Error('Les périodes de '+labels[occupied.get(day)]+' et '+labels[row.id]+' se chevauchent.');
          occupied.set(day,row.id);
        }
      }
    }
  }
  function rows(value){
    if(!Array.isArray(value)||value.length!==ids.length)throw Error('Le calendrier reçu est incomplet.');
    const seen=new Set(),normalized=[];
    for(const item of value){
      if(!item||!Object.hasOwn(labels,item.id)||seen.has(item.id)||typeof item.enabled!=='boolean')throw Error('Le calendrier reçu contient un thème invalide.');
      seen.add(item.id);
      const start=item.startMonthDay,end=item.endMonthDay;
      if(typeof start!=='string'||typeof end!=='string'||start&&!monthDay(start)||end&&!monthDay(end))throw Error('Choisissez un mois et un jour valides pour '+labels[item.id]+'.');
      if(Boolean(start)!==Boolean(end))throw Error('Choisissez les dates de début et de fin pour '+labels[item.id]+'.');
      if(item.enabled&&(!start||!end))throw Error('Choisissez les dates de début et de fin pour '+labels[item.id]+'.');
      normalized.push({id:item.id,enabled:item.enabled,startMonthDay:start,endMonthDay:end});
    }
    collisions(normalized);
    return ids.map(id=>normalized.find(row=>row.id===id));
  }
  function receipt(value,owner){
    const email=String(owner||'').trim().toLowerCase();
    if(!email||value?.protocol!==1||value.owner!==email||value.timeZone!=='America/Toronto'||!Number.isSafeInteger(value.revision)||value.revision<0||!date(value.serverDay))throw Error('Le calendrier reçu ne correspond pas à la session courante.');
    return {protocol:1,owner:email,canManage:value.canManage===true,revision:value.revision,timeZone:'America/Toronto',themes:rows(value.themes),serverDay:value.serverDay};
  }
  function evaluate(value,owner,at=new Date()){
    const day=dayAt(at);
    if(!value||value.owner!==owner)return {day,theme:null,period:'',configured:[]};
    const configured=value.themes.filter(r=>r.enabled);
    const active=configured.map(row=>({row,period:occurrence(row,day)})).find(item=>item.period?.active);
    return {day,theme:active?.row.id||null,period:active?'team:'+active.row.id+':'+active.period.startDate+':'+active.period.endDate:'',configured:configured.map(r=>r.id),startMonthDay:active?.row.startMonthDay||'',endMonthDay:active?.row.endMonthDay||'',startDate:active?.period.startDate||'',endDate:active?.period.endDate||''};
  }
  const api=Object.freeze({labels,ids:Object.freeze(ids),months,dayAt,date,daysInMonth,monthDay,format,occurrence,rows,receipt,evaluate});
  global.cdqSeasonalTeamModel2991=api;
  if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window==='object'?window:globalThis);
/* CDQ TEAM CALENDAR 2991 MODEL END */

/* CDQ TEAM CALENDAR 2991 CLIENT BEGIN */
(() => {
  'use strict';
  if(window.cdqSeasonalTeam2991||location.pathname.endsWith('/reader-v2525.html'))return;
  const model=window.cdqSeasonalTeamModel2991;
  const normalize=v=>String(v||'').trim().toLowerCase();
  const cacheKey=owner=>'cdqSeasonalTeam:v2991:'+owner;
  let current='',data=null,verified=false,error='',timer=0,inFlight=null,generation=0,saving=false;
  let panel=null,draft=[],draftRevision=0,conflict=false;
  const dirty=new Set();
  const owner=()=>{
    try{if(typeof cdqAccessState==='undefined'||cdqAccessState!=='ready')return '';return normalize(window.cdqPersonalAppearance?.account?.());}catch{return '';}
  };
  const online=()=>navigator.onLine!==false;
  const emit=()=>window.dispatchEvent(new Event('cdq:seasonal-team'));
  const copyRows=rows=>rows.map(row=>({...row}));
  const node=(tag,text,attrs={})=>{const n=document.createElement(tag);if(text)n.textContent=text;for(const[k,v]of Object.entries(attrs))n.setAttribute(k,String(v));return n;};
  const safeError=e=>String(e?.message||e||'Le service est indisponible.').slice(0,450);
  function resetDraft(){draft=data?copyRows(data.themes):[];draftRevision=data?.revision||0;dirty.clear();conflict=false;}
  function loadCache(email){
    try{const cached=JSON.parse(localStorage.getItem(cacheKey(email))||'null');const value=model.receipt(cached,email);value.canManage=false;return value;}catch{return null;}
  }
  function saveCache(value){
    try{localStorage.setItem(cacheKey(value.owner),JSON.stringify({...value,canManage:false}));}catch{}
  }
  function changeOwner(){
    const next=owner();if(next===current)return false;
    current=next;generation++;data=next?loadCache(next):null;verified=false;error='';saving=false;
    clearTimeout(timer);timer=0;resetDraft();panel?.remove();panel=null;emit();return true;
  }
  function request(method,payload){
    return new Promise((resolve,reject)=>{
      if(typeof cdqApiRun!=='function'){reject(Error('Le service de calendrier n’est pas encore prêt.'));return;}
      const run=cdqApiRun().withSuccessHandler(resolve).withFailureHandler(reject);
      if(payload===undefined)run[method]();else run[method](payload);
    });
  }
  function received(raw,email,sequence){
    if(sequence!==generation||email!==current||email!==owner())return null;
    const value=model.receipt(raw,email);
    if(data&&value.revision<data.revision)throw Error('Le service a retourné une ancienne version du calendrier.');
    if(dirty.size&&value.revision!==draftRevision)conflict=true;
    data=value;verified=true;error='';saveCache(value);
    if(!dirty.size)resetDraft();
    else for(const row of value.themes)if(!dirty.has(row.id)){const i=draft.findIndex(d=>d.id===row.id);if(i>=0)draft[i]={...row};}
    render();emit();return value;
  }
  function poll(){
    clearTimeout(timer);timer=0;
    if(!current||document.hidden||!online())return;
    timer=setTimeout(()=>refresh(),180000);
  }
  function refresh(force=false){
    changeOwner();
    if(!current||document.hidden||!online()){render();poll();return Promise.resolve(data);}
    if(inFlight)return inFlight;
    if(saving)return Promise.resolve(data);
    const email=current,sequence=generation;
    const flight=request('obtenirCalendrierThemesV2991').then(value=>received(value,email,sequence)).catch(e=>{
      if(sequence===generation&&email===current){error=safeError(e);render();}
      return null;
    }).finally(()=>{if(inFlight===flight){inFlight=null;if(sequence===generation)poll();else void refresh(true);}});
    inFlight=flight;
    render();return inFlight;
  }
  const canManageTeam=()=>verified&&data?.canManage===true&&current===owner()&&window.cdqSeasonalEngine?.canPreview?.(current)===true;
  function edits(id,field,value){
    if(!canManageTeam())return;
    const row=draft.find(row=>row.id===id);if(!row||saving)return;
    row[field]=value;dirty.add(id);error='';render();
  }
  async function save(id){
    if(saving||!canManageTeam())return;
    if(!online()){error='Reconnectez-vous pour enregistrer le calendrier de l’équipe.';render();return;}
    if(conflict||data.revision!==draftRevision){conflict=true;render();return;}
    let rows;
    try{rows=model.rows(data.themes.map(row=>row.id===id?{...draft.find(d=>d.id===id)}:{...row}));}
    catch(e){error=safeError(e);render();return;}
    const email=current,sequence=generation;
    saving=true;clearTimeout(timer);timer=0;error='';render();
    // Wait for an already issued read before the single calendar write.
    if(inFlight)await inFlight;
    if(sequence!==generation||email!==owner()){saving=false;return;}
    if(data.revision!==draftRevision){saving=false;conflict=true;render();poll();return;}
    if(!canManageTeam()){saving=false;render();poll();return;}
    try{
      const raw=await request('enregistrerCalendrierThemesV2991',{expectedRevision:draftRevision,themes:rows});
      if(sequence!==generation||email!==owner())return;
      const value=model.receipt(raw,email);
      if(value.revision<data.revision)throw Error('Le service a retourné une ancienne version du calendrier.');
      data=value;verified=true;dirty.delete(id);draftRevision=value.revision;conflict=false;
      for(const row of value.themes)if(!dirty.has(row.id)){const i=draft.findIndex(d=>d.id===row.id);if(i>=0)draft[i]={...row};}
      saveCache(value);error='';emit();
    }catch(e){
      if(sequence===generation){error=safeError(e);if(/conflict|conflit|revision|révision|modifi[ée].*ailleurs|409/i.test(error))conflict=true;}
    }finally{
      if(sequence===generation){saving=false;render();poll();if(conflict)void refresh(true);}
    }
  }
  function dateLabel(text,id,field){
    const part=field==='startMonthDay'?'start':'end';
    const fieldset=node('fieldset'),legend=node('legend',text),wrap=node('div',null,{class:'cdq-team-date-2991'});
    const month=node('select',null,{['data-team-'+part+'-month']:id,'aria-label':'Mois de '+text.toLowerCase()+' — '+model.labels[id]});
    const day=node('select',null,{['data-team-'+part+'-day']:id,'aria-label':'Jour de '+text.toLowerCase()+' — '+model.labels[id]});
    month.append(node('option','Mois',{value:''}));day.append(node('option','Jour',{value:''}));
    model.months.forEach((name,i)=>month.append(node('option',name,{value:String(i+1).padStart(2,'0')})));
    for(let i=1;i<=31;i++)day.append(node('option',String(i),{value:String(i).padStart(2,'0')}));
    const changed=()=>{
      if(month.value&&Number(day.value)>model.daysInMonth(month.value))day.value='';
      edits(id,field,month.value||day.value?month.value+'-'+day.value:'');
    };
    month.addEventListener('change',changed);day.addEventListener('change',changed);
    wrap.append(month,day);fieldset.append(legend,wrap);return fieldset;
  }
  function createPanel(host){
    const section=node('section',null,{'data-season-team-panel':'',class:'cdq-team-calendar-2991'});
    section.append(node('h4','Calendrier de l’équipe'),node('p','Chaque année, les dates de début et de fin sont incluses, selon l’heure du Québec. Une période peut traverser le Nouvel An. Les essais personnels restent uniquement sur votre écran.'));
    section.append(node('p',null,{'data-team-overview':'',class:'cdq-team-overview-2991'}));
    const status=node('p',null,{'data-team-status':'',role:'status'});section.append(status);
    const reload=node('button','Recharger le calendrier',{type:'button','data-team-reload':''});
    reload.addEventListener('click',async()=>{
      if(saving)return;
      const value=await refresh(true);
      if(value?.owner===current){resetDraft();error='';render();}
    });section.append(reload);
    const list=node('div',null,{'data-team-list':''});
    section.append(list);host.append(section);return section;
  }
  function buildEditor(list){
    const picker=node('select',null,{'aria-label':'Thème de l’équipe'});
    const select=()=>{for(const item of list.querySelectorAll('[data-team-theme]'))item.hidden=item.dataset.teamTheme!==picker.value;};
    picker.addEventListener('change',select);list.append(picker);
    for(const id of model.ids){
      picker.append(node('option',model.labels[id],{value:id}));
      const card=node('article',null,{'data-team-theme':id});
      const title=node('h5',model.labels[id]);
      const dates=node('div',null,{class:'cdq-team-dates-2991'});dates.append(dateLabel('Début',id,'startMonthDay'),dateLabel('Fin',id,'endMonthDay'));
      const toggle=node('label',null,{class:'cdq-team-enabled-2991'}),check=node('input',null,{type:'checkbox',['data-team-enabled']:id});
      check.addEventListener('change',()=>edits(id,'enabled',check.checked));toggle.append(check,node('span','Activer pour tout le monde'));
      const submit=node('button','Enregistrer ce thème',{type:'button',['data-team-save']:id});submit.addEventListener('click',()=>save(id));
      card.append(title,dates,node('small','Le 29 février devient le 28 février les années non bissextiles.',{'data-team-leap-note':id}),toggle,node('small',null,{'data-team-row-status':id}),submit);list.append(card);
    }
    select();
  }
  function render(){
    const host=document.querySelector('[data-season-card]');
    if(!host||!current){panel?.remove();panel=null;return;}
    if(!panel?.isConnected)panel=createPanel(host);
    const overview=panel.querySelector('[data-team-overview]'),decision=model.evaluate(data,current);
    overview.textContent=decision.theme?'Pour l’équipe : '+model.labels[decision.theme]+' · chaque année du '+model.format(decision.startMonthDay)+' au '+model.format(decision.endMonthDay)+'.':data?'Aucun thème d’équipe actif aujourd’hui.':'Chargement du calendrier…';
    const manage=canManageTeam(),list=panel.querySelector('[data-team-list]');
    list.hidden=!manage;
    if(manage&&!list.firstElementChild)buildEditor(list);
    if(!manage&&list.firstElementChild)list.replaceChildren();
    const status=panel.querySelector('[data-team-status]');
    status.textContent=conflict?'Le calendrier a été modifié ailleurs. Vos changements sont conservés à l’écran. Rechargez le calendrier avant de les appliquer.':saving?'Enregistrement du calendrier…':error?error:!online()?'Hors ligne · dernière configuration disponible.':dirty.size?'Modifications à enregistrer.':manage?'Chaque thème possède ses propres dates. Les périodes actives ne peuvent pas se chevaucher.':verified?'Le calendrier est géré par les administrateurs.':'';
    const reload=panel.querySelector('[data-team-reload]');reload.hidden=!conflict&&!error;reload.disabled=saving||!online();
    for(const row of draft){
      const card=panel.querySelector('[data-team-theme="'+row.id+'"]');if(!card)continue;
      for(const [field,attr]of [['startMonthDay','start'],['endMonthDay','end']]){
        const [monthValue='',dayValue='']=row[field].split('-');
        const month=card.querySelector('[data-team-'+attr+'-month]'),day=card.querySelector('[data-team-'+attr+'-day]');
        if(month.value!==monthValue)month.value=monthValue;
        for(const option of day.options)option.disabled=!!option.value&&Number(option.value)>model.daysInMonth(monthValue);
        if(day.value!==dayValue)day.value=dayValue;
        month.disabled=day.disabled=saving||!manage;
      }
      card.querySelector('[data-team-leap-note]').hidden=!['startMonthDay','endMonthDay'].some(field=>row[field]==='02-29');
      const check=card.querySelector('[data-team-enabled]');check.checked=row.enabled;check.disabled=saving||!manage;
      const submit=card.querySelector('[data-team-save]');submit.disabled=saving||!manage||!dirty.has(row.id)||conflict||!online();
      const actual=data?.themes.find(x=>x.id===row.id),rowStatus=card.querySelector('[data-team-row-status]');
      rowStatus.textContent=dirty.has(row.id)?'Non enregistré':!actual?.enabled?'Désactivé pour l’équipe':decision.theme===row.id?'Actif pour l’équipe':'Chaque année du '+model.format(actual.startMonthDay)+' au '+model.format(actual.endMonthDay);
    }
  }
  function start(){
    const link=node('link',null,{rel:'stylesheet',href:new URL('./seasonal-team-v2991.css',document.baseURI).href});document.head.append(link);
    window.addEventListener('cdq:access-ready',()=>{changeOwner();void refresh(true);});
    window.addEventListener('cdq:access-state-v2527',()=>{changeOwner();render();poll();});
    window.addEventListener('cdq:drive-cleared-v2632',()=>{changeOwner();render();poll();});
    window.addEventListener('cdq:settings-opened',()=>{render();void refresh(true);});
    window.addEventListener('online',()=>refresh(true));
    window.addEventListener('offline',()=>{render();poll();});
    window.addEventListener('pageshow',()=>refresh(true));
    window.addEventListener('cdq:seasonal-team',render);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)poll();else void refresh(true);});
    window.addEventListener('storage',event=>{if(current&&event.key===cacheKey(current)&&!dirty.size&&!saving){const cached=loadCache(current);if(cached&&(!data||cached.revision>data.revision)){data=cached;verified=false;resetDraft();emit();render();}void refresh(true);}});
    // The existing Appearance panel is mounted lazily. Observe only its creation.
    new MutationObserver(records=>{if(records.some(r=>[...r.addedNodes].some(n=>n.nodeType===1&&(n.matches('[data-season-card]')||n.querySelector('[data-season-card]')))))render();}).observe(document.body,{subtree:true,childList:true});
    changeOwner();void refresh(true);
  }
  window.cdqSeasonalTeam2991=Object.freeze({refresh,
    evaluate:({owner:email,at=new Date()})=>model.evaluate(data,normalize(email),at),
    hasSchedule:email=>data?.owner===normalize(email)&&data.themes.some(row=>row.enabled),
    snapshot:()=>({owner:current,verified,canManage:canManageTeam(),revision:data?.revision??null,themes:data?copyRows(data.themes):[],dirty:[...dirty],conflict,saving})
  });
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
/* CDQ TEAM CALENDAR 2991 CLIENT END */

/* CDQ 29.65: one image catalogue shared by Android and PC.
 * Existing V2963 entry points remain the compatibility API used by the app.
 * This module does not modify account, navigation, file or calibration handlers. */
(function () {
  'use strict';
  const root = document.documentElement;
  function installIconDetail() {
    const ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg');
    svg.setAttribute('aria-hidden','true');
    svg.setAttribute('focusable','false');
    svg.style.cssText='position:absolute;width:0;height:0;pointer-events:none';
    const defs=document.createElementNS(ns,'defs');
    const filter=document.createElementNS(ns,'filter');
    filter.id='cdq-icon-detail-2972';
    filter.setAttribute('color-interpolation-filters','sRGB');
    const detail=document.createElementNS(ns,'feConvolveMatrix');
    detail.setAttribute('order','3');
    detail.setAttribute('kernelMatrix','0 -.085 0 -.085 1.34 -.085 0 -.085 0');
    detail.setAttribute('divisor','1');
    detail.setAttribute('preserveAlpha','true');
    detail.setAttribute('edgeMode','duplicate');
    filter.append(detail);
    defs.append(filter);
    svg.append(defs);
    document.body.append(svg);
  }
  if(document.body)installIconDetail();
  else document.addEventListener('DOMContentLoaded',installIconDetail,{once:true});
  const keys = ['home','deadline','folder','calibration','calcul','inventory','catalogue','invoices','opportunities','settings','trash','select-all','note','photo','rename','move','copy','favorite','send','protect','unlock','duplicate','offline','portal','newfolder','list','report','download','save','cancel','back','search','add','price','scanner','history','import','delete','share','diagnostic','users','zoom-in','refresh','close','pdf','essence','etiquette','annuler-lecteur','refaire-lecteur','zoom-out'];
  const allowed = new Set(keys);
  const aliases = {dossier:'folder',photos:'photo',fav:'favorite',favorites:'favorite',catalog:'catalogue',drive:'folder',root:'home',opportunityBoard:'opportunities',undo:'annuler-lecteur',redo:'refaire-lecteur',minus:'zoom-out',plus:'zoom-in',fuel:'essence',label:'etiquette'};
  const accent = '#2D68AF';
  const routes = [
    ['#deadline-panel','deadline'],['#cdqSettingsModalV2294','settings'],
    ['#cdqCatalogPageV2721','catalog'],['#cdqOpportunityBoardV2721,#cdqOpportunitiesPageV2638','opportunities'],
    ['#cdqTrashPageV2713','trash'],['#cdqCalibrationDialogV2565','calibration'],
    ['#cdqInventoryModernV2592','inventory'],['#cdqInvoicePageV2590','invoices'],
    ['#cdqReportOverlayV2578','report'],['#cdqCalculPageV2638','calcul'],['#cdqDrivePageV2638','dossier']
  ];
  const tones = new Set(['home','deadline','settings','catalog','opportunities','trash','calibration','inventory','invoices','report','calcul','dossier','favorites','drive']);
  const minorKeys = new Set(['refresh','print','minus','expand','collapse','login','logout','filter']);
  const canonical = key => aliases[key] || key;
  const currentTheme = () => root.dataset.cdqIconStyle || window.cdqIconThemesV2514?.getStyle?.() || 'current';
  const source = key => new URL('./assets/theme-blue-2965/' + key + '.webp', document.baseURI).href;
  const sourceBmw = key => new URL('./assets/theme-bmw-3045/' + key + '.webp', document.baseURI).href;

  window.cdqHdAssetV2963 = function (key, theme = 'metal-music') {
    key = canonical(key);
    if (!allowed.has(key)) return '';
    if (theme === 'metal-music') return source(key);
    if (theme === 'bmw') return sourceBmw(key);
    return '';
  };
  // Keep native icon pixels/aspect ratios; contain them in the existing square.
  window.cdqHdGeometryV2964 = function () { return [0, 0, 512]; };
  window.cdqHdArtworkV2963 = function (key, theme = 'metal-music') {
    const url = window.cdqHdAssetV2963(key, theme);
    if (!url) return '';
    return '<svg data-hd-artwork-v2963="' + canonical(key) + '" data-action-icon="' + key + '" data-commercial-icon="' + key + '" data-icon-theme="' + theme + '" data-artwork-version="2965" viewBox="0 0 512 512" aria-hidden="true" focusable="false"><image x="0" y="0" width="512" height="512" preserveAspectRatio="xMidYMid meet" href="' + url + '"/></svg>';
  };
  window.cdqCloseToneV2963 = function (node) {
    for (const [selector, key] of routes) if (node?.closest?.(selector)) return key;
    const active = root.dataset.cdqWorkspace || 'home';
    return active === 'opportunityBoard' ? 'opportunities' : tones.has(active) ? active : 'home';
  };
  window.cdqCloseArtworkV2963 = function (tone = 'home') {
    if (!tones.has(tone)) tone = 'home';
    return '<svg data-close-artwork-v2963="" data-close-tone-v2963="' + tone + '" data-action-icon="finish" data-icon-theme="metal-music" data-artwork-version="2965" viewBox="0 0 512 512" aria-hidden="true" focusable="false"><image width="512" height="512" preserveAspectRatio="xMidYMid meet" href="' + (currentTheme() === 'bmw' ? sourceBmw('close') : source('close')) + '"/></svg>';
  };
  window.cdqThemeBlueV2965 = Object.freeze({
    keys: Object.freeze(keys.slice()),
    accent: (fallback, theme = currentTheme()) => theme === 'metal-music' ? accent : fallback,
    decorateSettingsTitle: decorateSettingsTitle,
    minor: function (key, glyph, theme) {
      // The check glyph remains owned by the existing semantic status renderer.
      if (theme !== 'metal-music' || !minorKeys.has(key) || !glyph) return '';
      const fill = ['minus','filter'].includes(key) ? '#142B48' : 'none';
      return '<svg data-cdq-minor-v2965="' + key + '" data-action-icon="' + key + '" data-icon-theme="metal-music" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><g fill="' + fill + '" stroke="' + accent + '" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">' + glyph + '</g></svg>';
    }
  });

  function decorateSettingsTitle(title) {
    if (!title) return;
    // The shared menu header now owns the separate 44 px icon column.
    if (title.closest('.cdq-settings-head-v2967')) {
      title.querySelector(':scope > .cdq-settings-heading-art-v2965')?.remove();
      return;
    }
    const theme = currentTheme();
    let art = title.querySelector(':scope > .cdq-settings-heading-art-v2965');
    if (theme !== 'metal-music' && theme !== 'bmw') { art?.remove(); return; }
    if (art?.querySelector('image')) return;
    if (!art) {
      art = document.createElement('span');
      art.className = 'cdq-settings-heading-art-v2965';
      art.setAttribute('aria-hidden', 'true');
      title.prepend(art);
    }
    art.innerHTML = window.cdqHdArtworkV2963('settings', theme);
  }
})();

// Missing actions join the same drawings used by file actions, including the original
// gradient/roundel/extrusion treatment of each offered family.
(() => {
  const contour = d => '<path d="'+d+'"/>';
  const detail = d => '<path class="detail" d="'+d+'"/>';
  const page = badge => contour('M12 5h25l14 14v40H12z')+detail('M37 5v15h14')+
    '<text x="31" y="43" text-anchor="middle" font-family="Arial,sans-serif" font-weight="bold" font-size="12" fill="currentColor">'+badge+'</text>';
  const shapes = {
    home:contour('M4 29 32 6l28 23-6 6-4-4v27H36V41h-9v17H13V31l-4 4z'),
    folder:contour('M5 16h21l5 7h26v31H5z')+detail('M6 30h50'),
    newfolder:contour('M4 13h20l7 7h27v34H4z')+detail('M31 29v17m-9-9h18'),
    calibration:contour('M7 29h50l-6 23H13zM17 20h30l-4 9H21z')+detail('M26 20v-6a6 6 0 0 1 12 0v6M20 42h24'),
    calcul:contour('M13 5h38v54H13z')+detail('M20 13h24v12H20zM20 34h5m8 0h4m6 0h2M20 42h5m8 0h4m6 0h2M20 50h5m8 0h4m6 0h2'),
    catalogue:contour('M5 13q13-6 27 1 14-7 27-1v40q-13-6-27 1-14-7-27-1z')+detail('M32 15v38M12 23q7-2 13 1m-13 8q7-2 13 1m14-10q6-3 13-2m-13 11q6-3 13-2'),
    invoices:contour('M13 5h38v54l-6-4-7 4-6-4-7 4-6-4-6 4z')+detail('M21 17h21m-21 8h15m-15 8h21m-12 11h11'),
    opportunities:contour('M7 53h51v3H7zM12 35h8v15h-8zM27 27h8v23h-8zM42 18h8v32h-8z')+detail('M11 28 23 17l9 4L51 6M42 7l10-1-1 10'),
    deadline:contour('M7 12h50v46H7z')+detail('M8 24h48M18 6v12M45 6v12M17 34h6m6 0h6m6 0h6m-30 10h6m6 0h6'),
    trash:contour('M16 20h32l-3 37H19zM10 13h44v6H10z')+detail('M24 12V7h16v5M26 28v22m11-22v22'),
    portal:contour('M10 7h43v50H10z')+detail('M21 50V18l21-5v38M35 33h2'),
    list:contour('M9 6h46v52H9z')+detail('m15 18 2 2 4-5m-6 16 2 2 4-5m-6 16 2 2 4-5M29 18h18m-18 13h18m-18 13h18'),
    report:contour('M12 5h26l14 15v39H12z')+detail('M37 5v16h15M21 29h23m-23 9h23m-23 10h15'),
    diagnostic:contour('M5 12h54v38H5z')+detail('M10 33h9l6-10 8 18 6-13 4 5h11M22 56h20'),
    users:contour('M6 55v-7q2-13 17-13t17 13v7zM38 36q16-2 20 13v6H45')+
      '<circle cx="23" cy="23" r="9"/><circle cx="45" cy="24" r="7"/>',
    'zoom-in':contour('M36 38l4-4 17 17-6 6z')+'<circle cx="25" cy="25" r="17"/>'+detail('M16 25h18M25 16v18'),
    'zoom-out':contour('M36 38l4-4 17 17-6 6z')+'<circle cx="25" cy="25" r="17"/>'+detail('M16 25h18'),
    gallery:contour('M5 9h54v46H5z')+'<circle cx="43" cy="22" r="5"/>'+detail('m8 48 14-19 12 13 7-7 13 14'),
    undo:contour('M30 9 7 28l23 19V35c12-1 19 4 25 15 0-18-8-28-25-28z'),
    redo:contour('m34 9 23 19-23 19V35c-12-1-19 4-25 15 0-18 8-28 25-28z'),
    previous:contour('m32 7 22 24-7 6-10-12v31H27V25L17 37l-7-6z'),
    next:contour('m32 57 22-24-7-6-10 12V8H27v31L17 27l-7 6z'),
    keyboard:contour('M4 15h56v35H4z')+detail('M11 23h3m5 0h3m5 0h3m5 0h3m5 0h3m5 0h2M12 31h4m5 0h4m5 0h4m5 0h4m5 0h4M19 42h26'),
    help:'<circle cx="32" cy="32" r="25"/>'+detail('M24 24a9 9 0 1 1 13 8c-5 3-5 5-5 9m0 5v2'),
    loading:contour('M32 5a27 27 0 1 1-20 9l5 5a20 20 0 1 0 15-7z'),error:contour('M32 5 60 56H4z')+detail('M32 21v17m0 6v3'),
    pdf:'<image href="./assets/theme-blue-2965/pdf.webp" width="64" height="64"/>',sheet:page('XLS'),doc:page('DOC'),slides:page('PPT'),file:page(''),
    share:contour('m14 33 31-18 4 6-28 15 28 12-3 7-33-15z')+'<circle cx="11" cy="33" r="7"/><circle cx="48" cy="15" r="8"/><circle cx="48" cy="49" r="8"/>'
  };
  const colors={home:'#49aaff',folder:'#e5b740',newfolder:'#e5b740',calibration:'#50ddce',calcul:'#ffa246',catalogue:'#a9c9e3',invoices:'#f6c251',opportunities:'#63d791',deadline:'#f19370',trash:'#e4696d',portal:'#9e88df',list:'#77c8dd',report:'#5f9fe8',diagnostic:'#6fcbdc',users:'#b498e2','zoom-in':'#72b6da','zoom-out':'#72b6da',gallery:'#6ec9a6',undo:'#78b7dc',redo:'#78b7dc',previous:'#78b7dc',next:'#78b7dc',keyboard:'#9eb2ca',help:'#79badc',pdf:'#e77478',sheet:'#83c991',doc:'#79a9e7',slides:'#e7ac68',file:'#adc0ce',error:'#ee765a',loading:'#70a7d3',share:'#68c7b0'};
  const aliases={dossier:'folder',drive:'folder',root:'home',catalog:'catalogue',opportunityBoard:'opportunities',favorites:'favorite',fav:'favorite',photos:'photo',camera:'photo',close:'finish',trashfile:'delete'};
  const families={'current':'Icônes actuelles','minimal':'Minimaliste','dark-pro':'Dark Pro','metal-music':'Métal CDQ','isometric':'3D isométrique','bmw':'BMW'};
  function historyMetal(key){
    if(key!=='undo'&&key!=='redo')return '';
    const transform=key==='redo'?'translate(64 0) scale(-1 1)':'';
    const vector='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="steel" x2=".32" y2="1"><stop stop-color="#e7f5ff"/><stop offset=".16" stop-color="#6592c7"/><stop offset=".43" stop-color="#163960"/><stop offset=".62" stop-color="#3774b5"/><stop offset=".84" stop-color="#092640"/><stop offset="1" stop-color="#98b7d4"/></linearGradient></defs><g transform="'+transform+'" stroke-linecap="round" stroke-linejoin="round"><path transform="translate(0 2)" d="M29 8 5 27l24 17V33c12-1 20 4 29 19-1-20-9-31-29-31z" fill="#0a1724" stroke="#547395" stroke-width="2.3"/><path d="M29 8 5 27l24 17V33c12-1 20 4 29 19-1-20-9-31-29-31z" fill="url(#steel)" stroke="#a0c6ec" stroke-width="1.6"/><path d="m10 27 16-13v10c13-1 21 3 26 12" fill="none" stroke="#c6e3ff" stroke-width="1.7"/><path d="m11 29 15 10v-9c11-2 18 1 24 7" fill="none" stroke="#16324c" stroke-width="1.8"/></g></svg>';
    return '<svg data-action-icon="'+key+'" data-icon-theme="metal-music" data-personal-history-art="'+key+'" viewBox="0 0 64 64" aria-hidden="true"><image width="64" height="64" href="data:image/svg+xml,'+encodeURIComponent(vector)+'"/></svg>';
  }
  window.cdqPersonalIcons=Object.freeze({shapes,colors,families,historyMetal,canonical:key=>aliases[key]||key});
})();

// Personal appearance is a local, account-scoped preference. Only the technician's
// Save or Use gesture commits a draft. Existing account-aware icon sync still owns
// the icon preference and the application's own modules apply palettes and decor.
(() => {
  'use strict';
  const root = document.documentElement;
  const icons = window.cdqPersonalIcons.families;
  const palettes = {metal:'Métal noir',dark:'Sombre',light:'Clair',electric:'Bleu électrique',steel:'Acier',violet:'Violet'};
  const decor = {current:'Aucun',brushed:'Métal brossé noir',smoke:'Smoke',lava:'Lava',leather:'Leather',rock:'Rock',personal:'Ma photo'};
  // The original palette ids are part of the application protocol. The richer
  // presets are local to a technician and keep that lower-level palette intact.
  const skinNames = {
    cdq:'Métal CDQ', degrade:'Dégradé CDQ', light:'Clair', cobalt:'Cobalt poli', neon:'Minuit néon',
    graphite:'Graphite', sapphire:'Saphir', edition:'CDQ Édition noire', bmw:'BMW'
  };
  const skins = {
    degrade:{base:'metal',chips:['#1058ad','#0b1c36','#000000'],page:'#000000',
      line:'#1058ad',ink:'#f5f8ff',accent:'#63c9ff',mark:'#2e98ff',
      panel:['#0b1c36','#061125','#030b19'],nav:['#041630','#000000'],
      header:['#01030a','#030c20','#01030a'],selected:['#0d3365','#061125'],
      current:['#092d58','#02050b']},
    bmw:{base:'metal',chips:['#03070d','#5cb7ff','#dfeeff'],page:'#000000',panel:'#000000',
      line:'#19314e',accent:'#5cb7ff',nav:'#000000',tile:['#08121e','#000000','#081223'],
      header:'#03070d',selected:['#081934','#000000'],current:['#071730','#000000']},
    cdq:{base:'metal', chips:['#000000','#2455ed','#ffffff'],page:'#000000',panel:'#000000',line:'#2455ed',accent:'#469bff',header:'#000000',selected:'#112451'},
    light:{base:'light',chips:['#edf4fc','#8299b6','#104895'],page:'#edf4fc',panel:'#ffffff',line:'#8299b6',ink:'#102646',accent:'#104895',nav:['#0d1e3c','#12233f'],tile:['#f7fbff','#dbe5f4','#cad9ee'],header:['#14346d','#104895','#112f6d'],selected:'#bddafd',current:['#0f60bc','#174aa5']},
    cobalt:{base:'electric',chips:['#1264ff','#83bdff','#c5daff'],page:'#020d25',panel:'#05102c',line:'#1264ff',accent:'#83bdff',nav:['#020d25','#02102d'],tile:['#032672','#02194f'],header:['#05194c','#0c45b8'],selected:'#0f3988',current:['#042b76','#06266f']},
    neon:{base:'violet',chips:['#00deff','#7553ff','#ff137c'],page:'#040312',panel:'#060320',line:'#7553ff',accent:'#00deff',mark:'#ff137c',nav:['#08061e','#0a061d'],tile:['#141339','#0c1029'],header:['#03223f','#211246','#490737'],selected:['#031a4f','#3c134a'],current:['#0d3266','#5e166d']},
    graphite:{base:'steel',chips:['#454958','#a6adbc','#e9edf0'],page:'#101115',panel:'#191a1e',line:'#696f7f',ink:'#e9edf0',accent:'#a6adbc',nav:['#191a1e','#17181c'],tile:['#3a3b3f','#292a2c'],header:['#1d1e22','#313338','#1d1e22'],selected:'#192749',current:['#37455c','#24304a']},
    sapphire:{base:'electric',chips:['#92adff','#304dff','#2422c9'],page:'#02062b',panel:'#071347',line:'#304dff',accent:'#92adff',nav:['#071347','#02062b'],tile:['#131a81','#050c50'],header:['#171695','#2422c9','#141665'],selected:['#0f1376','#0a1268'],current:['#121b84','#2024bb']},
    edition:{base:'metal',chips:['#080910','#1659d4','#e33443'],page:'#080910',panel:'#020204',line:'#1659d4',accent:'#55afff',mark:'#e33443',nav:['#020204','#020307'],tile:['#050912','#020305'],header:['#030e24','#06183e','#050d20'],selected:['#05225c','#020a1f'],current:['#062e6c','#081633']}
  };
  const inside = {fill:'Tous les rectangles',panelFill:'Panneaux et fenêtres',navFill:'Navigation',tileFill:'Raccourcis',taskFill:'Tâches',chooserFill:'Compagnie et crayon',searchFill:'Recherches',headerFill:'En-têtes',rowFill:'Lignes et dossiers',controlFill:'Commandes',readerFill:'Cadre du lecteur PDF'};
  function preset(skin){
    return {skin,colors:{},opacity:{},icons:'metal-music',palette:skins[skin].base,decor:'current'};
  }
  function keepLooks(raw){
    const out={};
    for(const k of Object.keys(skins)){
      const item=raw?.[k];
      if(item?.skin===k)out[k]=clean(item);
    }
    return out;
  }
  function saveCurrent(state){
    if(state.look.skin)state.byTheme[state.look.skin]=copy(state.look);
    else state.previous=copy(state.look);
  }
  function selectLook(state,key){
    if(key==='previous')return copy(state.previous);
    return copy(state.byTheme[key]||preset(key));
  }
  function skinOf(look){
    return skins[look.skin]||skins[({metal:'cdq',light:'light',steel:'graphite',electric:'cobalt',violet:'neon'})[look.palette]||'light'];
  }
  const opacityOf=(look,key)=>look.opacity?.[key]??look.opacity?.fill??100;
  function baseFill(s,key){
    const k=key.replace(/Fill$/,'');
    return (['header','tile','nav'].includes(k)&&s[k])||s.panel;
  }
  function surface(look,key,override,axis='180deg'){
    const stops=override||look.colors[key]||look.colors.fill||baseFill(skinOf(look),key);
    // Multiplier avant de diviser pour arrondir 50 % et 90 % comme le CSS.
    const alpha=Math.round(opacityOf(look,key)*255/100).toString(16).padStart(2,'0');
    if(look.skin==='degrade' && !override && Array.isArray(stops)){
      const colors=stops.map(v=>v+alpha);
      if(key==='headerFill')return 'radial-gradient(ellipse at 50% 100%,#062656'+alpha+',transparent 67%),linear-gradient(100deg,'+colors.join(',')+')';
      if(key==='navFill')return 'linear-gradient(180deg,'+colors.join(',')+' 70%)';
      return 'linear-gradient(124deg,'+colors[0]+','+colors[1]+' 54%,'+colors[2]+')';
    }
    return Array.isArray(stops)?'linear-gradient('+axis+','+stops.map(v=>v+alpha).join(',')+')':stops+alpha;
  }
  function tokens(look) {
    const s=skinOf(look), c=look.colors, ink=c.text||s.ink||'#ffffff';
    const values={
      page:c.background||s.page,ink,line:c.frame||s.line,accent:s.accent,mark:s.mark||s.accent,
      active:surface(look,'controlFill',Array.isArray(s.selected)?s.selected[0]:s.selected),
      'nav-ink':c.caption||c.text||(c.fill||c.navFill?ink:'#ffffff'),
      'header-ink':c.heading||c.text||(c.fill||c.headerFill?ink:'#ffffff'),
      'title-ink':c.heading||ink,
      label:c.button||ink,caption:c.caption||ink,company:c.company||ink,menu:c.menu||ink,
      hover:'color-mix(in srgb,'+(s===skins.light?'#2879dc':'#286fdd')+' 17%,transparent)',
      select:surface(look,'rowFill',s.selected,'100deg'),
      current:surface(look,'navFill',s.current||s.selected,'100deg')
    };
    for(const key of Object.keys(inside).slice(1))
      values[key.replace(/Fill$/,'')]=surface(look,key,undefined,key==='headerFill'?'100deg':'180deg');
    return values;
  }
  // Estimate contrast on the actual solid fills at the chosen transparency.
  // Keep explicit text colours intact, even when the technician is still editing.
  function weakFills(look){
    const t=tokens(look),labels={panel:'menu',nav:'nav-ink',tile:'label',task:'label',chooser:'company',
      search:'menu',header:'header-ink',row:'menu',control:'label',reader:'menu'};
    const overPage=hex=>{
      const alpha=Number.parseInt(hex.slice(7,9)||'ff',16)/255;
      return '#'+[1,3,5].map(i=>Math.round(Number.parseInt(hex.slice(i,i+2),16)*alpha+
        Number.parseInt(t.page.slice(i,i+2),16)*(1-alpha)).toString(16).padStart(2,'0')).join('');
    };
    return Object.entries(labels).filter(([k,ink])=>
      t[k].match(/#[0-9a-f]{6}(?:[0-9a-f]{2})?/gi)?.some(fill=>contrast(t[ink],overPage(fill))<4.5)
    ).map(([k])=>inside[k+'Fill']);
  }
  // A border image replaces border-color. Reuse the signed nine-slice shape
  // and keep its highlights, alpha, corner geometry and hit areas unchanged.
  const iceArt="<svg xmlns=\"http://www.w3.org/2000/svg\" xmlns:xlink=\"http://www.w3.org/1999/xlink\" width=\"168\" height=\"64\" viewBox=\"0 0 168 64\">\n  <defs>\n    <linearGradient id=\"acier\" x1=\"0\" x2=\"1\" y1=\"0\" y2=\".25\">\n      <stop stop-color=\"#4285ff\"/>\n      <stop offset=\".08\" stop-color=\"#bbf5ff\"/>\n      <stop offset=\".23\" stop-color=\"#1984ec\"/>\n      <stop offset=\".39\" stop-color=\"#64e4ff\"/>\n      <stop offset=\".58\" stop-color=\"#368eee\"/>\n      <stop offset=\".78\" stop-color=\"#bbf6ff\"/>\n      <stop offset=\".94\" stop-color=\"#2775ff\"/>\n      <stop offset=\"1\" stop-color=\"#b2ebff\"/>\n    </linearGradient>\n    <linearGradient id=\"glace\" x1=\"0\" x2=\".42\" y1=\"0\" y2=\".94\">\n      <stop stop-color=\"#edfbff\"/>\n      <stop offset=\".55\" stop-color=\"#9adaff\" stop-opacity=\".72\"/>\n      <stop offset=\"1\" stop-color=\"#71b5ff\" stop-opacity=\".05\"/>\n    </linearGradient>\n    <radialGradient id=\"reflet\" cx=\"0\" cy=\"0\" r=\"1\">\n      <stop stop-color=\"#4590ff\" stop-opacity=\".84\"/>\n      <stop offset=\".5\" stop-color=\"#73beff\" stop-opacity=\".26\"/>\n      <stop offset=\"1\" stop-color=\"#46a4ff\" stop-opacity=\"0\"/>\n    </radialGradient>\n    <path id=\"branche\" d=\"M0 0L11 6M2 1l1 2.6 1.6 1M4 2l3.4-.4 2-1M5.8 3.1l.7 3.3 1.9 1.4M7.9 4.4l3.8-.8M6.8 2l1.9 1M3.4 4L3.2 5.8M6.9 6.7v1.9\"/>\n    <g id=\"coin\">\n      <path fill=\"url(#reflet)\" d=\"M.4 16Q.4.4 16.6.4H37V15.8H.4Z\"/>\n      <path d=\"M2.1 13Q4.7 1.4 19 2.6l-4 .9 4.3 1-6.2.1L7.2 7l-1.7 5.7L5.3 9Z\" fill=\"url(#glace)\" opacity=\".88\"/>\n      <path d=\"M2 13Q4 2 16 1.7L29.6 1l-9.9.8\" fill=\"none\" stroke=\"#effdff\" stroke-width=\".83\" opacity=\".95\"/>\n      <g fill=\"none\" stroke=\"url(#glace)\" stroke-width=\".95\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n        <use xlink:href=\"#branche\" transform=\"translate(7 6) rotate(-12)\"/>\n        <use xlink:href=\"#branche\" transform=\"translate(13 3.8) rotate(16) scale(.82)\"/>\n        <use xlink:href=\"#branche\" transform=\"translate(20 1) rotate(-4) scale(1.17 .95)\"/>\n        <use xlink:href=\"#branche\" transform=\"translate(24.5 1.2) rotate(118) scale(.7)\"/>\n        <use xlink:href=\"#branche\" transform=\"translate(5 8) rotate(28) scale(.86 .68)\"/>\n        <use xlink:href=\"#branche\" transform=\"translate(29 1) rotate(8) scale(.62)\"/>\n      </g>\n      <path fill=\"#dbf6ff\" opacity=\".76\" d=\"M8 2.5l.4 2.2 2.1.2-2.1.5L8 8l-.4-2.6L5.5 5l2.1-.3Z\"/>\n    </g>\n  </defs>\n  <!-- Les quatre feuilles se terminent dans les coins fixes du découpage 16/38. -->\n  <rect x=\"1.2\" y=\"1.2\" width=\"165.6\" height=\"61.6\" rx=\"13\" fill=\"none\" stroke=\"#266fff\" stroke-width=\"2.2\" opacity=\".38\"/>\n  <rect x=\".8\" y=\".8\" width=\"166.4\" height=\"62.4\" rx=\"13\" fill=\"none\" stroke=\"url(#acier)\" stroke-width=\"1.4\"/>\n  <use xlink:href=\"#coin\"/>\n  <use xlink:href=\"#coin\" transform=\"translate(168 0) scale(-1 1)\" opacity=\".88\"/>\n  <use xlink:href=\"#coin\" transform=\"translate(0 64) scale(1 -1)\" opacity=\".64\"/>\n  <use xlink:href=\"#coin\" transform=\"translate(168 64) scale(-1 -1)\" opacity=\".78\"/>\n  <path fill=\"white\" d=\"M54 1l9-.62L73 1l-9 .54ZM90 63l7-.69 12 .69-12 .5Z\" opacity=\".87\"/>\n</svg>\n";
  function frameArt(value){
    const color=hex(value);
    if(!color)return 'url("'+new URL('./assets/cdq-hiver/cadre.svg',document.baseURI).href+'") 16 38';
    const rgb=color.slice(1).match(/../g).map(n=>parseInt(n,16));
    const highlight=w=>'#'+rgb.map(n=>Math.round(n+(255-n)*w).toString(16).padStart(2,'0')).join('');
    const svg=iceArt
      .replace(/#(?:4285ff|1984ec|368eee|2775ff|266fff|4590ff|46a4ff)/g,color)
      .replace(/#(?:64e4ff|71b5ff|73beff)/g,highlight(.24))
      .replace(/#(?:bbf5ff|bbf6ff|b2ebff|9adaff)/g,highlight(.57))
      .replace(/#(?:dbf6ff|edfbff|effdff)/g,highlight(.91));
    return 'url("data:image/svg+xml,'+encodeURIComponent(svg)+'") 16 38';
  }
  function frameRules(look,rule){
    if(!look||reader)return;
    const c={...look.colors};
    // A nine-slice border image hides border-color. Derive the ice from the
    // active gradient without recording it as a user override.
    if(look.skin==='degrade')c.frame??=skinOf(look).line;
    const winter='html:root:is([data-cdq-season=christmas],[data-cdq-pc-scene=christmas])';
    const sample='#cdqPersonalEditor .personal-preview';
    rule(sample+','+sample+' [data-frame]','border-color:var(--pp-line)!important');
    // The preview includes all authorized tabs. Scroll its miniature rail
    // rather than growing the editor or squeezing the company picker.
    rule(sample+'.desktop .pp-nav','min-height:0;max-height:clamp(236px,42vh,360px);overflow:auto;scrollbar-width:thin;scrollbar-color:var(--pp-line) transparent');
    rule(sample+':not(.desktop) .pp-nav','min-width:0;overflow-x:auto;scrollbar-width:none');
    if(!frameParts.concat('frame').some(k=>hex(c[k])))return;
    const vars=['--givre-cdq:'+frameArt(c.frame)+'!important','--givre-cdq-frame:var(--givre-cdq)'];
    for(const k of frameParts){
      const variable='--givre-cdq-'+k;
      vars.push(variable+':'+(hex(c[k])?frameArt(c[k]):'var(--givre-cdq)'));
      const zones=targets[k]+(k==='controls'?',#cdqTaskStatus3011,#cdqSendPendingOpenV20261112':'');
      rule(winter+' body :where('+zones+')','--givre-cdq:var('+variable+')');
    }
    rule(winter,vars.join(';'));
  }
  function previewFrames(preview,draft){
    // The editor owns its draft until Save. A reset must not inherit the
    // currently saved color, nor leave a per-zone override when "all" is set.
    preview.style.setProperty('--pp-line',colorOf(draft,'frame'));
    if(root.dataset.cdqSeason!=='christmas'&&root.dataset.cdqPcScene!=='christmas')return;
    const c=draft.colors;
    preview.style.setProperty('--givre-cdq',frameArt(c.frame||(draft.skin==='degrade'?skinOf(draft).line:null)));
    for(const k of frameParts){
      const variable='--pp-ice-'+k;
      preview.style.setProperty(variable,hex(c[k])?frameArt(c[k]):'var(--givre-cdq)');
    }
    for(const node of preview.querySelectorAll('[data-frame]')){
      if(node.dataset.frame!=='frame')
        node.style.setProperty('--givre-cdq','var(--pp-ice-'+node.dataset.frame+')');
    }
  }

  function renderSkin(look,rule){
    // Preserve appearances saved under earlier versions (including old palettes).
    if(!look?.skin){delete root.dataset.cdqSkin;return;}
    if(root.dataset.cdqSkin!==look.skin)root.dataset.cdqSkin=look.skin;
    rule('html:root[data-cdq-skin]',Object.entries(tokens(look)).map(([k,v])=>'--skin-'+k+':'+v).join(';'));
  }
  function chooseSkin(key,owner){
    if(!owner||identity()!==owner||editing)return;
    const state=retrieve(owner);
    if(state.look.skin===key)return;
    saveCurrent(state);
    state.look=selectLook(state,key);
    state.active=null;
    persist(owner,state);
    applyLook(state.look,'save');
    mount();
  }
  function drawSkins(card,state,user){
    const list=card.querySelector('[data-skins]');
    const old=state?.previous||(!state?.look.skin&&state?.look);
    const options=old?{...skinNames,previous:'Mon ancienne apparence'}:skinNames;
    const current=state?.look.skin||'previous';
    const version=JSON.stringify([user,current,!!old,state?.revision]);
    if(list.dataset.rendered===version)return;
    list.dataset.rendered=version;
    const focused=list.contains(document.activeElement)?document.activeElement.dataset.skinChoice:null;
    list.replaceChildren();
    for(const [key,name] of Object.entries(options)){
      const isActive=!!user&&current===key;
      const b=btn('',()=>{try{chooseSkin(key,user);}catch(e){card.querySelector('[data-active-appearance]').textContent=e.message;}},
        {'data-skin-choice':key,'aria-pressed':String(isActive)});
      b.disabled=!user;
      const dots=el('span',{'aria-hidden':'true',class:'skin-chips'});
      const s=skins[key]||skinOf(old);
      for(const color of s.chips){const chip=el('i');chip.style.setProperty('--chip',color);dots.append(chip);}
      if(key==='bmw')dots.replaceChildren(el('img',{alt:'',src:'./assets/themes/cdq-bmw.webp'}));
      b.append(dots,el('span',{text:name+(key==='degrade'?' · par défaut':'')}),el('b',{'aria-hidden':'true',text:isActive?'✓':''}));
      list.append(b);
      if(key===focused)b.focus({preventScroll:true});
    }
  }
  const groups = {
    interiors:{label:'Intérieur des rectangles',parts:inside},
    frames:{label:'Encadrés',parts:{frame:'Tous les encadrés',banner:'Bannière',files:'Liste des fichiers',nav:'Barre de navigation',controls:'Commandes',chooser:'Sélecteur de compagnie'}},
    background:{label:'Arrière-plan',parts:{background:'Couleur du fond'}},
    text:{label:'Textes',parts:{text:'Tous les textes',heading:'Titres',menu:'Menus et listes',button:'Boutons et commandes',caption:'Libellés des icônes',company:'Choisir une compagnie'}}
  };
  const targets = {
    banner:'#appHeader,.cdq-workspace-head,[data-cdq-heading-layout-v2675],#cdqPcHomeHeading',
    files:'.m5-files,#filesContainer,.folder-content,.cdq-drive-list,.cdq-workspace-body .cdq-drive-items,.cdq-workspace-list,[data-drive-list],.cdq-cal-body,.cdq-pc-files,.cdq-workspace-page,#cdqDrivePageV2638,#cdqInventoryModernV2592,#cdqInvoicePageV2590,#cdqReportOverlayV2578,#cdqOpportunityBoardV2721,#cdqCatalogPageV2721,#deadline-panel,#cdqTrashPageV2713',
    nav:'.bottom-nav,.desktop-sidebar,.cdq-settings-tabs,.cdq-workspace-tabs',
    actions:'#clientInfoBar,.cdq-workspace-tools,.cdq-drive-toolbar,.cdq-pc-home-actions,#cdqPcFileTools,#cdqPcHomeControls,.cdq-pc-file-search,.cdq-workspace-card,.cdq-cal-shell,.cdq-im-shell,.cdq-modal-card',
    controls:'#cdqSendPendingOpenV20261112,#cdqTopActionsV2204>button,#cdqClientActionsV2640>button,#cdqCreateClientV2640,.cdq-workspace-page button,.cdq-settings-tabs button,#more button,.cdq-im-tile',
    chooser:'#companyButton,#companyMenu,#companySearch',
    heading:'h1,h2,h3,.cdq-modal-title,.client-info-name,.desktop-sidebar-heading,#readerNameBar,#name',
    menu:'.file-name,.folder-name,.cdq-company-name,.company-item,.cdq-workspace-page label,.cdq-drive-name,.cdq-settings-tabs button,#more button,.cdq-pc-file-type',
    button:'#cdqTopActionsV2204>button,#cdqClientActionsV2640>button,#cdqTopActionsV2204>button>span:last-child,#cdqClientActionsV2640>button>span:last-child,.cdq-home-label-line-v2890,.cdq-workspace-page button,.modal-buttons button,#readerTop button,#formNav button',
    caption:'.bottom-nav small,.cdq-settings-action-art-v2708+span,.desktop-sidebar-action span:last-child',
    company:'#companyButton,#companyButton .cdq-company-label'
  };
  const frameParts=['actions',...Object.keys(groups.frames.parts).slice(1)], textParts=Object.keys(groups.text.parts).slice(1);
  const colorKeys = new Set(['actions',...Object.values(groups).flatMap(group=>Object.keys(group.parts))]);
  const hex = value => /^#[0-9a-f]{6}$/i.test(value||'')?value.toLowerCase():null;
  const copy = value=>JSON.parse(JSON.stringify(value));
  const read = (key,fallback='')=>{try{return localStorage.getItem(key)??fallback;}catch{return fallback;}};
  const defaults = ()=>preset('degrade');
  function initialLook(user){
    const live=layers();
    if(!reader&&user===identity()&&window.cdqBackgroundV2793?.get)
      live.decor=window.cdqBackgroundV2793.get();
    const saved=read('cdqPersonalPalette:'+user);
    const explicit=Object.hasOwn(palettes,saved);
    // The generic 'metal' base is shared by several skins. It is not a
    // personal skin selection. Never copy another account's palette.
    const owner=read('cdqSettingsActive:3013')||read('cdqLastUnlockEmailV2511').trim().toLowerCase();
    const effective=owner===user?read('cdqTheme',live.palette):owner?'metal':live.palette;
    if(explicit)live.palette=saved;
    else if(Object.hasOwn(palettes,effective))live.palette=effective;
    if(live.palette==='light')return {...live,skin:'light'};
    if(live.palette!=='metal')return live;
    return {...live,skin:explicit?'cdq':'degrade'};
  }
  const checked = (value,list,fallback)=>Object.hasOwn(list,value)?value:fallback;
  function clean(value) {
    const v=value||{},colors={};
    for(const [key,val] of Object.entries(v.colors||{}))if(colorKeys.has(key)&&hex(val))colors[key]=hex(val);
    const result={colors,icons:checked(v.icons,icons,'current'),palette:checked(v.palette,palettes,'metal'),decor:checked(v.decor,decor,'current')};
    if(Object.hasOwn(skins,v.skin)){
      result.skin=v.skin;result.palette=skins[v.skin].base;
    }
    result.opacity={};
    for(const [key,n] of Object.entries(v.opacity||{}))
      if(Object.hasOwn(inside,key)&&Number.isInteger(n)&&n>=0&&n<=100)result.opacity[key]=n;
    if(v.photos&&typeof v.photos==='object'){
      result.photos={};
      for(const slot of ['startup','background'])if(v.photos[slot]===null||/^[a-f0-9]{64}-(cover|contain)$/.test(v.photos[slot]||''))result.photos[slot]=v.photos[slot];
    }
    return result;
  }
  function layers() {
    return clean({icons:window.cdqIconThemesV2514?.getStyle?.()||root.dataset.cdqIconStyle||'metal-music',
      palette:root.dataset.cdqPalette||read('cdqTheme','metal'),
      decor:root.dataset.cdqBackgroundV2793||'current'});
  }
  function identity(){try{return String(typeof utilisateurCourantEmail==='string'?utilisateurCourantEmail:'').trim().toLowerCase();}catch{return '';}}
  const storageKey=user=>'cdqPersonalAppearance:v1:'+user;
  function retrieve(user){
    let raw;try{raw=JSON.parse(read(storageKey(user),'null'));}catch{}
    const slots=Array.from({length:3},(_,i)=>{
      const slot=raw?.slots?.[i];return slot?.name&&slot.look?{name:String(slot.name).slice(0,40),look:clean(slot.look)}:null;
    });
    const active=Number.isInteger(raw?.active)&&slots[raw.active]?raw.active:null;
    return {slots,active,byTheme:keepLooks(raw?.byTheme),previous:raw?.previous?clean(raw.previous):null,
      look:raw?.look?clean(raw.look):initialLook(user),recent:(Array.isArray(raw?.recent)?raw.recent:[]).map(hex).filter(Boolean).slice(0,8),revision:Number(raw?.revision)||0};
  }
  let editing=null, mountedUser='', applying=false, previousUser='';
  function persist(user,state){
    if(!user||identity()!==user)throw Error('Le compte a changé. Rouvrez la personnalisation.');
    saveCurrent(state);
    state.revision=Math.max(Date.now(),state.revision+1);
    localStorage.setItem(storageKey(user),JSON.stringify(state));
  }
  const reader=document.getElementById('readerTop')!=null||location.pathname.endsWith('/reader-v2525.html');
  function readerOwner() {
    try{if(window.parent!==window&&parent.cdqPersonalAppearance?.account)return parent.cdqPersonalAppearance.account();}catch{}
    return read('cdqLastUnlockEmailV2511').trim().toLowerCase();
  }
  const sharedSelector='body,.cdq-workspace-page,#cdqDrivePageV2638,#cdqCalculPageV2638,#cdqOpportunitiesPageV2638,#cdqInventoryModernV2592,#cdqInvoicePageV2590,#cdqCalibrationDialogV2565,#cdqReportOverlayV2578,#cdqCatalogPageV2721,#cdqTrashPageV2713';
  let lastRendered=null;
  function terrainPalette(){
    if(!lastRendered)return null;
    const look=lastRendered,c=look.colors,values=tokens(look);
    values['nav-line']=c.nav||values.line;
    values['control-line']=c.controls||c.actions||values.line;
    values['header-line']=c.banner||values.line;
    values.topbar=look.skin==='degrade'&&!c.headerFill&&!c.fill
      ?surface(look,'headerFill',['#02050b','#051733'],'110deg'):values.header;
    return {
      id:look.skin||'legacy-'+look.palette,
      label:skinNames[look.skin]||palettes[look.palette],
      icons:look.icons,decor:look.decor,light:look.palette==='light',
      overrideKeys:look.skin?[]:[...Object.keys(c),...Object.keys(look.opacity||{})],
      isDefaultGradient:look.skin==='degrade'&&look.icons==='metal-music'&&look.decor==='current'&&
        !Object.keys(c).length&&!Object.keys(look.opacity||{}).length,
      values
    };
  }
  function renderColors(look){
    const c={...look?.colors},rules=[];
    if(look?.skin){
      const skin=skinOf(look);
      c.frame??=skin.line;
      c.text??=skin.ink||'#ffffff';
    }
    renderSkin(look,rule);
    frameRules(look,rule);
    const menuOverrides=[];
    // c.frame peut provenir de skin.line. Le trait suit seulement une couleur choisie.
    const navMark=hex(look?.colors?.nav)||hex(look?.colors?.frame);
    if(navMark)menuOverrides.push('--cdq-nav-user-mark:'+navMark);
    for(const k of ['frame','background','text','heading','menu','button','controls','nav','chooser','caption','banner']){
      if(hex(c[k]))menuOverrides.push('--menu-user-'+k+':'+hex(c[k]));
    }
    if(menuOverrides.length)rule('html:root',menuOverrides.join(';'));

    rule('html','--cdq-command-3000:'+(c.controls||c.frame||'#398cff')+';--cdq-choice-frame-3000:'+(c.frame||c.controls||'#398cff'));
    function rule(sel,styles){rules.push(sel+'{'+styles+'}');}
    if(c.frame){
      const value=c.frame;
      rule('html:root','--tree-ink:color-mix(in srgb,'+value+' 60%,#b7edff);--cdq-personal-frame:'+value+'!important;--cdq-command-3000:'+(c.controls||value)+'!important;--cdq-row-border:'+value+'!important;--deadline-line:'+value+'!important;--m5-line:1px solid '+value+'!important');
      const zones=['.cdq-workspace-page','.bottom-nav','.cdq-compact-row','.cdq-pc-file-table','.cdq-cal-card','.cdq-workspace-result','.cdq-cal-model','.cdq-invoice-panel','.cdq-im-card','.cdq-im-meta','.cdq-im-price-row','.cdq-op-card','.cdq-kanban-column','.cdq-settings-card','.cdq-cursor-choices>button','#deadline-panel [data-field=rows]>details','#filesContainer .folder-header','#filesContainer .file-row','#cdqPcFileColumns','#cdqPcHomeControls :is(button,input)','#cdq-settings-panel-appearance>section','#cdqSendPendingRowV2892','#cdqSendPendingOpenV20261112','#cdqPcHomeHeading','[data-cdq-heading-layout-v2675]','#formNav button','#readerTop button','dialog:not(#cdqPersonalEditor)'];
      rule(':where('+zones.join(',')+'):not([aria-invalid=true],[data-danger],[aria-pressed=true],[data-season-card] *,#viewer *)','--cdq-line:'+value+'!important;--cdq-personal-frame:'+value+'!important;--cdq-control-border:'+value+'!important;--m5-line:1px solid '+value+'!important;border-color:'+value+'!important');
    }
    for(const key of frameParts){
      const color=c[key]||c.frame;if(!color)continue;
      rule(targets[key],'--cdq-personal-frame:'+color+'!important;--cdq-line:'+color+'!important;--cdq-control-border:'+color+'!important;--cdq-row-border:'+color+'!important;border-color:'+color+'!important');
      if(key==='banner'){
        rule('#appHeader .cdq-material-header-frame>path','stroke:'+color+'!important');
        rule('.cdq-pc-banner-lines::before,.cdq-pc-banner-lines::after','background-color:'+color+'!important');
      }
    }

    const mobile='html.cdq-mobile-layout:not(.cdq-desktop-v2676) ';
    if(c.frame){
      rule(mobile+':is(#deadline-panel,#cdqInventoryModernV2592,#cdqInvoicePageV2590,#cdqCalibrationDialogV2565,.cdq-workspace-page,#cdqOpportunityBoardV2721,#cdqCatalogPageV2721)',
           '--cdq-line:'+c.frame+'!important;--deadline-line:'+c.frame+'!important');
      const panels=['#deadline-panel :is(.deadline-calendar,[data-field=rows]>details,article)',
        '#cdqInventoryModernV2592 :is(.cdq-im-card,.cdq-im-meta,.cdq-im-desc,.cdq-im-price-row)',
        '#cdqInvoicePageV2590 :is(.cdq-invoice-panel,.cdq-invoice-preview,.cdq-invoice-saved-card,.cdq-invoice-saved-empty)',
        '#cdqCalibrationDialogV2565 :is(.cdq-cal-section,.cdq-cal-card,.cdq-cal-model,.cdq-cal-param)',
        '.cdq-workspace-page :is(.cdq-workspace-result,.cdq-kanban-column,.cdq-op-card,.cdq-gantt-scroll,.cdq-gantt-row,.cdq-catalog-filters,.cdq-product-detail,.cdq-specs)'];
      rule(panels.map(s=>mobile+s).join(','),'border-color:'+c.frame+'!important');
      rule(mobile+'body [data-cdq-heading-v2671]','border-color:'+(c.banner||c.frame)+'!important');
      const activeCommands=':is(#cdqOpportunitiesPageV2638,#cdqOpportunityBoardV2721) :is(.cdq-opportunity-tabs,.cdq-commercial-toolbar) [aria-pressed=true]';
      const commandFrame=c.controls||c.frame;
      rule(mobile+activeCommands,'border-color:'+commandFrame+'!important;box-shadow:inset 0 -3px '+commandFrame+'!important');
      rule(mobile+'#cdqOpportunityBoardV2721 .cdq-kanban-column>header','border-top-color:'+c.frame+'!important');
      rule(mobile+'#deadline-panel .deadline-head','border-bottom-color:'+(c.banner||c.frame)+'!important');
    }
    const fileFrame=c.files||c.frame;
    if(fileFrame){
      rule('#filesContainer,#filesContainer .folder-content,#filesContainer .folder-header,#filesContainer .file-row',
           '--cdq-line:'+fileFrame+'!important;--cdq-row-border:'+fileFrame+'!important;border-color:'+fileFrame+'!important;outline-color:'+fileFrame+'!important');
      // General Drive/Favorites use different rows from the client file list.
      // Apply the selected file frame to the visible outer rectangle itself;
      // retain independent command colors and all original surfaces.
      rule('#cdqDrivePageV2638 :is(.cdq-drive-search-row,.cdq-workspace-row)',
           '--cdq-personal-frame:'+fileFrame+'!important;--cdq-line:'+fileFrame+'!important;--cdq-row-border:'+fileFrame+'!important;border-color:'+fileFrame+'!important');
    }
    if(c.frame){
      rule('.brand-footer > span','background:'+c.frame+'!important;box-shadow:none!important');
    }
    const background=c.background||(look?.decor==='current'?(look?.skin?skinOf(look).page:look.palette==='metal'?'#000000':null):null);
    if(background){
      rule('html','--cdq-bg-base-v2793:'+background+'!important;--cdq-page:'+background+'!important');
      rule(sharedSelector,'--cdq-page:'+background+'!important;background-color:'+background+'!important');
    }
    if(look?.decor&&look.decor!=='current'&&!reader){
      rule('html.cdq-desktop-v2676 body,html.cdq-desktop-v2676 .cdq-workspace-page','background-image:var(--cdq-bg-v2793)!important;background-size:var(--cdq-personal-fit,cover)!important;background-position:center!important');
    }
    if(c.controls||c.actions||c.frame){
      const v=c.controls||c.actions||c.frame;
      rule('#cdqPcHomeControls :is(#cdqTopActionsV2204,#cdqClientActionsV2640)>button','--cdq-personal-frame:'+v+'!important;--m5-line:1px solid '+v+'!important;border-color:'+v+'!important');
    }
    for(const key of textParts){
      const color=c[key]||c.text;if(!color)continue;
      const sel=targets[key].split(',').map(s=>s+':not(#cdqPersonalEditor *,[data-season-card] *,#viewer *)').join(',');
      rule(sel,'--cdq-ink:'+color+'!important;--cdq-nav-label:'+color+'!important;color:'+color+'!important');
    }
    // The semantic status renderer and PDF forms retain their text and symbols.
    let style=document.getElementById('cdqPersonalColors');
    if(!style){style=document.createElement('style');style.id='cdqPersonalColors';document.head.append(style);}
    const css=rules.length?'@layer cdqPersonalColors{'+rules.join('\n')+'}':'';
    if(style.textContent!==css)style.textContent=css;
    if(!reader){
      lastRendered=look;
      window.dispatchEvent(new Event('cdq:appearance-rendered'));
    }
  }
  function applyLook(look,commitLayers=false){
    applying=true;
    try{
      renderColors(look);
      if(!look||!commitLayers||reader)return;
      const changed=window.cdqProfileImages?.use(identity(),look.photos)||[];
      if(layers().palette!==look.palette)window.cdqAppearanceSetPalette?.(look.palette,true);
      if(layers().decor!==look.decor||changed.includes('background'))window.cdqBackgroundV2793?.set(look.decor,commitLayers==='save');
      if(commitLayers==='save'&&window.cdqIconThemesV2514?.getStyle()!==look.icons)window.cdqIconThemesV2514?.choose(look.icons);
    }finally{applying=false;}
  }
  function syncAccount(){
    const user=reader?readerOwner():identity();
    if(editing&&editing.user!==user)editing.dialog.close();
    const changed=user!==mountedUser;
    mountedUser=user;
    const state=user&&read(storageKey(user))?retrieve(user):null;
    if(!reader&&user&&changed){
      if(!state&&previousUser&&previousUser!==user){
        const separate=read('cdqPersonalPalette:'+user,defaults().palette);
        if(read('cdqSettingsActive:3013')!==user&&layers().palette!==separate)window.cdqAppearanceSetPalette?.(separate,true);
        window.cdqBackgroundV2793?.refresh();
      }
      // Only an explicit choice creates an account preference. In particular,
      // a second startup or a background edit must keep the same default.
      previousUser=user;
    }
    applyLook(state?.look||(user?initialLook(user):defaults()),state?'restore':false);
    if(!reader)mount();
  }
  function rememberLegacy(paletteChoice=false){
    if(applying||reader)return;
    const user=identity();if(!user||user!==mountedUser)return;
    if(!read(storageKey(user))){
      const live=layers();
      if(paletteChoice===true)try{localStorage.setItem('cdqPersonalPalette:'+user,live.palette);}catch{}
      applyLook(initialLook(user));mount();return;
    }
    const s=retrieve(user),v=layers();
    // La grille de fonds et le sélecteur d'icônes ne connaissent ni les
    // transparences par zone ni les couleurs enregistrées dans le profil.
    const look={...s.look,icons:v.icons,decor:v.decor};
    if(!look.skin)look.palette=v.palette;
    if(JSON.stringify(look)===JSON.stringify(s.look))return;
    s.active=null;s.look=look;
    try{persist(user,s);applyLook(look);}catch{}
    mount();
  }
  function summary(state){
    return state.active===null?(Object.keys(state.look.colors).length?'Apparence personnalisée':'Apparence actuelle'):state.slots[state.active].name;
  }
  function el(tag,props={},...children){
    const e=document.createElement(tag);
    for(const [k,v]of Object.entries(props)) {
      if(k==='class')e.className=v;else if(k==='text')e.textContent=v;
      else if(k.startsWith('on'))e.addEventListener(k.slice(2),v);else e.setAttribute(k,v);
    }
    e.append(...children);return e;
  }
  const btn=(label,onclick,attrs={})=>el('button',{type:'button',text:label,onclick,...attrs});
  function select(options,selected,label,onchange){
    const s=el('select',{'aria-label':label,onchange:e=>onchange(e.target.value)});
    for(const [value,name]of Object.entries(options))s.add(new Option(name,value));
    s.value=selected;return s;
  }
  function mount(){
    if(reader)return;
    const panel=document.getElementById('cdq-settings-panel-appearance');if(!panel)return;
    let card=panel.querySelector('[data-personal-entry]');
    if(!card){
      card=el('section',{'data-personal-entry':'',class:'cdq-personal-entry'},
        el('h3',{text:'Mon thème habituel'}),el('div',{'data-skins':'',role:'group','aria-label':'Thèmes'}));
      card.append(btn('Personnaliser',()=>open(),{'data-edit-appearance':''}),el('small',{'data-active-appearance':''}));
      panel.prepend(card);
    }
    const user=identity(),state=user?retrieve(user):null;
    card.querySelector('[data-edit-appearance]').disabled=!user;
    drawSkins(card,state,user);
    const title=state?'Actif · '+(state.active===null&&state.look.skin?skinNames[state.look.skin]:summary(state)):'Connectez-vous pour personnaliser votre affichage.';
    const node=card.querySelector('small');if(node.textContent!==title)node.textContent=title;
  }
  function hslToHex(h,s,l){
    s/=100;l/=100;const a=s*Math.min(l,1-l);
    const f=n=>{const k=(n+h/30)%12;return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1)))).toString(16).padStart(2,'0');};
    return '#'+f(0)+f(8)+f(4);
  }
  function hexToHsl(code){
    const [r,g,b]=code.slice(1).match(/../g).map(v=>parseInt(v,16)/255),hi=Math.max(r,g,b),lo=Math.min(r,g,b),d=hi-lo,l=(hi+lo)/2;
    const h=d===0?0:hi===r?((g-b)/d)%6:hi===g?(b-r)/d+2:(r-g)/d+4;
    return [(h*60+360)%360,d?d/(1-Math.abs(2*l-1))*100:0,l*100];
  }
  function contrast(a,b){
    const lum=h=>h.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
    const l=lum(a),r=lum(b);return (Math.max(l,r)+.05)/(Math.min(l,r)+.05);
  }
  function defaultColor(look,key){
    const skin=skinOf(look);
    if(Object.hasOwn(inside,key)){
      const fill=look.colors.fill||baseFill(skin,key);
      return Array.isArray(fill)?fill[0]:fill;
    }
    if(look.skin){
      if(key==='background')return skin.page;
      if(textParts.includes(key)||key==='text')return skin.ink||'#ffffff';
      return skin.line;
    }
    if(key==='background')return '#000000';
    if(textParts.includes(key)||key==='text')return ({light:'#172838',metal:'#f5f5f5',electric:'#f5fbff',steel:'#f4f6f8',violet:'#fbf7ff',dark:'#edf4f8'})[look.palette];
    return '#1639c6';
  }
  function colorOf(look,key){
    return look.colors[key]||(frameParts.includes(key)?look.colors.frame:textParts.includes(key)?look.colors.text:null)||defaultColor(look,key);
  }
  function open(){
    const user=identity();if(!user||editing)return;
    const state=retrieve(user),dialog=el('dialog',{id:'cdqPersonalEditor','aria-labelledby':'cdqPersonalTitle'});
    // Snapshot the layers actually in use when opening, preserving preferences from previous releases.
    let draft=copy(state.look),section='frames',zone='frame',slot=state.active,baseRevision=state.revision;
    let writing=false,previewImageId,previewUrl;
    let hsl=hexToHsl(colorOf(draft,zone)),store=state;
    const entry=document.querySelector('[data-edit-appearance]'),status=el('p',{class:'personal-status',role:'status'});
    const preview=el('div',{class:'personal-preview','aria-label':'Aperçu interactif de l’accueil'});
    if(root.classList.contains('cdq-desktop-v2676'))preview.classList.add('desktop');
    const card=el('div',{class:'personal-editor-body'}),tabList=el('div',{class:'personal-tabs',role:'group','aria-label':'Rubrique'});
    const controls=el('div',{class:'personal-controls'}),profiles=el('div',{class:'personal-profiles'});
    const name=el('input',{'aria-label':'Nom du profil',maxlength:40,placeholder:'Nom du profil',type:'text'});
    const sectionNames={frames:'Encadrés',interiors:'Intérieur des rectangles',background:'Arrière-plan',text:'Textes',icons:'Icônes',profiles:'Mes profils'};
    const tabs={};
    for(const [key,label]of Object.entries(sectionNames)){tabs[key]=btn(label,()=>tab(key),{'data-personal-tab':key});tabList.append(tabs[key]);}
    const main=el('div',{class:'personal-content'},el('section',{class:'personal-preview-wrap','aria-label':'Aperçu de l’accueil'},el('h3',{text:'Aperçu de l’accueil'}),preview),el('section',{class:'personal-tools'},tabList,controls,profiles));
    card.append(main,status);
    const save=btn('Enregistrer',()=>commit(false),{'data-save-appearance':'',class:'personal-primary'});
    dialog.append(el('header',{},el('h2',{id:'cdqPersonalTitle',text:'Personnaliser le thème'}),btn('Fermer',()=>dialog.close(),{'aria-label':'Fermer la personnalisation'})),card,
      el('footer',{},btn('Réinitialiser',()=>{draft=defaults();slot=null;loadPreset('Aperçu du thème par défaut Dégradé CDQ.');},{'data-reset-appearance':''}),btn('Annuler',()=>dialog.close()),save));
    editing={dialog,user};
    function baseline(){
      const now=retrieve(user);if(now.revision!==baseRevision)throw Error('Vos préférences ont changé dans une autre fenêtre. Fermez puis rouvrez la personnalisation.');
      return now;
    }
    async function commit(toSlot){
      if(writing)return;
      try{
        const invalid=dialog.querySelector('input:invalid,select:invalid');
        if(invalid){invalid.reportValidity();return;}
        let now=baseline();if(toSlot){
          if(slot===null||!name.value.trim()){status.textContent='Choisissez un emplacement et donnez un nom au profil.';return;}
          if(now.slots[slot]&&!window.confirm('Remplacer le profil « '+now.slots[slot].name+' » dans cet emplacement ?'))return;
        }
        writing=true;
        if(window.cdqProfileImages){
          const photo=await window.cdqProfileImages.capture(user,draft);
          if(!dialog.open||identity()!==user)return;
          draft.photos=photo;
        }
        now=baseline();
        if(toSlot)now.slots[slot]={name:name.value.trim().slice(0,40),look:copy(draft)};
        now.active=(toSlot||slot!==null&&now.slots[slot]&&JSON.stringify(now.slots[slot].look)===JSON.stringify(draft))?slot:null;
        saveCurrent(now);now.look=copy(draft);persist(user,now);
        baseRevision=now.revision;store=now;applyLook(draft,'save');mount();dialog.close();
      }catch(error){status.textContent=error.message;}finally{writing=false;}
    }
    function setZone(key){
      const group=Object.keys(groups).find(g=>key in groups[g].parts);
      if(!group)return;section=group;zone=key;hsl=hexToHsl(colorOf(draft,zone));render();
    }
    function tab(key){
      section=key;if(groups[key]){zone=Object.keys(groups[key].parts)[0];hsl=hexToHsl(colorOf(draft,zone));}
      status.textContent='';render();
    }
    function loadPreset(message){if(groups[section])hsl=hexToHsl(colorOf(draft,zone));render();status.textContent=message;}
    function art(key){
      const wrap=el('span',{class:'personal-art','aria-hidden':'true'});
      const car=({deadline:'calendar',folder:'folder',home:'home',calibration:'weight',calcul:'calc',
        inventory:'box',catalogue:'book',invoices:'receipt',opportunities:'chart',trash:'trash',
        settings:'gear',offline:'offline',note:'note',photo:'camera',portal:'client',newfolder:'folderplus',list:'scale',report:'report'})[key];
      const autoIcon=draft.skin==='bmw'&&draft.icons==='metal-music'&&car&&window.CDQBMW?.icon(car,64);
      if(autoIcon)wrap.dataset.autoIcon=car;
      wrap.innerHTML=autoIcon||window.cdqHdArtworkV2963?.(key,draft.icons)||
        window.cdqPersonalNavigationArt?.(key,draft.icons)||window.cdqActionArtworkV2657?.(key,draft.icons,draft.palette)||'';
      return wrap;
    }
    function previewButton(label,frame,textKey,icon){
      const b=btn('',()=>setZone(section==='interiors'?b.dataset.inside:section==='text'?textKey:frame),{'aria-label':'Modifier '+label});
      b.dataset.frame=frame;b.dataset.ink=textKey; if(icon)b.append(art(icon));
      if(label)b.append(el('span',{text:label}));return b;
    }
    function drawPreview(){
      preview.replaceChildren();
      const imageId=draft.decor==='personal'?draft.photos?.background||'editable':'';
      if(previewImageId!==imageId){
        previewImageId=imageId;
        if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=null;}
        preview.style.removeProperty('--cdq-personal-image');
        if(imageId)window.cdqProfileImages?.preview(user,imageId).then(value=>{
          if(!value)return;
          if(!dialog.isConnected||imageId!==previewImageId){URL.revokeObjectURL(value.url);return;}
          previewUrl=value.url;preview.style.setProperty('--cdq-personal-image','url("'+value.url+'")');preview.style.setProperty('--cdq-personal-fit',value.fit);
        }).catch(()=>{});
      }
      preview.dataset.skin=draft.skin||'previous';
      preview.dataset.decor=draft.decor;preview.classList.toggle('light',draft.palette==='light');
      preview.style.setProperty('--personal-bg',colorOf(draft,'background'));
      const banner=previewButton('Bannière','banner','heading');banner.className='pp-banner';banner.replaceChildren(el('img',{src:'./assets/material-v2799/logo.png',alt:'CDQ'}));
      const chooser=el('div',{class:'pp-chooser'},previewButton('Choisir une compagnie','chooser','company'),previewButton('+','controls','button'));
      const tools=el('div',{class:'pp-actions'});
      for(const [label,icon] of [['Hors ligne','offline'],['Note','note'],['Photos','photo'],['Page client','portal'],['Nouveau dossier','newfolder'],['Liste de balance','list'],['Nouveau rapport','report']])
        tools.append(previewButton(label,'controls','button',icon));
      const task=previewButton('Tâches en cours','controls','button');
      task.className='pp-task';
      task.append(el('small',{text:'Aucune tâche en cours'}));
      tools.append(task);
      const files=el('div',{class:'pp-files','data-frame':'files'},
        previewButton('Contrat','files','menu','folder'),previewButton('Rapport d’étalonnage','files','menu','pdf'));
      const signature=previewButton('La qualité, un souci partagé','frame','text');
      signature.className='pp-signature';
      const nav=el('div',{class:'pp-nav','data-frame':'nav','aria-label':'Navigation de l’aperçu'});
      const navItems=Array.from(document.querySelectorAll('.bottom-nav > :is(.bottom-nav-item,.cdq-terrain-link)'));
      navItems.sort((a,b)=>Number(getComputedStyle(a).order)-Number(getComputedStyle(b).order));
      for(const item of navItems){
        const label=item.querySelector('small')?.textContent.trim();
        const key=item.hasAttribute('data-open-deadlines')?'deadline':item.dataset.terrainIcon||item.dataset.workspaceRoute;
        if(!key||!label||item.hidden||getComputedStyle(item).display==='none')continue;
        const button=previewButton(label,'nav','caption',({dossier:'folder',catalog:'catalogue'})[key]||key);
        button.dataset.previewRoute=item.dataset.terrainPage||item.dataset.workspaceRoute||key;
        nav.append(button);
      }
      preview.append(banner,chooser,tools,files,signature,nav);
      if(draft.skin==='bmw'){
        const hero=preview.querySelector('.pp-title')||banner;
        hero.replaceChildren(el('img',{src:'./assets/themes/cdq-bmw.webp',alt:'BMW'}));
        hero.classList.add('pp-car');
      }
      preview.onclick=e=>{if(e.target===preview)setZone('background');};
      paintPreview();
    }
    function paintPreview(){
      previewFrames(preview,draft);
      preview.style.setProperty('--personal-bg',colorOf(draft,'background'));
      for(const node of preview.querySelectorAll('[data-frame]'))node.style.setProperty('--pp-line',colorOf(draft,node.dataset.frame));
      for(const node of preview.querySelectorAll('[data-ink]'))node.style.setProperty('--pp-ink',colorOf(draft,node.dataset.ink));
      const values=tokens(draft);
      for(const b of preview.querySelectorAll('button')){
        const key=b.matches('.pp-search')?'search':b.matches('.pp-columns')||b.matches('.pp-title')?'header':
          b.matches('.pp-task')?'task':b.closest('.pp-actions')?'tile':b.closest('.pp-chooser')?'chooser':
          b.closest('.pp-nav')?'nav':b.closest('.pp-files')?'row':b.matches('.pp-banner')?'header':'panel';
        b.dataset.inside=key+'Fill';
        b.style.setProperty('--inside',values[key]);
        b.style.setProperty('--inside-ink',key==='nav'?values['nav-ink']:key==='header'?values['header-ink']:
          key==='chooser'?values.company:key==='search'||key==='row'?values.menu:key==='tile'||key==='task'?values.label:colorOf(draft,b.dataset.ink));
        b.toggleAttribute('data-chosen',section==='interiors'?zone==='fill'||b.dataset.inside===zone:
          section==='text'?b.dataset.ink===zone:section==='frames'&&b.dataset.frame===zone);
      }
    }
    function enableFills(){
      if(!draft.skin)draft.skin=Object.keys(skins).find(k=>skins[k]===skinOf(draft));
      draft.opacity??={};
    }
    function drawColors(){
      const g=groups[section],picker=select(g.parts,zone,'Zone à modifier',setZone);
      const wheel=el('div',{class:'personal-wheel',role:'group','aria-label':'Roue de teinte et saturation'});
      const marker=el('i',{'aria-hidden':'true'});wheel.append(marker);
      const sliders=[],outputs=[];
      const hexInput=el('input',{type:'text',maxlength:7,'aria-label':'Couleur hexadécimale',
        autocomplete:'off',autocapitalize:'characters',spellcheck:'false'});
      hexInput.oninput=()=>{
        const value=hex(hexInput.value);
        if(!value){hexInput.setCustomValidity('Entrez une couleur au format #315B85.');return;}
        setColor(value);hsl=hexToHsl(value);reflect();
      };
      hexInput.onfocus=()=>hexInput.select();
      hexInput.onblur=()=>{if(!hex(hexInput.value))reflect();};
      const contrastText=el('p',{class:'personal-contrast'});
      function setColor(value){
        if(zone==='frame')for(const part of frameParts)delete draft.colors[part];
        if(section==='interiors')enableFills();
        if(zone==='fill')for(const k of Object.keys(inside))delete draft.colors[k];
        draft.colors[zone]=value;
      }
      function reflect(){
        const color=colorOf(draft,zone);
        hexInput.value=color.toUpperCase();hexInput.setCustomValidity('');
        for(let i=0;i<3;i++){sliders[i].value=Math.round(hsl[i]);outputs[i].textContent=Math.round(hsl[i])+(i===0?'°':' %');}
        const rad=hsl[0]*Math.PI/180;marker.style.left=(50+Math.sin(rad)*hsl[1]*.465)+'%';marker.style.top=(50-Math.cos(rad)*hsl[1]*.465)+'%';marker.style.background=color;
        wheel.style.setProperty('--wheel-light',String(Math.max(0,1-hsl[2]/50)));wheel.style.setProperty('--wheel-white',String(Math.max(0,(hsl[2]-50)/50)));
        const bad=weakFills(draft);
        contrastText.textContent=bad.length?'Contraste faible sur fond uni · '+bad.join(', '):'';
        paintPreview();
      }
      function changeHsl(i,value){hsl[i]=value;setColor(hslToHex(...hsl));reflect();}
      function point(e){
        const box=wheel.getBoundingClientRect(),dx=e.clientX-box.left-box.width/2,dy=e.clientY-box.top-box.height/2;
        if(hsl[2]===0||hsl[2]===100)hsl[2]=50;
        hsl[0]=(Math.atan2(dx,-dy)*180/Math.PI+360)%360;hsl[1]=Math.min(100,Math.hypot(dx,dy)/(box.width*.465)*100);setColor(hslToHex(...hsl));reflect();
      }
      wheel.onpointerdown=e=>{wheel.setPointerCapture(e.pointerId);point(e);};wheel.onpointermove=e=>{if(wheel.hasPointerCapture(e.pointerId))point(e);};
      wheel.onpointerup=e=>{if(wheel.hasPointerCapture(e.pointerId)){point(e);wheel.releasePointerCapture(e.pointerId);}};
      const axes=el('div',{class:'personal-axes'});
      ['Teinte','Saturation','Luminosité'].forEach((label,i)=>{
        const input=el('input',{type:'range',min:'0',max:i?'100':'359','aria-label':label,oninput:e=>changeHsl(i,Number(e.target.value))});
        const output=el('output');sliders.push(input);outputs.push(output);axes.append(el('label',{},el('span',{text:label}),output,input));
      });
      const reset=btn('Réinitialiser la rubrique',()=>{for(const k of Object.keys(g.parts))delete draft.colors[k];if(section==='interiors')draft.opacity={};if(section==='background')draft.decor='current';loadPreset('Rubrique réinitialisée dans l’aperçu.');});
      controls.append(el('label',{class:'personal-field'},el('span',{text:'Zone à modifier'}),picker));
      if(section==='interiors'){
        const amount=el('output');
        const slider=el('input',{type:'range',min:'0',max:'100',step:'1','aria-label':'Transparence du remplissage'});
        const report=()=>{amount.textContent=slider.value+' %';slider.setAttribute('aria-valuetext',amount.textContent);};
        slider.value=100-opacityOf(draft,zone);report();
        slider.oninput=()=>{
          enableFills();
          if(zone==='fill')draft.opacity={};
          draft.opacity[zone]=100-Number(slider.value);
          report();reflect();
        };
        controls.append(el('label',{class:'personal-field skin-opacity'},el('span',{text:'Transparence'}),slider,amount));
      }
      if(section==='background'){
        const other=store.previous||(!store.look.skin&&store.look);
        const options=other?{...skinNames,previous:'Mon ancienne apparence'}:skinNames;
        controls.append(el('label',{class:'personal-field'},el('span',{text:'Thème complet'}),select(options,draft.skin||'previous','Thème complet',v=>{
          if(v!==draft.skin){
            draft=v==='previous'?copy(other):v===store.look.skin?copy(store.look):selectLook(store,v);
            slot=null;loadPreset('Thème en aperçu. Enregistrez pour l’appliquer.');
          }
        })));
        const choices={...decor};if(!read('cdq-personal-images:background:'+user)&&!draft.photos?.background)delete choices.personal;
        controls.append(el('label',{class:'personal-field'},el('span',{text:'Décor'}),select(choices,draft.decor,'Décor',v=>{draft.decor=v;if(v==='personal'&&draft.photos?.background===null)delete draft.photos.background;drawPreview();})));
      }
      controls.append(el('div',{class:'personal-picker'},wheel,axes),
        el('label',{class:'personal-field personal-hex'},el('span',{text:'Code hexadécimal'}),hexInput),
        contrastText,reset);
      reflect();
    }
    function drawProfiles(){
      const list=el('div',{class:'personal-slot-list'});profiles.append(list);
      for(let i=0;i<3;i++){
        const item=store.slots[i],row=btn('',()=>{slot=i;name.value=item?.name||'';if(item)draft=copy(item.look);loadPreset(item?'Aperçu de « '+item.name+' ».':'Emplacement libre. L’aperçu actuel sera enregistré.');},{'data-profile-slot':String(i),'aria-pressed':String(slot===i)});
        row.append(el('strong',{text:item?.name||'Emplacement '+(i+1)}),el('small',{text:store.active===i?'Actif':item?'Sauvegardé':'Libre'}));list.append(row);
      }
      const label=el('label',{class:'personal-field'},el('span',{text:'Nom du profil'}),name);
      const storeButton=btn('Enregistrer dans cet emplacement',()=>commit(true),{'data-store-profile':''});storeButton.disabled=slot===null;
      const use=btn('Utiliser ce profil',()=>{if(slot===null||!store.slots[slot])return;draft=copy(store.slots[slot].look);commit(false);},{'data-use-profile':''});use.disabled=slot===null||!store.slots[slot];
      profiles.append(label,el('div',{class:'personal-profile-actions'},storeButton,use),
        btn('Aperçu du thème par défaut Dégradé CDQ',()=>{slot=null;draft=defaults();name.value='';loadPreset('Aperçu du thème par défaut Dégradé CDQ.');}));
    }
    function render(){
      for(const [key,b]of Object.entries(tabs))b.setAttribute('aria-pressed',String(section===key));
      controls.replaceChildren();profiles.replaceChildren();controls.hidden=section==='profiles';profiles.hidden=section!=='profiles';
      drawPreview();
      if(groups[section])drawColors();
      else if(section==='profiles')drawProfiles();
      else {
        const options=el('div',{class:'personal-icon-options'});
        for(const [key,label]of Object.entries(icons)){
          const b=btn('',()=>{draft.icons=key;render();},{'data-personal-family':key,'aria-pressed':String(draft.icons===key)});
          b.append(el('span',{text:label}));
          const row=el('span',{class:'personal-icon-strip','aria-hidden':'true'});
          for(const k of ['home','folder','report','save','undo']){const n=el('i');n.innerHTML=window.cdqPersonalNavigationArt?.(k,key)||window.cdqActionArtworkV2657?.(k,key,draft.palette)||'';row.append(n);}
          b.append(row);options.append(b);
        }
        controls.append(options);
      }
    }
    name.value=slot===null?'':(state.slots[slot]?.name||'');
    document.body.append(dialog);dialog.addEventListener('close',()=>{if(previewUrl)URL.revokeObjectURL(previewUrl);editing=null;dialog.remove();entry?.focus();},{once:true});
    render();dialog.showModal();
  }
  window.cdqPersonalAppearance=Object.freeze({account:identity,mount,refresh:syncAccount,terrainPalette});
  function start(){
    syncAccount();
    if(reader)return;
    window.addEventListener('cdq:access-ready',syncAccount);
    const restoreAccount=()=>{
      if(!editing&&identity()&&typeof cdqAccessState!=='undefined'&&cdqAccessState==='ready')syncAccount();
    };
    window.addEventListener('cdq:access-state-v2527',e=>{
      if(e.detail!=='ready'){editing?.dialog.close();mountedUser='';applyLook(null);}
      else restoreAccount();
    });
    window.addEventListener('pageshow',e=>{if(e.persisted)restoreAccount();});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)restoreAccount();});
    window.addEventListener('cdq:settings-opened',mount);
    document.addEventListener('click',e=>{
      if(e.target.closest?.('#cdq-settings-tab-appearance'))queueMicrotask(mount);
      if(e.target.closest?.('#cdq-settings-panel-appearance [data-theme],#cdq-settings-panel-appearance [data-icon-style],#cdq-settings-panel-appearance [data-cdq-background-option-v2793],#cdq-settings-panel-appearance [data-personal-images] button')){
        const owner=identity(),paletteChoice=!!e.target.closest('[data-theme]');
        requestAnimationFrame(()=>{if(owner&&owner===identity()&&owner===mountedUser)rememberLegacy(paletteChoice);});
      }
    });
    window.addEventListener('cdq:personal-layer',rememberLegacy);
    // The account icon choice can arrive after the palette. Keep the
    // isolated workspace in sync without writing an implicit profile.
    document.addEventListener('cdq:icons-changed',()=>{
      const user=identity(),style=window.cdqIconThemesV2514?.getStyle?.();
      if(applying||!user||user!==mountedUser||!lastRendered||style===lastRendered.icons||
         !Object.hasOwn(icons,style)||read(storageKey(user)))return;
      lastRendered={...lastRendered,icons:style};
      window.dispatchEvent(new Event('cdq:appearance-rendered'));
    });
    window.addEventListener('cdq:personal-image',({detail})=>{
      const user=identity();if(!user||detail?.owner!==user||!read(storageKey(user)))return;
      const state=retrieve(user);if(!['background','startup'].includes(detail.slot))return;
      if(state.look.photos)delete state.look.photos[detail.slot];
      state.active=null;state.look.decor=layers().decor;
      try{persist(user,state);mount();}catch{}
    });
  }
  window.addEventListener('storage',e=>{if(e.key===storageKey(reader?readerOwner():identity()))syncAccount();});
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();

// The displayed date belongs to the Québec calendar even when the device travels.
(() => {
  'use strict';
  const zone = new Intl.DateTimeFormat('en-CA', {
    timeZone:'America/Toronto', calendar:'gregory', numberingSystem:'latn',
    year:'numeric', month:'2-digit', day:'2-digit'
  });
  const labels = {christmas:'Noël','new-year':"Jour de l’An",halloween:'Halloween',valentine:'Saint-Valentin',easter:'Pâques',quebec:'Saint-Jean-Baptiste',canada:'Fête du Canada',birthday:'Bonne fête'};
  const themes = Object.freeze(Object.entries(labels).map(([id,label]) => Object.freeze({id,label})));
  const previewOwners = new Set(['jp.rodrigue86@gmail.com','jprodrigue@groupecdq.com']);
  const normalize = value => String(value||'').trim().toLowerCase();
  function currentOwner() {
    try {
      if (window.parent!==window && parent.cdqPersonalAppearance) return normalize(parent.cdqPersonalAppearance.account());
      if (typeof utilisateurCourantEmail==='string') return normalize(utilisateurCourantEmail);
      return normalize(window.cdqPersonalAppearance?.account?.());
    } catch { return ''; }
  }
  function canPreview(owner) {
    return previewOwners.has(normalize(owner)) && normalize(owner)===currentOwner();
  }
  function easterSunday(year) {
    // Gregorian computus, with integers throughout.
    const a=year%19, b=Math.floor(year/100), c=year%100;
    const d=Math.floor(b/4), e=b%4, f=Math.floor((b+8)/25), g=Math.floor((b-f+1)/3);
    const h=(19*a+b-d-g+15)%30, i=Math.floor(c/4), k=c%4;
    const l=(32+2*e+2*i-h-k)%7, m=Math.floor((a+11*h+22*l)/451);
    const n=h+l-7*m+114;
    return [Math.floor(n/31),n%31+1];
  }
  function scheduled(year,month,day) {
    if(month===1 && day<=3)return ['new-year','winter-'+(year-1)];
    if(month===12){
      const weekday=(new Date(Date.UTC(year,11,23)).getUTCDay()+6)%7;
      if(day>=23-weekday-7)return [day===31?'new-year':'christmas','winter-'+year];
    }
    const [easterMonth,easterDay]=easterSunday(year);
    let id=null;
    if(month===2 && day===14)id='valentine';
    else if(month===easterMonth && day===easterDay)id='easter';
    else if(month===6 && (day===23||day===24))id='quebec';
    else if((month===6 && day===30)||(month===7 && day===1))id='canada';
    else if(month===10 && (day===30||day===31))id='halloween';
    return [id,id && id+'-'+year];
  }
  function roster(owner) {
    if(!owner || currentOwner()!==owner)return [];
    try {
      const source=window.parent!==window && typeof parent.cdqSeasonalRosterV2980==='function' ? parent : window;
      const list=source.cdqSeasonalRosterV2980?.(owner);
      return Array.isArray(list)?list:[];
    } catch { return []; }
  }
  function evaluate({at=new Date(),owner=''}={}) {
    const parts=Object.fromEntries(zone.formatToParts(at).map(({type,value})=>[type,value]));
    const day=parts.year+'-'+parts.month+'-'+parts.day;
    const [calendarTheme,calendarPeriod]=scheduled(+parts.year,+parts.month,+parts.day);
    const account=normalize(owner);
    let greeting='',own=false;
    const peers=[],seen=new Set();
    for(const person of roster(account)){
      const key=normalize(person.email), first=String(person.name||'').trim().split(/\s+/)[0];
      if(!first || (key && seen.has(key)) || +person.month!==+parts.month || +person.day!==+parts.day)continue;
      if(key)seen.add(key);
      if(key && key===account){own=true;greeting='Bonne fête, '+first+' !';}
      else peers.push(first);
    }
    return {day, theme:own?'birthday':calendarTheme, period:own?'birthday-'+day:calendarPeriod, greeting, peers, calendarTheme, calendarPeriod};
  }
  window.cdqSeasonalEngine=Object.freeze({themes,evaluate,canPreview});
})();

// Seasonal decoration is a foreground-only layer. Its switch and individual
// refusals never write the appearance editor's active look or saved profiles.
(() => {
  'use strict';
  const root=document.documentElement;
  const reader=location.pathname.endsWith('/reader-v2525.html');
  const key=user=>'cdqSeasonalParticipation:v1:'+user;
  const trialKey=user=>'cdqSeasonalPreview:v1:'+user;
  const liveKey='cdqSeasonalLive:v1';
  const idList='christmas new-year halloween valentine easter quebec canada birthday'.split(' ');
  const normalize=value=>String(value||'').trim().toLowerCase();
  const read=(store,name)=>{try{return JSON.parse(store.getItem(name)||'null');}catch{return null;}};
  const safeId=id=>idList.includes(id)?id:null;
  const headingSelector='#appHeader,.cdq-workspace-head,[data-cdq-heading-layout-v2675],.cdq-cal-head,.cdq-im-head,.cdq-invoice-head,.deadline-head,.cdq-settings-head-v2967';
  const preferences=user=>{const s=read(localStorage,key(user));return {original:s?.original===true,enabled:s?.enabled===true,restored:s?.restored&&typeof s.restored==='object'?s.restored:{},dismissed:s?.dismissed&&typeof s.dismissed==='object'?s.dismissed:{}};};
  const menu=()=>window.cdqSeasonalEngine;
  function authenticated(){
    if(reader)return '';
    const user=normalize(window.cdqPersonalAppearance?.account?.());
    try{if(typeof cdqAccessState!=='undefined'&&cdqAccessState!=='ready')return '';}catch{return '';}
    return user;
  }
  function mayPreview(owner){return Boolean(owner&&menu()?.canPreview?.(owner)===true);}
  const dayClock=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit'});
  let timer=0,priorUser='',uiState=null,lastReceipt='',ticker=null,started=false,locked=false;
  function wakeAtMidnight(){
    clearTimeout(timer);timer=0;
    if(reader||!uiState?.owner||(!uiState.enabled&&!window.cdqSeasonalTeam2991?.hasSchedule(uiState.owner))||document.hidden)return;
    const now=Date.now(),day=dayClock.format(now);
    let low=now,high=now+27*3600000;
    while(high-low>1000){const mid=Math.floor((low+high)/2);if(dayClock.format(mid)===day)low=mid;else high=mid;}
    timer=setTimeout(refresh,Math.max(100,high-now+150));
  }
  function clearTrial(user){
    if(!user)return;
    try{sessionStorage.removeItem(trialKey(user));}catch{}
  }
  function calculate(){
    const owner=locked?'':authenticated(),engine=menu();
    if(priorUser&&priorUser!==owner)clearTrial(priorUser);
    priorUser=owner;
    if(!owner||!engine)return null;
    const allowed=mayPreview(owner);
    if(!allowed)clearTrial(owner);
    const prefs=preferences(owner);
    let trial=allowed?safeId(read(sessionStorage,trialKey(owner))):null;
    const today=prefs.enabled?engine.evaluate({at:new Date(),owner})||{}:{};
    const team=window.cdqSeasonalTeam2991?.evaluate({owner,at:new Date()})||{theme:null,configured:[]};
    const configured=new Set(team.configured||[]);
    let personal=safeId(today.theme);
    if(configured.has(personal))personal=today.calendarTheme!==personal&&!configured.has(today.calendarTheme)?safeId(today.calendarTheme):null;
    const actual=safeId(team.theme||personal),isTeam=!!team.theme;
    const period=String(isTeam?team.period:(personal===today.calendarTheme?today.calendarPeriod:today.period)||today.day||'');
    if(trial&&!engine.themes.some(t=>t.id===trial)){clearTrial(owner);trial=null;}
    const dismissed=Boolean(actual&&period&&prefs.dismissed[actual]===period);
    // Une réactivation explicite ne désactive jamais la préférence générale du compte.
    const restored=Boolean(actual&&period&&prefs.restored[actual]===period);
    const effective=trial||((prefs.original&&!restored)||dismissed?null:actual);
    const peers=trial?(trial==='birthday'?['Camille (aperçu)','Alex (aperçu)']:[]):!prefs.original&&prefs.enabled&&Array.isArray(today.peers)?today.peers.filter(v=>typeof v==='string'&&v.trim()):[];
    const greeting=trial==='birthday'?'Bonne fête, Jean-Pierre !':(!trial&&effective==='birthday'?String(today.greeting||'Bonne fête !'):'');
    return {owner,day:dayClock.format(Date.now()),original:prefs.original,enabled:prefs.enabled,allowed,trial,theme:effective,actual,period,dismissed,greeting,peers,team:isTeam};
  }
  function readerState(){
    let owner='';try{owner=normalize(localStorage.getItem('cdqLastUnlockEmailV2511'));}catch{}
    if(!owner)return null;
    // The reader consumes the last display decision of the verified Selector session.
    // Reading a saved address by itself never authorizes an off-calendar preview.
    try{
      const hosts=window.parent===window?[]:[parent,parent.document.querySelector('#app')?.contentWindow];
      for(const host of hosts){
        if(host?.cdqSeasonalUI?.getReaderState){
          const decision=host.cdqSeasonalUI.getReaderState(owner);
          return decision?.owner===owner?decision:null;
        }
      }
    }catch{}
    const last=read(sessionStorage,liveKey);if(last?.owner!==owner||last.day!==dayClock.format(Date.now()))return null;
    if(last.trial&&!mayPreview(owner))return null;
    return last;
  }
  function storageIssue(node){const s=node?.querySelector('[data-season-status]');if(s)s.textContent='Impossible de conserver cette préférence sur l’appareil.';}
  function mutate(action){
    const owner=authenticated();if(!owner||owner!==uiState?.owner)return;
    const prefs=preferences(owner);
    try{action(owner,prefs);localStorage.setItem(key(owner),JSON.stringify(prefs));}
    catch{controls();storageIssue(document.querySelector('[data-season-card]'));return;}
    refresh();
  }
  function setPreview(id){
    const owner=authenticated();if(!mayPreview(owner)||!menu().themes.some(t=>t.id===id))return;
    try{sessionStorage.setItem(trialKey(owner),JSON.stringify(id));}catch{storageIssue(document.querySelector('[data-season-card]'));return;}
    refresh();
  }
  function stopPreview(){const owner=authenticated();if(owner)clearTrial(owner);refresh();}
  function el(tag,text,attrs={}){
    const n=document.createElement(tag);if(text)n.textContent=text;
    for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);
    return n;
  }
  function button(text,fn,attrs){const b=el('button',text,{type:'button',...attrs});b.addEventListener('click',fn);return b;}
  const label=id=>menu()?.themes.find(t=>t.id===id)?.label||'';
  // Ces fonctions partagent la décision du calendrier. Aucune écriture dans le calendrier d’équipe.
  function seasonRow(id){
    const row=el('div',null,{'data-season-row':id});
    const image=el('img',null,{alt:'',width:192,height:40,loading:'lazy',decoding:'async',
      src:'./assets/themes/scenes-3000/'+(id==='christmas'?'winter':'october')+'-banner.webp'});
    const info=el('div');
    info.append(el('strong',label(id)),el('small',null,{'data-season-state':''}));
    row.append(image,info);
    return row;
  }
  function toggleSeasonPeriod(){
    // Le compte, la date du Québec ou la décision d’équipe ont pu changer depuis le rendu.
    const shown=uiState,now=calculate();
    if(!now||!shown||!now.actual||!now.period||now.trial||
       ['owner','actual','period','dismissed','original','theme'].some(k=>shown[k]!==now[k])){
      refresh();
      return;
    }
    mutate((_owner,prefs)=>{
      if(!now.theme){
        delete prefs.dismissed[now.actual];
        if(now.original)prefs.restored[now.actual]=now.period;
      }else{
        delete prefs.restored[now.actual];
        prefs.dismissed[now.actual]=now.period;
      }
    });
  }
  function updateSeasonRows(section,state){
    const action=section.querySelector('[data-season-period]');
    const actionable=Boolean(!state.trial&&state.actual&&state.period);
    let target=null;
    for(const row of section.querySelectorAll('[data-season-row]')){
      const id=row.dataset.seasonRow,selected=state.actual===id;
      const note=state.trial===id?'Essai en cours':state.theme===id?
        (state.team?'Actif pour l’équipe':'Actif'):
        selected&&state.original&&!state.trial?'Thème habituel conservé':
        selected&&state.dismissed&&!state.trial?'Masqué pour cette période':'Inactif';
      const mode=state.theme===id?'active':selected&&!state.trial?'hidden':'inactive';
      if(row.dataset.seasonMode!==mode)row.dataset.seasonMode=mode;
      const output=row.querySelector('[data-season-state]');
      if(output.textContent!==note)output.textContent=note;
      if(actionable&&selected)target=row;
    }
    // Conserver la commande ponctuelle des autres fêtes actives, sans entrée permanente.
    if(actionable){
      const prompt=!state.theme?'Réactiver pour cette période':'Masquer pour cette période';
      if(action.textContent!==prompt)action.textContent=prompt;
      action.setAttribute('role','switch');
      action.setAttribute('aria-checked',String(Boolean(state.theme)));
      action.setAttribute('aria-label','Décor de '+label(state.actual)+' pour cette période');
      action.title=prompt;
      if(target&&action.parentNode!==target)target.append(action);
      if(!target&&action.parentNode.id!=='cdqSeasonGeneral')section.querySelector('#cdqSeasonHelp').before(action);
    }
    action.hidden=!actionable;
  }

  function card(){
    const panel=document.getElementById('cdq-settings-panel-appearance');if(!panel)return null;
    let section=panel.querySelector('[data-season-card]');
    if(section)return section;
    section=el('section',null,{'data-season-card':'',class:'cdq-season-card'});
    const title=el('h3','Fêtes et anniversaires');
    const original=el('input',null,{type:'checkbox',role:'switch','data-season-original':'','aria-describedby':'cdqSeasonHelp'});
    original.addEventListener('change',()=>mutate((owner,prefs)=>{
      prefs.original=original.checked;
      prefs.restored={};
      if(prefs.original)clearTrial(owner);
    }));
    const opt=el('label',null,{class:'cdq-season-switch'});
    opt.append(original,el('span','Garder mon thème habituel, même pendant les fêtes'));
    const control=el('input',null,{type:'checkbox',role:'switch','data-season-switch':'','aria-describedby':'cdqSeasonHelp'});
    control.addEventListener('change',e=>mutate((owner,prefs)=>{prefs.enabled=e.target.checked;if(!prefs.enabled)clearTrial(owner);}));
    const l=el('label',null,{class:'cdq-season-switch'});l.append(control,el('span','Activer mon calendrier personnel'));
    const help=el('p','Ces choix s’appliquent à votre compte sur cet appareil. À la fin de la période, votre thème habituel revient. Le thème habituel masque aussi les décors de l’équipe.',{id:'cdqSeasonHelp'});
    const status=el('small',null,{role:'status','data-season-status':''});
    const period=button('',toggleSeasonPeriod,{'data-season-period':'',hidden:''});
    const general=el('div',null,{'data-season-general':'',id:'cdqSeasonGeneral'});
    general.append(seasonRow('christmas'),seasonRow('halloween'),opt,l,status,period,help);
    section.append(title,general);
    const entry=panel.querySelector('[data-personal-entry]');if(entry)entry.after(section);else panel.prepend(section);
    return section;
  }
  function controls(){
    if(reader)return;
    if(!uiState?.owner){
      document.querySelector('[data-season-card]')?.remove();
      return;
    }
    const section=card();if(!section)return;
    const state=uiState,enabled=!!state?.enabled,sw=section.querySelector('[data-season-switch]');
    section.querySelector('[data-season-original]').checked=state.original;
    sw.checked=enabled;sw.disabled=!state.owner;
    const status=section.querySelector('[data-season-status]');
    const message=state.original&&!state.trial?(state.theme?'Décor réactivé pour cette période · '+label(state.theme):'Thème habituel conservé pour ce compte sur cet appareil.'):state?.trial?'Mode essai · '+label(state.trial):state?.team?(state.dismissed?'Décor d’équipe masqué pour cette période.':'Décor pour l’équipe · '+label(state.actual)):enabled?(state.theme?'Décor actif · '+label(state.theme):state.dismissed?'Décor masqué pour cette période.':'Calendrier activé.'):'Décors automatiques désactivés.';
    if(status.textContent!==message)status.textContent=message;
    updateSeasonRows(section,state);
    let privateTab=section.querySelector('[data-season-private]'),tabs=section.querySelector('[data-season-tabs]');
    const general=section.querySelector('[data-season-general]');
    if(!state.allowed){
      privateTab?.remove();tabs?.remove();general.hidden=false;
      general.removeAttribute('role');general.removeAttribute('aria-labelledby');
      return;
    }
    if(!privateTab){
      tabs=el('div',null,{'data-season-tabs':'',role:'tablist','aria-label':'Options des fêtes'});
      privateTab=el('div',null,{'data-season-private':'',id:'cdqSeasonPrivate',role:'tabpanel','aria-labelledby':'cdqSeasonTrialTab'});
      general.setAttribute('role','tabpanel');general.setAttribute('aria-labelledby','cdqSeasonGeneralTab');
      function chooseTab(trial){
        general.hidden=trial;privateTab.hidden=!trial;
        const items=[...tabs.children];items.forEach((t,i)=>{const chosen=trial===Boolean(i);t.setAttribute('aria-selected',String(chosen));t.tabIndex=chosen?0:-1;});
      }
      const genButton=button('Calendrier',()=>chooseTab(false),{role:'tab',id:'cdqSeasonGeneralTab','aria-controls':'cdqSeasonGeneral'});
      const trialButton=button('Essais personnels',()=>chooseTab(true),{role:'tab',id:'cdqSeasonTrialTab','aria-controls':'cdqSeasonPrivate'});
      tabs.append(genButton,trialButton);tabs.onkeydown=e=>{if(!['ArrowRight','ArrowLeft','Home','End'].includes(e.key))return;e.preventDefault();const trial=e.key==='End'||e.key!=='Home'&&e.target===genButton;chooseTab(trial);(trial?trialButton:genButton).focus();};
      privateTab.append(el('p','L’essai s’applique uniquement à vos écrans jusqu’à ce que vous l’arrêtiez. Il ne change pas le thème de l’équipe.'));
      const draw=el('div',null,{class:'cdq-season-trials',role:'group','aria-label':'Thème à essayer'});
      const pick=id=>{privateTab.dataset.choice=id;for(const b of draw.children)b.setAttribute('aria-pressed',String(b.dataset.trialId===id));};
      for(const t of menu().themes)if(safeId(t.id)){
        const b=button('',()=>pick(t.id),{'data-trial-id':t.id});
        b.append(el('i',null,{class:'cdq-season-swatch','data-season-art':t.id,'aria-hidden':'true'}),el('span',t.label));draw.append(b);
      }
      pick(state.trial||'christmas');
      privateTab.append(draw,button('Essayer pour moi',()=>setPreview(privateTab.dataset.choice),{'data-trial-start':''}),button('Arrêter l’essai',stopPreview,{'data-trial-stop':''}));
      general.before(tabs);section.append(privateTab);chooseTab(Boolean(state.trial));
    }
    privateTab.querySelector('[data-trial-stop]').disabled=!state.trial;
  }
  function emblems(){
    // Christmas is drawn by the shared 29.91 chrome controller on every page.
    if(uiState?.theme==='christmas')return;
    if(reader)return;
    const enabled=!!uiState?.theme,christmas=uiState?.theme==='christmas';
    const banner=document.getElementById('appHeader');
    function ornament(host,cls){
      if(!host.querySelector(':scope>.'+cls.replaceAll(' ','.')))host.append(el('i',null,{class:cls,'aria-hidden':'true'}));
    }
    if(enabled&&banner){
      ornament(banner,'cdq-season-emblem');
      ornament(banner,'cdq-season-wing is-left');
      ornament(banner,'cdq-season-wing is-right');
    }else banner?.querySelectorAll(':scope>.cdq-season-emblem,:scope>.cdq-season-wing').forEach(n=>n.remove());

    // Keep the approved lower navigation artwork and all other seasonal themes.
    // Christmas home ornaments belong to the SVG drawing, not its whole button.
    const targets='.bottom-nav-item,[data-cdq-heading-icon-v2675]'+(christmas?'':',#cdqTopActionsV2204>button:first-of-type,#cdqClientActionsV2640>button:last-of-type');
    const hosts=new Set(enabled?document.querySelectorAll(targets):[]);
    for(const host of document.querySelectorAll('.cdq-season-corner-host'))if(!hosts.has(host)){
      host.querySelector(':scope>.cdq-season-corner')?.remove();host.classList.remove('cdq-season-corner-host');
    }
    for(const host of hosts){host.classList.add('cdq-season-corner-host');ornament(host,'cdq-season-corner');}

    const ns='http://www.w3.org/2000/svg';
    function svgNode(tag,attrs,parent){
      const n=document.createElementNS(ns,tag);
      for(const [k,v]of Object.entries(attrs)){
        n.setAttribute(k,String(v));
        if(['fill','stroke','stroke-width'].includes(k))n.style.setProperty(k,String(v),'important');
      }
      parent.append(n);return n;
    }
    function snow(parent,x,y,sx,sy){
      const g=svgNode('g',{transform:`translate(${x} ${y}) scale(${sx} ${sy})`},parent);
      svgNode('path',{fill:'#85b8d7',stroke:'none',d:'M1 21Q4 13 11 14Q16 6 24 10Q31 4 40 10L47 14Q44 20 38 16Q33 14 31 19Q28 24 26 18Q22 15 18 18Q13 22 11 19Q6 18 1 23Z'},g);
      svgNode('path',{fill:'#f7fdff',stroke:'none',d:'M2 20Q4 12 11 13Q16 5 24 9Q30 3 39 9L46 13Q41 15 37 13Q34 12 30 16Q25 19 23 15Q19 14 15 17Q11 18 8 17Z'},g);
    }
    function hat(parent,x,y,width,height,index){
      const g=svgNode('g',{transform:`translate(${x} ${y}) scale(${width/100} ${height/100})`,'data-cdq-winter-hat':index},parent);
      const defs=svgNode('defs',{},g),id='cdqWinterHatV2989-'+index;
      const gradient=svgNode('linearGradient',{id,x1:'0%',y1:'0%',x2:'100%',y2:'80%'},defs);
      for(const [offset,color]of [['0%','#ff6574'],['48%','#d12c4a'],['100%','#80142d']])svgNode('stop',{offset,'stop-color':color},gradient);
      svgNode('path',{fill:'url(#'+id+')',stroke:'none',d:'M8 73C7 40 19 16 48 13C76 9 93 31 92 73Z'},g);
      svgNode('path',{fill:'none',stroke:'#ef7180','stroke-width':'2.2',d:'M25 67Q21 36 37 23M43 66Q38 38 47 21M61 66Q62 39 57 22M78 67Q83 42 69 25'},g);
      svgNode('ellipse',{cx:49,cy:13,rx:12,ry:12,fill:'#f8ffff',stroke:'none'},g);
      svgNode('path',{fill:'#a5cee0',stroke:'none',d:'M5 69Q49 62 95 69L94 87Q49 91 6 86Z'},g);
      svgNode('path',{fill:'#f7fdff',stroke:'none',d:'M5 67Q49 60 95 67L95 80Q48 85 5 79Z'},g);
    }
    for(const button of document.querySelectorAll('#cdqTopActionsV2204>button:not(#cdqTopDisplayButtonV2204),#cdqClientActionsV2640>button')){
      const first=button.firstElementChild,art=first?.matches('svg')?first:first?.querySelector('svg');
      if(!art)continue;
      let overlay=art.querySelector(':scope>[data-cdq-christmas-overlay]');
      if(!christmas){overlay?.remove();continue;}
      const kind=art.dataset.hdArtworkV2963||art.dataset.actionIcon||art.dataset.cdqHomeIcon||'generic';
      const metal=!!art.querySelector('image[href*="/theme-blue-2965/"]');
      const signature=kind+'|'+metal;
      if(overlay?.dataset.christmasSignature===signature)continue;
      overlay?.remove();
      const vb=art.viewBox.baseVal,w=vb.width||512,h=vb.height||512;
      overlay=svgNode('g',{'data-cdq-christmas-overlay':kind,'data-christmas-signature':signature,'aria-hidden':'true',transform:`translate(${vb.x} ${vb.y}) scale(${w/512} ${h/512})`},art);
      if(kind==='portal'&&metal){
        hat(overlay,237,0,174,105,'back');hat(overlay,83,86,157,104,'front');
      }else{
        const placements={offline:[154,54,4.25,1.8],note:[100,18,6.5,2],photo:[110,20,6,2],newfolder:[81,66,7.3,2],list:[185,4,3,1.8],report:[93,30,6.7,2]};
        snow(overlay,...(metal&&placements[kind]||[70,0,7.8,2.2]));
      }
    }

    let field=banner?.querySelector(':scope>.cdq-banner-snow-v2989');
    if(!christmas||!banner){field?.remove();return;}
    if(!field){
      field=el('span',null,{class:'cdq-banner-snow-v2989','aria-hidden':'true'});
      for(let i=0;i<12;i++){
        const flake=el('i',null,{class:'cdq-banner-flake-v2989'});
        const values={'--flake-x':(4+i*8)+'%','--flake-size':(8+i%4)+'px','--flake-duration':(6+i%5*.7)+'s','--flake-delay':(-i*.83)+'s','--flake-drift':(i%2?12:-8)+'px','--flake-rest':(12+(i*19)%72)+'%'};
        for(const [k,v]of Object.entries(values))flake.style.setProperty(k,v);
        field.append(flake);
      }
      banner.append(field);
    }
    const height=Math.max(30,banner.clientHeight-11)+'px';
    if(field.style.getPropertyValue('--cdq-snow-height')!==height)field.style.setProperty('--cdq-snow-height',height);
    root.toggleAttribute('data-cdq-season-hidden',document.hidden);
  }
  function hostForTicker(){
    if(reader){
      // Remain in the Options menu. The PDF canvas, form widgets and report data retain their geometry.
      return document.getElementById('more');
    }
    const visible=node=>node&&!node.hidden&&node.getClientRects().length>0&&getComputedStyle(node).visibility!=='hidden';
    const route=root.dataset.cdqWorkspace||'home';
    const pages={settings:'cdqSettingsModalV2294',dossier:'cdqDrivePageV2638',favorites:'cdqDrivePageV2638',calcul:'cdqCalculPageV2638',opportunities:'cdqOpportunitiesPageV2638',opportunityBoard:'cdqOpportunityBoardV2721',report:'cdqReportOverlayV2578',calibration:'cdqCalibrationDialogV2565',inventory:'cdqInventoryModernV2592',catalog:'cdqCatalogPageV2721',invoices:'cdqInvoicePageV2590',trash:'cdqTrashPageV2713'};
    const page=document.getElementById(pages[route]||'');
    if(visible(page)){
      if(route==='settings'){
        const tab=[...page.querySelectorAll('[id^="cdq-settings-panel-"]')].find(visible);
        if(tab)return tab.querySelector('[data-season-card]')||tab;
      }
      const panel=page.querySelector('.cdq-settings-v2294,.cdq-cal-shell,.cdq-im-shell,.cdq-invoice-shell,.cdq-workspace-body,.cdq-modal-body');
      return panel||page;
    }
    return document.querySelector('.m5-files')||document.getElementById('filesContainer')?.parentElement||null;
  }
  function showTicker(){
    const s=uiState,peers=s?.peers||[],show=!!(s?.trial||s?.greeting||peers.length);
    if(!show){ticker?.remove();ticker=null;return;}
    if(!ticker){ticker=el('aside',null,{'data-cdq-season-ticker':'','aria-label':'Annonce de fête'});}
    const host=hostForTicker();if(!host)return;
    if(ticker.parentElement!==host)host.append(ticker);
    const preview=s.trial?'Mode essai · '+label(s.trial):'';
    const text=peers.length?'Aujourd’hui, c’est la fête de '+peers.join(' et ')+' !':'';
    const sig=[preview,s.greeting,text].join('|');if(ticker.dataset.announcement===sig)return;
    ticker.dataset.announcement=sig;ticker.replaceChildren();
    if(preview)ticker.append(el('strong',preview));
    if(s.greeting)ticker.append(el('span',s.greeting));
    if(text){
      const band=el('span',null,{class:'cdq-season-scroll','aria-label':text});
      const bandText=el('span',text,{'aria-hidden':'true'});band.append(bandText);ticker.append(band);
    }
    if(preview&&!reader)ticker.append(button('Arrêter l’essai',stopPreview,{'data-quick-stop':''}));
  }
  function refresh(){
    if(!started)return;
    uiState=reader?readerState():calculate();
    const effect=safeId(uiState?.theme);
    if(effect){if(root.dataset.cdqSeason!==effect)root.dataset.cdqSeason=effect;}else if(root.hasAttribute('data-cdq-season'))root.removeAttribute('data-cdq-season');
    root.toggleAttribute('data-cdq-season-preview',!!uiState?.trial);
    if(!reader){
      const receipt=uiState?JSON.stringify({owner:uiState.owner,day:uiState.day,theme:uiState.theme,trial:uiState.trial,greeting:uiState.greeting,peers:uiState.peers}):'';
      if(receipt!==lastReceipt){lastReceipt=receipt;try{if(receipt)sessionStorage.setItem(liveKey,receipt);else sessionStorage.removeItem(liveKey);}catch{}
        for(const frame of document.querySelectorAll('#legacy-pdf-reader,#cdqReaderFrame')){try{frame.contentWindow?.cdqSeasonalUI?.refresh?.();}catch{}}
      }
      controls();
    }
    showTicker();emblems();wakeAtMidnight();
  }
  function start(){
    if(started)return;started=true;
    if(reader)window.cdqSeasonalUI=Object.freeze({refresh});
    if(!reader){
      window.cdqSeasonalUI=Object.freeze({getReaderState(owner){return authenticated()===normalize(owner)&&uiState?.owner===normalize(owner)?{owner:uiState.owner,theme:uiState.theme,trial:uiState.trial,greeting:uiState.greeting,peers:uiState.peers}:null;},refresh});
      window.addEventListener('cdq:access-ready',()=>{locked=false;refresh();});
      window.addEventListener('cdq:access-state-v2527',e=>{locked=e.detail!=='ready';refresh();});
      window.addEventListener('cdq:settings-opened',refresh);
      window.addEventListener('cdq:seasonal-roster',refresh);
      window.addEventListener('cdq:seasonal-team',refresh);
      document.addEventListener('click',e=>{if(e.target.closest?.('[id^="cdq-settings-tab-"]'))queueMicrotask(refresh);},true);
      let frame=0;
      function scheduleDecor(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;emblems();showTicker();});}
      document.addEventListener('click',()=>{if(uiState?.theme||ticker)scheduleDecor();},true);
      window.addEventListener('resize',scheduleDecor,{passive:true});
      new MutationObserver(scheduleDecor).observe(root,{attributes:true,attributeFilter:['data-cdq-workspace','data-cdq-icon-style']});
      new MutationObserver(records=>{if(!uiState?.theme&&!ticker)return;if(records.some(r=>Array.from(r.addedNodes).some(n=>n.nodeType===1&&(n.matches(headingSelector+',.bottom-nav-item,[data-cdq-heading-icon-v2675],svg[data-action-icon]')||n.querySelector(headingSelector+',.bottom-nav-item,[data-cdq-heading-icon-v2675],svg[data-action-icon]')))))scheduleDecor();}).observe(document.body,{subtree:true,childList:true});
    }
    window.addEventListener('storage',e=>{if(e.key===liveKey&&reader||!reader&&e.key===key(authenticated())||reader&&e.key==='cdqLastUnlockEmailV2511')refresh();});
    document.addEventListener('visibilitychange',()=>{root.toggleAttribute('data-cdq-season-hidden',document.hidden);if(!document.hidden)refresh();else clearTimeout(timer);});
    window.addEventListener('pageshow',refresh);window.addEventListener('focus',refresh);
    refresh();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();

/* CDQ Christmas 29.91: presentation only, shared by Selector and reader chrome. */
(() => {
  'use strict';
  if (window.cdqChristmas2991) return;
  const root = document.documentElement;
  const ns = 'http://www.w3.org/2000/svg';
  const reader = location.pathname.endsWith('/reader-v2525.html');
  const OWN = '[data-cdq-christmas-v2991]';
  const HEADS = '#appHeader'; // Snow belongs to the Balance CDQ banner only.
  const ICONS = 'svg[data-action-icon],svg[data-hd-artwork-v2963],svg[data-cdq-home-icon],svg[data-file-icon],svg[data-close-artwork-v2963],.bottom-nav-item svg,[data-cdq-heading-icon-v2675] svg,[data-personal-file-kind] svg,[data-pc-home-art] svg,#readerTop svg.reader-icon,#formNav svg.reader-icon';
  const IMAGES = '.bottom-nav-item>span>img[src*="theme-blue-2965"],[data-cdq-heading-icon-v2675]>img[src*="theme-blue-2965"],.cdq-deadline-art>img[src*="theme-blue-2965"],img[src*="theme-blue-2965/opportunities.webp"]';
  const SPRITES = '.bottom-nav>.bottom-nav-item>span.cdq-icon-host-v2514:not([data-art-source="vector-v2658"])';
  const READER_CHROME = '#readerTop,#readerNameBar,#more,#formNav,#closeDialog';
  const EXCLUDE = '#viewer,#pages,#viewerContainer,.pdfViewer,.annotationLayer,.textLayer,.page,[data-pdf-page],#cdqPersonalEditor,[data-season-card]';
  const asset = name => new URL('./assets/themes/christmas-2991/'+name+'.svg', document.baseURI).href;
  const opportunityKey2995 = key => ['opportunities','opportunityBoard','opportunity'].includes(key)?'opportunities':key;
  const opportunityImage2995 = img => /(?:^|\/)theme-blue-2965\/opportunities\.webp(?:[?#]|$)/.test(img?.getAttribute('href')||img?.getAttribute('src')||'');
  let active = false, frame = 0, full = false, mutations = null;
  const pending = new Set(), headerHosts = new Set(), imageHosts = new Set(), footerHosts = new Set();
  const spriteHosts = new Map();
  const stats = {flushes:0, icons:0, headerCreates:0};
  const node = (name, attrs, parent, svg = false) => {
    const n = svg ? document.createElementNS(ns,name) : document.createElement(name);
    for (const [k,v] of Object.entries(attrs || {})) n.setAttribute(k,String(v));
    if (parent) parent.append(n);
    return n;
  };
  const allowed = element => !element.closest(EXCLUDE) && (!reader || !!element.closest(READER_CHROME));
  const intersection = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => {
    for (const entry of entries) {
      const layer=entry.target.querySelector(':scope>[data-cdq-christmas-v2991="header"],:scope>.cdq-christmas-garland-2991');
      if (layer) layer.toggleAttribute('data-outside',!entry.isIntersecting);
    }
  }) : null;
  const spriteResize = typeof ResizeObserver === 'function' ? new ResizeObserver(entries => {
    if(active)for(const entry of entries){const button=entry.target.closest('.bottom-nav-item');if(button)schedule(button);}
  }) : null;

  function installStyle() {
    if (document.getElementById('cdqChristmasStyle2991')) return;
    node('link',{id:'cdqChristmasStyle2991',rel:'stylesheet',href:new URL('./christmas-v2991.css',document.baseURI).href},document.head);
  }

  function header(host) {
    if (host.id !== 'appHeader' || !allowed(host) || host.querySelector(':scope>[data-cdq-christmas-v2991="header"]')) return;
    // Nested heading aliases name the same visual header: decorate its outside once.
    if (host.parentElement?.closest(HEADS)) return;
    host.classList.add('cdq-christmas-header-2991');
    headerHosts.add(host);
    const layer = node('span',{'data-cdq-christmas-v2991':'header','aria-hidden':'true'},host);
    if (host.id === 'appHeader') {
      for (const side of ['left','right']) {
        node('i',{class:'cdq-christmas-branch-2991','data-decor-kind':'branch','data-side':side},layer);
        node('i',{class:'cdq-christmas-ice-2991','data-decor-kind':'ice','data-side':side},layer);
      }
    }
    const field=node('span',{class:'cdq-snow-field-2991'},layer);
    const count=28;
    for (let i=0;i<count;i++) {
      const flake=node('i',{class:'cdq-snowflake-2991'},field);
      for (const [k,v] of Object.entries({
        '--flake-x':(2+i*96/count)+'%', '--flake-size':(2+(i*3)%8)+'px',
        '--flake-time':(6.8+(i%5)*.65)+'s', '--flake-delay':(-i*.79)+'s',
        '--flake-drift':((i%2?1:-1)*(3+i%4*2))+'px', '--flake-turn':((i*23)%60)+'deg',
        '--flake-rest':(12+(i*31)%73)+'%'
      })) flake.style.setProperty(k,v);
    }
    intersection?.observe(host);
    stats.headerCreates++;
  }

  function hat(parent,x,y,width,height,index) {
    const g=node('g',{transform:`translate(${x} ${y}) scale(${width/100} ${height/100})`,'data-cdq-winter-hat':index},parent,true);
    // Color is explicit because application icon families can inherit SVG fills.
    function part(tag,attrs) { const n=node(tag,attrs,g,true); for(const p of ['fill','stroke','stroke-width'])if(p in attrs)n.style.setProperty(p,attrs[p],'important');return n; }
    part('path',{fill:'#cf2740',stroke:'#f67d83','stroke-width':'1',d:'M7 74C7 42 17 14 47 12C74 8 94 27 93 73Z'});
    part('path',{fill:'none',stroke:'#ff7888','stroke-width':'2.2',d:'M26 66Q21 33 39 21M48 64Q42 33 49 19M71 66Q78 36 66 23'});
    part('ellipse',{cx:49,cy:12,rx:13,ry:12,fill:'#fff',stroke:'none'});
    part('path',{fill:'#9ac5df',stroke:'none',d:'M4 68Q49 61 96 68L94 87Q49 93 6 86Z'});
    part('path',{fill:'#f8ffff',stroke:'none',d:'M4 65Q49 59 96 65L95 79Q49 85 5 78Z'});
  }

  function icon(art) {
    if (!allowed(art) || art.closest(OWN)) return;
    const img=art.querySelector('image[href*="/theme-blue-2965/"]');
    const kind=opportunityImage2995(img)?'opportunities':opportunityKey2995(art.dataset.hdArtworkV2963||art.dataset.actionIcon||art.dataset.cdqHomeIcon||art.dataset.fileIcon||'generic');
    const vb=art.viewBox?.baseVal, w=vb?.width||512,h=vb?.height||512;
    // Metal headings crop the 512-unit image via their viewBox; do not scale
    // the snow to that crop. Register it to the image itself.
    const opportunityGeometry=opportunityImage2995(img)?[img.x.baseVal.value,img.y.baseVal.value,img.width.baseVal.value,img.height.baseVal.value]:null;
    const signature=kind+'|'+Boolean(img)+'|'+[w,h].join('x')+(opportunityGeometry?'|'+opportunityGeometry.join(','):'');
    let overlay=art.querySelector(':scope>[data-cdq-christmas-overlay]');
    if (overlay?.dataset.christmasSignature===signature && overlay.dataset.cdqChristmasV2991==='icon') return;
    overlay?.remove();
    overlay=node('g',{'data-cdq-christmas-overlay':kind,'data-cdq-christmas-v2991':'icon','data-christmas-signature':signature,'aria-hidden':'true',transform:opportunityGeometry?`translate(${opportunityGeometry[0]+(opportunityGeometry[2]-Math.min(opportunityGeometry[2],opportunityGeometry[3]))/2} ${opportunityGeometry[1]+(opportunityGeometry[3]-Math.min(opportunityGeometry[2],opportunityGeometry[3]))/2}) scale(${Math.min(opportunityGeometry[2],opportunityGeometry[3])/512})`:`translate(${vb?.x||0} ${vb?.y||0}) scale(${w/512} ${h/512})`},art,true);
    drawSnow(overlay,kind,!!img);
    stats.icons++;
  }

  function drawSnow(overlay,kind,metal) {
    const icedKey=({photos:'photo',dossier:'folder',newFolder:'newfolder'})[kind]||kind;
    if(metal && ['offline','note','photo','portal','newfolder','list','report','home','deadline','folder','calibration','calcul','inventory'].includes(icedKey)){
      overlay.dataset.cdqIceArt=icedKey;
      node('image',{href:new URL('./assets/themes/home-3002/ice-'+icedKey+'.webp',document.baseURI).href,x:0,y:0,width:512,height:512,preserveAspectRatio:'xMidYMid meet'},overlay,true);
      return;
    }
    const cap=(x,y,width,height,name='snow-cap')=>node('image',{href:asset(name),x,y,width,height,preserveAspectRatio:'none'},overlay,true);
    if (kind==='opportunities' && metal) cap(0,0,512,512,'opportunity-snow');
    else if (kind==='portal' && metal) { hat(overlay,237,0,174,110,'back');hat(overlay,83,82,157,112,'front'); }
    else if (kind==='home' && metal) cap(0,0,512,512,'roof-snow');
    else if (kind==='list' && metal) {
      cap(135,0,242,112);cap(61,86,155,73);cap(296,86,155,73);
      cap(8,272,171,85);cap(333,272,171,85);
    } else {
      const placements={offline:[102,10,302,132],note:[68,0,382,137],photo:[79,0,357,132],newfolder:[53,15,405,140],report:[62,0,368,146],calibration:[111,0,287,111],folder:[69,9,387,132],deadline:[68,0,380,129],calcul:[69,0,382,125],inventory:[90,0,351,127],add:[150,25,214,85]};
      cap(...(metal&&placements[kind]||[66,0,380,122]));
    }
  }

  const covered=()=>!reader&&root.classList.contains('cdq-workspace-reader-open');
  function spriteSnow(host) {
    if(covered()||!allowed(host))return;
    const button=host.parentElement;
    const key=host.dataset.cdqHomeIconKey||button.dataset.cdqNavKey||'generic';
    const kind=key==='fav'?'favorite':opportunityKey2995(key),metal=host.dataset.artSource==='hd-v2963';
    const signature=kind+'|'+metal;
    let layer=button.querySelector(':scope>.cdq-christmas-sprite-snow-2991');
    if(layer?.dataset.christmasSignature!==signature){
      layer?.remove();
      // The historical renderer empties this span and paints its icon in ::after.
      // Keep the seasonal layer beside that span, outside its hidden descendants.
      layer=node('i',{class:'cdq-christmas-sprite-snow-2991','data-cdq-christmas-v2991':'sprite-icon','data-cdq-snow-kind':kind,'data-christmas-signature':signature,'aria-hidden':'true'},button);
      const svg=node('svg',{viewBox:'0 0 512 512',preserveAspectRatio:'xMidYMid meet',focusable:'false','aria-hidden':'true'},layer,true);
      svg.style.setProperty('width','100%','important');svg.style.setProperty('height','100%','important');
      const overlay=node('g',{'data-cdq-christmas-overlay':kind,'data-cdq-christmas-v2991':'icon','aria-hidden':'true'},svg,true);
      drawSnow(overlay,kind,metal);
    }
    if(!spriteHosts.has(button)){
      spriteHosts.set(button,host);button.classList.add('cdq-christmas-sprite-host-2991');
      spriteResize?.observe(button);spriteResize?.observe(host);
    }
    const box=host.getBoundingClientRect(),parentBox=button.getBoundingClientRect();
    const scaleX=button.offsetWidth?parentBox.width/button.offsetWidth:1,scaleY=button.offsetHeight?parentBox.height/button.offsetHeight:1;
    const size=box.height/(scaleY||1);
    layer.hidden=!(size>0&&box.width>0);
    if(layer.hidden)return;
    const positions={left:(box.x-parentBox.x)/(scaleX||1)+(box.width/(scaleX||1)-size)/2-button.clientLeft,top:(box.y-parentBox.y)/(scaleY||1)-button.clientTop,width:size,height:size};
    for(const[name,value]of Object.entries(positions)){
      const text=(Math.round(value*1000)/1000)+'px';
      if(layer.style.getPropertyValue(name)!==text)layer.style.setProperty(name,text,'important');
    }
  }

  function forgetSprite(button,host) {
    button.querySelector(':scope>.cdq-christmas-sprite-snow-2991')?.remove();
    button.classList.remove('cdq-christmas-sprite-host-2991');
    spriteResize?.unobserve(button);spriteResize?.unobserve(host);spriteHosts.delete(button);
  }

  const opportunityImageHosts2995=new Map();
  const opportunityResize2995=typeof ResizeObserver==='function'?new ResizeObserver(entries=>{
    if(!active)return;
    for(const {target} of entries){const img=opportunityImageHosts2995.get(target)||target;if(opportunityImage2995(img)&&img.isConnected)schedule(img);}
  }):null;
  function imageSnow(img) {
    const host=img.parentElement;
    if (!host || !allowed(img)) return;
    let layer=host.querySelector(':scope>.cdq-christmas-image-snow-2991');
    const special=opportunityImage2995(img);
    if(!layer){
      host.classList.add('cdq-christmas-image-host-2991');imageHosts.add(host);
      layer=node('i',{class:'cdq-christmas-image-snow-2991','data-cdq-christmas-v2991':'image-icon','aria-hidden':'true'},host);
    }
    if(!special){
      if(layer.dataset.cdqSnowKind==='opportunities'){
        delete layer.dataset.cdqSnowKind;
        for(const key of ['left','top','width','height'])layer.style.removeProperty(key);
        layer.hidden=false;
        const previous=opportunityImageHosts2995.get(host);
        if(previous)opportunityResize2995?.unobserve(previous);
        opportunityResize2995?.unobserve(host);opportunityImageHosts2995.delete(host);
      }
      return;
    }
    layer.dataset.cdqSnowKind='opportunities';
    if(opportunityImageHosts2995.get(host)!==img){
      const old=opportunityImageHosts2995.get(host);if(old)opportunityResize2995?.unobserve(old);
      opportunityImageHosts2995.set(host,img);opportunityResize2995?.observe(host);opportunityResize2995?.observe(img);
    }
    const box=img.getBoundingClientRect(),parent=host.getBoundingClientRect(),sx=host.offsetWidth?parent.width/host.offsetWidth:1,sy=host.offsetHeight?parent.height/host.offsetHeight:1;
    const w=box.width/(sx||1),h=box.height/(sy||1),size=Math.min(w,h);
    layer.hidden=!(size>0);
    if(layer.hidden)return;
    const positions={left:(box.x-parent.x)/(sx||1)+(w-size)/2-host.clientLeft,top:(box.y-parent.y)/(sy||1)+(h-size)/2-host.clientTop,width:size,height:size};
    for(const [key,value] of Object.entries(positions)){const px=Math.round(value*1000)/1000+'px';if(layer.style.getPropertyValue(key)!==px)layer.style.setProperty(key,px,'important');}
  }

  function footer(host) {
    if (reader || host.querySelector(':scope>.cdq-christmas-garland-2991')) return;
    const ends=[...host.children].filter(n=>n.tagName==='SPAN');
    if (ends.length!==2) return;
    host.classList.add('cdq-christmas-footer-2991');
    footerHosts.add(host);intersection?.observe(host);
    ends.forEach((end,index)=>node('i',{class:'cdq-christmas-trees-2991','data-cdq-christmas-v2991':'trees','data-tree-count':'3','data-side':index?'right':'left','aria-hidden':'true'},end));
    const garland=node('i',{class:'cdq-christmas-garland-2991','data-cdq-christmas-v2991':'garland','data-orientation':'horizontal','aria-hidden':'true'},host);
    for(let i=0;i<5;i++){
      const sprig=node('i',{class:'cdq-christmas-garland-sprig-2991'},garland);
      sprig.style.setProperty('--sprig-x',(6+i*20)+'%');
    }
    const wire=node('svg',{viewBox:'0 0 1000 26',preserveAspectRatio:'none',class:'cdq-christmas-wire-2991'},garland,true);
    node('path',{d:'M0 6Q42 19 84 6T168 6T252 6T336 6T420 6T504 6T588 6T672 6T756 6T840 6T924 6T1008 6',fill:'none',stroke:'#9c8557','stroke-width':'1.2','vector-effect':'non-scaling-stroke'},wire,true);
    for(let i=0;i<17;i++) {
      const lamp=node('i',{class:'cdq-christmas-light-2991'},garland);
      lamp.style.setProperty('--light-x',(1.2+i*6.1)+'%');
      const colors=[['#ff4148','#fa152c'],['#49ee71','#13bd35'],['#59aaff','#1874ff']];
      const [color,glow]=colors[i%colors.length];lamp.style.setProperty('--lamp-color',color);lamp.style.setProperty('--lamp-glow',glow);
      lamp.style.setProperty('--light-y',(i%2?6:10)+'px');
      lamp.style.setProperty('--light-time',(3.2+i%4*.45)+'s');
      lamp.style.setProperty('--light-delay',(-i*.38)+'s');
    }
  }

  function scan(scope) {
    if (!scope || scope.nodeType!==1 || !scope.isConnected || scope.closest(OWN) || scope.closest(EXCLUDE)) return;
    const visit=(selector,fn)=>{if(scope.matches(selector))fn(scope);scope.querySelectorAll(selector).forEach(fn);};
    visit(HEADS,header); if(reader){visit(ICONS,icon);visit(IMAGES,imageSnow);visit(SPRITES,spriteSnow);}
    if(!reader)visit('.brand-footer',footer);
  }
  function flush() {
    frame=0;if(!active||document.hidden)return;
    if(covered()){full=true;pending.clear();return;}
    for(const host of headerHosts)if(!host.isConnected){intersection?.unobserve(host);headerHosts.delete(host);}
    for(const host of imageHosts)if(!host.isConnected||!host.querySelector(':scope>img[src*="theme-blue-2965"]')){
      host.querySelector(':scope>.cdq-christmas-image-snow-2991')?.remove();
      host.classList.remove('cdq-christmas-image-host-2991');imageHosts.delete(host);
    }
    for(const host of footerHosts)if(!host.isConnected){intersection?.unobserve(host);footerHosts.delete(host);}
    for(const[button,host]of spriteHosts)if(!button.isConnected||host.parentElement!==button||!host.matches(SPRITES))forgetSprite(button,host);
    for(const [host,img] of opportunityImageHosts2995)if(!host.isConnected||img.parentElement!==host||!opportunityImage2995(img)){opportunityResize2995?.unobserve(host);opportunityResize2995?.unobserve(img);opportunityImageHosts2995.delete(host);}
    stats.flushes++;
    if(full){full=false;pending.clear();if(reader)document.querySelectorAll(READER_CHROME).forEach(scan);else scan(document.body);}else {const list=[...pending];pending.clear();list.forEach(scan);}
  }
  function schedule(scope=document.body) {
    if(!active)return;
    if(scope===document.body)full=true;else pending.add(scope);
    if(!frame&&!document.hidden&&!covered())frame=requestAnimationFrame(flush);
  }
  function cleanup() {
    mutations?.disconnect();mutations=null;
    if(frame)cancelAnimationFrame(frame);frame=0;full=false;pending.clear();
    document.querySelectorAll(OWN).forEach(n=>n.remove());
    for(const host of headerHosts){intersection?.unobserve(host);host.classList.remove('cdq-christmas-header-2991');}headerHosts.clear();
    for(const host of imageHosts)host.classList.remove('cdq-christmas-image-host-2991');imageHosts.clear();
    opportunityResize2995?.disconnect();opportunityImageHosts2995.clear();
    for(const host of footerHosts){intersection?.unobserve(host);host.classList.remove('cdq-christmas-footer-2991');}footerHosts.clear();
    for(const[button,host]of spriteHosts)forgetSprite(button,host);
    root.removeAttribute('data-cdq-christmas-ready');
  }
  function synchronize() {
    const next=root.dataset.cdqSeason==='christmas';
    if(next===active){if(next)schedule();return;}
    active=next;
    if(!active){cleanup();return;}
    installStyle();
    // Clear only obsolete Christmas artwork. Other seasonal renderers are untouched.
    document.querySelectorAll('.cdq-banner-snow-v2989,.cdq-season-emblem,.cdq-season-wing,.cdq-season-corner,[data-cdq-christmas-overlay]').forEach(n=>n.remove());
    document.querySelectorAll('.cdq-season-corner-host').forEach(n=>n.classList.remove('cdq-season-corner-host'));
    root.dataset.cdqChristmasReady='2991';
    mutations=new MutationObserver(records=>{
      for(const r of records){
        if(r.target.nodeType!==1||r.target.closest(OWN)||r.target.closest(EXCLUDE))continue;
        if(r.addedNodes.length&&[...r.addedNodes].every(n=>n.nodeType!==1||n.matches(OWN)))continue;
        const heading=r.target.closest(HEADS);
        if(heading&&!heading.querySelector(':scope>[data-cdq-christmas-v2991="header"]'))schedule(heading);
        const brand=r.target.closest('.brand-footer');
        if(brand&&!brand.querySelector(':scope>.cdq-christmas-garland-2991'))schedule(brand);
        const art=r.target.closest(ICONS);
        if(art&&r.addedNodes.length){schedule(art);continue;}
        for(const n of r.addedNodes){
          if(n.nodeType!==1||n.matches(OWN))continue;
          if(n.matches(HEADS+','+ICONS+','+IMAGES+','+SPRITES+',.brand-footer')||n.querySelector(HEADS+','+ICONS+','+IMAGES+','+SPRITES+',.brand-footer'))schedule(n);
        }
      }
    });
    mutations.observe(document.body,{childList:true,subtree:true});
    schedule();
  }
  function start() {
    new MutationObserver(records=>{
      if(records.some(r=>r.attributeName==='data-cdq-season'))synchronize();
      else if(active)schedule();
    }).observe(root,{attributes:true,attributeFilter:['data-cdq-season','data-cdq-workspace','data-cdq-icon-style']});
    document.addEventListener('visibilitychange',()=>{
      root.toggleAttribute('data-cdq-season-hidden',document.hidden);
      if(!document.hidden&&active)schedule();
    });
    window.addEventListener('pageshow',synchronize,{passive:true});
    if(!reader){
      let wasCovered=covered();
      new MutationObserver(()=>{const next=covered();if(wasCovered&&!next)schedule();wasCovered=next;})
        .observe(root,{attributes:true,attributeFilter:['class']});
    }
    const navigationChanged=()=>{const nav=document.querySelector('.bottom-nav');if(active&&nav)schedule(nav);};
    document.addEventListener('cdq:icons-changed',navigationChanged);
    window.addEventListener('resize',navigationChanged,{passive:true});
    root.toggleAttribute('data-cdq-season-hidden',document.hidden);
    synchronize();
  }
  window.cdqChristmas2991=Object.freeze({refresh:synchronize,diagnostics:()=>({...stats,active,headers:headerHosts.size,sprites:spriteHosts.size,pending:pending.size})});
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();

// The existing seasonal controller resolves the user's calendar and preferences.
(()=>{
  const start=()=>{
    if(!document.getElementById('cdq-scenes-styles-3000')){
      const sheet=document.createElement('link');sheet.id='cdq-scenes-styles-3000';sheet.rel='stylesheet';
      sheet.href=new URL('./home-scenes-3002.css',document.baseURI);document.head.append(sheet);
    }
    import(new URL('./home-scenes-3002.mjs',document.baseURI).href);
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
