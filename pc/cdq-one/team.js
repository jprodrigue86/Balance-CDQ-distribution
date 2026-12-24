// Synchronisation de l'équipe de qualification. L'hôte fournit une identité,
// jamais un profil sélectionné dans le dossier. Les jetons ne sont pas stockés.
;(() => {
  'use strict'
  const O = globalThis.One
  // Les pièces sont des chaînes immuables. Ne pas les recopier dans une
  // chaîne JSON géante pour comparer deux instantanés, y compris au repos.
  function same(a,b){
    if(a===b)return true
    if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false
    const x=Object.keys(a),y=Object.keys(b)
    return x.length===y.length&&x.every((k,i)=>k===y[i]&&same(a[k],b[k]))
  }
  const copy = O?.copy || (o=>JSON.parse(JSON.stringify(o)))
  const collision = key=>{throw Object.assign(Error('Modifications concurrentes.'),{collection:key})}

  // Fusion prudente à trois versions. Conserver les suppressions et l'ordre
  // du journal. Ne jamais choisir entre deux éditions du même enregistrement.
  function merge(original,local,other){
    // Une facture et sa ligne source peuvent changer dans deux tables
    // différentes. Ne pas les assembler implicitement sur le même bon.
    function personalHour(h){
      return !h.tripId && ['work','internal'].includes(h.kind) &&
        original.orders.some(o=>o.id===h.orderId && o.status==='open') &&
        original.visits.some(v=>v.id===h.visitId && v.orderId===h.orderId && v.userIds.includes(h.userId)) &&
        !original.reports.some(r=>r.visitIds.includes(h.visitId)) &&
        !original.daySheets?.some(s=>s.visitId===h.visitId && s.userId===h.userId && s.done)
    }
    function touched(v){
      const locked=new Set(), additions=new Set()
      for(const table of ['orders','visits','hours','trips','lines','stock','quotes','reports',
        'daySheets','hourApprovals','attachments','billingLines','invoices','tariffs','customItems','clients']){
        const byId=d=>new Map((d[table]||[]).map(a=>[a.id,a]))
        const prev=byId(original), now=byId(v)
        for(const id of new Set([...prev.keys(),...now.keys()])){
          const a=prev.get(id), b=now.get(id)
          if(same(a,b))continue
          for(const row of [a,b].filter(Boolean)){
            // Seuls deux ajouts indépendants peuvent partager une clé. Toute
            // édition, signature, clôture ou modification de tarif reste exclusive.
            if(row.orderId || table==='orders'){
              const keys=table==='hours' && !a && personalHour(row)?additions:locked
              keys.add('bon:'+(row.orderId||row.id))
            }
            if(['hours','trips','hourApprovals'].includes(table))
              for(const u of row.userIds||[row.userId])locked.add('temps:'+u)
            if(['lines','tariffs','stock','billingLines','customItems'].includes(table)){
              // Une réception déjà inscrite par le Bureau peut rendre possible
              // un retrait en attente. Deux réceptions restent exclusives.
              const received=table==='stock' && v===other && !row.from && row.to && !row.lineId
              const append=!a && (received||table==='lines'||(table==='stock' && row.from && !row.to))
              const keys=append?additions:locked
              keys.add('référence:'+(table==='customItems'?row.id:row.ref))
              locked.add(table+':'+id)
            }
            if(table==='clients')locked.add('client:'+id)
          }
        }
      }
      return {locked,additions}
    }
    const theirs=touched(other), ours=touched(local)
    for(const k of ours.locked)if(theirs.locked.has(k)||theirs.additions.has(k))collision(k)
    for(const k of ours.additions)if(theirs.locked.has(k))collision(k)
    const out={...other}
    for(const key of new Set([...Object.keys(original),...Object.keys(local)])){
      if(key==='revision' || same(original[key],local[key])) continue
      if(same(original[key],other[key]) || same(other[key],local[key])){
        if(local[key]===undefined) delete out[key]
        else out[key]=local[key]
        continue
      }
      const maps=[original,local,other].map(v=>{
        const rows=v[key]??[]
        if(!Array.isArray(rows)||rows.some(x=>!x.id))collision(key)
        const m=new Map(rows.map(r=>[r.id,r]))
        if(m.size!==rows.length)collision(key)
        return m
      })
      const [before,ours,theirs]=maps
      const result=new Map(theirs)
      const insert=[]
      for(const id of new Set([...ours.keys(),...before.keys()])){
        const b=before.get(id),a=ours.get(id),c=theirs.get(id)
        if(same(a,b)||same(a,c))continue
        if(!same(b,c))collision(key)
        if(!a)result.delete(id)
        else if(!b)insert.push(a)
        else result.set(id,a)
      }
      out[key]=['notices','audit'].includes(key)?insert.concat([...result.values()]):[...result.values(),...insert]
    }
    // Deux premiers enregistrements hors ligne peuvent avoir des identifiants différents.
    for(const [collection,field] of [['signedMail','reportId'],['equipmentOffers','requestId']]){
      const pairs=new Set()
      for(const d of out[collection]||[]){
        const pair=JSON.stringify([d.by,d[field]])
        if(pairs.has(pair))collision(collection)
        pairs.add(pair)
      }
    }
    // Deux visites distinctes peuvent devenir incompatibles uniquement à la
    // fusion. Appliquer les mêmes bornes que le calendrier du serveur.
    const agenda=new Map()
    for(const v of out.visits||[]){
      const start=Date.parse(v.date+'T'+v.start+':00Z')
      const end=Date.parse(v.date+'T'+v.end+':00Z')+(v.end<v.start?86400000:0)
      if(!(start<end))collision('visits')
      for(const key of [...v.userIds.map(u=>'user/'+u),...v.vehicleIds.map(a=>'vehicle/'+a)]){
        if(!agenda.has(key))agenda.set(key,[])
        agenda.get(key).push({start,end})
      }
    }
    for(const slots of agenda.values()){
      slots.sort((a,b)=>a.start-b.start)
      if(slots.some((x,i)=>i>0 && slots[i-1].end>x.start))collision('visits')
    }
    // Un retrait de la même pièce sur deux bons peut passer seulement si
    // chaque emplacement le permet. Le Worker revérifie le registre complet.
    const balances=new Map()
    for(const m of out.stock||[]){
      const key='référence:'+m.ref
      if(!ours.additions.has(key)||!theirs.additions.has(key))continue
      for(const [location,delta] of [[m.from,-m.qty],[m.to,m.qty]])if(location){
        const item=location+'|'+m.ref
        const value=(balances.get(item)||0)+delta
        if(!Number.isSafeInteger(value)||value<0)collision(key)
        balances.set(item,value)
      }
    }
    return out
  }
  if(!O){if(typeof module!=='undefined')module.exports={merge};return}

  let scope,running=false,again=false,timer,state='starting',wait=0,detail=''
  let tabs,tabChanged=false
  const active=()=>!!scope || globalThis.CDQOneQualification?.team===true
  const labels={starting:'Connexion',pending:'En attente',synced:'À jour',editing:'Saisie en cours',
    offline:'Hors ligne',conflict:'Conflit',blocked:'À vérifier',denied:'Accès refusé'}
  const problem=e=>({
    401:'Session expirée. Reconnecte-toi depuis Étalonnage.',
    403:'Accès refusé. Vérifie le compte, son rôle et l’affectation auprès du bureau.',
    409:'Deux personnes ont modifié la même fiche. Tes saisies restent sur cet appareil.',
    413:'Le dossier dépasse la taille permise. Garde la copie locale et consulte le bureau.',
    422:'Le dossier doit être vérifié avant la transmission. Ta copie locale est conservée.'
  }[e?.status]||'Serveur inaccessible. Les saisies enregistrées restent sur cet appareil.')
  const status=()=>state
  const when=()=>new Date().toISOString()
  // Une alerte est indépendante du bon et ne peut jamais en tenir lieu.
  let alerts=[],truncated=false,unavailable=false,reported='',reporting=''
  function readAlerts(response){
    if(scope?.role!=='bureau')return
    const list=response.deliveryAlerts
    if(unavailable===!!response.deliveryAlertsUnavailable && truncated===!!response.deliveryAlertsTruncated &&
       same(alerts,list))return
    unavailable=!!response.deliveryAlertsUnavailable
    if(Array.isArray(list)){
      alerts=list.filter(x=>typeof x?.actor==='string' && typeof x.orderId==='string' &&
        ['blocked','conflict'].includes(x.reason) && Number.isSafeInteger(x.at))
      truncated=!!response.deliveryAlertsTruncated
    }
    paint()
  }
  function deliveryBox(){
    if(scope?.role!=='bureau')return ''
    O.after(paint)
    return '<section id="team-delivery" aria-live="polite" hidden></section>'
  }
  function paintAlerts(){
    const box=document.querySelector('#team-delivery')
    if(!box || scope?.role!=='bureau')return
    box.hidden=!alerts.length && !unavailable
    if(box.hidden){box.replaceChildren();return}
    const key=JSON.stringify([alerts,truncated,unavailable])
    if(box.dataset.shown===key && box.firstChild)return
    box.dataset.shown=key
    const list=alerts.map(x=>{
      const order=O.order(x.orderId)
      const user=O.db().users.find(u=>u.id===x.actor)
      const stamp=new Date(x.at*1000).toLocaleString('fr-CA',{timeZone:'America/Toronto',dateStyle:'medium',timeStyle:'short'})
      const label=x.reason==='conflict'?'Conflit à vérifier':'Envoi bloqué'
      return '<div class="row"><strong>'+O.esc(user?.name||x.actor)+'</strong>'+
        (order?O.link(order.number,'order',{order:order.id},'small','bon'):'')+
        '<span>'+label+' · '+O.esc(stamp)+'</span></div>'
    }).join('')
    box.innerHTML='<div class="card stack"><h2 class="warn">Envois Terrain à vérifier</h2>'+
      (unavailable?'<p>Actualisation des alertes indisponible. Vérifie la connexion.</p>':'')+
      (alerts.length?'<p>Le Bureau a reçu un signalement. La réception du travail reste à confirmer avec le technicien.</p>':'')+
      list+(truncated?'<p>Seuls les 100 premiers signalements sont affichés.</p>':'')+'</div>'
  }
  function affectedOrder(original,local){
    if(!original||!local)return ''
    const ids=new Set()
    for(const k of ['orders','visits','hours','lines','attachments','daySheets','reports']){
      const before=new Map((original[k]||[]).map(x=>[x.id,x]))
      for(const r of local[k]||[]){
        if(!same(before.get(r.id),r)){
          const id=k==='orders'?r.id:r.orderId
          if(id)ids.add(id)
        }
        before.delete(r.id)
      }
      for(const r of before.values())if(k==='orders'||r.orderId)ids.add(k==='orders'?r.id:r.orderId)
      if(ids.size>1)return ''
    }
    return ids.size===1?[...ids][0]:''
  }
  async function reportBlock(){
    if(scope?.role!=='terrain'||!['conflict','blocked'].includes(state)||reporting)return
    const reason=state, m=O.remote(), id=m.pending?.requestId
    if(!id||id===reported)return
    reporting=id
    try{
      const row=await O.storage.read('document')
      if(row?.remote?.pending?.requestId!==id)return
      await O.sync.signal(scope,id,reason,affectedOrder(m.original,row.data))
      reported=id
      if(state===reason && O.remote().pending?.requestId===id){
        detail='Alerte transmise au Bureau. Le travail reste sur cet appareil. Après correction, utilise Actualiser pour réessayer.'
        paint()
      }
    }catch{
      // Sans reçu, réessayer au prochain contrôle de connexion de la file.
      if(state===reason){
        detail='Envoi bloqué. Alerte au Bureau non confirmée. Conserve la copie locale.'
        paint()
      }
    }finally{reporting=''}
  }
  function paint(){
    if(!active())return
    paintAlerts()
    const suffix=alerts.length?' · '+alerts.length+(truncated?'+':'')+(alerts.length===1?' alerte':' alertes'):unavailable?' · Avis indisponibles':''
    const label=labels[state]+suffix
    const mast=document.querySelector('#mast')
    if(!mast)return
    const local=mast.querySelector('.local')
    if(local){
      local.innerHTML='<i></i>'+label
      local.title=detail
      local.querySelector('i').style.background=state==='synced'&&!suffix?'#51d8ae':'#ff976c'
    }
    const mobile=mast.querySelector('.mobile-mode')
    if(mobile){
      mobile.href='#queue'
      mobile.textContent=(O.office()?'Bureau':'Terrain')+' · '+label
      mobile.style.color=state==='synced'&&!suffix?'#89e3c6':'#ffbe9f'
    }
    const line=document.querySelector('#team-state')
    if(line){
      line.textContent=label+(detail?' · '+detail:'')
      document.querySelector('#team-resolve').hidden=!['blocked','conflict','denied'].includes(state)
      const retry=document.querySelector('#team-refresh');if(retry)retry.hidden=!['blocked','conflict'].includes(state)
      document.querySelector('#team-base').textContent='Version reçue · '+O.remote().base
    }
  }
  function show(s,message=''){state=s;detail=message;paint()}
  async function database(){
    scope=await O.sync.teamScope()
    const key='cdq-one-integrated-v1:'+JSON.stringify([scope.space,scope.actor,scope.role])
    if(O.followTeam && typeof BroadcastChannel==='function'){
      try{
        tabs?.close()
        tabs=new BroadcastChannel(key)
        tabs.onmessage=checkTabs
      }catch{tabs=null}
    }
    return key
  }
  // La notification ne contient aucune fiche. Seule la base du profil
  // courant fait autorité, même si le message est ancien ou dupliqué.
  function announce(){
    try{tabs?.postMessage(1)}catch{}
  }
  function checkTabs(){
    tabChanged=true
    if(state==='starting'||state==='denied')return
    if(running)again=true
    else schedule(40)
  }
  function combine(base,local,row){
    if(!same(row.remote.scope,scope))throw Object.assign(Error(),{status:403})
    account(row.data)
    const merged=merge(base,local,row.data)
    account(merged)
    return merged
  }
  function follow(row){
    if(!O.followTeam)return false
    const current=O.remote()
    if(current.serial===row.remote.serial)return false
    if(row.remote.serial<current.serial){again=true;return true}
    if(!same(row.remote.scope,scope))throw Object.assign(Error(),{status:403})
    if(O.followTeam(current.serial,row)){
      show('pending')
      // La fenêtre qui a écrit le brouillon a déjà programmé son envoi.
      // Lui laisser le premier tour, puis prendre le relais si elle se ferme.
      again=!row.remote.pending
    }else{
      tabChanged=true
      if(!paused())show('editing',unchangedText)
    }
    return true
  }
  function account(d){
    const u=d.users.find(x=>x.id===scope.actor && x.active!==false && x.role===scope.role)
    if(!u)throw Object.assign(Error('Compte indisponible.'),{status:403})
    return u
  }
  const operation=(base,value)=>({base,requestId:O.uid('team'),value:copy(value)})
  function clean(base,value,serial=0){
    return {base,scope,serial,original:copy(value),dirty:false,at:when()}
  }
  async function initial(existing,seed){
    if(existing){
      if(!same(existing.remote.scope,scope))throw Object.assign(Error(),{status:403})
      account(existing.data)
      // Au redémarrage, ne jamais afficher une affectation retirée si le
      // serveur est joignable. Une panne de réseau ne détruit pas la file.
      try{
        const r=await O.sync.exchange(scope,null,existing.remote.base)
        if(r.unchanged && existing.remote.base>0)await O.sync.confirmedFiles?.(scope,existing.remote.original)
        if(!r.unchanged && r.rev>existing.remote.base && !existing.remote.dirty){
          return {refresh:true,previous:existing,data:r.value,remote:clean(r.rev,r.value,existing.remote.serial+1)}
        }
      }catch(e){if(e.status!==503)throw e}
      return existing
    }
    const r=await O.sync.exchange(scope)
    if(r.rev)return {data:r.value,remote:clean(r.rev,r.value)}
    // Seul le serveur peut initialiser un espace autorisé.
    throw Object.assign(Error('Espace non initialisé.'),{status:403})
  }
  function stage(next,meta){
    return {...meta,dirty:true,serial:meta.serial+1,pending:meta.pending||operation(meta.base,next)}
  }
  function editing(){
    return !!document.querySelector('#content [data-team-edit],#content [data-dirty],dialog[open]') ||
      !!O.settings?.dirty?.()
  }
  const unchangedText='Une mise à jour attend la fin de la saisie.'
  const paused=()=>['blocked','conflict','denied'].includes(state)
  // Une réception peut être suivie d'autres remises de la même équipe.
  // Accélérer brièvement la relecture au Bureau, puis revenir au rythme de repos.
  let burstUntil=0
  function schedule(ms=1900){
    clearTimeout(timer)
    timer=setTimeout(cycle,ms)
  }
  function wake(){
    if(!active()||paused())return
    show('pending')
    if(running)again=true
    else schedule(50)
  }
  async function rebase(r,m,local){
    if(!r.rev || r.rev<=m.base || !m.original)throw Object.assign(Error(),{status:409})
    if(editing()){show('editing',unchangedText);return}
    let next
    try{
      next=merge(m.original,local,r.value)
      O.sync.validate(next)
      account(next)
    }catch{throw Object.assign(Error(),{status:409})}
    const meta=clean(r.rev,r.value)
    const changed=!same(next,r.value)
    if(changed){
      next.revision=local.revision+1
      meta.pending=operation(r.rev,next)
      // Garder le lien avec un éventuel signalement, mais jamais réutiliser
      // le même identifiant pour une nouvelle version du document.
      if(scope.role==='terrain' && m.pending){
        const ticket=m.pending.requestId.split('_retry_')[0]
        const id=ticket+'_retry_'+meta.pending.requestId
        if(id.length<=128)meta.pending.requestId=id
      }
      meta.dirty=true
    }
    if(await O.acceptTeam(m.serial,meta,next,true)){
      show(changed?'pending':'synced')
    }
    again=true
  }
  async function tick(){
    const m=O.remote()
    if(m.pending){
      let ack
      try{ack=await O.sync.exchange(scope,m.pending)}
      catch(e){
        if(e.status!==409)throw e
        const r=await O.sync.exchange(scope)
        const row=await O.storage.read('document')
        if(follow(row))return
        if(m.serial===row.remote.serial)await rebase(r,m,row.data)
        else again=true
        return
      }
      const row=await O.storage.read('document')
      const current=row.remote
      if(follow(row))return
      if(current.pending?.requestId!==m.pending.requestId){again=true;return}
      const updated=clean(ack.rev,m.pending.value)
      if(row.data.revision!==m.pending.value.revision){
        updated.dirty=true
        updated.pending=operation(ack.rev,row.data)
      }
      // Relire la projection, qui peut différer du document envoyé.
      updated.reload=true
      if(await O.acceptTeam(current.serial,updated,null,false,row))show('pending')
      again=true
      return
    }
    const r=await O.sync.exchange(scope,null,m.reload?undefined:m.base)
    readAlerts(r)
    if(O.remote().serial!==m.serial){again=true;return}
    if(r.unchanged){if(state!=='synced')show('synced');return}
    if(!r.rev||r.rev<m.base)throw Object.assign(Error(),{status:409})
    const match=same({...m.original,revision:r.value.revision},r.value)
    if(!match && editing()){show('editing',unchangedText);return}
    if(!await O.acceptTeam(m.serial,clean(r.rev,r.value),match?null:r.value)){
      if(editing())show('editing',unchangedText)
      else again=true
      return
    }
    if(scope.role==='bureau' && !m.reload && r.rev>m.base)burstUntil=Date.now()+4000
    show('synced')
  }
  function lock(){
    // Ne pas dévoiler le cache de l'ancien compte au prochain utilisateur.
    // La file persiste dans l'espace de l'identité originale.
    document.querySelector('#shell').hidden=true
    document.querySelector('#toast').hidden=true
    for(const d of document.querySelectorAll('dialog[open]'))d.close()
    const gate=document.createElement('section')
    gate.className='card stack'
    gate.id='team-locked'
    gate.innerHTML='<h2>Session interrompue</h2><p>Reconnecte-toi à ton compte. Les modifications déjà enregistrées sont conservées sur cet appareil.</p>'+
      '<button class="btn" id="team-login">Réessayer</button>'+
      (O.host?'<button class="btn" id="team-exit">Retour à Étalonnage</button>':'')
    document.body.append(gate)
    gate.querySelector('#team-login').onclick=()=>location.reload()
    if(O.host)gate.querySelector('#team-exit').onclick=()=>O.bridge('return')
  }
  async function cycle(){
    if(running||state==='denied')return
    running=true;again=false
    try{
      if(O.followTeam && (tabChanged||!tabs)){
        tabChanged=false
        const row=await O.storage.read('document')
        if(document.querySelector('#team-collisions'))await listDrafts()
        if(follow(row)){
          // Continuer la vérification de session même pendant une saisie.
          if(tabChanged&&!again)await O.sync.exchange(scope,null,row.remote.base)
          wait=0
          return
        }
      }
      if(paused()){
        readAlerts(await O.sync.exchange(scope,null,O.remote().base))
        await reportBlock()
      }
      else await tick()
      wait=0
    }catch(e){
      let flag=e.status===409?'conflict':e.status===401||e.status===403?'denied':
        e.status===422||e.status===413?'blocked':'offline'
      if(e.status===403 && O.remote().pending && !paused()){
        try{
          // Un refus d'une opération ne signifie pas toujours une révocation.
          await O.sync.exchange(scope,null,O.remote().base)
          flag='blocked'
        }catch{}
      }
      if(!paused() || flag==='denied')show(flag,problem(e))
      if(flag==='denied')lock()
      else if(paused())await reportBlock()
      wait=Math.min(30000,Math.max(450,wait*2))
    }finally{
      running=false
      if(state!=='denied')schedule(again?25:(wait||(Date.now()<burstUntil?350:1900)))
    }
  }
  function start(){
    const mark=e=>{
      const t=e.target
      if(t.closest('#team-settings,#cat-new,#op-edit,[data-team-filter]'))return
      if(t.closest('#content') && t.matches('input:not([type=search]),textarea,select,canvas'))
        t.dataset.teamEdit='1'
    }
    for(const ev of ['input','change'])document.addEventListener(ev,mark,true)
    addEventListener('online',wake)
    addEventListener('pageshow',()=>{if(!running&&!paused())schedule(25)})
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkTabs()})
    wake()
  }
  async function resolve(){
    if(running||!paused())return
    if(!await O.confirmAsk('Reprendre la version de l’équipe ?',
      'La saisie locale restera dans une copie de récupération sur cet appareil. Elle ne sera plus envoyée automatiquement.'))return
    if(running||!paused())return
    running=true
    try{
      const m=O.remote(),r=await O.sync.exchange(scope)
      if(!r.rev || r.rev<m.base)throw Object.assign(Error(),{status:409})
      if(await O.acceptTeam(m.serial,clean(r.rev,r.value),r.value,true)){
        show('synced');schedule()
      }
    }catch(e){show('blocked',problem(e))}
    finally{running=false;if(state!=='denied')schedule()}
  }
  // Le profil Terrain et la WebView ne doivent pas recevoir de copie JSON.
  // Conserver les données de récupération sur leur appareil d’origine.
  function officeExport(){
    return scope?.role==='bureau' && !O.androidHost && state!=='denied' &&
      O.current().name==='queue' && same(O.remote().scope,scope) && O.office()
  }
  async function exportRecovery(button,read,name,revision){
    if(!button.isConnected || button.disabled || !officeExport())return
    button.disabled=true
    try{
      const row=await read()
      if(!row)return O.toast('Aucune copie de récupération sur cet appareil.')
      if(!button.isConnected || !officeExport() || !same(row.remote?.scope,scope) ||
         (revision!==undefined && row.data.revision!==revision))throw Error()
      account(row.data)
      const file=await O.sync.pack(row.data)
      if(!button.isConnected || !officeExport())return
      // Une copie locale peut précéder un conflit. Vérifier la session au
      // serveur en lecture seule, sans accepter ni écraser aucune version.
      const latest=await O.sync.exchange(scope,null,O.remote().base)
      if(!latest.rev || !button.isConnected || !officeExport())throw Error()
      await O.download(name,file)
    }catch{
      O.toast('Copie indisponible. Vérifie la connexion et le compte du Bureau.','error')
    }finally{button.disabled=false}
  }
  // Seule la vue persistée d'un membre du Bureau peut être exportée ici.
  // Une sauvegarde contient les dossiers, jamais la session ni la file.
  async function exportOffice(button){
    const status=document.querySelector('#team-export-status')
    const allowed=()=>button.isConnected && officeExport() && state==='synced'
    if(!allowed())return O.toast('Attends la confirmation de la synchronisation du Bureau.','error')
    button.disabled=true
    status.textContent='Préparation de la sauvegarde…'
    try{
      const row=await O.storage.read('document')
      const m=row.remote
      if(m.dirty || m.pending || m.reload || !m.base || !same(m.scope,scope))
        throw Error('La synchronisation est en cours. Réessaie après confirmation.')
      account(row.data)
      const file=await O.sync.pack(row.data)
      // Confirmer auprès du serveur que la session et la version sont encore valides.
      const latest=await O.sync.exchange(scope,null,m.base)
      if(!allowed() || !latest.unchanged || O.db().revision!==row.data.revision)
        throw Error('Le dossier a changé. Actualise le Bureau et réessaie.')
      await O.download('CDQ-One-Bureau-'+O.today()+'-v'+m.base+'.json',file)
      status.textContent='Téléchargement demandé pour la version '+m.base+'. Vérifie le fichier dans tes téléchargements.'
    }catch(e){
      status.textContent=e.status===413?'Sauvegarde trop volumineuse. Le dossier du Bureau reste intact.':
        (e.status?problem(e):e.message)
      O.toast(status.textContent,'error')
    }finally{button.disabled=false}
  }
  async function listDrafts(){
    const box=document.querySelector('#team-collisions')
    if(!box||!officeExport())return
    try{
      const copies=await O.storage.drafts()
      if(!box.isConnected||!officeExport())return
      box.hidden=!copies.length
      if(!copies.length)return
      box.replaceChildren()
      const title=document.createElement('h3')
      title.textContent='Saisies en conflit'
      const hint=document.createElement('p')
      hint.textContent='Ces copies locales ne sont pas envoyées. Exporte chaque version pour les comparer.'
      box.append(title,hint)
      for(const [i,info] of copies.entries()){
        const label=info.at?new Date(info.at).toLocaleString('fr-CA',{timeZone:'America/Toronto'}):'Copie antérieure'
        const button=document.createElement('button')
        button.type='button'
        button.className='btn'
        button.dataset.localCopy=info.id
        button.innerHTML=O.icon('download')
        button.append('Exporter la saisie '+(copies.length-i)+' · '+label+' · r'+info.revision)
        button.onclick=()=>exportRecovery(button,()=>O.storage.readDraft(info.id),
          'CDQ-One-conflit-'+O.today()+'-'+(info.id||'ancien')+'.json',info.revision)
        box.append(button)
      }
    }catch{
      box.hidden=false
      box.textContent='Lecture des saisies en conflit impossible. Réessaie en ouvrant les sauvegardes.'
    }
  }
  function panel(local){
    const bureau=officeExport()
    O.after(()=>{
      paint()
      if(bureau){
        listDrafts()
        const button=document.querySelector('#team-export')
        button.onclick=()=>exportOffice(button)
        const copyButton=document.querySelector('#team-copy')
        copyButton.onclick=()=>exportRecovery(copyButton,()=>O.storage.read('previous'),
          'CDQ-One-copie-'+O.today()+'.json')
      }
      const userAction=(name,fn)=>document.querySelector('#team-'+name).onclick=async()=>{
        try{await fn()}catch(e){O.toast(problem(e),'error')}
      }
      userAction('refresh',()=>{if(!running && state!=='denied'){show('pending');schedule(0)}})
      userAction('resolve',resolve)
    })
    return '<div class="stack">'+deliveryBox()+'<section class="card stack"><h2>Échanges de l’équipe</h2>'+
      '<strong id="team-state" role="status"></strong><span class="muted" id="team-base"></span>'+
      '<p>La synchronisation reprend automatiquement au retour du réseau. En cas de conflit, la reprise conserve la version locale dans une copie de récupération.</p>'+
      '<div class="row"><button type="button" class="btn" id="team-refresh" hidden>'+O.icon('refresh')+'Réessayer maintenant</button>'+
      '<button type="button" class="btn" id="team-resolve" hidden>Reprendre la version de l’équipe</button></div></section>'+
      local+(bureau?'<section class="card stack"><h2>Sauvegarde du Bureau</h2>'+
      '<p>Une copie de la dernière version synchronisée avec les rapports, les signatures, les factures et les pièces jointes. Conserve ce fichier lisible en clair dans un emplacement privé.</p>'+
      '<div class="row"><button type="button" class="btn" id="team-export">'+O.icon('download')+'Exporter le dossier complet</button></div>'+
      '<span class="muted" id="team-export-status" role="status">Pour le relire, utilise un Bureau local sans connexion à l’équipe.</span></section>'+
      '<section class="card stack"><h2>Récupération locale</h2>'+
      '<p>Une copie contient les données du dossier en clair. Conserve-la dans un endroit privé.</p>'+
      '<button type="button" class="btn" id="team-copy">'+O.icon('download')+'Exporter la dernière copie de récupération</button>'+
      '<div class="stack" id="team-collisions" hidden></div></section>':'')+'</div>'
  }
  O.team=Object.freeze({get active(){return active()},database,initial,account,start,stage,wake,status,problem,editing,paint,panel,deliveryBox,combine,announce,checkTabs})
})()
