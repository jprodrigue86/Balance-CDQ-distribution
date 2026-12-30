import {verifierSiloBris} from './bris-silo-v3087.mjs';
import {indexedDraftV2767} from './reader-resume-v2767.mjs';
// Le brouillon de reprise conserve la provenance dans la même écriture que
// les mesures. Le pointeur de navigation ne contient jamais de réponses.
import modeles from './bris-3013-modeles.mjs';
import {eventKey,finalDecision} from './bris-3013-regles.mjs';
import {observation,beforeClose,valuesFor} from './bris-3013-intervention.mjs';
import {layoutBytes} from './bris-3013-placement.mjs';
import {measurementErrorV2736} from './reader-measurements-v2736.mjs';
import {journalDraftEventV3045} from './reader-draft-journal-v3045.mjs';
const verifier=(v,raison)=>{if(!v)throw Error(raison)};
const propre=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key);
const copier=o=>JSON.parse(JSON.stringify(o));
const ids=row=>[row.clientId,row.baseRevision?row.reportId+'-r'+row.baseRevision:row.reportId,row.reportId,row.reportId+'-scale',row.reportId+'-indicator'];
const indexKey=c=>'cdq-bris-index-3013:'+JSON.stringify([c.owner,...ids(c)]);
const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
function encode(bytes){
  let str='';for(let i=0;i<bytes.length;i+=8192)str+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(str);
}
// Helpers d’identification des champs et de prédiction de la frappe du lecteur.
 function texte(v){
  if(v&&typeof v==='object'&&!Array.isArray(v)&&propre(v,'value'))v=v.value;
  if(Array.isArray(v)){verifier(v.length<=1,'Valeur multiple inattendue');v=v[0]}
  verifier(v==null||typeof v==='string'||Number.isFinite(v),'Valeur de mesure inattendue');
  return String(v??'').trim().normalize('NFC');
}
const normaliser=v=>texte(v).replace(/[\s\u00a0\u202f]/gu,'').replace(',','.').toUpperCase();
const absente=v=>['','-','N/É'].includes(normaliser(v));
function serie(m){
  const liste=['client_nom','client_adresse','client_ville','client_province','client_code_postal',
    'identification_balance','indicateur_fabricant','indicateur_modele','indicateur_numero_serie',
    'capacite_maximale','echelon'];
  return [...liste.map(k=>m.prefix+k),m.unit,m.legal,...m.after];
}
function projection(m,fields){
  verifier(fields&&propre(fields,m.legal)&&m.after.every(k=>propre(fields,k)),'Le rapport est incomplet ou le modèle a changé.');
  const entree=Object.fromEntries(serie(m).map(id=>[id,texte(fields[id])]));
  verifier(['','Oui','Non'].includes(entree[m.legal]),'Le statut légal doit être vérifié.');
  return entree;
}
function prevoir(e){
  const c=e.target,s=String(c.value??''),debut=c.selectionStart,fin=c.selectionEnd;
  if(!Number.isInteger(debut)||!Number.isInteger(fin)||debut<0||fin<debut||fin>s.length)return null;
  if(/^insert/.test(e.inputType)&&typeof e.data==='string')return s.slice(0,debut)+e.data+s.slice(fin);
  if(/^delete/.test(e.inputType)){
    if(debut!==fin)return s.slice(0,debut)+s.slice(fin);
    if(e.inputType==='deleteContentBackward')return s.slice(0,Math.max(0,debut-1))+s.slice(fin);
    if(e.inputType==='deleteContentForward')return s.slice(0,debut)+s.slice(fin+1);
  }
  return null;
}

