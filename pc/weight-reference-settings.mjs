import {calibrationIdentity,calibrationRpc} from './calibration-feedback-v2566.mjs';
import {masterReferences,referenceLabels,referenceValues,upgradeRows,columnLabels} from './weight-reference-data.mjs';
const cacheKey=email=>'cdq-weight-references-v2:'+email;
function accepted(state){
  if(state?.ok!==true||!Number.isSafeInteger(state.revision)||state.revision<0)throw Error('Lecture des références non confirmée.');
  referenceValues(state.rows);
  return {...state,rows:upgradeRows(state.rows)};
}
function remember(email,state){try{localStorage.setItem(cacheKey(email),JSON.stringify(state));}catch{}}
function cached(email){try{return accepted(JSON.parse(localStorage.getItem(cacheKey(email))||localStorage.getItem('cdq-weight-references-v1:'+email)));}catch{return null;}}
export async function currentReferences(email){
  if(!email||calibrationIdentity().email!==email)throw Error('Rouvrez le compte technicien.');
  if(navigator.onLine===false)return cached(email)||{ok:true,rows:masterReferences,revision:0};
  const state=accepted(await calibrationRpc('cdqLireEtalonsEquipeV2'));
  if(calibrationIdentity().email!==email)throw Error('Le compte a changé.');
  remember(email,state);return state;
}
export function installReferenceSettings(root){
  const doc=root.ownerDocument,email=calibrationIdentity().email;
  const details=doc.createElement('details'),title=doc.createElement('summary'),body=doc.createElement('div');
  title.textContent='Options des étalons de référence';details.className='wc-row';details.append(title,body);
  root.firstElementChild.after(details);
  let serial=0,saving=false;
  const active=seq=>seq===serial&&details.isConnected&&details.open&&calibrationIdentity().email===email;
  async function load(){
    const seq=++serial;body.textContent='Lecture des références…';
    try{
      const state=await currentReferences(email);if(!active(seq))return;
      body.replaceChildren();
      const fields=state.rows.map((row,i)=>{
        const group=doc.createElement('fieldset'),legend=doc.createElement('legend');
        legend.textContent=referenceLabels[i].join(' · ');group.append(legend);group.className='wc-custom';body.append(group);
        return row.map((v,col)=>{
          const label=doc.createElement('label'),input=doc.createElement('input');
          label.textContent=columnLabels[col];
          input.type=[1,2,4].includes(col)?'date':'text';input.maxLength=80;input.required=true;input.value=v;
          label.append(input);group.append(label);return input;
        });
      });
      const save=doc.createElement('button'),message=doc.createElement('p');
      save.type='button';save.textContent='Enregistrer pour tous les techniciens';message.setAttribute('role','status');
      if(navigator.onLine===false){message.textContent='Hors ligne · dernières références disponibles sur cet appareil.';save.disabled=true;}
      body.append(save,message);let pending;
      save.onclick=async()=>{
        if(saving||!active(seq))return;
        const rows=fields.map(row=>row.map(el=>el.value.trim()));
        try{
          referenceValues(rows);
          if(!pending||JSON.stringify(pending.rows)!==JSON.stringify(rows))pending={rows,revision:state.revision,requestId:'wr-'+crypto.randomUUID()};
          saving=true;save.disabled=true;fields.flat().forEach(el=>el.disabled=true);
          const updated=accepted(await calibrationRpc('cdqEnregistrerEtalonsEquipeV2',pending));
          if(calibrationIdentity().email!==email)return;
          if(updated.revision!==pending.revision+1||JSON.stringify(updated.rows)!==JSON.stringify(rows))throw Error('Sauvegarde non confirmée.');
          remember(email,updated);
          if(active(seq)){state.revision=updated.revision;pending=null;message.textContent='Références enregistrées pour les prochains certificats de l’équipe.';}
        }catch(e){if(active(seq))message.textContent=/WEIGHT_REFERENCE_CONFLICT/.test(String(e?.code)+' '+e.message)?'Un collègue a modifié les références. Fermez et rouvrez les options pour les relire.':e.message;}
        finally{saving=false;if(active(seq)){save.disabled=false;fields.flat().forEach(el=>el.disabled=false);}}
      };
    }catch(e){if(active(seq))body.textContent=e.message;}
  }
  details.ontoggle=()=>{if(details.open)load();else ++serial;};
  if(navigator.onLine===false){const info=doc.createElement('p');info.className='wc-help';info.textContent=cached(email)?'Hors ligne · dernières références reçues sur cet appareil.':'Hors ligne · références du modèle installé.';details.after(info);}
}
const creationReceipts = new Map();
export async function referencesForCreation(email,requestId){
  const key=JSON.stringify([email,requestId]);
  if(!creationReceipts.has(key)){
    const flight=currentReferences(email).then(state=>state.rows);
    creationReceipts.set(key,flight);
    try{await flight;}catch(error){creationReceipts.delete(key);throw error;}
    if(creationReceipts.size>100)creationReceipts.delete(creationReceipts.keys().next().value);
  }
  return creationReceipts.get(key);
}
