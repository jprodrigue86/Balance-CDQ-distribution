// Les constats restent dans le bon. Le forfait, réservé au Bureau, ne
// figure ni au catalogue commun ni dans le rapport soumis à la signature.
;(() => {
  'use strict'
  const O=window.One
  const {db,esc,office,who,order,visit,act,save,redraw,confirmAsk,icon}=O
  const sheets=o=>db().attachments.filter(a=>a.orderId===o.id && a.scaleId)
  function missing(o){
    if(o?.kind!=='calibration')return ''
    const n=o.scaleCount-sheets(o).length
    return n>0?'Joindre les rapports d’étalonnage · '+n+' en attente':''
  }
  const flat=o=>(db().billingLines||[]).find(l=>l.orderId===o.id && l.ref==='CDQ-CAL-FLAT')
  const field=id=>document.getElementById('one-'+id)
  const editable=o=>office()&&o.status!=='closed'&&!db().invoices.some(i=>i.orderId===o.id)
  function panel(o,v){
    if(o.kind!=='calibration'||!v||v.orderId!==o.id)return ''
    const rows=sheets(o)
    const canAttach=o.status==='open'&&!O.signed(o.id,v.id)&&(office()||v.userIds.includes(who().id))
    const canAdd=canAttach && rows.length<o.scaleCount
    const line=office()&&flat(o)
    const rates=editable(o)
    return '<div class="card stack" id="one-mandate" data-visit="'+esc(v.id)+'"><div class="split"><strong>Rapports d’étalonnage</strong><span class="badge">'+rows.length+' / '+o.scaleCount+'</span></div>'+
      rows.map(f=>'<a class="btn small" data-scale="'+esc(f.scaleId)+'" data-act="fileOne" data-id="'+esc(f.id)+'" href="#">'+icon('pdf')+esc(f.scaleId)+' · PDF'+icon('download')+'</a>').join('')+
      (canAdd?'<label class="field">Identifiant de la balance<input id="one-scale" maxlength="60" autocomplete="off"></label>'+
        '<label class="field">Rapport rempli en PDF<input id="one-pdf" type="file" accept="application/pdf,.pdf" style="max-width:100%"></label>'+
        '<button id="one-scale-save" type="button" data-act="scaleSave" class="btn primary">'+icon('add')+'Joindre le rapport</button>':'')+
      (canAttach&&rows.some(f=>f.visitId===v.id)?'<small>Pour remplacer un PDF avant la signature, retire-le dans Intervention, puis joins la nouvelle version.</small>':'')+
      (rates||line?'<div class="stack"><strong>Forfait du bureau · avant taxes</strong>'+
        (rates?'<label class="field">Montant négocié en CAD<input id="one-flat" inputmode="decimal" value="'+(line?esc(line.price):'')+'"></label>'+
          '<button id="one-flat-save" type="button" data-act="calFlat" class="btn">'+icon('save')+'Enregistrer le forfait</button>':esc(O.money(line.price)))+
        '<small>Ce montant reste au bureau. La réparation se facture sur un autre bon.</small></div>':'')+'</div>'
  }
  function current(){
    const {order:oid,visit:vid}=O.current().params
    const o=order(oid),v=visit(vid||field('mandate')?.dataset.visit)
    if(!o||!O.canSee(oid)||o.kind!=='calibration'||!v||v.orderId!==oid)throw Error('Rouvre la visite.')
    return {o,v}
  }
  act('scaleSave',async()=>{
    const {o,v}=current()
    if(o.status!=='open'|| O.signed(o.id,v.id)||!(office()||v.userIds.includes(who().id)))throw Error('Visite verrouillée.')
    const code=field('scale').value.trim().normalize('NFC').toUpperCase()
    const file=field('pdf').files[0]
    if(!code || !file || file.type!=='application/pdf')throw Error('Indique la balance et choisis son rapport PDF.')
    if(sheets(o).some(f=>f.scaleId===code))throw Error('Un rapport est déjà lié à cette balance.')
    const f=await O.readFile(file,o.id,v.id)
    if(db().attachments.some(a=>a.orderId===o.id&&a.data===f.data))throw Error('Ce PDF est déjà joint au bon.')
    db().attachments.push({...f,scaleId:code,include:true})
    await save('Rapport d’étalonnage · '+o.number+' · '+code)
    redraw()
  })
  act('calFlat',async()=>{
    const {o,v}=current()
    if(!editable(o))throw Error('Forfait verrouillé.')
    const amount=field('flat').value.trim().replace(',','.')
    if(!/^\d{1,6}(\.\d{1,2})?$/.test(amount)||+amount<=0||+amount>999999)throw Error('Vérifie le montant du forfait.')
    if(!await confirmAsk('Confirmer le forfait de '+O.money(+amount)+' ?',o.number+' · Étalonnage seulement.'))return
    const before=flat(o)
    const l={id:before?.id||O.uid('flat'),ref:'CDQ-CAL-FLAT',orderId:o.id,clientId:o.clientId,
      visitId:before?.visitId||v.id,name:'Forfait d’étalonnage',detail:'',ugs:'CDQ-CAL-FLAT',qty:1,unit:'chaque',
      price:+amount,date:before?.date||v.date,version:'flat',extra:true,at:new Date().toISOString(),by:who().id}
    if(before)Object.assign(before,l)
    else (db().billingLines ||= []).push(l)
    await save('Forfait d’étalonnage · '+o.number)
    redraw()
  })
  O.calibrations={panel,missing}
})()
