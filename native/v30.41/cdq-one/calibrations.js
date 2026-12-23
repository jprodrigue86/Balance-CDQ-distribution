// Le suivi se fait avec un reçu d’Étalonnage et le repère de la balance.
// Les anciens PDF restent lisibles. Aucune copie ne passe dans un nouveau bon.
;(() => {
  'use strict'
  const O=window.One
  const {db,esc,office,who,order,visit,act,save,redraw,confirmAsk,button,toast}=O
  const field=id=>document.getElementById('one-'+id)
  const flat=o=>(db().billingLines||[]).find(l=>l.orderId===o.id && l.ref==='CDQ-CAL-FLAT')
  const editable=o=>office()&&!['closed','cancelled'].includes(o.status)&&!db().invoices.some(i=>i.orderId===o.id)
  const status=r=>r.conformity==='nonconforming'?'Non conforme':r.conformity==='conforming'?'Conforme':'Historique'
  function sheets(o){
    const all=db().visits.filter(v=>v.orderId===o.id).flatMap(v=>(v.calibrations||[]).map(r=>({...r,visitId:v.id})))
    const previous=db().attachments.filter(a=>a.orderId===o.id&&a.scaleId).map(a=>({scaleId:a.scaleId,visitId:a.visitId}))
    return [...previous,...all]
  }
  function missing(o){
    if(o?.kind!=='calibration'||o.status==='cancelled')return ''
    const n=o.scaleCount-sheets(o).length
    return n>0?'Balances à confirmer dans Étalonnage · '+n:''
  }
  function settlement(o){
    if(!office()||o.kind!=='calibration')return null
    const line=flat(o), receipts=sheets(o), count=receipts.length
    const duplicate=['scaleId','reportId','serial'].some(k=>{
      const ids=receipts.map(r=>r[k]).filter(Boolean)
      return new Set(ids).size!==ids.length
    })
    const included=line?.included??null, unit=line?.extraPrice??null
    const extras=included===null?null:Math.max(0,count-included)
    const validRate=n=>Number.isFinite(n)&&n>=0&&n<=999999&&Math.abs(n*100-Math.round(n*100))<1e-7
    const blocked=duplicate||!line||!validRate(line.price)||!line.price||!Number.isInteger(included)||included<0||
      included>999999||(extras>0&&!validRate(unit))
    const cents=blocked?null:extras?extras*Math.round(unit*100):0
    return {count,included,extras,unit,blocked,delta:blocked?null:cents/100,
      total:blocked?null:(Math.round(line.price*100)+cents)/100}
  }
  // Lecture seule. Une visite peut avoir été signée après la saisie du forfait.
  // Le montant estimé ne crée aucune ligne dans le bon ou dans une préparation.
  function supplement(o,t,previous){
    if(!office()||o.kind!=='calibration'||o.noBill||!['review','approved','closed'].includes(o.status)||
      !t||t.blocked||!t.extras||(db().billingLines||[]).some(l=>l.orderId===o.id&&l.ref==='CDQ-CAL-EXTRA'))return null
    const line=flat(o)
    if(!line)return null
    const prior=previous.find(l=>l.ref==='CDQ-CAL-EXTRA')
    return {id:prior?.id||'estimate-'+line.id,ref:'CDQ-CAL-EXTRA',orderId:o.id,clientId:o.clientId,
      visitId:line.visitId,name:'Balances supplémentaires',detail:t.included+' comprises au forfait',
      ugs:'CDQ-CAL-EXTRA',qty:t.extras,unit:'chaque',price:t.unit,date:line.date,version:'excess',
      extra:true,projected:true}
  }
  // Préparation déclenchée seulement avec une tarification autorisée au Bureau.
  // Une ligne déjà facturée ou un forfait déjà signé n'est jamais réécrit.
  function refresh(o){
    if(!editable(o)||o.kind!=='calibration')return
    const line=flat(o), t=settlement(o), rows=db().billingLines||[]
    const index=rows.findIndex(l=>l.orderId===o.id&&l.ref==='CDQ-CAL-EXTRA')
    if(t.blocked||!t.extras||!['review','approved'].includes(o.status)){
      if(index>=0)rows.splice(index,1)
      return
    }
    const before=rows[index]
    if(before && before.qty===t.extras && before.price===t.unit && before.visitId===line.visitId)return
    const next={id:before?.id||O.uid('sup'),ref:'CDQ-CAL-EXTRA',orderId:o.id,clientId:o.clientId,
      visitId:line.visitId,name:'Balances supplémentaires',detail:t.included+' comprises au forfait',
      ugs:'CDQ-CAL-EXTRA',qty:t.extras,unit:'chaque',price:t.unit,date:line.date,version:'excess',
      extra:true,at:new Date().toISOString(),by:who().id}
    if(index<0)rows.push(next)
    else rows[index]=next
  }
  function panel(o,v){
    if(o.kind!=='calibration'||!v||v.orderId!==o.id)return ''
    const rows=sheets(o), count=rows.length
    const canLink=o.status==='open'&&!O.signed(o.id,v.id)&&(office()||v.userIds.includes(who().id))
    const line=office()&&flat(o), t=office()&&settlement(o)
    const rates=editable(o)
    const recap=rows.map(r=>'<li>'+esc(r.scaleId)+' · '+status(r)+' · '+esc(O.fmtDate(visit(r.visitId)?.date||v.date))+
      (r.revision?' · rév. '+r.revision:'')+'</li>').join('')
    const progress=count+' confirmée'+(count===1?'':'s')+' · '+o.scaleCount+' annoncée'+(o.scaleCount===1?'':'s')
    return '<div class="card stack" id="one-mandate" data-visit="'+esc(v.id)+'"><div class="split"><strong>Balances du bon</strong><span class="badge">'+progress+'</span></div>'+
      (recap?'<details><summary>Résultats par visite</summary><ul>'+recap+'</ul></details>':'')+
      (canLink?'<small>Enregistre le rapport final dans Étalonnage, puis confirme la balance de cette visite. Le PDF reste dans CDQ Drive.</small>'+
        button('Étalonnage du client','oneCompany',{},'','etal')+
        button('Relever les résultats enregistrés','calReceipts',{},'primary','list')+
        '<div id="one-receipts" class="stack" aria-live="polite"></div>':'')+
      (rates||line?'<details><summary>Forfait du Bureau · avant taxes</summary><div class="stack">'+
        (rates?'<label class="field">Montant négocié en CAD<input id="one-flat" inputmode="decimal" value="'+esc(line?.price??'')+'"></label>'+
          '<label class="field">Balances incluses dans l’entente<input id="one-included" inputmode="numeric" value="'+esc(line?.included??'')+'"></label>'+
          '<label class="field">Tarif par balance supplémentaire<input id="one-extra" inputmode="decimal" value="'+esc(line?.extraPrice??'')+'" placeholder="À confirmer"></label>'+
          button('Enregistrer le forfait','calFlat',{},'','save'):esc(O.money(line.price)))+
        (t.blocked?'<small class="warn">Vérifie le forfait, la quantité incluse et le tarif des suppléments.</small>':
          '<strong>Estimation interne · '+(t.extras?t.extras+' × '+esc(O.money(t.unit))+' = '+esc(O.money(t.delta)):'Aucun supplément')+
          ' · Total '+esc(O.money(t.total))+'</strong>')+
        '<small>Les montants restent au Bureau. La réparation exige un autre bon.</small></div></details>':'')+'</div>'
  }
  function current(){
    const {order:oid,visit:vid}=O.current().params
    const o=order(oid),v=visit(vid||field('mandate')?.dataset.visit)
    if(!o||!O.canSee(oid)||o.kind!=='calibration'||!v||v.orderId!==oid)throw Error('Rouvre la visite.')
    return {o,v}
  }
  const valid=(o,v,actor,el)=>el.isConnected && O.current().name==='order' && who().id===actor &&
    o.status==='open' && order(o.id)===o && visit(v.id)===v && O.canSee(o.id) &&
    !O.signed(o.id,v.id) && (office()||v.userIds.includes(actor)) && field('mandate')?.dataset.visit===v.id
  const receipts=(v,id)=>parent.CDQOneQualification.calibrationReceipts(window,v.id,id)
  act('calReceipts',async el=>{
    const {o,v}=current(), actor=who().id, box=field('receipts')
    if(!valid(o,v,actor,el)||el.disabled)return
    el.disabled=true
    try {
      box.textContent='Lecture des confirmations de cet appareil…'
      const rows=await receipts(v)
      if(!valid(o,v,actor,el))return
      box.innerHTML=rows.length?'<label class="field">Rapport de la visite<select id="one-receipt"><option value="">Choisir un résultat</option>'+
        rows.map(r=>'<option value="'+esc(r.reportId)+'" data-revision="'+esc(r.revision)+'">'+esc(r.name)+' · rév. '+esc(r.revision)+'</option>').join('')+
        '</select></label>'+button('Vérifier le résultat','calLink',{},'','select-all'):
        '<small>Aucun reçu confirmé sur cet appareil. Ouvre le rapport de la visite dans Étalonnage et vérifie sa synchronisation.</small>'
    }catch{box.textContent='Résultats indisponibles. Vérifie la session et la synchronisation de cette visite.'}
    finally{el.disabled=false}
  })
  act('calLink',async el=>{
    const {o,v}=current(), actor=who().id, input=field('receipt')
    if(!valid(o,v,actor,el)||el.disabled||!input?.value)return
    const id=input.value, rev=Number(input.selectedOptions[0].dataset.revision)
    el.disabled=true
    try{
      const r=await receipts(v,id)
      if(!valid(o,v,actor,el)||!r||r.clientId!==o.clientId||r.reportId!==id||r.revision!==rev||r.date!==v.date)
        throw Error('Vérifie la date de visite, le repère, la conformité finale et la synchronisation du rapport.')
      const previous=sheets(o).find(s=>s.reportId===id)
      if(previous&&(previous.visitId!==v.id||previous.scaleId!==r.scaleId||previous.serial!==r.serial))
        throw Error('Le rapport est déjà inscrit. Vérifie sa visite et son repère avec le Bureau.')
      if(previous&&previous.revision>=rev)return toast('Cette révision est déjà comptée.')
      if(db().visits.some(other=>other.orderId!==o.id&&other.calibrations?.some(c=>c.reportId===id)) ||
         sheets(o).some(s=>s.reportId!==id&&(s.scaleId===r.scaleId||r.serial&&s.serial===r.serial)))
        throw Error('Cette balance ou ce rapport est déjà enregistré. Les deux dossiers sont conservés.')
      if(!await confirmAsk(previous?'Actualiser le résultat sans recompter la balance ?':'Confirmer cette balance ?',
        [o.number,O.fmtDate(v.date),r.scaleId,r.serial,status(r),'rév. '+rev].filter(Boolean).join(' · ')))return
      const check=await receipts(v,id)
      if(!valid(o,v,actor,el)||JSON.stringify(check)!==JSON.stringify(r))throw Error('Le résultat a changé. Relis les confirmations.')
      const row={...r,by:actor,at:new Date().toISOString()}
      const list=v.calibrations ||= []
      if(previous)list[list.findIndex(s=>s.reportId===id)]=row
      else list.push(row)
      await save('Décompte des balances · '+o.number)
      redraw()
      toast('Résultat enregistré sur ce bon.')
    }finally{el.disabled=false}
  })
  act('calFlat',async()=>{
    const {o,v}=current()
    if(!editable(o))throw Error('Forfait verrouillé.')
    const amount=field('flat').value.trim().replace(',','.')
    const inc=field('included').value.trim(), unit=field('extra').value.trim().replace(',','.')
    const rate=/^\d{1,6}(\.\d{1,2})?$/
    if(!rate.test(amount)||+amount<=0||+amount>999999||!/^\d{1,6}$/.test(inc)||
      unit&&(!rate.test(unit)||+unit>999999))throw Error('Vérifie le montant, le nombre inclus et le tarif.')
    if(!await confirmAsk('Confirmer le forfait de '+O.money(+amount)+' ?',o.number+' · '+inc+' balance(s) incluse(s).'))return
    if(!editable(o)||order(o.id)!==o||visit(v.id)!==v||!field('mandate'))throw Error('Rouvre le bon.')
    const before=flat(o)
    const l={id:before?.id||O.uid('flat'),ref:'CDQ-CAL-FLAT',orderId:o.id,clientId:o.clientId,
      visitId:before?.visitId||v.id,name:'Forfait d’étalonnage',detail:'',ugs:'CDQ-CAL-FLAT',qty:1,unit:'chaque',
      price:+amount,included:+inc,extraPrice:unit===''?null:+unit,date:before?.date||v.date,version:'flat',extra:true,at:new Date().toISOString(),by:who().id}
    if(before)Object.assign(before,l)
    else (db().billingLines ||= []).push(l)
    refresh(o)
    await save('Forfait d’étalonnage · '+o.number)
    redraw()
  })
  O.calibrations={panel,missing,settlement,supplement,refresh,sheets}
})()
