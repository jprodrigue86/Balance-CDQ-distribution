;(() => {

  'use strict';
  const O=window.One;
  const {db,who,office,canSee,esc,button,link,route,act,uid,today,fmtDate,money,notify,save,go,after}=O;
  const check=(ok,msg)=>{if (!ok) throw new Error(msg)};
  const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase().replace(/\s+/g,' ');
  const card=body=>`<section class="card stack ex-card">${body}</section>`;
  const title=(txt,end='')=>`<div class="split"><h2>${txt}</h2>${end}</div>`;
  const hint=txt=>`<p class="muted ex-detail">${txt}</p>`;
  const stack=body=>`<div class="stack">${body}</div>`;
  const row=body=>`<div class="row">${body}</div>`;
  const cols=(a,b)=>`<div class="grid2 ex-cols">${stack(a)}${stack(b)}</div>`;
  const field=(label,control)=>`<label class="field">${label}${control}</label>`;
  const input=(label,key,value='',type='text',attr='')=>field(label,`<input name="${key}" type="${type}" value="${esc(value)}" ${attr}>`);
  const area=(label,key,value='')=>field(label,`<textarea name="${key}" rows="4" maxlength="1500">${esc(value)}</textarea>`);
  const select=(label,key,items,value)=>field(label,`<select name="${key}">${items.map(([id,t])=>
    `<option value="${esc(id)}"${value===id?' selected':''}>${esc(t)}</option>`).join('')}</select>`);
  const val=(root,key)=>root.querySelector('[name="'+key+'"]')?.value.trim()||'';
  const day=d=>/^(?:19|20|21)\d\d-\d\d-\d\d$/.test(d) && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0,10)===d;
  const mass={mg:0.000001,g:0.001,kg:1,t:1000,lb:0.45359237,oz:0.028349523125};
  const units=Object.keys(mass).map(u=>[u,u]);
  const decimal=s=>/^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(s)?Number(s.replace(',','.')):NaN;
  const show=n=>new Intl.NumberFormat('fr-CA',{maximumSignificantDigits:12}).format(n);
  const numeric=(label,key,value)=>input(label,key,value,'text','inputmode="decimal" maxlength="16"');
  const pair=(a,b)=>`<div class="ex-pair">${a}${b}</div>`;
  function updateCalc(root) {
    const get=k=>val(root,k);
    const cap=decimal(get('capacity')), div=decimal(get('division'));
    const grads=cap/div;
    const ok=Number.isFinite(grads) && cap>0 && div>0 && grads>=1 && grads<=Number.MAX_SAFE_INTEGER;
    const exact=ok && Math.abs(grads-Math.round(grads))<=Number.EPSILON*grads*2;
    const value=decimal(get('mass'));
    const converted=value*mass[get('from')]/mass[get('to')];
    root.querySelector('#ex-grads').textContent=ok ?
      show(exact?Math.round(grads):grads)+(grads===1?' division':' divisions'):'—';
    root.querySelector('#ex-precision').textContent=!ok?'Entrez deux valeurs positives. La division ne peut pas dépasser la capacité.':
      exact?show(cap)+' '+get('unit')+' ÷ '+show(div)+' '+get('unit'):'Le nombre de divisions n’est pas entier. Vérifiez la capacité et la division.';
    root.querySelector('#ex-convert').textContent=Number.isFinite(converted)?show(converted)+' '+get('to'):'Entrez une masse valide.';
  }
  route('calc','Calcul et conversion','calcul',()=>{
    after(()=>{
      const root=document.querySelector('#ex-calc');
      if (!root) return;
      const calc=()=>updateCalc(root);
      root.addEventListener('input',calc);
      root.addEventListener('change',calc);
      calc();
    });
    return '<div id="ex-calc">'+cols(
      card(title('Divisions et GRADS')+select('Unité commune','unit',units,'kg')+
        pair(numeric('Capacité','capacity','2000'),numeric('Division','division','0,5'))+
        '<output aria-live="polite" id="ex-grads"></output><p class="muted" id="ex-precision"></p>'+
        button('Réinitialiser les divisions','exReset',{},'','refresh')),
      card(title('Conversion de masse')+numeric('Masse','mass','100')+
        pair(select('De','from',units,'kg'),select('Vers','to',units,'lb'))+
        '<output aria-live="polite" id="ex-convert"></output>'+hint('1 lb = 0,45359237 kg')+
        button('Inverser les unités','exSwap',{},'','refresh')))+ '</div>';
  });
  act('exSwap',el=>{
    const root=el.closest('#ex-calc');
    const a=root.querySelector('[name="from"]'),b=root.querySelector('[name="to"]');
    [a.value,b.value]=[b.value,a.value];
    updateCalc(root);
  });
  act('exReset',el=>{
    const root=el.closest('#ex-calc');
    for (const [key,value] of [['capacity','2000'],['division','0,5'],['unit','kg']]) root.querySelector(`[name="${key}"]`).value=value;
    updateCalc(root);
  });

  const categories=['Essence','Repas','Hébergement','Stationnement','Matériel','Autre'];
  const lists=type=>db()[type]||[];
  const visible=r=>office() || r.userId===who().id;
  const ofUser=id=>db().users.find(u=>u.id===id)?.name||'Ancien membre';
  const nameOf=r=>r.vendor||r.subject;
  const allowOrder=id=>!id||canSee(id);
  const state={pending:'À traiter',approved:'Approuvée',returned:'À corriger',closed:'Réponse reçue'};
  const chooseOrder=id=>select('Bon associé','order',[['','Aucun bon'],...db().orders.filter(o=>canSee(o.id)).map(o=>[o.id,o.number+' · '+o.title])],id);
  function attachment(file) {
    if (!file || !O.validFile(file)) return '';
    return `<a class="ex-file" href="${esc(file.data)}" download="${esc(file.name)}">`+
      (file.type==='image/jpeg'?`<img alt="Pièce justificative" src="${esc(file.data)}">`:O.icon('pdf',30))+
      `<span>${esc(file.name)}</span>${O.icon('download',26)}</a>`;
  }
  function editCard(type,p,existing) {
    const receipt=type==='expenses';
    const item=existing||{};
    const fields=receipt?
      input('Date du reçu','date',item.date||today(),'date',`max="${today()}"`)+
      input('Fournisseur','vendor',item.vendor,'text','maxlength="100"')+
      pair(select('Catégorie','category',categories.map(c=>[c,c]),item.category),
        numeric('Total ($ CA)','amount',item.cents?(item.cents/100).toFixed(2).replace('.',','):'')):
      input('Sujet','subject','','text','maxlength="120"')+area('Suggestion','message');
    const old=existing?.file;
    after(()=>{
      const form=document.querySelector('#ex-entry');
      if (!form) return;
      const output=form.querySelector('[data-filename]');
      const files=[...form.querySelectorAll('input[type=file]')];
      files.forEach(input=>input.addEventListener('change',()=>{
        if(input.files[0]) files.filter(other=>other!==input).forEach(other=>{other.value=''});
        const selected=files.find(x=>x.files[0]);
        output.textContent=selected?selected.files[0].name:'Aucun nouveau fichier';
      }));
    });
    const start=receipt?(existing?'Corriger le reçu':'Nouvelle dépense'):'Nouvelle suggestion';
    const note=receipt?'Joignez le reçu ou indiquez la raison de son absence. Les dépenses restent séparées des factures clients.':
      'Le bureau peut répondre dans cet espace. Utilisez la dictée de votre clavier au besoin.';
    return `<section id="ex-entry" class="ex-card card stack">`+
      title(start)+fields+chooseOrder(item.orderId||p.order)+
      '<div><strong>'+(old?'Remplacer le fichier':'Photo ou PDF')+'</strong>'+
      '<div class="ex-uploads"><label class="btn ex-upload">'+O.icon('photo')+'Photo<input type="file" name="camera" accept="image/*" capture="environment"></label>'+
      '<label class="btn ex-upload">'+O.icon('import')+'Importer<input type="file" name="file" accept="image/jpeg,image/webp,image/png,application/pdf"></label></div>'+
      '<small class="muted" data-filename aria-live="polite">Aucun nouveau fichier</small></div>'+
      (old?attachment(old)+`<label class="ex-check"><input type="checkbox" name="remove">Retirer le justificatif actuel</label>`:'')+
      (receipt?input('Motif si reçu manquant','absence',item.absence,'text','maxlength="300"'):'')+
      hint(note+' Fichiers d’essai seulement, 2 Mo par fichier après conversion.')+
      button(receipt?'Enregistrer la dépense':'Transmettre au bureau','exSubmit',{type,id:item.id||''},'primary',receipt?'save':'send')+
      (existing ? link('Annuler',type,{},'','cancel'):'')+'</section>';
  }


  function detail(type,item,open) {
    const receipt=type==='expenses';
    const info=receipt ? esc(item.category)+' · '+esc(money(item.cents/100)) : esc(fmtDate(item.date));
    const sub=esc(ofUser(item.userId))+(receipt?' · '+esc(fmtDate(item.date)):'');
    const earlier=item.history||[];
    const o=item.orderId && canSee(item.orderId)?O.order(item.orderId):null;
    const controls=item.status==='pending' && office() ?
      area(receipt?'Note au technicien':'Réponse du bureau','response')+
      row(receipt?
        button('Approuver','exReply',{id:item.id,type,choice:'approved'},'primary','save')+
        button('À corriger','exReply',{id:item.id,type,choice:'returned'},'','back'):
        button('Enregistrer la réponse','exReply',{id:item.id,type,choice:'closed'},'primary','send')) :
      (item.status==='returned' && item.userId===who().id ? link('Corriger le reçu',type,{edit:item.id},'','rename'):'');
    return `<details class="ex-card card" ${open?'open':''}><summary><strong>${esc(nameOf(item))}</strong>`+
      `<span class="accent">${info}</span><span class="badge">${esc(state[item.status])}</span></summary>`+
      stack(hint(sub)+
       (o ? link(o.number,'order',{order:o.id},'small','bon'):'')+
       (item.message?`<p class="ex-msg">${esc(item.message)}</p>`:'')+
       (item.file?attachment(item.file):item.absence?hint('Sans reçu · '+esc(item.absence)):'')+
       earlier.map(a=>hint('Correction demandée · '+esc(a.response))).join('')+
       (item.response?`<div class="ex-msg"><b>Réponse de ${esc(ofUser(item.by))}</b><p>${esc(item.response)}</p></div>`:'')+
       controls)+'</details>';
  }
  function records(type,p) {
    const receipt=type==='expenses', available=lists(type).filter(visible);
    const existing=p.edit ? available.find(r=>r.id===p.edit && r.status==='returned' && r.userId===who().id) : undefined;
    const picked=available.find(r=>r.id===p.id);
    const rows=available.filter(r=>p.filter!=='pending'||r.status==='pending').sort((a,b)=>
      Number(b.id===picked?.id)-Number(a.id===picked?.id)||Number(b.status==='pending')-Number(a.status==='pending')||b.created.localeCompare(a.created));
    const header=title(office()?'Dossiers de l’équipe':'Mon suivi',link(p.filter==='pending'?'Tout voir':'À traiter',type,p.filter==='pending'?{}:{filter:'pending'},'small','list'));
    const total=receipt && rows.length ? hint('Total de la sélection · '+esc(money(rows.reduce((sum,r)=>sum+r.cents,0)/100))) : '';
    const list=header+total+(rows.map(item=>detail(type,item,picked?.id===item.id)).join('')||card(hint('Aucune fiche dans cette sélection.')));
    // Les fiches déjà transmises et celles retournées restent traitables.
    if (receipt && !existing) return stack(hint('Pour un nouveau reçu, utilise la photo ou la lecture automatique dans Factures.')+list);
    const form=editCard(type,p,existing);
    return picked?cols(list,form):cols(form,list);
  }
  route('expenses','Reçus de dépenses','invoices',p=>records('expenses',p));
  route('feedback','Suggestions','note',p=>records('feedback',p));

  // Demandes de pièces. Aucune donnée de cette file n’entre dans le document signé.
  const partRows=()=>lists('partRequests').filter(r=>canSee(r.orderId)&&(office()||r.by===who().id))
  const forVisit=(o,v)=>partRows().filter(r=>r.visitId===v.id&&r.orderId===o.id)
  const mayAsk=(o,v)=>!!o&&!!v&&!office()&&o.status==='open'&&canSee(o.id)&&v.orderId===o.id&&
    v.userIds.includes(who().id)&&!O.signed(o.id,v.id)
  O.partAction=(o,v)=>{
    if(!v||v.orderId!==o.id||!canSee(o.id))return ''
    const rows=forVisit(o,v), left=rows.filter(r=>!r.identification).length
    if(!rows.length&&!mayAsk(o,v))return ''
    const text=left?'Pièces à identifier · '+left:rows.length?'Suivi des pièces · '+rows.length:'Pièce introuvable'
    return link(text,'partRequests',{order:o.id,visit:v.id},'small','inventory')
  }
  const delivery=O.deliveryPanel, cancel=O.cancelPanel, movable=O.canMoveVisit, balances=O.toBill
  if(delivery)O.deliveryPanel=(o,v)=>delivery(o,v)+O.partAction(o,v)
  if(cancel)O.cancelPanel=o=>partRows().some(r=>r.orderId===o.id)?'':cancel(o)
  if(movable)O.canMoveVisit=(o,v)=>!forVisit(o,v).length&&movable(o,v)
  if(balances)O.toBill=()=>{
    const n=office()?partRows().filter(r=>!r.identification).length:0
    return (n?card(title('Pièces à identifier',link(n+' à traiter','partRequests',{},'small','inventory'))):'')+balances()
  }
  const partBack=(o,v)=>link('Retour au bon','order',{order:o.id,visit:v.id},'small','back')
  const watchEditor=()=>after(()=>document.querySelectorAll('[data-part-edit]').forEach(form=>{
    for(const type of ['input','change'])form.addEventListener(type,()=>{form.dataset.dirty='1'})
  }))
  function partDetail(r){
    const o=O.order(r.orderId),v=O.visit(r.visitId),done=r.identification
    if(!o||!v||v.orderId!==o.id)return ''
    const data=done?hint('Référence confirmée · '+esc(done.reference)+' · '+esc(done.name)+' · '+esc(ofUser(done.by))):
      office()?'<div data-part-edit class="stack">'+
        input('Référence de la pièce','reference','','text','maxlength="100"')+
        input('Désignation','partName','','text','maxlength="160"')+
        button('Confirmer l’identification','partIdentify',{id:r.id},'small','save')+'</div>':
        hint('En attente de la réponse du Bureau.')
    return card(title(esc(o.number)+' · '+esc(O.client(o.clientId).name),'<span class="badge">'+(done?'Identifiée':'À traiter')+'</span>')+
      hint(esc([fmtDate(v.date),v.start,ofUser(r.by)].join(' · ')))+
      '<p><b>'+esc(r.qty)+' × '+esc(r.description||'Photo de la pièce')+'</b></p>'+
      hint('Balance · '+esc(r.scale||'Non précisée'))+attachment(r.file)+data+partBack(o,v))
  }
  route('partRequests','Pièces à identifier','inventory',p=>{
    const o=O.order(p.order),v=O.visit(p.visit)
    if(p.order&&(!v||!o||v.orderId!==o.id||!canSee(o.id))||!p.order&&!office())
      return card(hint('Visite inaccessible.'))
    const rows=(o?forVisit(o,v):partRows()).slice().sort((a,b)=>
      Number(b.id===p.id)-Number(a.id===p.id)||Number(!!a.identification)-Number(!!b.identification)||b.at.localeCompare(a.at))
    const edit=mayAsk(o,v)
    watchEditor()
    const form=edit?card(title('Pièce introuvable')+hint(esc(o.number)+' · '+esc(O.client(o.clientId).name)+' · '+esc(fmtDate(v.date)))+
      '<div class="stack" data-part-edit id="part-entry">'+area('Description ou photo de l’étiquette','description')+
      '<label class="field">Photo<input name="photo" type="file" accept="image/jpeg,image/png,image/webp"></label>'+
      pair(input('Quantité','qty','1','number','required min="1" max="9999" step="1" inputmode="numeric"'),
        input('Balance, si connue','scale','','text','maxlength="160" list="part-scales"'))+
      '<datalist id="part-scales">'+(O.calibrations?.sheets(o)||[]).map(x=>'<option value="'+esc(x.scaleId)+'"></option>').join('')+'</datalist>'+
      button('Demander l’identification au Bureau','partAsk',{order:o.id,visit:v.id},'primary','save')+'</div>'+partBack(o,v)):''
    return stack(hint('Suivi interne. La signature du bon reste disponible. Le Bureau vérifie séparément le tarif, le stock et la facturation.')+
      (O.remote()?.dirty||O.remote()?.pending?hint('En attente de synchronisation.'): '')+
      (office()&&o?link('Toutes les demandes','partRequests',{},'small','list'):'')+
      form+rows.map(partDetail).join('')+(!rows.length&&!edit?hint('Aucune demande accessible.'):''))
  })
  act('partAsk',async el=>{
    const o=O.order(el.dataset.order),v=O.visit(el.dataset.visit),by=who().id,f=el.closest('#part-entry')
    const current=()=>el.isConnected&&!!f&&O.order(o?.id)===o&&O.visit(v?.id)===v&&who().id===by&&mayAsk(o,v)
    check(current(),'Rouvre le bon de ta visite.')
    const description=val(f,'description'),scale=val(f,'scale'),qty=Number(val(f,'qty'))
    const photo=f.querySelector('[name=photo]').files?.[0]
    check(description||photo,'Décris la pièce ou ajoute une photo.')
    check(Number.isInteger(qty)&&qty>0&&qty<=9999,'Vérifie la quantité.')
    check(!photo||['image/png','image/jpeg','image/webp'].includes(photo.type),'Choisis une photo de l’étiquette.')
    const file=photo?await O.readFile(photo,'',''):null
    check(current(),'La visite a changé. Rouvre le bon.')
    const record={id:uid('piece'),orderId:o.id,visitId:v.id,clientId:o.clientId,by,at:new Date().toISOString(),
      description,scale,qty,...(file?{file}:{})}
    check(!forVisit(o,v).some(r=>!r.identification&&r.qty===qty&&fold(r.description)===fold(description)&&
      fold(r.scale)===fold(scale)&&r.file?.data===file?.data),'Cette pièce est déjà en attente pour cette visite.')
    const rows=[...lists('partRequests'),record]
    check(rows.filter(r=>r.by===by).reduce((n,r)=>n+(r.file?.size||0),0)<=3*1024*1024 &&
      O.sync.localFits({...db(),partRequests:rows}),'Espace insuffisant pour la photo. Conserve plutôt une description.')
    db().partRequests=rows
    notify('Pièce à identifier · '+o.number,'partRequests',{order:o.id,visit:v.id,id:record.id},[])
    await save('Pièce à identifier · '+o.number)
    delete f.dataset.dirty
    go('order',{order:o.id,visit:v.id})
    O.toast('Demande enregistrée. Le Bureau sera avisé à la synchronisation.')
  })
  act('partIdentify',async el=>{
    const r=partRows().find(x=>x.id===el.dataset.id),f=el.closest('[data-part-edit]'),by=who().id
    const current=()=>office()&&f&&el.isConnected&&who().id===by&&r&&!r.identification&&partRows().includes(r)
    check(current(),'Demande inaccessible ou déjà traitée.')
    const reference=val(f,'reference'),name=val(f,'partName'),o=O.order(r.orderId)
    check(reference&&name,'Indique la référence et la désignation sans prix.')
    if(!await O.confirmAsk('Confirmer la pièce sans la facturer ?',o.number+' · '+r.qty+' × '+reference+' · '+name))return
    check(current(),'La demande a changé.')
    r.identification={by,at:new Date().toISOString(),reference,name}
    notify('Pièce identifiée · '+o.number,'partRequests',{order:o.id,visit:r.visitId,id:r.id},[r.by])
    await save('Pièce identifiée · '+o.number)
    delete f.dataset.dirty
    O.redraw()
  })


  const collection=type=>check(type==='expenses'||type==='feedback','Section inconnue.');
  act('exSubmit',async el=>{
    const {id,type}=el.dataset;
    collection(type);
    const root=el.closest('#ex-entry'), get=k=>val(root,k);
    const userId=who().id, orderId=get('order');
    const receipt=type==='expenses';
    const old=id?lists(type).find(r=>r.id===id && r.userId===userId && r.status==='returned'):null;
    check(receipt ? old : !id,receipt?'Ouvre un reçu à corriger ou utilise Factures.':'Suggestion invalide.');
    check(allowOrder(orderId),'Le bon associé est inaccessible.');
    const base={id:id||uid('ex'),userId,orderId,date:today(),created:new Date().toISOString(),status:'pending',response:'',file:null};
    if (receipt) {
      const date=get('date'), vendor=get('vendor'), category=get('category'), amount=get('amount');
      check(day(date) && date<=today(),'Vérifiez la date du reçu.');
      check(vendor && categories.includes(category),'Indiquez le fournisseur et la catégorie.');
      check(/^\d{1,7}(?:[.,]\d{1,2})?$/.test(amount) && decimal(amount)>0,'Entrez un montant positif avec deux décimales au plus.');
      const cents=Math.round(decimal(amount)*100);
      Object.assign(base,{date,vendor,category,cents});
      if (old) base.history=[...(old.history||[]),{response:old.response,by:old.by,at:old.at}];
    } else {
      const subject=get('subject'), message=get('message');
      check(subject && message,'Précisez le sujet et le message.');
      Object.assign(base,{subject,message});
    }
    const file=root.querySelector('[name=file]').files[0]||root.querySelector('[name=camera]').files[0];
    if (file) base.file=await O.readFile(file,'','');
    else if (old?.file && !root.querySelector('[name=remove]')?.checked) base.file=old.file;
    if (receipt && !base.file) {
      base.absence=get('absence');
      check(base.absence,'Joignez le reçu ou indiquez le motif de son absence.');
    }
    const all=lists('expenses').concat(lists('feedback')).filter(r=>r.id!==id);
    const bytes=all.concat(base).reduce((n,r)=>n+(r.file?.size||0),0);
    check(bytes<=3*1024*1024,'Les pièces des dépenses et suggestions dépassent 3 Mo. Réduisez le fichier.');
    if (receipt) {
      const duplicate=all.some(r=>r.userId===userId && r.vendor && r.date===base.date && r.cents===base.cents && fold(r.vendor)===fold(base.vendor));
      if (duplicate && !await O.confirmAsk('Un reçu du même fournisseur existe déjà.','Confirmer une autre dépense du même montant à cette date ?')) return;
    }
    check(el.isConnected && userId===who().id && allowOrder(orderId),'Le dossier a changé. Reprenez la saisie.');
    db()[type]=lists(type).filter(r=>r.id!==id).concat(base);
    const label=(receipt?'Dépense':'Suggestion')+' · '+ofUser(userId);
    notify(label,type,{id:base.id},[]);
    await save(label);
    go(type,{id:base.id});
    O.toast('Fiche enregistrée pour le bureau.');
  });
  act('exReply',async el=>{
    const {id,type,choice}=el.dataset;
    collection(type);
    const item=lists(type).find(r=>r.id===id);
    const receipt=type==='expenses';
    check(office() && item?.status==='pending' && (receipt?['approved','returned'].includes(choice):choice==='closed'),'Le dossier ne peut plus être traité.');
    const response=val(el.closest('details'),'response');
    check(response || choice==='approved','Ajoutez votre réponse avant de confirmer.');
    Object.assign(item,{by:who().id,at:new Date().toISOString(),status:choice,response});
    const msg=(receipt?'Dépense':'Suggestion')+' · '+state[choice];
    notify(msg,type,{id},[item.userId]);
    await save(msg);
    go(type,{id});
    O.toast('Réponse enregistrée.');
  });


  // Aucune échéance déduite d'une date de rendez-vous.
  function monthAfter(d,n) {
    const y=Number(d.slice(0,4)),m=Number(d.slice(5,7))-1+n;
    const last=new Date(Date.UTC(y,m+1,0)).getUTCDate();
    return new Date(Date.UTC(y,m,Math.min(Number(d.slice(8)),last))).toISOString().slice(0,10);
  }
  const periods=['Dépassé','1 mois ou moins','Entre 1 et 6 mois','6 mois et plus','À vérifier'];
  function equipment() {
    const records=new Map();
    const d=today(), first=monthAfter(d,1), sixth=monthAfter(d,6);
    for (const o of db().orders) {
      if (!canSee(o.id)) continue;
      const c=O.client(o.clientId), model=o.equipment?.trim()||'';
      const key=JSON.stringify([c.id,fold(model)]);
      const ref=(db().deadlines||[]).find(r=>r.key===key);
      const due=ref?.date||'';
      const group=!day(due)?4:due<d?0:due<=first?1:due<sixth?2:3;
      const row={o,c,model,key,due,group};
      if (!records.has(key)||records.get(key).o.created<=o.created) records.set(key,row);
    }
    return [...records.values()].sort((a,b)=>a.group-b.group||a.due.localeCompare(b.due)||a.c.name.localeCompare(b.c.name));
  }
  function dueRow(r,edit) {
    const {o,c,due,model,group}=r;
    const detail=esc(c.name)+(c.site?' · '+esc(c.site):'');
    const badge=`<span class="badge ${['bad','warn','accent','good','muted'][group]}">${esc(due?fmtDate(due):'À vérifier')}</span>`;
    const editor=edit && office() && model ?
      `<div data-due class="stack">`+ input('Prochain étalonnage','next',due,'date')+
      hint('Effacer la date pour replacer cet équipement dans « À vérifier ».')+
      row(button('Enregistrer','exDue',{id:o.id},'primary','save')+link('Annuler','due',{},'','close'))+'</div>' :
      row(link('Fiche client','client',{client:c.id},'small','users')+
        link(o.number,'order',{order:o.id},'small','bon')+
        link('Nouveau bon','newOrder',{client:c.id},'small','add')+
        (office() && model?link('Échéance','due',{edit:o.id},'small','deadline'):''));
    return card(title(detail,badge)+`<b>${esc(model||'Équipement à préciser sur le bon')}</b>`+editor);
  }
  route('due','Échéances','deadline',p=>{
    const all=equipment(), active=periods[Number(p.group)]?Number(p.group):-1;
    const filters=periods.map((text,i)=>link(text+' · '+all.filter(r=>r.group===i).length,'due',{group:String(i)},i===active?'small primary':'small')).join('');
    const list=all.filter(r=>active<0||r.group===active).sort((a,b)=>Number(b.o.id===p.edit)-Number(a.o.id===p.edit));
    function results(q) {
      return list.filter(r=>fold([r.model,r.c.name,r.c.site,r.o.number].join(' ')).includes(fold(q))).map(r=>dueRow(r,p.edit===r.o.id)).join('')||card('Aucun équipement dans cette sélection.');
    }
    after(()=>{
      const input=document.querySelector('#ex-search');
      if (input) input.addEventListener('input',()=>document.querySelector('#ex-results').innerHTML=results(input.value));
    });
    return stack(card(title('Prochains étalonnages',link('Mes rendez-vous','plan',{},'small','deadline'))+
      hint('Une ligne par compagnie et équipement saisi sur les bons accessibles. Le bureau confirme la date manuellement.')+
      '<div class="ex-filter">'+link('Tous · '+all.length,'due',{},active===-1?'small primary':'small')+filters+'</div>'+
      input('Rechercher une compagnie ou un équipement','query','','search','id="ex-search"'))+
      `<div id="ex-results" class="grid2 ex-cols">${results('')}</div>`);
  });
  act('exDue',async el=>{
    const row=equipment().find(r=>r.o.id===el.dataset.id);
    check(office()&&row?.model,'Seul le bureau peut modifier la date d’un équipement identifié.');
    const date=val(el.closest('[data-due]'),'next');
    check(!date||day(date),'Vérifiez la date de l’échéance.');
    const before=(db().deadlines||[]).find(r=>r.key===row.key);
    const id=before?.id||uid('due');
    db().deadlines=(db().deadlines||[]).filter(r=>r.id!==id).concat({id,key:row.key,date});
    await save('Échéance · '+row.o.number+' · '+(date||'à vérifier'));
    go('due');
    O.toast('Échéance enregistrée.');
  });

})();
