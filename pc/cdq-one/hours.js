/* CDQ One • Temps réel en minutes, calendrier du Québec. */
(() => {
  'use strict';
  const check = (ok, msg) => { if (!ok) throw new Error(msg); };
  const epoch = d => Date.parse(d + 'T00:00:00Z');
  const shift = (d, n) => new Date(epoch(d) + n * 86400000).toISOString().slice(0, 10);
  const monday = d => shift(d, -((new Date(epoch(d)).getUTCDay() + 6) % 7));
  const zone = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });
  const minuteCache = new Map();
  // Les deux décalages sont testés pour éviter les heures ambiguës au changement d'heure.
  function instant(date, time) {
    const key = date + 'T' + time;
    if (minuteCache.has(key)) return minuteCache.get(key);
    check(/^\d{4}-\d\d-\d\d$/.test(date) && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time), 'Vérifiez la date et les deux heures.');
    const wall = Date.parse(key + ':00Z');
    check(Number.isFinite(wall) && shift(date, 0) === date, 'Cette date est invalide.');
    let found;
    for (const h of [4, 5]) {
      const at = wall + h * 3600000;
      const f = Object.fromEntries(zone.formatToParts(at).map(p => [p.type, p.value]));
      if (f.year + '-' + f.month + '-' + f.day + 'T' + f.hour + ':' + f.minute !== key) continue;
      check(found === undefined, 'Heure ambiguë lors du retour à l’heure normale. Vérifiez cette plage avec le bureau.');
      found = at / 60000;
    }
    check(found !== undefined, 'Cette heure n’existe pas au passage à l’heure avancée.');
    if (minuteCache.size > 4096) minuteCache.clear();
    minuteCache.set(key, found);
    return found;
  }

  const O = window.One;
  O.localMinute = instant;
  const {route,act,db,save,go,button,link,esc,uid,today,toast,confirmAsk,fmtDate,who,office,notify} = O;
  const fmt = minutes => Math.floor(minutes / 60) + ' h ' + String(minutes % 60).padStart(2, '0');
  const kmText = km => km.toLocaleString('fr-CA', {maximumFractionDigits: 2}) + ' km';
  const kinds = {work:'Sur place',internal:'Interne',out:'Aller',back:'Retour'};
  const name = id => db().users.find(u => u.id === id)?.name || 'Technicien retiré';
  const vehicleName = id => id ? (db().vehicles.find(v => v.id === id)?.name || 'Véhicule retiré') : 'Sans véhicule facturé';
  const sheets = () => db().daySheets || [];
  const findSheet = (v, u) => sheets().find(s => s.visitId === v && s.userId === u);
  O.visitDone = (v,u) => !!findSheet(v,u)?.done;

  // Les retours après minuit conservent la référence de la visite d'origine.
  function bounds(r) {
    check(r.start !== r.end, 'L’heure de fin doit être différente de l’heure de début.');
    const start = instant(r.date,r.start);
    const end = instant(r.end < r.start ? shift(r.date,1) : r.date,r.end);
    check(end > start, 'Vérifiez la durée de la plage.');
    return [start,end];
  }
  function segments(r) {
    const [a,b] = bounds(r);
    if (!r.pauseStart && !r.pauseEnd) return [[a,b]];
    check(r.pauseStart && r.pauseEnd, 'Indiquez le début et la fin de la pause.');
    const at = t => instant(t < r.start ? shift(r.date,1) : r.date,t);
    const x = at(r.pauseStart), y = at(r.pauseEnd);
    check(x >= a && y > x && y <= b && b-a > y-x, 'La pause doit être comprise dans la plage et laisser du temps travaillé.');
    return [[a,x],[y,b]].filter(([s,e])=>e>s);
  }
  function duration(r, from=-Infinity, to=Infinity) {
    return segments(r).reduce((n,[s,e]) => n + Math.max(0, Math.min(e,to) - Math.max(s,from)), 0);
  }
  function overlap(a,b) {
    const [x,y] = bounds(a), [u,v] = bounds(b);
    return x<v && y>u;
  }
  const forScope = (orderId,visitId) => x => x.orderId === orderId && (!visitId || x.visitId === visitId);
  O.totals = (orderId,visitId) => {
    const inScope = forScope(orderId,visitId);
    const out = {minutes:0,travel:0,internal:0,km:0,missing:0,estimates:0,estimatedKm:0,estimatedMinutes:0};
    for (const h of db().hours.filter(inScope)) {
      out.minutes += h.minutes;
      if (h.kind==='out' || h.kind==='back') out.travel += h.minutes;
      if (h.kind==='internal') out.internal += h.minutes;
    }
    for (const t of db().trips.filter(inScope)) {
      if (t.estimate) {
        out.estimatedMinutes += t.minutes * t.userIds.length;
        out.estimatedKm += t.km;
        out.estimates++;
      } else out.km += t.km;
    }
    for (const v of db().visits.filter(v=>v.orderId===orderId && (!visitId || v.id===visitId))) {
      out.missing += v.userIds.filter(u=>!O.visitDone(v.id,u)).length;
    }
    out.km = Math.round(out.km * 100) / 100;
    out.estimatedKm = Math.round(out.estimatedKm * 100) / 100;
    return out;
  };
  function weekRows(user,day) {
    const start = monday(day);
    const before = shift(start,-1), after = shift(start,7);
    const rows = db().hours.filter(r=>r.userId===user && r.date>=before && r.date<after);
    return Array.from({length:7}, (_,i)=>{
      const date = shift(start,i);
      const from = instant(date,'00:00'), to = instant(shift(date,1),'00:00');
      const entries = rows.map(r=>({...r,paid:duration(r,from,to)})).filter(r=>r.paid);
      return {date,entries,minutes:entries.reduce((n,r)=>n+r.paid,0)};
    });
  }
  O.weekMinutes = (u,d) => weekRows(u,d).reduce((n,r)=>n+r.minutes,0);
  function context(p) {
    const o = O.order(p.order), v = O.visit(p.visit);
    if (!o || !v || o.id!==v.orderId || !O.canSee(o.id) || (!office() && !v.userIds.includes(who().id))) return null;
    const ids = {order:o.id,visit:v.id};
    return {o,v,ids,open:o.status==='open',signed:!!O.signed?.(o.id,v.id)};
  }
  const allowed = (c,u) => c.v.userIds.includes(u) && (office() || u===who().id);
  const atVisit = (c,r) => r.visitId===c.v.id && r.orderId===c.o.id;
  const canTrip = (c,t) => c.open && (!c.signed || t.estimate) && (office() || t.userIds.includes(who().id));
  function canEdit(c,r,trip) {
    if (!c?.open) return false;
    return trip ? canTrip(c,r) : !c.signed && !r.tripId && allowed(c,r.userId);
  }
  // Annuler toute approbation touchée, même si le nombre de minutes est inchangé.
  function invalidate(rows) {
    for (const a of db().hourApprovals || []) {
      if (a.status!=='pending' && a.status!=='approved') continue;
      const end = shift(a.week,7);
      if (!rows.some(r=>r.userId===a.userId && r.date>=shift(a.week,-1) && r.date<end &&
        duration(r,instant(a.week,'00:00'),instant(end,'00:00'))>0)) continue;
      a.previous = a.status;
      a.status = 'revised';
      a.revisedAt = new Date().toISOString();
      a.revisedBy = who().id;
      const params = {date:a.week,user:a.userId};
      notify('Heures modifiées pour ' + name(a.userId) + ' · semaine du ' + fmtDate(a.week), 'approvals', params, []);
      notify('Semaine du ' + fmtDate(a.week) + ' à soumettre de nouveau', 'hours', params,[a.userId]);
    }
  }
  function applyEntry(c,old,entry,trip) {
    check(c?.open,'Le bon est en lecture seule.');
    check(!old || (atVisit(c,old) && canEdit(c,old,trip)), 'Cette ligne est verrouillée.');
    check(entry || old, 'Cette ligne n’existe plus.');
    const key = trip ? 'trips' : 'hours';
    const changed = db().hours.filter(r=>old && (trip ? r.tripId===old.id : r.id===old.id));
    const next = [];
    if (entry) {
      check(atVisit(c,entry) && (!old || old.id===entry.id), 'Visite ou ligne invalide.');
      check([c.v.date,shift(c.v.date,1)].includes(entry.date), 'Choisissez la journée de la visite ou le lendemain.');
      check(entry.date<=today() || entry.estimate, 'Les heures réelles ne peuvent pas commencer un jour à venir.');
      entry.minutes = duration(entry);
      if (trip) {
        check(['out','back'].includes(entry.kind) && (!entry.estimate || entry.kind==='back'), 'Seul un retour peut être estimé.');
        check(!c.signed || (entry.kind==='back' && !entry.estimate), 'Après la signature, seul un retour réel est permis.');
        check(!old || old.estimate || !entry.estimate, 'Un trajet confirmé ne peut pas redevenir estimé.');
        check(entry.userIds.length && entry.userIds.every(u=>c.v.userIds.includes(u)) && new Set(entry.userIds).size===entry.userIds.length,
          'Confirmez au moins un occupant de la visite.');
        check(office() || entry.userIds.includes(who().id), 'Sélectionnez votre nom dans les occupants.');
        check(Number.isFinite(entry.km) && entry.km>=0 && entry.km<=5000 && Math.abs(entry.km*100 - Math.round(entry.km*100))<1e-6, 'Indiquez une distance de 0 à 5 000 km, avec deux décimales au plus.');
        check(entry.vehicleId ? c.v.vehicleIds.includes(entry.vehicleId) : entry.km===0, 'Affectez un véhicule à la visite pour compter des kilomètres.');
        for (const t of db().trips) {
          if (old?.id===t.id) continue;
          const sameRide = (t.vehicleId && t.vehicleId===entry.vehicleId) || t.userIds.some(u=>entry.userIds.includes(u));
          if (!sameRide) continue;
          check(!(atVisit(c,t) && (entry.estimate || t.estimate) && t.kind==='back' && entry.kind==='back'), 'Un retour existe déjà. Ouvrez sa fiche pour le confirmer.');
          check(!overlap(t,entry), 'Un trajet existe déjà à cette heure pour le véhicule ou un occupant.');
        }
        if (!entry.estimate) {
          for (const userId of entry.userIds) {
            const {orderId,visitId,date,start,end,kind,minutes,id} = entry;
            const before = changed.find(r=>r.userId===userId);
            next.push({id:before?.id||uid('ht'),tripId:id,userId,orderId,visitId,date,start,end,kind,minutes,
              pauseStart:'',pauseEnd:'',note:vehicleName(entry.vehicleId)});
          }
        }
      } else {
        check(!c.signed && allowed(c,entry.userId) && ['work','internal'].includes(entry.kind), 'Cette feuille est verrouillée.');
        next.push(entry);
      }
      for (const h of next) {
        const clash = db().hours.some(r=>!changed.includes(r) && r.userId===h.userId && overlap(h,r));
        check(!clash, 'Une plage se chevauche pour ' + name(h.userId) + '. Consultez les heures de cette journée.');
      }
    }
    check(entry || !(c.signed && old?.estimate), 'Confirmez ce retour estimé avant de terminer le bon.');
    const touched = [...changed,...next];
    invalidate(touched);
    db().hours = db().hours.filter(r=>!changed.includes(r)).concat(next);
    if (trip) {
      db()[key] = db()[key].filter(t=>t.id!==old?.id);
      if (entry) db()[key].push(entry);
    }
    for (const id of new Set(touched.map(h=>h.userId))) {
      const s = findSheet(c.v.id,id);
      if (s) s.done = false;
      if (id!==who().id) notify(c.o.number + ' · Heures à vérifier', 'time', c.ids, [id]);
    }
  }


  const stack = body => `<div class="stack">${body}</div>`;
  const card = body => `<section class="card stack">${body}</section>`;
  const row = body => `<div class="row">${body}</div>`;
  const split = (a,b) => `<div class="split">${a}${b}</div>`;
  const cols = (a,b) => `<div class="grid2 hr-columns">${stack(a)}${stack(b)}</div>`;
  const inactive = () => card('Cette visite est introuvable ou non affectée à votre compte.' + link('Voir mes bons','orders',{},'','bon'));
  const field = (label, html) => `<label class="field">${label}${html}</label>`;
  const input = (key,label,type,value='',attrs='') => field(label,`<input name="${key}" type="${type}" value="${esc(value||'')}" ${attrs}>`);
  const options = (key,label,items,value) => field(label,`<select name="${key}">${items.map(([id,name])=>
    `<option value="${esc(id)}"${value===id?' selected':''}>${esc(name)}</option>`).join('')}</select>`);
  const twin = (x,y) => `<div class="hr-twin">${x}${y}</div>`;
  const note = (msg,cls='muted') => `<div class="hr-note ${cls}">${msg}</div>`;
  const kpis = (...pairs) => `<div class="hr-kpis">${pairs.map(([title,n])=>`<div><b>${esc(n)}</b><span>${title}</span></div>`).join('')}</div>`;
  const summary = c => {
    const t = O.totals(c.o.id,c.v.id);
    return card(split(`<div><span class="kicker">${esc(fmtDate(c.v.date))}</span><h2>${esc(c.o.number)} · ${esc(c.o.title)}</h2></div>`,link('Voir le bon','order',c.ids,'small','bon'))+
      kpis(['Équipe',fmt(t.minutes)],['Dont route',fmt(t.travel)],['Véhicules',kmText(t.km)])+
      (!c.open ? note('Bon transmis. Les saisies sont en lecture seule.') : c.signed ? note('Rapport conservé. Seuls les retours réels peuvent être ajoutés en complément.','accent') : '')+
      (t.estimates ? note('Retour à confirmer en plus du cumul · '+fmt(t.estimatedMinutes)+' et '+kmText(t.estimatedKm),'warn') : ''));
  };
  const tabs = (c, screen) => `<nav class="hr-tabs" aria-label="Visite">`+[
    ['time','Heures','time'],['trips','Trajets','move'],['dayEnd','Fin de journée','save']
  ].map(([key,label,ic])=>link(label,key,c.ids,key===screen?'primary':'',ic)).join('')+'</nav>';
  const getValue = (el,k) => el.closest('[data-hr]').querySelector(`[name="${k}"]`)?.value.trim()||'';
  const original = (c,trip,id) => db()[trip?'trips':'hours'].find(r=>atVisit(c,r) && r.id===id);
  function entryForm(c,trip,r) {
    const mode = trip?'trips':'time';
    const opts = {...c.ids,mode,id:r?.id||''};
    const users = trip ? c.v.userIds : c.v.userIds.filter(id=>allowed(c,id));
    if (!users.length) return card(note('Affectez une équipe à cette visite pour commencer.') + link('Modifier la visite','appointment',c.ids,'','team'));
    const currentUser = users.includes(who().id) ? who().id : users[0];
    const nextDay = shift(c.v.date,1);
    const title = r ? r.estimate ? 'Confirmer le retour' : trip ? 'Modifier le trajet' : 'Modifier la plage' : trip ? 'Nouveau trajet' : 'Nouvelle plage';
    const kind = trip ? (c.signed||db().trips.some(t=>atVisit(c,t)&&t.kind==='out')?'back':'out') : 'work';
    const allowedKinds = trip ? (c.signed ? ['back'] : ['out','back']) : ['work','internal'];
    const user = !trip ? options('user','Technicien',users.map(id=>[id,name(id)]),r?.userId||currentUser) : '';
    const days = options('date','Jour du départ ou du début',[[c.v.date,fmtDate(c.v.date)],[nextDay,fmtDate(nextDay)]],r?.date||c.v.date);
    const type = options('kind','Activité',allowedKinds.map(id=>[id,kinds[id]]),r?.kind||kind);
    const vehicle = trip ? options('vehicle','Véhicule',[...c.v.vehicleIds.map(id=>[id,vehicleName(id)]),['','Sans véhicule facturé']],r?.vehicleId??c.v.vehicleIds[0]??'') : '';
    const people = trip ? `<fieldset class="hr-people"><legend>Occupants à confirmer</legend>`+users.map(id=>
      `<label><input type="checkbox" name="occupant" value="${esc(id)}" ${(r?r.userIds.includes(id):id===currentUser)?'checked':''}>${esc(name(id))}</label>`).join('')+'</fieldset>' : '';
    const km = trip ? input('km','Distance de ce trajet (km)','text',String(r?.km??(!c.v.vehicleIds.length?0:'')),'inputmode="decimal" maxlength="8" placeholder="0"') : '';
    const estimate = trip && !c.signed && (!r || r.estimate) ?
      options('estimate','Confirmation',[['no','Trajet réel'],['yes','Retour estimé · exclu des heures']],'no') : '';
    const pause = !trip ? `<details ${r?.pauseStart?'open':''}><summary>Déduire une pause</summary>`+
      twin(input('pauseStart','Début de pause','time',r?.pauseStart),input('pauseEnd','Fin de pause','time',r?.pauseEnd))+note('Pour deux pauses, enregistrez les périodes travaillées séparément.')+'</details>'+
      input('note','Tâche ou précision','text',r?.note,'maxlength="240" placeholder="Facultatif"') : '';
    return `<section class="card stack hr-fields" data-hr>`+
      `<h2>${title}</h2>` + user+type+days+
      twin(input('start','Début','time',r?.start),input('end','Fin','time',r?.end))+
      note('Une fin plus tôt que le début indique le lendemain.')+
      pause+vehicle+km+people+estimate+
      (trip?note('Chaque occupant reçoit son temps de route. Les kilomètres ne comptent qu’une fois.'):note('Enregistrez la route dans Trajets. Une présence planifiée ne crée aucune heure.'))+
      button(r?.estimate?'Enregistrer le retour':trip?'Enregistrer le trajet':'Enregistrer les heures','hrSave',opts,'','save')+
      (r ? row(link('Annuler',mode,c.ids,'','cancel')+(c.signed?'':button('Supprimer','hrRemove',opts,'danger','delete'))) : '')+'</section>';
  }
  function entryList(c,trip) {
    const mode = trip?'trips':'time';
    const rows = db()[trip?'trips':'hours'].filter(r=>atVisit(c,r)).sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start));
    const body = rows.map(r=>{
      const label = trip ? vehicleName(r.vehicleId) : name(r.userId);
      const details = trip ? r.userIds.map(name).join(', ') + ' · ' + kmText(r.km) : r.note;
      const action = canEdit(c,r,trip) ? link(r.estimate?'Confirmer':'Modifier',mode,{...c.ids,edit:r.id},'small','rename') :
        (r.tripId ? link('Trajet','trips',c.ids,'small','move') : '');
      const durationText = fmt(r.minutes) + (r.estimate?' prévue':'');
      return `<div class="hr-record">`+split(`<b>${esc(label)}</b>`,`<strong class="${r.estimate?'warn':'accent'}">${durationText}</strong>`)+
        `<div>${kinds[r.kind]} · ${r.date===c.v.date?'':esc(fmtDate(r.date))+' · '}${esc(r.start)} – ${esc(r.end)}${r.end<r.start?' (+1 j)':''}</div>`+
        (r.pauseStart?note(`Pause de ${esc(r.pauseStart)} à ${esc(r.pauseEnd)}`):'')+
        (details?note(esc(details)):'')+action+'</div>';
    }).join('');
    return card(`<h2>${trip?'Trajets du véhicule':'Temps de l’équipe'}</h2>`+(body||note(trip?'Aucun trajet pour cette visite.':'Aucune plage enregistrée.'))+
      link(trip?'Voir les heures':'Voir les trajets',trip?'time':'trips',c.ids,'',trip?'time':'move'));
  }
  function entryPage(p,trip) {
    const c=context(p);
    if (!c) return inactive();
    const r=original(c,trip,p.edit);
    const editable=c.open && (trip||!c.signed);
    const left = editable && (!p.edit || (r && canEdit(c,r,trip))) ? entryForm(c,trip,r) :
      card((p.edit ? note('Cette ligne ne peut plus être modifiée.') : '')+link('Consulter les travaux','work',c.ids,'','note')+
        (c.open && c.signed?link('Confirmer un retour','trips',c.ids,'','move'):'')+
        link('Rapport de service','report',c.ids,'','report'));
    return stack(summary(c)+tabs(c,trip?'trips':'time')+cols(left,entryList(c,trip)+link('Mes heures de la semaine','hours',{date:c.v.date},'','time')));
  }
  route('time','Heures de la visite','time',p=>entryPage(p,false));
  route('trips','Trajets et kilomètres','move',p=>entryPage(p,true));

  function readEntry(el,c,trip,old) {
    const val = k=>getValue(el,k);
    const r = {id:old?.id||uid(trip?'trip':'hour'),orderId:c.o.id,visitId:c.v.id,
      date:val('date'),start:val('start'),end:val('end'),kind:val('kind')};
    if (trip) {
      check(/^\d{1,4}(?:[.,]\d{1,2})?$/.test(val('km')),'Entrez la distance en kilomètres ou 0.');
      const userIds = Array.from(el.closest('[data-hr]').querySelectorAll('input[name="occupant"]:checked'),n=>n.value);
      return {...r,vehicleId:val('vehicle'),userIds,km:Number(val('km').replace(',','.')),estimate:val('estimate')==='yes'};
    }
    return {...r,userId:val('user'),pauseStart:val('pauseStart'),pauseEnd:val('pauseEnd'),note:val('note')};
  }
  async function persistEntry(el,remove) {
    const p=el.dataset, trip=p.mode==='trips';
    if (remove && !await confirmAsk(trip?'Supprimer ce trajet et les heures de ses occupants ?':'Supprimer cette plage ?','Les feuilles concernées devront être confirmées de nouveau.')) return;
    const c=context(p);
    check(c?.open, 'Cette visite n’est pas modifiable.');
    const old=original(c,trip,p.id);
    check(!p.id || old, 'Cette ligne n’existe plus.');
    const entry=remove?null:readEntry(el,c,trip,old);
    applyEntry(c,old,entry,trip);
    await save(c.o.number+' · '+(trip?'Trajet':'Plage de temps')+(remove?' supprimé(e)':old?' modifié(e)':' enregistré(e)'));
    go(trip?'trips':'time',c.ids);
    toast(remove?'Suppression enregistrée.':trip?'Trajet enregistré.':'Heures enregistrées.');
  }
  act('hrSave',el=>persistEntry(el,false));
  act('hrRemove',el=>persistEntry(el,true));


  const forPerson = (c,id) => db().hours.filter(r=>atVisit(c,r)&&r.userId===id).reduce((m,r)=>m+r.minutes,0);
  function teamSheets(c,user) {
    return card('<h2>Feuilles de la visite</h2>'+c.v.userIds.map(id=>{
      const sheet = findSheet(c.v.id,id);
      const done = sheet?.done;
      const text = done ? (sheet.absence?'Absence confirmée':'Terminée') : 'À confirmer';
      return '<div class="hr-record">'+split(`<strong>${esc(name(id))}</strong>`,`<b>${fmt(forPerson(c,id))}</b>`)+
        split(note(text,done?'good':'warn'),(office() && user!==id) ? link('Consulter','dayEnd',{...c.ids,user:id},'small','users'):'')+
        (sheet?.next?note('Suite · '+esc(sheet.next) + (sheet.followVisitId?' · planifiée':sheet.nextDate?' · '+esc(fmtDate(sheet.nextDate)):' · à planifier')):'')+'</div>';
    }).join('')+
     row(link('Travaux et photos','work',c.ids,'','note')+link('Rapport et signature','report',c.ids,'','report')));
  }
  // Une relance ne donne aucun droit sur le bon. Reprendre les mêmes
  // destinataires que pour sa consultation, parmi les profils actifs.
  const canFollow = (o,u) => !!u && u.active!==false && (u.role==='bureau' || o.createdBy===u.id ||
    db().visits.some(v=>v.orderId===o.id && v.userIds.includes(u.id)));
  O.reviewFollowups = ({orderId,userId}) => {
    for (const s of sheets()) {
      if (!s.done || !s.next || !s.owner || s.followVisitId ||
          (orderId && s.orderId!==orderId) || (userId && s.owner!==userId)) continue;
      const o = O.order(s.orderId);
      if (o?.status!=='open' || canFollow(o,db().users.find(u=>u.id===s.owner))) continue;
      (s.ownerHistory ||= []).push({owner:s.owner,by:who().id,at:new Date().toISOString()});
      s.owner='';
      notify(o.number+' · Relance reprise par le bureau · '+fmtDate(s.reminder)+' · '+s.next,
        'plan',{order:o.id,date:s.nextDate||s.reminder},[]);
    }
  };
  function dayForm(c,user) {
    const sheet=findSheet(c.v.id,user)||{};
    const minutes=forPerson(c,user);
    const whoTitle=office() ? 'Journée de '+esc(name(user)) : 'Ma journée';
    const title=split(`<h2>${whoTitle}</h2>`,`<b class="accent">${fmt(minutes)}</b>`);
    if (!c.open || sheet.done) {
      return card(title+note(sheet.done?'Feuille confirmée':'Feuille non confirmée',sheet.done?'good':'warn')+
        (sheet.absence?note('Absence · '+esc(sheet.absence)):'')+
        note(esc(sheet.work||O.workSummary(c.v.id)||'Aucun travail indiqué.'))+
        (sheet.next&&!sheet.followVisitId&&c.open&&office()?link('Planifier la suite','appointment',{order:c.o.id,sheet:sheet.id,date:sheet.nextDate||today()},'','deadline'):'')+
        link('Mes heures de la semaine','hours',{date:c.v.date,user},'','time'));
    }
    const locked = c.signed && !sheet.done;
    const missing = !minutes ? input('absence','Motif obligatoire en cas d’absence','text',sheet.absence,'maxlength="200"') : '';
    const work = locked ? note('Les travaux du rapport sont conservés.') :
      field('Travail réalisé',`<textarea name="work" rows="3" maxlength="1000" placeholder="Précisions sur votre intervention">${esc(sheet.work||'')}</textarea>`)+
      note('Ce texte apparaît dans le rapport du client si le résumé des travaux est vide.');
    const pending = db().trips.some(t=>atVisit(c,t)&&t.estimate&&t.userIds.includes(user));
    const follow = sheet.followVisitId?note('La visite suivante est déjà planifiée.') :
      `<details ${sheet.next?'open':''}><summary>Prévoir une autre visite</summary><div class="stack">`+
      input('next','Suite à donner','text',sheet.next,'maxlength="280"')+
      input('nextdate','Date souhaitée si connue','date',sheet.nextDate)+
      input('reason','Motif si la date est inconnue','text',sheet.reason,'maxlength="200"')+
      options('owner','Responsable du suivi',[['','Bureau'],...db().users.filter(u=>canFollow(c.o,u)).map(u=>[u.id,u.name])],sheet.owner||'')+
      input('reminder','Date de relance','date',sheet.reminder)+'</div></details>';
    const action = pending ? note('Un retour doit être confirmé avant de terminer la journée.','warn')+link('Confirmer le retour','trips',c.ids,'','move') :
      button('Terminer la journée et garder le bon ouvert','hrFinish',{...c.ids,user},'','save');
    return `<section class="card stack hr-fields" data-hr>${title}`+
      (minutes?'':note('Aucune durée saisie. Enregistrez les heures ou indiquez le motif de l’absence.','warn'))+
      (O.workSummary(c.v.id)?note(esc(O.workSummary(c.v.id))):'')+
      work+missing+follow+note('Les autres feuilles restent indépendantes. Les heures enregistrées comptent déjà dans la semaine.')+action+'</section>';
  }
  route('dayEnd','Fin de journée','save',p=>{
    const c=context(p);
    if (!c) return inactive();
    const user = allowed(c,p.user) ? p.user : office() ? c.v.userIds[0] : who().id;
    return stack(summary(c)+tabs(c,'dayEnd')+cols(user?dayForm(c,user):card('Aucun technicien affecté.'),teamSheets(c,user)));
  });
  const validDay = d => /^(?:19|20|21)\d\d-\d\d-\d\d$/.test(d) && Number.isFinite(epoch(d)) && shift(d,0)===d;
  act('hrFinish',async el=>{
    const {user}=el.dataset, c=context(el.dataset);
    check(c?.open && allowed(c,user) && !O.visitDone(c.v.id,user), 'Cette feuille ne peut plus être modifiée.');
    check(c.v.date<=today(),'Une visite à venir ne peut pas être terminée.');
    check(!db().trips.some(t=>atVisit(c,t)&&t.estimate&&t.userIds.includes(user)), 'Le retour doit être confirmé.');
    const val=k=>getValue(el,k);
    const before=findSheet(c.v.id,user);
    const work=c.signed ? (before?.work||'') : val('work');
    const absence=val('absence');
    check(forPerson(c,user) || absence,'Saisissez les heures ou précisez le motif d’absence.');
    const s={...before,id:before?.id||uid('sheet'),orderId:c.o.id,visitId:c.v.id,userId:user,work,absence,done:true,ended:new Date().toISOString(),confirmedBy:who().id};
    if (!before?.followVisitId) {
      const next=val('next'), reason=val('reason'), nextDate=val('nextdate'), reminder=val('reminder'), owner=val('owner');
      if (next || reason || nextDate || reminder || owner) {
        check(next, 'Précisez la suite à donner.');
        check(nextDate?validDay(nextDate)&&nextDate>=c.v.date:reason,'Choisissez une date après le début de la visite ou indiquez le motif d’attente.');
        check(validDay(reminder) && reminder>=c.v.date,'Précisez la date de relance.');
        check(!owner || canFollow(c.o,db().users.find(u=>u.id===owner)),'Choisissez le bureau ou une personne active ayant accès à ce bon.');
      }
      Object.assign(s,{next,reason,nextDate,reminder,owner});
    }
    db().daySheets = sheets().filter(x=>x.id!==s.id).concat(s);
    notify(c.o.number+' · Journée de '+name(user)+' terminée', 'dayEnd', {...c.ids,user}, []);
    if (s.next && !s.followVisitId) notify(c.o.number+' · Relance du '+fmtDate(s.reminder)+' · '+s.next, 'plan',{order:c.o.id,date:s.nextDate||s.reminder}, s.owner?[s.owner]:[]);
    await save(c.o.number+' · Journée du '+c.v.date+' terminée pour '+name(user));
    go('order',c.ids);
    toast('Journée enregistrée. Le bon reste ouvert.');
  });

  const decisions = {pending:'À approuver',approved:'Approuvée',returned:'À corriger',revised:'Modifiée depuis la demande'};
  const records = () => db().hourApprovals||[];
  const request = (user,week) => records().filter(a=>a.week===week && a.userId===user).at(-1);
  const details = a => `<div class="hr-record">`+
    split(`<b>${esc(name(a.userId))}</b>`,`<span class="badge ${a.status==='approved'?'good':'warn'}">${decisions[a.status]}</span>`)+
    note(esc(fmtDate(a.week))+' · '+fmt(a.minutes)+' au total')+
    (a.minutes>2400?note('Payer '+fmt(a.pay)+' · Mettre en banque '+fmt(a.bank),'accent'):'')+
    (a.reason?note(esc(a.reason)):'')+
    (a.status==='revised' ? note((a.previous==='approved'?'Approbation annulée':'Demande annulée')+' après modification par '+esc(name(a.revisedBy))+' le '+esc(fmtDate(a.revisedAt.slice(0,10)))):'')+
    (a.decidedBy?note('Décision de '+esc(name(a.decidedBy))):'')+'</div>';

  function entryDay(day) {
    const entries = day.entries.map(r=>{
      const o=O.order(r.orderId);
      const label = (o?.number||'Bon archivé')+' · '+kinds[r.kind];
      const desc = `${esc(r.start)} – ${esc(r.end)}${r.end<r.start?' (+1 j)':''}`;
      const dest = r.tripId?'trips':'time';
      const canOpen = context({order:r.orderId,visit:r.visitId});
      return `<div class="hr-record">${split(`<div><b>${esc(label)}</b>${note(desc+' · '+fmt(r.paid))}</div>`,
        canOpen?link('Ouvrir',dest,{order:r.orderId,visit:r.visitId},'small',r.tripId?'move':'time'):'')}</div>`;
    }).join('');
    const date=esc(fmtDate(day.date));
    if (!entries) return `<div class="hr-day muted">${date}<span>—</span></div>`;
    return `<details><summary>${date}<b class="accent">${fmt(day.minutes)}</b></summary>${entries}</details>`;
  }
  function newRequest(user,week,total) {
    const extra=Math.max(0,total-2400);
    const splitInput = !extra ? '' : `<div class="stack"><strong>${fmt(extra)} supplémentaires</strong>`+
      options('choice','Répartition',[['pay','Tout faire payer'],['bank','Tout mettre en banque'],['split','Répartir les heures']],'pay')+
      `<div class="hr-bank" hidden>`+twin(input('bh','Heures en banque','number','0','min="0" max="168"'),input('bm','Minutes','number','0','min="0" max="59"'))+
      '<output class="accent" aria-live="polite"></output></div></div>';
    if (extra) O.after(()=>{
      const el = document.querySelector('#hr-request');
      if (!el) return;
      const box = el.querySelector('.hr-bank');
      const calc=()=>{
        box.hidden = getValue(el,'choice')!=='split';
        const bank=Number(getValue(el,'bh'))*60+Number(getValue(el,'bm'));
        box.querySelector('output').textContent = bank<0 || bank>extra || !Number.isInteger(bank) ? 'Répartition invalide.' : 'À payer · '+fmt(extra-bank);
      };
      el.addEventListener('input',calc);
      el.addEventListener('change',calc);
    });
    return `<section id="hr-request" data-hr class="card stack"><h2>Approbation de la semaine</h2>${splitInput}`+
      note('Les modifications après envoi nécessitent une nouvelle approbation du bureau.')+
      button('Soumettre au bureau','hrRequest',{user,week},'','send')+'</section>';
  }
  route('hours','Mes heures','time',p=>{
    const user=office() && db().users.some(u=>u.id===p.user)?p.user:who().id;
    const week=monday(validDay(p.date)?p.date:today());
    const days=weekRows(user,week), total=days.reduce((m,d)=>m+d.minutes,0);
    // Ce rappel d'équipe est informatif. Il ne détermine ni paie ni facturation.
    const threshold=O.settings?.values().weeklyReminder || 0;
    const weeklyAlert=threshold && total>=threshold*60
      ? '<p class="accent" data-team-reminder>Rappel du bureau · '+threshold+' h atteintes. Vérifie tes heures et tes trajets.</p>' : '';
    const header=card(split(`<h2>${esc(name(user))}</h2>`,office()?link('Approbations','approvals',{},'small','office'):'')+
      `<strong>${esc(fmtDate(week))} au ${esc(fmtDate(shift(week,6)))}</strong>`+
      row([[-7,'Précédente'],[0,'Cette semaine'],[7,'Suivante']].map(([n,label])=>
        link(label,'hours',{user,date:n?shift(week,n):today()},'small')).join(''))+
      kpis(['Semaine',fmt(total)],['Normales',fmt(Math.min(total,2400))],['Au-delà de 40 h',fmt(Math.max(0,total-2400))]) + weeklyAlert);
    const pending = db().visits.filter(v=>v.userIds.includes(user) && v.date>=week && v.date<shift(week,7) && !O.visitDone(v.id,user) && O.order(v.orderId)?.status==='open');
    const reminders = pending.length ? card('<h2>Feuilles à confirmer</h2>'+pending.map(v=>
      link(O.order(v.orderId).number+' · '+fmtDate(v.date),'time',{order:v.orderId,visit:v.id},'','time')).join('')) : '';
    const a=request(user,week), current=a && ['pending','approved'].includes(a.status);
    const history = records().filter(r=>r.userId===user && r.week===week).reverse();
    const action = current ? card(details(a)+(office()&&a.status==='pending'?decisionForm(a):'')) :
      total ? newRequest(user,week,total) : card(note('Aucune heure saisie cette semaine.')+link('Consulter la planification','plan',{date:week},'','deadline'));
    const other = history.filter(r=>!current||r.id!==a.id);
    const selector = office() ? `<div class="card stack" data-hr>`+options('user','Consulter une autre feuille',db().users.map(u=>[u.id,u.name]),user)+'</div>' : '';
    if(office())O.after(()=>{
      // Choisir un employé navigue directement vers sa feuille de la semaine.
      const sel=document.querySelector('[data-hr] select[name="user"]');
      if(sel)sel.addEventListener('change',()=>go('hours',{date:week,user:sel.value}));
    });
    return stack(header+cols(card('<h2>Heures par jour</h2><div class="hr-week">'+days.map(entryDay).join('')+'</div>'+note('Une plage de nuit est répartie à minuit. Les pauses sont déduites.'))+reminders,
      action+(other.length?card('<h2>Historique</h2>'+other.map(details).join('')):'')+selector));
  });
  act('hrRequest',async el=>{
    const {user,week}=el.dataset;
    check((office()||user===who().id) && validDay(week) && week===monday(week),'Feuille non disponible.');
    const minutes=O.weekMinutes(user,week), extra=Math.max(0,minutes-2400);
    check(minutes && !['pending','approved'].includes(request(user,week)?.status),'Demande déjà traitée ou feuille vide.');
    const mode=getValue(el,'choice');
    const h=Number(getValue(el,'bh')), m=Number(getValue(el,'bm'));
    const bank=mode==='bank'?extra:mode==='split'?h*60+m:0;
    check(mode!=='split' || (Number.isInteger(h)&&h>=0 && Number.isInteger(m)&&m>=0&&m<60&&bank<=extra),
      'La durée en banque doit être comprise entre zéro et '+fmt(extra)+'.');
    const rows=weekRows(user,week).flatMap(d=>d.entries.map(r=>({id:r.id,date:d.date,start:r.start,end:r.end,paid:r.paid,orderId:r.orderId,visitId:r.visitId})));
    const a={id:uid('week'),week,userId:user,minutes,bank,pay:extra-bank,status:'pending',submittedBy:who().id,submittedAt:new Date().toISOString(),rows};
    db().hourApprovals=records().concat(a);
    notify(name(user)+' · '+fmt(minutes)+' à approuver', 'hours',{user,date:week},[]);
    await save('Semaine du '+week+' soumise pour '+name(user));
    O.redraw();
    toast('La demande apparaît dans Approbations.');
  });
  function decisionForm(a) {
    return `<div data-hr class="stack">` + input('why','Commentaire du bureau','text','','maxlength="300"')+
      row(button('Approuver','hrDecide',{id:a.id,choice:'approved'},'','save')+
        button('Retourner pour correction','hrDecide',{id:a.id,choice:'returned'},'','back'))+'</div>';
  }
  act('hrDecide',async el=>{
    check(office(),'Accès réservé au bureau.');
    const {id,choice}=el.dataset;
    const a=records().find(r=>r.id===id);
    check(a?.status==='pending' && a.minutes===O.weekMinutes(a.userId,a.week) && ['approved','returned'].includes(choice),'La demande a changé. Vérifiez la feuille.');
    const reason=getValue(el,'why');
    check(reason || choice==='approved','Précisez la correction demandée.');
    Object.assign(a,{status:choice,decidedBy:who().id,decidedAt:new Date().toISOString(),reason});
    notify('Semaine du '+fmtDate(a.week)+' · '+decisions[choice],'hours',{user:a.userId,date:a.week},[a.userId]);
    await save(decisions[choice]+' · '+name(a.userId)+' · '+a.week);
    O.redraw();
    toast('Décision enregistrée.');
  });
  route('approvals','Approbations','office',()=>{
    if (!office()) return card('Accès réservé au bureau.'+link('Mes heures','hours',{},'','time'));
    const pending=records().filter(a=>a.status==='pending');
    const item = a=>card(details(a)+link('Examiner la semaine','hours',{user:a.userId,date:a.week},'small','time'));
    const done=records().filter(a=>a.status!=='pending').reverse();
    return cols(`<h2>Demandes à traiter · ${pending.length}</h2>`+(pending.map(item).join('')||card('Aucune demande en attente.'))+
      link('Consulter les feuilles de temps','hours',{},'','time'),'<h2>Historique</h2>'+(done.map(item).join('')||card('Aucune décision enregistrée.')));
  });

})();
