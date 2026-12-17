// Le brouillon de reprise conserve la provenance dans la même écriture que
// les mesures. Le pointeur de navigation ne contient jamais de réponses.
import modeles from './bris-3013-modeles.mjs';
import {eventKey,finalDecision} from './bris-3013-regles.mjs';
import {observation,beforeClose,valuesFor} from './bris-3013-intervention.mjs';
import {layoutBytes} from './bris-3013-placement.mjs';
import {measurementErrorV2736} from './reader-measurements-v2736.mjs';
const verifier=(v,raison)=>{if(!v)throw Error(raison)};
const propre=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key);
const copier=o=>JSON.parse(JSON.stringify(o));
const ids=row=>[row.clientId,row.reportId,row.reportId,row.reportId+'-scale',row.reportId+'-indicator'];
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

export function repriseBris3013(c,ctx,journal,saved){
  if(!c||!ctx||ctx.owner!==c.owner||ctx.clientId!==c.clientId)return saved;
  if(!c.fresh&&!saved?.interventionCDQ&&!c.request)return saved;
  const previous=JSON.parse(localStorage.getItem(indexKey(c))||'null');
  if(!previous)return saved;
  const old=journal.read(previous),trace=old?.interventionCDQ;
  verifier(previous.owner===c.owner&&previous.clientId===c.clientId&&
    trace?.key===JSON.stringify(ids(c))&&trace.technicianId===c.owner,'Le brouillon du bris de sceau n’est pas identifiable.');
  const transferred=saved?.dirty&&saved.identity!==old.identity&&saved.at===old.at&&
    saved.interventionCDQ?.key===trace.key&&saved.interventionCDQ?.localRevision===trace.localRevision&&
    JSON.stringify(saved.fields)===JSON.stringify(old.fields);
  if(saved?.dirty&&saved.identity!==old.identity&&!transferred)throw Error('Deux saisies locales sont en attente pour ce rapport. Conservez les deux versions.');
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
  if(!c||!engine||!propre(modeles,c.model))return null;
  const trace=saved?.interventionCDQ;
  if(!c.fresh&&!trace)return null;
  const m=modeles[c.model],key=JSON.stringify(ids(c)),autorises=new Set(m.after);
  verifier(engine.reportId===c.reportId&&engine.clientId===c.clientId&&m.sha256===c.templateSha256&&
    engine.template.sha256===c.sourceSha256,'Le modèle de cette intervention n’a pas pu être confirmé.');
  verifier(!trace||trace.key===key&&trace.technicianId===c.owner&&trace.model===c.model&&trace.date===c.date,
    'Le brouillon du bris appartient à une autre intervention.');
  const initial=projection(m,capture());
  const depart=trace?.depart||Object.fromEntries(m.after.map(n=>[n,initial[n]]));
  const mesures=new Map((trace?.mesures||[]).map(item=>[item.field,item]));
  const intentions=new Map(),waiters=new Map(),ecoutes=[];
  const journal=trace?copier(trace):{v:1,key,date:c.date,model:c.model,technicianId:c.owner,
    technician:c.technician,depart,mesures:[],required:false};
  let detached=false,presentation=null,working=false,receipt=null,wake=null;
  let expectedRevision=trace?.localRevision||null;
  const alive=()=>!detached&&active();
  const check=()=>verifier(alive(),'La séance ou le rapport a changé.');
  function persist(){
    check();
    verifier(context&&context.owner===c.owner&&context.clientId===c.clientId&&checkpoint(),
      'Brouillon non confirmé. Conservez le rapport ouvert et vérifiez l’espace disponible.');
  }
  function state(){
    if(detached||!mesures.size&&!journal.required)return null;
    if(context){
      const previous=JSON.parse(localStorage.getItem(indexKey(c))||'null');
      if(previous){
        const entry=JSON.parse(localStorage.getItem('cdq-reader-draft-v2767:'+JSON.stringify([c.owner,previous.sessionId,previous.fileId]))||'null');
        verifier(entry?.interventionCDQ?.localRevision===expectedRevision,
          'Le brouillon du bris a changé dans un autre lecteur. Rouvrez la copie avant de continuer.');
      }
    }
    journal.localRevision=crypto.randomUUID();journal.mesures=[...mesures.values()];return journal;
  }
  function pointer(){
    if(!context||detached)return;
    expectedRevision=journal.localRevision;
    localStorage.setItem(indexKey(c),JSON.stringify(context));
    if(saved?.prior&&saved.prior.sessionId!==context.sessionId){
      const old=JSON.stringify([c.owner,saved.prior.sessionId,saved.prior.fileId]);
      const entry=JSON.parse(localStorage.getItem('cdq-reader-draft-v2767:'+old)||'null');
      if(entry?.interventionCDQ?.key===key)localStorage.setItem('cdq-recovered:3013:'+old,String(entry.at));
      delete saved.prior;
    }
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
  function note(field,value,source){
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
      if(p.attendu!==null&&normaliser(value)===normaliser(p.attendu)&&normaliser(value)!==normaliser(p.avant))
        note(field,value,'sandbox');
    }
  }
  function history(name,value){
    if(!autorises.has(name))return;
    intentions.delete(name);
    if(value)mesures.set(name,copier(value));else mesures.delete(name);
    if(!mesures.size&&!journal.required)localStorage.removeItem(indexKey(c));
    persist();
  }
  function assess(fields){
    check();
    if(journal.required)return true;
    if(!mesures.size&&!intentions.size)return false;
    const values=projection(m,fields),entries=[];
    for(const [n,p] of intentions)verifier(!p.event.defaultPrevented||normaliser(values[n])===normaliser(p.avant),
      'Confirmez la dernière mesure après correction en la saisissant de nouveau.');
    intentions.clear();
    for(const {field,value} of mesures.values()){
      verifier(autorises.has(field)&&normaliser(values[field])===normaliser(value),
        'Une mesure après correction a changé. Confirmez sa valeur en la saisissant de nouveau.');
      if(absente(values[field]))continue;
      const erreur=measurementErrorV2736(values[field],values[m.prefix+'echelon']);
      verifier(!erreur,erreur);
      entries.push({origin:'technician',field,value:values[field],key});
    }
    if(!observation(report(values),values,entries).eligible)return false;
    journal.required=true;persist();return true;
  }
  function report(values){
    return {clientId:c.clientId,sourceId:c.reportId,interventionId:c.reportId,scaleId:c.reportId+'-scale',
      indicatorId:c.reportId+'-indicator',technicianId:c.owner,technician:journal.technician||currentTechnician(),
      date:c.date,model:c.model,templateSha256:c.templateSha256,revision:'0',currentIntervention:true,
      client:values[m.prefix+'client_nom']||c.client,scale:values[m.prefix+'identification_balance']};
  }
  let stageTimer=null,stageTail=Promise.resolve(),changeEpoch=0;
  function flushStage(){
    clearTimeout(stageTimer);
    if(!journal.unsynced)return stageTail;
    const epoch=changeEpoch,values=copier(journal.values);
    const task=stageTail.catch(()=>{}).then(async()=>{
      check();
      if(epoch!==changeEpoch)return;
      await rpc('stage',{sealId:journal.sealId,revision:'0',values});
      if(epoch===changeEpoch){journal.unsynced=false;persist()}
    });
    stageTail=task;return task;
  }
  async function gate(fields,action){
    if(!assess(fields))return true;
    verifier(!working,'Complétez le bris de sceau ouvert.');
    working=true;
    const snapshot=JSON.stringify(projection(m,fields));
    function unchanged(){check();verifier(JSON.stringify(projection(m,capture()))===snapshot,
      'Des réponses ont changé. Reprenez le bris depuis le rapport.')}
    try{
      const values=projection(m,fields),row=report(values);
      verifier(row.technician,'Le nom du technicien connecté doit être confirmé avant le classement.');
      journal.technician=row.technician;persist();
      let draft=(await rpc('read',{report:row,revision:'0'})).draft;
      unchanged();
      if(!draft){
        verifier(!journal.sealId,'Le brouillon du bris n’a pas été retrouvé. Conservez le rapport ouvert.');
        draft=(await rpc('begin',{report:row,revision:'0',values:valuesFor(row,values)})).draft;
      }
      verifier(draft?.key===key&&draft.revision==='0'&&draft.sealId&&draft.technician===row.technician&&
        (!journal.sealId||journal.sealId===draft.sealId),'La réservation du bris ne correspond pas à ce technicien.');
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
          if(journal.values&&JSON.stringify(journal.values)===JSON.stringify(v))return true;
          journal.values=copier(v);journal.unsynced=true;changeEpoch++;persist();
          clearTimeout(stageTimer);
          stageTimer=setTimeout(()=>flushStage().catch(()=>{if(alive())onError(Error('Brouillon du bris conservé sur cet appareil.'))}),850);
        },
        archive:async({record,names,bytes})=>{
          unchanged();await flushStage();unchanged();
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
    }finally{presentation=null;working=false}
  }
  function beforeSend(requestId){
    if(!journal.required)return;
    verifier(journal.archived,'Confirmez le classement du bris avant la sauvegarde du rapport.');
    journal.requestId=requestId;journal.acknowledged=false;persist();
  }
  function progress(message){
    if(!journal.requestId||message.stage!=='drive'||message.requestId!==journal.requestId||
       message.reportId!==c.reportId||message.clientId!==c.clientId||message.revision!==1)return;
    receipt=message;wake?.();
  }
  async function confirm(requestId,wait=false){
    check();
    verifier(requestId&&requestId===journal.requestId&&journal.sealId&&journal.archived,
      'Le reçu ne correspond pas au rapport du bris.');
    journal.acknowledged=true;persist();
    if(wait&&!receipt)await new Promise(resolve=>{
      const timer=setTimeout(()=>{wake=null;resolve()},14000);
      wake=()=>{clearTimeout(timer);wake=null;resolve()};
    });
    check();
    const drive=receipt||await rpc('receipt',{requestId});
    verifier(drive.fileId&&drive.driveRevision&&drive.revision===1,'Le PDF du rapport reste à confirmer dans Drive.');
    await rpc('finish',{sealId:journal.sealId,revision:'0',sourceId:drive.fileId,savedRevision:String(drive.revision)});
    check();
    journal.required=false;mesures.clear();intentions.clear();detach();
  }
  function detach(){
    if(detached)return;
    detached=true;clearTimeout(stageTimer);wake?.();
    for(const remove of ecoutes)remove();
    for(const pending of waiters.values()){clearTimeout(pending.timer);pending.reject(Error('Lecteur fermé.'))}
    waiters.clear();
    if(!journal.required&&context)localStorage.removeItem(indexKey(c));
  }
  return {state,pointer,receive,sandbox,gate,beforeSend,progress,confirm,detach,assess,history,
    measure:name=>mesures.get(name)||null,
    pending:()=>journal.required,tracked:()=>!!(mesures.size||intentions.size||journal.required),
    receipt:()=>journal.requestId&&(journal.acknowledged||c.request===journal.requestId)?journal.requestId:'',
    back:()=>presentation?.back(),visible:()=>!!presentation};
}
