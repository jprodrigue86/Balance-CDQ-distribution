// CDQ One · bac à sable. Seul un hôte de qualification déjà authentifié
// peut proposer un échange. Aucun appel réseau lors du chargement.
;(() => {
  'use strict'
  const host = globalThis
  const KIND = 'cdq-one-qualification-1'
  const LIMIT = 16 * 1024 * 1024
  const WIRE = LIMIT / 2
  const endpoint = '/cdq-one/qualification/v1'
  const lists = ['users','vehicles','clients','orders','visits','hours','trips','lines',
    'reports','attachments','notices','audit','quotes','invoices']
  const id = s => typeof s === 'string' && /^[A-Za-z0-9_.:-]{1,160}$/.test(s)
  const integer = n => Number.isSafeInteger(n) && n >= 0
  const object = x => x !== null && typeof x === 'object' && !Array.isArray(x)
  const clock = s => typeof s === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s)
  const day = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) &&
    Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10) === s
  const encoded = (s,type) => typeof s === 'string' && s.startsWith('data:'+type+';base64,') &&
    /^[A-Za-z\d+/]+={0,2}$/.test(s.slice(s.indexOf(',')+1))
  const encoder = new TextEncoder()
  // Une chaîne est immuable. Ne retenir que les chaînes contrôlées de la
  // dernière vue de cette session navigateur. Jamais dans le Worker partagé.
  let checkedFiles=new Map()

  function reject(message,status=422) {
    throw Object.assign(new Error(message),{status, code:'ONE_' + status})
  }

  function valid(ok, msg='Les données du dossier sont incomplètes ou incompatibles.') {
    if (!ok) reject(msg)
  }

  // Ce contrôle sert aussi au Worker. Les autorisations d'accès sont séparées.
  function validate(d, pointers=false) {
    valid(object(d) && d.schema === 1 && integer(d.revision) && object(d.settings))
    let count = 0
    function walk(value,depth) {
      valid(depth < 40 && ++count < 300000)
      if (typeof value === 'number') valid(Number.isFinite(value))
      if (value && typeof value === 'object') {
        for (const key of Object.keys(value)) {
          valid(!/^(?:__proto__|prototype|constructor|token|bearer|password|secret|authorization|apiKey|sessionToken|accessToken|refreshToken)$/i.test(key),
            'Un champ réservé ne peut pas être transféré.')
          walk(value[key],depth+1)
        }
      }
    }
    walk(d,0)
    const ids = {}
    const extra = ['daySheets','hourApprovals','stock','tariffs','billingLines','feedback','expenses','customItems','opportunities']
    for (const key of lists.concat(extra.filter(k=>k in d))) {
      valid(Array.isArray(d[key]) && d[key].every(object))
      if (key === 'notices' || key === 'audit') continue
      ids[key] = new Set()
      for (const row of d[key]) {
        valid(id(row.id) && !ids[key].has(row.id),'Identifiant absent ou présent en double.')
        ids[key].add(row.id)
      }
    }
    valid(d.users.some(u => u.role === 'bureau' && u.active !== false), 'Compte de bureau manquant.')
    for (const row of [...d.users,...d.clients,...d.vehicles]) valid(typeof row.name === 'string')
    for (const u of d.users) valid(['bureau','terrain'].includes(u.role))
    for (const n of d.notices) valid(Array.isArray(n.to) && Array.isArray(n.read) &&
      typeof n.message === 'string' && typeof n.page === 'string' && object(n.params),'Avis incomplet.')
    for (const o of d.orders) valid(ids.clients.has(o.clientId) &&
      typeof o.number === 'string' && typeof o.title === 'string' &&
      ['open','review','approved','closed','cancelled'].includes(o.status),'Bon de travail invalide.')
    const byOrder = new Map(d.orders.map(o=>[o.id,o]))
    for (const o of d.orders) {
      valid(o.kind===undefined || ['calibration','service'].includes(o.kind),'Type de bon invalide.')
      valid(o.kind==='calibration' ? integer(o.scaleCount)&&o.scaleCount>0 : o.scaleCount===undefined,
        'Vérifie le nombre de balances à étalonner.')
      if (o.sourceOrderId!==undefined) {
        const from=byOrder.get(o.sourceOrderId)
        valid(o.kind==='service' && from?.kind==='calibration' && from.clientId===o.clientId,
          'L’appel de service doit désigner un étalonnage du même client.')
      }
    }
    valid(new Set(d.orders.map(o=>o.number.trim().toUpperCase())).size===d.orders.length,
      'Deux bons portent le même numéro.')
    if ('team' in d.settings) {
      const t = d.settings.team
      valid(object(t) && typeof t.notice==='string' && t.notice.length<=400 &&
        typeof t.contact==='string' && t.contact.length<=100 &&
        (t.serviceCopyEmail===undefined || (typeof t.serviceCopyEmail==='string' && t.serviceCopyEmail.length<=254 && (!t.serviceCopyEmail||/^[^\s,;<>@]+@[^\s,;<>@]+\.[^\s,;<>@]+$/u.test(t.serviceCopyEmail)))) &&
        integer(t.weeklyReminder) && t.weeklyReminder<=40, 'Réglages de l’équipe invalides.')
    }
    if (d.customItems) {
      const skuKey = x=>x.normalize('NFC').toUpperCase().replace(/\s/g,'')
      const skus = new Set((host.CDQPrices||[]).map(c=>skuKey(c.sku)))
      const short = (s,n)=>typeof s==='string' && s.trim() && s.length<=n
      for(const item of d.customItems) {
        valid(Object.keys(item).every(k=>'id family name detail sku price unit from by at'.split(' ').includes(k)) &&
          /^[PS]CDQ-[a-z0-9]{4,64}$/.test(item.id) && short(item.family,64) &&
          !/^ALCOA/i.test(item.family.trim()) && short(item.name,160) &&
          typeof item.detail==='string' && item.detail.length<=500 &&
          short(item.sku,110) && item.sku===item.sku.trim() &&
          (/[\p{L}\p{N}]/u.test(item.sku)) &&
          (!host.CDQPrices || host.CDQPrices.some(p=>p.id[0]===item.id[0] && p.family===item.family && p.unit===item.unit)) &&
          !(d.tariffs||[]).some(t=>t.ref!==item.id && typeof t.sku==='string' && skuKey(t.sku)===skuKey(item.sku)) &&
          skuKey(item.sku)!=='SKU' && !skus.has(skuKey(item.sku)) &&
          Number.isFinite(item.price) && item.price>=0 && item.price<=999999 &&
          Math.abs(item.price*1000-Math.round(item.price*1000))<0.000001 &&
          (item.id[0]==='P'?item.unit==='pcs':['h','km','chaque','pcs','unité'].includes(item.unit)) &&
          day(item.from) && id(item.by) && typeof item.at==='string' && Number.isFinite(Date.parse(item.at)),
          'Vérifie le code, la date et le prix de la nouvelle fiche.')
        skus.add(skuKey(item.sku))
      }
    }
    for(const table of ['lines','stock','tariffs','billingLines'])for(const row of d[table]||[]){
      if(/^[PS]CDQ-/.test(row.ref))valid(ids.customItems?.has(row.ref),'Fiche personnalisée manquante.')
    }
    const converted=new Set(), leads=new Set()
    for(const x of d.opportunities || []) {
      valid(ids.clients.has(x.clientId) && ids.users.has(x.ownerId) &&
        ['title','note','reason','orderId','updatedAt'].every(k=>typeof x[k]==='string') &&
        x.title.trim() && day(x.due) && (x.cents===null || integer(x.cents)) &&
        ['new','contacted','negotiation','won','lost'].includes(x.stage) &&
        (x.stage!=='lost' || x.reason.trim()), 'Opportunité incomplète.')
      if(x.stage==='won') {
        valid(!converted.has(x.orderId) && d.orders.some(o=>o.id===x.orderId && o.clientId===x.clientId),
          'Le bon et l’opportunité doivent correspondre au même client.')
        converted.add(x.orderId)
      } else {
        valid(x.orderId==='')
        if(x.stage!=='lost'){
          const key=x.clientId+' '+x.title.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLowerCase()
          valid(!leads.has(key),'Cette opportunité est déjà en cours.')
          leads.add(key)
        }
      }
    }
    const parent = new Map()
    for (const v of d.visits) {
      valid(ids.orders.has(v.orderId) && day(v.date) && clock(v.start) && clock(v.end) &&
        Array.isArray(v.userIds) && v.userIds.every(uid=>ids.users.has(uid)) &&
        Array.isArray(v.vehicleIds) && v.vehicleIds.every(vid=>ids.vehicles.has(vid)),'Affectation de visite invalide.')
      parent.set(v.id,v.orderId)
    }
    for (const key of ['hours','trips','lines','billingLines','reports','attachments','invoices','quotes','daySheets']) {
      if (!(key in d)) continue
      valid(Array.isArray(d[key]))
      for (const row of d[key]) {
        valid(object(row) && (!row.orderId || ids.orders.has(row.orderId)) &&
          (!row.visitId || (parent.has(row.visitId) && parent.get(row.visitId) === row.orderId)),
          'La visite et le bon ne correspondent pas.')
      }
    }
    const checkOnce=!pointers && host.document && host.CDQOneQualification?.team===true
    const checked=checkOnce?new Map():null
    function file(a){
      if(!object(a)||typeof a.name!=='string'||!['image/jpeg','application/pdf'].includes(a.type))return false
      if(pointers===true && pointer(a.data))return true
      if(!(checkOnce && checkedFiles.get(a.data)===a.type) && !encoded(a.data,a.type))return false
      checked?.set(a.data,a.type)
      return true
    }
    for (const a of d.attachments) valid(file(a),'La pièce jointe doit être intégrée à la sauvegarde.')
    const codes=new Map()
    for(const a of d.attachments)if(a.scaleId!==undefined){
      const o=byOrder.get(a.orderId)
      valid(o?.kind==='calibration' && a.type==='application/pdf' && parent.get(a.visitId)===o.id &&
        typeof a.scaleId==='string' && a.scaleId===a.scaleId.trim().toUpperCase() &&
        /^[^\/\\<>\x00-\x1f]{1,60}$/u.test(a.scaleId) && a.include===true,'Rapport de balance invalide.')
      if(!codes.has(o.id))codes.set(o.id,new Set())
      const set=codes.get(o.id)
      valid(!set.has(a.scaleId)&&set.size<o.scaleCount,'Cette balance est déjà enregistrée ou le nombre prévu est atteint.')
      set.add(a.scaleId)
    }
    const clientsInfo = new Set()
    const only = (value,names) => object(value) && Object.keys(value).every(k=>names.split(' ').includes(k))
    const label = (v,max) => typeof v==='string' && v.trim()!=='' && v.length<=max && !/[\u0000-\u001f\u007f]/u.test(v)
    const stamp = x => typeof x==='string' && x.length===24 && Number.isFinite(Date.parse(x)) && new Date(x).toISOString()===x
    valid(d.siteInstructions===undefined || Array.isArray(d.siteInstructions))
    for(const info of d.siteInstructions||[]){
      valid(only(info,'id access safety hours dock ppe sectors poRequired site contact phone email address') &&
        ids.clients.has(info.id) && !clientsInfo.has(info.id) &&
        Object.keys(info).every(k=>k==='poRequired'?typeof info[k]==='boolean':
          typeof info[k]==='string' && info[k].length<=2000),'Consignes de site invalides.')
      clientsInfo.add(info.id)
    }
    const requests=new Set()
    valid(d.equipmentRequests===undefined||Array.isArray(d.equipmentRequests))
    for(const r of d.equipmentRequests||[]){
      valid(only(r,'id clientId by qty spec date at response file')&&id(r.id)&&!requests.has(r.id)&&
        ids.clients.has(r.clientId)&&ids.users.has(r.by)&&integer(r.qty)&&r.qty>0&&r.qty<=9999&&day(r.date)&&stamp(r.at)&&
        only(r.spec,'contact email phone type usage load dimensions capacity division environment legal options wanted notes')&&
        Object.values(r.spec).every(x=>typeof x==='string'&&x.length<=500)&&
        (r.response===undefined||typeof r.response==='string'&&r.response.length<=1000)&&
        (r.file===undefined||file(r.file)&&only(r.file,'id orderId visitId name type data created include size')&&
          r.file.type==='image/jpeg'&&id(r.file.id)&&r.file.name.length<=145&&r.file.orderId===''&&r.file.visitId===''&&
          r.file.include===false&&stamp(r.file.created)&&integer(r.file.size)&&r.file.size>0&&r.file.size<=2*1024*1024),'Demande de balance neuve invalide.')
      requests.add(r.id)
    }
    const imagesByActor=new Map()
    for(const r of d.equipmentRequests||[])if(r.file){
      const total=(imagesByActor.get(r.by)||0)+r.file.size
      valid(total<=3*1024*1024,'Photos de demandes trop volumineuses.')
      imagesByActor.set(r.by,total)
    }
    const offers=new Set(), offerPairs=new Set()
    const offerRate=v=>typeof v==='string' && (v==='' || v.length<=12 && /^\d+([.,]\d{1,3})?$/.test(v) && Number(v.replace(',','.'))<=100)
    valid(d.equipmentOffers===undefined||Array.isArray(d.equipmentOffers))
    for(const r of d.equipmentOffers||[]){
      const pair=JSON.stringify([r?.by,r?.requestId])
      valid(only(r,'id requestId clientId by at revision fields products tps tvq recipient') &&
        id(r.id)&&!offers.has(r.id)&&!offerPairs.has(pair)&&stamp(r.at)&&integer(r.revision)&&r.revision>0&&
        d.users.some(u=>u.id===r.by&&u.role==='bureau')&&
        (d.equipmentRequests||[]).some(a=>a.id===r.requestId&&a.clientId===r.clientId)&&
        Array.isArray(r.fields)&&r.fields.length===10&&r.fields.every(s=>typeof s==='string'&&s.length<=180)&&
        typeof r.products==='string'&&r.products.length<=3000&&offerRate(r.tps)&&offerRate(r.tvq)&&
        (r.recipient===''||label(r.recipient,254)&&/^[^\s,;<>@]+@[^\s,;<>@]+\.[^\s,;<>@]+$/u.test(r.recipient)),
        'Vérifie la demande, les taxes et le courriel du brouillon de soumission.')
      offers.add(r.id);offerPairs.add(pair)
    }
    const partRequests=new Set(), partImagesByActor=new Map()
    valid(d.partRequests===undefined||Array.isArray(d.partRequests))
    for(const r of d.partRequests||[]){
      const o=byOrder.get(r?.orderId), ident=r?.identification, f=r?.file
      valid(only(r,'id orderId visitId clientId by at description scale qty file identification')&&
        id(r.id)&&!partRequests.has(r.id)&&o&&o.status!=='cancelled'&&parent.get(r.visitId)===o.id&&
        r.clientId===o.clientId&&ids.users.has(r.by)&&stamp(r.at)&&
        typeof r.description==='string'&&r.description.length<=1500&&(r.description.trim()||f)&&
        typeof r.scale==='string'&&r.scale.length<=160&&integer(r.qty)&&r.qty>0&&r.qty<=9999&&
        (f===undefined||file(f)&&only(f,'id orderId visitId name type data created include size')&&
          f.type==='image/jpeg'&&id(f.id)&&f.name.length<=145&&f.orderId===''&&f.visitId===''&&
          f.include===false&&stamp(f.created)&&integer(f.size)&&f.size>0&&f.size<=2*1024*1024)&&
        (ident===undefined||only(ident,'by at reference name')&&stamp(ident.at)&&
          d.users.some(u=>u.id===ident.by&&u.role==='bureau')&&label(ident.reference,100)&&label(ident.name,160)),
        'Vérifie la pièce et son rattachement à la visite.')
      if(f){
        const total=(partImagesByActor.get(r.by)||0)+f.size
        valid(total<=3*1024*1024,'Les photos de pièces à identifier dépassent 3 Mo. Conserve une description.')
        partImagesByActor.set(r.by,total)
      }
      partRequests.add(r.id)
    }
    const serials = new Set(), reports = new Set()
    function inspectDelivery(manifest,v){
      valid(only(manifest,'reference items receipts') && label(manifest.reference,120) &&
        Array.isArray(manifest.items) && manifest.items.length>0 && manifest.items.length<=100 &&
        Array.isArray(manifest.receipts) && manifest.receipts.length<=500,'Bordereau de livraison invalide.')
      const due = new Map()
      for(const item of manifest.items) {
        valid(only(item,'name qty') && label(item.name,160) && !due.has(item.name) &&
          integer(item.qty) && item.qty>0 && item.qty<=999999,'Pièce à livrer invalide.')
        due.set(item.name,item.qty)
      }
      const receiptIds=new Set()
      for(const r of manifest.receipts) {
        valid(only(r,'id at by recipient reason proof loaded delivered') && id(r.id) && !receiptIds.has(r.id) &&
          stamp(r.at) && ids.users.has(r.by) && typeof r.proof==='string' && r.proof.length<=160 &&
          (!r.proof || d.attachments.some(a=>a.id===r.proof && a.type==='image/jpeg' && a.visitId===v.id)) &&
          [r.loaded,r.delivered].every(a=>Array.isArray(a)&&a.length===manifest.items.length&&a.every(integer)) &&
          typeof r.recipient==='string' && r.recipient.length<=160 && typeof r.reason==='string' && r.reason.length<=500 &&
          [...due.values()].some(q=>q>0),'Reçu de livraison invalide.')
        receiptIds.add(r.id)
        manifest.items.forEach(({name},i)=>{
          valid(r.delivered[i]<=r.loaded[i] && r.loaded[i]<=due.get(name),'Vérifie le solde à livrer.')
          due.set(name,due.get(name)-r.delivered[i])
        })
        valid((!r.delivered.some(Boolean)||r.recipient.trim()) &&
          (![...due.values()].some(Boolean)||r.reason.trim()),'Destinataire ou motif manquant.')
      }
    }
    for(const v of d.visits){
      const o=byOrder.get(v.orderId)
      if(v.delivery!==undefined)inspectDelivery(v.delivery,v)
      if(v.preparations!==undefined){
        valid(Array.isArray(v.preparations) && new Set(v.preparations.map(a=>a.by)).size===v.preparations.length)
        for(const a of v.preparations)valid(only(a,'by at tasks key') && ids.users.has(a.by) && stamp(a.at) &&
          Array.isArray(a.tasks) && new Set(a.tasks).size===a.tasks.length &&
          a.tasks.every(t=>['weights','tools','parts','documents','access'].includes(t)) &&
          typeof a.key==='string' && /^[a-f0-9]{64}$/.test(a.key),'Vérification du quart invalide.')
      }
      valid(v.calibrations===undefined || (o.kind==='calibration' && Array.isArray(v.calibrations)),'Mauvais type de mandat.')
      for(const a of v.calibrations||[]){
        valid(only(a,'reportId scaleId serial conformity revision date by at clientId') &&
          id(a.reportId) && a.clientId===o.clientId && label(a.scaleId,160) &&
          a.scaleId===a.scaleId.trim().normalize('NFC').toUpperCase() && (!a.serial||label(a.serial,160)) &&
          typeof a.serial==='string' && a.serial===a.serial.trim().normalize('NFC').toUpperCase() &&
          integer(a.revision) && a.revision>0 && a.date===v.date && ids.users.has(a.by) && stamp(a.at) &&
          ['conforming','nonconforming'].includes(a.conformity),'Reçu d’étalonnage incomplet.')
        if(!codes.has(o.id))codes.set(o.id,new Set())
        const set=codes.get(o.id), serial=JSON.stringify([o.id,a.serial])
        valid(!set.has(a.scaleId) && !reports.has(a.reportId) && (!a.serial || !serials.has(serial)),
          'La balance ou le rapport est déjà compté. Vérifie le rapprochement.')
        set.add(a.scaleId); reports.add(a.reportId)
        if(a.serial)serials.add(serial)
      }
    }
    for(const o of d.orders) {
      if(o.status==='cancelled'){
        const r=o.cancellation
        valid(only(r,'by at reason') && d.users.some(u=>u.id===r.by&&u.role==='bureau') && stamp(r.at) && label(r.reason,300) &&
          !d.visits.some(v=>v.orderId===o.id && (v.work||v.delivery||v.preparations?.length||v.calibrations?.length||
            v.startedAt||v.completedAt||v.done||v.signed)) &&
          !['hours','trips','attachments','lines','billingLines','quotes','reports','invoices','daySheets','expenses','feedback','stock','opportunities']
             .some(k=>(d[k]||[]).some(r=>r.orderId===o.id)) && !d.orders.some(row=>row.sourceOrderId===o.id),
          'Le bon est lié à une intervention ou à une autre opération.')
      }else{
        valid(o.cancellation===undefined)
        if(o.kind==='calibration' && o.status!=='open')
          valid(codes.get(o.id)?.size>=o.scaleCount,'Des balances restent à confirmer.')
      }
    }
    valid(d.signedMail===undefined||Array.isArray(d.signedMail))
    const drafts=new Set()
    for(const r of d.signedMail||[]){
      const ref=d.reports.find(a=>a.id===r.reportId&&a.orderId===r.orderId&&a.status==='signed')
      valid(only(r,'id by at reportId orderId to message') && id(r.id) && !drafts.has(r.id) && stamp(r.at) &&
        ids.users.has(r.by) && ref && (ref.userId===r.by||d.users.some(u=>u.id===r.by&&u.role==='bureau')) &&
        label(r.to,254) && /^[^\s,;<>@]+@[^\s,;<>@]+\.[^\s,;<>@]+$/u.test(r.to) &&
        typeof r.message==='string' && r.message.trim() && r.message.length<=2000,
        'Le brouillon doit désigner le bon signé et une seule adresse.')
      drafts.add(r.id)
    }
    const contracts=new Set(), supplements=new Set()
    for(const line of d.lines)
      valid(byOrder.get(line.orderId)?.kind!=='calibration' && line.ref!=='CDQ-CAL-FLAT',
        'Toute réparation exige un appel de service distinct.')
    for(const l of d.billingLines||[]){
      const o=byOrder.get(l.orderId)
      if(l.ref==='CDQ-CAL-EXTRA'){
        const contract=d.billingLines.find(x=>x.orderId===l.orderId&&x.ref==='CDQ-CAL-FLAT')
        valid(o?.kind==='calibration' && contract && !supplements.has(o.id) &&
          l.clientId===o.clientId && l.visitId===contract.visitId && l.unit==='chaque' && l.version==='excess' &&
          l.qty===(codes.get(o.id)?.size||0)-contract.included && l.qty>0 && l.price===contract.extraPrice,
          'Le supplément ne correspond pas à l’entente et au décompte.')
        supplements.add(o.id)
      }else if(o?.kind==='calibration' || l.ref==='CDQ-CAL-FLAT'){
        valid(o?.kind==='calibration' && l.ref==='CDQ-CAL-FLAT' && !contracts.has(o.id) &&
          o.clientId===l.clientId && parent.get(l.visitId)===o.id && l.qty===1 && l.unit==='chaque' &&
          (l.included===undefined || (integer(l.included)&&l.included<=999999)) &&
          (l.extraPrice==null || (Number.isFinite(l.extraPrice)&&l.extraPrice>=0 && l.extraPrice<=999999 &&
            Math.abs(l.extraPrice*100-Math.round(l.extraPrice*100))<1e-7)) &&
          l.price>0 && l.price<=999999 && Math.abs(l.price*100-Math.round(l.price*100))<1e-7,
          'Un seul forfait du bureau est permis par étalonnage.')
        contracts.add(o.id)
      }
    }
    for (const key of ['expenses','feedback']) {
      for (const x of d[key] || []) {
        valid(ids.users.has(x.userId) && (!x.orderId || ids.orders.has(x.orderId)) &&
          (!x.file || file(x.file)) && typeof x.response === 'string')
        if (key === 'expenses') valid(day(x.date) && integer(x.cents) && x.cents > 0 &&
          ['pending','approved','returned'].includes(x.status) &&
          typeof x.vendor==='string' && typeof x.category==='string','Dépense incomplète.')
        else valid(['pending','closed'].includes(x.status) && typeof x.subject==='string' &&
          typeof x.message==='string','Message incomplet.')
      }
    }
    for (const h of [...d.hours,...d.trips]) {
      valid(parent.has(h.visitId) && day(h.date) && clock(h.start) && clock(h.end) &&
        integer(h.minutes),'Plage de travail invalide.')
    }
    for (const h of d.hours) valid(ids.users.has(h.userId) && (!h.tripId || ids.trips.has(h.tripId)))
    for (const t of d.trips) valid(Array.isArray(t.userIds) && t.userIds.every(u=>ids.users.has(u)) &&
      (!t.vehicleId || ids.vehicles.has(t.vehicleId)) && Number.isFinite(t.km) && t.km >= 0)
    const priced = l => object(l) && id(l.id) && id(l.ref) && ids.orders.has(l.orderId) &&
      Number.isFinite(l.price) && l.price >= 0 && Number.isFinite(l.qty) && l.qty > 0
    for (const l of d.lines.concat(d.billingLines||[])) valid(priced(l),'Ligne de facturation invalide.')
    for (const q of d.quotes) valid(Array.isArray(q.lines) &&
      q.lines.every(l=>priced(l) && l.orderId === q.orderId))
    for (const i of d.invoices) {
      valid(Array.isArray(i.lines) && Array.isArray(i.payments) && integer(i.cents) &&
        i.lines.every(l=>object(l) && id(l.id) && integer(l.amount) && Number.isFinite(l.qty) && l.qty>0) &&
        i.lines.reduce((n,l)=>n+l.amount,0)===i.cents && integer(i.received) && i.received<=i.cents &&
        i.payments.every(p=>object(p) && id(p.id) && integer(p.amount) && typeof p.reference==='string') &&
        i.payments.reduce((n,p)=>n+p.amount,0)===i.received,'Préparation de facture incomplète.')
    }
    for (const s of d.stock||[]) valid(id(s.ref) && Number.isFinite(s.qty) && s.qty>0)
    for (const t of d.tariffs||[]) valid(id(t.ref) && Number.isFinite(t.price) && t.price>=0 && day(t.from))
    for (const r of d.reports) {
      valid(Array.isArray(r.visitIds) && r.visitIds.length &&
        r.visitIds.every(v=>parent.get(v) === r.orderId) &&
        Array.isArray(r.snapshot?.days) && Array.isArray(r.snapshot.previouslySigned) &&
        r.snapshot.days.every(v=>object(v) && r.visitIds.includes(v.id) &&
          ['time','trips','items','docs'].every(k=>Array.isArray(v[k]) && v[k].every(object))),
        'Rapport de service incomplet.')
      valid(['signed','absent','refused'].includes(r.status) &&
        encoded(r.techSig,'image/png') &&
        (r.status !== 'signed' ? !r.clientSig : encoded(r.clientSig,'image/png')),
        'Signature de rapport incomplète.')
    }
    if(checked)checkedFiles=checked
    return d
  }

  async function checksum(data) {
    if (!host.crypto?.subtle) reject('La vérification de la sauvegarde exige un contexte sécurisé.',503)
    const hash = await host.crypto.subtle.digest('SHA-256',encoder.encode(data))
    return Array.from(new Uint8Array(hash), n=>n.toString(16).padStart(2,'0')).join('')
  }

  // V1 reste lisible. V2 conserve un seul fichier JSON, mais isole les pièces
  // pour ne jamais devoir décoder tous les PDF et toutes les photos à la fois.
  const BLOCK = 512 * 1024
  const MAX_ARCHIVE = 128 * 1024 * 1024
  const V2 = '{"kind":"cdq-one-qualification-2","sha256":"'
  const sizeTag = '","bytes":"'
  const header = (digest,size) => V2+digest+sizeTag+String(size).padStart(8,'0')+'","manifest":'
  const headerSize = header('0'.repeat(64),0).length
  const middle = ',"blocks":['
  const damaged = 'Sauvegarde altérée ou incomplète. Le dossier actuel est conservé.'
  const tooLarge = () => reject('Sauvegarde trop volumineuse pour cet appareil. La copie locale est conservée.',413)

  // Conserver l'ordre des pièces, y compris dans les dépenses et les suggestions.
  // Les URL de données validées sont ASCII, donc longueur et taille coïncident.
  function inventory(value) {
    let bytes=0, count=0
    const data=[]
    const index=remap(value,f=>{
      const first=count
      data.push(f.data)
      bytes+=f.data.length
      count+=Math.ceil(f.data.length/BLOCK)
      return {...f,data:{first,length:f.data.length}}
    })
    const json=JSON.stringify(index)
    const indexBytes=encoder.encode(json).length
    return {json,indexBytes,bytes,count,data}
  }
  function localFits(value) {
    const {bytes,indexBytes,count}=inventory(value)
    // Conserver de l'espace pour les empreintes, les délimiteurs et l'en-tête.
    return count<=10000 && indexBytes<=12*1024*1024 && bytes+indexBytes+count*96+512<=MAX_ARCHIVE
  }
  async function pack(value) {
    validate(value)
    const {json,indexBytes,bytes,count,data}=inventory(value)
    const date=new Date().toISOString()
    if(indexBytes+bytes+256<=LIMIT){
      const full=JSON.stringify(value)
      const head=JSON.stringify({kind:KIND,date,sha256:await checksum(full)})
      return new Blob([head.slice(0,-1),',"value":',full,'}'], {type:'application/json'})
    }
    if(indexBytes>LIMIT || bytes+indexBytes>MAX_ARCHIVE || count>10000)tooLarge()
    const parts=[],segments=[]
    for(const file of data){
      for(let pos=0;pos<file.length;pos+=BLOCK){
        const block=file.slice(pos,pos+BLOCK)
        parts.push(await checksum(block))
        // Le contenu a déjà été limité à l'alphabet d'une URL de données.
        segments.push(segments.length?',"' : '"',block,'"')
      }
    }
    const manifest=JSON.stringify({date,parts}).slice(0,-1)+',"value":'+json+'}'
    const size=encoder.encode(manifest).length
    if(size>LIMIT)tooLarge()
    const blob=new Blob([header(await checksum(manifest),size),manifest,middle,...segments,']}'],{type:'application/json'})
    if(blob.size>MAX_ARCHIVE)tooLarge()
    return blob
  }

  async function unpackBlocks(blob,head) {
    let offset=headerSize
    async function take(length){
      valid(integer(length) && offset+length<=blob.size,damaged)
      const chunk=await blob.slice(offset,offset+length).text()
      offset+=length
      valid(encoder.encode(chunk).length===length,damaged)
      return chunk
    }
    const digest=head.slice(V2.length,V2.length+64)
    const start=V2.length+64+sizeTag.length
    const size=Number(head.slice(start,start+8))
    valid(integer(size)&&size>0&&size<=LIMIT&&head===header(digest,size),damaged)
    const raw=await take(size)
    valid(await checksum(raw)===digest && await take(middle.length)===middle,damaged)
    const {date,parts,value}=JSON.parse(raw)
    valid(typeof date==='string' && object(value) && Array.isArray(parts) && parts.length<=10000,damaged)
    let i=0
    for(const f of documents(value)){
      valid(f.data?.first===i&&integer(f.data.length)&&f.data.length>0&&f.data.length<=MAX_ARCHIVE,damaged)
      const blocks=[]
      for(let left=f.data.length;left>0;left-=BLOCK){
        const n=Math.min(BLOCK,left)
        valid(i<parts.length,damaged)
        const field=await take(n+(i?3:2))
        const block=field.slice(i?2:1,-1)
        valid(field.startsWith(i?',"' : '"')&&field.endsWith('"')&&block.length===n&&
          await checksum(block)===parts[i],damaged)
        blocks.push(block)
        i++
      }
      f.data=blocks.join('')
    }
    valid(i===parts.length && await take(2)===']}' && offset===blob.size,damaged)
    return validate(value)
  }

  async function open(file) {
    const blob=typeof file==='string'?new Blob([file]):file
    valid(integer(blob?.size) && blob.size>0)
    if(blob.size>MAX_ARCHIVE || (blob.size>LIMIT && typeof blob.slice!=='function'))tooLarge()
    let archive
    try {
      if(blob.size>=headerSize&&typeof blob.slice==='function'){
        const head=await blob.slice(0,headerSize).text()
        if(head.startsWith(V2))return await unpackBlocks(blob,head)
      }
      if(blob.size>LIMIT)tooLarge()
      archive=JSON.parse(await blob.text())
    } catch(e) {
      if(e?.code==='ONE_413'||e?.code==='ONE_503'||e?.code==='ONE_422')throw e
      reject(damaged)
    }
    valid(archive?.kind === KIND && object(archive.value), 'Cette sauvegarde ne provient pas de CDQ One en essai.')
    const value = validate(archive.value)
    valid(archive.sha256 === await checksum(JSON.stringify(value)), damaged)
    return value
  }

  function enabled() {
    const bridge = host.CDQOneQualification
    return host.location?.protocol === 'https:' && bridge?.stage === 'qualification' &&
      typeof bridge.authorize === 'function'
  }

  const messages = {
    401:'La session d’essai a expiré.',
    403:'Cette session ne permet pas cette opération.',
    409:'Une autre version existe. La copie locale a été conservée.',
    413:'Échange supérieur à 8 Mio. Conservez une sauvegarde locale.',
    422:'Le serveur a refusé le format du dossier.'
  }

  let previewIdentity
  function previewAllowed(scope){
    return !!scope&&!!previewIdentity&&previewIdentity.actor===scope.actor&&
      previewIdentity.role===scope.role&&previewIdentity.space===scope.space&&previewIdentity.until>Date.now()
  }
  const previewRemaining=scope=>previewAllowed(scope)?previewIdentity.until-Date.now():0
  async function verifySigned(scope,rev,r,draft,cc) {
    valid(previewAllowed(scope)&&integer(rev)&&rev>0&&r.status==='signed'&&
      draft?.reportId===r.id&&draft.by===scope.actor)
    const path='/cdq-one/qualification/team?signed-'
    const original=await checksum(JSON.stringify([r.id,r.orderId,r.number,r.name,r.clientSig,r.clientAt,
      r.tech,r.techSig,r.techAt,r.comment,r.reason,r.snapshot]))
    const version=await checksum(JSON.stringify([draft.id,draft.at,draft.to,draft.message,cc]))
    const read=async (name,fields={})=>{
      const data=await request(JSON.stringify({report:r.id,rev,...fields}),scope,path+name)
      valid(data.role===scope.role&&data.rev===rev&&data.report===r.id&&data.privatePreview===true&&
        data.fingerprint===original&&typeof data.proof==='string'&&/^[a-f0-9]{64}$/.test(data.proof))
      return data
    }
    const metadata=await read('preview')
    valid(metadata.draft===version&&integer(metadata.published)&&typeof metadata.subject==='string'&&
      typeof metadata.qr==='string'&&metadata.qr.length<=100000&&/^data:image\/gif;base64,[A-Za-z0-9+/]+={0,2}$/.test(metadata.qr))
    const copy=await read('copy',{proof:metadata.proof})
    valid(copy.proof===metadata.proof&&previewAllowed(scope))
    return {qr:metadata.qr,published:metadata.published,subject:metadata.subject}
  }
  async function authorization() {
    if (!enabled()) reject('La synchronisation de qualification est désactivée.',503)
    const auth = await host.CDQOneQualification.authorize()
    if (!id(auth?.actor) || !id(auth?.space) || !/^[\w-]{40,128}$/.test(auth?.token || ''))
      reject(messages[401],401)
    previewIdentity=auth.signedPreview===true?
      {actor:auth.actor,space:auth.space,role:auth.role,until:auth.expiresAt}:null
    host.cdqOneReferences3028?.(auth)
    return auth
  }

  async function scope() {
    const {actor,space} = await authorization()
    return {actor,space}
  }

  async function request(body,expected,path=endpoint) {
    const auth = await authorization()
    if (expected && (expected.actor !== auth.actor || expected.space !== auth.space || (expected.role && expected.role !== auth.role)))
      reject('La session a changé. Aucun transfert effectué.',403)
    const controller = new AbortController()
    const timer = setTimeout(()=>controller.abort(),18000)
    let response, data
    try {
      response = await host.CDQOneQualification.dispatch(path,{
        method:body ? 'POST' : 'GET', mode:'same-origin', redirect:'error',
        cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal,
        headers:{'Content-Type':'application/json','Authorization':'Bearer ' + auth.token,
          'X-One-Space':auth.space,'X-One-Actor':auth.actor}, body
      })
      if (response.ok) data = await response.json()
    } catch (e) {
      if(e.status===401||e.status===403)throw e
      throw Object.assign(Error('Serveur d’équipe indisponible. La copie locale est conservée.'),
        {status:503,code:'ONE_503',transportInterrupted:true})
    } finally {
      clearTimeout(timer)
    }
    if (!response.ok) reject(messages[response.status] || 'Échange de qualification refusé.',response.status)
    valid(data?.stage === 'cdq-one-v1' && data.space === auth.space &&
      data.actor === auth.actor && integer(data.rev),'Réponse du serveur non reconnue.')
    return data
  }

  async function pull(expected) {
    const d = await request(undefined,expected)
    if (d.rev) {
      validate(d.value)
      valid(d.digest === await checksum(JSON.stringify(d.value)), 'Document reçu incomplet.')
    } else valid(d.value === null)
    return {rev:d.rev, value:d.value}
  }

  async function push(value,{base,requestId,scope:expected}) {
    valid(integer(base) && typeof requestId === 'string' && /^[A-Za-z0-9_-]{8,128}$/.test(requestId))
    const json = JSON.stringify(validate(value))
    const body = JSON.stringify({base,requestId}).slice(0,-1) + ',"value":' + json + '}'
    if (encoder.encode(body).length > WIRE) reject(messages[413],413)
    const d = await request(body,expected)
    valid(d.rev === base+1 && d.requestId === requestId && d.digest === await checksum(json),
      'Le reçu ne correspond pas à l’envoi. Conservez la copie locale.')
    return {rev:d.rev,requestId}
  }

  async function teamScope(){
    const {space,actor,role}=await authorization()
    valid(role==='bureau'||role==='terrain','Profil d’équipe non reconnu.')
    return {space,actor,role}
  }
  // En qualification d'équipe, le registre contient les références, et
  // chaque appareil conserve la version complète pour le travail hors ligne.
  const separateFiles=()=>host.CDQOneQualification?.separateFiles===true
  const pointer=s=>typeof s==='string' && /^cdq1:[a-f0-9]{64}$/.test(s)
  // Un seul ordre pour l'index des fichiers et la relecture de leurs blocs.
  const collections=['feedback','expenses','equipmentRequests','partRequests']
  const documents=d=>[...d.attachments,...collections.flatMap(k=>(d[k]||[]).map(x=>x.file).filter(Boolean))]
  function remap(d,convert){
    const next={...d,attachments:d.attachments.map(convert)}
    for(const key of collections)if(d[key])
      next[key]=d[key].map(x=>x.file?{...x,file:convert(x.file)}:x)
    return next
  }
  function metadata(d){return remap(d,f=>({...f,data:'cdq1:'+'0'.repeat(64)}))}
  // Une référence par contenu de la vue active. Remplacer l'index au
  // changement de vue pour ne pas conserver les fichiers retirés. Un cache
  // tournant trop court renverrait tout le lot lors de chaque sauvegarde.
  let cache=new Map()
  // Un rebasage peut temporairement masquer les fichiers du brouillon.
  // Garder seulement leurs empreintes jusqu'au reçu transactionnel.
  const deposited=new Set()
  const fileKey=(expected,h)=>JSON.stringify([expected.space,expected.actor,expected.role,h])
  // Après réouverture, seule la version déjà confirmée peut réamorcer
  // l’index. Le brouillon en attente ne constitue jamais un reçu.
  async function confirmedFiles(expected,value){
    if(!separateFiles()||!value)return
    const next=new Map()
    for(const f of documents(value)){
      const h=await checksum(f.data)
      next.set(fileKey(expected,h),f.data)
    }
    cache=next
  }
  // Une file par échange, bornée pour ne pas saturer le téléphone. Après
  // une panne, attendre les autres requêtes déjà parties avant la reprise.
  async function transfer(rows,fn){
    let cursor=0,failure
    async function run(){
      while(!failure && cursor<rows.length){
        const row=rows[cursor++]
        try{await fn(row)}catch(e){
          if(!failure||e.status===401||e.status===403)failure=e
        }
      }
    }
    await Promise.all(Array.from({length:Math.min(3,rows.length)},run))
    if(failure)throw failure
  }
  async function compact(expected,value,path){
    const refs=new Map(),next=new Map(),known=new Map()
    for(const [key,text] of cache)known.set(text,JSON.parse(key)[3])
    // Les clés sont recalculées pour la session courante. Un contenu déjà
    // haché ne remplace jamais le reçu de dépôt d'une autre identité.
    await transfer([...new Set(documents(value).map(f=>f.data))],async text=>{
      const h=known.get(text)||await checksum(text),k=fileKey(expected,h)
      if(cache.get(k)!==text && !deposited.has(k)){
        const r=await request(JSON.stringify({data:text}),expected,path+'?file='+h)
        valid(r.role===expected.role&&r.hash===h&&r.length===text.length,
          'Fichier sans reçu valide. La copie locale est conservée.')
        deposited.add(k)
      }
      next.set(k,text)
      refs.set(text,'cdq1:'+h)
    })
    cache=next
    return remap(value,f=>({...f,data:refs.get(f.data)}))
  }
  async function restore(expected,d,path){
    const rows=documents(d).filter(f=>pointer(f.data))
    const pending=[...new Set(rows.map(f=>f.data.slice(5)))]
    const next=new Map()
    await transfer(pending,async h=>{
      const k=fileKey(expected,h)
      let s=cache.get(k)
      if(s===undefined){
        const r=await request(undefined,expected,path+'?file='+h)
        valid(r.role===expected.role && r.hash===h && typeof r.data==='string' &&
          await checksum(r.data)===h,'Fichier incomplet. La copie locale est conservée.')
        s=r.data
      }
      next.set(k,s)
    })
    for(const f of rows)f.data=next.get(fileKey(expected,f.data.slice(5)))
    cache=next
  }
  async function signal(expected,requestId,reason,orderId){
    valid(expected.role==='terrain')
    const reply=await request(JSON.stringify({requestId,reason,orderId}),expected,
      '/cdq-one/qualification/team?signal')
    valid(reply.role===expected.role && reply.signaled===true)
  }
  async function exchange(expected,op,since){
    const path='/cdq-one/qualification/team'
    if(op&&separateFiles())op={...op,value:await compact(expected,op.value,path)}
    const body=op ? JSON.stringify(op) : undefined
    if(body && encoder.encode(body).length>WIRE)reject(messages[413],413)
    let d
    try{
      d=await request(body,expected,path+(!op&&since?'?since='+since:''))
    }catch(e){
      // En cas d'indisponibilité, pouvoir restituer une pièce non durable
      // avec le même identifiant de transaction. Une révision concurrente
      // ne justifie pas de renvoyer les octets déjà vérifiés.
      if(op && e.status===503 && !e.transportInterrupted){deposited.clear();cache.clear()}
      throw e
    }
    valid(d.role===expected.role,'Le profil de la session a changé.')
    if(op){
      valid(d.rev===op.base+1 && d.requestId===op.requestId &&
        d.digest===await checksum(JSON.stringify(op.value)), 'Accusé de réception incomplet.')
      deposited.clear()
    }else if(d.unchanged)valid(since>0 && d.rev===since)
    else if(d.rev){
      valid(d.digest===await checksum(JSON.stringify(d.value)), 'Dossier d’équipe incomplet.')
      await restore(expected,d.value,path)
      validate(d.value)
      valid(d.value.users.some(u=>u.id===expected.actor && u.role===expected.role && u.active!==false),
        'Le compte ne fait plus partie de cette équipe.')
    }else valid(d.value===null)
    return d
  }
  const api = Object.freeze({pack,open,validate,localFits,enabled,push,pull,scope,teamScope,exchange,signal,metadata,separateFiles,confirmedFiles,documents,pointer,previewAllowed,previewRemaining,verifySigned})
  if (host.One) host.One.sync = api
  else host.CDQOneSync = api // Worker et tests isolés
})()
