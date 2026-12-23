// CDQ One · espace privé de qualification. Un dossier de données par origine.
// Aucun identifiant de production ni lien vers les répertoires courants.
'use strict'
;(() => {
const $ = s=>document.querySelector(s)
const routes = new Map(), actions = new Map()
// Les fiches ne contiennent que des données JSON. Les chaînes immuables des
// pièces peuvent rester partagées, mais jamais les objets modifiables.
function copy(value){
 if(!value||typeof value!=='object')return value
 if(Array.isArray(value))return value.map(v=>v===undefined?null:copy(v))
 const out={...value}
 for(const k of Object.keys(out)){
  if(out[k]===undefined)delete out[k]
  else if(out[k]&&typeof out[k]==='object')out[k]=copy(out[k])
 }
 return out
}
const esc = (s='') => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const uid = (p='id')=>p+'-'+Array.from(crypto.getRandomValues(new Uint32Array(4)),v=>v.toString(36)).join('')
const today=()=>new Intl.DateTimeFormat('fr-CA',{timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
const fmtDate = s=>s && !isNaN(Date.parse(s))?new Intl.DateTimeFormat('fr-CA',{weekday:'short',day:'numeric',month:'short',year:'numeric',timeZone:'America/Toronto'}).format(new Date(s.length===10?s+'T12:00:00-05:00':s)):'Date à préciser'
const currency = new Intl.NumberFormat('fr-CA',{style:'currency',currency:'CAD',minimumFractionDigits:2,maximumFractionDigits:3})
const money = n=>currency.format(n)
const icons='add annuler-lecteur back calcul calibration cancel catalogue close copy deadline delete diagnostic download duplicate essence etiquette favorite folder history home import inventory invoices list move newfolder note offline opportunities pdf photo portal price protect refaire-lecteur refresh rename report save scanner search select-all send settings share trash unlock users zoom-in zoom-out'.split(' ')
const variants={bon:'select-all',time:'history',etal:'calibration',drive:'folder',more:'settings',office:'portal',gantt:'deadline',team:'users',sign:'rename',tools:'diagnostic',chat:'note',rights:'protect',gps:'move',bell:'etiquette',plane:'send',ai:'diagnostic',calendar:'deadline',clock:'history',edit:'rename',car:'essence',check:'select-all',plus:'add',book:'catalogue',print:'pdf'}
function icon(key,size=28) {
 if(!key) return ''
 let file=variants[key]||key
 if(!icons.includes(file)) file='home'
 size=Math.min(144,Math.max(10,Number(size)||28))
 return '<img class="ic" src="assets/icons/'+file+'.webp" width="'+size+'" height="'+size+'" aria-hidden="true" alt="" draggable="false">'
}
const attrs=(obj={})=>Object.entries(obj).filter(([k,v])=>/^[a-z0-9-]+$/.test(k)&&v!=null).map(([k,v])=>' data-'+k+'="'+esc(v)+'"').join('')
const button=(label,action,data={},style='',name='')=>'<button type="button" class="btn '+esc(style)+'" data-act="'+esc(action)+'"'+attrs(data)+'>'+icon(name)+esc(label)+'</button>'
const hash=(name,params={})=>{const qs=new URLSearchParams(Object.entries(params).filter(([,v])=>v!=null)).toString();return '#'+encodeURIComponent(name)+(qs?'?'+qs:'')}
const link=(label,name,params={},style='',ic='')=>'<a class="btn '+esc(style)+'" href="'+esc(hash(name,params))+'">'+icon(ic)+esc(label)+'</a>'
function route(name,title,ic,view){if(routes.has(name)) throw Error('Page déjà inscrite '+name);routes.set(name,{name,title,ic,view})}
const actionsSuspendues=new Set(['calFlat','catCreate','catRate','catAdd','catRemove','catSet','catStock','catExtra','catDelExtra','catAdjust','catInvoice','catPayment'])
function act(name,fn){
 if(actionsSuspendues.has(name))fn=()=>toast('Les tarifs et la facturation restent en attente de validation.')
 if(actions.has(name))throw Error('Commande déjà inscrite '+name);actions.set(name,fn)}
let posted
function toast(message,kind=''){
 const t=$('#toast')
 t.textContent=message
 t.className=kind
 t.hidden=false
 clearTimeout(posted)
 posted=setTimeout(()=>{t.hidden=true},kind==='error'?6500:3400)
}
function confirmAsk(title,detail=''){
 const d=$('#confirm')
 if(d.open)return Promise.resolve(false)
 $('#qtitle').textContent=title
 $('#qtext').textContent=detail
 d.returnValue='no'
 return new Promise(resolve=>{d.addEventListener('close',()=>resolve(d.returnValue==='yes'),{once:true});d.showModal()})
}
function download(name,blob){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(blob)
 a.download=String(name).replace(/[/\\:*?"<>|]/g,'-')
 document.body.append(a)
 a.click()
 a.remove()
 setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
let data,conn,me,inOffice,persisting=false,remote={},crash=false,baseline
const db=()=>data, who=()=>data.users.find(x=>x.id===me&&x.active!==false)||data.users.find(x=>x.active!==false)
const office=()=>inOffice&&who()?.role==='bureau'
const lookup=k=>id=>data[k].find(x=>x.id===id)
const order=lookup('orders'),client=lookup('clients'),visit=lookup('visits')
const canSee=id=>!!order(id)&&(office()||order(id).createdBy===who().id||data.visits.some(v=>v.orderId===id&&v.userIds.includes(who().id)))
function notify(message,page,params={},to=[]){
 data.notices.unshift({id:uid('n'),message,page,params,to,read:[],at:new Date().toISOString()})
}
function seed(){throw Error('Session d’équipe requise.')}
// En équipe, une pièce peut appartenir au document, à la copie de récupération
// et à une opération en attente. Une seule clé par contenu dans cette base
// privée. Les anciennes fiches sans index restent lisibles sans migration.
const fileKey=h=>['team-file-v1',h]
const copiesKey='team-recovery-v1'
const draftKey=id=>['team-draft-v1',id]
const fileError=()=>Object.assign(Error('Pièce locale absente ou endommagée. Dossier conservé.'),{status:422})
function contents(row){
 return [row.data,row.remote?.original,row.remote?.pending?.value].filter(Boolean).flatMap(d=>One.sync.documents(d))
}
// Mémo borné à la dernière fiche. Toujours lire les octets dans IndexedDB.
let knownHashes=new Map()
async function fileHash(text){
 if(typeof text!=='string'||!text)throw fileError()
 const known=knownHashes.get(text)
 if(known)return known
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))
 return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')
}
async function prepareRow(record){
 if(!One.team.active)return {row:record}
 const row=copy(record),pieces=new Map(),hashes=new Map()
 for(const f of contents(row)){
  const text=f.data,h=hashes.get(text)||await fileHash(text)
  if(pieces.has(h)&&pieces.get(h)!==text)throw fileError()
  hashes.set(text,h)
  pieces.set(h,text)
  f.data=h
 }
 row.teamFiles=1
 knownHashes=hashes
 return {row,pieces}
}
function references(rows){
 const keys=new Set()
 for(const row of rows)if(row?.teamFiles!==undefined){
  if(row.teamFiles!==1)throw fileError()
  for(const f of contents(row)){
   if(typeof f.data!=='string'||!/^[a-f0-9]{64}$/.test(f.data))throw fileError()
   keys.add(f.data)
  }
 }
 return keys
}
async function expandRow(row,reads){
 if(!reads)return row
 const hashes=new Map()
 for(const [h,request] of reads){
  const text=request.result
  if(await fileHash(text)!==h)throw fileError()
  hashes.set(text,h)
 }
 for(const f of contents(row))f.data=reads.get(f.data).result
 delete row.teamFiles
 knownHashes=hashes
 return row
}
// Tous les calculs asynchrones précèdent l'ouverture de la transaction.
// Les trois références et les contenus changent dans la même transaction
// que la comparaison de révision. Ne jamais balayer les autres clés.
function storeRow(os,document,key,{row,pieces},backup=false){
 if(!pieces){
  if(backup)os.put(document,'previous')
  os.put(row,key)
  return
 }
 const prev=os.get('previous'),conf=os.get('conflict'),index=os.get(copiesKey)
 index.onsuccess=()=>{
  const slots={document,previous:prev.result,conflict:conf.result}
  const history=index.result||{copies:[],pins:[]}
  const before=references(Object.values(slots))
  for(const h of history.pins)before.add(h)
  if(key==='conflict'){
   // Conserver chaque brouillon sous une clé stable. L'alias historique
   // reste lisible. L'index n'inclut ni les données ni les textes saisis.
   const archive=record=>{
    const id=uid('draft'),at=record.data.audit[0]?.at||new Date().toISOString()
    os.add(record,draftKey(id))
    history.copies.unshift({id,at,revision:record.data.revision})
   }
   if(!index.result && slots.conflict)archive(slots.conflict)
   archive(row)
   history.pins=[...new Set([...history.pins,...references([slots.conflict,row])])]
   os.put(history,copiesKey)
  }
  if(backup)os.put(slots.previous=document,'previous')
  os.put(slots[key]=row,key)
  const after=references(Object.values(slots))
  for(const h of history.pins)after.add(h)
  for(const [h,text] of pieces){
   if(!before.has(h))os.add(text,fileKey(h))
   else{
    const r=os.get(fileKey(h))
    r.onsuccess=()=>{if(r.result!==text)os.transaction.abort()}
   }
  }
  for(const h of before)if(!after.has(h))os.delete(fileKey(h))
 }
}
const storage={
 async init(){
  const team=One.team
  const storeName=team.active?await team.database():'cdq-one-qualification-v1'
  conn=await new Promise((resolve,reject)=>{
   const r=indexedDB.open(storeName,1)
   r.onupgradeneeded=()=>r.result.createObjectStore('app')
   r.onsuccess=()=>resolve(r.result)
   r.onblocked=r.onerror=()=>reject(Error('Le stockage privé est inaccessible.'))
  })
  conn.onversionchange=()=>conn.close()
  const existing=team.active?await this.read('document'):null
  const initial=team.active?await team.initial(existing,seed):{data:seed(),remote:{base:0}}
  if(!existing||initial.refresh){
   const prepared=await prepareRow({data:initial.data,remote:initial.remote})
   await new Promise((resolve,reject)=>{
   const tx=conn.transaction('app','readwrite')
   const os=tx.objectStore('app'),r=os.get('document')
   r.onsuccess=()=>{
    if(!r.result)storeRow(os,null,'document',prepared)
    else if(initial.refresh && r.result.remote.serial===initial.previous.remote.serial){
     prepared.row.data.revision=r.result.data.revision+1
     storeRow(os,r.result,'document',prepared)
    }
   }
   tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||fileError())
   })
  }
  await this.load()
 },
 async load(){
  const row=await this.read('document')
  data=One.sync.validate(row.data);remote=row.remote||{base:0}
  if(One.team.active){
   baseline=copy(data)
   const account=One.team.account(data)
   me=account.id;inOffice=account.role==='bureau'
   return
  }
  const id=sessionStorage.getItem('cdq1-profile') || (host&&new URLSearchParams(location.search).get('host')==='pc'?data.users.find(u=>u.role==='bureau'&&u.active!==false)?.id:null)
  me=data.users.find(u=>u.id===id&&u.active!==false)?.id||data.users.find(u=>u.active!==false).id
  inOffice=who().role==='bureau'&&sessionStorage.getItem('cdq1-mode')!=='terrain'
 },
 read(key){
  return new Promise((resolve,reject)=>{
   const tx=conn.transaction('app'),os=tx.objectStore('app'),req=os.get(key)
   let reads
   req.onsuccess=()=>{
    if(!One.team.active||req.result?.teamFiles===undefined)return
    reads=new Map()
    for(const h of references([req.result]))reads.set(h,os.get(fileKey(h)))
   }
   tx.oncomplete=()=>resolve(expandRow(req.result,reads))
   tx.onabort=()=>reject(tx.error||fileError())
  })
 },
 async drafts(){
  if(!One.team.active)return []
  const index=await this.read(copiesKey)
  if(index)return index.copies
  const legacy=await this.read('conflict')
  return legacy?[{id:'',at:legacy.data.audit[0]?.at,revision:legacy.data.revision}]:[]
 },
 readDraft(id){
  if(!One.team.active || typeof id!=='string')throw fileError()
  return this.read(id?draftKey(id):'conflict')
 },
 async commit(record,expected,backup=false,serial,mode=''){
  const prepared=await prepareRow(record)
  return new Promise((resolve,reject)=>{
   let error
   const tx=conn.transaction('app','readwrite'),os=tx.objectStore('app'),r=os.get('document')
   r.onsuccess=()=>{
    if(mode==='draft'){
     storeRow(os,r.result,'conflict',prepared)
     return
    }
    if(r.result?.data.revision!==expected || (serial!=null && serial!==(r.result?.remote?.serial||0))){
     error=Object.assign(Error('Un autre onglet a enregistré une modification. Ta version reste disponible dans les sauvegardes.'),{concurrent:true})
     if(!mode && (serial==null || record.remote.dirty))storeRow(os,r.result,'conflict',prepared)
     return
    }
    storeRow(os,r.result,'document',prepared,backup)
   }
   tx.oncomplete=()=>error?reject(error):resolve()
   tx.onabort=()=>reject(tx.error||fileError())
  })
 }
}
function validateSize(next){
 One.sync.validate(next)
 const metaOnly=One.team.active&&One.sync.separateFiles()
 if(metaOnly ? new Blob([JSON.stringify(One.sync.metadata(next))]).size>8*1024*1024-512 : !One.sync.localFits(next))
  throw Error('Dossier trop volumineux. La version précédente reste disponible.')
}
async function saveTeam(next){
 // Un formulaire peut être resté ouvert pendant des écritures d'une autre
 // fenêtre. Garder son point de départ et préserver l'opération en attente.
 const first={data:next,remote:One.team.stage(next,remote)}
 let record=first,version=data.revision,serial=remote.serial
 for(let tries=0;tries<4;tries++){
  try{
   await storage.commit(record,version,false,serial,'compare')
   data=record.data;remote=record.remote;baseline=copy(data)
   One.team.announce()
   One.team.wake()
   return
  }catch(e){if(!e.concurrent)throw e}
  const latest=await storage.read('document')
  try{
   const merged=One.team.combine(baseline,next,latest)
   version=latest.data.revision;serial=latest.remote.serial
   merged.revision=version+1
   validateSize(merged)
   record={data:merged,remote:One.team.stage(merged,latest.remote)}
  }catch{break}
 }
 await storage.commit(first,null,false,null,'draft')
 One.team.announce()
 throw Object.assign(Error('Une autre fenêtre a modifié ce dossier. Ta saisie est conservée dans Sauvegardes, sous « Saisies en conflit ».'),{concurrent:true})
}
async function save(label='Mise à jour',options={}){
 if(persisting||crash)throw Error('Enregistrement en cours. Réessaie dans un instant.')
 const revision=data.revision,user=who()
 persisting=true
 try{
  const next=copy(options.replace||data)
  next.revision=revision+1
  next.audit.unshift({id:uid('e'),by:user.name,at:new Date().toISOString(),label})
  validateSize(next)
  if(One.team.active && (options.replace||options.remote)) throw Error('Un dossier partagé ne peut pas être remplacé par un import.')
  if(One.team.active)return await saveTeam(next)
  const rmeta=copy(options.remote||remote)
  if(!options.remote)rmeta.dirty=true
  await storage.commit({data:next,remote:rmeta},revision,!!options.replace)
  data=next;remote=rmeta
 }catch(e){
  await storage.load()
  if(e.concurrent)go('queue')
  throw e
 }finally{persisting=false}
}
// Adopter une transaction complète déjà écrite par une autre fenêtre du
// même profil. Ne pas naviguer et ne jamais interrompre un formulaire.
function followTeam(expected,row){
 if(!One.team.active||crash||persisting||switching||remote.serial!==expected||
    row.remote.serial<=expected||One.team.editing())return false
 One.team.account(row.data)
 const changed=row.data.revision!==data.revision
 data=One.sync.validate(row.data);remote=row.remote;baseline=copy(data)
 if(changed)redraw()
 return true
}
// Acknowledging a request must never change the audit trail, invalidate a draft
// or count as a new user edit. Only a new projection changes the local revision.
async function acceptTeam(expected,meta,value=null,backup=false,confirmedRow=null){
 if(!One.team.active||crash||persisting||switching||remote.serial!==expected)return false
 if(value && One.team.editing())return false
 const revision=data.revision
 persisting=true
 try{
  if(value){
   One.sync.validate(value)
   One.team.account(value)
   value.revision=revision+1
  }
  meta.serial=expected+1
  // L'accusé a déjà exigé une relecture vérifiée. Ne pas lire à nouveau
  // tous les fichiers de cette même version juste avant la transaction.
  const reuse=confirmedRow?.remote?.serial===expected && confirmedRow?.data?.revision===revision
  const stable=value || (reuse?confirmedRow.data:(await storage.read('document')).data)
  await storage.commit({data:stable,remote:meta},revision,backup,expected,'compare')
  // Une frappe peut commencer pendant la transaction. Garder le formulaire
  // et sa version de départ. La prochaine sauvegarde fera la comparaison.
  if(value && One.team.editing()){
   One.team.announce()
   One.team.checkTabs()
   return false
  }
  remote=meta
  if(value){data=value;baseline=copy(data);redraw()}
  One.team.announce()
  return true
 }catch(e){
  if(e.concurrent){One.team.checkTabs();return false}
  throw e
 }finally{persisting=false}
}
const current=()=>{
 const v=location.hash.slice(1),q=v.indexOf('?')
 return {name:(q<0?v:v.slice(0,q))||home(),params:Object.fromEntries(new URLSearchParams(q<0?'':v.slice(q+1)))}
}
const home=()=>office()?'ops':'day'
const navStack=[],callbacks=[]
function go(name,params={}){
 const h=hash(name,params)
 if(location.hash===h)redraw()
 else location.hash=h
}
function back(){
 const diag=$('dialog[open]')
 if(diag){diag.close();return}
 if(navStack.length>1){history.replaceState(null,'',navStack.at(-2));render(true)}
 else go(home())
}
let last=''
function render(navigate=false){
 if(!data||crash)return
 const p=current()
 const def=routes.get(p.name)
 const main=$('#content')
 const authPages=['ops','team','approvals','invoices','finances','admin','newItem','opportunities']
 const forbidden=(authPages.includes(p.name)&&!office())||(p.params.order&&!canSee(p.params.order))||
  (p.params.visit&&(!visit(p.params.visit)||!canSee(visit(p.params.visit).orderId)||(p.params.order&&visit(p.params.visit).orderId!==p.params.order)))
 callbacks.length=0
 let page=def
 if(!def||forbidden)page={title:forbidden?'Accès limité':'Page introuvable',ic:'protect',view:()=>'<section class="card stack"><p>Ce dossier ou cette page ne fait pas partie de ta sélection.</p>'+link('Accueil',home(),{},'primary','home')+'</section>'}
 const pos=main.scrollTop
 const thisHash=location.hash||hash(home())
 if(last!==thisHash){
  if(last&&One.guard?.()===false){history.replaceState(null,'',last);return}
  if(navStack.at(-2)===thisHash)navStack.pop()
  else navStack.push(thisHash)
  last=thisHash
  if(navStack.length>80)navStack.shift()
 }
 try{
  document.title=page.title+' · CDQ One'
  One.chrome(page,p)
  main.innerHTML='<div class="body-wrap">'+page.view(p.params)+'</div>'
  let limite=false
  for(const el of main.querySelectorAll('[data-act]')){
   if(actionsSuspendues.has(el.dataset.act)){el.disabled=true;limite=true}
  }
  if(limite||p.name==='invoices'){
   const avis=document.createElement('p')
   avis.className='card muted'
   avis.textContent='Consultation seulement. Les tarifs et la facturation restent en attente de validation.'
   main.firstElementChild.prepend(avis)
  }
  main.scrollTop=navigate?0:pos
  if(navigate)main.focus({preventScroll:true})
  const ready=callbacks.splice(0);ready.forEach(f=>f())
 }catch(e){
  main.innerHTML='<div class="card stack"><h2>Ouverture interrompue</h2><p>Le dossier est conservé sur cet appareil.</p>'+link('Retour à l’accueil',home())+'</div>'
  console.error(e)
 }
}
function redraw(){render(false)}
function after(fn){callbacks.push(fn)}
function fail(err){console.error(err);toast(err?.message||'Impossible de terminer cette action.','error')}
let switching=false
function profile(id,mode){
 if(One.team.active)return
 const user=data.users.find(v=>v.id===id&&v.active!==false)
 if(!user||One.guard?.()===false)return
 sessionStorage.setItem('cdq1-profile',id);sessionStorage.setItem('cdq1-mode',mode)
 me=id;inOffice=mode==='bureau'&&user.role==='bureau'
 navStack.length=0;last='';history.replaceState(null,'',hash(home()));render(true)
}
const host=window.parent!==window&&['pc','android'].includes(new URLSearchParams(location.search).get('host'))&&/^https?:$/.test(location.protocol)
function bridge(type){
 if(!host)return false
 window.parent.postMessage({type:'cdq-one:'+type,v:1},location.origin);return true
}
async function init(){
 try{
  await storage.init()
  if(One.team.active)One.team.start()
  if(!location.hash)history.replaceState(null,'',hash(home()))
  window.addEventListener('hashchange',()=>render(true))
  window.addEventListener('unhandledrejection',e=>toast(e.reason?.message||'Action interrompue','error'))
  document.addEventListener('click',async event=>{
   const el=event.target.closest('[data-act]')
   if(!el||el.disabled)return
   if(el.matches('a,button'))event.preventDefault()
   const fn=actions.get(el.dataset.act)
   if(!fn){fail(Error('Action inconnue '+el.dataset.act));return}
   if(switching||persisting)return
   switching=true
   try{await fn(el,event)}catch(e){fail(e)}finally{switching=false}
  })
  document.addEventListener('click',e=>{
    if(e.target.closest('a.skip')){e.preventDefault();$('#content').focus()}
  })
  render(true)
  bridge('ready')
 }catch(e){
  crash=true
  if(One.team?.active){
   $('#content').innerHTML='<div class="card stack"><h2>Session d’équipe indisponible</h2><p>'+esc(One.team.problem(e))+'</p><button class="btn primary" id="retry">Réessayer</button>'+(host?'<button class="btn" id="team-back">Retour à Étalonnage</button>':'')+'</div>'
   $('#retry').onclick=()=>location.reload()
   if(host)$('#team-back').onclick=()=>bridge('return')
   bridge('ready')
   return
  }
  console.error(e)
  $('#content').innerHTML='<div class="card"><h2>Stockage local indisponible</h2><p>Le dossier existant est conservé. Vérifie l’espace libre et les autorisations de stockage de l’application.</p><button class="btn" id="retry">Réessayer</button></div>'
  $('#retry').onclick=()=>location.reload()
 }
}
window.One={db,who,copy,acceptTeam,followTeam,office,order,visit,client,canSee,save,notify,esc,uid,today,money,fmtDate,hash,button,link,icon,route,act,go,back,current,redraw,after,toast,confirmAsk,download,print:()=>window.print(),init,profile,home,host,bridge,storage,remote:()=>copy(remote),routes,actions}
})()
