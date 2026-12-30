// Les fiches d’examen sont des PDF éditables, hors du moteur de mesures.
// Seul le modèle vierge est créé ici. Les modifications passent par le lecteur ordinaire.
const definitions = [
  ["2-10", "Fiche examen balance 2-10 à 2-30 CDQ  V2.pdf", "24d553626ef386f39bf9aacc3adfc457978a72eb5689d3bec5aaf4195999c087"],
  ["3-10", "Fiche examen balance 3-10 CDQ  V3.pdf", "5b4a8393c43734b44c9a969c0015d5562cd3b97dcae84b297e0aa957670111c4"],
  ["3-13", "Fiche examen balance 3-13 CDQ  V2.pdf", "3da40c155b3432bed5797ddb5817db8794a7ce6d7a317f0703b9991846fd8515"],
  ["4-10", "Fiche examen balance 4-10 CDQ  V2.pdf", "0d20bad3ecd70b2777c3b3dbbc0bcf61d742d6dfead531ea0b512c0c1d8cdd8d"],
  ["7-10", "Fiche examen balance 7-10 CDQ  V2.pdf", "d0beef2c3e9143233e2aad1f03503e7829385bd70f96f56dc8f733159b5c7155"],
  ["9-10", "Fiche examen balance 9-10 CDQ  V2.pdf", "fc0e057972f64cdc4bc79df2c31bcd696c567f09108515716ee9937c618350dc"],
  ["9-20", "Fiche examen balance 9-20 CDQ  V2.pdf", "ff38378f2ade4df6cb67fe006c80ad7f2dae77a4aed1c786d9bf01db6fca6def"],
  ["9-30", "Fiche examen balance 9-30 CDQ  V2.pdf", "66a2c552b222dab51b57df14c19b2855b05142ab643f0d9ed372a6cb3e926605"]
];
export const examens = Object.freeze(definitions.map(([id,name,sha256])=>Object.freeze({
  id,name,sha256,family:'examen-'+id,label:id==='2-10'?'2-10 à 2-30':id
})));
const hex=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
const hash=value=>hex(new TextEncoder().encode(value));
const normalized=s=>String(s).normalize('NFC').trim().replace(/\s+/g,' ').toLocaleLowerCase('fr-CA');
const nameAt=(model,n)=>n===1?model.name:model.name.slice(0,-4)+' ('+n+').pdf';
function nextName(model,files){
  const used=new Set(files.map(f=>normalized(f.nom||f.name||'')));
  for(let n=1;n<=used.size+1;n++)if(!used.has(normalized(nameAt(model,n))))return n;
}
async function readTemplate(model,read,silo){
  const folder=silo?'silos-cdq':'examens-cdq';
  const label=silo?'Le modèle de silo':'La fiche d’examen';
  const reply=await read(new URL('./assets/templates/'+folder+'/'+model.id+'.pdf',import.meta.url));
  if(!reply.ok)throw Error(label+' est indisponible. Vérifiez la mise à jour de CDQ.');
  const bytes=await reply.arrayBuffer();
  if(new TextDecoder().decode(bytes.slice(0,5))!=='%PDF-'||await hex(bytes)!==model.sha256)
    throw Error(label+' ne correspond pas à la version approuvée. Aucune copie créée.');
  return new Blob([bytes],{type:'application/pdf'});
}
function checkDestination(response,id,client){
  const folder=response?.contenu;
  if(!folder||folder.id!==id||!Array.isArray(folder.fichiers)||
    (response.idCompagnie&&response.idCompagnie!==client)||
    (response.source&&!['drive','cdq-drive','cdq-cloudflare'].includes(String(response.source).toLowerCase()))||
    [response,folder].some(r=>r.ok===false||r.charge===false||r.complete===false||r.partial||r.incomplete||r.truncated||r.tronque||r.nextPageToken))
    throw Error('Impossible de confirmer les fichiers du dossier. Actualisez le client.');
  return folder.fichiers;
}

// Aucun fichier distant avant validation du modèle approuvé par le lecteur PDF local.
export async function verifierFormulaire3088(lib,blob){
  const doc=await lib.PDFDocument.load(await blob.arrayBuffer(),{updateMetadata:false});
  if(!doc.getPageCount()||!doc.getForm().getFields().length)throw Error('Ce modèle PDF ne possède aucun champ utilisable.');
}

