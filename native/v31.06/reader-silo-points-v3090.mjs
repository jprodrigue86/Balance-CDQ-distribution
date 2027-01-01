// Les 6 variantes sont les originaux approuvés. Le nombre imprimé, les images,
// les rectangles et le calcul restent ceux d'un seul et même PDF.
import {silos} from './silos-cdq-v3086.mjs';
const text=v=>String(v?.value??'').trim();
const variant=n=>Number.isInteger(n)&&silos.find(m=>m.id==='silo-'+n);

export function nombrePattes3090(fields){
  const value=text(fields?.points_test);
  if(text(fields?.type_balance)!=='Balance à silo'||!/^[3-8]$/.test(value))return 0;
  const n=Number(value);
  for(const side of ['avant','apres'])for(let i=1;i<=8;i++)
    if(Object.hasOwn(fields,'excentricite_'+side+'_p'+i)!==(i<=n))return 0;
  return n;
}

export function transfererSilo3090(fields,n){
  if(!nombrePattes3090(fields)||!variant(n))throw Error('Grille de silo non reconnue. Le nombre de points de test reste inchangé.');
  const next=Object.create(null);
  for(const [name,state] of Object.entries(fields)){
    // Les identifiants de widgets changent de modèle. Seuls les noms de
    // champs sont communs. Le dessin et les boutons de statut sont recalculés.
    if(name==='points_test'||name==='type_balance'||name.startsWith('_cdq_visual_')||
       name.startsWith('_cdq_points_diagram_')||name.startsWith('Bouton_'))continue;
    const point=/^excentricite_(avant|apres)_p([1-8])$/.exec(name);
    if(point&&Number(point[2])>n){
      if([state,...(state.widgets||[])].some(s=>text(s)))
        throw Error('Le point P'+point[2]+' contient une mesure '+(point[1]==='avant'?'avant':'après')+' correction. Effacez-la explicitement avant de réduire le nombre de points de test.');
      continue;
    }
    // Le script d’ouverture recalcule les résultats à partir des réponses.
    // Ne jamais les écraser ensuite par l'ancien total ou le voyant précédent.
    if(/^(?:essai_cdq_(?:resume_|statut_global|conclusion_|bloc[34]_|_recalcul)|excentricite_statut_|bloc3_statut_|Statut_conformite)/.test(name))continue;
    const {widgets,readOnly,...record}=state;
    next[name]=record;
  }
  return next;
}

export async function modelePattes3090(n){
  const model=variant(n);
  if(!model)throw Error('Choisissez de 3 à 8 points de test.');
  const result=await fetch(new URL('./assets/templates/silos-cdq/'+model.id+'.pdf',import.meta.url),
    {signal:AbortSignal.timeout(12000)});
  if(!result.ok)throw Error('Modèle de silo indisponible sur cet appareil.');
  const bytes=await result.arrayBuffer();
  const hash=await crypto.subtle.digest('SHA-256',bytes);
  if(Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')!==model.sha256)
    throw Error('Le modèle de silo ne correspond pas au PDF approuvé.');
  return new Blob([bytes],{type:'application/pdf'});
}

export async function verifierOrigine3090(blob){
  if(!globalThis.PDFLib)await import('./vendor/pdf-lib-1.17.1.min.js');
  const L=globalThis.PDFLib;
  const pdf=await L.PDFDocument.load(await blob.arrayBuffer(),{updateMetadata:false});
  const count=pdf.catalog.lookupMaybe(L.PDFName.of('CDQSilo3086'),L.PDFNumber)?.asNumber();
  const form=pdf.getForm();
  if(!variant(count)||pdf.getPageCount()!==1||
     form.getFieldMaybe('type_balance')?.getText?.()!=='Balance à silo'||
     form.getFieldMaybe('points_test')?.getText?.()!==String(count))
    throw Error('Ce PDF ne correspond pas à un modèle de silo CDQ. Le fichier reste inchangé.');
  return count;
}

// L'hôte contrôle le modèle autorisé et la dernière révision Drive. Le
// contexte préparé ne remplace l'actuel qu'une fois le lecteur opérationnel.
export function liaisonPattes3090(tell){
  let pending;
  return {
    async prepare(data,count){
      if(!data.bris3013?.silo||data.bris3013.model==='silo-'+count)return {context:data.bris3013};
      if(pending)throw Error('Changement de silo déjà en cours.');
      const message={type:'CDQ_SILO_PREPARE_3090',readerRequestId:data.readerRequestId,requestId:crypto.randomUUID(),count};
      return new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>{
          pending=null;
          reject(Error('La vérification du silo a expiré. Réessayez lorsque le dossier est accessible.'));
        },15000);
        pending={...message,resolve,reject,timer};
        tell(message);
      });
    },
    receive(d){
      if(!pending||pending.readerRequestId!==d.readerRequestId||pending.requestId!==d.requestId)return;
      const {resolve,reject,timer,requestId,readerRequestId,count}=pending;
      pending=null;clearTimeout(timer);
      if(!d.context?.silo||d.context.model!=='silo-'+count)
        reject(Error(d.error||'La révision du silo a changé. Rouvrez le rapport.'));
      else resolve({context:d.context,commit:()=>tell({type:'CDQ_SILO_APPLY_3090',requestId,readerRequestId})});
    }
  };
}