// Une coupure peut laisser deux copies de la même reprise. Une filiation
// n'est valable que pour la révision exacte qui a servi au transfert.
function issueDe(c,ctx,copy,source){
  const trace=copy?.interventionCDQ,prior=source?.interventionCDQ;
  return copy?.dirty&&source?.dirty&&copy.identity!==source.identity&&
    [copy,source].every(v=>v.context?.localCopy===(c.local!==false)&&v.context.owner===c.owner&&
      v.context.clientId===c.clientId&&v.context.fileId===ctx.fileId&&v.context.revision===ctx.revision&&
      v.identity===JSON.stringify([c.owner,v.context.sessionId,ctx.fileId])&&
      v.interventionCDQ?.technicianId===c.owner&&v.interventionCDQ?.key===JSON.stringify(ids(c)))&&
    !!prior.localRevision&&Array.isArray(trace.transfers)&&trace.transfers.some(link=>
      link.sessionId===source.context.sessionId&&link.at===source.at&&link.revision===prior.localRevision);
}
export function repriseBris3013(c,ctx,journal,saved){
  if(!c||!ctx||ctx.owner!==c.owner||ctx.clientId!==c.clientId)return saved;
  if(!c.fresh&&!c.baseRevision&&!saved?.interventionCDQ&&!c.request)return saved;
  const previous=JSON.parse(localStorage.getItem(indexKey(c))||'null');
  // Une sauvegarde intermédiaire a été confirmée pendant la fermeture.
  // La copie source reste intacte jusqu'au prochain point de reprise réussi.
  const source=c.intermediateFrom;
  if(source){
    const {ref,base,at,revision}=source,prior={...c,baseRevision:base},old=journal.read(ref);
    const trace=old?.interventionCDQ,current=journal.read(ctx);
    const conflict='Le brouillon a changé depuis la confirmation. Conservez les deux versions.';
    verifier(!previous&&ctx.fileId===ref.fileId&&
      (c.silo===true?!ctx.localCopy&&!ref.localCopy&&ctx.revision===JSON.stringify(['',null,c.driveRevision]):
        ctx.localCopy&&ctx.revision===JSON.stringify([c.reportId,c.baseRevision,'']))&&
      (!current?.dirty||current.identity===old?.identity)&&journal.current(ctx)&&
      (!saved?.dirty||!saved.identity||saved.identity===old?.identity)&&
      old?.dirty&&old.at===at&&trace?.localRevision===revision&&trace.key===JSON.stringify(ids(prior))&&
      trace.intermediateSave===c.request&&JSON.stringify(old.context)===JSON.stringify(ref)&&
      JSON.stringify(ref)===localStorage.getItem(indexKey(prior))&&
      localStorage.getItem('cdq-recovered:3013:'+old.identity)!==String(at),conflict);
    const interventionCDQ={...trace,key:JSON.stringify(ids(c))};
    delete interventionCDQ.intermediateSave;
    return {...old,context:ctx,interventionCDQ,rebased:true};
  }
  if(!previous){
    if(saved?.interventionCDQ&&localStorage.getItem('cdq-recovered:3013:'+saved.identity)===String(saved.at))return null;
    return saved;
  }
  const old=journal.read(previous),trace=old?.interventionCDQ;
  verifier(previous.owner===c.owner&&previous.clientId===c.clientId&&previous.fileId===ctx.fileId&&
    previous.localCopy===(c.local!==false)&&ctx.localCopy===previous.localCopy&&old?.dirty&&old.context?.owner===c.owner&&
    old.context.clientId===c.clientId&&old.context.sessionId===previous.sessionId&&
    old.context.fileId===ctx.fileId&&old.context.revision===previous.revision&&trace?.key===JSON.stringify(ids(c))&&trace.technicianId===c.owner,'Le brouillon du bris de sceau n’est pas identifiable.');
  const transferred=saved?.dirty&&saved.identity!==old.identity&&saved.at===old.at&&
    saved.interventionCDQ?.key===trace.key&&saved.interventionCDQ?.localRevision===trace.localRevision&&
    JSON.stringify(saved.fields)===JSON.stringify(old.fields);
  const replaced=saved?.dirty&&saved.identity!==old.identity&&saved.interventionCDQ?.key===trace.key&&
    saved.interventionCDQ?.technicianId===c.owner&&saved.context.revision===ctx.revision&&
    localStorage.getItem('cdq-recovered:3013:'+saved.identity)===String(saved.at);
  if(saved?.dirty&&saved.identity!==old.identity&&!transferred&&!replaced){
    // L'écriture de la nouvelle copie a réussi avant celle de l'index.
    if(issueDe(c,ctx,saved,old))return {...saved,prior:previous,priorRevision:trace.localRevision};
    // Si l'index est déjà à jour, seul le marqueur de l'ancienne copie manque.
    if(!issueDe(c,ctx,old,saved))throw Error('Deux saisies locales sont en attente pour ce rapport. Conservez les deux versions.');
  }
  if(saved?.conflict&&!trace.requestId)throw Error('Le rapport a changé. Conservez le brouillon du bris de sceau.');
  // Une révision avancée ne peut servir à écraser le rapport. Vérifier
  // uniquement le reçu du dernier enregistrement déjà mis en file.
  if(previous.revision!==ctx.revision){
    verifier(trace.requestId&&c.request===trace.requestId,'Le rapport a changé avant la reprise.');
    return {...old,fields:null,dirty:false,context:ctx,prior:previous};
  }
  return {...old,context:ctx,prior:previous};
}
async function canvasIC3161F(api,assets,original){
  const task=api.getDocument({data:original.slice(),isEvalSupported:false,enableXfa:false,
    standardFontDataUrl:assets+'standard_fonts/',cMapUrl:assets+'cmaps/',cMapPacked:true,wasmUrl:assets+'wasm/'});
  try{
    const doc=await task.promise;
    verifier(doc.numPages===1,'Le formulaire doit comporter une page.');
    const page=await doc.getPage(1),vp=page.getViewport({scale:3}),canvas=document.createElement('canvas');
    verifier(vp.width===2376&&vp.height===1836&&vp.rotation===0,'Page du bris de sceau non conforme.');
    canvas.width=vp.width;canvas.height=vp.height;
    await page.render({canvasContext:canvas.getContext('2d'),viewport:vp,annotationMode:api.AnnotationMode.DISABLE}).promise;
    return canvas;
  }finally{await task.destroy()}
}
let templatePromise;
async function originalIC3161F(call,report){
  if(!templatePromise)templatePromise=(async()=>{
    const r=await call('template',{report}),bytes=decode(r.pdfBase64);
    verifier(bytes.length===255163&&await digest(bytes)==='ec81ed4a5680040b8e44fa4d37422a4f49fbb3112509aca52f0235a07da1e1d9',
      'Le modèle vierge de Mesures Canada n’a pas pu être vérifié.');
    return bytes;
  })().catch(e=>{templatePromise=null;throw e});
  return templatePromise;
}

