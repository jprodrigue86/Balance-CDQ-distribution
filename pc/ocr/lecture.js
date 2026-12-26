// Seules les deux ressources statiques du paquet local sont chargées.
// Ni la photo ni le texte extrait ne quittent ce traitement sur le PC.
'use strict'
importScripts('./tesseract-core-lstm.js')
async function ressource(name, expected) {
  const response = await fetch(new URL(name, self.location.href), {
    mode:'same-origin', redirect:'error', credentials:'omit'
  })
  if (!response.ok) throw Error()
  const bytes = await response.arrayBuffer()
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
  if (Array.from(digest,n=>n.toString(16).padStart(2,'0')).join('') !== expected) throw Error()
  return new Uint8Array(bytes)
}
self.onmessage = async ({data}) => {
  try {
    if (!(data instanceof ArrayBuffer) || !data.byteLength || data.byteLength>6*1024*1024) throw Error()
    const [wasmBinary, langue] = await Promise.all([
      ressource('tesseract-core-lstm.wasm','66b17df6e20c5329a17ffa9c202a47eaa3e32500b253d4c7f38e7f2bc01457c3'),
      ressource('fra.traineddata','ced037562e8c80c13122dece28dd477d399af80911a28791a66a63ac1e3445ca')
    ])
    const core = await TesseractCore({wasmBinary, print:()=>{}, printErr:()=>{}})
    core.FS.writeFile('/fra.traineddata',langue)
    core.FS.writeFile('/input',new Uint8Array(data))
    const api = new core.TessBaseAPI()
    let text
    try {
      if (api.Init(null,'fra',1,null)!==0 || api.SetImageFile(1,0)!==0) throw Error()
      api.SetPageSegMode(6)
      if (api.Recognize(null)!==0) throw Error()
      text = (api.GetUTF8Text()||'').trim()
    } finally {
      api.End()
    }
    self.postMessage(text ? {ok:true,text} : {ok:false,vide:true})
  } catch {
    self.postMessage({ok:false})
  }
}
