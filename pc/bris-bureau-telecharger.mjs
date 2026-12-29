import {downloadPdf} from './pdf-download-v2657.mjs'

// Garder la date et le numéro de copie à la fin du nom, y compris pour les
// clients dont le libellé dépasse la limite de 160 caractères du pont Android.
function nomLocal(name){
  if(typeof name!=='string'||!/\.pdf$/i.test(name))throw Error('Nom du bris de sceau invalide.')
  const base=name.slice(0,-4).normalize('NFC')
    .replace(/[\x00-\x1f\x7f/\\:*?"<>|\u202a-\u202e\u2066-\u2069]/gu,'-')
    .replace(/^[. ]+|[. ]+$/g,'')
  if(!base)throw Error('Nom du bris de sceau manquant.')
  const utf8=new TextEncoder()
  let court=base
  if(base.length>160||utf8.encode(base).length>240){
    const points=Array.from(base)
    court=points.slice(0,30).join('')+'…'+points.slice(-29).join('')
  }
  if(/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(court))court='CDQ-'+court
  return court+'.pdf'
}

export async function telechargerBris({name,sha256,pdfBase64},actif=()=>true){
  function verifier(){
    if(!actif())throw new DOMException('Le dossier du bris de sceau a changé.','AbortError')
  }
  verifier()
  const fichier=nomLocal(name)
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
  verifier()
  await downloadPdf(new Blob([bytes],{type:'application/pdf'}),fichier,verifier)
  return 'Téléchargement demandé.'
}
