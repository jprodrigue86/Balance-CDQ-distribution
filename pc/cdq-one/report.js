// CDQ One • Rapport d’intervention. L’original ne dépend plus du bon courant.
(() => {
  'use strict';
  const O = window.One;
  const { route, act, db, save, go, button, link, esc, icon, uid, toast, confirmAsk, fmtDate, who, office, notify } = O;
  const MB = 1024 * 1024, maxFile = 2 * MB;
  const reports = oid => (db().reports || []).filter(r => r.orderId === oid);
  const files = (oid, vid) => (db().attachments || []).filter(f => f.orderId === oid && f.visitId === vid);
  const visits = oid => db().visits.filter(v => v.orderId === oid)
    .sort((a,b) => (a.date + a.start).localeCompare(b.date + b.start));
  const visitOf = (oid, vid) => visits(oid).find(v => v.id === vid);
  const viewable = oid => O.order(oid) && O.canSee(oid);
  const canWrite = (o, v) => o.status === 'open' && v && v.orderId === o.id && (office() || v.userIds.includes(who().id));
  const notFound = () => '<div class="empty">Ce dossier est introuvable ou inaccessible.</div>' + link('Mes bons','orders',{},'','bon');
  const byUser = id => db().users.find(u => u.id === id)?.name || 'Technicien';
  const hrs = min => Math.floor(min/60) + ' h ' + String(min%60).padStart(2,'0');
  const fmt = n => Number(n).toLocaleString('fr-CA',{maximumFractionDigits:3});
  const dateTime = date => new Date(date).toLocaleString('fr-CA',{timeZone:'America/Toronto', dateStyle:'medium',timeStyle:'short'});
  const visitDate = v => fmtDate(v.date) + ' · ' + v.start;
  const stateName = {signed:'Signé',refused:'Signature refusée',absent:'Client absent'};
  const sum = (rows,key) => rows.reduce((n,row) => n + Number(row[key]), 0);
  const latest = (oid,vid) => reports(oid).reverse().find(r => r.visitIds.includes(vid));
  O.signed = (oid,vid) => Boolean(latest(oid,vid));
  O.accepted = (oid,vid) => reports(oid).some(r => r.status === 'signed' && r.visitIds.includes(vid));
  O.workSummary = vid => O.visit(vid)?.work?.summary ||
    (db().daySheets || []).filter(s => s.visitId === vid && s.work).map(s => s.work).join('\n');

  function fail(message) { toast(message,'error'); }
  const dirty = () => document.querySelector('#rep-work form[data-dirty],#rep-sign[data-dirty],#rep-mail[data-dirty],[data-part-edit][data-dirty]');
  const guard = O.guard;
  O.guard = () => {
    if (guard?.() === false) return false;
    const current = dirty();
    if (!current) return true;
    if (!window.confirm('Quitter sans enregistrer les modifications de cette visite ?')) return false;
    delete current.dataset.dirty;
    return true;
  };
  window.addEventListener('beforeunload', e => {
    if (dirty()) { e.preventDefault(); e.returnValue = ''; }
  });
  act('repDiscard',async el => {
    const form = el.closest('form');
    if (!form || !await confirmAsk('Abandonner la saisie ?', 'Les informations déjà enregistrées seront conservées.')) return;
    if (form.isConnected) { delete form.dataset.dirty; O.redraw(); }
  });
  const reset = () => button('Abandonner la saisie','repDiscard',{},'ghost small rep-reset','cancel');
  function attachmentSize(f) { return fmt(Math.ceil(f.size / 1024)) + ' ko'; }
  function readAsURL(file) {
    return new Promise((resolve,reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(Error('Lecture du fichier impossible.'));
      reader.readAsDataURL(file);
    });
  }
  // Décoder avant de conserver les photos. Aucune adresse distante ni fichier actif dans le DOM.
  async function attachment(file, orderId, visitId) {
    if (!file.size || file.size > 24 * MB) throw Error('Choisir un fichier de 24 Mo ou moins.');
    let name = file.name.replace(/[\\/\u0000-\u001f]/g,'-').slice(0,140);
    let blob = file;
    if (file.type === 'application/pdf') {
      if (file.size > maxFile || !(await file.slice(0,5).text()).startsWith('%PDF-')) {
        throw Error('Choisir un PDF valide de 2 Mo ou moins.');
      }
      if (!/\.pdf$/i.test(name)) name += '.pdf';
    } else {
      if (!['image/png','image/jpeg','image/webp'].includes(file.type)) {
        throw Error('Choisir une image JPEG, PNG ou WebP, ou un PDF.');
      }
      const image = new Image();
      const url = URL.createObjectURL(file);
      try {
        image.src = url;
        await image.decode();
        const ratio = Math.min(1, 1600 / Math.max(image.width,image.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1,Math.round(ratio * image.width));
        canvas.height = Math.max(1,Math.round(ratio * image.height));
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff'; ctx.fillRect(0,0,canvas.width,canvas.height);
        ctx.drawImage(image,0,0,canvas.width,canvas.height);
        blob = await new Promise(resolve => canvas.toBlob(resolve,'image/jpeg',.84));
      } catch (_) { throw Error('Photo illisible. Choisir une autre image.'); }
      finally { URL.revokeObjectURL(url); }
      name = (name.replace(/\.[^.]*$/,'') || 'Photo') + '.jpg';
    }
    if (!blob || blob.size > maxFile) throw Error('Le fichier converti dépasse 2 Mo.');
    return {id:uid('pj'),orderId,visitId,name,type:blob.type,data:await readAsURL(blob),
            created:new Date().toISOString(),include:false,size:blob.size};
  }

  function validFile(f) {
    return ['image/jpeg','application/pdf'].includes(f.type) && typeof f.data === 'string' &&
      f.data.startsWith('data:' + f.type + ';base64,') && /^[A-Za-z0-9+/]+={0,2}$/.test(f.data.slice(f.data.indexOf(',')+1));
  }
  O.readFile = attachment;
  O.validFile = validFile;
  function fileRows(rows, editable) {
    return rows.map(f => {
      const image = validFile(f) && f.type === 'image/jpeg';
      const meta = '<span>' + esc(f.name) + '<small>' + attachmentSize(f) + '</small></span>';
      return '<div><div class="rep-file">' +
        (validFile(f) ? '<a download="' + esc(f.name) + '" href="' + esc(f.data) + '">' +
         (image ? '<img alt="Photo" src="' + esc(f.data) + '">' : icon('pdf',40)) + meta + icon('download',24) + '</a>' : meta) +
        (editable && f.type==='image/jpeg' && !O.visit(f.visitId)?.delivery?.receipts.some(r=>r.proof===f.id) ? '<button type="button" class="btn small" data-unfile="' + esc(f.id) + '" aria-label="Retirer ' + esc(f.name) + '">' + icon('delete',30) + '</button>' : '') +
        '</div>' + (editable && f.type==='image/jpeg' ? '<label class="rep-check"><input type="checkbox" data-include="' + esc(f.id) + '"' +
         (f.include?' checked':'') + '>Citer le fichier dans le rapport</label>' :
          '<small>' + (f.type==='application/pdf'?'Document antérieur conservé':f.include?'Cité dans le rapport':'Interne') + '</small>') + '</div>';
    }).join('');
  }

  function taskRow(task, editable) {
    return '<div class="rep-task"><label class="rep-check"><input type="checkbox" data-task="' + esc(task.id) + '"' +
      (task.done?' checked':'') + (editable?'':' disabled') + '><span>' + esc(task.text) + '</span></label>' +
      (editable?'<button type="button" class="btn small" data-untask aria-label="Retirer la tâche">' + icon('close',24) + '</button>':'') +
      '</div>';
  }
  function editor(root, oid, vid) {
    const form = root.querySelector('form');
    const actor = who().id;
    const initial = files(oid,vid).map(f => ({...f}));
    let pending = initial.slice(), loading = false;
    const changed = () => {
      form.dataset.dirty = '1';
      root.querySelector('[data-work-state]').textContent = 'Modifications à enregistrer';
      root.querySelector('[data-work-state]').classList.add('rep-danger');
    };
    form.addEventListener('input',changed);
    const tasks = form.querySelector('[data-tasks]');
    const draft = form.elements.newtask;
    function addTask() {
      if (!draft.value.trim()) return false;
      tasks.insertAdjacentHTML('beforeend',taskRow({id:uid('task'), text:draft.value.trim(), done:false},true));
      draft.value = ''; changed(); return true;
    }
    draft.addEventListener('keydown',e => {
      if (e.key === 'Enter') { e.preventDefault(); if (!addTask()) draft.focus(); }
    });
    form.querySelector('[data-addtask]').onclick = () => { if(!addTask()) fail('Inscrire une tâche.'); draft.focus(); };
    tasks.onclick = e => {
      const remove = e.target.closest('[data-untask]');
      if (remove) { remove.closest('.rep-task').remove(); changed(); }
    };
    const rows = form.querySelector('[data-files]');
    function paintFiles() { rows.innerHTML = fileRows(pending,true); }
    rows.addEventListener('change',e => {
      const f = pending.find(f => f.id === e.target.dataset.include);
      if (f) f.include = e.target.checked;
    });
    rows.addEventListener('click',async e => {
      const target = e.target.closest('[data-unfile]');
      if (!target || loading) return;
      const f = pending.find(f => f.id === target.dataset.unfile);
      if (f?.type==='image/jpeg' && !O.visit(vid)?.delivery?.receipts.some(r=>r.proof===f.id) && await confirmAsk('Retirer ce fichier de la visite ?',f.name)) {
        pending = pending.filter(item => item.id !== f.id); paintFiles(); changed();
      }
    });
    function busy(on) {
      loading = on;
      form.querySelectorAll('input[type=file], button[type=submit]').forEach(el => {el.disabled = on;});
    }
    for (const input of form.querySelectorAll('[type=file]')) {
      input.onchange = async () => {
        const incoming = [...input.files]; input.value = '';
        if (!incoming.length || loading) return;
        busy(true);
        try {
          const otherFiles = db().attachments.filter(f => f.orderId !== oid || f.visitId !== vid);
          for (const item of incoming) {
            if(!['image/png','image/jpeg','image/webp'].includes(item.type))
              throw Error('Les rapports restent dans Étalonnage. Choisis une photo de l’intervention.');
            const f = await attachment(item,oid,vid);
            if (!form.isConnected) return;
            if (pending.some(old => old.data === f.data)) { fail('Ce fichier est déjà joint à cette visite.'); continue; }
            if (!(O.team?.active && O.sync.separateFiles()) &&
                !O.sync.localFits({...db(),attachments:otherFiles.concat(pending,f)})) {
              throw Error('Limite locale des pièces jointes atteinte. Aucun fichier existant n’a été remplacé.');
            }
            pending.push(f); paintFiles(); changed();
          }
        } catch (error) { fail(error.message); }
        finally { busy(false); }
      };
    }
    form.onsubmit = async e => {
      e.preventDefault();
      if (loading) return;
      const o = O.order(oid), v = visitOf(oid,vid);
      if (!viewable(oid) || actor !== who().id || !canWrite(o,v) || O.signed(oid,vid)) return fail('Cette visite n’est plus modifiable.');
      addTask();
      const fields = Object.fromEntries(['problem','po','equipment','summary','follow','privateNote']
        .map(k => [k,form.elements[k].value.trim()]));
      fields.tasks = [...tasks.querySelectorAll('[data-task]')].map(box => ({
        id:box.dataset.task, text:box.nextElementSibling.textContent, done:box.checked
      }));
      const preview = e.submitter?.value === 'preview';
      busy(true);
      try {
        v.work = fields;
        db().attachments = db().attachments.filter(f => f.orderId !== oid || f.visitId !== vid).concat(pending);
        await save('Travaux et documents · ' + o.number);
        if (!form.isConnected) return;
        delete form.dataset.dirty;
        toast('Travaux enregistrés.');
        go(preview?'report':'order',{order:oid,visit:vid});
      } catch (error) { fail(error.message); }
      finally { busy(false); }
    };
  }

  route('work','Travaux et documents','note',p => {
    const oid = p.order, vid = p.visit, o = O.order(oid), v = visitOf(oid,vid);
    if (!viewable(oid) || !v) return notFound();
    const w = v.work || {equipment:o.equipment || '',po:o.po || ''}, editable = canWrite(o,v) && !O.signed(oid,vid);
    const ro = editable ? '' : ' readonly';
    const field = (name,label,rows=0,placeholder='') => {
      const val = esc(w[name] || ''), attrs = ' name="' + name + '" placeholder="' + esc(placeholder) + '"' + ro;
      return '<label>' + label + (rows?'<textarea rows="' + rows + '" maxlength="3000"' + attrs + '>' + val +
        '</textarea>':'<input maxlength="120"' + attrs + ' value="' + val + '">') + '</label>';
    };
    const upload = (name,attrs,ic) => '<label class="btn rep-upload">' + icon(ic,28) + name +
      '<input type="file" aria-label="' + name + '" ' + attrs + '></label>';
    O.after(() => {
      const el = document.querySelector('#rep-work');
      if (el && editable) editor(el,oid,vid);
      else if (el) el.querySelector('form').onsubmit = e => e.preventDefault();
    });
    const attached = files(oid,vid);
    return `<div id="rep-work" class="rep-col">
      <div class="split"><div><h2>${esc(O.client(o.clientId)?.name || o.number)}</h2><div class="muted">${esc(o.number)} · ${esc(visitDate(v))}</div></div>
        <span class="badge" data-work-state>${editable ? 'En saisie' : 'Lecture seule'}</span></div>
      ${O.partAction?.(o,v)||''}
      <form class="rep-col"><div class="rep-grid">
        <div class="card rep-col">
          <h3>Rapport au client</h3>
          <div class="rep-fields">${field('equipment','Équipement',0,'P. ex. Balance B-02')}${field('po','Commande (PO)')}</div>
          ${field('problem','Problème signalé',2)}${field('summary','Travaux effectués',5,'Résumé pour le client. Si vide, le travail des feuilles de journée est repris.')}${field('follow','Recommandations et suivi',2)}
        </div>
        <div class="rep-col">
          <div class="card rep-col"><h3>Suivi interne</h3>
            <div class="rep-col" data-tasks>${(w.tasks || []).map(t => taskRow(t,editable)).join('')}</div>
            ${editable?'<div class="rep-task"><input aria-label="Nouvelle tâche" name="newtask" maxlength="220" placeholder="Nouvelle tâche"><button type="button" class="btn small" data-addtask aria-label="Ajouter la tâche">'+icon('add',28)+'</button></div>':''}
            ${field('privateNote','Note interne',2,'Pour l’équipe seulement')}
            <small>Les tâches et la note interne sont exclues du rapport.</small>
          </div>
          <div class="card rep-col"><h3>Photos et documents</h3>
            ${editable?'<div class="rep-flex">'+upload('Caméra','accept="image/*" capture="environment"','photo')+upload('Importer','accept="image/jpeg,image/png,image/webp" multiple','folder')+'</div><small>Les photos sont réduites. Seuls les noms cochés figurent sur le rapport.</small>':''}
            <div class="rep-col" data-files>${fileRows(attached,editable)}</div>
          </div>
        </div>
      </div>
      <div class="rep-flex">${editable ?
        '<button type="submit" value="save" class="btn">'+icon('save')+'Enregistrer</button><button type="submit" value="preview" class="btn primary">'+icon('report')+'Enregistrer et voir le rapport</button>' :
        link('Rapport de service','report',{order:oid,visit:vid},'primary','report') + link('Retour au bon','order',{order:oid,visit:vid},'','bon')}</div>
      ${editable ? reset() : ''}
      </form></div>`;
  });

  // N’emporter que les données destinées au client. Les notes du bureau, le
  // temps interne et les conditions commerciales restent hors de l’original.
  function snapshot(o, selected) {
    const client = O.effectiveContact(O.client(o.clientId));
    const days = selected.map(v => {
      const w = v.work || {equipment:o.equipment || '',po:o.po || ''}, atVisit = row => row.orderId === o.id && row.visitId === v.id;
      const time = db().hours.filter(row => atVisit(row) && ['work','out','back'].includes(row.kind))
        .map(h => ({id:h.id, person:byUser(h.userId), kind:h.kind, date:h.date, start:h.start, end:h.end,
          pause:h.pauseStart && h.pauseEnd ? h.pauseStart + '–' + h.pauseEnd : '', minutes:h.minutes}))
        .sort((a,b) => (a.date+a.start).localeCompare(b.date+b.start));
      const trips = db().trips.filter(atVisit).map(t => ({
        id:t.id,vehicle:db().vehicles.find(car => car.id === t.vehicleId)?.name || 'Trajet',
        from:t.start,to:t.end,km:t.km,kind:t.kind,estimate:!!t.estimate,minutes:t.minutes * t.userIds.length
      }));
      const items = db().lines.filter(atVisit).map(l => ({
        id:l.id, name:l.name, detail:l.detail, qty:l.qty, unit:l.unit, ugs:l.ugs, ref:l.ref
      }));
      const docs = files(o.id,v.id).filter(f => f.include && f.type==='image/jpeg').map(f => ({id:f.id,name:f.name}));
      return {
        id:v.id,date:v.date,start:v.start,end:v.end, equipment:w.equipment || '',po:w.po || '',
        problem:w.problem || '',summary:O.workSummary(v.id) || '',follow:w.follow || '',time,trips,items,docs
      };
    });
    const previouslySigned = reports(o.id).filter(r => r.status === 'signed').map(r => r.number);
    return {order:o.number, title:o.title, client:client.name, address:client.address,
      site:client.site, contact:client.contact, phone:client.phone, days, previouslySigned};
  }

  function totals(days) {
    const time = days.flatMap(d => d.time);
    const trips = days.flatMap(d => d.trips);
    return {
      minutes:sum(time,'minutes'), travel:sum(time.filter(t => t.kind !== 'work'),'minutes'),
      km:sum(trips.filter(t => !t.estimate),'km')
    };
  }
  const label = {work:'Sur place',out:'Aller',back:'Retour'};
  const txt = str => esc(str ?? '');
  const band = (title,right='') => '<div class="rep-band"><strong>' + txt(title) + '</strong><span>' + txt(right) + '</span></div>';
  const bodyLine = (name, value, colored=false) => value ?
    '<div class="rep-body' + (colored?' rep-tint':'') + '">' + (name?'<b>'+txt(name)+'</b> · ':'') + txt(value) + '</div>':'';
  const qty = row => [fmt(row.qty),row.unit].filter(Boolean).join(' ');
  const totalText = t => hrs(t.minutes) + ' · ' + fmt(t.km) + ' km';
  function dayHtml(d) {
    const rows = d.time.map(t => '<tr><td>' + txt(t.person) + '</td><td>' + txt(label[t.kind]) +
      (t.date !== d.date ? ' · '+txt(fmtDate(t.date)):'') + '<br>' + txt(t.start) + '–' + txt(t.end) +
      (t.end < t.start?' (+1 j)':'') + (t.pause?'<br>Pause ' + txt(t.pause):'') + '</td><td>' + hrs(t.minutes) + '</td></tr>').join('');
    return band(fmtDate(d.date),'RDV ' + d.start + ' – ' + d.end) +
      bodyLine('Équipement', d.equipment) + bodyLine('Commande', d.po) + bodyLine('Demande',d.problem) +
      bodyLine('Travaux',d.summary || 'À compléter') + bodyLine('Suivi',d.follow,true) +
      (rows?'<table><thead><tr><th>Technicien</th><th>Intervention</th><th>Durée</th></tr></thead><tbody>' +
        rows + '</tbody></table>':bodyLine('Heures','À confirmer')) +
      d.trips.map(t => t.estimate ?
        bodyLine('Retour estimé',t.vehicle + ' · ' + hrs(t.minutes) + ' et ' + fmt(t.km) + ' km exclus du cumul',true) :
        bodyLine(label[t.kind],t.vehicle + ' · ' + t.from + '–' + t.to + ' · ' + fmt(t.km) + ' km')).join('') +
      d.items.map(row => bodyLine(qty(row),[row.name,row.detail,row.ugs].filter(Boolean).join(' · '))).join('') +
      (d.docs.length ? bodyLine('Documents associés',d.docs.map(f => f.name).join(', ')):'') +
      '<div class="rep-totals">Visite · ' + totalText(totals([d])) + '</div>';
  }
  function signBlock(title, name, png, at) {
    const valid = typeof png === 'string' && /^data:image\/png;base64,[a-zA-Z0-9+/]+=*$/.test(png);
    return '<div class="rep-sig"><div class="rep-sig-title">' + title + '</div><div class="rep-sig-body">' + txt(name) +
      (valid?'<img alt="Signature" src="' + esc(png) + '"><div class="rep-stamp">' + txt(dateTime(at)) + '</div>':'') +
      '</div></div>';
  }
  function documentHtml(s,r) {
    const t = totals(s.days);
    return '<article class="rep-doc"><div class="rep-brand"><img src="assets/logo.png" alt="Balance CDQ"><div>' +
      '<strong>Rapport de service</strong><span>' + txt(r?.number || 'Brouillon') + ' · ' + txt(s.order) + '</span></div></div>' +
      band(s.client,r ? stateName[r.status] : 'Aperçu') +
      bodyLine('',[s.site,s.address].filter(Boolean).join(' · ')) + bodyLine('',[s.contact,s.phone].filter(Boolean).join(' · ')) +
      bodyLine('Intervention',s.title) +
      (s.previouslySigned.length?bodyLine('Déjà signé',s.previouslySigned.join(', ') + ' · hors cumul'):'') +
      s.days.map(dayHtml).join('') +
      band('Cumul confirmé',s.days.length + (s.days.length > 1 ? ' visites' : ' visite')) +
      '<div class="rep-totals">' + totalText(t) + ' · dont ' + hrs(t.travel) + ' de route</div>' +
      (r ? bodyLine('Commentaire du client',r.comment) + bodyLine('Suivi demandé',r.reason) +
        '<div class="rep-sigs">' + signBlock('Technicien',r.tech,r.techSig,r.techAt) +
          signBlock('Client',r.status === 'signed' ? r.name : stateName[r.status],r.clientSig,r.clientAt) +
        '</div>' : '') +
      '<div class="rep-contact">Essai privé CDQ One · Balance Centre-du-Québec · 2365, rue Canadien, Drummondville, QC J2C 7W1 · (819) 857-0555</div></article>';
  }

  // Les retours confirmés après la signature complètent le dossier sans
  // changer les heures du document présenté au client.
  function supplement(r) {
    const ids = r.snapshot.days.flatMap(d => d.time.map(t => t.id));
    const tripIds = r.snapshot.days.flatMap(d => d.trips.filter(t => !t.estimate).map(t => t.id));
    const match = t => t.orderId === r.orderId && r.visitIds.includes(t.visitId) && t.kind === 'back';
    const time = db().hours.filter(t => match(t) && !ids.includes(t.id));
    const trips = db().trips.filter(t => match(t) && !t.estimate && !tripIds.includes(t.id));
    if (!time.length && !trips.length) return '';
    const extra = totals([{time,trips}]), base = totals(r.snapshot.days);
    return '<aside class="card rep-col"><h3>Complément après signature</h3><strong class="rep-confirm">+ ' +
      totalText(extra) + '</strong>' + time.map(t => '<div>' + txt(fmtDate(t.date)) + ' · ' + txt(byUser(t.userId)) +
        ' · ' + txt(t.start) + '–' + txt(t.end) + '</div>').join('') +
      '<div>Cumul avec retour · ' + totalText({minutes:base.minutes+extra.minutes,km:base.km+extra.km}) +
      '</div><small>L’original imprimé conserve les heures et kilomètres confirmés lors de la signature.</small></aside>';
  }


  // Export lettre autonome. Seules les données de l’aperçu passent dans le
  // document. Texte WinAnsi encodé en hexadécimal, images JPEG réencodées.
  const printData = new WeakMap();
  async function letterPdf(preview,s,r) {
    const navy = '0.01 0.09 0.17',blue = '0 0.34 0.72',ink = '0.025 0.13 0.25',pale = '0.91 0.95 1',white = '1 1 1';
    const objs = [null,'<< /Type /Catalog /Pages 2 0 R >>',null];
    const put = obj => objs.push(obj) - 1;
    for (const face of ['Helvetica','Helvetica-Bold']) {
      put('<< /Type /Font /Subtype /Type1 /BaseFont /'+face+' /Encoding /WinAnsiEncoding >>');
    }
    const screen = document.createElement('canvas').getContext('2d');
    function jpg(c) {
      const image = atob(c.toDataURL('image/jpeg',.93).split(',')[1]);
      return put('<< /Type /XObject /Subtype /Image /Width '+c.width+' /Height '+c.height+
        ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+image.length+' >>\nstream\n'+image+'\nendstream');
    }
    async function picture(el,w,h,bg) {
      if (!el) return null;
      await el.decode();
      const c = document.createElement('canvas'); c.width = 3*w; c.height = 3*h;
      const ctx = c.getContext('2d'); ctx.fillStyle = bg; ctx.fillRect(0,0,c.width,c.height);
      const scale = Math.min(c.width/el.naturalWidth,c.height/el.naturalHeight);
      const width = el.naturalWidth * scale, height = el.naturalHeight * scale;
      ctx.drawImage(el,(c.width-width)/2,(c.height-height)/2,width,height);
      return jpg(c);
    }
    const logo = await picture(preview.querySelector('.rep-brand img'),115,48,'#03172b').catch(() => null);
    const tech = await picture(preview.querySelector('.rep-sig:first-child img'),200,53,'#fff');
    const client = await picture(preview.querySelector('.rep-sig:last-child img'),200,53,'#fff');
    if (r && (!tech || (r.status==='signed' && !client))) throw Error('Vérifier les signatures avant de produire le PDF.');
    const pages = [];
    let ops,used,y;
    function rect(x,top,w,h,color) {
      ops.push(color+' rg '+x+' '+(792-top-h)+' '+w+' '+h+' re f');
    }
    function image(id,x,top,w,h) {
      used.add(id);
      ops.push('q '+w+' 0 0 '+h+' '+x+' '+(792-top-h)+' cm /I'+id+' Do Q');
    }
    const font = (size,bold) => (bold?'bold ':'') + size + 'px Arial,sans-serif';
    const narrow = s => String(s).normalize('NFC').replace(/[\t\u00a0\u202f]/g,' ').replaceAll('\r','');
    const chars = '€_‚ƒ„…†‡ˆ‰Š‹Œ_Ž__‘’“”•–—˜™š›œ_žŸ';
    function write(x,top,value,size=10,bold=false,tone=ink) {
      const text = narrow(value);
      if (!text) return;
      const codes = Array.from(text, c => c.charCodeAt(0) > 255 ? (chars.includes(c) ? 128 + chars.indexOf(c) : -1) : c.charCodeAt(0));
      if (codes.includes(-1)) {
        // Conserver les noms dans les alphabets absents de WinAnsi.
        const c = document.createElement('canvas');
        screen.font=font(size,bold);
        const w=Math.min(588-x, Math.ceil(screen.measureText(text).width)+3), h=size+5;
        c.width=w*3; c.height=h*3;
        const t=c.getContext('2d'); t.scale(3,3); t.font=screen.font;
        t.fillStyle=tone===white?'#02172c':'#fff'; t.fillRect(0,0,w,h);
        t.fillStyle=tone===white?'#fff':'#03182e'; t.fillText(text,0,size+1,w);
        image(jpg(c),x,top-size-1,w,h);
        return;
      }
      const hex = codes.map(n=>n.toString(16).padStart(2,'0')).join('');
      ops.push('BT /F'+(bold?2:1)+' '+size+' Tf '+tone+' rg '+x+' '+(792-top)+' Td <'+hex+'> Tj ET');
    }
    function wrap(value,width,size=10,bold=false) {
      screen.font=font(size,bold);
      const fit = s => screen.measureText(s).width <= width*.97;
      const rows=[];
      for(const para of narrow(value).split('\n')) {
        let line='';
        for(const word of para.trim().split(/\s+/)) {
          const joined=(line ? line+' ' : '')+word;
          if (fit(joined)) { line=joined; continue; }
          if (line) rows.push(line);
          line='';
          for(const ch of word) {
            if (!fit(line+ch)) { rows.push(line); line=''; }
            line+=ch;
          }
        }
        rows.push(line);
      }
      return rows;
    }
    function newPage() {
      ops=[]; used=new Set(); pages.push({ops,used});
      rect(0,0,612,68,navy); rect(0,68,612,2,'0.85 0 0.16');
      if(logo) image(logo,24,9,115,48);
      else write(24,36,'Balance CDQ',13,true,white);
      write(166,29,'RAPPORT DE SERVICE',16,true,white);
      write(166,48,(r?.number || 'Brouillon')+'  ·  '+s.order,10,true,white);
      // Plancher 30.33 · repère et téléphone dans le bleu des bandeaux nº 9.
      ops.push('q 0 0.4 0.87451 rg 0.72 0 0 -0.72 411 779 cm 5 0 m 2.3 0 0 2.4 0 5 c 0 8 5 15 5 15 c 5 15 10 8 10 5 c 10 2.4 7.7 0 5 0 c h 5 3 m 6.1046 3 7 3.8954 7 5 c 7 6.1046 6.1046 7 5 7 c 3.8954 7 3 6.1046 3 5 c 3 3.8954 3.8954 3 5 3 c h f* Q');
      ops.push('q 0 0.4 0.87451 rg 0.72 0 0 -0.72 411 753 cm 2 0 m 5 1 l 4 5 l 3 6 l 4.3333 8.6667 6 10.3333 8 11 c 9 9 l 13 11 l 12 14 l 10.6667 15.3333 8.3333 14.6667 5 12 c 0 8 -1 2 2 0 c h f* Q');
      write(427,22,'2365, rue Canadien',9,false,white);
      write(427,35,'Drummondville, QC J2C 7W1',9,false,white);
      write(427,48,'(819) 857-0555',10,true,white);
      y=84;
    }
    const room = h => { if(y+h>749) newPage(); };
    function title(name,right='') {
      room(50); rect(24,y,564,20,navy); rect(24,y,5,20,blue);
      write(36,y+14,name,10,true,white); write(438,y+14,right,9,true,white); y+=24;
    }
    function line(label,value,bold=false) {
      if (!value) return;
      const lines=wrap(value, label?425:548,10,bold);
      room(Math.min(40,lines.length*14));
      lines.forEach((text,i) => {
        room(14);
        if(!i&&label) write(31,y+10,label,10,true,blue);
        write(label?151:31,y+10,text,10,bold);
        y+=14;
      });
      y+=3;
    }
    function total(label,value) {
      room(27); rect(24,y,564,20,pale); write(31,y+14,label,10,true);
      write(250,y+14,value,10,true,blue); y+=27;
    }
    newPage();
    title('CLIENT ET INTERVENTION',r?stateName[r.status]:'Aperçu');
    line('Compagnie',s.client,true);
    line('Emplacement',[s.site,s.address].filter(Boolean).join(' · '));
    line('Contact',[s.contact,s.phone].filter(Boolean).join(' · '));
    line('Intervention',s.title);
    if (s.previouslySigned.length) line('Déjà signé, exclu',s.previouslySigned.join(', '));
    for (const d of s.days) {
      const day=fmtDate(d.date).toUpperCase();
      title(day,'RDV '+d.start+' – '+d.end);
      line('Équipement',d.equipment); line('Commande',d.po); line('Demande',d.problem);
      line('Travaux',d.summary || 'À compléter'); line('Suivi',d.follow);
      let fresh=true;
      if(!d.time.length) line('Heures','À confirmer');
      for(const t of d.time) {
        const person=wrap(t.person,155,9);
        const detail=wrap([label[t.kind],(t.date!==d.date?t.date+' ':'')+t.start+'–'+t.end+(t.end<t.start?' (+1 j)':''),
          t.pause?'Pause '+t.pause:''].filter(Boolean).join('   ·   '),306,9);
        const h=Math.max(person.length,detail.length)*12+7;
        if(y+h+(fresh?18:0)>749){ newPage(); title(day,'Suite'); fresh=true; }
        if(fresh){
          rect(24,y,564,17,'0.44 0.73 1');
          write(31,y+12,'Technicien',9,true); write(201,y+12,'Intervention',9,true); write(520,y+12,'Durée',9,true);
          y+=17; fresh=false;
        }
        person.forEach((text,i)=>write(31,y+12+12*i,text,9));
        detail.forEach((text,i)=>write(201,y+12+12*i,text,9));
        write(520,y+12,hrs(t.minutes),9,true); y+=h; rect(24,y-1,564,1,pale);
      }
      y+=3;
      for(const t of d.trips) line(t.estimate?'Retour estimé':label[t.kind],
        [t.vehicle,t.from+'–'+t.to,fmt(t.km)+' km',t.estimate?hrs(t.minutes)+' · hors cumul':''].filter(Boolean).join(' · '));
      for(const row of d.items) line(qty(row),[row.name,row.detail,row.ugs].filter(Boolean).join(' · '));
      for(const doc of d.docs) line('Document associé',doc.name);
      total('Cumul de la visite',totalText(totals([d])));
    }
    const t=totals(s.days);
    if (r) room(168);
    total('Cumul confirmé',totalText(t)+' · dont '+hrs(t.travel)+' de route');
    if(r){
      line('Commentaire',r.comment); line('Suivi demandé',r.reason);
      const names=[wrap(r.tech,252,10,true),wrap(r.name || stateName[r.status],252,10,true)];
      const h=13*Math.max(...names.map(lines=>lines.length))+97;
      room(h);
      for(let i=0;i<2;i++){
        const x=24+i*287,id=i?client:tech;
        rect(x,y,277,h,pale);rect(x,y,277,19,navy);
        write(x+10,y+13,i?'Signature du client':'Signature du technicien',10,true,white);
        names[i].forEach((text,n)=>write(x+10,y+32+n*13,text,10,true));
        if(id){
          image(id,x+38,y+h-72,200,53);
          write(x+10,y+h-6,dateTime(i?r.clientAt:r.techAt),9);
        }
      }
    }
    const kids=[];
    for(const [i,p] of pages.entries()){
      ops=p.ops;
      rect(24,757,564,1,blue);
      write(24,774,'ESSAI PRIVÉ  ·  CDQ ONE  ·  '+s.order,9,true,blue);
      write(518,774,(i+1)+' / '+pages.length,9,true);
      const stream=ops.join('\n');
      const content=put('<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream');
      const images=[...p.used].map(id=>'/I'+id+' '+id+' 0 R').join(' ');
      const page=put('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> /XObject << '+images+' >> >> /Contents '+content+' 0 R >>');
      kids.push(page+' 0 R');
    }
    objs[2]='<< /Type /Pages /Count '+pages.length+' /Kids ['+kids.join(' ')+'] >>';
    let file='%PDF-1.4\n%\xe2\xe3\xcf\xd3\n';
    const xref=['0000000000 65535 f '];
    for(let id=1;id<objs.length;id++){
      xref.push(String(file.length).padStart(10,'0')+' 00000 n ');
      file+=id+' 0 obj\n'+objs[id]+'\nendobj\n';
    }
    const at=file.length;
    file+='xref\n0 '+objs.length+'\n'+xref.join('\n')+'\ntrailer\n<< /Size '+objs.length+' /Root 1 0 R >>\nstartxref\n'+at+'\n%%EOF\n';
    const bytes=new Uint8Array(file.length);
    for(let i=0;i<bytes.length;i++) bytes[i]=file.charCodeAt(i);
    return new Blob([bytes],{type:'application/pdf'});
  }
  act('repPdf',async () => {
    const preview = document.getElementById('rep-preview');
    const {s,r} = printData.get(preview);
    const blob = await letterPdf(preview,s,r);
    if (preview.isConnected) O.download((r?.number || s.order+'-brouillon')+'.pdf',blob);
  });

  function startPrint() {
    const article = document.querySelector('#rep-preview .rep-doc');
    if (!article) return;
    finishPrint();
    const print = document.createElement('div');
    print.className = 'rep-print'; print.append(article.cloneNode(true));
    document.body.append(print); document.documentElement.classList.add('rep-printing');
  }
  function finishPrint() {
    document.documentElement.classList.remove('rep-printing');
    document.querySelector('body > .rep-print')?.remove();
  }
  window.addEventListener('beforeprint',startPrint);
  window.addEventListener('afterprint',finishPrint);
  act('repPrint',async () => {
    startPrint();
    try { await O.print(); }
    finally { window.setTimeout(finishPrint,60000); }
  });
  // Une copie HTML portable reste consultable hors ligne, même sans pilote d’impression.
  act('repCopy',el => {
    const orig = document.querySelector('#rep-preview .rep-doc');
    const out = orig.cloneNode(true), logo = orig.querySelector('.rep-brand img');
    try {
      const c = document.createElement('canvas'); c.width = logo.naturalWidth; c.height = logo.naturalHeight;
      c.getContext('2d').drawImage(logo,0,0); out.querySelector('.rep-brand img').src = c.toDataURL();
    } catch (_) { out.querySelector('.rep-brand img').replaceWith('Balance CDQ'); }
    let css = '';
    try {
      for (const sheet of document.styleSheets) {
        if (sheet.href && /\/report\.css(?:[?#]|$)/.test(sheet.href)) {
          css = [...sheet.cssRules].map(rule => rule.cssText).join('\n'); break;
        }
      }
    } catch (_) { /* fichier local, feuille de style inaccessible */ }
    const basic = 'body{max-width:820px;margin:0 auto;padding:14px;font:15px sans-serif;color:#001e42}img{max-width:120px}.rep-band{margin:12px 0;background:#def;padding:8px;display:flex;justify-content:space-between}.rep-sigs{display:flex;justify-content:space-around}.rep-sig-body{display:grid}.rep-totals{font-weight:bold}table{width:100%}td,th{text-align:left;border:1px solid #a4c3db;padding:4px}';
    const name = el.dataset.ref.replace(/[^A-Za-z0-9-]/g,'-');
    const html = '<!doctype html><html lang="fr-CA"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;; img-src data:; style-src &apos;unsafe-inline&apos;">' +
      '<title>' + name + '</title><style>' + basic + css + '</style><body>' + out.outerHTML + '</body></html>';
    O.download(name + '.html',new Blob([html],{type:'text/html;charset=utf-8'}));
  });

  function signaturePad(section) {
    const canvas = section.querySelector('canvas'), ctx = canvas.getContext('2d');
    const undo = section.querySelector('[data-undo]'), clear = section.querySelector('[data-clear]');
    let pointer = null, trail = [], paths = [];
    const point = e => {
      const rect = canvas.getBoundingClientRect();
      return [(e.clientX - rect.left) * canvas.width/rect.width,(e.clientY - rect.top) * canvas.height/rect.height];
    };
    function line(points) {
      if (!points.length) return;
      ctx.beginPath(); ctx.moveTo(...points[0]);
      for (const p of points.slice(1)) ctx.lineTo(...p);
      ctx.strokeStyle = '#07335e'; ctx.lineWidth = 4; ctx.lineJoin = ctx.lineCap = 'round'; ctx.stroke();
    }
    function draw() {
      ctx.clearRect(0,0,canvas.width,canvas.height); paths.forEach(p => line(p.points));
      undo.disabled = clear.disabled = !paths.length;
    }
    canvas.onpointerdown = e => {
      if (pointer !== null || e.button !== 0) return;
      e.preventDefault(); canvas.setPointerCapture(e.pointerId); pointer = e.pointerId; trail = [point(e)];
    };
    canvas.onpointermove = e => {
      if (pointer !== e.pointerId) return;
      const [x,y] = point(e);
      if (x < 0 || x > canvas.width || y < 0 || y > canvas.height) return;
      trail.push([x,y]); line(trail.slice(-2));
    };
    canvas.onpointerup = e => {
      if (pointer !== e.pointerId) return;
      if (trail.length > 1) paths.push({points:trail,at:new Date().toISOString()});
      pointer = null; draw();
    };
    canvas.onpointercancel = canvas.onlostpointercapture = e => {
      if (pointer === e.pointerId) { pointer = null; draw(); }
    };
    undo.onclick = () => { paths.pop(); draw(); };
    const erase = () => { paths = []; pointer = null; draw(); };
    clear.onclick = erase;
    draw();
    return {erase, read() {
      if (pointer !== null || !paths.some(p => p.points.some(([x,y]) =>
        Math.hypot(x-p.points[0][0],y-p.points[0][1]) > 12))) return null;
      return {png:canvas.toDataURL('image/png'),at:paths.at(-1).at};
    }};
  }
  function pad(title,id) {
    return '<div id="' + id + '" class="rep-pad"><strong>' + txt(title) + '</strong>' +
      '<canvas width="840" height="280" aria-label="' + txt(title) + '"></canvas>' +
      '<div><button type="button" class="btn" data-undo>Annuler le trait</button>' +
      '<button type="button" class="btn" data-clear>Effacer</button></div></div>';
  }

  function capture(form,oid,original) {
    const ids = original.days.map(d => d.id), actor = who().id;
    const tech = signaturePad(form.querySelector('#rep-tech'));
    const customer = signaturePad(form.querySelector('#rep-client'));
    const present = form.querySelector('[data-present]'), missing = form.querySelector('[data-missing]');
    const action = form.querySelector('button[type=submit]');
    const status = form.elements.status;
    form.oninput = () => { form.dataset.dirty = '1'; };
    form.addEventListener('pointerdown',e => { if (e.target.tagName === 'CANVAS') form.dataset.dirty = '1'; });
    const alert = form.querySelector('[role=alert]');
    let busy = false;
    const error = text => { alert.textContent = text; alert.focus(); };
    function configure() {
      const signed = status.value === 'signed';
      present.hidden = !signed; missing.hidden = signed;
      form.elements.signer.required = signed;
      form.elements.reason.required = !signed;
      action.textContent = signed ? 'Confirmer les deux signatures' : 'Enregistrer et demander un suivi';
      if (!signed) customer.erase();
      alert.textContent = '';
    }
    status.onchange = configure;
    configure();
    form.onsubmit = async e => {
      e.preventDefault();
      if (busy) return;
      const techDrawing = tech.read(), clientDrawing = customer.read();
      const approved = status.value === 'signed';
      const value = name => form.elements[name].value.trim();
      if (!techDrawing) return error('La signature du technicien est requise.');
      if (approved && (!value('signer') || !clientDrawing)) return error('Inscrire le nom et recueillir la signature du client.');
      if (!approved && !value('reason')) return error('Inscrire le motif à transmettre au bureau.');
      const o = O.order(oid), selected = ids.map(vid => visitOf(oid,vid));
      if (!viewable(oid) || actor !== who().id || selected.some(v => !canWrite(o,v) || O.accepted(oid,v.id) ||
          (!approved && O.signed(oid,v.id))) || JSON.stringify(snapshot(o,selected)) !== JSON.stringify(original)) {
        return error('La visite a changé. Rouvrir le rapport et vérifier les données avant de le faire signer.');
      }
      const sequence = String(reports(oid).length + 1).padStart(2,'0');
      const record = {
        id:uid('rep'),orderId:oid,visitIds:ids,userId:actor,created:new Date().toISOString(),
        number:'REP-' + o.number.replace(/^BT-/,'') + '-' + sequence,
        status:status.value,tech:who().name,techSig:techDrawing.png,techAt:techDrawing.at,
        name:approved ? value('signer') : '',clientSig:approved ? clientDrawing.png : '',
        clientAt:approved ? clientDrawing.at : '',comment:approved ? value('comment') : '',
        reason:approved ? '' : value('reason'),snapshot:original
      };
      const target = {order:oid,id:record.id};
      busy = true; action.disabled = true;
      try {
        db().reports.push(record);
        notify(o.number + (approved?' · Rapport signé':' · Suivi demandé · '+stateName[record.status]),'report',target,[]);
        await save(record.number + ' · ' + stateName[record.status]);
        if (!form.isConnected) return;
        delete form.dataset.dirty;
        go('report',target);
        toast(approved?'Original enregistré.':'Suivi inscrit pour le bureau.');
      } catch (err) { error(err.message); }
      finally { busy = false; action.disabled = false; }
    };
  }

  function signatureForm(oid,s) {
    const pending = s.days.some(d => O.signed(oid,d.id));
    O.after(() => {
      const form = document.getElementById('rep-sign');
      if (form) capture(form,oid,s);
    });
    return `<form class="card rep-col" id="rep-sign">
      <h3>Signatures</h3>
      <label>Présence du client<select name="status">
        <option value="signed">Le client signe</option>
        ${pending?'':'<option value="absent">Client absent</option><option value="refused">Signature refusée</option>'}
      </select></label>
      ${pad('Technicien · ' + who().name,'rep-tech')}
      <div class="rep-col" data-present>
        <label>Nom du signataire<input name="signer" required autocomplete="off" maxlength="110"></label>
        <label>Commentaire du client<textarea name="comment" rows="2" maxlength="1500"></textarea></label>
        ${pad('Signature du client','rep-client')}
      </div>
      <div class="rep-col" hidden data-missing>
        <label>Motif du suivi<textarea name="reason" rows="3" maxlength="1000"></textarea></label>
        <small>Cette demande conservera le rapport du technicien et avisera le bureau dans CDQ One.</small>
      </div>
      <small>La confirmation fige le contenu du rapport. Le retour réel pourra être ajouté séparément.</small>
      <div class="rep-danger" tabindex="-1" role="alert"></div>
      <button class="btn primary" type="submit">Confirmer les deux signatures</button>
      ${reset()}
    </form>`;
  }
  function progress(o,s) {
    const gaps = [];
    for (const d of s.days) {
      const v = visitOf(o.id,d.id), args = {order:o.id, visit:d.id};
      const noSummary = !String(d.summary).trim();
      const missing = v.userIds.filter(id => !db().hours.some(h =>
          h.orderId === o.id && h.visitId === d.id && h.userId === id && h.kind !== 'internal'));
      if (noSummary || missing.length || !d.time.length) {
        gaps.push('<div class="rep-col"><b>' + txt(visitDate(v)) + '</b>' +
          (noSummary ? link('Inscrire les travaux','work',args,'','note') : '') +
          (missing.length || !d.time.length ?
            '<small>Heures à confirmer · ' + txt(missing.map(byUser).join(', ')) + '</small>' +
            link('Vérifier les heures','time',args,'','time'):'') + '</div>');
      }
    }
    const missing = O.calibrations?.missing(o);
    if (missing && !db().visits.some(v=>v.orderId===o.id && !s.days.some(d=>d.id===v.id) && !O.signed(o.id,v.id)))
      gaps.push(link(missing,'order',{order:o.id,visit:s.days[0].id},'','pdf'));
    if (gaps.length) return '<div class="card rep-col"><h3>Avant la signature</h3>' + gaps.join('') + '</div>';
    return signatureForm(o.id,s);
  }

  // Le bon de référence est l’instantané signé, jamais le résumé du mandat courant.
  // Avant l’activation du partage, le brouillon n’est ni un envoi ni une demande
  // d’envoi automatique. Il ne contient pas de lien, de pièce ou de clé privée.
  const signedCopy = (oid,id) => viewable(oid) && reports(oid).find(r=>
    r.id===id && r.status==='signed' && r.clientSig && r.techSig && (office()||r.userId===who().id));
  const draftFor = r => (db().signedMail||[]).find(d=>d.reportId===r.id && d.by===who().id);
  const mailRef = r => [r.snapshot.site||r.snapshot.client,fmtDate(r.snapshot.days[0].date)].join(' · ');
  O.signedMailAction = r => r && signedCopy(r.orderId,r.id) ?
    link(draftFor(r)?'Revoir le brouillon du bon signé':'Envoyer le bon signé','signedMail',
      {order:r.orderId,id:r.id},'primary','send'):'';
  route('signedMail','Bon signé par lien','send',p=>{
    const r=signedCopy(p.order,p.id);
    if(!r)return notFound();
    const s=r.snapshot, o=O.order(r.orderId), draft=draftFor(r);
    const c=O.effectiveContact(O.client(o.clientId)), cc=db().settings.team?.serviceCopyEmail||'';
    const message=draft?.message||'Bonjour,\n\nMerci de votre confiance. Vous pouvez consulter le bon que vous avez signé pour notre visite du '+
      fmtDate(s.days[0].date)+' à '+(s.site||s.client)+'. Votre page client regroupe les rapports publiés pour vos balances.';
    const subject='Bon de travail signé nº '+s.order+' · '+mailRef(r);
    O.after(()=>{
      const box=document.getElementById('rep-mail');
      if(!box)return;
      const currentMessage=()=>{
        box.querySelector('[data-rep-to]').textContent=box.querySelector('[name=recipient]').value.trim()||'Adresse à compléter'
        box.querySelector('[data-rep-text]').textContent=box.querySelector('[name=message]').value.trim()
      }
      currentMessage()
      box.addEventListener('input',()=>{
        box.dataset.dirty='1';currentMessage();
        box.querySelector('[data-rep-check]')?.replaceChildren();
      });
    });
    return '<div class="stack"><div class="card stack" id="rep-mail">'+
      '<strong>'+esc(subject)+'</strong><p>'+esc(s.client)+' · '+esc(r.number)+' · Signé par '+esc(r.name)+'</p>'+
      '<label class="field">Destinataire<input type="email" name="recipient" maxlength="254" required value="'+esc(draft?.to||c.email||'')+'"></label>'+
      '<p>CC · Samuel · '+esc(cc||'Adresse à configurer au Bureau')+'</p>'+
      '<label class="field">Message au client<textarea name="message" rows="6" maxlength="2000" required>'+esc(message)+'</textarea></label>'+
      '<details class="card"><summary>Aperçu du courriel et du bon signé</summary>'+
      '<div class="stack"><p>À · <span data-rep-to></span><br>CC · '+esc(cc||'À configurer')+'</p>'+
      '<strong>'+esc(subject)+'</strong><div style="white-space:pre-line;overflow-wrap:anywhere" data-rep-text></div>'+
      '<details><summary>Consulter le bon signé</summary><div class="rep-preview">'+documentHtml(s,r)+'</div></details>'+
      '<button class="btn" disabled>Accéder à ma page client</button>'+
      '<small>La consultation externe du bon reste en attente. Aucune pièce jointe.</small>'+
      '<p>Si vous avez des questions, vous pouvez répondre à ce courriel. Bonne journée !<br>'+esc(r.tech)+' · Balance Centre-du-Québec</p>'+
      '</div></details>'+
      '<p class="warn">Brouillon seulement. La remise par lien est en attente d’activation. Rien ne sera envoyé automatiquement.</p>'+
      (draft&&O.team?.active&&O.sync.previewAllowed?.(O.remote().scope)?
        button('Vérifier le bon et la page client','repMailCheck',{id:r.id},'','report')+
        '<div role="status" data-rep-check></div>':'')+
      button('Enregistrer le brouillon','repMailSave',{id:r.id},'primary','save')+
      link('Revoir le bon signé','report',{order:r.orderId,id:r.id},'','report')+'</div></div>';
  });
  // Les données vérifiées restent en mémoire le temps de cet aperçu.
  // Un changement de texte, de compte ou de révision invalide le résultat.
  act('repMailCheck',async el=>{
    const p=O.current().params,r=signedCopy(p.order,p.id),box=el.closest('#rep-mail');
    const out=box?.querySelector('[data-rep-check]'),draft=r&&draftFor(r),m=O.remote();
    if(!out||!draft||r.id!==el.dataset.id||!box.isConnected||el.disabled)return;
    const {base,scope}=m,cc=db().settings.team?.serviceCopyEmail;
    const valid=()=>{
      const now=O.remote();
      return box.isConnected&&!box.dataset.dirty&&O.team.active&&O.team.status()==='synced'&&
        !now.dirty&&!now.reload&&!now.pending&&now.base===base&&now.scope?.actor===scope?.actor&&
        now.scope?.space===scope?.space&&now.scope?.role===scope?.role&&O.sync.previewAllowed(scope)&&
        signedCopy(p.order,p.id)===r&&draftFor(r)===draft&&cc===db().settings.team?.serviceCopyEmail&&
        box.querySelector('[name=recipient]').value.trim()===draft.to&&
        box.querySelector('[name=message]').value.trim()===draft.message;
    };
    if(!valid()||!navigator.onLine)return fail('Enregistre et synchronise le brouillon avant de le vérifier.');
    el.disabled=true;
    out.textContent='Vérification en cours…';
    try{
      const result=await O.sync.verifySigned(scope,base,r,draft,cc);
      if(!valid()){out.replaceChildren();return}
      const qr=document.createElement('img');
      qr.alt='Code QR de la page client';qr.width=190;qr.height=190;qr.src=result.qr;
      out.textContent=result.subject+' · Bon signé et page client vérifiés. '+result.published+' rapport'+(result.published===1?' publié vérifié.':'s publiés vérifiés.')+' Aucun envoi.';
      out.append(document.createElement('br'),qr);
      setTimeout(()=>{if(out.contains(qr))out.replaceChildren()},Math.min(60000,Math.max(0,O.sync.previewRemaining(scope))));
    }catch{
      if(box.isConnected&&!box.dataset.dirty)out.textContent='Vérification incomplète. Le brouillon est conservé. Aucun envoi.';
    }finally{el.disabled=false}
  });
  act('repMailSave',async el=>{
    const p=O.current().params, r=signedCopy(p.order,p.id), box=el.closest('#rep-mail');
    if(!box||!el.isConnected||!r||r.id!==el.dataset.id)return fail('Rouvre le bon signé.');
    const recipient=box.querySelector('[name=recipient]'), message=box.querySelector('[name=message]').value.trim();
    const to=recipient.value.trim();
    if(!recipient.reportValidity()||!/^[^\s,;<>@]+@[^\s,;<>@]+\.[^\s,;<>@]+$/u.test(to)||!message)
      return fail('Vérifie l’adresse et le message.');
    if(to.toLowerCase()===db().settings.team?.serviceCopyEmail?.toLowerCase())
      return fail('Samuel est déjà en copie. Indique l’adresse du client.');
    const prior=draftFor(r), draft={id:prior?.id||uid('mail'),orderId:r.orderId,reportId:r.id,by:who().id,
      at:new Date().toISOString(),to,message};
    if(prior)Object.assign(prior,draft);
    else (db().signedMail||=[]).push(draft);
    await save('Brouillon du bon signé · '+r.number);
    if(!box.isConnected||who().id!==draft.by)return;
    if(recipient.value.trim()!==to||box.querySelector('[name=message]').value.trim()!==message){
      box.dataset.dirty='1';
      return toast('Première saisie enregistrée. Enregistre aussi tes dernières modifications.');
    }
    delete box.dataset.dirty;
    go('report',{order:r.orderId,id:r.id});
    toast('Brouillon enregistré. Aucun envoi.');
  });

  route('report','Rapport de service','report',p => {
    const oid = p.order, o = O.order(oid);
    if (!viewable(oid)) return notFound();
    const all = visits(oid), records = reports(oid).reverse();
    const unresolved = all.filter(v => !O.accepted(oid,v.id));
    const visit = p.visit ? visitOf(oid,p.visit) : null;
    if ((p.visit && !visit) || (p.id && !records.some(r => r.id === p.id))) return notFound();
    if (!all.length) return '<div class="card rep-col"><h2>' + txt(o.number) + '</h2><p>Ajoutez une visite pour produire un rapport.</p>' +
      link('Retour au bon','order',{order:oid},'','bon') + '</div>';
    const record = p.id ? records.find(r => r.id === p.id) :
      visit ? latest(oid,visit.id) : unresolved.length ? null : records[0];
    const selected = visit ? [visit] : unresolved;
    const active = p.resume === '1' && visit && !O.accepted(oid,visit.id);
    const frozen = active ? null : record;
    const s = frozen ? frozen.snapshot : snapshot(o,selected);
    const single = s.days.length === 1 ? s.days[0].id : '';
    const oneVisit = single ? visitOf(oid,single):null;
    const params = {order:oid,...(single ? {visit:single}:{})};
    const editable = !frozen && selected.every(v => canWrite(o,v));
    const archived = frozen && records.length > 1;
    const canResume = frozen && frozen.status !== 'signed' && oneVisit && !O.accepted(oid,oneVisit.id) && canWrite(o,oneVisit);
    const picker = all.length > 1 ? '<label>Portée du rapport<select id="rep-scope">' +
      (frozen && (!single || p.id)?'<option value="" selected disabled>' + txt(frozen.number) + ' · ' + stateName[frozen.status] + '</option>':'') +
      (unresolved.length ? '<option value="overall"' + (!frozen && !visit?' selected':'') +
        '>Résumé final · ' + unresolved.length + (unresolved.length > 1?' visites':' visite') + ' à signer</option>':'') +
      all.map(v => '<option value="' + txt(v.id) + '"' +
        (visit?.id === v.id && !p.id && single?' selected':'') + '>' + txt(visitDate(v)) +
        (O.signed(oid,v.id)?' · '+txt(stateName[latest(oid,v.id).status]):'') + '</option>').join('') +
      '</select></label>':'';
    if (picker) O.after(() => {
      const scope = document.getElementById('rep-scope');
      if (scope) {
        const current = scope.selectedIndex;
        scope.onchange = () => {
          if (O.guard() === false) { scope.selectedIndex = current; return; }
          go('report',scope.value === 'overall'?{order:oid}:{order:oid,visit:scope.value});
        };
      }
    });
    O.after(() => {
      const preview = document.getElementById('rep-preview');
      if (preview) printData.set(preview,{s,r:frozen});
    });
    const history = records.length && (!frozen || archived) ?
      '<div class="card rep-col"><h3>Originaux conservés</h3>' +
        records.map(r => r === frozen?'<strong>' + txt(r.number) + ' · Document ouvert</strong>' :
          link(r.number + ' · ' + stateName[r.status] + ' · ' + dateTime(r.created),'report',{order:oid,id:r.id},'','history')).join('') +
      '</div>' : '';
    return `<div class="rep-grid">
      <div class="rep-col">
        ${picker}
        <div class="rep-preview" id="rep-preview">${documentHtml(s,frozen)}</div>
        <div class="rep-flex">
        ${button('Télécharger le PDF','repPdf',{},'primary','pdf')}
        ${O.androidHost?'':button('Imprimer','repPrint',{},'','report')}
        ${O.androidHost?'':button('Copie hors ligne','repCopy',{ref:frozen?.number || o.number + '-brouillon'},'','download')}
        </div>
      </div>
      <div class="rep-col">
        ${frozen ? O.signedMailAction(frozen)+supplement(frozen) : ''}
        ${editable ? progress(o,s) : ''}
        ${canResume ? link('Recueillir la signature manquante','report',{...params,resume:'1'},'primary','rename'):''}
        ${frozen && frozen.status !== 'signed' && !single && unresolved.length && o.status === 'open' ?
          link('Reprendre les visites à signer','report',{order:oid},'primary','report'):''}
        ${!editable && !frozen ? '<div class="card muted">Consultation seulement. Le bon doit être ouvert et le signataire affecté aux visites retenues.</div>':''}
        <div class="card rep-col"><h3>${txt(o.number)}</h3>
          ${single && oneVisit ?
            link('Travaux et documents','work',params,'','note') +
            link('Heures et trajets','time',params,'','time') +
            link('Pièces et services','lines',params,'','inventory'):''}
          ${link('Retour au bon','order',params,'','bon')}
        </div>
        ${history}
      </div>
    </div>`;
  });
})();
