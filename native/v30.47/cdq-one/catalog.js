// CDQ One • Relevé immuable, prix datés et préparation commerciale.
// Les lignes d’un bon gardent leur propre libellé, leur unité et leur prix.
;(() => {
  'use strict'
  const source = window.CDQPrices
  const baseRefs = new Map(source.map(p => [p.id, p]))
  const items = () => source.concat(arr('customItems'))
  // Les imports et la synchronisation remplacent le dossier en mémoire.
  // Le registre Zoho reste immuable, même après restauration d'une copie.
  const refItem = id => baseRefs.get(id) || byId('customItems',id)
  const custom = p => !baseRefs.has(p.id)
  const publicRef = p => custom(p) ? p.sku : p.id
  const check = (ok, msg) => { if (!ok) throw Error(msg) }
  const piece = p => p.id.startsWith('P')
  const contract = p => p.family.startsWith('ALCOA ') ? p.family.slice(6) : ''
  const allowed = (p, c) => !contract(p) || !!c && contract(p) === c.account
  const fold = x => String(x ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .toLowerCase().replace(/œ/g,'oe').replace(/[^a-z0-9]+/g,' ').trim()
  const terms = p => fold([p.id,p.sku,p.name,p.detail,p.family].join(' '))
  function matches(p, query) {
    const words = terms(p)
    return fold(query).split(' ').every(t => words.includes(t) || words.replace(/ /g, '').includes(t))
  }
  function decimal(value, max = 99999, zero = false, whole = false) {
    const s = String(value ?? '').trim().replace(',', '.')
    check(/^\d+(\.\d{1,3})?$/.test(s) && Number(s) <= max && (zero || Number(s) > 0),
      'Montant ou quantité invalide. Trois décimales au maximum.')
    check(!whole || Number.isInteger(Number(s)), 'Une quantité entière est requise pour cette unité.')
    return Number(s)
  }
  const milli = n => Math.round(n * 1000)
  const portion = (a,b) => (milli(a) - milli(b)) / 1000
  // Arrondi au cent sur le cumul de chaque ligne. Plusieurs tranches
  // donnent exactement le même solde que la facturation en une seule fois.
  function cents(price, qty) {
    return Number((BigInt(milli(price)) * BigInt(milli(qty)) + 5000n) / 10000n)
  }
  function amount(line, qty, already = 0) {
    check(Number.isFinite(line.price) && line.price >= 0 && milli(qty) > 0 &&
       milli(already) >= 0 && milli(already) + milli(qty) <= milli(line.qty), 'Le solde de cette ligne a changé.')
    return cents(line.price, already + qty) - cents(line.price, already)
  }
  const total = lines => lines.reduce((n,l) => n + cents(l.price,l.qty), 0)
  function tariff(p, history, client, date) {
    check(p,'Cette référence ne figure plus au catalogue.')
    if (custom(p) && p.from>date) return {...p,upcoming:true}
    const valid = history.filter(v => v.ref === p.id && v.from <= date && (!v.clientId || v.clientId === client?.id))
    const latest = rows => rows.reduce((a,b) => !a || a.from <= b.from ? b : a, null)
    const v = latest(valid.filter(v => v.clientId)) || latest(valid)
    if (v) return {...p, sku:v.sku, name:v.name, unit:v.unit, price:v.price, note:'', version:v.id, from:v.from, custom:v.clientId}
    return custom(p) ? {...p,version:p.id} : p
  }
  function restriction(p) {
    if (p.upcoming) return 'Fiche disponible à partir du '+fmtDate(p.from)+'.'
    if (p.note) return p.note
    if (!p.unit) return 'Unité à préciser au bureau.'
    if (!p.sku || p.sku.toUpperCase() === 'SKU') return 'Code manquant ou générique.'
    if (!p.price && !p.version) return 'Prix à zéro dans Zoho. Le bureau doit confirmer le tarif ou la gratuité.'
    return ''
  }
  const O = window.One
  const {route,act,db,save,go,button,link,esc:e,icon,uid,today,toast,confirmAsk,money,fmtDate,who,office,notify} = O
  const arr = name => db()[name] || []
  const byId = (name,id) => arr(name).find(r => r.id === id)
  const add = (name,row) => (db()[name] ||= []).push(row)
  const orders = () => arr('orders').filter(o => O.canSee(o.id))
  const visits = o => arr('visits').filter(v => v.orderId === o.id).sort((a,b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start))
  const editable = (o,v) => !!o && o.kind!=='calibration' && !!v && o.status === 'open' && v.orderId === o.id &&
    (office() || v.userIds.includes(who().id)) && !O.signed(o.id,v.id)
  const ctx = p => {
    const o = orders().find(r => r.id === p.order)
    const c = o && O.client(o.clientId)
    const v = o && visits(o).find(r => r.id === p.visit)
    const q = o && arr('quotes').find(r => r.orderId === o.id && r.id === p.quote)
    const date = v?.date || q?.date || today()
    return {o,c,v,q,date}
  }
  const audit = () => ({at:new Date().toISOString(),by:who().id})
  const priceFor = (ref,c,date) => tariff(refItem(ref),arr('tariffs'),c,date)
  const orderLines = (o,v) => arr('lines').filter(l => l.orderId === o.id && (!v || l.visitId === v.id))
  const orderQuotes = o => arr('quotes').filter(q => q.orderId === o.id)
  const invoices = o => arr('invoices').filter(i => i.orderId === o.id)
  const hasCharge = (o,v,p) => orderLines(o,v).find(l => l.ref === p.id)
  const stock = (ref,loc) => arr('stock').reduce((n,m) => m.ref !== ref ? n :
    n + (m.to === loc ? m.qty : 0) - (m.from === loc ? m.qty : 0), 0)
  const places = () => [{id:'shop',name:'Atelier'},...arr('vehicles').filter(v=>v.active!==false)]
  const place = id => (id === 'shop' ? 'Atelier' : byId('vehicles',id)?.name) || 'Hors stock'
  const plain = s => String(s || '').trim()
  const param = () => O.current().params
  const field = key => document.getElementById('cat-'+key)
  const value = key => plain(field(key)?.value)
  const choose = (val,label,picked) => '<option value="'+e(val)+'"'+(val===picked?' selected':'')+'>'+e(label)+'</option>'
  const input = (id,label,v='',meta='') => '<label class="field">'+e(label)+'<input id="cat-'+id+'" value="'+e(String(v))+'" '+meta+'></label>'
  const select = (id,label,opts) => '<label class="field">'+e(label)+'<select id="cat-'+id+'">'+opts+'</select></label>'
  const box = body => '<section class="card stack cat-box">'+body+'</section>'
  const row = body => '<div class="row">'+body+'</div>'
  const split = (a,b) => '<div class="split">'+a+b+'</div>'
  const h = t => '<h2>'+e(t)+'</h2>'
  const sub = t => '<div class="muted cat-sub">'+e(t)+'</div>'
  const badge = (t,css='') => '<span class="badge '+css+'">'+e(t)+'</span>'
  const warn = text => '<p class="cat-note warn">'+e(text)+'</p>'
  const grid = x => '<div class="grid2">'+x+'</div>'
  const empty = t => '<div class="empty">'+e(t)+'</div>'
  const wrap = x => '<div class="stack cat-wrap">'+x+'</div>'
  const note = (id,label) => '<label class="cat-check"><input type="checkbox" id="cat-'+id+'">'+e(label)+'</label>'
  const blocked = () => box(h('Accès indisponible')+sub('Vérifiez le bon, le profil et la visite.')+link('Mes bons','orders',{},'','bon'))
  const due = n => money(n/100)
  const fmt = n => String(n).replace('.',',')
  const rawPrice = new Intl.NumberFormat('fr-CA',{minimumFractionDigits:2,maximumFractionDigits:3})
  const rate = p => rawPrice.format(p.price) + (p.unit ? ' / '+p.unit : '')
  const valuation = p => !piece(p) || p.version ? money(p.price)+(p.unit ? ' / '+p.unit : '') : rate(p)
  const visitTag = v => fmtDate(v.date)+' · '+v.start
  const visitLink = (o,v) => link('Bon '+o.number,'order',{order:o.id,...(v?{visit:v.id}:{})},'small','bon')
  const recipient = o => [...new Set(visits(o).flatMap(v=>v.userIds))]
  function chooseOrder(routeName,os) {
    return box(h('Choisir un bon')+(os.length ? os.map(o =>
      link(o.number+' · '+(O.client(o.clientId)?.name||'')+' · '+o.title,routeName,{order:o.id},'cat-nav','bon')).join('') :
      empty('Aucun bon accessible.')+link('Créer un bon','newOrder',{},'','add')))
  }
  function listLine(l,extra='',showMoney=true) {
    return '<div class="cat-line">'+split('<div><strong>'+e(l.name)+'</strong>'+sub([l.ugs||'UGS à confirmer',l.detail].filter(Boolean).join(' · '))+'</div>',
      badge(fmt(l.qty)+' '+l.unit))+(showMoney && office()?split(sub(valuation({...l,id:l.ref})),
      '<b class="amount">'+e(due(cents(l.price,l.qty)))+'</b>'):'')+extra+'</div>'
  }
  const combo = (o,l) => {
    const p = ['CDQ-CAL-FLAT','CDQ-CAL-EXTRA'].includes(l.ref) && o.kind==='calibration' ? {id:l.ref,sku:l.ugs,family:'Étalonnage',unit:l.unit} : refItem(l.ref)
    const v = O.visit(l.visitId)
    return !!(p && v && v.orderId === o.id && v.date === l.date && allowed(p,O.client(o.clientId)) &&
      l.clientId === o.clientId && (!restriction(p) || l.version) && l.unit && l.ugs && Number.isFinite(l.price) && l.price >= 0 && (l.price || l.version || l.adjustment))
  }
  O.charges = (orderId,visitId) => {
    const o = orders().find(o=>o.id===orderId)
    if (!o) return {total:0,lines:[],pending:0}
    const lines = orderLines(o).filter(l=>!visitId||l.visitId===visitId)
      .map(l=>({...l,total:cents(l.price,l.qty)/100}))
    return {total:total(lines)/100,lines,pending:lines.filter(l=>!combo(o,l) || !l.version).length}
  }

  // Catalogue. Recherche locale et accents tolérés, lecture préalable sans
  // création de mouvement d’inventaire ou d’écriture de facturation.
  let filter = {}
  const filterKey = (p,o,q,v) => [who().id,office(),o?.id,q?.id,v?.id,p.stock].join('|')
  function canBrowse(p,c,o) {
    if (o) return allowed(p,c)
    if (office() || !contract(p)) return true
    return orders().some(o=>allowed(p,O.client(o.clientId)))
  }
  // Ces références restent en mémoire dans la session qui les a obtenues.
  // Elles ne sont jamais ajoutées à CDQPrices, aux données chiffrables ou à la file.
  let currentRef=null
  function receiveReferences(session){
    if(!Array.isArray(session?.references) || session.references.length>1000 ||
       !['terrain','bureau'].includes(session.role) || !session.actor || !session.space ||
       !(session.expiresAt>Date.now())) {currentRef=null;return}
    if(currentRef?.lease===session.references && currentRef.actor===session.actor &&
       currentRef.space===session.space && currentRef.role===session.role &&
       currentRef.expiresAt===session.expiresAt)return
    const {actor,space,role,expiresAt}=session
    const rows=[], keys=new Set()
    for(const p of session.references){
      if(!p || !/^[PS]\d{3}$/.test(p.id) || keys.has(p.id) ||
        Object.keys(p).length!==6 ||
        !['id','name','family','detail','unit','sku'].every(k=>typeof p[k]==='string' && p[k].length<=1000) ||
        !p.name.trim() || !p.family.trim() || !p.sku.trim() ||
        (role==='terrain' && /^ALCOA\b/i.test(p.family))) {currentRef=null;return}
      keys.add(p.id)
      rows.push(Object.freeze({id:p.id,name:p.name,family:p.family,sku:p.sku,detail:p.detail,unit:p.unit}))
    }
    currentRef={actor,space,role,expiresAt,rows,lease:session.references}
  }
  Object.defineProperty(window,'cdqOneReferences3028',{value:receiveReferences})
  function visibleReferences(){
    const m=currentRef, s=O.remote()?.scope
    if (!s || !m || m.expiresAt<=Date.now() || m.actor!==s.actor || m.role!==s.role ||
        m.space!==s.space || who()?.id!==s.actor || office()!==(s.role==='bureau')) return []
    return m.rows
  }

  function catalog(args) {
    const {o,v,c,q,date} = ctx(args)
    if ((args.quote&&args.visit) || (args.order&&!o) || (args.visit&&!v) || (args.quote&&(!q||!office()))) return blocked()
    const back = q ? link('Soumission','quotes',{order:o.id,quote:q.id},'small','opportunities') :
      v ? link('Lignes du bon','lines',{order:o.id,visit:v.id},'small','list') :
      o ? visitLink(o,v) : args.stock ? link('Stock','inventory',{},'small','inventory') : ''
    const scope = q ? {order:o.id,quote:q.id} : v ? {order:o.id,visit:v.id} :
      o ? {order:o.id} : args.stock ? {stock:'1'} : {}
    const heading = o ? split('<div>'+h(c.name)+sub([o.number,q?'Estimation':v?visitTag(v):'Choisir une visite',c.account].filter(Boolean).join(' · '))+'</div>',back) : back
    const onglets = !o && !q && !v ? '<div class="tabs">'+link('Catalogue','catalog',{},'small primary','catalogue')+link('Stock','inventory',{},'small','inventory')+'</div>' : ''
    const visible = visibleReferences()
    const titles=visible.filter(i=>canBrowse(i,c,o)&&(!args.stock||piece(i)))
    if(args.ref) {
      const card=titles.find(p=>p.id===args.ref)
      if (card) return wrap(heading+box(link('Revenir aux résultats','catalog',scope,'small ghost','back')+
        row(icon(piece(card)?'inventory':'catalogue',44)+h(card.name))+
        sub(card.sku+' · '+card.family)+sub(card.detail)+(card.unit?badge(card.unit):'')+
        sub('Fiche en consultation. Le Bureau doit valider les tarifs avant la facturation.')))
    }
    if (args.ref) {
      const item=refItem(args.ref)
      if (!item || !canBrowse(item,c,o)) return blocked()
      return wrap(heading+itemDetails(priceFor(args.ref,c,date),{o,v,c,q,date,scope},args))
    }
    const key = filterKey(args,o,q,v)
    if (filter.key !== key) filter={key,query:'',kind:args.stock?'P':'',family:'',state:'',page:0}
    const list = items().filter(i => canBrowse(i,c,o) && (!args.stock || piece(i)))
      .map(i => tariff(i,arr('tariffs'),c,date)).concat(titles.filter(i=>!refItem(i.id)))
    const families = [...new Set(list.map(i=>i.family))].sort((a,b)=>a.localeCompare(b,'fr'))
    const menu = entries => entries.map(([value,label,selected])=>choose(value,label,selected)).join('')
    const fields = input('query','Nom, modèle, UGS ou description',filter.query,
      'type="search" autocomplete="off" placeholder="Ex. 108MAUN, trolley, 02-5026"')+
      '<details class="cat-categories"'+(window.innerWidth>600||filter.family||filter.kind||filter.state?' open':'')+'><summary>Type et famille</summary><div class="cat-filters">'+(!args.stock?select('kind','Type',menu([['','Tous'],['P','Pièces',filter.kind],['S','Services',filter.kind]])):'')+
      select('family','Famille',choose('','Toutes')+families.map(f=>choose(f,f,filter.family)).join(''))+
      ''+'</div></details>'
    O.after(()=>{
      function refresh() {
        const rows=list.filter(p=>(!filter.kind||p.id[0]===filter.kind) && (!filter.family||p.family===filter.family)
          && (filter.state==='review' ? !!p.note : filter.state==='check' ? !p.note && !!restriction(p) :
            filter.state==='usable' ? !restriction(p) : filter.state==='custom' ? custom(p) : true) && matches(p,filter.query))
        const pageSize=18
        filter.page=Math.max(0,Math.min(filter.page,Math.ceil(rows.length/pageSize)-1))
        const start=filter.page*pageSize
        field('count').textContent=rows.length+' résultat'+(rows.length!==1?'s':'')+(rows.length>pageSize?' · '+(start+1)+' à '+Math.min(start+pageSize,rows.length):'')
        field('items').innerHTML=rows.length?rows.slice(start,start+pageSize).map(p=> {
          const consult=titles.includes(p), fail=restriction(p)
          const card='<div class="cat-result-top">'+icon(piece(p)?'inventory':'catalogue',34)+
            '<div><strong>'+e(p.name)+'</strong>'+sub([consult?p.id:custom(p)?'CDQ':p.id,p.sku||'Sans UGS',p.family].join(' · '))+'</div></div>'+
            (p.detail?'<div class="cat-desc">'+e(p.detail)+'</div>':'')+
            '<div class="cat-result-bottom">'+badge(consult?'Consultation':p.upcoming?'À venir':fail?(p.note?'À vérifier':'À préciser'):(p.version?'Confirmé':'Relevé'),consult?'accent':fail?'warn':p.version?'good':'accent')+
            (!consult&&office()?'<b class="amount">'+e(valuation(p))+'</b>':'')+'</div>'
          return '<button type="button" class="cat-result" data-act="catView" data-ref="'+e(p.id)+'">'+card+'</button>'
        }).join(''):empty('Aucun résultat pour ces critères.')
        field('pager').innerHTML=(start?button('Précédent','catPage',{dir:'-1'},'small','back'):'')+
          (start+pageSize<rows.length?button('Suivant','catPage',{dir:'1'},'small'):'')
      }
      for (const k of ['query','kind','family','state']) field(k)?.addEventListener(k==='query'?'input':'change',event=>{
        // La recherche est mémorisée dans filter. Une sélection de filtre ne
        // constitue pas une saisie de données et ne retarde pas la relève.
        delete event.target.dataset.teamEdit
        filter[k]=value(k)
        if (k==='kind') {filter.family='';field('family').value=''}
        if (k==='family' && field('kind')) {filter.kind='';field('kind').value=''}
        filter.page=0; refresh()
      })
      refresh()
    })
    return wrap(heading+onglets+box(fields+split('<strong role="status" id="cat-count"></strong>',
      row(button('Effacer','catReset',{},'small ghost','refresh')+
        (office()&&source.length?link(args.stock?'Nouvelle pièce':'Nouvelle fiche','newItem',scope,'small','add'):'')))+
      sub(visible.length?'Références en consultation. Les tarifs sont en attente de validation.':'Aucune référence autorisée chargée.'))+
      '<div id="cat-items" class="cat-results"></div><div class="row" id="cat-pager"></div>')
  }
  route('catalog','Pièces et services','catalogue',catalog)
  act('catReset',()=>{filter={};O.redraw()})
  act('catPage',el=>{filter.page+=Number(el.dataset.dir);O.redraw();field('count')?.scrollIntoView({block:'start'})})
  act('catView',el=>go('catalog',{...param(),ref:el.dataset.ref}))
  const skuKey = s => plain(s).normalize('NFC').toUpperCase().replace(/\s+/g,'')
  function checkSku(sku,except) {
    const key=skuKey(sku)
    check(key && key!=='SKU' && sku.length<=110 && /[\p{L}\p{N}]/u.test(key),'Précisez une UGS valide.')
    check(!items().some(p=>p.id!==except && skuKey(p.sku)===key) &&
      !arr('tariffs').some(t=>t.ref!==except && skuKey(t.sku)===key),
      'UGS déjà utilisée par une autre fiche. Ouvrez la fiche existante pour modifier son tarif.')
  }
  function checkDate(day) {
    check(/^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Date.parse(day)) &&
      new Date(day).toISOString().slice(0,10)===day,'Indiquez une date d’effet valide.')
  }
  const familiesOf = kind => [...new Set(source.filter(p=>p.id[0]===kind && !contract(p))
    .map(p=>p.family))].sort((a,b)=>a.localeCompare(b,'fr'))
  const unitsOf = (kind,family) => kind==='P' ? ['pcs'] :
    [...new Set(source.filter(p=>p.family===family&&p.unit).map(p=>p.unit))]
  const defaults={P:'Divers',S:'Autres services'}
  const newScope = p => p.stock ? {stock:'1'} : p.order ? {order:p.order,visit:p.visit,quote:p.quote} : {}
  const dirtyItem = () => document.querySelector?.('#cat-new[data-dirty],#cat-offer[data-dirty],#cat-reply[data-dirty]')
  const previousGuard=O.guard
  O.guard=()=>{
    if(previousGuard?.()===false) return false
    const form=dirtyItem()
    if(!form) return true
    if(!window.confirm('Quitter sans enregistrer cette fiche ?')) return false
    return true
  }
  window.addEventListener?.('beforeunload',event=>{
    if(dirtyItem()) {event.preventDefault();event.returnValue=''}
  })
  route('newItem','Nouvelle fiche','catalogue',args=>{
    if(!office()) return blocked()
    const scope=newScope(args)
    const kind=select('kind','Type',choose('P','Pièce')+(args.stock?'':choose('S','Service')))
    O.after(()=>{
      const form=field('new')
      const unitOptions=()=>{
        field('unit').innerHTML=unitsOf(value('kind'),value('family')).map(u=>choose(u,u)).join('')
        field('hint').textContent=value('kind')==='P' ?
          'Pour recevoir la pièce, ouvrez ensuite « Voir le stock ».' :
          value('family')==='Déplacements' ? 'Le choix « unité » correspond à un forfait de déplacement.' :
          'Les services ne créent aucun mouvement de stock.'
      }
      const familyOptions=()=>{
        const k=value('kind')
        field('family').innerHTML=familiesOf(k).map(f=>choose(f,f,defaults[k])).join('')
        unitOptions()
      }
      field('kind').onchange=familyOptions
      field('family').onchange=unitOptions
      form.oninput=event=>{
        form.dataset.dirty='1'
        if(event.target!==field('validated')) field('validated').checked=false
      }
      familyOptions()
    })
    return wrap('<div id="cat-new" class="stack">'+
      split(link('Retour au catalogue','catalog',scope,'small ghost','back'),badge('Bureau'))+
      grid(box(row(icon('catalogue',35)+h('Identification'))+
        grid(kind+select('family','Famille',''))+
        input('name','Désignation','','maxlength="160" autocomplete="off"')+
        input('sku','UGS unique','','maxlength="110" spellcheck="false" autocomplete="off"')+
        input('detail','Description courte (facultative)','','maxlength="500"')+
        sub('Le nom, le code et la description faciliteront la recherche sur le terrain.'))+
        box(row(icon('price',35)+h('Tarif général'))+
          grid(input('price','Prix unitaire en CAD','','inputmode="decimal" placeholder="0,000"')+
            select('unit','Unité',''))+
          input('from','Date d’effet',today(),'type="date"')+
          '<p id="cat-hint" class="muted cat-sub" role="status"></p>'+
          note('validated','J’ai vérifié l’UGS, l’unité, le prix et la date d’effet, y compris toute gratuité.')+
          button('Créer la fiche','catCreate',{},'','save')))+
      '</div>')
  })
  act('catCreate',async()=>{
    check(office() && O.current().name==='newItem','Création réservée au bureau.')
    const kind=value('kind'),family=value('family'),unit=value('unit'),from=value('from')
    const sku=value('sku'),name=value('name'),detail=value('detail')
    check((kind==='P'||(kind==='S'&&!param().stock)) && familiesOf(kind).includes(family) &&
      unitsOf(kind,family).includes(unit),'Vérifiez le type, la famille et l’unité.')
    check(name && name.length<=160 && detail.length<=500,'Indiquez la désignation de la fiche.')
    checkSku(sku)
    checkDate(from)
    const price=decimal(value('price'),999999,true)
    check(field('validated').checked,'Confirmez les renseignements avant de créer la fiche.')
    const scope=newScope(param()),form=field('new'),rev=db().revision
    if(!await confirmAsk('Créer '+name+' ?',sku+' · '+money(price)+' / '+unit+' dès le '+fmtDate(from)+
      '. La fiche sera visible dans le catalogue de l’équipe.')) return
    check(form.isConnected && office() && rev===db().revision,'Le dossier a changé. Vérifiez la fiche.')
    const id=uid(kind+'CDQ')
    add('customItems',{id,family,name,detail,sku,price,unit,from,...audit()})
    await save('Nouvelle fiche · '+sku)
    delete form.dataset.dirty
    filter={}
    toast('Fiche enregistrée.')
    go('catalog',{...scope,ref:id})
  })
  const countUnit = u => ['pcs','unité','chaque'].includes(u)
  const relevantHours = (p,t) => p.unit==='km' ? t.km :
    p.unit!=='h' ? null : (p.family==='Déplacements' ? t.travel : t.minutes-t.travel-(t.internal||0))/60
  const grouping = p => p.family==='Déplacements' ? (p.unit==='h'?'route':p.unit==='km'?'km':'forfait') :
    p.unit==='h' && ['Impartition','Main-d’œuvre'].includes(p.family)?'travail':''
  const isDraft = (o,q) => office() && q && ['asked','draft'].includes(q.status) && o.status!=='closed'
  const pickStock = (p,old) => select('source','Provenance',
    choose('','Hors stock',old)+places().map(l=>choose(l.id,l.name+' · '+stock(p.id,l.id)+' disponible(s)',old)).join(''))
  function itemDetails(p,{o,v,c,q,date,scope},args) {
    const history=arr('tariffs').filter(t=>t.ref===p.id && (!t.clientId || !c || t.clientId===c.id))
    const previous = q ? q.lines.find(l=>l.ref===p.id) : v && hasCharge(o,v,p)
    const fail=restriction(p)
    const panel=box(split(badge(p.family+' · '+(custom(p)?'CDQ':p.id)),link('Revenir aux résultats','catalog',scope,'small ghost','back'))+
      row(icon(piece(p)?'inventory':'catalogue',44)+h(p.name))+sub(p.detail)+
      split(sub(p.sku?'UGS '+p.sku:'UGS absente'),office()?'<strong class="amount">'+e(valuation(p))+'</strong>':badge(p.unit||'Unité à vérifier'))+
      (p.version?sub('Confirmé en CAD dès le '+fmtDate(p.from)+(p.custom?' pour ce client':'')):custom(p)?sub('Créée au bureau'):
        sub('Relevé Zoho · photo '+p.photos+(office()&&piece(p)?' · devise à confirmer':'')))+
      (fail?warn(fail):'')+
      (piece(p)?link('Voir le stock','inventory',{ref:p.id},'small','inventory'):''))
    let form=''
    if (v || q) {
      if (!(q ? isDraft(o,q) : editable(o,v))) form=box(sub('Cette intervention est en lecture seule.'))
      else if (previous) form=box(h('Ligne déjà présente')+sub('Le prix enregistré sur la ligne est conservé.')+
        listLine(previous)+row(input('qty','Quantité totale',previous.qty,'inputmode="decimal"')+
          button('Modifier la quantité','catSet',{id:previous.id},'','save')+
          button('Retirer','catRemove',{id:previous.id},'danger','delete')))
      else if (!fail) {
        const expected = v && relevantHours(p,O.totals(o.id,v.id))
        const suggest = expected>0 ? button('Reprendre '+fmt(+expected.toFixed(3))+' '+p.unit+' réels','catActual',{},'small','time'):''
        form=box(h(q?'Ajouter à la soumission':'Ajouter à la visite')+
          input('qty','Quantité en '+p.unit,countUnit(p.unit)?1:'','inputmode="decimal" placeholder="0"')+suggest+
          (suggest?sub('Total de la visite. Vérifiez la répartition entre les différents taux.'):'')+
          (piece(p)&&!q?pickStock(p,''):'')+
          (p.family==='Déplacements'?sub('Le kilométrage est compté une seule fois par trajet et par véhicule.'):'')+
          button(q?'Ajouter au devis':'Ajouter au bon','catAdd',{},'','add'))
      }
    } else if (!args.stock && !fail) {
      const list=orders().filter(b=>b.status==='open' && allowed(p,O.client(b.clientId)))
        .flatMap(b=>visits(b).filter(x=>editable(b,x)).map(x=>[x,b]))
      form=list.length?box(h('Utiliser sur un bon')+
        select('pick','Visite',choose('','Sélectionner une visite')+list.map(([x,b])=>choose(x.id,b.number+' · '+O.client(b.clientId).name+' · '+visitTag(x))).join(''))+
        button('Saisir la quantité','catPick',{},'','bon')):box(sub('Aucune visite modifiable pour ce produit.')+link('Voir les bons','orders',{},'small','bon'))
    }
    const admin = office()?box('<details><summary>Tarifs et historique · '+history.length+'</summary><div class="stack">'+
      sub('Les changements ne modifient ni les bons ni les soumissions déjà enregistrés.')+
      history.slice().reverse().map(t=>'<div class="cat-line"><b>'+e(fmtDate(t.from)+' · '+money(t.price)+' / '+t.unit)+'</b>'+
      sub((t.clientId?O.client(t.clientId)?.name:'Tarif général')+' · '+t.sku+' · '+t.reason)+'</div>').join('')+
      sub('Source · '+refItem(p.id).name+' · '+(refItem(p.id).sku||'UGS absente')+' · '+rate(refItem(p.id)))+
      input('name','Désignation',p.name,'maxlength="160"')+
      input('sku','UGS exacte',p.sku,'maxlength="110"')+
      grid(input('price','Prix en CAD',p.price,'inputmode="decimal"')+
        select('unit','Unité',choose('','Préciser')+(piece(p)?['pcs']:['unité','chaque','h','km','pcs']).map(u=>choose(u,u,p.unit)).join('')))+
      input('from','Date d’effet',date,'type="date"')+
      select('account','Portée',choose('','Tarif général'+(contract(p)?' · '+contract(p):''))+
        arr('clients').filter(a=>allowed(p,a)).map(a=>choose(a.id,a.name+' · '+(a.site||''),c?.id)).join(''))+
      input('reason','Référence de l’entente ou motif','','maxlength="220"')+
      note('validated','J’ai vérifié la référence, les unités, le montant et la date d’effet, y compris toute gratuité.')+
      button('Enregistrer le tarif','catRate',{},'','save')+'</div></details>'):''
    return grid('<div class="stack">'+panel+admin+'</div>'+form)
  }
  act('catPick',()=>{
    const v=O.visit(value('pick'))
    check(v && editable(O.order(v.orderId),v),'Sélectionnez une visite.')
    go('catalog',{order:v.orderId,visit:v.id,ref:param().ref})
  })
  act('catRate',async()=>{
    const p=refItem(param().ref)
    check(office()&&p,'Accès réservé au bureau.')
    const from=value('from'),reason=value('reason'),name=value('name'),sku=value('sku'),unit=value('unit'),clientId=value('account')
    const price=decimal(value('price'),999999,true)
    check(name&&sku&&sku.toUpperCase()!=='SKU'&&unit&&from&&reason&&field('validated').checked,'Complétez et confirmez les données du tarif.')
    check(!clientId || (O.client(clientId) && allowed(p,O.client(clientId))),'Entente incompatible avec le site.')
    check(!p.unit || p.unit===unit,'La modification d’une unité déjà définie exige une référence distincte.')
    checkDate(from)
    check(!custom(p) || from>=p.from,'Le tarif ne peut précéder la date d’effet de la fiche.')
    checkSku(sku,p.id)
    if (!await confirmAsk('Confirmer ce tarif de '+money(price)+' ?','Date d’effet du '+fmtDate(from)+'. Les anciennes lignes seront conservées.')) return
    add('tariffs',{id:uid('tar'),ref:p.id,name,sku,unit,price,from,clientId,reason,...audit()})
    await save('Tarif confirmé · '+p.id)
    toast('Tarif enregistré.')
    O.redraw()
  })
  act('catActual',()=>{
    const {v,o,c,date}=ctx(param())
    check(editable(o,v),'Visite verrouillée.')
    const qty=relevantHours(priceFor(param().ref,c,date),O.totals(o.id,v.id))
    check(qty>0,'Aucune quantité réelle enregistrée.')
    field('qty').value=fmt(+qty.toFixed(3))
  })
  function lineEditor() {
    const p=param()
    const {o,c,q,v,date}=ctx(p)
    check(o && (p.quote ? isDraft(o,q) : editable(o,v)),'La visite ou la soumission ne peut plus être modifiée.')
    const card=priceFor(p.ref,c,date)
    check(allowed(card,c),'Entente incompatible avec cette compagnie.')
    const lines=q?q.lines:db().lines
    const line=lines.find(l=>l.ref===card.id && (q || (l.orderId===o.id && l.visitId===v.id)))
    const done=()=>q?go('quotes',{order:o.id,quote:q.id}):go('lines',{order:o.id,visit:v.id})
    return {o,c,q,v,date,card,lines,line,done}
  }
  function moveStock(ref,qty,from,to,reason,lineId='') {
    check(qty>0 && Number.isInteger(qty) && (from || to) && from!==to,'Vérifiez les emplacements et la quantité.')
    check(!from || stock(ref,from)>=qty,'Stock insuffisant à cet emplacement.')
    add('stock',{id:uid('mov'),ref,qty,from,to,reason,lineId,...audit()})
  }
  function verifyCoverage(o,v,card,qty,editing) {
    const group=grouping(card)
    if (!group) return
    const others=orderLines(o,v).filter(l=>l.id!==editing).map(l=>({...l,group:grouping(refItem(l.ref))}))
    check(!others.some(l=>l.group==='forfait'&&['route','km'].includes(group) || group==='forfait'&&['route','km'].includes(l.group)),
      'Le transport est déjà couvert sur cette visite. Retirez la ligne incompatible.')
    const used=others.filter(l=>l.group===group).reduce((n,l)=>n+milli(l.qty),0)
    const actual=relevantHours(card,O.totals(o.id,v.id))
    if (group==='forfait') check(qty===1,'Un seul forfait par visite.')
    else check(used+milli(qty)<=milli(actual),'Saisissez d’abord les heures ou trajets réels. Le cumul dépasse le temps ou les kilomètres disponibles.')
  }
  act('catAdd',async()=>{
    const {o,q,v,date,card,lines,line,done}=lineEditor()
    check(!line,'Déjà ajouté. Modifiez la quantité existante.')
    check(!restriction(card),'La fiche doit être confirmée au bureau.')
    const qty=decimal(value('qty'),99999,false,countUnit(card.unit))
    const source=!q && piece(card) ? value('source') : ''
    check(!source||places().some(l=>l.id===source),'Emplacement indisponible.')
    if (!q) verifyCoverage(o,v,card,qty)
    const next = {id:uid('ln'),orderId:o.id,clientId:o.clientId,visitId:v?.id||'',ref:card.id,
      name:card.name,detail:card.detail,ugs:card.sku,qty,unit:card.unit,price:card.price,date,
      version:card.version||'',stock:source,...audit()}
    if(source) moveStock(card.id,qty,source,'',o.number,next.id)
    lines.push(next)
    if(q) q.status='draft'
    await save('Ajout '+card.id+' · '+o.number)
    done()
  })
  for (const remove of [true,false]) act(remove?'catRemove':'catSet',async el=>{
    const {o,line,q,v,lines,done}=lineEditor()
    check(line && line.id===el.dataset.id,'Ligne introuvable ou déjà retirée.')
    const qty=remove?0:decimal(value('qty'),99999,false,countUnit(line.unit))
    if(remove && !await confirmAsk('Retirer cette ligne ?',line.name)) return
    if (!q && !remove) verifyCoverage(o,v,refItem(line.ref),qty,line.id)
    const delta=qty-line.qty
    if(line.stock && delta) moveStock(line.ref,Math.abs(delta),delta>0?line.stock:'',delta<0?line.stock:'',o.number,line.id)
    if(remove) lines.splice(lines.indexOf(line),1)
    else line.qty=qty
    if(q) q.status='draft'
    await save((remove?'Retrait ':'Quantité ')+line.ref+' · '+o.number)
    done()
  })
  route('lines','Pièces et services','catalogue',p=>{
    if(!p.order) return chooseOrder('lines',orders())
    const {o,c,v}=ctx(p)
    if(!o || (p.visit&&!v)) return blocked()
    if(o.kind==='calibration') return box(h('Étalonnage au forfait')+
      sub('Pour ajouter une pièce ou du temps de réparation, ouvre un appel de service distinct.')+
      visitLink(o,v)+(o.status==='open'?link('Nouvel appel de service','newOrder',{sourceOrderId:o.id,sourceVisitId:v?.id},'','add'):''))
    const list=v?[v]:visits(o)
    const contents=list.map(x=>{
      const lines=orderLines(o,x)
      const canEdit=editable(o,x)
      const scope={order:o.id,visit:x.id}
      return box(split(h(visitTag(x)),badge(canEdit?'Modifiable':'Verrouillée'))+
        (lines.map(l=>listLine(l,canEdit?link('Modifier','catalog',{...scope,ref:l.ref},'small','rename'):'')).join('') ||
          empty('Aucune ligne pour cette visite.'))+
        (canEdit?link('Ajouter une pièce ou un service','catalog',scope,'','add'):'')+
        row(link('Heures','time',scope,'small','time')+link('Trajets','trips',scope,'small','move')))
    }).join('')
    return wrap(split(h(c.name),visitLink(o,v))+
      row((v?link('Toutes les visites','lines',{order:o.id},'small','list'):'')+
        link('Soumissions','quotes',{order:o.id},'small','opportunities')+
        (office()?link('Facturation','invoices',{order:o.id},'small','invoices'):''))+
      (contents?'<div class="grid2">'+contents+'</div>':empty('Planifiez une visite depuis le bon pour ajouter des lignes.')))
  })

  route('inventory','Pièces et services','inventory',p=>{
    if(!p.ref){
      const known=[...new Set(arr('stock').map(m=>m.ref))].map(id=>refItem(id)).filter(Boolean)
      return wrap('<div class="tabs">'+link('Catalogue','catalog',{},'small','catalogue')+link('Stock','inventory',{},'small primary','inventory')+'</div>'+box(h('Stock par emplacement')+sub('Seules les pièces avec mouvements sont affichées. Les quantités du relevé de prix ne sont pas des stocks.')+
        row(link('Rechercher une pièce','catalog',{stock:'1'},'','search')+
          (office()?link('Nouvelle pièce','newItem',{stock:'1'},'','add'):'')))+
        (known.length?'<div class="grid2">'+known.map(i=>box(split(h(i.name),badge(publicRef(i)))+
          places().map(l=>split(sub(l.name),'<b>'+stock(i.id,l.id)+'</b>')).join('')+
          link('Mouvements','inventory',{ref:i.id},'small','history'))).join('')+'</div>':empty('Aucun mouvement enregistré.')))
    }
    const item=refItem(p.ref)
    if (!item || !piece(item)) return blocked()
    const locations=places(), card=priceFor(item.id,null,today())
    const choices=locations.map(l=>choose(l.id,l.name)).join('')
    const reason = restriction(card)
    const head=box(split(h(card.name),badge(custom(card)?'CDQ':card.id))+sub([card.sku,card.detail].filter(Boolean).join(' · '))+
      locations.map(l=>split(sub(l.name),'<b>'+stock(card.id,l.id)+' pcs</b>')).join('')+
      row(link('Stock','inventory',{},'small','inventory')+link('Fiche complète','catalog',{ref:card.id},'small','catalogue')))
    const editor=reason?warn(reason):office()?box(h('Enregistrer un mouvement')+
      grid(select('from','Départ',choose('','Entrée externe')+choices)+select('to','Destination',choices+choose('','Sortie externe')))+
      input('qty','Quantité',1,'inputmode="numeric"')+input('reason','Motif ou référence','','maxlength="160"')+
      button('Confirmer le mouvement','catStock',{},'','move')):''
    const journal=arr('stock').filter(m=>m.ref===item.id).reverse().map(m=>
      '<div class="cat-line">'+split('<strong>'+e(place(m.from)+' → '+place(m.to))+'</strong>',badge(m.qty+' pcs'))+
      sub([new Date(m.at).toLocaleString('fr-CA'),byId('users',m.by)?.name,m.reason].join(' · '))+'</div>').join('')
    return wrap(grid('<div class="stack">'+head+editor+'</div>'+box(h('Historique')+(journal||empty('Aucun mouvement enregistré.')))))
  })
  act('catStock',async()=>{
    const p=refItem(param().ref), reason=value('reason')
    check(office()&&p&&piece(p)&&!restriction(priceFor(p.id,null,today())),'Vérification du bureau nécessaire.')
    const from=value('from'),to=value('to')
    check(reason && [from,to].every(id=>!id||places().some(v=>v.id===id)),'Précisez le motif et les emplacements.')
    const qty=decimal(value('qty'),99999,false,true)
    check(from!==to,'Sélectionnez des emplacements différents.')
    if(!await confirmAsk('Confirmer le mouvement de '+qty+' pcs ?',place(from)+' → '+place(to))) return
    moveStock(p.id,qty,from,to,reason)
    await save('Mouvement · '+p.id)
    toast('Mouvement enregistré.')
    O.redraw()
  })

  // Une demande est indépendante du parc et des bons. Aucun tarif n'est
  // inclus dans la demande ni dans les données accessibles sur le terrain.
  const specFields={
    contact:'Personne à joindre',email:'Courriel',phone:'Téléphone',type:'Type de balance',usage:'Utilisation',
    load:'Produits à peser',dimensions:'Plateau · longueur × largeur et unité',capacity:'Capacité maximale et unité',
    division:'Division · plus petit pas affiché, par exemple 0,5 kg',environment:'Espace, humidité, lavage',
    legal:'Usage légal pour le commerce',options:'Accessoires, livraison, installation et étalonnage',wanted:'Date souhaitée',notes:'Précisions pour le Bureau'
  }
  const requestRows=()=>arr('equipmentRequests').filter(x=>(office()||x.by===who().id)&&O.client(x.clientId))
  function requestList(){
    const list=requestRows().slice().reverse()
    return box(split(h('Balances neuves'),link('Nouvelle demande','quotes',{equipment:'new'},'','add'))+
      list.map(x=>row(link(O.client(x.clientId).name+' · '+x.qty+' × '+(x.spec.type||'Balance neuve'),'quotes',
        {equipment:x.id},'small','price')+badge(x.response?'Réponse du Bureau':'Demandée')+sub(fmtDate(x.date)))).join(''))
  }
  function requestForm(p){
    if(p.equipment!=='new'){
      const r=requestRows().find(x=>x.id===p.equipment)
      if(!r)return blocked()
      const client=O.effectiveContact(O.client(r.clientId))
      return wrap(link('Soumissions','quotes',{},'small','back')+grid(box(h(client.name+' · '+r.qty+' balance(s)')+
        sub([client.site,client.address].filter(Boolean).join(' · '))+
        Object.entries(specFields).map(([k,label])=>split('<b>'+e(label)+'</b>',sub(r.spec[k]||'À déterminer'))).join('')+
        (r.file&&O.validFile(r.file)?'<img style="max-width:100%" alt="Photo de la demande" src="'+e(r.file.data)+'">':'')+
        (r.response?box(h('Réponse du Bureau')+sub(r.response)):''))+
        (office()?box(h('Proposition du Bureau')+input('reply','Précisions ou réponse au technicien',r.response||'','maxlength="1000"')+
          button('Transmettre la réponse','equipReply',{id:r.id},'small','send')+offerForm(r)):'')))
    }
    const job=O.order(p.order)
    if(p.order&&(!job||!O.canSee(job.id)))return blocked()
    const key=job?.clientId||p.client
    const c=O.effectiveContact(O.client(key))
    if(!c){
      O.after(()=>{
        const q=field('searchSite')
        q.oninput=()=>{for(const a of field('sites').querySelectorAll('a'))a.hidden=!fold(a.textContent).includes(fold(q.value))}
      })
      return wrap(box(h('Balance neuve · choisir un établissement')+input('searchSite','Nom, site ou adresse','','type="search"')+
        '<div id="cat-sites">'+arr('clients').map(O.effectiveContact).map(x=>link([x.name,x.site,x.address].filter(Boolean).join(' · '),
          'quotes',{equipment:'new',client:x.id},'cat-nav','users')).join('')+'</div>')+link('Retour','quotes',{},'small','back'))
    }
    return wrap(link('Soumissions','quotes',{},'small','back')+box(h('Balance neuve · '+c.name)+sub([c.site,c.address].filter(Boolean).join(' · '))+
      sub('Une caractéristique inconnue peut rester à déterminer. Cette demande ne crée aucune balance.')+
      grid(input('qty','Quantité','1','type="number" min="1" max="9999" step="1"')+
        Object.entries(specFields).map(([k,label])=>input('rq-'+k,label,['contact','email','phone'].includes(k)?c[k]||'':'',
          'maxlength="500" placeholder="À déterminer"'+(k==='email'?' type="email"':''))).join(''))+
      '<label class="field">Photo facultative<input type="file" accept="image/jpeg,image/png" id="cat-photo"></label>'+
      button('Transmettre à Samuel','equipAsk',{client:c.id},'','send')))
  }
  act('equipAsk',async el=>{
    const c=O.client(el.dataset.client),qty=Number(value('qty')),actor=who().id
    check(c&&Number.isInteger(qty)&&qty>=1&&qty<=9999&&field('rq-email').reportValidity(),'Vérifie la quantité et le courriel.')
    const spec=Object.fromEntries(Object.keys(specFields).map(k=>[k,value('rq-'+k)]))
    const f=field('photo').files?.[0]
    const r={id:uid('need'),clientId:c.id,qty,spec,date:today(),...audit()}
    if(f){r.file=await O.readFile(f,'','');check(r.file.type==='image/jpeg','Choisis une photo.')}
    if(!el.isConnected||actor!==who().id||O.client(c.id)!==c)return
    if(r.file)check(O.sync.localFits({...db(),equipmentRequests:[...arr('equipmentRequests'),r]}),
      'Espace insuffisant pour cette photo. Conserve les détails et réduis la photo.')
    check(!requestRows().some(x=>x.clientId===c.id&&x.by===actor&&x.date===r.date&&x.qty===qty&&
      !x.response&&Object.keys(spec).every(k=>x.spec[k]===spec[k])),'Une demande identique est déjà ouverte aujourd’hui.')
    if(r.file)check(arr('equipmentRequests').filter(x=>x.by===actor).reduce((n,x)=>n+(x.file?.size||0),r.file.size)<=3*1024*1024,'Photos de demandes trop volumineuses. Réduis la photo.')
    add('equipmentRequests',r)
    notify(c.name+' · Demande de balance neuve','quotes',{equipment:r.id},[])
    await save('Demande de balance neuve · '+c.name)
    go('quotes',{equipment:r.id})
  })
  act('equipReply',async el=>{
    const row=requestRows().find(r=>r.id===el.dataset.id),reply=value('reply')
    check(office()&&row&&reply&&reply!==row.response,'Vérifie la réponse à transmettre.')
    check(!field('offer')?.dataset.dirty,'Enregistre le brouillon avant de répondre au technicien.')
    row.response=reply
    notify('Réponse du Bureau · Balance neuve','quotes',{equipment:row.id},[row.by])
    await save('Réponse · Balance neuve')
    O.redraw()
  })
  const myOffer=r=>arr('equipmentOffers').find(o=>o.by===who().id&&o.requestId===r.id)
  const offerFields=()=>Array.from({length:10},(_,i)=>value('offer'+i))
  function offerForm(r){
    const draft=myOffer(r), client=O.effectiveContact(O.client(r.clientId))
    const specs=draft?.fields||['','','','',r.spec.dimensions,r.spec.capacity,r.spec.division]
    const initial=draft?.recipient??(r.spec.email||client.email||'')
    O.after(()=>{
      const form=field('offer'),reply=field('reply')
      const compare=()=>{
        const diffs=[]
        for(const [n,key,title] of [[4,'dimensions','Plateau'],[5,'capacity','Capacité'],[6,'division','Division']]){
          const wanted=plain(r.spec[key]),offered=value('offer'+n)
          if(wanted&&fold(wanted)!==fold('À déterminer')&&fold(wanted)!==fold(offered))
            diffs.push(title+' demandé · '+wanted+' → '+(offered||'non précisé'))
        }
        if((r.spec.email||client.email||'')!==value('recipient'))diffs.push('Vérifie le nouveau destinataire.')
        field('diff').textContent=diffs.length?'Écarts à vérifier · '+diffs.join(' / '):''
      }
      compare()
      form.addEventListener('input',()=>{form.dataset.dirty='1';compare()})
      reply.addEventListener('input',()=>{reply.dataset.dirty='1'})
    })
    return '<details id="cat-offer" data-author="'+e(who().id)+'" data-revision="'+(draft?.revision||0)+'"><summary>Aperçu de la soumission PDF</summary><div class="stack">'+
      sub('Brouillon réservé au Bureau. Les tarifs restent à valider avant tout envoi.')+
      input('recipient','Courriel du client',initial,'type="email" maxlength="254"')+
      grid(['Numéro','Valide jusqu’au','Marque','Modèle','Plateau','Capacité','Division','Garantie','Livraison','Conditions'].map((s,i)=>
        input('offer'+i,s,specs[i]||'','maxlength="180"')).join(''))+
      '<div id="cat-diff" role="status"></div>'+
      '<label class="field">Description | quantité | prix unitaire en CAD<textarea id="cat-products" rows="5" maxlength="3000" placeholder="Balance | 1 | 2400,00">'+e(draft?.products||'')+'</textarea></label>'+
      grid(input('tps','TPS applicable (%)',draft?.tps||'','inputmode="decimal" maxlength="12"')+input('tvq','TVQ applicable (%)',draft?.tvq||'','inputmode="decimal" maxlength="12"'))+
      row(button('Enregistrer le brouillon','offerSave',{id:r.id},'small','save')+
      button('Générer l’aperçu PDF','offerPreview',{id:r.id},'small','pdf'))+
      '<div id="cat-saved" role="status">'+(draft?'Brouillon enregistré · version '+draft.revision:'')+'</div></div></details>'
  }
  function offerContext(el){
    const r=requestRows().find(x=>x.id===el.dataset.id), form=field('offer')
    check(office()&&r&&el.isConnected&&form?.contains(el)&&form.dataset.author===who().id&&
      Number(form.dataset.revision)===(myOffer(r)?.revision||0),'Le brouillon a changé. Rouvre la demande avant de continuer.')
    check(field('recipient').reportValidity()&&(!value('recipient')||/^[^\s,;<>@]+@[^\s,;<>@]+\.[^\s,;<>@]+$/u.test(value('recipient'))),'Vérifie le courriel du client.')
    return r
  }
  act('offerSave',async el=>{
    const r=offerContext(el), prior=myOffer(r), form=field('offer')
    const draft={id:prior?.id||uid('offer'),requestId:r.id,clientId:r.clientId,...audit(),
      revision:(prior?.revision||0)+1,fields:offerFields(),products:value('products'),
      tps:value('tps'),tvq:value('tvq'),recipient:value('recipient')}
    for(const v of [draft.tps,draft.tvq])if(v)decimal(v,100,true)
    const rows=arr('equipmentOffers').filter(x=>x.id!==draft.id).concat(draft)
    O.sync.validate({...db(),equipmentOffers:rows})
    db().equipmentOffers=rows
    await save('Brouillon de soumission · Balance neuve')
    if(!form.isConnected||who().id!==draft.by)return
    form.dataset.revision=String(draft.revision)
    const inSync=JSON.stringify(draft.fields)===JSON.stringify(offerFields())&&
      ['products','tps','tvq','recipient'].every(k=>draft[k]===value(k))
    if(inSync){
      delete form.dataset.dirty
      for(const node of form.querySelectorAll('[data-team-edit]'))delete node.dataset.teamEdit
    }
    field('saved').textContent='Brouillon enregistré · version '+draft.revision+(inSync?'':' · changements à enregistrer')
  })
  act('offerPreview',async el=>{
    const r=offerContext(el),recipient=value('recipient')
    check(office()&&r&&value('offer0')&&value('offer1')&&value('offer2')&&value('offer3'),'Vérifie le numéro, la validité, la marque et le modèle.')
    const client=O.effectiveContact(O.client(r.clientId)), actor=who().id
    const specs=offerFields()
    const lines=value('products').split(/\r?\n/).map(line=>{
      const parts=line.split('|').map(x=>x.trim())
      check(parts.length===3&&parts[0]&&parts[0].length<=190,'Vérifie chaque ligne de la soumission.')
      const qty=decimal(parts[1]), price=decimal(parts[2],999999,true)
      return {description:parts[0],qty,price,amount:cents(price,qty)}
    })
    check(lines.length<=60,'Limite de 60 lignes par soumission.')
    const subtotal=lines.reduce((n,l)=>n+l.amount,0)
    const tax=k=>Number((BigInt(subtotal)*BigInt(milli(decimal(value(k),100,true)))+50000n)/100000n)
    const tps=tax('tps'),tvq=tax('tvq')
    const amt=n=>(n/100).toFixed(2).replace('.',',')+' $'
    const [numero,validite,marque,modele,dimensions,capacite,division,garantie,livraison,conditions]=specs
    const host=typeof view==='undefined'?window:view
    const lib=await host.cdqPreparePdfLibV2684()
    // Aperçu interne uniquement. Les modèles de rapports CDQ demeurent indépendants.
    const getAsset=async(name,expected)=>{
      const url=new URL('./cdq-one/'+name,host.document.baseURI)
      const res=await host.fetch(url,{credentials:'omit',redirect:'error'})
      check(res.ok,'Modèle de soumission indisponible.')
      const data=await res.arrayBuffer()
      const hash=await host.crypto.subtle.digest('SHA-256',data)
      check(Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')===expected,
        'Gabarit de soumission incompatible. Vérifie la mise à jour.')
      return data
    }
    const layout=JSON.parse(new TextDecoder().decode(await getAsset('soumission-neuve.json',
      '4e89505467db891651e9040659d0b0331f747479006091e873f32ee21f246184')))
    const {width,height}=layout.page
    check(layout.schema==='cdq-soumission-neuve-v1'&&width===612&&height===792&&Object.keys(layout.fields).length===50,
      'Gabarit de soumission incorrect.')
    const out=await lib.PDFDocument.create(),font=await out.embedFont(lib.StandardFonts.Helvetica)
    const bg=await out.embedPng(await getAsset(layout.background.name,layout.background.sha256))
    check(bg.width===width*layout.background.dpi/72&&bg.height===height*layout.background.dpi/72,
      'Dimensions du fond de soumission incorrectes.')
    const max=Math.ceil(lines.length/6)
    for(let p=0;p<max;p++){
      const page=out.addPage([width,height])
      page.drawImage(bg,{x:0,y:0,width,height})
      const values={numero,date:today(),validite,client:client.name,adresse:client.address,contact:r.spec.contact,
        telephone:r.spec.phone,courriel:recipient,type:r.spec.type,marque,modele,dimensions,capacite,division,
        commerce:r.spec.legal,garantie,livraison,conditions,representant:who().name}
      if(p===max-1)Object.assign(values,{sous_total:amt(subtotal),tps:amt(tps),tvq:amt(tvq),total:amt(subtotal+tps+tvq)})
      lines.slice(p*6,p*6+6).forEach((l,i)=>{
        for(const [k,x] of Object.entries({description:l.description,quantite:fmt(l.qty),prix:l.price.toFixed(3).replace(/(\.\d\d)0$/,'$1').replace('.',','),montant:amt(l.amount)}))values[k+'_'+(i+1)]=x
      })
      for(const [key,v] of Object.entries(values)){
        const {box:[left,top,right,bottom],align,multiline}=layout.fields[key]
        const text=String(v||'').replace(/[\u202f\u00a0]/g,' ')
        const rows=multiline?text.split(/\r\n?|\n/):[text.replace(/[\r\n]+/g,' ')]
        const longest=rows.reduce((n,s)=>Math.max(n,font.widthOfTextAtSize(s,100)),1)
        const size=Math.floor(10*Math.min(10,(right-left-8)*100/longest,(bottom-top-2)/(1.25*rows.length)))/10
        check(size>=6,'Texte trop long pour le champ « '+key+' ». Raccourcis-le avant de créer le PDF.')
        const baseline=multiline?top+1+size*1.11:(top+bottom+font.heightAtSize(size,{descender:false}))/2
        rows.forEach((row,i)=>{
          const w=font.widthOfTextAtSize(row,size)
          const x=align==='right'?right-w-1:align==='left'?left+1:(left+right-w)/2
          page.drawText(row,{x,y:height-baseline-i*size*1.25,size,font})
        })
      }
      const badge='APERÇU INTERNE  '+(p+1)+' / '+max
      page.drawRectangle({x:17,y:4,width:font.widthOfTextAtSize(badge,9)+6,height:13,color:lib.rgb(1,1,1)})
      page.drawText(badge,{x:20,y:8,size:9,font,color:lib.rgb(.65,.07,.04)})
    }
    const pdf=await out.save()
    if(office()&&el.isConnected&&actor===who().id)await O.download('Apercu-'+numero+'.pdf',new Blob([pdf],{type:'application/pdf'}))
  })

  const quoteLabel = {asked:'Demandée',draft:'En préparation',accepted:'Acceptée',declined:'Refusée'}
  route('quotes','Soumissions','opportunities',p=>{
    if(p.equipment)return requestForm(p)
    const {o,c,q}=ctx(p)
    if (!p.order) {
      const visible=orders()
      const list=visible.flatMap(b=>orderQuotes(b).map(t=>({...t,b}))).reverse()
      return wrap(requestList()+grid(box(h('Suivi des demandes')+(list.map(t=>'<div class="cat-line">'+split(
        link(t.b.number+' · '+t.title,'quotes',{order:t.b.id,quote:t.id},'small','opportunities'),badge(quoteLabel[t.status]))+
        sub(O.client(t.b.clientId)?.name+' · '+fmtDate(t.date))+'</div>').join('')||empty('Aucune demande.')))+
        chooseOrder('quotes',visible.filter(b=>b.status!=='closed'))))
    }
    if(!o||(p.quote&&!q)) return blocked()
    const scope={order:o.id}
    const edit = q && isDraft(o,q)
    const nav=split(h(c.name),visitLink(o))
    const tabs=orderQuotes(o).slice().reverse().map(t=>
      link(t.title+' · '+quoteLabel[t.status],'quotes',{order:o.id,quote:t.id},t.id===q?.id?'small primary':'small','opportunities')).join('')
    if(!q) return wrap(nav+grid(box(h('Soumissions du bon')+(tabs||empty('Aucune demande pour ce bon.')))+
      (o.status==='closed'?'':box(h('Nouvelle demande')+link('Balance neuve','quotes',{order:o.id,equipment:'new'},'small','add')+input('title','Objet de la demande','','maxlength="130"')+
      input('message','Précisions','','maxlength="500"')+button('Créer la demande','catAsk',{},'','send')))))
    const show=office() || q.status==='accepted'
    const lines=show && q.lines.map(l=>listLine(l,edit?link('Modifier','catalog',{...p,ref:l.ref},'small','rename'):'')).join('')
    return wrap(nav+row(tabs+link('Toutes les demandes','quotes',scope,'small','list'))+
      grid(box(split(h(q.title),badge(quoteLabel[q.status]))+sub(fmtDate(q.date)+' · '+q.message)+
        (lines||empty(show?'Aucune ligne.':'En attente du bureau.'))+
        (edit?link('Chiffrer une ligne','catalog',p,'','catalogue'):'')+
        (office()?split('<b>Estimation avant taxes</b>','<b class="amount">'+e(due(total(q.lines)))+'</b>'):'')+
        sub('Une estimation ne déclenche ni mouvement de stock ni facturation.'))+
        (edit?box(h('Réponse du client')+sub('Consignez seulement une décision déjà reçue. Aucun envoi externe.')+
          input('decision','Référence ou motif','','maxlength="180"')+
          note('validated','J’ai confirmé les montants en CAD, les conditions et les dates d’effet.')+
          row((q.lines.length?button('Acceptée','catDecision',{state:'accepted'},'','save'):'')+
            button('Refusée','catDecision',{state:'declined'},'','cancel'))):
          box(h('Suivi')+sub(q.decision||quoteLabel[q.status])+
            link('Pièces et services réels','lines',scope,'small','list')))))
  })
  act('catAsk',async()=>{
    const {o}=ctx(param()),title=value('title')
    check(o&&o.status!=='closed'&&title,'Indiquez un objet sur un bon actif.')
    check(!orderQuotes(o).some(q=>['asked','draft'].includes(q.status)&&fold(q.title)===fold(title)),'Une demande portant ce nom est déjà ouverte.')
    const q={id:uid('sq'),orderId:o.id,clientId:o.clientId,title,message:value('message'),status:'asked',date:today(),lines:[],...audit()}
    add('quotes',q)
    const dest={order:o.id,quote:q.id}
    notify(o.number+' · Soumission demandée · '+title,'quotes',dest,[])
    await save('Demande de soumission · '+o.number)
    go('quotes',dest)
  })
  act('catDecision',async el=>{
    const {o,q,c}=ctx(param()),decision=value('decision'),status=el.dataset.state
    check(o&&isDraft(o,q)&&decision&&['accepted','declined'].includes(status),'Précisez la référence ou le motif de la décision.')
    if(status==='accepted') check(q.lines.length && field('validated').checked && q.clientId===c.id &&
      q.lines.every(l=>allowed(refItem(l.ref),c)),'Validez les lignes, la devise et l’entente applicable.')
    if(!await confirmAsk('Confirmer la décision du client ?',quoteLabel[status]+' · '+q.title)) return
    Object.assign(q,{decision,status,recorded:audit()})
    const recipients=[...new Set([q.by,...recipient(o)])]
    notify(o.number+' · Soumission '+quoteLabel[status].toLowerCase(),'quotes',{order:o.id,quote:q.id},recipients)
    await save('Décision sur la soumission · '+o.number)
    O.redraw()
  })

  // Les compléments commerciaux restent hors du rapport signé et n’écrasent
  // jamais les heures réelles, les tarifs d’origine ou les quantités facturées.
  const extras = o => arr('billingLines').filter(l=>l.orderId===o.id)
  const originalRows = o => orderLines(o).concat(extras(o))
  const billable = o => originalRows(o).map(l=>{
    const adjustment=(o.adjustments||[]).slice().reverse().find(a=>a.lineId===l.id)
    if (!adjustment || adjustment.originalQty!==l.qty || adjustment.originalPrice!==l.price) return l
    return {...l,price:adjustment.price,qty:adjustment.qty,adjustment}
  })
  const sourceRows = (o,v) => billable(o).filter(l=>l.visitId===v.id)
  // Reprendre les quantités préparées, jamais les sommes encaissées. Les identifiants
  // et les montants d’origine doivent concorder avant d’afficher un solde chiffré.
  function balance(o,contract,sent){
    const previous=sent.flatMap(i=>i.lines)
    const projected=O.calibrations?.supplement?.(o,contract,previous)
    const lines=billable(o)
    if(projected)lines.push(projected)
    const index=new Map(lines.map(l=>[l.id,l]))
    const used=new Map()
    let mismatch=index.size!==lines.length||sent.some(i=>i.clientId&&i.clientId!==o.clientId)
    for(const p of previous){
      const line=index.get(p.id)
      if(!line||line.projected&&p.ref!==line.ref||
        ['ref','visitId','unit','price'].some(k=>p[k]!=null&&p[k]!==line[k])){
        mismatch=true
        continue
      }
      const prior=used.get(p.id)||{qty:0,amount:0}
      prior.qty+=milli(p.qty)
      prior.amount+=p.amount
      used.set(p.id,prior)
    }
    const rows=lines.map(l=>{
      const prior=used.get(l.id),qty=(prior?.qty||0)/1000
      if(prior&&(!Number.isFinite(l.price)||prior.amount!==cents(l.price,qty)))mismatch=true
      return {...l,used:qty,left:portion(l.qty,qty)}
    })
    return {rows,mismatch,projected:!!projected}
  }
  const dollars=n=>due(n)
  const stat=(label,value)=>split('<span>'+e(label)+'</span>','<strong class="amount">'+value+'</strong>')
  function review(o){
    const sent=invoices(o), contract=O.calibrations?.settlement(o)
    const {rows,mismatch,projected}=balance(o,contract,sent)
    const unpriced=rows.filter(l=>l.left>0&&!combo(o,l))
    const excessive=rows.some(l=>l.left<0)
    const supplements=rows.filter(l=>l.ref==='CDQ-CAL-EXTRA')
    const flat=rows.filter(l=>l.ref==='CDQ-CAL-FLAT')
    const incomplete=contract&&!contract.blocked&&(flat.length!==1||flat[0].qty!==1||
      supplements.length!==(contract.extras?1:0)||supplements.some(l=>
        l.qty!==contract.extras||l.price!==contract.unit||l.visitId!==flat[0].visitId||l.unit!=='chaque'))
    const uncertain=mismatch||excessive||unpriced.length||contract?.blocked||incomplete
    const centsOpen=o.noBill?0:uncertain?null:rows.filter(l=>l.left>0).reduce((n,l)=>n+amount(l,l.left,l.used),0)
    const po=O.siteInstructions?.(O.client(o.clientId))?.poRequired
    const pending=O.remote()?.dirty||O.remote()?.pending
    const poList=[o.po,...visits(o).map(v=>v.work?.po),
      ...arr('reports').filter(r=>r.orderId===o.id&&r.status==='signed').flatMap(r=>(r.snapshot?.days||[]).map(d=>d.po))]
    const numbers=[...new Set(poList.map(v=>String(v??'').trim().replace(/\s+/g,' ').toUpperCase()).filter(Boolean))]
    const missingParts=arr('partRequests').filter(r=>r.orderId===o.id&&!r.identification)
    const confirmedParts=arr('partRequests').filter(r=>r.orderId===o.id&&r.identification&&
      !rows.some(l=>l.partRequestId===r.id))
    const concerns=[missingParts.length?missingParts.length+' pièce(s) à identifier avant facturation':'',
      confirmedParts.length?confirmedParts.length+' pièce(s) identifiée(s) à rapprocher avec un tarif validé':'',
      po===true&&!numbers.length?'PO obligatoire à confirmer':'',
      po==null&&!numbers.length&&!o.noBill&&o.status!=='closed'?'Exigence de PO à confirmer pour ce site':'',
      numbers.length>1?'Plusieurs PO sur le même bon. Confirmer la commande.':'',
      mismatch?'Préparation antérieure à rapprocher avec les lignes du bon':'',
      incomplete?'Supplément à rapprocher avec le décompte final':'',
      contract?.blocked?'Décompte, forfait ou tarif des suppléments à vérifier':'',
      unpriced.length?unpriced.length+' ligne(s) à chiffrer':'',
      excessive?'Quantité déjà préparée trop élevée':'',
      !rows.length?'Aucune ligne de facture':'',
      pending?'Synchronisation en attente':''].filter(Boolean)
    const prepared=sent.reduce((n,i)=>n+i.cents,0),received=sent.reduce((n,i)=>n+i.received,0)
    return {rows,projected,centsOpen,concerns,contract,numbers,po,prepared,received,unpaid:prepared-received}
  }
  const remaining=n=>n===null?'À vérifier':dollars(n)
  function reviewBox(o,r){
    if(!office())return ''
    const c=r.contract
    return box(h('Contrôle du bon')+
      stat('Commande (PO)',e(r.numbers.join(' · ')||(r.po===false?'Facultative':'À vérifier')))+
      (c?sub(c.count+' balance(s) · '+(c.included??'—')+' comprise(s) · '+(c.extras??'—')+' en supplément')+
        (!c.blocked?sub((c.extras?c.extras+' × '+money(c.unit)+' = '+money(c.delta):'Aucun supplément')+
          ' · Forfait ajusté à '+money(c.total)):''):'')+
      stat('Déjà préparé',e(dollars(r.prepared)))+stat('Reste à préparer',e(remaining(r.centsOpen)))+
      stat('Règlements consignés',e(dollars(r.received)))+stat('Préparations non réglées',e(dollars(r.unpaid)))+
      r.concerns.map(warn).join(''))
  }
  O.toBill=()=>{
    if(!office())return ''
    const dueRows=orders().filter(o=>['review','approved','closed'].includes(o.status)&&!o.noBill)
      .map(o=>({o,...review(o)})).filter(r=>r.centsOpen||r.concerns.length||r.unpaid)
    return box(split(h('Travaux et soldes'),link('Finances','finances',{},'small','invoices'))+
      (dueRows.map(({o,centsOpen,unpaid,concerns,projected})=>{
        const vs=visits(o),last=vs.at(-1), delay=last?Math.max(0,Math.round((Date.parse(today())-Date.parse(last.date))/86400000)):null
        const names=(last?.userIds||[]).map(id=>byId('users',id)?.name).filter(Boolean).join(', ')
        return '<div class="cat-line">'+split(h(O.client(o.clientId).name),link(o.number+' · '+remaining(centsOpen),'invoices',{order:o.id},'small','invoices'))+
          sub([names,delay!==null?delay+' j':'',unpaid?'Préparé non réglé '+dollars(unpaid):''].filter(Boolean).join(' · '))+
          sub(concerns.join(' · ')||(projected?'Estimation interne du supplément':centsOpen?'Vérifier et préparer la facture':'Vérifier le règlement'))+'</div>'
      }).join('')||empty('Aucun solde sur les bons disponibles.')))
  }
  // Les factures d'essai, les paiements et les dépenses ont leurs propres dates.
  // Aucun chiffre comptable n'est déduit d'un coût ou d'une taxe inconnus.
  const isoDay=d=>d.toISOString().slice(0,10)
  const calendar=(date,n=0,day=1)=>{
    const [y,m]=date.split('-').map(Number)
    const until=new Date(Date.UTC(y,m+n,0)).getUTCDate()
    return isoDay(new Date(Date.UTC(y,m+n-1,Math.min(day,until))))
  }
  const validDay=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number(s.slice(0,4))>=1900&&Number(s.slice(0,4))<=9998&&
    Number.isFinite(Date.parse(s+'T12:00:00Z'))&&isoDay(new Date(s+'T12:00:00Z'))===s
  const shifted=(d,n)=>calendar(d,n,+d.slice(-2))
  const delta=(a,b)=>{
    if(a===null||b===null)return 'Écart indisponible'
    const gap=a-b,sign=gap>0?'+':''
    return sign+dollars(gap)+(b>0?' · '+sign+(100*gap/b).toFixed(1).replace('.',',')+' %':' · variation en % indisponible')
  }
  // Un paiement peut être postérieur à la préparation. Les anciens horodatages
  // qui n'ont pas de date civile explicite suivent le même fuseau que le Bureau.
  const localDay=new Intl.DateTimeFormat('fr-CA',{timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit'})
  const paymentDay=x=>x.date||(validDay(x.at)?x.at:
    /(?:Z|[+-]\d\d:\d\d)$/.test(x.at)&&Number.isFinite(Date.parse(x.at))?localDay.format(new Date(x.at)):'')
  const monthIndex=d=>12*Number(d.slice(0,4))+Number(d.slice(5,7))-1
  const monthEnd=d=>calendar(d,0,31)
  const comparableEnd=(d,n)=>d===monthEnd(d)?calendar(d,n,31):shifted(d,n)
  route('finances','Finances','invoices',p=>{
    if(!office())return blocked()
    const now=today(),end=validDay(p.end)?p.end:now,start=validDay(p.start)&&p.start<=end?p.start:calendar(end)
    const fiscal=validDay(p.fiscal)&&p.fiscal<=end&&end<shifted(p.fiscal,12)?p.fiscal:''
    const bills=arr('invoices')
    const payments=bills.flatMap(i=>(i.payments||[]).map(x=>({...x,date:paymentDay(x),orderId:i.orderId,number:i.number})))
    const approved=arr('expenses').filter(x=>x.status==='approved')
    let omitted=0
    const series=[
      {name:'Préparations avant taxes',key:'cents',items:bills,color:'#0066df'},
      {name:'Règlements consignés',key:'amount',items:payments,color:'#13806a'},
      {name:'Dépenses approuvées',key:'cents',items:approved,color:'#bd5418'}
    ]
    for(const s of series){
      s.items=s.items.filter(x=>{
        if(validDay(x.date)&&Number.isSafeInteger(x[s.key])&&x[s.key]>=0)return true
        omitted++
        return false
      })
    }
    const sum=(list,key)=>{
      const n=list.reduce((total,x)=>total+x[key],0)
      return Number.isSafeInteger(n)?n:null
    }
    const show=n=>n===null?'Montant hors limites':dollars(n)
    const range=(from,to)=>series.map(s=>{
      const items=s.items.filter(x=>x.date>=from&&x.date<=to)
      return {items,amount:sum(items,s.key)}
    })
    const current=range(start,end)
    const [rows,paid,direct]=current.map(c=>c.items)
    const sourceLink=(x,i)=>{
      const label=[x.date,i===2?x.vendor:x.number,i===1?x.reference:'',dollars(x[series[i].key])].filter(Boolean).join(' · ')
      return i===2?link(label,'expenses',{id:x.id},'small','list'):
        link(label,'invoices',{order:x.orderId},'small','list')
    }
    const labels=arr('clients').map(c=>{
      const bills=rows.filter(i=>i.clientId===c.id),jobs=new Set(arr('orders').filter(o=>o.clientId===c.id).map(o=>o.id))
      const charges=direct.filter(x=>jobs.has(x.orderId))
      if(!bills.length&&!charges.length)return ''
      return box(h([c.name,c.site].filter(Boolean).join(' · '))+stat('Préparations',e(show(sum(bills,'cents'))))+
        stat('Dépenses attribuées',e(show(sum(charges,'cents'))))+
        bills.map(i=>sourceLink(i,0)).join('')+charges.map(x=>sourceLink(x,2)).join(''))
    })
    // Les cellules restent lisibles au clavier sans graphique. Chaque total ouvre
    // uniquement les pièces de sa série, sur l'intervalle de dates affiché.
    const cell=(entry,i,peak=0)=>{
      const n=entry.amount
      const bar=peak&&n!==null?'<progress aria-hidden="true" style="display:block;width:100%;height:.65rem;accent-color:'+
        series[i].color+'" value="'+n+'" max="'+peak+'"></progress>':''
      const amount='<strong style="white-space:nowrap">'+e(show(n))+'</strong>'
      return (entry.items.length?'<details><summary style="cursor:pointer;padding:.35rem 0">'+amount+'</summary>'+
        '<div class="stack">'+entry.items.map(x=>sourceLink(x,i)).join('')+'</div></details>':
        amount+sub('Aucune écriture'))+bar
    }
    const pad=' style="padding:.65rem;text-align:left;vertical-align:top;border-bottom:1px solid currentColor"'
    const table=(title,body)=>'<div role="region" tabindex="0" aria-label="'+e(title)+'" style="overflow-x:auto;max-width:100%">'+
      '<table style="width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums">'+
      '<caption style="text-align:left;font-weight:bold">'+e(title)+'</caption><thead><tr><th scope="col"'+pad+'>Période</th>'+
      series.map(s=>'<th scope="col"'+pad+'>'+e(s.name)+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table></div>'
    const line=(name,from,to,data,ref=null,peak=0)=>{
      const dates=from+' au '+to
      return '<tr><th scope="row"'+pad+'>'+name+sub(dates)+'</th>'+
        data.map((entry,i)=>'<td'+pad+'>'+cell(entry,i,peak)+(ref?sub('Écart '+delta(ref[i].amount,entry.amount)):'')+'</td>').join('')+'</tr>'
    }
    const compare=(title,from,to,ref)=>line(title,from,to,range(from,to),ref)
    const single=monthIndex(start)===monthIndex(end)
    const lastStart=shifted(start,-1)
    const prev=single&&start.slice(-2)===lastStart.slice(-2)
    const comparisons=line('Sélection',start,end,current)+
      (prev?compare('Mois précédent à date comparable',lastStart,comparableEnd(end,-1),current):'')+
      compare('Même période un an plus tôt',shifted(start,-12),comparableEnd(end,-12),current)
    const year=fiscal?range(fiscal,end):null
    const annual=year?line('Cumul de l’exercice',fiscal,end,year)+
      compare('Cumul antérieur comparable',shifted(fiscal,-12),comparableEnd(end,-12),year):''
    // Une page de douze mois, même sans écriture. Les totaux couvrent toujours
    // la sélection entière. Les filtres restent dans l’adresse de la page.
    const count=monthIndex(end)-monthIndex(start)+1
    const pages=Math.ceil(count/12)
    const page=/^\d+$/.test(p.page)&&Number(p.page)>=1&&Number(p.page)<=pages?Number(p.page):pages
    const months=[]
    for(let j=(page-1)*12;j<Math.min(page*12,count);j++){
      const first=calendar(start,j),last=monthEnd(first)
      const from=first<start?start:first,to=last>end?end:last
      const partial=from!==first||to!==last||to>=now
      const params={start:from,end:to,...(fiscal&&fiscal<=to?{fiscal}:{})}
      const name=(single?e(first.slice(0,7)):link(first.slice(0,7),'finances',params,'small'))+
        (partial?sub('Mois incomplet'):'')
      months.push({name,from,to,data:range(from,to)})
    }
    const peak=Math.max(1,...months.flatMap(m=>m.data.map(c=>c.amount??0)))
    const nav=(label,n)=>link(label,'finances',{start,end,fiscal,page:n},'small')
    const paging=pages===1?'':row((page>1?nav('Mois précédents',page-1):'')+
      badge('Page '+page+' / '+pages)+(page<pages?nav('Mois suivants',page+1):''))
    const sync=O.remote?.()
    O.after(()=>{
      // Les dates personnalisées s’appliquent dès leur modification, avec les
      // mêmes validations que les préréglages (chemin act('period')).
      for(const k of ['from','until','fiscal'])field(k)?.addEventListener('change',()=>{
        try{applyPeriod()}catch(err){toast(err.message,'error')}
      })
    })
    return wrap(row(link('Opérations','ops',{},'small','back')+link('Facturation','invoices',{},'small','invoices'))+
      box(h('Suivi interne en CAD')+sub('Les préparations ne sont pas des ventes comptabilisées. Les règlements d’essai suivent leur date d’encaissement consignée. Une dépense approuvée ne confirme pas un décaissement.')+
      sub('Les coûts, revenus comptabilisés et soldes bancaires sont incomplets. Aucun bénéfice ni taux de marge n’est calculé.')+
      grid(input('from','Début',start,'type="date"')+input('until','Fin',end,'type="date"'))+
      input('fiscal','Début réel de l’exercice, si connu',fiscal,'type="date"')+
      row(button('Mois','period',{kind:'month'},'small')+button('Trimestre civil','period',{kind:'quarter'},'small')+
       button('Exercice à date','period',{kind:'year'},'small'))+
      (end>=now?warn('Période en cours ou incomplète.'):'')+
      (sync?.pending||sync?.dirty?warn('Synchronisation en attente. Les montants peuvent changer.'):'')+
      (omitted?warn(omitted+' écriture(s) exclue(s) des calculs. Vérifier les dates et les montants.'):'')+
      sub('Calcul limité aux écritures disponibles sur cet appareil. Ouvrez un montant pour accéder aux écritures.'))+
      box(h('Comparaisons')+sub('L’écart compare la sélection ou le cumul à la période antérieure affichée. Le pourcentage utilise cette période comme base.')+
        (single&&!prev?sub('La date de début n’existe pas dans le mois précédent.'):'')+
        table('Comparaisons en CAD',comparisons+annual))+
      box(h('Suivi mensuel')+sub('Les barres utilisent la même échelle sur cette page. Les mois sans écriture restent visibles.'+
        (single?'':' Sélectionnez un mois pour le comparer aux périodes précédentes.'))+
        paging+table('Montants mensuels en CAD',months.map(m=>line(m.name,m.from,m.to,m.data,null,peak)).join('')))+
      box(h('Règlements et frais généraux')+
        (paid.map(x=>sourceLink(x,1)).join('')+direct.filter(x=>!x.orderId).map(x=>sourceLink(x,2)).join('')||
        empty('Aucun mouvement de ce type.')))+
      grid(labels.join('')||empty('Aucune préparation ni dépense attribuée pour cette période.')))
  })
  function applyPeriod(kind){
    const end=value('until'),fiscal=value('fiscal')
    check(office()&&validDay(end)&&(!fiscal||validDay(fiscal)&&fiscal<=end&&end<shifted(fiscal,12)),'Vérifie la fin de période et le début de l’exercice.')
    const start=kind==='month'?calendar(end):kind==='quarter'?calendar(end,-((Number(end.slice(5,7))-1)%3)):
      kind==='year'?fiscal:value('from')
    check(validDay(start)&&start<=end,kind==='year'?'Précise la date d’ouverture de l’exercice.':'Sélectionne une période valide.')
    go('finances',{start,end,fiscal})
  }
  act('period',el=>applyPeriod(el.dataset.kind))
  function breakdown(o,v) {
    const t=O.totals(o.id,v.id)
    const rows=sourceRows(o,v)
    const sum=g=>rows.filter(l=>!['CDQ-CAL-FLAT','CDQ-CAL-EXTRA'].includes(l.ref) && grouping(refItem(l.ref))===g).reduce((n,l)=>n+milli(l.qty),0)/1000
    const actual={travail:+((t.minutes-t.travel-(t.internal||0))/60).toFixed(3),route:+(t.travel/60).toFixed(3),km:t.km}
    return ['travail','route','km'].map(g=>({group:g,qty:actual[g],taken:sum(g),left:portion(actual[g],sum(g)),
      covered:o.kind==='calibration' || (g!=='travail'&&sum('forfait')>0),unit:g==='km'?'km':'h',label:{travail:'Sur place',route:'Route',km:'Véhicules'}[g]}))
  }
  const canPrepare = o => office() && o?.status==='approved'
  function actualPanel(o,c) {
    const canAdd=canPrepare(o)&&!invoices(o).length
    return box(h('Heures et déplacements')+sub('Comparez les lignes avec les heures réelles hors temps interne. Un trajet compte une fois par véhicule.')+
      visits(o).map(v=>'<div class="cat-line"><strong>'+e(visitTag(v))+'</strong>'+
        breakdown(o,v).map(g=>{
          const detail=split('<b>'+g.label+'</b>',sub(fmt(g.taken)+' / '+fmt(g.qty)+' '+g.unit))
          if (g.covered) return detail+sub(o.kind==='calibration'&&!extras(o).length?'Forfait à saisir sur le bon.':'Forfait enregistré.')
          if (g.left<0) return detail+warn('Quantité supérieure au réel. Le bon doit être revu.')
          if (!canAdd||g.left<=0) return detail
          const candidates=items().filter(i=>grouping(i)===g.group).map(i=>priceFor(i.id,c,v.date)).filter(i=>!restriction(i))
          const key=v.id+'-'+g.group
          return '<details><summary>'+e(g.label+' · '+fmt(g.left)+' '+g.unit+' sans tarif')+'</summary><div class="stack">'+detail+
            select('rate-'+key,'Tarif',choose('','Choisir une référence')+
              candidates.map(i=>choose(i.id,[i.name,i.detail,i.sku,valuation(i)].join(' · '))).join(''))+
            input('qty-'+key,'Quantité à ajouter',fmt(g.left),'inputmode="decimal"')+
            button('Ajouter au calcul','catExtra',{visit:v.id,group:g.group},'small','add')+'</div></details>'
        }).join('')+'</div>').join('')+
      (canAdd?sub('Aucune durée n’est convertie automatiquement en montant. Les ajouts figurent uniquement sur la préparation commerciale.'):''))
  }
  act('catExtra',async el=>{
    const {o,c}=ctx(param())
    const v=O.visit(el.dataset.visit)
    check(canPrepare(o)&&v&&v.orderId===o.id&&!invoices(o).length,'La préparation est verrouillée.')
    const g=breakdown(o,v).find(g=>g.group===el.dataset.group)
    check(g&&!g.covered&&g.left>0,'Ce temps ou trajet est déjà couvert.')
    const key=v.id+'-'+g.group
    const qty=decimal(value('qty-'+key))
    const id=value('rate-'+key)
    check(refItem(id)&&qty<=g.left,'Sélectionnez un tarif et une quantité disponible.')
    const r=priceFor(id,c,v.date)
    check(!restriction(r)&&grouping(r)===g.group&&allowed(r,c),'Tarif incompatible.')
    add('billingLines',{id:uid('extra'),ref:id,orderId:o.id,clientId:o.clientId,visitId:v.id,name:r.name,
      detail:r.detail,ugs:r.sku,qty,unit:r.unit,price:r.price,date:v.date,version:r.version||'',extra:true,...audit()})
    await save('Complément commercial · '+o.number)
    O.redraw()
  })
  act('catDelExtra',async el=>{
    const {o}=ctx(param()),l=byId('billingLines',el.dataset.id)
    check(canPrepare(o)&&l&&!['CDQ-CAL-FLAT','CDQ-CAL-EXTRA'].includes(l.ref)&&l.orderId===o.id&&!invoices(o).length,'La préparation est verrouillée.')
    db().billingLines.splice(db().billingLines.indexOf(l),1)
    await save('Retrait du complément · '+o.number)
    O.redraw()
  })
  function adjustments(o) {
    if (o.kind==='calibration'||!canPrepare(o)||invoices(o).length||!originalRows(o).length) return ''
    const lines=billable(o)
    return box('<details><summary>Ajustements commerciaux</summary><div class="stack">'+
      sub('Chaque ajustement exige un motif. Les heures réelles, le stock, le tarif du catalogue et le rapport signé restent intacts.')+
      originalRows(o).map(l=>{
        const current=lines.find(x=>x.id===l.id)
        return '<div class="cat-line"><strong>'+e(l.name+' · '+l.ugs)+'</strong>'+
          sub(fmtDate(l.date)+' · Relevé initial '+fmt(l.qty)+' '+l.unit+' × '+valuation({...l,id:l.ref}))+
          grid(input('commercial-qty-'+l.id,'Quantité à facturer',current.qty,'inputmode="decimal"')+
          input('commercial-price-'+l.id,'Prix en CAD',current.price,'inputmode="decimal"'))+
          input('commercial-reason-'+l.id,'Motif ou référence','','maxlength="200"')+
          button('Valider cet ajustement','catAdjust',{id:l.id},'small','price')+'</div>'
      }).join('')+
      (o.adjustments||[]).slice().reverse().map(a=>sub(a.ref+' · '+fmt(a.qty)+' × '+money(a.price)+' · '+a.reason)).join('')+
      '</div></details>')
  }
  act('catAdjust',async el=>{
    const {o}=ctx(param())
    check(o.kind!=='calibration'&&canPrepare(o)&&!invoices(o).length,'Cette préparation est verrouillée.')
    const l=originalRows(o).find(row=>row.id===el.dataset.id)
    check(l,'Ligne indisponible.')
    const qty=decimal(value('commercial-qty-'+l.id),l.qty,true,countUnit(l.unit))
    const price=decimal(value('commercial-price-'+l.id),999999,true)
    const reason=value('commercial-reason-'+l.id)
    check(reason,'Précisez le motif de cet ajustement.')
    if (!await confirmAsk('Confirmer '+fmt(qty)+' '+l.unit+' à '+money(price)+' ?',l.name+' · '+reason)) return
    ;(o.adjustments ||= []).push({id:uid('aj'),lineId:l.id,ref:l.ref,originalQty:l.qty,originalPrice:l.price,qty,price,reason,...audit()})
    await save('Ajustement commercial · '+o.number+' · '+l.ref)
    O.redraw()
  })
  act('catClose',async()=>{
    const {o}=ctx(param()),reason=value('closing')
    check(canPrepare(o)&&!invoices(o).length&&!billable(o).some(l=>l.qty>0)&&reason,'Vérifiez les lignes et indiquez le motif de fermeture.')
    if(!await confirmAsk('Fermer le bon sans facture ?',reason)) return
    o.status='closed'
    o.noBill={reason,...audit()}
    await save('Fermeture sans facturation · '+o.number)
    O.redraw()
  })
  function prepare(o,r) {
    const rows=r.rows.filter(l=>l.left>0)
    if(o.noBill)return box(sub('Fermé sans facture · '+o.noBill.reason))
    if(r.centsOpen===null&&(rows.length||invoices(o).length))return box(warn('Vérifie le décompte et les préparations avant de reprendre ce bon.'))
    const now=canPrepare(o)&&!r.projected
    if (!rows.length) return box(empty(invoices(o).length?'Toutes les quantités ont été préparées.':'Aucune ligne à préparer.')+
      (now&&!invoices(o).length?input('closing','Motif de la fermeture sans facturation','','maxlength="180"')+
        button('Fermer sans facturer','catClose',{},'small','protect'):''))
    if (now) O.after(()=>{
      const refresh=()=>{
        try {field('sum').textContent=due(totalSelected(rows).reduce((n,l)=>n+l.amount,0))}
        catch {field('sum').textContent='Quantité invalide'}
      }
      for (const l of rows) field('qty-'+l.id).addEventListener('input',refresh)
      refresh()
    })
    const list=rows.map(l=>{
      const qty=now?input('qty-'+l.id,'Quantité sur cette tranche',fmt(l.left),'inputmode="decimal"'):''
      const left='Reste '+fmt(l.left)+' '+l.unit+(l.used?' · Déjà préparé '+fmt(l.used):'')
      const balanceText=left+' · Reste à préparer '+dollars(amount(l,l.left,l.used))
      return listLine(l,sub(balanceText+' · '+fmtDate(l.date)+(l.ref==='CDQ-CAL-FLAT'?' · Forfait':l.extra?' · Complément':''))+
        (l.adjustment?sub('Ajustement · '+l.adjustment.reason):!l.version?sub('Relevé non daté. Confirmer le prix en CAD.'):'')+qty+
        (l.extra&&!['CDQ-CAL-FLAT','CDQ-CAL-EXTRA'].includes(l.ref)&&now&&!invoices(o).length?button('Retirer le complément','catDelExtra',{id:l.id},'small danger','delete'):''))
    }).join('')
    return box(h('Quantités à préparer')+sub('Montants provisoires avant taxes, sous réserve de l’entente. Aucune facture émise ni transmise.')+
      (now?sub('Pour une tranche partielle, ajustez les quantités. Saisissez 0 pour reporter une ligne.'):'')+list+
      (now?split('<b>Cette tranche</b>','<strong class="amount" id="cat-sum"></strong>')+
        input('approval','Référence du contrôle ou de l’autorisation','','maxlength="150"')+
        note('terms','Je confirme les tarifs en CAD à la date de chaque visite, les unités, les frais de transport et les lignes non facturées.')+
        note('partial','Le client a autorisé une préparation partielle si un solde demeure.')+
        button('Enregistrer la préparation','catInvoice',{},'','invoices'):
        r.projected?sub('Estimation interne du supplément. Aucune ligne ajoutée au bon ni aux préparations.'):
        warn('Le bureau doit approuver le bon avant de préparer la facture.')))
  }
  function totalSelected(rows) {
    const selection=[]
    for (const l of rows) {
      const qty=decimal(value('qty-'+l.id),99999,true,countUnit(l.unit))
      if (!qty) continue
      const cost=amount(l,qty,l.used)
      selection.push({id:l.id,visitId:l.visitId,ref:l.ref,name:l.name,detail:l.detail,ugs:l.ugs,
        qty,price:l.price,unit:l.unit,amount:cost,used:l.used,version:l.version,extra:!!l.extra,adjustmentId:l.adjustment?.id||''})
    }
    return selection
  }
  function viewInvoice(i) {
    const remain=i.cents-i.received
    return box(split(h(i.number),badge(!remain?(i.cents?'Soldée':'Gratuité'):'Solde '+due(remain),!remain?'good':'accent'))+
      sub(fmtDate(i.date)+' · '+i.approval+(i.partial?' · Tranche partielle':''))+
      i.lines.map(l=>split(sub(l.name+' · '+fmt(l.qty)+' '+l.unit),'<b>'+e(due(l.amount))+'</b>')).join('')+
      split('<b>Total avant taxes</b>','<strong class="amount">'+e(due(i.cents))+'</strong>')+
      button('Exporter la préparation CSV','catCsv',{id:i.id},'small','download')+
      i.payments.map(p=>split(sub(fmtDate(p.date)+' · '+p.reference),badge(due(p.amount),'good'))).join('')+
      (remain>0?'<details><summary>Consigner un règlement d’essai</summary><div class="stack">'+
        sub('Suivi interne uniquement. Aucun transfert de fonds.')+input('payment-'+i.id,'Montant en CAD',fmt(remain/100),'inputmode="decimal"')+
        input('reference-'+i.id,'Référence unique du règlement','','maxlength="100"')+
        button('Consigner le règlement','catPayment',{id:i.id},'small','save')+'</div></details>':''))
  }
  function preparationStatus(o){
    if(o.noBill)return badge('Sans facture')
    if(!['approved','review','closed'].includes(o.status))return badge('À vérifier')
    const r=review(o)
    if(r.centsOpen===null||r.concerns.length)return badge('À vérifier')
    if(r.centsOpen>0)return badge((r.prepared?'Reste à préparer ':'À préparer ')+dollars(r.centsOpen),canPrepare(o)?'good':'')
    if(r.unpaid)return badge('Préparé non réglé '+dollars(r.unpaid),'accent')
    return badge(o.status==='closed'?'Soldé':'À vérifier')
  }
  route('invoices','Facturation','invoices',p=>{
    if (!office()) return blocked()
    if (!p.order) {
      const os=orders().slice().sort((a,b)=>Number(canPrepare(b))-Number(canPrepare(a)))
      return wrap(box(h('Préparations internes')+sub('Les bons approuvés sont proposés en premier. Montants avant taxes, sans envoi.')+
        (os.map(o=>split(link(o.number+' · '+O.client(o.clientId).name,'invoices',{order:o.id},'small','invoices'),
        preparationStatus(o))).join('')||
          empty('Aucun bon.'))))
    }
    const {o,c}=ctx(p)
    if(!o) return blocked()
    const list=invoices(o),r=review(o)
    return wrap(split(h(o.number+' · '+c.name),visitLink(o))+
      row(link('Lignes du bon','lines',{order:o.id},'small','list')+link('Rapport','report',{order:o.id},'small','report')+
        link('Soumissions','quotes',{order:o.id},'small','opportunities'))+
      grid('<div class="stack">'+reviewBox(o,r)+actualPanel(o,c)+adjustments(o)+list.map(viewInvoice).join('')+'</div>'+prepare(o,r)))
  })
  act('catInvoice',async()=>{
    const {o,c}=ctx(param())
    check(canPrepare(o),'Le dossier doit être approuvé.')
    const {rows,projected,concerns}=review(o)
    check(!projected&&!concerns.length,'Termine la vérification du bon et de sa commande avant la préparation.')
    check(rows.every(l=>combo(o,l)&&l.left>=0),'Un prix, une unité, une date ou une entente est à corriger.')
    const allVisits=visits(o), details=O.totals(o.id)
    check(allVisits.length && !details.missing && !details.estimates && allVisits.every(v=>O.signed(o.id,v.id)
      && breakdown(o,v).every(g=>g.left>=0)),'Vérifiez les heures, les signatures, les retours estimés et les frais dépassant les trajets réels.')
    const selected=totalSelected(rows.filter(r=>r.left>0))
    check(selected.length,'Sélectionnez au moins une quantité.')
    const partial=rows.some(l=>milli(l.left)>milli(selected.find(x=>x.id===l.id)?.qty||0))
    const approval=value('approval')
    check(approval&&field('terms').checked&&(!partial||field('partial').checked),
      'Vérifiez les tarifs et précisez la référence du contrôle. Une préparation partielle exige une autorisation.')
    const sum=selected.reduce((n,l)=>n+l.amount,0)
    check(Number.isSafeInteger(sum),'Montant hors limites.')
    const id=uid('inv')
    const n=invoices(o).length+1
    if (!await confirmAsk('Enregistrer '+due(sum)+' avant taxes ?',partial?'Le solde restera ouvert. Les compléments seront verrouillés.':'Le bon sera fermé. Aucune facture ne sera envoyée.')) return
    check(canPrepare(o) && invoices(o).length===n-1,'La préparation a changé.')
    add('invoices',{id,number:'PR-'+o.number+'-'+n,orderId:o.id,clientId:c.id,client:c.name,site:c.site,date:today(),
      lines:selected,total:sum/100,cents:sum,received:0,paid:0,payments:[],approval,partial,...audit()})
    if (!partial) o.status='closed'
    o.paid=!partial&&invoices(o).every(i=>i.cents===i.received)
    await save('Préparation de facture · '+o.number)
    toast('Préparation conservée. Aucun envoi effectué.')
    O.redraw()
  })
  function lookupInvoice(el) {
    const {o}=ctx(param())
    const invoice=byId('invoices',el.dataset.id)
    check(office() && o && invoice && invoice.orderId===o.id,'Préparation inaccessible.')
    return {o,i:invoice}
  }
  act('catPayment',async el=>{
    const {o,i}=lookupInvoice(el)
    const amount=decimal(value('payment-'+i.id),9999999999999)
    const reference=value('reference-'+i.id)
    const paid=Math.round(amount*100)
    check(milli(amount)===paid*10&&paid>0&&paid<=i.cents-i.received,'Montant invalide ou supérieur au solde. Deux décimales au maximum.')
    check(fold(reference)&&!arr('invoices').some(inv=>inv.payments.some(p=>fold(p.reference)===fold(reference))),'Référence absente ou déjà utilisée.')
    if (!await confirmAsk('Consigner '+due(paid)+' ?',i.number+' · '+reference)) return
    i.payments.push({id:uid('pay'),amount:paid,reference,date:today(),...audit()})
    i.received+=paid
    i.paid=i.received/100
    o.paid=o.status==='closed'&&invoices(o).every(t=>t.cents===t.received)
    await save('Règlement interne · '+i.number)
    O.redraw()
  })
  act('catCsv',el=>{
    const {o,i}=lookupInvoice(el)
    const rows=[['Préparation interne','Date','Bon','Client','Visite','Ligne','Référence','UGS','Nom','Détail','Qté','Unité','Prix CAD','Montant avant taxes CAD'],
      ...i.lines.map(l=>[i.number,i.date,o.number,i.client,l.visitId,l.id,l.ref,l.ugs,l.name,l.detail,fmt(l.qty),l.unit,fmt(l.price),fmt(l.amount/100)])]
    const cell=x=>'"'+String(x||'').replace(/^([\s]*[=+@-])/,"'$1").replace(/"/g,'""')+'"'
    const csv=rows.map(row=>row.map(cell).join(';')).join('\r\n')
    O.download(i.number.replace(/[^A-Za-z0-9_-]/g,'_')+'.csv',new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}))
  })
})()

;
