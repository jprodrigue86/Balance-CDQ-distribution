import {modeleSiloBris} from './bris-silo-v3087.mjs';
import models from './bris-3013-modeles.mjs';
import {eventKey,finalDecision,archiveNames} from './bris-3013-regles.mjs';
import {prepare,render,readLayout} from './bris-3013-formulaire.mjs';

const requireTrue=(x,message)=>{if(!x)throw Error(message)};
const text=v=>String(Array.isArray(v)&&v.length===1?v[0]:v??'').trim().normalize('NFC');
const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const copy=o=>JSON.parse(JSON.stringify(o));
const fieldsFor=report=>{
  if(report.model==='poids')return null;
  const m=modeleSiloBris(report.model)??models[report.model];
  requireTrue(m&&m.sha256===report.templateSha256,'Modèle à vérifier avant la fermeture');
  return m;
};
export function valuesFor(report,fields){
  const m=fieldsFor(report);requireTrue(m,'Aucun indicateur');
  const value=name=>text(fields[m.prefix+name]);
  const address=[value('client_adresse'),['client_ville','client_province','client_code_postal'].map(value).filter(Boolean).join(' ')].filter(Boolean).join('\n');
  const unit=text(fields[m.unit]),capacity=value('capacite_maximale');
  return prepare({localDay:report.date,client:{nom:value('client_nom')},etablissement:{adresseComplete:address},
    balance:{identification:value('identification_balance'),capaciteAvecUnite:capacity&&unit?capacity+' '+unit:''},
    indicateur:{marque:value('indicateur_fabricant'),modele:value('indicateur_modele'),numeroSerie:value('indicateur_numero_serie')}});
}
// Entrées du lecteur uniquement, jamais les valeurs finales seules. Une reprise du
// journal conserve l’origine des changements même après un redémarrage hors ligne.
export function observation(report,fields,changes){
  const m=fieldsFor(report);
  if(!m)return {eligible:false,legal:false,entries:[]};
  const own=eventKey(report);
  const entries=[];
  for(const e of changes){
    if(e.origin!=='technician'||e.key!==own||!m.after.includes(e.field))continue;
    entries.push({field:e.field,origin:e.origin,section:'after',interventionId:report.interventionId,value:e.value});
  }
  const last=new Map(entries.map(x=>[x.field,x.value]));
  for(const [name,value] of last)requireTrue(text(fields[name])===text(value),'La mesure a changé sur un autre appareil. Recharger le brouillon.');
  const legal=text(fields[m.legal])==='Oui';
  return {eligible:legal&&report.currentIntervention===true&&[...last.values()].some(v=>text(v)!==''),legal,entries};
}
// Contrat du dépôt. read ne lit que cette intervention. begin réserve un seul ID et un
// seul numéro même après concurrence. stage écrit sur stockage durable. archive doit
// relire la copie avant confirmation et être idempotent pour (key,sealId,digest).
// finish finalise la révision attendue une seule fois et garde le lien avec le rapport.
export function beforeClose({store,PDFLib,original,layoutBytes,show,finish}){
  const locks=new Map();
  return async function request({report,fields,changes,action}){
    if(action==='draft')return {state:'draft'};
    requireTrue(['close','finish','save'].includes(action),'Action finale inconnue');
    if(report.model==='poids')return finish({report,action,seal:null});
    const key=eventKey(report);
    if(locks.has(key))return {state:'open'};
    const lock=Symbol();locks.set(key,lock);
    const unlock=()=>{if(locks.get(key)===lock)locks.delete(key)};
    try{
      const row=copy(report),readings=copy(fields),o=observation(row,readings,changes);
      const prior=await store.read(key);
      if(prior)requireTrue(prior.key===key&&prior.revision===row.revision,'Le dossier a changé. Reprendre la révision d’origine.');
      const linked={...row,legal:o.legal,sealId:prior?.sealId??null};
      const decision=finalDecision({report:linked,action,entries:o.entries,pendingKey:prior?.key,archived:prior?.record});
      if(decision==='finish'){
        const result=await finish({report:row,action,seal:prior?.record??null});unlock();return result;
      }
      const draft=prior||await store.begin({key,revision:row.revision,report:row,values:valuesFor(row,readings)});
      requireTrue(draft?.key===key&&draft.sealId&&draft.revision===row.revision&&!draft.record,'Brouillon à réconcilier');
      const meta={...row,kind:'seal',sequence:draft.sequence,sealId:draft.sealId,technician:draft.technician};
      
      const layout=await readLayout(new Uint8Array(layoutBytes));
      requireTrue(layout.model.sourceSha256===await digest(original),'Modèle de Mesures Canada à vérifier');
      let tail=Promise.resolve(),busy=false,archived=null;
      function stage(values){
        requireTrue(locks.get(key)===lock&&!archived,'Formulaire déjà traité');
        const snapshot=copy(values);
        const job=tail.then(()=>store.stage(key,draft.sealId,snapshot));
        tail=job.catch(error=>{try{globalThis.console?.warn?.('[CDQ] Bris — écriture d’étape non confirmée :',error?.message||error);}catch{}});return job;
      }
      const onChange=v=>{if(!busy&&!archived)return stage(v)};
      const onBack=async v=>{if(busy)return false;if(!archived)await stage(v);unlock();return true};
      const onSubmit=async v=>{
        if(busy||locks.get(key)!==lock)return false;
        busy=true;
        try{
          if(!archived){
            const values=copy(v);await stage(values);
            const pdf=await render({PDFLib,original,layoutBytes,values,final:true});
            const sha256=await digest(pdf.bytes);
            const record={...meta,date:values.dateIntervention.trim(),client:values.commercant.trim(),scale:values.instrument.trim(),sha256};
            const saved=await store.archive({key,record,bytes:pdf.bytes,names:archiveNames(record)});
            requireTrue(saved?.saved===true&&saved.completed===true&&saved.sealId===draft.sealId&&saved.kind==='seal'&&
              eventKey(saved)===key&&saved.revision===row.revision&&saved.sha256===sha256,'Enregistrement à vérifier. Conserver les deux brouillons.');
            archived=copy(saved);
          }
          const result=await finish({report:row,action,seal:copy(archived)});
          requireTrue(result?.ok===true,'Finalisation du rapport à reprendre');
          unlock();return true;
         }catch(error){
          if(!archived)throw error;
          const message='Le bris de sceau est enregistré. Relancer la finalisation du rapport.';
          throw Object.assign(new Error(message),{sealSaved:true,cause:error});
        }finally{busy=false}
      };
      const view=await show({layout,values:copy(draft.values),onBack,onSubmit,onChange});
      return {state:'form',view};
    }catch(e){unlock();throw e}
  }
}