// Les délais bornent seulement les préparatifs et le reçu de création. Une réponse
// tardive ne peut ni ouvrir le lecteur ni faire perdre le ticket de reprise.
function preparation3088(check,timeoutMs){
  let expired=false,timer;
  const deadline=new Promise((_,reject)=>{
    timer=setTimeout(()=>{expired=true;reject(Error('Délai de création dépassé. Réessayez le même modèle pour reprendre la demande.'));},timeoutMs);
  });
  return {guard(){check();if(expired)throw Error('Demande expirée.');},
    wait:task=>Promise.race([task,deadline]),finish:()=>clearTimeout(timer)};
}

// Seul un choix du catalogue correspondant donne accès à son PDF approuvé.
export function createExam(options){
  return createTemplate(examens.find(m=>m.id===options.id),false,options);
}
export async function createSilo(options){
  const {silos,siloGenerique}=await import('./silos-cdq-v3086.mjs');
  const choices=options.genericSilo===true?[siloGenerique]:silos;
  return createTemplate(choices.find(m=>m.id===options.id),true,options);
}

// Une réponse perdue doit reprendre exactement le même envoi, y compris son nom
// même si la première création est déjà visible. Ne garder ni PDF ni client en clair.
async function createTemplate(model,silo,{owner,client,guard:check,destination,readFolder,encode,upload,open,storage=localStorage,read=fetch,preflight,timeoutMs=35000}){
  if(!model||!owner||!client)throw Error(silo?'Sélectionnez une compagnie et un modèle de silo valide.':'Sélectionnez une compagnie et une fiche valide.');
  const stage=preparation3088(check,timeoutMs),guard=stage.guard;
  let saved;
  try{
    saved=await stage.wait(prepare());
  }finally{stage.finish();}
  return saved();

  async function prepare(){
    guard();
    const blob=await readTemplate(model,read,silo);
    guard();
    if(preflight){await preflight(blob);guard();}
    const folder=await destination(model.family);
    guard();
    if(!folder?.id||folder.id===client||folder.kind!=='report')throw Error('Dossier de rapports introuvable.');
    // Une demande sans réponse de l’ancien « 4 pattes » doit conserver
    // exactement son nom et sa clé, même après l’arrivée du modèle générique.
    const prefix=!silo?'cdq.exam.create.3086.':model.genericSilo?'cdq.silo.create.3090.':'cdq.silo.create.3086.';
    const slot=prefix+await hash(JSON.stringify([owner,client,folder.id,model.family,model.sha256]));
    guard();
    const files=checkDestination(await readFolder(folder.id,client),folder.id,client);
    guard();
    const bytes=await encode(blob);
    guard();
    let ticket;
    try{
      const existing=storage.getItem(slot);
      if(existing!==null){
        ticket=JSON.parse(existing);
        if(!Number.isSafeInteger(ticket.n)||ticket.n<1||!/^copy-[a-f0-9]{64}$/.test(ticket.key))throw Error();
      }else{
        const key='copy-'+await hash(slot+crypto.randomUUID());
        guard();
        if(storage.getItem(slot)!==null)throw Error();
        ticket={key,n:nextName(model,files)};
        storage.setItem(slot,JSON.stringify(ticket));
      }
    }catch{throw Error('Impossible de réserver cette création. Vérifiez le stockage de CDQ avant de réessayer.');}
    guard();
    const name=nameAt(model,ticket.n);
    const result=await upload([model.family,folder.id,client,name,ticket.key,bytes]);
    guard();
    if(!result?.ok||!result.id||!result.revision||result.clientId!==client||result.destinationId!==folder.id||
        typeof result.nom!=='string'||!result.nom.endsWith('.pdf')||
        (silo&&(result.ok!==true||(result.family!==undefined&&result.family!==model.family)||result.nom!==name)))
      throw Error(silo?'Création non confirmée. Réessayez le même modèle de silo pour reprendre cette demande.':
        'Création non confirmée. Réessayez la même fiche pour reprendre cette demande.');
    return async function reopen(){
      check();
      try{
        if(await open(result,blob)===false)throw Error('Le lecteur n’a pas confirmé l’ouverture.');
      }catch(cause){
        check();
        const detail=String(cause?.message||'').slice(0,180);
        throw Object.assign(Error('« '+result.nom+' » est '+(silo?'enregistré':'enregistrée')+' dans le dossier client. '+detail+' Réessayez pour ouvrir cette copie.'),{retryOpening:reopen});
      }
      if(storage.getItem(slot)===JSON.stringify(ticket))storage.removeItem(slot);
      return result;
    };
  }
}