export function suivreBris3013({c,engine,context,saved,surface,definitions,capture,checkpoint,
  active,blocked,tell,marker,api,assets,onError,currentTechnician}){
  const silo=c?.silo===true;
  if(!silo&&(!c||!engine||!propre(modeles,c.model)))return null;
  if(silo&&engine)throw Error('Deux origines déclarées pour ce rapport de silo.');
  const m=silo?verifierSiloBris(c,context,capture()):modeles[c.model];
  const trace=saved?.interventionCDQ;
  if(!c.fresh&&!trace&&!c.baseRevision)return null;
  let rev=c.baseRevision||0,revision=String(rev),nextRevision=rev+1;
  verifier(silo||!c.baseRevision||engine.baseRevision===rev||c.confirmOnly&&trace?.requestId===c.request&&
    engine.baseRevision===nextRevision,'La révision du rapport a changé.');
  const autorises=new Set(m.after);let key=JSON.stringify(ids(c));
  if(!silo)verifier(engine.reportId===c.reportId&&engine.clientId===c.clientId&&m.sha256===c.templateSha256&&
    engine.template.sha256===c.sourceSha256,'Le modèle de cette intervention n’a pas pu être confirmé.');
  verifier(!trace||trace.key===key&&trace.technicianId===c.owner&&trace.model===c.model&&trace.date===c.date,
    'Le brouillon du bris appartient à une autre intervention.');
  const initial=projection(m,capture());
  const depart=trace?.depart||Object.fromEntries(m.after.map(n=>[n,initial[n]]));
  const mesures=new Map((trace?.mesures||[]).map(item=>[item.field,item]));
  const intentions=new Map(),waiters=new Map(),ecoutes=[];
  let journal=trace?copier(trace):{v:1,key,date:c.date,model:c.model,technicianId:c.owner,
    technician:c.technician,depart,mesures:[],required:false};
  let detached=false,presentation=null,working=false,receipt=null,wake=null;
  let expectedRevision=saved?.priorRevision||trace?.localRevision||null;
  if(saved?.prior&&saved.prior.sessionId!==context?.sessionId&&trace&&
      saved.identity===JSON.stringify([c.owner,saved.prior.sessionId,saved.prior.fileId])){
    // Ces références sont écrites avec les mesures, avant l'index et les
    // marqueurs. Elles restent disponibles même si la fenêtre se ferme.
    (journal.transfers??=[]).push({sessionId:saved.prior.sessionId,at:saved.at,revision:trace.localRevision});
  }
  const alive=()=>!detached&&active();
  const check=()=>verifier(alive(),'La séance ou le rapport a changé.');
  function persist(){
    check();
    verifier(context&&context.owner===c.owner&&context.clientId===c.clientId&&checkpoint(),
      'Brouillon non confirmé. Conservez le rapport ouvert et vérifiez l’espace disponible.');
  }
  function assertCurrent(){
    check();
    if(context){
      const previous=JSON.parse(localStorage.getItem(indexKey(c))||'null');
      if(saved?.rebased){
        const {ref,base,at,revision}=c.intermediateFrom;
        const old=JSON.parse(localStorage.getItem('cdq-reader-draft-v2767:'+saved.identity)||'null');
        verifier(!previous&&old?.at===at&&old.interventionCDQ?.localRevision===revision&&
          localStorage.getItem(indexKey({...c,baseRevision:base}))===JSON.stringify(ref)&&
          localStorage.getItem('cdq-recovered:3013:'+saved.identity)!==String(at),
          'Le brouillon du bris a été repris dans un autre lecteur.');
        return;
      }
      if(previous||expectedRevision){
        // Au redémarrage, la session de l’index est celle du rédacteur
        // précédent. La première écriture transférera le pointeur.
        const ref=previous||saved?.prior||
          (saved?.interventionCDQ?.localRevision===expectedRevision&&saved.context)||context;
        const entry=indexedDraftV2767(ref),trace=entry?.interventionCDQ;
        verifier(ref.owner===c.owner&&ref.clientId===c.clientId&&ref.fileId===context.fileId&&
          ref.localCopy===context.localCopy&&trace?.key===key&&trace.technicianId===c.owner&&
          trace.localRevision&&[expectedRevision,journal.localRevision].includes(trace.localRevision),
          'Le brouillon du bris a changé dans un autre lecteur. Rouvrez la copie avant de continuer.');
      }
    }
  }
  function state(){
    if(detached)return null;
    assertCurrent();
    // Après un OK « Non », les gestes restent en mémoire dans ce lecteur
    // pour un éventuel passage à Oui. Le brouillon propre n'est pas un
    // formulaire en attente et ne doit pas être indexé comme tel.
    if(!journal.required&&(!mesures.size||apresNonAcquitte&&texte(capture()?.[m.legal])==='Non'))return null;
    if(lastSave?.local&&!journal.sealId&&!journal.requestId)journal.intermediateSave=lastSave.id;
    else delete journal.intermediateSave;
    journal.localRevision=crypto.randomUUID();journal.mesures=[...mesures.values()];return journal;
  }
  function pointer(){
    if(!context||detached)return;
    localStorage.setItem(indexKey(c),JSON.stringify(context));
    expectedRevision=journal.localRevision;
    if(saved?.rebased){
      const {ref,base,at,revision}=c.intermediateFrom;
      const prior=indexKey({...c,baseRevision:base});
      const old=JSON.parse(localStorage.getItem('cdq-reader-draft-v2767:'+saved.identity)||'null');
      delete saved.rebased;
      if(ref.sessionId!==context.sessionId&&old?.at===at&&old.interventionCDQ?.localRevision===revision){
        localStorage.setItem('cdq-recovered:3013:'+saved.identity,String(at));
        journalDraftEventV3045(localStorage,{owner:c.owner,cause:'transfert-bris',identity:saved.identity,
          fileId:context.fileId,clientId:c.clientId,draftAt:at});
      }
      if(localStorage.getItem(prior)===JSON.stringify(ref)&&
        (ref.sessionId===context.sessionId||localStorage.getItem('cdq-recovered:3013:'+saved.identity)===String(at)||
          old?.interventionCDQ?.key===key&&old.interventionCDQ.localRevision===expectedRevision&&
          JSON.stringify(old.context)===JSON.stringify(context)))
        localStorage.removeItem(prior);
    }
    for(const link of journal.transfers||[]){
      if(link.sessionId===context.sessionId)continue;
      const old=JSON.stringify([c.owner,link.sessionId,context.fileId]);
      const entry=JSON.parse(localStorage.getItem('cdq-reader-draft-v2767:'+old)||'null');
      if(entry?.identity===old&&entry.at===link.at&&entry.interventionCDQ?.key===key&&
        entry.interventionCDQ.technicianId===c.owner&&entry.interventionCDQ.localRevision===link.revision){
        localStorage.setItem('cdq-recovered:3013:'+old,String(entry.at));
        journalDraftEventV3045(localStorage,{owner:c.owner,cause:'transfert-bris',identity:old,
          fileId:context.fileId,clientId:c.clientId,draftAt:entry.at});
      }
    }
    delete journal.transfers;
    if(saved)delete saved.prior;
  }
  function clearPointer(){
    const ref=JSON.parse(localStorage.getItem(indexKey(c))||'null');
    if(!ref||!context||ref.sessionId!==context.sessionId||ref.fileId!==context.fileId)return;
    const entry=indexedDraftV2767(ref);
    if(entry?.interventionCDQ?.key===key&&entry.interventionCDQ.localRevision===expectedRevision)
      localStorage.removeItem(indexKey(c));
  }
  function rpc(action,payload){
    check();
    return new Promise((resolve,reject)=>{
      const requestId=crypto.randomUUID();
      const timer=setTimeout(()=>{waiters.delete(requestId);reject(Error('Confirmation du service en attente. Vos brouillons sont conservés.'));},35000);
      waiters.set(requestId,{resolve,reject,timer});
      tell({type:'CDQ_READER_BRIS_3013',readerRequestId:marker,requestId,action,payload:{...payload,key}});
    });
  }
  function receive(d){
    const w=waiters.get(d.requestId);
    if(!alive()||!w||d.readerRequestId!==marker)return;
    clearTimeout(w.timer);waiters.delete(d.requestId);
    if(d.result?.ok===true)w.resolve(d.result);
    else w.reject(Error(d.error||'Confirmation du bris de sceau manquante.'));
  }
  function watch(type,handler){
    const listen=e=>{try{handler(e)}catch(error){onError(error)}};
    surface.addEventListener(type,listen,true);ecoutes.push(()=>surface.removeEventListener(type,listen,true));
  }
  function allowed(e){
    const t=e.target;
    if(!alive()||working||blocked()||!e.isTrusted||!t||!autorises.has(t.name)||!surface.contains(t)||
      !t.matches?.('.textWidgetAnnotation input,.textWidgetAnnotation textarea')||
      t.disabled||t.readOnly||t.dataset.cdqAutoField==='true')return false;
    const id=t.getAttribute('data-element-id');
    return definitions(t.name).some(d=>d.id&&(!id||id===d.id)&&d.type==='text'&&!d.hidden&&d.editable!==false&&
      !d.readOnly&&!(Number(d.fieldFlags??d.flags??0)&1));
  }
  // La provenance appartient à cette intervention, pas à la révision du PDF.
  // Avec Non, une sauvegarde ne doit ni redemander le dépôt, ni oublier les
  // mesures que le technicien vient de saisir s’il rectifie ensuite le statut.
  let apresNonAcquitte=false;
  function note(field,value,source){
    apresNonAcquitte=false;
    intentions.delete(field);
    mesures.set(field,{field,value:String(value??''),source});
    persist();
  }
  watch('beforeinput',e=>{
    if(!allowed(e)||!/^(insert|delete)/.test(e.inputType))return;
    intentions.set(e.target.name,{event:e,cible:e.target,avant:e.target.value,attendu:prevoir(e)});
  });
  watch('input',e=>{
    if(!allowed(e)||e.isComposing||e.inputType&&!/^(insert|delete)/.test(e.inputType))return;
    note(e.target.name,e.target.value,'input');
  });
  function sandbox(id){
    if(!alive())return;
    for(const [field,p] of intentions){
      if(p.cible.getAttribute('data-element-id')!==id||!p.event.defaultPrevented)continue;
      const value=p.cible.value;
      // Un remplacement volontaire par la même valeur, même zéro,
      // compte aussi. Une simple mise au point ne produit pas de frappe.
      const remplace=p.event.inputType?.startsWith('insert')&&typeof p.event.data==='string'&&
        p.event.data.length>0&&p.attendu===p.avant;
      if(p.attendu!==null&&normaliser(value)===normaliser(p.attendu)&&
         (normaliser(value)!==normaliser(p.avant)||remplace))
        note(field,value,'sandbox');
    }
  }
  function history(name,value){
    if(!autorises.has(name))return;
    intentions.delete(name);
    if(value)mesures.set(name,copier(value));else mesures.delete(name);
    if(!mesures.size&&!journal.required){
      assertCurrent();clearPointer();expectedRevision=null;
    }
    persist();
  }
  function assess(fields){
    check();
    if(journal.required)return true;
    if(!mesures.size&&!intentions.size)return false;
    const values=projection(m,fields),entries=[];
    // Les mesures restent dans le journal si le statut passe ensuite à Oui.
    // Comparer les frappes au texte reformatté n'est utile que pour un bris.
    // Un bris déjà engagé est protégé par le contrôle journal.required ci-dessus.
    const appliquerSceau=legal(values);
    if(appliquerSceau)for(const [n,p] of intentions)verifier(!p.event.defaultPrevented||normaliser(values[n])===normaliser(p.avant),
      'Confirmez la dernière mesure après correction en la saisissant de nouveau.');
    intentions.clear();
    for(const {field,value} of mesures.values()){
      verifier(autorises.has(field)&&(!appliquerSceau||normaliser(values[field])===normaliser(value)),
        'Une mesure après correction a changé. Confirmez sa valeur en la saisissant de nouveau.');
      if(absente(values[field]))continue;
      const erreur=measurementErrorV2736(values[field],values[m.prefix+'echelon']);
      verifier(!erreur,erreur);
      entries.push({origin:'technician',field,value:values[field],key});
    }
    if(!appliquerSceau||!observation(report(values),values,entries).eligible)return false;
    journal.required=true;persist();return true;
  }
  // Une saisie Après suffit pour le formulaire. La question de contrôle
  // s'affiche uniquement à la fin de l'intervention sur une balance légale.
  let question=null;
  const legal=fields=>texte(fields?.[m.legal])==='Oui';
  // Les valeurs reprises du PDF seul ne prouvent pas une intervention.
  // Seules les saisies de cette visite comptent, y compris un zéro.
  function statutManquant(fields){
    if(c.model==='precision'||journal.required||!mesures.size||texte(fields?.[m.legal]))return false;
    for(const {field,value,source} of mesures.values()){
      if((source==='input'||source==='sandbox')&&autorises.has(field)&&
         !absente(value)&&!absente(fields?.[field]))return true;
    }
    return false;
  }
  async function decision(fields,finaliser=false){
    // Le deuxième OK doit être rattaché au dépôt exact du premier.
    if(silo&&lastSave?.local)await synchronize();
    if(finaliser&&statutManquant(fields))
      throw Object.assign(Error('Légal pour le commerce ? Choisissez Oui ou Non pour terminer.'),{
        code:'CDQ_BRIS_STATUT_REQUIS',field:m.legal});
    if(assess(fields))return true;
    if(!finaliser||answered||!legal(fields))return true;
    verifier(!question&&!working,'Une confirmation est déjà en cours.');
    check();assertCurrent();
    const controller=new AbortController();
    question=controller;
    try{
      const {demanderBris3013}=await import('./bris-3013-question.mjs');
      check();
      const reponse=await demanderBris3013({document,signal:controller.signal});
      check();assertCurrent();
      if(controller.signal.aborted||!['oui','non'].includes(reponse))return false;
      verifier(legal(capture()),'Le statut légal a changé. Vérifiez le rapport.');
      if(reponse==='oui'){
        journal.required=true;
        journal.declaration='oui';
        persist();
      }
      return true;
    }finally{question=null}
  }
  function report(values){
    return {clientId:c.clientId,sourceId:c.reportId,interventionId:ids(c)[1],scaleId:c.reportId+'-scale',
      indicatorId:c.reportId+'-indicator',technicianId:c.owner,technician:journal.technician||currentTechnician(),
      date:c.date,model:c.model,templateSha256:c.templateSha256,revision,currentIntervention:true,
      client:values[m.prefix+'client_nom']||c.client,scale:values[m.prefix+'identification_balance']};
  }
  let stageTimer=null,stageTail=Promise.resolve(),changeEpoch=0;
  function flushStage(){
    clearTimeout(stageTimer);
    if(!journal.unsynced)return stageTail;
    const epoch=changeEpoch,values=copier(journal.values);
    const task=stageTail.catch(error=>{try{globalThis.console?.warn?.('[CDQ] Bris — étape précédente de la file :',error?.message||error);}catch{}}).then(async()=>{
      check();
      if(epoch!==changeEpoch)return;
      assertCurrent();
      const result=await rpc('stage',{sealId:journal.sealId,revision,values,ifValuesSha256:journal.valueHash});
      if(result.valueHash)journal.valueHash=result.valueHash;
      if(epoch===changeEpoch)journal.unsynced=false;
      persist();
    });
    stageTail=task;return task;
  }
  async function gate(fields,action){
    if(!assess(fields))return true;
    verifier(!working,'Complétez le bris de sceau ouvert.');
    working=true;
    // Le dernier OK peut avoir été acquitté sur l'appareil seulement.
    // Attendre sa publication avant de figer la clé du premier appel au bris.
    try{await synchronize();check()}
    catch(error){working=false;throw error}
    const snapshot=JSON.stringify(projection(m,fields));
    function unchanged(){check();verifier(JSON.stringify(projection(m,capture()))===snapshot,
      'Des réponses ont changé. Reprenez le bris depuis le rapport.')}
    try{
      const values=projection(m,fields),row=report(values);
      verifier(row.technician,'Le nom du technicien connecté doit être confirmé avant le classement.');
      journal.technician=row.technician;persist();
      let draft=(await rpc('read',{report:row,revision})).draft;
      unchanged();
      if(!draft){
        verifier(!journal.sealId,'Le brouillon du bris n’a pas été retrouvé. Conservez le rapport ouvert.');
        draft=(await rpc('begin',{report:row,revision,values:valuesFor(row,values)})).draft;
      }
      verifier(draft?.key===key&&draft.revision===revision&&draft.sealId&&draft.technician===row.technician&&
        (!journal.sealId||journal.sealId===draft.sealId),'La réservation du bris ne correspond pas à ce technicien.');
      if(journal.unsynced&&journal.values&&JSON.stringify(journal.values)!==JSON.stringify(draft.values)){
        verifier(!draft.record&&(!journal.valueHash||journal.valueHash===draft.valueHash),
          'Une autre version du bris est enregistrée. Vos réponses restent sur cet appareil.');
      }
      // La prochaine frappe se compare à ce que le technicien va voir,
      // y compris si un autre appareil a modifié un compteur entre-temps.
      if(!journal.unsynced&&draft.values)journal.values=copier(draft.values);
      journal.valueHash=draft.valueHash;
      journal.sealId=draft.sealId;persist();
      if(draft.record){
        verifier(draft.record.technician===row.technician&&draft.record.driveId&&draft.record.driveRevision&&
          finalDecision({report:{...row,sealId:draft.sealId},action,pendingKey:key,archived:draft.record})==='finish',
          'La copie Drive du bris de sceau reste à confirmer.');
        journal.archived=true;persist();unchanged();return true;
      }
      verifier(!journal.archived,'Le classement de la copie est en cours de vérification.');
      if(journal.values&&journal.unsynced)draft.values=copier(journal.values);
      const [original,{ouvrirSaisie}]=await Promise.all([originalIC3161F(rpc,row),import('./bris-3013-saisie.mjs'),
        import('./vendor/pdf-lib-1.17.1.min.js')]);
      verifier(globalThis.PDFLib?.PDFDocument,'Le moteur de formulaire est indisponible.');
      const canvas=await canvasIC3161F(api,assets,original);unchanged();
      const store={
        read:async()=>draft,
        stage:async(k,id,v)=>{
          verifier(k===key&&id===journal.sealId,'Brouillon inattendu.');
          if(journal.values&&JSON.stringify(journal.values)===JSON.stringify(v)){
            // Refaire le point de reprise si le stockage a manqué de place.
            if(journal.unsynced)persist();
            return true;
          }
          journal.values=copier(v);journal.unsynced=true;changeEpoch++;persist();
          clearTimeout(stageTimer);
          stageTimer=setTimeout(()=>flushStage().catch(()=>{if(alive())onError(Error('Brouillon du bris conservé sur cet appareil.'))}),850);
        },
        archive:async({record,names,bytes})=>{
          unchanged();await flushStage();unchanged();
          assertCurrent();
          const result=await rpc('archive',{record,names,pdfBase64:encode(bytes)});
          verifier(result.record?.driveId&&result.record.driveRevision,'Enregistrement Drive non confirmé.');
          return result.record;
        }
      };
      let done;
      const completed=new Promise(resolve=>{done=resolve});
      const request=beforeClose({store,PDFLib:globalThis.PDFLib,original,layoutBytes,
        show:async config=>{
          presentation=ouvrirSaisie({...config,canvas,document,
            onBack:async v=>{const ok=await config.onBack(v);if(ok===true)done(false);return ok},
            onSubmit:async v=>{const ok=await config.onSubmit(v);if(ok===true)done(true);return ok}});
          return presentation;
        },
        finish:async({seal})=>{
          verifier(seal?.sealId===journal.sealId&&eventKey(seal)===key,'Reçu de bris incohérent.');
          journal.archived=true;persist();unchanged();return {ok:true};
        }});
      const response=await request({report:row,fields:values,changes:[],action});
      verifier(response?.state==='form','La saisie n’a pas pu s’ouvrir.');
      const approved=await completed;
      if(approved)unchanged();
      return approved;
    }catch(error){
      // Une panne ne vaut jamais un reçu. Seule une demande de retour
      // explicite peut suspendre une copie neuve avant l’enregistrement.
      if(action==='close'&&c.fresh&&journal.required&&!journal.archived&&!journal.requestId&&!presentation&&alive()){
        unchanged();persist();
        if(globalThis.confirm?.('Le bris reste à terminer. Conserver le brouillon sur cet appareil et reprendre plus tard ? Le rapport ne sera pas envoyé.')){
          unchanged();persist();
          await rpc('pause',{localRevision:journal.localRevision});
        }
      }
      throw error;
    }finally{presentation=null;working=false}
  }
  function beforeSend(requestId){
    assertCurrent();
    if(!journal.required){lastSave={id:requestId};return;}
    verifier(journal.archived,'Confirmez le classement du bris avant la sauvegarde du rapport.');
    journal.requestId=requestId;journal.acknowledged=false;persist();
  }
  // OK enregistre sans fermer le lecteur. Un reçu ne vaut jamais pour
  // une intervention ultérieure, même si les deux ont lieu le même jour.
  let confirmedFile=silo?c.fileId:engine.fileId||'';
  let lastSave=trace?.intermediateSave?{id:trace.intermediateSave,local:true}:null;
  let answered=false,intermediate=!!lastSave;
  const waiting='La sauvegarde précédente attend la confirmation de CDQ Drive. Vos mesures sont conservées. Réessayez dans un instant.';
  async function synchronize(){
    const save=lastSave;
    if(!save)return;
    verifier(save.local&&!journal.sealId&&!journal.requestId&&!journal.archived&&!journal.values,waiting);
    if(!silo&&!save.drive)await new Promise(resolve=>{
      const timer=setTimeout(()=>{delete save.notify;resolve()},3500);
      save.notify=()=>{clearTimeout(timer);delete save.notify;resolve()};
    });
    check();
    if(lastSave!==save)return verifier(!lastSave,waiting);
    if(!save.drive){
      // Un signal Drive perdu n'autorise jamais à choisir la dernière
      // révision arbitraire du dossier. L'hôte vérifie notre reçu exact.
      let proof;
      try{proof=await rpc('intermediate',{saveId:save.id})}
      catch(error){
        check();
        // La confirmation initiale peut arriver pendant la relecture.
        if(!lastSave&&save.drive===rev)return;
        throw error;
      }
      check();
      if(lastSave!==save)return verifier(!lastSave&&save.drive===rev,waiting);
      verifier(proof?.saveId===save.id&&proof.clientId===c.clientId&&proof.reportId===c.reportId&&
        proof.fileId&&(!confirmedFile||proof.fileId===confirmedFile)&&Number.isSafeInteger(proof.revision)&&
        proof.revision>rev&&proof.revision<Number.MAX_SAFE_INTEGER&&
        (!silo||proof.driveRevision&&proof.revision===nextRevision),waiting);
      if(silo)save.driveRevision=proof.driveRevision;
      confirmedFile=proof.fileId;save.drive=proof.revision;
    }
    next(save.drive,save.driveRevision);
    verifier(!lastSave,waiting);
  }
  function next(r,driveRevision){
    if(!Number.isSafeInteger(r)||r<=rev||r>=Number.MAX_SAFE_INTEGER)return;
    const preserve=mesures.size>0||journal.required;
    if(journal.required)verifier(!journal.sealId&&!journal.requestId&&!journal.archived&&!journal.values,waiting);
    assertCurrent();
    const previous=journal;
    clearPointer();expectedRevision=null;
    rev=r;revision=String(r);nextRevision=r+1;
    c={...c,baseRevision:r,request:'',confirmOnly:false,fresh:false};
    key=JSON.stringify(ids(c));receipt=null;lastSave=null;
    journal=preserve?{...previous,key}:{v:1,key,date:c.date,model:c.model,technicianId:c.owner,
      technician:c.technician,depart:projection(m,capture()),mesures:[],required:false};
    delete journal.intermediateSave;
    if(silo)context.revision=JSON.stringify(['',null,driveRevision]);
    if(context?.localCopy)context.revision=JSON.stringify([c.reportId,r,'']);
    if(preserve)persist();else if(context?.localCopy)checkpoint();
  }
  function acknowledged(requestId){
    if(journal.required)return;
    intermediate=true;
    // Un enregistrement intermédiaire n'est pas une réponse à la question.
    const fields=capture();
    apresNonAcquitte=c.model!=='precision'&&texte(fields?.[m.legal])==='Non'&&
      [...mesures.values()].some(({field,source})=>
        (source==='input'||source==='sandbox')&&autorises.has(field)&&!absente(fields?.[field]));
    if(apresNonAcquitte||c.model==='precision'||!mesures.size||!statutManquant(fields)){
      clearPointer();expectedRevision=null;
      if(!apresNonAcquitte)mesures.clear();
    }
    intentions.clear();
    if(lastSave?.id===requestId){
      lastSave.local=true;
      if(lastSave.drive)next(lastSave.drive);
    }
  }
  function progress(message){
    if(silo)return; // Seul le reçu du dépôt du PDF fait foi pour un silo.
    if(lastSave&&!journal.sealId&&!journal.requestId&&!journal.archived&&!journal.values&&
       message.requestId===lastSave.id&&message.stage==='drive'&&
       message.reportId===c.reportId&&message.clientId===c.clientId&&message.fileId&&message.driveRevision&&
       (!confirmedFile||confirmedFile===message.fileId)&&Number.isSafeInteger(message.revision)&&
       message.revision>rev&&message.revision<Number.MAX_SAFE_INTEGER){
      confirmedFile=message.fileId;lastSave.drive=message.revision;
      lastSave.notify?.();
      if(lastSave.local)next(message.revision);
      return;
    }
    if(!journal.requestId||message.stage!=='drive'||message.requestId!==journal.requestId||
       message.reportId!==c.reportId||message.clientId!==c.clientId||message.revision!==nextRevision)return;
    receipt=message;wake?.();
  }
  async function confirm(requestId,wait=false){
    check();
    verifier(requestId&&requestId===journal.requestId&&journal.sealId&&journal.archived,
      'Le reçu ne correspond pas au rapport du bris.');
    journal.acknowledged=true;persist();
    if(!silo&&wait&&!receipt)await new Promise(resolve=>{
      const timer=setTimeout(()=>{wake=null;resolve()},14000);
      wake=()=>{clearTimeout(timer);wake=null;resolve()};
    });
    check();
    const drive=receipt||await rpc('receipt',{requestId});
    verifier(drive.fileId&&drive.driveRevision&&drive.revision===nextRevision&&
      (!silo||drive.fileId===c.fileId&&drive.requestId===requestId),'Le PDF du rapport reste à confirmer dans Drive.');
    assertCurrent();
    await rpc('finish',{sealId:journal.sealId,revision,sourceId:drive.fileId,savedRevision:String(drive.revision),...(silo?{requestId}:{})});
    check();
    confirmedFile=drive.fileId;
    journal.required=false;mesures.clear();intentions.clear();answered=true;next(drive.revision,drive.driveRevision);
  }
  function detach(){
    if(detached)return;
    question?.abort();detached=true;lastSave?.notify?.();clearTimeout(stageTimer);wake?.();
    for(const remove of ecoutes)remove();
    for(const pending of waiters.values()){clearTimeout(pending.timer);pending.reject(Error('Lecteur fermé.'))}
    waiters.clear();
    if(!journal.required&&context)clearPointer();
  }
  return {decision,legal,statutManquant,acknowledged,intermediate:()=>intermediate&&!answered,state,assertCurrent,pointer,receive,sandbox,gate,beforeSend,progress,confirm,detach,assess,history,
    measure:name=>mesures.get(name)||null,
    pending:()=>journal.required,tracked:()=>!!(intentions.size||journal.required||
      mesures.size&&(!apresNonAcquitte||texte(capture()?.[m.legal])!=='Non')),
    receipt:()=>journal.requestId&&(journal.acknowledged||c.request===journal.requestId)?journal.requestId:'',
    back:()=>question?question.abort():presentation?.back(),visible:()=>!!(question||presentation)};
}
