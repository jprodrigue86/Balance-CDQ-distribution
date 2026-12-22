// Dans la WebView Android, une URL blob seule n'est pas un fichier enregistré.
// Le pont PDF du lecteur rend un reçu; les autres formats restent consultables.
;(() => {
 'use strict'
 const O=window.One
 const mobile=O.host&&new URLSearchParams(location.search).get('host')==='android'
 O.androidHost=mobile
 if(!mobile)return
 const pending=new Set()
 const result=r=>O.toast(r?.message||(r?.ok?'PDF enregistré.':'Le PDF n’a pas été enregistré.'),r?.ok?'':'error')
 window.cdqNativePdfDownloadResultV2657=(id,r)=>{if(pending.delete(id))result(r)}
 function file(name,blob){
  return new Promise((yes,no)=>{
   const r=new FileReader()
   r.onload=()=>yes(r.result.split(',')[1])
   r.onerror=()=>no(Error('Impossible de lire '+name))
   r.readAsDataURL(blob)
  })
 }
 function sheet(name){
  const dialog=document.createElement('dialog')
  const close=document.createElement('button')
  close.className='btn'
  close.textContent='Fermer'
  close.onclick=()=>dialog.close()
  const title=document.createElement('h2')
  title.textContent=name
  const body=document.createElement('div')
  body.className='stack'
  body.append(title,close)
  dialog.append(body)
  document.body.append(dialog)
  dialog.onclose=()=>dialog.remove()
  dialog.showModal()
  return body
 }
 O.download=async(name,blob)=>{
  try{
   if(/\.pdf$/i.test(name)){
    const native=window.BalanceCDQNative
    if(!native?.downloadPdf)throw Error('Le lecteur Android ne peut pas enregistrer ce PDF.')
    const id=O.uid('pdf'),payload=await file(name,blob)
    pending.add(id)
    const receipt=JSON.parse(native.downloadPdf(id,name,payload))
    if(!receipt.pending){pending.delete(id);result(receipt)}
    return
   }
   const body=sheet(name)
   if(blob.type.startsWith('image/')){
    const img=document.createElement('img')
    img.alt=name
    img.src=URL.createObjectURL(blob)
    img.onload=()=>URL.revokeObjectURL(img.src)
    body.insertBefore(img,body.lastChild)
    return
   }
   const text=await blob.text()
   const area=document.createElement('textarea')
   area.readOnly=true;area.rows=7;area.value=text
   area.setAttribute('aria-label','Contenu du fichier')
   const action=document.createElement('button')
   action.textContent='Copier le contenu';action.className='btn primary'
   const state=document.createElement('p')
   state.textContent='Copie locale. Conserve ces données dans un emplacement privé.'
   action.onclick=async()=>{
    area.focus();area.select()
    try{await navigator.clipboard.writeText(text);state.textContent='Contenu copié.'}
    catch{state.textContent='Utilise la commande Copier sur la sélection.'}
   }
   body.lastChild.before(state,area,action)
  }catch(e){O.toast(e.message,'error')}
 }
 document.addEventListener('click',event=>{
  const a=event.target.closest('a[download][href^="data:"]')
  if(!a)return
  event.preventDefault()
  const file=a.getAttribute('href'), sep=file.indexOf(',')
  const type=file.substring(5,file.indexOf(';'))
  if(sep<0||!['image/jpeg','application/pdf'].includes(type))return
  const bytes=Uint8Array.from(atob(file.slice(sep+1)),c=>c.charCodeAt(0))
  O.download(a.download,new Blob([bytes],{type}))
 })
})()
