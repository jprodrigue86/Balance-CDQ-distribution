/* CDQ One · Planification des visites et gestion du répertoire. */
(() => {
  'use strict';
  const dateRE = /^(?:19|20|21)\d{2}-\d\d-\d\d$/;
  const timeRE = /^([01]\d|2[0-3]):([0-5]\d)$/;
  const dateObj = iso => new Date(iso + 'T12:00:00Z');
  const validDate = date => dateRE.test(date) && Number.isFinite(+dateObj(date)) &&
    dateObj(date).toISOString().slice(0, 10) === date;
  const shift = (date, days) => new Date(+dateObj(date) + days * 86400000).toISOString().slice(0, 10);
  const monday = date => shift(date, -((dateObj(date).getUTCDay() + 6) % 7));
  const short = (date, options = {}) => dateObj(date).toLocaleDateString('fr-CA', {
    day: 'numeric', month: 'short', timeZone: 'UTC', ...options
  });
  const weekday = date => ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'][dateObj(date).getUTCDay()];
  const dayNum = date => Number(date.slice(8));
  const pretty = str => str.replace(':', ' h ');
  const duration = mins => Math.floor(mins / 60) + ' h' + (mins % 60 ? ' ' + String(mins % 60).padStart(2, '0') : '');
  const fold = text => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().trim().replace(/\s+/g, ' ');
  const sortName = (a, b) => a.name.localeCompare(b.name, 'fr-CA', { numeric: true });
  const unique = list => Array.from(new Set(list));
  const byId = (list, id) => list.find(item => item.id === id);
  const getName = (list, id) => byId(list, id)?.name || 'Non attribué';
  const flatten = list => list.join('');
  const join = list => list.filter(Boolean).join(' · ');

  const O = window.One;
  const { route, act, db, save, go, button, link, esc, uid, today, toast, confirmAsk,
    who, office, notify, canSee, order, visit, client, after } = O;
  const wrap = html => '<div class="pl">' + html + '</div>';
  const group = html => '<div class="pl-tools pl-actions">' + html + '</div>';
  const card = html => '<section class="card pl-block">' + html + '</section>';
  const soft = text => '<span class="pl-soft">' + esc(text) + '</span>';
  const tip = msg => '<div class="pl-info">' + esc(msg) + '</div>';
  const errorBox = '<div class="pl-error" role="alert" tabindex="-1"></div>';
  const backTo = (msg, name = 'plan', params = {}) => wrap(tip(msg) + link('Retour', name, params, '', 'back'));
  const active = item => item.active !== false;
  const assigned = o => db().visits.filter(v => v.orderId === o.id);
  const dateOf = p => validDate(p.date) ? p.date : today();
  const buttonLink = (o, v) => link('Ouvrir le bon', 'order', {order:o.id, ...(v ? {visit:v.id} : {})}, '', 'bon');
  const nameOf = o => client(o.clientId)?.name || 'Compagnie non trouvée';
  // Noms proches : signaler les fiches à vérifier, sans fusion de comptes ni d'affectations.
  const personKey = value => fold(value).replace(/[\s.'’‐‑–—-]/g,'');
  function planningUsers(){
    const seen=new Map(), names=new Map();
    for(const u of db().users) {
      if(seen.has(u.id)) continue;
      seen.set(u.id,u);
      const key=personKey(u.name);
      if(!names.has(key)) names.set(key,[]);
      names.get(key).push(u.id);
    }
    for(const ids of names.values()) ids.sort();
    return [...seen.values()].map(u=>{
      const ids=names.get(personKey(u.name));
      if(ids.length===1) return u;
      const suffix=[u.role==='bureau'?'Bureau':'Terrain','fiche '+(ids.indexOf(u.id)+1),!active(u)&&'inactive'];
      return {...u,name:join([u.name,...suffix]),checkName:true};
    });
  }
  const teamNames = v => {
    const users=planningUsers();
    return unique(v.userIds).map(u=>getName(users,u)).join(', ');
  };
  const num = (o, v) => v.number || 'AP-' + o.number.replace(/^BT-/, '') + '-' + (assigned(o).findIndex(a => a.id === v.id) + 1);
  const done = v => v.userIds.length && v.userIds.every(u => O.visitDone(v.id, u));
  const protectedVisit = v => v.work || v.calibrations?.length || v.delivery?.receipts?.length;
  const inUse = (o, v) => !!(v ? protectedVisit(v) || O.signed(o.id,v.id) : assigned(o).some(a => protectedVisit(a)||a.delivery)) || ['hours','trips','daySheets','lines','billingLines','reports','attachments','quotes','invoices']
    .some(k => Array.isArray(db()[k]) && db()[k].some(i => i.orderId === o.id && (!v || i.visitId === v.id ||
      (!i.visitId && ['invoices','quotes','lines','billingLines'].includes(k)))));
  const movable = (o, v) => o.status === 'open' && !inUse(o, v) &&
    (office() || (v.userIds.length === 1 && v.userIds[0] === who().id && o.createdBy === who().id));
  const span = v => [O.localMinute(v.date,v.start), O.localMinute(v.end < v.start ? shift(v.date,1) : v.date,v.end)];
  const length = v => {
    const [start,end] = span(v);
    return end-start;
  };
  const range = v => pretty(v.start) + ' – ' + pretty(v.end) + (v.end < v.start ? ' (+1 j)' : '');
  const isNext = (v, d) => v.end < v.start && v.end !== '00:00' && shift(v.date, 1) === d;
  const onDay = (v,d) => v.date === d || isNext(v,d);
  const planned = (v,d) => {
    const [start,end] = span(v);
    return Math.min(end,O.localMinute(shift(d,1),'00:00')) - Math.max(start,O.localMinute(d,'00:00'));
  };
  const person = id => getName(db().users,id);
  const vehicle = id => getName(db().vehicles,id);
  const conflicts = batch => {
    const messages = [];
    batch.forEach((candidate, i) => {
      const [start, end] = span(candidate);
      for (const v of db().visits.concat(batch.slice(0, i))) {
        if (candidate.id && candidate.id === v.id || order(v.orderId)?.status==='cancelled') continue;
        if (Math.abs(+dateObj(candidate.date) - +dateObj(v.date)) > 86400000) continue;
        const [s,e] = span(v);
        if (s >= end || start >= e) continue;
        const clashes = [...candidate.userIds.filter(u => v.userIds.includes(u)).map(person),
          ...candidate.vehicleIds.filter(a => v.vehicleIds.includes(a)).map(vehicle)];
        if (!clashes.length) continue;
        const source = v.id && canSee(v.orderId) ? order(v.orderId).number : v.id ? 'Autre visite' : 'Autre date choisie';
        messages.push(join([clashes.join(', '), source, short(v.date), range(v)]));
      }
    });
    return unique(messages);
  };
  const issue = (form, message) => {
    const preview = form.querySelector('#plAvailability');
    if (preview && preview.textContent === message) preview.textContent = '';
    const box = form.querySelector('.pl-error[role=alert]');
    box.textContent = message;
    box.focus();
    box.scrollIntoView({block:'nearest'});
  };
  function input(name, label, value = '', type = 'text', extra = '') {
    const text = type === 'textarea' ? '<textarea name="' + name + '" maxlength="2000" ' + extra + '>' + esc(value || '') + '</textarea>' :
      '<input name="' + name + '" type="' + type + '" value="' + esc(value || '') + '" maxlength="180" ' + extra + '>';
    return '<label class="pl-label">' + label + text + '</label>';
  }
  const select = (name, label, list, value, extra = '') => '<label class="pl-label">' + label + '<select name="' + name + '" ' + extra + '>' +
    flatten(list.map(([id,text]) => '<option value="' + esc(id) + '"' + (value === id ? ' selected' : '') + '>' + esc(text) + '</option>')) + '</select></label>';
  const fieldset = (name,title,list,ids) => '<fieldset class="pl-presets"><legend>' + title + '</legend><div class="pl-tools">' +
    (flatten(list.filter(active).map(item => '<label class="pl-check"><input type="checkbox" name="' + name + '" value="' + esc(item.id) + '"' +
      (ids.includes(item.id) ? ' checked' : '') + '>' + esc(item.name) + '</label>')) || soft('Aucun choix actif')) + '</div></fieldset>';
  const options = list => list.map(x => [x,x]);
  const heading = (n,label) => '<div class="pl-tools"><span class="pl-counter">' + n + '</span><h3>' + label + '</h3></div>';
  const tools = (form, fn) => {
    form.addEventListener('submit', e => { e.preventDefault(); form.querySelector('[data-commit] button')?.click(); });
    fn?.(form);
  };
  const bind = (selector, fn) => after(() => {
    const el = document.querySelector(selector);
    if (el) tools(el,fn);
  });
  const commit = (label,action,fields = {}) => '<div data-commit>' + button(label,action,fields,'','save') + '</div>';
  const dayList = (date, count) => Array.from({length:count}, (_,i) => shift(date,i));
  const daysFor = p => p.view === 'work' ? dayList(dateOf(p),5) : dayList(monday(dateOf(p)),7);
  const empty = text => '<p class="pl-tip">' + esc(text) + '</p>';
  const caption = (o,v) => join([num(o,v),o.number,nameOf(o),o.title,range(v)]);
  const tag = msg => '<span class="pl-pill">' + esc(msg) + '</span>';
  const plText = (v,d) => isNext(v,d) ? 'Suite jusqu’à ' + pretty(v.end) : range(v);
  const attr = (name,value) => ' data-' + name + '="' + esc(value) + '"';

  function calendarCell(v,d,u) {
    const o = order(v.orderId), canMove = movable(o,v);
    const style = done(v) ? 'pl-done' : o.location === 'Atelier' ? 'pl-shop' : '';
    const desc = caption(o,v);
    return '<button type="button" class="pl-ap ' + style + '" data-act="plOpen" title="' + esc(desc) + '" aria-label="' +
      esc(desc) + '"' + attr('visit',v.id) + (canMove && !isNext(v,d) ? ' draggable="true"' + attr('from',u) : '') + '>' +
      esc(join([o.priority === 'Urgente' ? 'Urgent' : '', nameOf(o)])) + '<small>' + esc(plText(v,d)) + '<br>' +
      esc(o.number) + '</small></button>';
  }
  function calendar(p, days, visits) {
    const techs = planningUsers().filter(u => (!p.user || u.id === p.user) && (active(u) || visits.some(v => v.userIds.includes(u.id))));
    const rows = techs.map(u => {
      let total = 0;
      const cells = days.map(d => {
        const events = visits.filter(v => onDay(v,d) && v.userIds.includes(u.id));
        total += events.reduce((n, v) => n + planned(v,d), 0);
        const content = flatten(events.map(v => calendarCell(v,d,u.id)));
        return '<td' + attr('drop',d) + attr('tech',u.id) + '>' + (content || (!active(u) ? '—' :
          '<button type="button" class="pl-slot" data-act="plSlot" aria-label="' + esc('Planifier pour ' + u.name + ', ' + short(d)) + '">+</button>')) + '</td>';
      });
      return '<tr><th scope="row">' + esc(u.name) + '<small>' + duration(total) + '</small></th>' + flatten(cells) + '</tr>';
    });
    return '<div class="pl-scroller" tabindex="0"><table class="pl-grid" aria-label="Répartition des rendez-vous"><thead><tr><th>Équipe</th>' +
      flatten(days.map(d => '<th scope="col"' + (d === today() ? ' class="pl-today"' : '') + '>' + weekday(d) + ' ' + dayNum(d) + '</th>')) +
      '</tr></thead><tbody>' + flatten(rows) + '</tbody></table></div>' +
      empty('Heures prévues par personne. Sélectionne une visite ou glisse-la vers un autre créneau pour vérifier le changement avant de le confirmer.');
  }
  function agenda(date, visits) {
    const list = visits.filter(v => onDay(v,date));
    return '<div class="pl-split"><h2>' + weekday(date) + '. ' + short(date,{month:'long'}) + '</h2>' +
      tag(list.length + ' visite' + (list.length > 1 ? 's' : '')) + '</div>' +
      (flatten(list.map(v => {
        const o = order(v.orderId);
        return '<article class="pl-day"><div class="pl-split"><b class="pl-time">' + esc(plText(v,date)) + '</b>' +
          tag(num(o,v)) + '</div><strong class="pl-title">' + esc(join([nameOf(o),o.title])) + '</strong>' +
          soft(join([o.number, teamNames(v), v.vehicleIds.map(vehicle).join(', ')])) + (v.note ? soft(v.note) : '') +
          group(buttonLink(o,v) + (movable(o,v) ? link('Déplacer','appointment',{order:o.id, visit:v.id},'','move') : '')) + '</article>';
      })) || empty('Aucun rendez-vous pour cette journée et ces filtres.'));
  }
  function pendingSheets(o) {
    return (db().daySheets || []).filter(s => s.orderId === o.id && s.done && s.next && !s.followVisitId);
  }
  function pendingItems(p) {
    const open = db().orders.filter(o => canSee(o.id) && (!p.order || o.id === p.order) && O.needsPlan(o));
    const items = open.flatMap(o => {
      const todo = pendingSheets(o);
      return !assigned(o).length ? [{o}] : todo.map(s => ({o,s}));
    });
    if (!items.length) return '';
    return card('<div class="pl-split"><h2>À planifier</h2>' + tag(items.length) + '</div><div class="pl-unplanned">' +
      flatten(items.map(({o,s}) => '<button type="button" class="pl-ap pl-shop" data-act="plPending"' + attr('order',o.id) +
        attr('sheet',s?.id || '') + (office() ? ' draggable="true"' : '') + '>' + esc(join([o.number,nameOf(o)])) +
        '<small>' + esc(join([s?.next || o.title,s?.nextDate && short(s.nextDate),s?.owner && person(s.owner),
          s?.reminder && 'Rappel le ' + short(s.reminder)])) + '</small></button>')) + '</div>');
  }
  function draft(p,td,source) {
    const {order:orderId, visit:visitId, from, sheet} = source;
    const user = td.dataset.tech, date = td.dataset.drop;
    const v = visit(visitId);
    const id = v?.orderId || orderId || p.order;
    const query = {date,user};
    if (from) query.from = from;
    if (sheet) query.sheet = sheet;
    if (v) query.visit = v.id;
    if (id) go('appointment',{...query,order:id});
    else go('newOrder', query);
  }
  function planEvents(p) {
    const el = document.querySelector('#plPlan');
    if (!el) return;
    el.addEventListener('change', e => {
      if (e.target.name) go('plan',{...p,[e.target.name]:e.target.value});
    });
    if (!office()) return;
    let drag;
    const clear = () => el.querySelectorAll('.pl-target').forEach(cell => cell.classList.remove('pl-target'));
    el.addEventListener('dragstart', e => {
      const cell = e.target.closest('button[draggable=true]');
      if (!cell) return;
      drag = {...cell.dataset};
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain','Planifier un rendez-vous');
    });
    el.addEventListener('dragend', () => {drag = null; clear();});
    el.addEventListener('dragover', e => {
      const td = e.target.closest('td[data-drop]');
      if (!td || !drag) return;
      e.preventDefault();
      clear();
      td.classList.add('pl-target');
    });
    el.addEventListener('drop', e => {
      const td = e.target.closest('td[data-drop]');
      if (!td || !drag) return;
      e.preventDefault();
      clear();
      draft(p,td,drag);
      drag = null;
    });
  }
  act('plSlot', el => {if (office()) draft(O.current().params, el.closest('td'), {});});
  act('plOpen', el => {
    const v = visit(el.dataset.visit);
    if (!v || !canSee(v.orderId)) return;
    go(movable(order(v.orderId),v) ? 'appointment' : 'order',{order:v.orderId,visit:v.id});
  });
  act('plPending', el => go('appointment',{order:el.dataset.order,sheet:el.dataset.sheet}));
  route('plan','Horaire et répartition','gantt',p => {
    const isOffice = office(), date = dateOf(p), view = isOffice && ['day','work','week'].includes(p.view) ? p.view :
      (isOffice && !matchMedia('(max-width:850px)').matches ? 'work' : 'day');
    const params = {date,view,order:p.order || '',user:isOffice ? (byId(db().users,p.user)?.id || '') : who().id};
    const visibleOrders = db().orders.filter(o => o.status!=='cancelled' && canSee(o.id));
    if (params.order && !byId(visibleOrders,params.order)) return backTo('Bon introuvable ou inaccessible.');
    const days = daysFor(params), step = view === 'work' ? 5 : 7;
    const visits = db().visits.filter(v => order(v.orderId)?.status!=='cancelled' && canSee(v.orderId) && (!params.user || v.userIds.includes(params.user)) &&
      (!params.order || v.orderId === params.order) && days.some(d => onDay(v,d)))
      .sort((a,b) => (a.date+a.start).localeCompare(b.date+b.start));
    const jump = (target,label,klass) => '<button type="button" data-act="plDate" class="pl-' + klass + '" aria-label="' + label + '"' +
      attr('date',target) + '>' + (klass === 'prev' ? '‹' : '›') + '</button>';
    const start = days[0], end = days[days.length-1];
    const title = short(start, start.slice(0,4) === end.slice(0,4) ? {} : {year:'numeric'}) + ' – ' + short(end,{year:'numeric'});
    after(() => planEvents(params));
    return '<div id="plPlan" class="pl">' + (O.settings?.notice() || '') + '<div class="pl-split">' +
      group(link('Aujourd’hui','plan',{...params,date:today()},'small','deadline') +
        (isOffice ? flatten([['day','Jour'],['work','5 jours'],['week','Semaine']].map(([id,label]) =>
          link(label,'plan',{...params,view:id},view === id ? 'small primary':'small'))) : '')) +
      (params.order && order(params.order).status === 'open' ?
        link('Ajouter une visite','appointment',{order:params.order,date},'','add') :
        link('Nouveau bon','newOrder',{date},'','add')+(isOffice?link('Livraison','newOrder',{date,delivery:'1'},'','folder'):'')) + '</div>' +
      '<div class="pl-week">' + jump(shift(date,-step),'Période précédente','prev') + '<b>' + title + '</b>' +
      jump(shift(date,step),'Période suivante','next') + '</div>' +
      '<div class="pl-filters">' + select('order','Bon',[['','Tous les bons'],...visibleOrders.map(o => [o.id,join([o.number,nameOf(o)])])],params.order) +
      (isOffice ? select('user','Technicien',[['','Toute l’équipe'],...planningUsers().map(u => [u.id,u.name])],params.user) : '') +
      input('date',view === 'work' ? 'Premier jour' : 'Date',date,'date') + '</div>' +
      (view === 'day' ? '<div class="pl-dates">' + flatten(days.map(d => {
        const n = visits.filter(v => onDay(v,d)).length;
        return '<button type="button" class="pl-date" data-act="plDate"' + attr('date',d) + ' aria-pressed="' + (d === date) +
          '" aria-label="' + short(d) + ', ' + n + ' visites"' + (d === today() ? ' aria-current="date"' : '') + '>' +
          weekday(d) + '<strong>' + dayNum(d) + '</strong><span class="pl-dots">' + '<i></i>'.repeat(Math.min(n,3)) + '</span></button>';
      })) + '</div>' + card(agenda(date,visits)) : calendar(params,days,visits)) +
      pendingItems(params) + '</div>';
  });
  act('plDate',el => go('plan',{...O.current().params,date:el.dataset.date}));

  // Les heures, trajets et signatures ne sont jamais recopiés lors d’une nouvelle visite.
  function scheduleEditor(p,o,v,sheet,previous) {
    const last = o && assigned(o).sort((a,b) => b.date.localeCompare(a.date))[0];
    const base = v || last;
    const names = !office() ? [who().id] : v && p.user && p.from ?
      unique(v.userIds.map(u => u === p.from ? p.user : u)) : p.user ? [p.user] : base?.userIds || [];
    const date = previous ? shift(previous.date,previous.end < previous.start ? 1 : 0) :
      validDate(p.date) ? p.date : sheet?.nextDate || v?.date || today();
    const start = previous?.end || v?.start || '08:00';
    const end = previous ? String((Number(start.slice(0,2))+1)%24).padStart(2,'0') + start.slice(2) : v?.end || '10:00';
    return '<div id="plSchedule" class="pl-block">' +
      input('date','Date de la visite',date,'date','required') +
      '<div class="pl-two">' + input('start','Début',start,'time','required') +
      input('end','Fin',end,'time','required') + '</div>' +
      '<div class="pl-tip" id="plDuration" aria-live="polite"></div>' +
      (!v ? '<div id="plExtra" class="pl-block"></div>' +
        button('Autre journée au même horaire','plAddDate',{},'small','add') : '') +
      (office() ? fieldset('user','Techniciens',planningUsers(),names) : tip('Technicien affecté · ' + who().name)) +
      fieldset('vehicle','Véhicules',db().vehicles,base?.vehicleIds || []) +
      input('note','Consignes de la visite',v?.note || sheet?.next || '','textarea') +
      '<div id="plAvailability" aria-live="polite"></div></div>';
  }
  function readSchedule(form) {
    const data = new FormData(form);
    const start = data.get('start'), end = data.get('end');
    const dates = data.getAll('date');
    const userIds = office() ? unique(data.getAll('user')) : [who().id];
    const vehicleIds = unique(data.getAll('vehicle'));
    const bad = (list,ids) => ids.some(id => !list.some(item => item.id === id && active(item)));
    if (!dates.length || !dates.every(validDate) || !timeRE.test(start) || !timeRE.test(end) || start === end)
      return {error:'Choisis une date et deux heures différentes.'};
    if (unique(dates).length !== dates.length) return {error:'Une date est sélectionnée deux fois.'};
    if (!userIds.length || bad(db().users,userIds)) return {error:'Sélectionne au moins un technicien actif.'};
    if (bad(db().vehicles,vehicleIds)) return {error:'Un véhicule n’est plus disponible.'};
    const batch = dates.sort().map(date => ({
      id:form.dataset.visit || '',date,start,end,userIds:[...userIds],vehicleIds:[...vehicleIds],note:data.get('note').trim()
    }));
    let issues;
    try {
      batch.forEach(span);
      issues = conflicts(batch);
    } catch (e) {
      return {error:e.message};
    }
    if (issues.length) return {error:'Conflit d’horaire. ' + issues.join(' • ')};
    return {batch};
  }
  function reviewSchedule(form) {
    const area = form.querySelector('#plSchedule');
    if (!area) return;
    const {error,batch} = readSchedule(form);
    const preview = form.querySelector('#plAvailability');
    preview.className = error ? 'pl-error' : 'pl-info';
    preview.textContent = error || join([batch.length + (batch.length > 1 ? ' visites' : ' visite'), 'Aucun conflit prévu']);
    form.querySelector('#plDuration').textContent = batch ?
      'Durée prévue · ' + duration(batch.reduce((n,v) => n+length(v),0)) +
      (batch[0].end < batch[0].start ? ' · Fin le lendemain' : '') : '';
  }
  function scheduleEvents(form) {
    form.addEventListener('input',() => {
      form.querySelector('.pl-error[role=alert]').textContent = '';
      reviewSchedule(form);
    });
    reviewSchedule(form);
  }
  act('plAddDate',el => {
    const form = el.closest('form');
    const extra = form.querySelector('#plExtra');
    const dates = Array.from(form.querySelectorAll('input[name=date]')).map(f => f.value);
    if (dates.length >= 31) return toast('Enregistre ces visites avant d’ajouter un autre mois.','error');
    const last = dates[dates.length-1];
    extra.insertAdjacentHTML('beforeend','<div class="pl-split">' + input('date','Autre journée',validDate(last) ? shift(last,1) : '','date','required') +
      button('Retirer','plDropDate',{},'small','delete') + '</div>');
    reviewSchedule(form);
  });
  act('plDropDate',el => {
    const form = el.closest('form');
    el.closest('.pl-split').remove();
    reviewSchedule(form);
  });
  function assignedNotice(o,v,oldUsers,action) {
    const recipients = unique([...oldUsers,...v.userIds]);
    const message = join([action, o.number, num(o,v), nameOf(o), short(v.date), range(v)]);
    notify(message,'order',{order:o.id,visit:v.id},v.userIds);
    const former = recipients.filter(id => !v.userIds.includes(id));
    if (former.length) notify('Affectation retirée · ' + num(o,v),'plan',{date:v.date},former);
    if (!office()) notify(message,'order',{order:o.id,visit:v.id},[]);
  }
  function letter(index) {
    let str = '';
    do {
      str = String.fromCharCode(65 + index % 26) + str;
      index = Math.floor(index / 26) - 1;
    } while (index >= 0);
    return str;
  }
  function register(o,batch,edit,sheet) {
    const ids = [];
    for (const spec of batch) {
      const oldUsers = edit ? [...edit.userIds] : [];
      let v = edit;
      if (edit) {
        const prior = {date:v.date,start:v.start,end:v.end,userIds:v.userIds,vehicleIds:v.vehicleIds,note:v.note};
        const history = (v.planningHistory || []).concat({...prior,at:new Date().toISOString(),by:who().id});
        Object.assign(v,spec,{planningHistory:history});
      }
      else {
        let i = assigned(o).length, number;
        do { number = 'AP-' + o.number.replace(/^BT-/, '') + '-' + letter(i++); }
        while (db().visits.some(v => v.number === number));
        v = {...spec,id:uid('ap'),number,orderId:o.id};
        db().visits.push(v);
      }
      ids.push(v.id);
      assignedNotice(o,v,oldUsers,edit ? 'Visite modifiée' : 'Nouvelle visite');
    }
    if (sheet) sheet.followVisitId = ids[0];
    return ids;
  }
  const first = batch => batch.length > 1 ? batch.length + ' visites' : 'la visite';
  const summarize = batch => join([batch.map(v => short(v.date)).join(', '),range(batch[0]),teamNames(batch[0]),
    batch[0].vehicleIds.map(vehicle).join(', ')]);
  const stillCurrent = form => form.isConnected && form.dataset.rev === String(db().revision) &&
    form.dataset.author === who().id && form.dataset.mode === String(office());
  function formOpen(id,v) {
    return '<form id="' + id + '" class="pl"' + attr('rev',db().revision) + attr('author',who().id) + attr('mode',office()) + attr('visit',v?.id || '') + '>';
  }
  function sheetFor(p) {
    return (db().daySheets || []).find(s => s.id === p.sheet && s.orderId === p.order && s.done && s.next && !s.followVisitId);
  }
  function followPicker(o) {
    const waiting = pendingSheets(o);
    if (!waiting.length) return '';
    return select('follow','Suite à rattacher',[['','Nouvelle intervention indépendante'],
      ...waiting.map(s => [s.id,join([person(s.userId),s.next])])],'');
  }
  function followExisting(o,sheet) {
    if (!sheet || !office()) return '';
    const previous = visit(sheet.visitId);
    const choices = assigned(o).filter(v => v.id !== previous?.id &&
      (!previous || v.date+v.start > previous.date+previous.start));
    if (!choices.length) return '';
    const items = choices.map(v => [v.id,join([num(o,v),short(v.date),range(v)])]);
    return '<details><summary>Une visite est déjà prévue ?</summary><div class="pl-block">' +
      select('existing','Visite du même bon',items,items[0][0]) +
      button('Rattacher sans créer de visite','plFollow',{},'small','deadline') + '</div></details>';
  }
  act('plFollow',async el => {
    const form = el.closest('form'), p = O.current().params, o = order(p.order), sheet = sheetFor(p);
    const v = visit(form.elements.existing?.value);
    const previous = visit(sheet?.visitId);
    if (!office() || !sheet || !o || o.status !== 'open' || !v || v.orderId !== o.id || !previous ||
      v.date+v.start <= previous.date+previous.start) return issue(form,'Cette suite ne peut pas être rattachée.');
    if (!await confirmAsk('Rattacher la suite à ' + num(o,v) + ' ?', 'L’horaire existant sera conservé.')) return;
    if (!stillCurrent(form)) return toast('Les données ont changé. Rouvre la fiche.','error');
    sheet.followVisitId = v.id;
    notify(join([o.number,'Suite planifiée',sheet.next]),'order',{order:o.id,visit:v.id},v.userIds);
    await save(join([o.number,'Suite rattachée',num(o,v)]));
    go('order',{order:o.id,visit:v.id});
    toast('Suite rattachée à la visite.');
  });
  route('appointment','Rendez-vous','deadline',p => {
    const o = order(p.order), v = visit(p.visit), sheet = sheetFor(p);
    if (!o || !canSee(o.id) || (p.visit && (!v || v.orderId !== o.id))) return backTo('Rendez-vous inaccessible.');
    if (o.status !== 'open' || (p.sheet && (!sheet || p.visit)) || (v && !movable(o,v)))
      return wrap(tip('Cette visite est déjà traitée ou réservée au bureau. Les saisies sont conservées.') + buttonLink(o,v));
    bind('#plAppointment',scheduleEvents);
    return formOpen('plAppointment',v) +
      '<div class="pl-split"><div class="pl-entry"><h2>' + esc(join([o.number,nameOf(o)])) + '</h2>' + soft(o.title) +
      '</div>' + buttonLink(o,v) + '</div><div class="pl-editor">' +
      card(heading(1,v ? 'Modifier ' + esc(num(o,v)) : 'Ajouter une visite') +
        (sheet ? tip('Suite à donner · ' + sheet.next) + followExisting(o,sheet) : v ? '' : followPicker(o)) +
        scheduleEditor(p,o,v,sheet)) +
      card(heading(2,'Avant de confirmer') + (v ? tip(join(['Plage actuelle',short(v.date),range(v),teamNames(v)])) :
        tip('Une visite par date. Les prochaines visites auront leurs propres feuilles de temps et pièces.')) +
        (v?.planningHistory?.length ? '<details><summary>Historique des modifications</summary>' +
          flatten([...v.planningHistory].reverse().map(a => '<div class="pl-line pl-entry">' +
            '<b>' + esc(join([short(a.date,{year:'numeric'}),range(a)])) + '</b>' +
            soft(join([teamNames(a),a.vehicleIds.map(vehicle).join(', ')])) +
            soft('Modifié par ' + person(a.by) + ' le ' + O.fmtDate(a.at)) + '</div>')) + '</details>' : '') +
        soft('Un avis sera ajouté dans CDQ One pour chaque personne concernée.') + errorBox +
        commit(v ? 'Confirmer la modification' : 'Planifier','plSaveAppointment') +
        link('Retour à l’horaire','plan',{date:validDate(p.date) ? p.date : v?.date || today()},'ghost','back')) + '</div></form>';
  });
  act('plSaveAppointment',async el => {
    const form = el.closest('form');
    const p = O.current().params, o = order(p.order), v = visit(p.visit);
    const idSheet = p.sheet || form.elements.follow?.value;
    const sheet = idSheet ? sheetFor({...p,sheet:idSheet}) : null;
    if (!form.reportValidity()) return;
    if (!o || !canSee(o.id) || o.status !== 'open' || (p.visit && (!v || v.orderId !== o.id || !movable(o,v))) ||
      (idSheet && (!sheet || p.visit))) return issue(form,'Ce bon ou cette visite a été modifié.');
    const {error,batch} = readSchedule(form);
    if (error) return issue(form,error);
    if (v && batch.length !== 1) return;
    const previous = sheet && visit(sheet.visitId);
    if (previous && batch[0].date+batch[0].start <= previous.date+previous.start)
      return issue(form,'La suite doit commencer après la visite initiale.');
    if (v && (db().daySheets || []).some(s => {
      const initial = s.followVisitId === v.id && visit(s.visitId);
      return initial && batch[0].date+batch[0].start <= initial.date+initial.start;
    })) return issue(form,'La suite doit commencer après la visite initiale.');
    if (!await confirmAsk((v ? 'Modifier ' + num(o,v) : 'Planifier ' + first(batch)) + ' sur ' + o.number + ' ?',summarize(batch))) return;
    if (!stillCurrent(form)) return toast('L’horaire a changé. Rouvre la visite.','error');
    const ids = register(o,batch,v,sheet);
    if (v) O.reviewFollowups({orderId:o.id});
    await save(join([o.number,v ? 'Rendez-vous modifié' : 'Visites planifiées', summarize(batch)]));
    go('order',{order:o.id,visit:ids[0]});
    toast(v ? 'Rendez-vous modifié.' : 'Planification enregistrée.');
  });

  const editable = o => o.status === 'open' && !inUse(o) && (office() || o.createdBy === who().id);
  O.canEditOrder = editable;
  O.canMoveVisit = movable;
  O.needsPlan = o => o.status === 'open' && (!assigned(o).length || pendingSheets(o).length > 0);
  const clientsByName = () => db().clients.map(O.effectiveContact).sort(sortName);
  const clientName = c => join([c.name,c.site]);
  const kinds = [['','Autre intervention'],['calibration','Étalonnage'],['service','Appel de service']];
  O.mandate = o => o.kind === 'calibration' ?
    join(['Étalonnage',o.scaleCount && o.scaleCount + (o.scaleCount === 1 ? ' balance' : ' balances')]) :
    o.kind === 'service' ? 'Appel de service' : '';
  O.visitContact = (c,compact=false) => {
    const address = String(c.address || '').trim(), phone = String(c.phone || '').trim();
    // Ne jamais transformer un poste ou un code de commande en chiffres du numéro.
    const digits = phone.replace(/\s*(?:poste|ext\.?|x|#)\s*\d+$/i,'').replace(/[\s().-]/g,'');
    const number = /^\+?\d{7,15}$/.test(digits) ? digits : '';
    const details = compact ? '' : join([address,c.contact,!number && phone]);
    if (!details && !address && !number) return '';
    return '<div class="pl-contact">' + (details ? '<div>' + esc(details) + '</div>' : '') +
      (address ? '<a data-gps class="btn small" rel="noopener noreferrer external" target="_blank" href="' +
        esc('https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(address)) + '">' +
        O.icon('gps') + 'Itinéraire GPS</a>' : '') +
      (number ? '<a data-phone class="btn small" href="tel:' + number + '">' + O.icon('users') +
        'Appeler ' + esc(phone) + '</a>' : '') + '</div>';
  };
  const validSource = source => source?.kind === 'calibration' && source.status==='open' && canSee(source.id);
  const verifiedSites = new WeakMap();
  const sitePending = 'Attends la confirmation du client ou réessaie en ligne.';
  O.serviceParams = (id='') => {
    const clientId = id || O.serviceDirectory?.()?.selected || '';
    const matches = clientId ? db().orders.filter(o => o.clientId === clientId && validSource(o))
      .flatMap(o => assigned(o).filter(v => v.date === today() && (office() || v.userIds.includes(who().id)))
        .map(v => ({sourceOrderId:o.id,sourceVisitId:v.id}))) : [];
    // L’entente de la journée doit être unique. Sinon le technicien choisit.
    return matches.length === 1 ? matches[0] : {service:'1',client:clientId};
  };
  route('newOrder','Bon de travail','bon',p => {
    const o = order(p.order);
    if (p.order && (!o || !canSee(o.id))) return backTo('Ce bon est inaccessible.','orders');
    if (o && !editable(o)) return wrap(tip('La modification du mandat est verrouillée. Les interventions restent liées au client choisi.') + buttonLink(o));
    const directory = !o && !p.sourceOrderId && !office() ? O.serviceDirectory?.() : null;
    const known = new Set(db().clients.map(c => c.id));
    const extra = (directory?.clients || []).filter(c => !known.has(c.id));
    if (!known.size && !extra.length) return wrap(tip(office() ? 'Aucune compagnie synchronisée depuis Étalonnage.' :
      'Ouvre Étalonnage en ligne et choisis la compagnie pour créer son premier appel de service.') +
      link('Étalonnage','calibration',{},'','etal'));
    const source = !o && p.sourceOrderId && order(p.sourceOrderId);
    if (!o && p.sourceOrderId && !validSource(source)) return backTo('Étalonnage inaccessible.','orders');
    const linked = source || o?.sourceOrderId;
    const service = !o && (!!source || p.service === '1' || !known.size);
    const id = o?.clientId || source?.clientId || p.client || '';
    const previous = source && assigned(source).find(v => v.id === p.sourceVisitId && (office() || v.userIds.includes(who().id)));
    if (source && p.sourceVisitId && !previous) return backTo('Visite d’étalonnage inaccessible.','orders');
    if (id && !known.has(id) && !extra.some(c=>c.id===id)) return backTo('Cette compagnie est inaccessible.','orders');
    const picker = (linked || o) ? [[id,clientName(O.effectiveContact(client(id)))]] :
      [['','Choisir une compagnie'], ...clientsByName().concat(extra).sort(sortName).map(c => [c.id,clientName(c)])];
    bind('#plOrder',form => {
      let ticket = 0;
      const relation = () => {
        const el = form.querySelector('#plRelation');
        if (!el) return;
        const clientId = form.elements.client.value;
        const choices = db().orders.filter(a=>a.clientId===clientId && validSource(a));
        el.innerHTML = form.elements.kind.value === 'service' && choices.length ?
          select('related','Bon d’étalonnage associé', [['','Aucun · appel indépendant'],
            ...choices.map(a => [a.id,join([a.number,a.title])])], '') : '';
      };
      const updateKind = () => {
        const count = form.elements.scaleCount;
        count.disabled = count.closest('label').hidden = form.elements.kind.value !== 'calibration';
        relation();
      };
      form.elements.kind.addEventListener('change',updateKind);
      updateKind();
      const update = () => {
        const id = form.elements.client.value, company = O.effectiveContact(client(id));
        const check = ++ticket, first = !!id && !company && extra.some(c=>c.id===id);
        verifiedSites.delete(form);
        for (const option of form.elements.kind.options) option.disabled = first && option.value !== 'service';
        if (first) {
          form.elements.kind.value = 'service';
          if (!form.elements.title.value.trim()) form.elements.title.value = 'Réparation';
        }
        updateKind();
        const address = form.querySelector('#plAddress');
        const clearPending = () => {
          const message = form.querySelector('.pl-error[role=alert]');
          if (message?.textContent === sitePending) message.textContent = '';
        };
        if (!first) clearPending();
        if (first) {
          address.textContent = 'Vérification du client et de son adresse…';
          form.querySelector('#plOthers').textContent = '';
          O.loadServiceSite(id).then(site => {
            if (!form.isConnected || ticket !== check || form.elements.client.value !== id) return;
            if (!site.current()) throw Error();
            verifiedSites.set(form,site);
            clearPending();
            address.textContent = join([site.client.address || 'Adresse à confirmer sur place',site.client.phone]);
          }).catch(() => {
            if (!form.isConnected || ticket !== check) return;
            address.textContent = '';
            const retry = document.createElement('button');
            retry.type = 'button'; retry.className = 'btn small'; retry.textContent = 'Réessayer';
            retry.addEventListener('click',update,{once:true});
            address.append('Client non confirmé. Vérifie ta connexion et la synchronisation du répertoire. ',retry);
          });
          return;
        }
        form.querySelector('#plAddress').textContent = company ? join([company.address,company.contact,company.phone]) : '';
        const others = db().orders.filter(a => canSee(a.id) && a.clientId === id && a.id !== o?.id && a.status === 'open');
        form.querySelector('#plOthers').innerHTML = others.length ?
          tip('Vérifie les bons ouverts avant de créer une autre intervention.') +
          group(flatten(others.map(a => link(a.number + ' · ' + a.title,'order',{order:a.id},'small','bon')))) : '';
      };
      form.elements.client.addEventListener('change',update);
      update();
      scheduleEvents(form);
      const skip = form.elements.skip;
      if (skip) skip.addEventListener('change',() => {
        form.querySelector('#plOptional').disabled = skip.checked;
        form.querySelector('#plOptional').hidden = skip.checked;
      });
    });
    return formOpen('plOrder') + '<h2>' + (o ? 'Modifier ' + esc(o.number) : service ? 'Nouvel appel de service' : 'Nouveau bon de travail') + '</h2>' +
      (office()&&p.delivery==='1'?tip('Affecte la visite au technicien. Dans le bon, sélectionne « Prévoir une livraison » pour indiquer la commande et les quantités.'):'')+
      '<div class="pl-editor">' + card(heading(1,'Client et lieu') +
        select('client','Compagnie et site',picker,id,'required') +
        '<p class="pl-tip" id="plAddress"></p><div class="pl-block" id="plOthers"></div>' +
        select('location','Lieu',options(['Site','Atelier']),o?.location || source?.location || 'Site') +
        input('equipment','Équipement',o?.equipment || source?.equipment)) +
      card(heading(2,'Travail demandé') +
        (source ? tip('Bon distinct de ' + source.number + '. Inscris ici les heures et les pièces de la réparation pour une facturation séparée.') : '') +
        select('kind','Type de bon',linked || service ? [kinds[2]] : o?.kind==='calibration' ? [kinds[1]] : kinds,
          linked || service ? 'service' : o?.kind || '') +
        (!o && !source ? '<div id="plRelation"></div>' : '') +
        (o?.kind==='calibration' ? link('Créer un appel de service distinct','newOrder',{sourceOrderId:o.id},'small','add') : '') +
        input('scaleCount','Nombre de balances annoncées',o?.scaleCount,'number','required min="1" step="1" inputmode="numeric"') +
        input('title','Intervention',o?.title || (service ? 'Réparation' : office()&&p.delivery==='1'?'Livraison':''),'text','required') +
        input('description','Détails',o?.description,'textarea') + select('priority','Priorité',options(['Normale','Urgente']),o?.priority || 'Normale')) +
      (o ? '' : card(heading(3,'Planification') +
        (office() ? '<label class="pl-check"><input type="checkbox" name="skip">Garder à planifier sans rendez-vous</label>' : '') +
        '<fieldset id="plOptional" class="pl-presets">' + scheduleEditor(p,null,null,null,previous) + '</fieldset>')) + '</div>' +
      errorBox + group(commit(o ? 'Enregistrer' : 'Créer le bon','plSaveOrder') +
        (o ? buttonLink(o) : source ? link('Annuler','order',{order:source.id,visit:previous?.id},'ghost','cancel') :
          link('Annuler','orders',{},'ghost','cancel'))) + '</form>';
  });
  function nextNumber() {
    // Le technicien ne dispose pas du dernier numéro de tous les sites.
    // Le préfixe distinct évite de concurrencer la séquence du bureau.
    if (O.team?.active && !office()) {
      let number;
      do { number = 'BT-T-' + uid('bt').slice(-12).toUpperCase(); }
      while (db().orders.some(o => o.number === number));
      return number;
    }
    const existing = db().orders.map(o => /^BT-(\d{1,8})$/.exec(o.number)).filter(Boolean);
    return 'BT-' + (existing.reduce((max,match) => Math.max(max,Number(match[1])),1000) + 1);
  }
  O.nextOrderNumber = nextNumber;
  act('plSaveOrder',async el => {
    const form = el.closest('form');
    if (!form.reportValidity()) return;
    const p = O.current().params, old = order(p.order);
    if (p.order && (!old || !editable(old) || !canSee(old.id))) return issue(form,'Ce bon est verrouillé.');
    const data = new FormData(form);
    const fields = {clientId:data.get('client'),title:data.get('title').trim(),description:data.get('description').trim(),
      priority:data.get('priority'),equipment:data.get('equipment').trim(),location:data.get('location')};
    if (old && old.clientId !== fields.clientId) return issue(form,'Le client du bon est verrouillé.');
    const site = !old && !client(fields.clientId) ? verifiedSites.get(form) : null;
    if (fields.clientId && !client(fields.clientId) && (!site || site.client.id !== fields.clientId || !site.current()))
      return issue(form,sitePending);
    const company = O.effectiveContact(client(fields.clientId) || site?.client);
    if (!company || !fields.title) return issue(form,'Choisis une compagnie et décris l’intervention.');
    const kind = data.get('kind');
    if ((site || p.service === '1') && kind !== 'service') return issue(form,'Choisis Appel de service.');
    if (old?.kind === 'calibration' && kind !== 'calibration')
      return issue(form,'Crée un appel de service distinct pour conserver l’étalonnage.');
    if (!kinds.some(([value]) => value === kind)) return issue(form,'Type de bon invalide.');
    if (kind) fields.kind = kind;
    if (kind === 'calibration') {
      fields.scaleCount = Number(data.get('scaleCount'));
      if (!Number.isSafeInteger(fields.scaleCount) || fields.scaleCount < 1)
        return issue(form,'Indique le nombre de balances à étalonner.');
    }
    const sourceId = p.sourceOrderId || data.get('related');
    if (!old && sourceId) {
      const source = order(sourceId);
      if (!validSource(source) || source.clientId !== company.id || kind !== 'service' ||
          (p.sourceVisitId && !assigned(source).some(v => v.id === p.sourceVisitId && (office() || v.userIds.includes(who().id)))))
        return issue(form,'Vérifie le bon d’étalonnage et le client.');
      fields.sourceOrderId = source.id;
    }
    if (old?.sourceOrderId && (kind !== 'service' || old.clientId !== company.id))
      return issue(form,'Cet appel de service doit rester lié à son client.');
    if (old && (kind !== 'calibration' || old.clientId !== company.id) && db().orders.some(a => a.sourceOrderId === old.id))
      return issue(form,'Un appel de service est lié à ce bon d’étalonnage. Conserve son type et son client.');
    if (old && old.clientId !== fields.clientId && (db().opportunities || []).some(x => x.orderId === old.id))
      return issue(form,'Un bon créé à partir d’une opportunité doit rester lié à son client.');
    const {error,batch} = old || (office() && data.has('skip')) ? {batch:[]} : readSchedule(form);
    if (error) return issue(form,error);
    const number = old?.number || nextNumber();
    if (!await confirmAsk((old ? 'Modifier ' : 'Créer ') + number + ' ?',join([clientName(company),company.address,O.mandate(fields),fields.title,
      fields.sourceOrderId && 'Étalonnage associé · '+order(fields.sourceOrderId).number,
      batch.length ? summarize(batch) : !old && 'À planifier']))) return;
    if (!stillCurrent(form)) return toast('Les données ont changé. Rouvre le formulaire.','error');
    if (site) {
      if (!site.current() || verifiedSites.get(form)!==site || form.elements.client.value !== site.client.id || client(site.client.id))
        return issue(form,'Le client ou la session a changé. Rouvre le bon.');
      db().clients.push({...site.client});
    }
    const o = old || {id:uid('bt'),number,status:'open',created:today(),createdBy:who().id};
    if (!kind) delete o.kind;
    if (kind !== 'calibration') delete o.scaleCount;
    Object.assign(o,fields);
    if (!old) db().orders.push(o);
    const ids = register(o,batch);
    if (old) for (const v of assigned(o)) assignedNotice(o,v,[], 'Bon modifié');
    await save(join([o.number,old ? 'Mandat modifié' : 'Bon créé',fields.title]));
    go('order',{order:o.id,...(ids.length ? {visit:ids[0]} : {})});
    toast(o.number + (old ? ' modifié.' : ' créé.'));
  });

  const siteLabels={site:'Établissement',address:'Adresse pour le GPS',contact:'Personne à joindre',phone:'Téléphone',email:'Courriel',
    access:'Accès au site',safety:'Consignes de sécurité',hours:'Heures de réception',dock:'Porte de livraison',ppe:'Protection requise',sectors:'Secteurs'};
  O.siteInstructions=c=>c&&(db().siteInstructions||[]).find(r=>r.id===c.id);
  O.effectiveContact=c=>{
    const info=O.siteInstructions(c);
    if(!info)return c;
    const out={...c};
    for(const key of ['site','address','contact','phone','email'])if(info[key])out[key]=info[key];
    return out;
  };
  function siteCard(c){
    const info=O.siteInstructions(c)||{};
    const details=['access','safety','hours','dock','ppe','sectors'].map(k=>detail(siteLabels[k],info[k])).join('')+
      detail('Commande (PO)',info.poRequired===true?'Obligatoire':info.poRequired===false?'Facultative':'À confirmer');
    return card('<h3>Consignes de l’établissement</h3><div class="pl-three">'+details+'</div>'+
      (office()?'<details><summary>Modifier la fiche interne</summary><div id="plSite" class="stack">'+
        Object.entries(siteLabels).map(([k,label])=>input(k,label,info[k]||'',k==='email'?'email':k==='phone'?'tel':'textarea',
          'placeholder="'+esc(client(c.id)?.[k]||'')+'"')).join('')+
        select('poRequired','Commande (PO)',[['','À confirmer'],['yes','Obligatoire'],['no','Facultative']],
          info.poRequired===true?'yes':info.poRequired===false?'no':'')+
        button('Enregistrer la fiche interne','plSiteSave',{client:c.id},'','save')+'</div></details>':''));
  }
  act('plSiteSave',async el=>{
    const id=el.dataset.client, c=client(id),form=document.getElementById('plSite');
    if(!office()||!c||!el.isConnected||!form||O.current().params.client!==id)return;
    const info={id};
    for(const key of Object.keys(siteLabels)){
      const field=form.querySelector('[name="'+key+'"]');
      if(!field.reportValidity())return;
      const val=field.value.trim();
      if(val)info[key]=val;
    }
    const po=form.querySelector('[name=poRequired]').value;
    if(po)info.poRequired=po==='yes';
    const rows=db().siteInstructions||=([]);
    const i=rows.findIndex(x=>x.id===id);
    if(i<0)rows.push(info);else rows[i]=info;
    await save('Fiche interne · '+c.name);
    O.redraw();
  });
  function serviceHistory(c,orders){
    const jobs=new Set(orders.map(o=>o.id));
    const visits=db().visits.filter(v=>jobs.has(v.orderId)).sort((a,b)=>b.date.localeCompare(a.date));
    return card('<h3>Visites et balances</h3>'+ (visits.map(v=>{
      const o=order(v.orderId);
      const items=(v.calibrations||[]).map(x=>'<li>'+esc(join([x.scaleId,x.serial,x.conformity==='nonconforming'?'Non conforme':'Conforme']))+'</li>').join('');
      const reports=db().reports.filter(r=>r.orderId===v.orderId&&r.visitIds.includes(v.id));
      return '<div class="pl-line"><b>'+esc(join([O.fmtDate(v.date),o.number]))+'</b><div>'+
        (items?'<ul>'+items+'</ul>':'')+soft(join([o.title,reports.length+' rapport(s) de service']))+'</div>'+buttonLink(o,v)+'</div>';
    }).join('')||empty('Aucune visite accessible pour ce site.')));
  }
  act('plOpenCalibration',async el=>{
    const c=client(el.dataset.client);
    if(!c||O.current().params.client!==c.id||!el.isConnected||el.disabled)return;
    el.disabled=true;
    try{
      const result=await parent.CDQOneQualification?.openCompany(window,el.dataset.portal==='yes');
      if(result!=='ok')toast(result==='other'?'Ferme le dossier déjà ouvert dans Étalonnage.':
        result==='pending'?'Actualise la synchronisation avant de rouvrir la fiche.':'Vérifie le compte, la connexion et les tâches en cours.','error');
    }finally{el.disabled=false}
  });
  function clientOrders(id) {
    return db().orders.filter(o => o.clientId === id && canSee(o.id));
  }
  route('clients','Compagnies','team',() => {
    const companies = clientsByName();
    after(() => {
      const list = document.querySelector('#plDirectory');
      if (!list) return;
      list.querySelector('input').addEventListener('input',e => {
        const tokens = fold(e.target.value).split(' ');
        let count = 0;
        list.querySelectorAll('[data-company]').forEach(row => {
          row.hidden = !tokens.every(t => row.dataset.company.includes(t));
          if (!row.hidden) count++;
        });
        list.querySelector('#plCount').textContent = count + ' / ' + companies.length;
        list.querySelector('#plMissing').hidden = count > 0;
      });
    });
    return '<div class="pl" id="plDirectory"><div class="pl-split"><h2>Répertoire <span class="pl-pill" id="plCount">' +
      companies.length + '</span></h2>' + '</div>' +
      input('filter','Nom, site, contact ou adresse','','search','placeholder="Rechercher une compagnie"') +
      card('<div>' + flatten(companies.map(c => {
        const shortName = clientName(c);
        return '<div class="pl-split pl-line"' + attr('company',fold([c.name,c.contact,c.address,c.site,c.phone,c.email].join(' '))) + '>' +
          '<div class="pl-entry"><b class="pl-title">' + esc(shortName) + '</b>' +
          soft(join([c.contact,c.address])) + '</div>' + group(link('Fiche','client',{client:c.id},'small','list') +
            link('Nouveau bon','newOrder',{client:c.id},'small','add')) + '</div>';
      })) + '</div><p id="plMissing"' + (companies.length ? ' hidden' : '') + '>'+(companies.length?'Aucun résultat pour cette recherche.':'Aucune compagnie accessible avec ce profil.')+'</p>') + '</div>';
  });
  const detail = (label,value) => value ? '<div class="pl-entry">' + soft(label) + '<strong>' + esc(value) + '</strong></div>' : '';
  act('plAddress',async el => {
    const text = O.effectiveContact(client(el.dataset.client))?.address;
    if (!text) return toast('L’adresse est absente.','error');
    try {
      await navigator.clipboard.writeText(text);
      toast('Adresse copiée. Colle-la dans ton GPS.');
    } catch {
      const target = document.querySelector('#plAddressCopy');
      target.hidden = false;
      target.focus();
      target.select();
      toast('L’adresse est sélectionnée. Utilise la commande Copier.');
    }
  });
  route('client','Fiche client','folder',p => {
    const c = O.effectiveContact(client(p.client));
    if (p.client && !c) return backTo('Compagnie introuvable.','clients');
    if (c) {
      const orders = clientOrders(c.id);
      const contactInfo = '<div class="pl-three">' + detail('Site',c.site) + detail('Adresse',c.address) +
        detail('Contact',c.contact) + detail('Téléphone',c.phone) + detail('Courriel',c.email) +
        (office() ? detail('Entente ALCOA',c.account) : '') + '</div>' +
        O.visitContact(c,true) +
        (c.address ? group(button('Copier l’adresse pour le GPS','plAddress',{client:c.id},'small','copy')) +
          '<textarea id="plAddressCopy" aria-label="Adresse pour le GPS" hidden readonly>' + esc(c.address) + '</textarea>' : '') +
        (c.notes ? tip(c.notes) : '');
      return wrap('<div class="pl-split"><h2>' + esc(c.name) + '</h2>' +
        group(
        button('Dossier d’étalonnage','plOpenCalibration',{client:c.id},'small','etal')+
        button('Page client','plOpenCalibration',{client:c.id,portal:'yes'},'small','portal')+
        link('Balance neuve','quotes',{client:c.id,equipment:'new'},'small','price')+
        (office() ? link('Nouvelle opportunité','opportunities',{new:'1',client:c.id},'small','opportunities') : '') +
        link('Nouveau bon','newOrder',{client:c.id},'','add') +
        link('Appel de service','newOrder',O.serviceParams(c.id),'','add')) + '</div>' +
        (contactInfo.replace(/<[^>]+>/g,'').trim() ? card(contactInfo) : '') +
        siteCard(c)+serviceHistory(c,orders)+
        card('<h3>Bons de travail</h3><div>' + (flatten(orders.map(o =>
          '<div class="pl-line pl-split"><span>' + esc(join([o.number,o.title])) + '</span>' + buttonLink(o) + '</div>')) ||
          empty('Aucun bon accessible pour cette compagnie.')) + '</div>') + link('Répertoire','clients',{},'ghost','team'));
    }
    return backTo('Consulte le répertoire des compagnies depuis Étalonnage.','clients');
  });

  const teamList = type => type === 'vehicle' ? db().vehicles : db().users;
  const typeLabel = type => type === 'vehicle' ? 'Véhicule' : 'Membre';
  function roster(type, title) {
    const entries = (type==='user'?planningUsers():[...teamList(type)]).sort((a,b) => Number(active(b))-Number(active(a)) || sortName(a,b));
    return card('<div class="pl-split"><h3>' + title + '</h3>' + link('Ajouter','team',{type},'small','add') +
      '</div><div>' + (flatten(entries.map(item => {
        const own = item.id === who().id;
        return '<div class="pl-line pl-split"><div class="pl-entry"><b>' + esc(item.name) + '</b>' +
          soft(join([item.role === 'bureau' ? 'Bureau' : item.role ? 'Terrain' : '',active(item) ? 'Actif' : 'Inactif',own && 'Mon profil'])) +
          (item.checkName ? soft('Nom similaire. Vérifie les affectations avant de modifier cette fiche.') : '') +
          '</div>' + group(link('Modifier','team',{type,id:item.id},'small','rename') + (own ? '' :
            button(active(item) ? 'Désactiver' : 'Réactiver','plToggle',{id:item.id,type},'small',active(item) ? 'close' : 'refresh'))) + '</div>';
      })) || empty('Aucun élément enregistré.')) + '</div>');
  }
  route('team','Équipe et véhicules','users',p => {
    if (!office()) return backTo('La gestion de l’équipe est réservée au bureau.');
    if (!['user','vehicle'].includes(p.type)) return wrap(
      '<div class="pl-split"><h2>Ressources</h2>' + link('Répartition','plan',{},'small','gantt') + '</div>' +
      '<div class="pl-editor">' + roster('user','Équipe') + roster('vehicle','Véhicules') + '</div>' +
      empty('Une désactivation retire le choix des prochaines visites et préserve les affectations passées.'));
    const item = byId(teamList(p.type),p.id);
    if (p.id && !item) return backTo('Fiche introuvable.','team');
    bind('#plResource');
    return formOpen('plResource') + card('<h2>' + typeLabel(p.type) + '</h2>' +
      input('name',p.type === 'vehicle' ? 'Identification du véhicule' : 'Nom',item?.name,'text','required') +
      (p.type === 'user' ? select('role','Accès à l’espace privé',[['terrain','Terrain'],['bureau','Bureau']],item?.role,
        item?.id === who().id ? 'disabled' : '') + empty('Le rôle s’applique seulement à l’espace d’essai. Aucun compte externe ne sera modifié.') : '') +
      errorBox + group(commit('Enregistrer','plResource') + link('Annuler','team',{},'ghost','cancel'))) + '</form>';
  });
  act('plResource',async el => {
    const form = el.closest('form');
    if (!office() || !form.reportValidity()) return;
    const p = O.current().params, list = teamList(p.type);
    const item = byId(list,p.id);
    const data = new FormData(form);
    const name = data.get('name').trim();
    const key=p.type==='user'?personKey:fold;
    if (!key(name)) return issue(form,'Indique un nom.');
    if ((!item || key(item.name)!==key(name)) && list.some(i=>i.id!==p.id && key(i.name)===key(name)))
      return issue(form,'Une fiche porte déjà ce nom. Vérifie aussi les fiches inactives ou précise le nom.');
    const fields = {name};
    if (p.type === 'user') {
      fields.role = item?.id === who().id ? item.role : data.get('role');
      if (!['bureau','terrain'].includes(fields.role)) return;
      if (fields.role === 'bureau' && item?.role !== 'bureau' &&
        !await confirmAsk('Accorder le rôle Bureau à ' + name + ' ?', 'Ce profil pourra consulter et modifier les données de l’espace d’essai.')) return;
    }
    if (!stillCurrent(form) || !office()) return toast('Les données ont changé. Rouvre la fiche.','error');
    if (item) Object.assign(item,fields);
    else list.push({id:uid(p.type),active:true,...fields});
    if (item && p.type==='user') O.reviewFollowups({userId:item.id});
    await save(join([typeLabel(p.type),name,item ? 'Modification' : 'Ajout']));
    go('team');
    toast('Fiche enregistrée.');
  });
  act('plToggle',async el => {
    const {type,id} = el.dataset;
    const item = byId(teamList(type),id);
    if (!office() || !item || id === who().id) return;
    const key = type === 'vehicle' ? 'vehicleIds' : 'userIds';
    const next = !active(item);
    if(next && type==='user' && teamList(type).some(u=>u.id!==id && active(u) && personKey(u.name)===personKey(item.name)))
      return toast('Une fiche active porte déjà ce nom. Précise le nom avant de réactiver la fiche.','error');
    if (!next && db().visits.some(v => v[key].includes(id) && order(v.orderId)?.status === 'open' && !done(v)))
      return toast('Une visite non terminée utilise encore cette ressource. Vérifie la répartition.','error');
    if (!next && type === 'vehicle') {
      const balances = new Map();
      for (const m of db().stock || []) {
        const delta = (m.to === id ? m.qty : 0) - (m.from === id ? m.qty : 0);
        if (delta) balances.set(m.ref, (balances.get(m.ref) || 0) + delta);
      }
      if ([...balances.values()].some(qty => qty !== 0))
        return toast('Transfère les pièces de ce véhicule avant de le désactiver.','error');
    }
    const action = next ? 'Réactiver ' : 'Désactiver ';
    const rev = db().revision;
    if (!await confirmAsk(action + item.name + ' ?','Les visites passées seront conservées.')) return;
    if (!office() || !el.isConnected || db().revision !== rev) return;
    item.active = next;
    if (type==='user' && !next) O.reviewFollowups({userId:id});
    await save(action + item.name);
    O.redraw();
    toast('Répertoire mis à jour.');
  });
})();


// Préparation du quart, bordereau de remise et annulation conservatrice.
;(() => {
  'use strict'
  const O=window.One
  const {order,visit,canSee,db,who,office,esc,link,button,act,confirmAsk,notify,save,toast,redraw}=O
  const own=v=>office()||v.userIds.includes(who().id)
  const contact=o=>O.effectiveContact?.(O.client(o.clientId))||O.client(o.clientId)
  const allowed=(o,v)=>!!o&&!!v&&v.orderId===o.id&&canSee(o.id)&&own(v)&&
    o.status==='open'&&!O.signed(o.id,v.id)
  const dateTime=at=>new Date(at).toLocaleString('fr-CA',{timeZone:'America/Toronto',dateStyle:'medium',timeStyle:'short'})
  const warn=msg=>toast(msg,'error')
  const taskLabels=[['weights','Poids étalons · types et quantités'],['tools','Outillage'],['parts','Pièces à charger'],
    ['documents','Documents disponibles hors ligne'],['access','Accès, consignes et protection']]
  const fields=[['sectors','Secteurs'],['access','Accès'],['safety','Sécurité'],['ppe','Protection'],
    ['hours','Réception'],['dock','Livraison']]
  const entry=(key,text)=>text?'<p><strong>'+esc(key)+'</strong> · '+esc(text)+'</p>':''
  function site(o) {
    const info=O.siteInstructions?.(O.client(o.clientId))||{}
    return fields.map(([key,label])=>entry(label,info[key])).join('')+
      (info.poRequired?'<strong class="warn">Bon de commande obligatoire</strong>':'')
  }
  const remaining=m=>m.items.map((line,n)=>line.qty-m.receipts.reduce((q,r)=>q+r.delivered[n],0))
  function deliveryState(m){
    if(!m)return ''
    if(!m.receipts.length)return 'À livrer'
    return !remaining(m).some(Boolean)?'Livrée':m.receipts.at(-1).delivered.some(Boolean)?'Partielle':'À reporter'
  }
  async function fingerprint(o,v){
    const c=contact(o), info=O.siteInstructions?.(O.client(o.clientId))||{}
    const key=[o.clientId,c.address,c.phone,c.contact,c.site,fields.map(([key])=>info[key]),info.poRequired,
      o.title,o.description,o.equipment,o.scaleCount,v.date,v.start,v.end,v.userIds,v.vehicleIds,v.note,
      v.delivery?.reference,v.delivery?.items,v.delivery?.receipts.length]
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(key)))
    return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')
  }
  function previous(o,v){
    const prior=db().visits.filter(item=>item.id!==v.id&&canSee(item.orderId)&&
      order(item.orderId).clientId===o.clientId && item.date+item.start<v.date+v.start &&
      (item.work?.summary||item.work?.follow)).sort((a,b)=>(b.date+b.start).localeCompare(a.date+a.start))[0]
    return prior?entry('Dernière intervention · '+O.fmtDate(prior.date),prior.work.summary)+entry('À reprendre',prior.work.follow):''
  }
  O.shiftPlan=list=>{
    const appointments=list.filter(v=>order(v.orderId)?.status==='open'&&own(v))
    if(!appointments.length)return ''
    const actor=who().id
    O.after(()=>{
      document.querySelectorAll('[data-prep-visit]').forEach(async box=>{
        const v=visit(box.dataset.prepVisit),o=order(v.orderId)
        const prior=v.preparations?.find(r=>r.by===actor)
        const hint=box.querySelector('[data-prep-state]')
        try{
          const key=await fingerprint(o,v)
          if(!box.isConnected||who().id!==actor)return
          const current=prior?.key===key
          if(current)for(const x of box.querySelectorAll('input'))x.checked=prior.tasks.includes(x.value)
          hint.textContent=current?prior.tasks.length+' / '+box.querySelectorAll('input').length+' vérifiés':
            prior?'Affectation ou consignes modifiées. Revérifie le matériel.':'Préparation à confirmer'
          hint.className=current?'good':'warn'
          box.querySelector('fieldset').disabled=!allowed(o,v)
        }catch{hint.textContent='Préparation indisponible.'}
      })
    })
    return '<section class="card stack"><h2>Préparer ma journée</h2><small>Les fiches ci-dessous sont sur cet appareil. Vérifie les documents dans Étalonnage avant le départ.</small>'+
      appointments.map(v=>{
        const o=order(v.orderId), c=contact(o), m=v.delivery
        const labels=taskLabels.filter(([key])=>key!=='weights'||o.kind==='calibration')
        return '<details data-prep-visit="'+esc(v.id)+'"><summary><strong>'+esc(v.start+' · '+[c.name,c.site,deliveryState(m)].filter(Boolean).join(' · '))+
          '</strong> <small data-prep-state></small></summary><div class="stack">'+
          O.visitContact(c)+site(o)+entry('Travail',o.title)+entry('Équipement',o.equipment)+
          entry('Consignes de la visite',v.note)+previous(o,v)+
          (m?entry('Commande '+m.reference,m.items.map((p,i)=>remaining(m)[i]+' × '+p.name).join(', ')):'')+
          button('Préparer les documents hors ligne','plDocuments',{visit:v.id},'small','folder')+
          '<fieldset class="stack" disabled><legend>Chargement à confirmer</legend>'+
          labels.map(([key,text])=>'<label><input type="checkbox" value="'+key+'">'+esc(text)+'</label>').join('')+
          button('Conserver les vérifications','plPrepare',{visit:v.id},'small','save')+'</fieldset>'+
          link(m?'Ouvrir la remise':'Ouvrir le bon','order',{order:o.id,visit:v.id},'small','bon')+'</div></details>'
      }).join('')+'</section>'
  }
  act('plDocuments',async el=>{
    const v=visit(el.dataset.visit),o=order(v?.orderId)
    if(!v||!o||!own(v)||!canSee(o.id)||o.status!=='open'||el.disabled||!el.isConnected)return
    if(!navigator.onLine)return warn('Sans réseau, ouvre les copies déjà sur cet appareil dans Étalonnage.')
    el.disabled=true
    try{
      const status=await parent.CDQOneQualification.openCompany(window,'documents',v.id)
      if(status==='ok'||!el.isConnected)return
      warn(status==='other'?'Ferme d’abord le dossier de l’autre client.':
        status==='pending'?'Actualise la visite avant de choisir les fichiers.':
        'Vérifie tes accès au dossier et les tâches en cours dans Étalonnage.')
    }catch{warn('Préparation interrompue. Vérifie les fichiers dans Étalonnage.')}
    finally{el.disabled=false}
  })
  act('plPrepare',async el=>{
    const v=visit(el.dataset.visit),o=order(v?.orderId), actor=who().id, box=el.closest('[data-prep-visit]')
    if(!allowed(o,v)||!box?.isConnected)return warn('Rouvre la visite.')
    const key=await fingerprint(o,v)
    if(!box.isConnected||who().id!==actor||visit(v.id)!==v||order(o.id)!==o||!allowed(o,v))return warn('La visite a changé.')
    const tasks=[...box.querySelectorAll('input:checked')].map(x=>x.value)
    v.preparations=(v.preparations||[]).filter(a=>a.by!==actor).concat({by:actor,at:new Date().toISOString(),tasks,key})
    await save('Préparation du quart · '+o.number)
    redraw()
    toast('Vérifications enregistrées sur cet appareil.')
  })
  O.deliveryState=deliveryState
  O.deliveryPanel=(o,v)=>{
    if(!v||!own(v)||v.orderId!==o.id)return ''
    const m=v.delivery, can=allowed(o,v)
    if(!m)return office()&&can?'<details class="card"><summary>Prévoir une livraison</summary><div class="stack" data-manifest>'+
      '<label class="field">Commande<input maxlength="120" name="reference"></label>'+
      '<label class="field">Articles · une ligne par pièce<textarea name="items" maxlength="6000" placeholder="2 x Câble 10 m&#10;1 x Indicateur"></textarea></label>'+
      button('Affecter à cette visite','plManifest',{visit:v.id},'','save')+'</div></details>':''
    const due=remaining(m), status=deliveryState(m)
    const photos=db().attachments.filter(a=>a.visitId===v.id && a.type==='image/jpeg')
    return '<section class="card stack"><div class="split"><h2>Livraison · '+esc(m.reference)+'</h2><b class="badge">'+status+'</b></div>'+
      m.receipts.map(r=>'<small>'+esc([dateTime(r.at),r.recipient,
        r.delivered.map((q,i)=>q+' × '+m.items[i].name).join(', '),r.reason,r.proof?'Photo au dossier':''].filter(Boolean).join(' · '))+'</small>').join('')+
      (can&&due.some(Boolean)?'<div class="stack" data-remise>'+m.items.map((line,i)=>!due[i]?'':'<fieldset><legend>'+esc(line.name)+' · '+due[i]+' à remettre</legend>'+
        '<div class="grid2">'+[['loaded','Chargées'],['delivered','Livrées']].map(([kind,label])=>
          '<label class="field">'+label+'<input type="number" min="0" max="'+due[i]+'" step="1" name="'+kind+i+'" required inputmode="numeric"></label>').join('')+'</div></fieldset>').join('')+
        '<label class="field">Destinataire<input name="recipient" maxlength="160"></label>'+
        '<label class="field">Motif si incomplet<input name="reason" maxlength="500"></label>'+
        '<label class="field">Photo de remise<select name="proof"><option value="">Aucune</option>'+
        photos.map(f=>'<option value="'+esc(f.id)+'">'+esc(f.name)+'</option>').join('')+'</select></label>'+
        link('Ajouter une photo de remise','work',{order:o.id,visit:v.id},'small','photo')+
        button('Confirmer la remise ou le report','plDeliver',{visit:v.id},'','save')+
        '<small>Ce reçu décrit la remise. Les mouvements d’inventaire et la facturation restent distincts.</small></div>':
        due.some(Boolean)?entry('Reste à livrer',m.items.map((p,i)=>due[i]+' × '+p.name).join(', ')):'')+'</section>'
  }
  act('plManifest',async el=>{
    const v=visit(el.dataset.visit),o=order(v?.orderId),box=el.closest('[data-manifest]')
    if(!office()||!allowed(o,v)||!box||v.delivery)return warn('Visite inaccessible.')
    const reference=box.querySelector('[name=reference]').value.trim()
    const lines=box.querySelector('[name=items]').value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean)
    const items=lines.map(s=>{
      const hit=/^([1-9]\d{0,5})\s*[x×]\s*(.{1,160})$/iu.exec(s)
      return hit&&{name:hit[2].trim(),qty:Number(hit[1])}
    })
    if(!reference||!items.length||items.length>100||items.some(x=>!x?.name)||
      new Set(items.map(x=>x.name.toLocaleLowerCase('fr-CA'))).size!==items.length)
      return warn('Inscris la commande et une quantité par article distinct, par exemple « 2 x Câble ».')
    if(!await confirmAsk('Confirmer la livraison du '+O.fmtDate(v.date)+' ?',contact(o).name+' · '+reference+' · '+team(v)))return
    if(!el.isConnected||!office()||visit(v.id)!==v||!allowed(o,v)||v.delivery)return warn('Rouvre la visite.')
    v.delivery={reference,items,receipts:[]}
    notify('Livraison prévue · '+o.number,'order',{order:o.id,visit:v.id},v.userIds)
    await save('Livraison prévue · '+o.number)
    redraw()
  })
  function team(v){return v.userIds.map(id=>db().users.find(u=>u.id===id)?.name).filter(Boolean).join(', ')}
  act('plDeliver',async el=>{
    const v=visit(el.dataset.visit),o=order(v?.orderId),box=el.closest('[data-remise]'),actor=who().id
    if(!allowed(o,v)||!box||!v.delivery)return warn('Visite inaccessible.')
    const m=v.delivery,due=remaining(m)
    const read=k=>box.querySelector('[name='+k+']')?.value.trim()||''
    if([...box.querySelectorAll('input[type=number]')].some(x=>!x.reportValidity()))return
    const loaded=due.map((_,i)=>Number(read('loaded'+i))),delivered=due.map((_,i)=>Number(read('delivered'+i)))
    if(delivered.some((q,i)=>q>loaded[i]||loaded[i]>due[i]))return warn('Vérifie le chargement et les quantités restantes.')
    const recipient=read('recipient'),reason=read('reason'),proof=read('proof')
    const left=due.map((q,i)=>q-delivered[i])
    if(delivered.some(Boolean)&&!recipient)return warn('Indique le destinataire.')
    if(left.some(Boolean)&&!reason)return warn('Précise le motif du report ou de la livraison partielle.')
    const summary=m.items.map((p,i)=>delivered[i]+' × '+p.name+' · reste '+left[i]).join(', ')
    if(!await confirmAsk('Confirmer cette remise ?',contact(o).name+' · '+summary))return
    if(!el.isConnected||who().id!==actor||visit(v.id)!==v||!allowed(o,v)||v.delivery!==m)return warn('La visite a changé.')
    m.receipts.push({id:O.uid('remise'),by:actor,at:new Date().toISOString(),recipient,reason,proof,loaded,delivered})
    notify('Livraison · '+o.number+' · '+deliveryState(m)+' · '+summary,'order',{order:o.id,visit:v.id},[])
    await save('Livraison · '+o.number+' · '+deliveryState(m))
    redraw()
  })
  O.checkCancellation=async o=>{
    if(!office()||!o||o.status!=='open'||!O.team.active||!navigator.onLine)return false
    const state=O.remote()
    if(!['synced','editing'].includes(O.team.status())||!state.scope||state.scope.actor!==who().id||
       state.scope.role!=='bureau'||!state.base||state.dirty||state.pending||state.reload)return false
    try{
      const reply=await O.sync.exchange(state.scope,null,state.base)
      const now=O.remote()
      return reply.unchanged===true&&reply.rev===state.base&&now.base===state.base&&now.serial===state.serial&&
        !now.dirty&&!now.pending&&!reply.deliveryAlertsUnavailable&&!reply.deliveryAlertsTruncated&&
        Array.isArray(reply.deliveryAlerts)&&!reply.deliveryAlerts.some(a=>!a.orderId||a.orderId===o.id)&&
        office()&&order(o.id)===o&&who().id===state.scope.actor
    }catch{return false}
  }
  function cancellable(o){
    return office()&&o?.status==='open'&&canSee(o.id)&&O.canEditOrder(o)&&
      !db().visits.some(v=>v.orderId===o.id&&(v.delivery||v.calibrations?.length||v.preparations?.length||
        v.startedAt||v.completedAt||v.done||v.signed))&&
      !db().orders.some(r=>r.sourceOrderId===o.id)&&
      !['expenses','feedback','stock','opportunities'].some(k=>(db()[k]||[]).some(r=>r.orderId===o.id))
  }
  O.cancelPanel=o=>cancellable(o)?'<details class="card"><summary>Annuler le bon</summary><div class="stack">'+
    '<label class="field">Motif d’annulation<input maxlength="300" id="pl-cancel-reason"></label>'+
    button('Annuler ce bon','plCancel',{order:o.id},'danger','cancel')+'</div></details>':''
  act('plCancel',async el=>{
    const o=order(el.dataset.order), reason=document.getElementById('pl-cancel-reason')?.value.trim()
    if(!cancellable(o)||!reason)return warn('Vérifie le bon et indique le motif.')
    if(!await confirmAsk('Annuler le bon '+o.number+' ?',contact(o).name+' · '+reason+'. Les visites seront retirées de l’horaire. Le bon et son historique seront conservés.'))return
    if(!el.isConnected||!await O.checkCancellation(o)||!el.isConnected||!cancellable(o))
      return warn('Vérifie la synchronisation de l’équipe avant d’annuler ce bon.')
    const recipients=[...new Set(db().visits.filter(v=>v.orderId===o.id).flatMap(v=>v.userIds))]
    o.status='cancelled'
    o.cancellation={reason,at:new Date().toISOString(),by:who().id}
    if(recipients.length)notify('Bon annulé · '+o.number,'order',{order:o.id},recipients)
    await save('Bon annulé · '+o.number)
    redraw()
    toast('Annulation enregistrée. Vérifie la confirmation de l’équipe dans Sauvegardes.')
  })
})()
