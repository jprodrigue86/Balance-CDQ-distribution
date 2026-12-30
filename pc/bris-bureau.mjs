// Le statut de transmission au Bureau est indépendant du classement du PDF
// dans Drive. Un téléchargement ne confirme jamais un envoi à Mesures Canada.
const texte=(v,n)=>typeof v==='string'&&v.trim()&&v.length<=n
const nombre=n=>Number.isSafeInteger(n)&&n>=0
const horodatage=new Intl.DateTimeFormat('fr-CA',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Toronto'})
const jour=new Intl.DateTimeFormat('fr-CA',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})
function ligne(r,box){
 return r&&typeof r.id==='string'&&/^[a-f0-9-]{36}$/i.test(r.id)&&
  typeof r.sha256==='string'&&/^[a-f0-9]{64}$/.test(r.sha256)&&
  ['done','archived'].includes(r.state)&&/^\d{4}-\d{2}-\d{2}$/.test(r.date)&&
  texte(r.client,240)&&texte(r.scale,240)&&texte(r.technician,240)&&texte(r.name,1024)&&
  (r.serial==null||typeof r.serial==='string'&&r.serial.length<=512)&&
  (r.trashVersion==null||nombre(r.trashVersion))&&
  (box!=='trash'||nombre(r.trashVersion)&&r.trashVersion%2===1&&
    nombre(r.trashAt)&&r.trashAt>0&&r.trashAt<=8640000000000000&&texte(r.trashBy,512))&&
  r.box===box&&nombre(r.version)&&(r.version===0?
    box==='pending'&&r.changedAt==null&&r.changedBy==null:
    nombre(r.changedAt)&&r.changedAt>0&&r.changedAt<=8640000000000000&&texte(r.changedBy,512))
}
export function monterBris(root,{actif,rpc,telecharger,visualiser}){
 const doc=root.ownerDocument
 const el=(tag,css='',txt='')=>{
  const n=doc.createElement(tag)
  if(css)n.className=css
  n.textContent=txt
  return n
 }
 const bouton=(label,css='',action='')=>{
  const n=el('button','btn '+css,label)
  n.type='button'
  if(action)n.dataset.action=action
  return n
 }
 const css=[
  '{width:100%;max-width:1060px;margin-inline:auto;min-width:0;display:grid;gap:12px;overflow-wrap:anywhere}',
  ' *{box-sizing:border-box;min-width:0}',
  ' .sceau-nav{display:flex;align-items:center;flex-wrap:wrap;gap:10px}',
  ' .sceau-nav [data-box]{gap:10px}',
  ' .sceau-nav span{display:inline-block;min-width:1.65em;border:1px solid currentColor;border-radius:2em;font-size:.86em;padding:1px 6px;text-align:center;font-variant-numeric:tabular-nums}',
  ' .sceau-filtre{display:flex;align-items:center;gap:10px;flex-wrap:wrap}',
  ' input{flex:1 1 220px;font-size:16px;width:100%}',
  ' button{min-height:44px;white-space:normal;overflow-wrap:normal;line-height:1.2}',
  ' .sceau-liste{display:grid;gap:12px}',
  ' article{display:grid;align-items:center;grid-template-columns:minmax(0,1fr) auto;gap:12px}',
  ' .sceau-meta{display:grid;gap:5px}',
  ' .sceau-commandes{display:grid;gap:8px;min-width:206px}',
  ' .sceau-question{grid-column:1/-1;border-top:1px solid var(--line);padding-top:12px;display:grid;gap:10px}',
  ' .sceau-reponse{display:flex;gap:10px;flex-wrap:wrap}',
  ' .sceau-reponse button{flex:1}',
  ' .sceau-transmis{color:var(--good)}',
  ' .sceau-attente{color:var(--warn)}',
  ' h3{margin:0}',
  ' p{margin:0}',
  ' [hidden]{display:none!important}',
  ' [role=status]:empty{display:none}',
  ' [role=alert]:empty{display:none}'
 ]
 const mobile=[
  ' article{grid-template-columns:minmax(0,1fr)}',
  ' .sceau-nav{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
  ' .sceau-nav [data-box]{padding-inline:6px;gap:6px;height:100%}',
  ' .sceau-filtre button{flex:1 0 auto;padding-inline:8px}',
  ' .sceau-filtre input{flex-basis:100%}',
  ' .sceau-commandes{min-width:0;grid-template-columns:1fr 1fr}',
  ' .sceau-commandes button{padding-inline:6px;height:100%}',
  ' .sceau-commandes button:last-child:nth-child(odd),.sceau-nav [data-box=trash]{grid-column:1/-1}'
 ]
 const rules=a=>a.map(s=>'#cdq-bris-bureau'+s).join('\n')
 const style=el('style','',rules(css)+'\n@media(max-width:680px){'+rules(mobile)+'}')
 const top=el('div','card stack'),nav=el('div','sceau-nav'),form=el('form','sceau-filtre')
 const reload=bouton('Actualiser'),search=el('input'),apply=bouton('Rechercher'),clear=bouton('Effacer')
 const tabs={},badges={}
 let box='pending',query='',cursor='',busy=false,counts=null,fermer=null
 const ids=new Set(),cursors=new Set()
 function afficherComptes(total){
  counts=total
  for(const key of ['pending','sent','trash']){
   if(key==='trash'&&total)tabs[key].hidden=!nombre(total.trash)
   const active=key===box
   tabs[key].setAttribute('aria-pressed',String(active))
   tabs[key].classList.toggle('primary',active)
   badges[key].textContent=total?String(total[key]):'–'
  }
 }
 nav.setAttribute('role','group')
 nav.setAttribute('aria-label','Suivi des bris de sceau')
 for(const [key,label] of [['pending','À traiter'],['sent','Archivés'],['trash','Corbeille']]){
  const b=tabs[key]=bouton(label+' ')
  b.dataset.box=key
  b.hidden=key==='trash'
  b.append(badges[key]=el('span'))
  b.onclick=()=>{
   if(!actif()||busy||box===key)return
   box=key
   search.value=''
   load()
  }
  nav.append(b)
 }
 search.type='search'
 search.maxLength=160
 search.placeholder='Client, balance, série…'
 search.title='Client, balance, numéro de série, technicien ou date'
 search.setAttribute('aria-label','Rechercher un bris par client, balance, numéro de série, technicien ou date')
 search.autocomplete='off'
 apply.type='submit'
 clear.hidden=true
 form.append(search,apply,clear,reload)
 top.append(nav,form)
 const note=el('p','muted'),feedback=el('p'),list=el('div','sceau-liste'),more=bouton('Afficher la suite')
 note.setAttribute('role','status')
 feedback.setAttribute('role','status')
 more.hidden=true
 root.replaceChildren(style,top,feedback,note,list,more)
 function lock(v){
  busy=v
  for(const b of root.querySelectorAll('button,input'))b.disabled=v
  root.setAttribute('aria-busy',String(v))
 }
 function annoncer(message,erreur=false){
  feedback.className=erreur?'sceau-attente':'sceau-transmis'
  feedback.textContent=message
 }
 function resume(){
  const n=ids.size
  if(n&&!query&&!cursor&&counts?.[box]===n){note.textContent='';return}
  note.textContent=n?(n===1?'1 bris affiché':n+' bris affichés'):
   cursor?'Aucun résultat sur cette page.':query?'Aucun bris trouvé pour cette recherche.':
   box==='pending'?'Aucun bris à traiter.':box==='trash'?'La corbeille des bris est vide.':'Aucun bris archivé.'
 }
 async function classer(r,card,status,action){
  if(!actif()||busy||!list.contains(card)||box!==r.box)return
  const sent=box==='pending',deplacement=action==='trash'||action==='restore'
  const destination=deplacement?(action==='trash'?'trash':'sent'):sent?'sent':'pending'
  lock(true)
  status.textContent='Mise à jour du classement…'
  let relire=false
  try{
   const answer=deplacement?
    await rpc(action,{id:r.id,sha256:r.sha256,version:r.version,trashVersion:r.trashVersion,requestId:crypto.randomUUID()}):
    await rpc(sent?'markSent':'reopen',{id:r.id,sha256:r.sha256,version:r.version,requestId:crypto.randomUUID()})
   if(!actif())return
   const item=answer?.item
   if(answer?.ok!==true||!ligne(item,destination)||item.id!==r.id||item.sha256!==r.sha256||
      (deplacement?item.version!==r.version||item.trashVersion!==r.trashVersion+1:item.version!==r.version+1))throw Error()
   fermer?.()
   ids.delete(r.id)
   card.remove()
   const res={...counts}
   res[box]=Math.max(0,res[box]-1)
   res[destination]++
   afficherComptes(res)
   annoncer((action==='trash'?'Bris déplacé dans la corbeille.':action==='restore'?'Bris restauré dans les archives.':
    sent?'Envoi confirmé et bris archivé.':'Bris remis dans « À traiter ».')+' '+r.name)
   resume()
   relire=ids.size===0
  }catch{
   if(!actif())return
   annoncer('Classement non confirmé. Vérifiez les listes avant de recommencer.',true)
   relire=true
  }finally{if(actif())lock(false)}
  // Réconcilier au serveur en cas de conflit ou de réponse perdue. Ne jamais
  // répéter l’écriture ni présumer que l’autre administrateur a fait le même choix.
  if(relire&&actif())await load(false,true)
 }
 function row(r){
  const card=el('article','card'),info=el('div','sceau-meta'),actions=el('div','sceau-commandes')
  card.dataset.id=r.id
  const trash=r.box==='trash',sent=r.box==='sent',status=el('span','muted')
  status.setAttribute('role','status')
  const download=bouton('Télécharger le PDF','primary')
  download.setAttribute('aria-label','Télécharger le PDF · '+r.name)
  const preview=bouton('Visualiser le PDF','','preview')
  preview.setAttribute('aria-label','Visualiser le PDF · '+r.name)
  const move=trash?bouton('Restaurer','','restore'):bouton(sent?'Remettre à traiter':'Marquer comme envoyé','',sent?'reopen':'markSent')
  const date=jour.format(new Date(r.date+'T12:00:00Z'))
  info.append(el('small','muted',date+' · '+r.technician),el('h3','',r.client),
   el('p','',r.scale+(r.serial?' · N° '+r.serial:'')))
  // L'heure de création du formulaire ne date ni la coupe ni l'envoi.
  // Un ancien moteur fournit seulement le nom, avec son éventuel numéro de copie.
  if(nombre(r.createdAt)&&r.createdAt>0&&r.createdAt<=8640000000000000)
   info.append(el('small','muted','Formulaire créé le '+horodatage.format(r.createdAt)))
  download.title=r.name
  info.append(el('small','muted',r.name))
  if(r.version>0)info.append(el('small',sent||trash?'sceau-transmis':'sceau-attente',
   (sent||trash?'Envoi confirmé':'Remis à traiter')+' le '+horodatage.format(r.changedAt)+' par '+r.changedBy))
  if(trash)info.append(el('small','muted','Retiré le '+horodatage.format(r.trashAt)+' par '+r.trashBy))
  if(r.state==='archived')info.append(el('strong','sceau-attente','Lien avec le rapport à confirmer'))
  info.append(status)
  if(visualiser)actions.append(preview)
  actions.append(download,move)
  card.append(info,actions)
  if(sent&&nombre(r.trashVersion)){
   const remove=bouton('Supprimer','','trash')
   actions.append(remove)
   remove.onclick=()=>question(remove,'Déplacer « '+r.name+' » dans la corbeille des bris ? Le PDF et la preuve d’envoi seront conservés.','Mettre à la corbeille')
  }
  move.onclick=()=>question(move,trash?'Restaurer « '+r.name+' » dans les archives sans modifier son envoi ?':
   sent?'Remettre « '+r.name+' » dans « À traiter » ? Le PDF reste disponible.':
   'Avez-vous déjà transmis « '+r.name+' » à Mesures Canada ? Votre confirmation archive ce bris. CDQ n’envoie aucun fichier.',
   trash?'Restaurer':sent?'Remettre à traiter':'Confirmer l’envoi')
  function question(origin,prompt,label){
   if(!actif()||busy||!list.contains(card))return
   fermer?.()
   annoncer('')
   status.textContent=''
   const q=el('div','sceau-question'),buttons=el('div','sceau-reponse')
   const cancel=bouton('Annuler','','cancel'),confirm=bouton(label,'primary','confirm')
   q.setAttribute('role','group')
   q.setAttribute('aria-label',prompt)
   buttons.append(cancel,confirm)
   q.append(el('p','',prompt),buttons)
   actions.hidden=true
   card.append(q)
   fermer=()=>{q.remove();actions.hidden=false;fermer=null}
   cancel.onclick=()=>{if(!busy){fermer?.();origin.focus()}}
   confirm.onclick=()=>{if(q.isConnected)classer(r,card,status,origin.dataset.action)}
   q.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();cancel.click()}}
   cancel.focus({preventScroll:true})
   q.scrollIntoView({block:'nearest'})
  }
  preview.onclick=()=>lire(true)
  download.onclick=()=>lire(false)
  async function lire(apercu){
   if(!actif()||busy||!list.contains(card))return
   fermer?.()
   annoncer('')
   lock(true)
   status.textContent='Vérification du PDF…'
   try{
    const pdf=await rpc('download',{id:r.id})
    if(!actif())return
    if(pdf?.ok!==true||pdf.sha256!==r.sha256||pdf.name!==r.name)throw Error()
    const message=await (apercu?visualiser:telecharger)({...pdf,scale:r.scale},actif)
    if(actif())status.textContent=message||(apercu?'':'Téléchargement demandé.')
   }catch{
    if(actif())status.textContent=apercu?'Aperçu indisponible. Vérifiez votre accès et réessayez.':'Téléchargement interrompu. Vérifiez la connexion et réessayez.'
   }finally{if(actif())lock(false)}
  }
  return card
 }
 async function load(next=false,conserver=false){
  if(!actif()||busy||next&&!cursor)return
  fermer?.()
  if(!conserver)annoncer('')
  lock(true)
  if(!next){
   if(conserver)search.value=query
   query=search.value.trim()
   cursor='';ids.clear();cursors.clear()
   list.replaceChildren()
   afficherComptes(null)
  }
  clear.hidden=!query
  more.hidden=true
  note.textContent='Chargement des bris de sceau…'
  try{
   const data=await rpc('list',{box,query,cursor,limit:30})
   if(!actif())return
   const rows=data?.items,after=data?.nextCursor,total=data?.counts
   if(data?.ok!==true||!Array.isArray(rows)||rows.length>30||!rows.every(r=>ligne(r,box))||
      !nombre(total?.pending)||!nombre(total?.sent)||
      (total.trash!=null||box==='trash')&&!nombre(total.trash)||
      box==='sent'&&rows.some(r=>nombre(r.trashVersion)!==nombre(total.trash))||
      typeof after!=='string'||after.length>80||after&&cursors.has(after))throw Error()
   const nextIds=new Set(ids)
   const cards=rows.map(r=>{
    if(nextIds.has(r.id))throw Error()
    nextIds.add(r.id)
    return row(r)
   })
   list.append(...cards)
   for(const r of rows)ids.add(r.id)
   cursor=after
   if(cursor)cursors.add(cursor)
   afficherComptes(total)
   resume()
  }catch{
   if(actif())note.textContent=navigator.onLine?'Liste indisponible. Vérifiez vos accès et réessayez.':'Hors ligne. Reconnectez-vous puis actualisez la liste.'
  }finally{
   if(actif()){more.hidden=!cursor;lock(false)}
  }
 }
 reload.onclick=()=>load()
 form.onsubmit=e=>{e.preventDefault();load()}
 clear.onclick=()=>{search.value='';load()}
 more.onclick=()=>load(true)
 load()
}
