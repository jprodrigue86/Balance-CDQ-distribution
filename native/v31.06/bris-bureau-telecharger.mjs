import {downloadPdf} from './pdf-download-v2657.mjs'

// Garder la date et le numéro de copie à la fin du nom, y compris pour les
// clients dont le libellé dépasse la limite de 160 caractères du pont Android.
const nettoyer=texte=>texte.normalize('NFC')
  .replace(/[\x00-\x1f\x7f/\\:*?"<>|\u202a-\u202e\u2066-\u2069]/gu,'-')
  .replace(/^[. ]+|[. ]+$/g,'')
async function nomLocal(name,scale){
  if(typeof name!=='string'||!/\.pdf$/i.test(name))throw Error('Nom du bris de sceau invalide.')
  const base=nettoyer(name.slice(0,-4))
  if(!base)throw Error('Nom du bris de sceau manquant.')
  const utf8=new TextEncoder()
  let court=base
  if(base.length>160||utf8.encode(base).length>240){
    // Deux longues archives peuvent avoir le même début (client) et la
    // même fin (technicien, jour et copie). Garder la balance et un repère
    // stable tiré du nom complet, même quand les PDF sont identiques.
    const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',utf8.encode(name)))
    const repere=Array.from(hash.slice(0,6),b=>b.toString(16).padStart(2,'0')).join('')
    const points=Array.from(base),instrument=Array.from(typeof scale==='string'?nettoyer(scale):'')
    const label=instrument.length>16?[...instrument.slice(0,7),'…',...instrument.slice(-8)]:instrument
    const fin=base.match(/\d{4}-\d\d-\d\d(?: - \d{2,4})?$/)?.[0]||points.slice(-19).join('')
    court=[points.slice(0,16).join('').trimEnd()+'…',label.join(''),repere,fin].filter(Boolean).join(' - ')
  }
  if(/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(court))court='CDQ-'+court
  return court+'.pdf'
}

export async function telechargerBris({name,scale,sha256,pdfBase64},actif=()=>true,apercu=false){
  function verifier(){
    if(!actif())throw new DOMException('Le dossier du bris de sceau a changé.','AbortError')
  }
  verifier()
  if(typeof sha256!=='string'||!/^[a-f0-9]{64}$/i.test(sha256)||
     typeof pdfBase64!=='string'||pdfBase64.length>1600000)
    throw Error('Réponse de téléchargement du bris de sceau invalide.')
  let pdf
  try{pdf=atob(pdfBase64)}catch{throw Error('Impossible de décoder le bris de sceau.')}
  if(pdf.length>=1200000||!pdf.startsWith('%PDF-')||!pdf.trimEnd().endsWith('%%EOF'))
    throw Error('Le PDF du bris de sceau est invalide ou incomplet.')
  const bytes=Uint8Array.from(pdf,c=>c.charCodeAt(0))
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
  const hex=Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('')
  if(hex!==sha256.toLowerCase())throw Error('Le PDF ne correspond pas au bris de sceau sélectionné.')
  const fichier=await nomLocal(name,scale)
  verifier()
  if(apercu){
    const {openPreview}=await import('./file-preview-v3073.mjs')
    verifier()
    const file=new File([bytes],fichier,{type:'application/pdf'})
    if(!openPreview({current:actif,pdfOnly:true,file}))throw Error('Aperçu indisponible.')
    return ''
  }
  await downloadPdf(new Blob([bytes],{type:'application/pdf'}),fichier,verifier)
  return 'Téléchargement demandé.'
}
