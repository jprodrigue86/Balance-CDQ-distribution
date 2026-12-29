;(()=>{
 const O=window.One
 const {route,act,db,save,go,button,link,esc,icon,uid,today,toast,confirmAsk,money,fmtDate,who,office,notify,order,visit,client,canSee,redraw,after,hash}=O
 const $=q=>document.querySelector(q)
 const byTime=(a,b)=>(a.date+a.start).localeCompare(b.date+b.start)
 const visible=()=>db().orders.filter(o=>canSee(o.id))
 const assigned=()=>db().visits.filter(v=>order(v.orderId)&&order(v.orderId).status!=='cancelled'&&(office()||v.userIds.includes(who().id))).sort(byTime)
 const visits=id=>db().visits.filter(v=>v.orderId===id).sort(byTime)
 const stat=o=>({open:'Ouvert',review:'À vérifier',approved:'Approuvé',closed:'Fermé',cancelled:'Annulé'}[o.status])
 const duration=n=>Math.floor(n/60)+' h '+String(n%60).padStart(2,'0')
 const task=(text,sub,ic,path,p={},c='')=>'<a class="task '+c+'" href="'+esc(hash(path,p))+'">'+icon(ic,40)+'<span><strong>'+esc(text)+'</strong>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</span><i aria-hidden="true">›</i></a>'
 const empty=(msg)=>'<div class="empty">'+esc(msg)+'</div>'
 const section=(title,action='')=>'<div class="split section"><h2>'+esc(title)+'</h2>'+action+'</div>'
 const addr=o=>O.effectiveContact(client(o.clientId))
 const notices=()=>db().notices.filter(n=>(n.to?.length?n.to.includes(who().id):office())&&(!n.params?.order||canSee(n.params.order)))
 const unread=()=>notices().filter(n=>!n.read.includes(who().id))
 // Même décompte pour l’en-tête de l'application et le sélecteur d’étalonnage.
 O.bellArt='<svg aria-hidden="true" focusable="false" width="30" height="30" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round"><path d="M5 24c0-3 3-3 3-11a8 8 0 1 1 16 0c0 8 3 8 3 11ZM16 3v2M13 27a3.5 3.5 0 0 0 6 0"/></svg>'
 O.noticeCount=()=>unread().length
 const headings=()=>({
   audit:office()?'Journal des activités':'Mon historique',
   feedback:office()?'Suggestions de l’équipe':'Mes suggestions',
   expenses:'Reçus antérieurs'
 })
 const parts={
 day:['home','Ma journée'],ops:['office','Opérations'],opportunities:['opportunities','Opportunités'],orders:['bon','Bons de travail'],plan:['deadline','Horaire'],calibration:['etal','Étalonnage'],drive:['drive','CDQ Drive'],more:['more','Plus'],hours:['time','Mes heures'],catalog:['catalogue','Catalogue'],clients:['team','Clients'],approvals:['history','Approbations'],team:['users','Équipe'],inventory:['inventory','Inventaire'],invoices:['invoices','Facturation'],quotes:['price','Soumissions'],settings:['settings','Réglages'],queue:['offline','Sauvegardes'],alerts:['bell','Avis']}
 function nav(keys,active,mobile=false){
  return keys.map(k=>{
   const [ic,name]=parts[k]
   const label=mobile?({orders:'Bons',drive:'Dossiers',day:'Journée',ops:'Bureau',calibration:'Étalonnage'}[k]||name):office()&&k==='plan'?'Répartition':name
   return '<a href="#'+k+'" '+(active===k?'aria-current="page"':'')+'>'+icon(ic,mobile?38:32)+'<span>'+label+'</span></a>'
  }).join('')
 }
 const logo='<img class="brand" src="assets/logo.png" alt="Balance CDQ">'
 const initials=()=>who().name.split(' ').map(s=>s[0]).slice(0,2).join('')
 O.chrome=(page,p)=>{
  const module=office()?'Bureau':'Terrain'
  const home=O.home(),count=O.noticeCount()
  const heading=headings()[p.name]||page.title
  document.title=heading+' · CDQ '+module
  let active=({order:'orders',appointment:'plan',newOrder:'orders',lines:'orders',work:'orders',report:'orders',time:'hours',trips:'orders',client:'clients',dayEnd:'orders'})[p.name]||p.name
  const top=[home,'plan','orders',...(office()?['clients','approvals','invoices']:['hours','clients'])]
  const lower=['calibration','drive','catalog','inventory','quotes',...(office()?['opportunities','team','hours']:[]),'more','settings']
  const dock=[home,'plan','orders','calibration','drive','more']
  $('#rail').innerHTML='<a href="#'+home+'" class="rail-logo">'+logo+'</a><div class="mode">CDQ ONE <b>· '+module+'</b></div><nav>'+nav(top,active)+'<hr>'+nav(lower,active)+'</nav><a class="person" href="#settings"><em>'+esc(initials())+'</em><span>'+esc(who().name)+'<small>Compte CDQ</small></span></a>'
  $('#mast').innerHTML='<div class="mobile-head"><a href="#'+home+'">'+logo+'</a><a class="mobile-mode" href="#settings">'+module+'</a></div><div class="topbar"><div class="page-title">'+icon(page.ic,39)+'</div><h1>'+esc(heading)+'</h1><div class="head-actions"><a class="local" href="#queue"><i></i> Sauvegarde locale</a><a class="notify" href="#alerts" aria-label="Avis, '+count+' non lus">'+O.bellArt+(count?'<em aria-hidden="true">'+count+'</em>':'')+'</a><a href="#settings" class="switch">'+module+'</a></div></div>'
  O.team?.paint()
  $('#dock').innerHTML=nav(dock,dock.includes(active)?active:'more',true)
  document.body.classList.toggle('bureau',office())
 }
 act('backOne',O.back)
 const mandate=o=>O.mandate(o)?'<div class="pl-mandate">'+esc(O.mandate(o))+'</div>':''
 function job(v,hero=false){
  const o=order(v.orderId),c=addr(o)
  return '<a class="slot '+(hero?'featured':'')+'" href="'+esc(hash('order',{order:o.id,visit:v.id}))+'"><div class="split"><strong>'+esc(v.start.replace(':',' h '))+' – '+esc(v.end.replace(':',' h '))+'</strong><span>'+esc(o.number)+'</span></div><b>'+esc(c.name)+'</b>'+mandate(o)+'<div class="slot-end"><span>'+esc([o.title,O.deliveryState(v.delivery)].filter(Boolean).join(' · '))+'</span><i>›</i></div></a>'
 }
 // Les deux rôles ont des identifiants différents. Seul le serveur
 // authentifié peut confirmer l'autre profil. Jamais de rapprochement par nom.
 function daySlots(date,list,reply,state){
  const me=who().id,personal=[],others=[]
  for(const v of list){
   if(v.userIds.includes(me)||office()&&reply?.peer&&v.userIds.includes(reply.peer))personal.push(v)
   else if(office())others.push(v)
  }
  const local=new Set(personal.map(v=>v.id))
  const summaries=new Set()
  for(const row of reply?.visits||[]){
   if(local.has(row.id))continue
   summaries.add(row)
   personal.push(row)
  }
  personal.sort(byTime)
  function card(v,hero){
   if(!summaries.has(v))return job(v,hero)
   // Un résumé ne devient jamais un bon local, ni une autorisation de saisie.
   return '<article class="slot '+(hero?'featured':'')+'"><div class="split"><strong>'+esc(v.start.replace(':',' h '))+' – '+esc(v.end.replace(':',' h '))+'</strong><span>'+esc(v.number)+'</span></div><b>'+esc(v.name)+'</b><div class="slot-end"><span>'+esc(v.title)+'</span></div><small>Affecté à ton profil Bureau. Pour ouvrir ce bon, passe en mode Bureau dans Réglages.</small></article>'
  }
  const v=personal.find(x=>summaries.has(x)||order(x.orderId).status==='open'&&!O.visitDone(x.id,x.userIds.includes(me)?me:reply.peer))||personal[0]
  let html=''
  if(v){
   html=card(v,true)
   if(!summaries.has(v)){
    const mine=v.userIds.includes(me),p={order:v.orderId,visit:v.id}
    html+=O.visitContact(addr(order(v.orderId)))+'<div class="grid2 quick">'+
     (mine?link('Mes heures','time',p,'','time'):'<small>Affecté à ton profil Terrain</small>')+link('Ouvrir le bon','order',p,'','bon')+'</div>'
   }
   if(personal.length>1)html+=section('Autres visites')+personal.filter(x=>x!==v).map(x=>card(x,false)).join('')
  }
  if(state==='pending')html+='<small class="muted">Vérification de ton autre profil…</small>'
  else if(state==='failed')html+='<div class="card stack">Horaire de l’autre profil indisponible. Seules les affectations de ce mode sont confirmées.'+button('Réessayer','dayRefresh',{},'small ghost')+'</div>'
  else if(!v)html+=empty('Aucune intervention à ton nom pour cette journée.')
  if(others.length&&state!=='pending'){
   html+=section(state==='failed'?'Autres affectations':'Autres visites de l’équipe',link('Répartition','plan',{date},'ghost small'))+
    others.map(x=>'<div class="stack"><small>'+esc(x.userIds.map(id=>{
     const u=db().users.find(row=>row.id===id)
     return u?u.name+' ('+(u.role==='bureau'?'Bureau':'Terrain')+')':'Profil inconnu'
    }).join(' · '))+'</small>'+job(x)+'</div>').join('')
  }
  return html
 }
 act('dayRefresh',()=>redraw())
 function personalDay(date,list){
  const paired=O.pairedDay?.()===true,actor=who().id,mode=office()
  if(paired)after(()=>{
   const box=$('#cdq-personal-day')
   let serial=0
   const refresh=async()=>{
    if(!box?.isConnected||!O.dayVisible())return
    const ticket=++serial
    const current=()=>ticket===serial&&box.isConnected&&O.dayVisible()&&
     box===$('#cdq-personal-day')&&actor===who().id&&mode===office()
    if(!O.pairedDay()){box.innerHTML=daySlots(date,list,null,'ready');return}
    if(ticket>1)box.innerHTML=daySlots(date,list,null,'pending')
    try{
     const reply=await O.loadPersonalDay(date)
     if(current())box.innerHTML=daySlots(date,list,reply,'ready')
    }catch{
     if(current())box.innerHTML=daySlots(date,list,null,'failed')
    }
   }
   box?.addEventListener('cdq:day-refresh',refresh)
   refresh()
  })
  return '<div class="stack" id="cdq-personal-day" aria-live="polite">'+daySlots(date,list,null,paired?'pending':'ready')+'</div>'
 }
 route('day','Ma journée','home',p=>{
  const date=p.date||today(),list=assigned().filter(v=>v.date===date)
  const n=unread()[0],week=O.weekMinutes?.(who().id,date)||0
  return (O.settings?.notice()||'')+'<div class="columns"><section class="stack">'+section(fmtDate(date),link('Voir la semaine','plan',{date},'ghost small'))+
   personalDay(date,list)+O.shiftPlan(list.filter(v=>v.userIds.includes(who().id)))+'</section><aside class="stack">'+section('Ma semaine')+task('Mes heures',duration(week)+' enregistrées','time','hours',{date})+
   (n?button(n.message,'readNotice',{id:n.id},'notice','note'):'')+
   section('Accès rapides')+task('Nouveau bon','Préparer une intervention','add','newOrder')+
   task('Appel de service','Créer un bon de réparation distinct','add','newOrder',O.serviceParams())+task('Étalonnage','Retrouver les dossiers et rapports','etal','calibration')+
   task('Pièces et services','Consulter le catalogue','catalogue','catalog')+'</aside></div>'
 })
 function extraSchedule(){
  if(!O.host||!O.team.active||!office()||new URLSearchParams(location.search).get('host')!=='pc')return ''
  // Rouvrir l'hôte. Il doit vérifier sa propre session. Aucun identifiant
  // de visite, de compte ou d'autorisation n'est transmis à la fenêtre.
  const dest=new URL(parent.location.href)
  dest.search=''
  dest.hash='cdq-one-horaire'
  after(()=>{
   const link=$('#one-plan-window')
   if(!link)return
   link.onclick=event=>{
    if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return
    const tab=window.open('about:blank','_blank','popup,width=1280,height=840')
    if(!tab)return
    event.preventDefault()
    tab.opener=null
    tab.location.replace(dest.href)
   }
  })
  return '<a id="one-plan-window" class="btn small" target="_blank" rel="noopener noreferrer" href="'+esc(dest.href)+'">'+
   icon('deadline')+'Horaire dans une autre fenêtre</a>'
 }
 route('ops','Opérations','office',()=>{
  const all=visible(),unplanned=all.filter(o=>O.needsPlan(o)),rev=all.filter(o=>o.status==='review')
  const list=assigned().filter(v=>v.date===today())
  const stats=[[list.length,'Visites du jour','plan',{}],[unplanned.length,'À planifier','orders',{view:'waiting'}],[rev.length,'À vérifier','orders',{view:'review'}],[all.filter(o=>o.status==='approved').length,'Prêts à facturer','orders',{view:'approved'}]]
  return '<div class="stack">'+O.team.deliveryBox()+O.toBill()+section(fmtDate(today()),'<div class="row">'+link('Compagnies','clients',{},'','users')+link('Nouveau bon','newOrder',{},'','add')+'</div>')+
   '<div class="metrics">'+stats.map(([n,t,r,p])=>'<a href="'+esc(hash(r,p))+'"><b>'+n+'</b>'+t+'</a>').join('')+'</div><div class="columns"><section class="stack">'+section('Visites du jour',link('Répartition','plan',{},'small ghost','deadline'))+
   extraSchedule()+(list.map(v=>job(v)).join('')||empty('Aucune visite prévue aujourd’hui.'))+'</section><aside class="stack">'+section('À traiter')+
   [...rev,...unplanned].slice(0,4).map(orderRow).join('')+task('Heures de l’équipe','Vérifier et approuver les semaines','time','approvals')+task('Opportunités',(O.opportunities?.dueCount()||0)+' à relancer','opportunities','opportunities')+task('Soumissions','Préparer et suivre les demandes','price','quotes')+
   task('Facturation','Soldes et paiements','invoices','invoices')+task('Pièces et services','Consulter les références','catalogue','catalog')+'</aside></div></div>'
 })
 function orderRow(o){
  const vs=visits(o.id)
  return task(o.number+' · '+addr(o).name,o.title+' · '+(vs.length||o.status==='cancelled'?stat(o):'À planifier'),'bon','order',{order:o.id})
 }
 route('orders','Bons de travail','bon',p=>{
  const tabs=[['','Tous'],['open','Ouverts'],['waiting','À planifier'],['review','À vérifier'],['approved','Approuvés'],['closed','Fermés'],['cancelled','Annulés']]
  let list=visible().filter(o=>!p.view||(p.view==='waiting'?O.needsPlan(o):p.view===o.status))
  after(()=>{
   const el=$('#order-search')
   el.oninput=()=>{
    const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
    const value=normalize(el.value.trim())
    const rows=list.filter(o=>normalize([o.title,o.number,addr(o).name,o.equipment,addr(o).site].join(' ')).includes(value))
    $('#results').innerHTML=rows.map(orderRow).join('')||empty('Aucun bon correspondant.')
   }
  })
  const directory=O.serviceDirectory?.(),site=directory?.clients.find(c=>c.id===directory.selected)
  return '<div class="stack">'+task('Appel de service',site ? 'Nouveau bon · '+site.name : 'Créer un bon de réparation distinct','add','newOrder',O.serviceParams())+
   '<div class="search-line"><input type="search" aria-label="Rechercher un bon" id="order-search" placeholder="Numéro, client ou équipement">'+link('Nouveau bon','newOrder',{},'','add')+link('Dossiers des bons','drive',{},'small','folder')+'</div><div class="tabs">'+tabs.map(([k,t])=>link(t,'orders',{view:k},'small '+(k===(p.view||'')?'primary':''))).join('')+'</div><div id="results" class="grid2">'+(list.map(orderRow).join('')||empty('Aucun bon dans cette catégorie.'))+'</div></div>'
 })
 function checks(id){
  const vs=visits(id),hours=O.totals(id),warnings=[]
  const missing=O.calibrations?.missing(order(id))
  if(missing)warnings.push(missing)
  if(!vs.length)warnings.push('Aucune visite prévue.')
  else if(O.needsPlan(order(id)))warnings.push('Une suite reste à planifier.')
  if(hours.missing)warnings.push(hours.missing+' feuille(s) de temps à terminer.')
  if(hours.estimates)warnings.push('Un retour est encore estimé.')
  if(vs.some(v=>!O.signed(id,v.id)))warnings.push('Rapport de visite à signer ou à documenter.')
  return warnings
 }
 function progress(o){
  const id=o.id,params={order:id}
  const issues=checks(id)
  const follow=visits(id).some(v=>O.signed(id,v.id)&&!O.accepted(id,v.id))
  const status=(key,t,style='')=>button(t,'transition',{id,key},style,key==='open'?'back':'select-all')
  return '<section class="card stack"><h2>Contrôle du bon</h2>'+
   (issues.length?'<ul class="pending">'+issues.map(i=>'<li>'+esc(i)+'</li>').join('')+'</ul>':'')+
   (follow?'<p class="warn">Signature manquante documentée. Un suivi du bureau est requis.</p>':'')+
   (o.reviewNote?'<p>Note du bureau · '+esc(o.reviewNote)+'</p>':'')+
   (o.status==='open'?(!issues.length?status('review','Transmettre au bureau'):'') :
    o.status==='review'?(office()?'<label class="field">Note du bureau<textarea id="review-note" rows="2" placeholder="Motif du retour ou suivi de la signature"></textarea></label><div class="row">'+status('open','Renvoyer au terrain','')+(!issues.length?status('approved','Approuver le bon'):'')+'</div>':'<p>Le bureau vérifie le bon.</p>'):
    (office()?link('Préparation de facture','invoices',params,'','invoices')+(o.status==='approved'&&!db().invoices.some(x=>x.orderId===id)?status('open','Rouvrir pour correction',''):''):'<p>'+esc(stat(o))+'</p>'))+'</section>'
 }
 act('transition',async el=>{
  const {id,key}=el.dataset,o=order(id)
  if(!o||!canSee(id))return
  const sent=key==='review'&&o.status==='open'
  const accept=key==='approved'&&o.status==='review'&&office()
  const undo=key==='open'&&['review','approved'].includes(o.status)&&office()&&!db().invoices.some(x=>x.orderId===id)
  if(!(sent||accept||undo))return
  if(!undo&&checks(id).length)return toast('Vérifie les éléments manquants.','error')
  const reason=$('#review-note')?.value.trim()||''
  if(((accept&&visits(id).some(v=>!O.accepted(id,v.id)))||(undo&&o.status==='review'))&&!reason)return toast('Précise le suivi ou le motif du retour.','error')
  if(!await confirmAsk(sent?'Transmettre le bon au bureau ?':accept?'Approuver ce bon ?':'Rouvrir ce bon ?',o.number+' · '+addr(o).name+' · CDQ One'))return
  o.status=key
  if(!sent)o.reviewNote=reason
  notify(o.number+' · '+stat(o)+(reason?' · '+reason:''),'order',{order:id},sent?[]:[...new Set(visits(id).flatMap(v=>v.userIds))])
  await save(o.number+' · '+stat(o));redraw();toast('Bon enregistré.')
 })
 route('order','Bon de travail','bon',p=>{
  const o=order(p.order)
  if(!o)return link('Consulter les bons','orders')
  const id=o.id,vs=visits(id),c=addr(o),v=vs.find(x=>x.id===p.visit)||vs.find(v=>v.date===today()&&(office()||v.userIds.includes(who().id)))||vs[0]
  const stats=O.totals(id),lines=O.charges(id),props={order:id},vp={order:id,visit:v?.id}
  if(o.status==='cancelled')return '<section class="card stack"><h2>'+esc(o.number)+' · Annulé</h2><b>'+esc(c.name)+'</b><p>'+
   esc(o.title)+'</p><p>'+esc(o.cancellation.reason)+' · '+esc(fmtDate(o.cancellation.at))+'</p>'+
   vs.map(x=>'<small>'+esc([fmtDate(x.date),x.start,x.note].filter(Boolean).join(' · '))+'</small>').join('')+
   link('Retour aux bons','orders',{},'','back')+'</section>'
  const access=v&&(office()||v.userIds.includes(who().id))
  const day=v&&O.totals(id,v.id)
  const team=v?.userIds.map(uid=>db().users.find(u=>u.id===uid)?.name).join(' · ')
  const sub=(title,hint,ic,p)=>task(title,hint,ic,p,vp)
  const related=visible().filter(other=>other.sourceOrderId===id||other.id===o.sourceOrderId)
  return '<div class="stack"><section class="slot featured"><div class="split"><strong>'+esc(o.number)+'</strong><span class="badge">'+esc(stat(o))+'</span></div><b>'+esc(c.name)+'</b><div>'+esc(o.title)+'</div>'+
   mandate(o)+O.visitContact(c)+
   (o.description?'<p class="muted">'+esc(o.description)+'</p>':'')+
   '<div class="row order-links">'+link('Fiche client','client',{client:c.id},'small','users')+
   (O.canEditOrder(o)?link('Modifier','newOrder',props,'small','rename'):'')+
   (o.kind!=='service'&&o.status==='open'&&(office()||access)?
     '<a data-new-service class="btn small" href="'+esc(hash('newOrder',o.kind==='calibration'?
       {sourceOrderId:id,sourceVisitId:v?.id}:{client:c.id,service:'1'}))+'">'+icon('add')+'Nouvel appel de service</a>':'')+
   related.map(other=>link((other.id===o.sourceOrderId?'Étalonnage ':'Appel de service ')+other.number,'order',{order:other.id},'small','bon')).join('')+
   link('Dossier','drive',props,'small','folder')+(office()?O.opportunities?.orderLink(id)||'':'')+'</div></section>'+
   '<div class="columns"><section class="stack">'+section('Journées du bon',o.status==='open'?link('Ajouter une visite','appointment',props,'small','add'):'')+
   (vs.length?'<div class="tabs">'+vs.map(x=>link(fmtDate(x.date)+' · '+x.start,'order',{order:id,visit:x.id},'small '+(v===x?'primary':''))).join('')+'</div>':empty('Ce bon reste à planifier.'))+
   (v?'<div class="card stack"><div class="split"><strong>'+esc(fmtDate(v.date))+' · '+esc(v.start)+' – '+esc(v.end)+'</strong>'+
    (O.canMoveVisit(o,v)?link('Déplacer','appointment',vp,'small','deadline'):'')+'</div><div>'+esc(team)+'</div>'+
    (v.note?'<p>'+esc(v.note)+'</p>':'')+'</div>'+
    (access?'<div class="grid2">'+sub('Mes heures',duration(day.minutes)+' · équipe','time','time')+sub('Trajets',day.km+' km réels','move','trips')+
     sub('Intervention',O.workSummary(v.id)||'Travaux et photos','photo','work')+
     (o.kind==='calibration'?'':sub('Pièces et services',O.charges(id,v.id).lines.length+' ligne(s)','inventory','lines'))+'</div>'+
     (O.calibrations?.panel(o,v)||'')+O.deliveryPanel(o,v)+
     sub('Rapport de service',O.accepted(id,v.id)?'Signé':O.signed(id,v.id)?'Suivi requis':'Vérifier et signer','report','report')+
     O.signedMailAction(db().reports.find(r=>r.status==='signed'&&r.orderId===id&&r.visitIds.includes(v.id)))+
     (o.status==='open'?link(O.visitDone(v.id,who().id)?'Feuille de la journée':'Terminer ma journée','dayEnd',vp,'','save'):''):
     '<p class="muted">Visite attribuée à une autre équipe.</p>'):'')+'</section><aside class="stack">'+section('Ensemble du bon')+
   '<div class="summary"><div><b>'+duration(stats.minutes)+'</b> Équipe</div><div><b>'+stats.km+' km</b> Véhicules</div><div><b>'+lines.lines.length+'</b> Lignes</div></div>'+
   (vs.length?task('Rapport global','Toutes les visites','pdf','report',props):'')+
   task('Soumissions','Consulter ou préparer une demande','price','quotes',props)+progress(o)+O.cancelPanel(o)+
   (o.kind==='calibration'&&access&&o.status==='open'&&!O.signed(id,v.id)?'':button('Étalonnage du client','oneCompany',{},'','etal'))+'</aside></div></div>'
 })
 route('more','Plus','more',()=>{
  const all=['clients','hours','catalog','inventory','quotes',...(office()?['team','approvals','invoices','opportunities']:[]),'alerts','queue','settings']
  return '<div class="grid3">'+all.map(k=>task(parts[k][1],'',parts[k][0],k)).join('')+task('Échéances','Suivi des équipements','deadline','due')+task('Calculs','Outils du technicien','calcul','calc')+'</div>'
 })
 route('settings','Réglages','settings',()=>{
  return (O.settings?.panel()||'')+'<div class="columns"><section class="stack">'+
   (O.team?.active ? section('Session d’équipe')+'<strong>'+esc(who().name)+'</strong>'+link('État des échanges','queue',{},'','share') : section('Profils de qualification')+
   '<p class="muted">Ces profils fictifs permettent d’essayer les deux interfaces sur le même appareil. Aucune donnée de production.</p>'+
   db().users.filter(u=>u.active!==false).map(u=>button(u.name+' · '+(u.role==='bureau'?'Bureau':'Terrain'),'chooseProfile',{id:u.id},u.id===who().id?'primary':'',u.role==='bureau'?'office':'users')).join(''))+
   '</section><aside class="stack">'+section('CDQ One')+
   task('Sauvegarde et reprise','État des échanges et copies de récupération','save','queue')+
   task(headings().audit,'Historique des actions enregistrées','history','audit')+
   task(headings().feedback,'Suggestions et réponses','note','feedback')+
   task('Étalonnage','Retour à l’application','etal','calibration')+
   '<div class="card"><div class="split"><h3>Thème</h3>'+icon('settings',41)+'</div><p>Original · Bleu métal et têtes de mort</p></div></aside></div>'
 })
 act('chooseProfile',el=>{
  const u=db().users.find(u=>u.id===el.dataset.id)
  if(u)O.profile(u.id,u.role)
 })
 route('alerts','Avis','bell',()=>{
  const list=notices()
  return '<div class="stack">'+O.team.deliveryBox()+(list.length?list.map(n=>button((n.read.includes(who().id)?'':'Nouveau · ')+n.message,'readNotice',{id:n.id},'notice',n.read.includes(who().id)?'note':'bell')).join(''):empty('Aucun avis pour ce profil.'))+'</div>'
 })
 act('readNotice',async el=>{
  const n=notices().find(x=>x.id===el.dataset.id);if(!n)return
  if(!n.read.includes(who().id)){n.read.push(who().id);await save('Lecture d’un avis')}
  if(O.routes.has(n.page))go(n.page,n.params);else redraw()
 })
 route('audit','Journal local','history',()=>{
  // Le serveur projette déjà les anciennes lignes du profil Terrain
  // sans le champ actor. L’identité du profil reste prioritaire si elle existe.
  const me=who(), scoped=O.team.active && O.remote().scope?.actor===me.id
  const unique=db().users.filter(u=>u.name===me.name).length===1
  const items=db().audit.filter(a=>office()||(a.actor?a.actor===me.id:(scoped||unique)&&a.by===me.name))
  const receipts=(db().expenses||[]).some(r=>office()||r.userId===me.id)
  const history=receipts?link('Reçus antérieurs','expenses',{},'small','folder'):''
  return '<div class="stack">'+history+(items.map(a=>'<div class="card"><strong>'+esc(a.label)+'</strong><p class="muted">'+esc(a.by)+' · '+esc(new Date(a.at).toLocaleString('fr-CA',{timeZone:'America/Toronto',dateStyle:'long',timeStyle:'short'}))+'</p></div>').join('')||empty('Aucune modification enregistrée.'))+'</div>'
 })
 route('drive','Dossiers des bons','folder',p=>{
  const o=order(p.order)
  const menu='<p class="muted">Documents des bons de travail.</p>'+
    (o?button('Étalonnage du client','oneCompany',{},'','etal'):button('Ouvrir les dossiers dans Étalonnage','hostReturn',{},'','folder'))
  if(!o)return '<div class="stack">'+menu+visible().map(o=>task(addr(o).name,o.number+' · '+o.title,'folder','drive',{order:o.id})).join('')+task('Sauvegardes','Ouvrir ou transférer une copie','save','queue')+'</div>'
  const files=db().attachments.filter(a=>a.orderId===o.id),reports=db().reports.filter(a=>a.orderId===o.id)
  return '<div class="stack">'+section(o.number+' · '+addr(o).name,link('Ouvrir le bon','order',{order:o.id},'','bon'))+menu+
   section('Rapports de service')+(reports.map(r=>task(r.number,fmtDate(r.created),'report','report',{order:o.id,id:r.id})).join('')||empty('Aucun rapport enregistré.'))+
   section('Photos et pièces jointes')+(files.map(f=>button(f.name,'fileOne',{id:f.id},'','download')).join('')||empty('Les documents joints à une intervention apparaissent ici.'))+
   visits(o.id).filter(v=>office()||v.userIds.includes(who().id)).map(v=>task('Intervention · '+fmtDate(v.date),v.start,'photo','work',{order:o.id,visit:v.id})).join('')+'</div>'
 })
 act('fileOne',el=>{
  const f=db().attachments.find(a=>a.id===el.dataset.id)
  if(f&&canSee(f.orderId)&&O.validFile(f)){
   const bytes=atob(f.data.split(',')[1]),b=new Uint8Array(bytes.length)
   for(let i=0;i<bytes.length;i++)b[i]=bytes.charCodeAt(i)
   O.download(f.name,new Blob([b],{type:f.data.substring(5,f.data.indexOf(';'))}))
  }
 })
 route('calibration','Étalonnage','etal',p=>{
  const o=order(p.order)
  return '<div class="stack"><div class="card stack">'+icon('etal',62)+'<h2>CDQ Étalonnage</h2>'+
   (o?'<p>'+esc(o.number)+' · '+esc(addr(o).name)+'</p>':'')+
   (O.host?'<p>Retrouve le sélecteur, les balances et les rapports de l’application. Ton bon reste ouvert dans CDQ One.</p>'+button('Revenir à Étalonnage','hostReturn',{},'','back'):
   '<p>Cette version autonome conserve uniquement les dossiers d’essai. Le retour au sélecteur Étalonnage est disponible dans la version intégrée.</p>')+
   '</div>'+task('Bons de travail','Ouvrir une visite','bon','orders')+task('Dossiers des bons','Voir les documents des bons','drive','drive',o?{order:o.id}:{})+'</div>'
 })
 act('oneCompany',async el=>{
  if(el.disabled || !O.host || O.current().name!=='order')return
  const pending=O.current().params.order
  el.disabled=true
  try{
   const status=await parent.CDQOneQualification.openCompany(window)
   if(status==='ok'||!el.isConnected||O.current().params.order!==pending)return
   if(status==='pending')return toast('Attends la synchronisation du bon, puis réessaie.','error')
   if(status==='unavailable')return toast('Vérifie ta connexion et l’accès au dossier.','error')
   const msg=status==='other'?'Un autre client est ouvert.':status==='missing'?'Le répertoire doit être actualisé.':'Une opération est en cours.'
   const c=client(order(pending)?.clientId)
   if(!c||!canSee(pending))return
   if(await confirmAsk('Revenir à Étalonnage sans changer de dossier ?',msg+' Termine l’action en cours, puis choisis '+c.name+' dans le répertoire.')){
    if(O.current().params.order===pending&&canSee(pending))O.bridge('return')
   }
  }catch{toast('Retour impossible. Le bon est conservé.','error')}
  finally{el.disabled=false}
 })
 act('hostReturn',()=>O.bridge('return'))
})()
