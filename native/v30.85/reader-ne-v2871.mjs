import {isCorrectionReadingV2736} from './reader-measurements-v2736.mjs';

// PDF.js sends a programmatic Field.value update without formattedValue.
// AnnotationStorage merges it with the preceding numeric display; repairing
// this display pair preserves the PDF's own raw value and problem policy.
export function measurementDisplayV2871(name,state,repairBlank=false){
  if(!isCorrectionReadingV2736(name))return state;
  const raw=String(state.value??'');
  // Une saisie numérique confirmée peut encore avoir le format vide du
  // champ vierge. Ne jamais déduire une lecture à partir de son erreur.
  if(repairBlank&&state.formattedValue===''&&/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(raw.trim()))return {...state,formattedValue:raw};
  if(raw==='N/É'&&state.formattedValue!=='N/É')return {...state,formattedValue:'N/É'};
  if(raw!=='N/É'&&state.formattedValue==='N/É')return {...state,formattedValue:null};
  return state;
}

export function problemLocksV2871(values){
  const selected=Array.from(values||[],String).filter(value=>value&&value!=='aucun');
  const blocking=selected.some(value=>value.replace(/_corrige$/,'')!=='niveau');
  return {avant:blocking,apres:blocking&&selected.some(value=>!value.endsWith('_corrige'))};
}

// Le modèle Balance de précision conserve son comportement validé, y
// compris pour un PDF rouvert sans métadonnées de famille.
export function problemHistory3065(engine,defs){
  if(engine?.family==='precision'||engine?.template?.modeleId==='precision')return false;
  if(!engine?.family&&!engine?.template?.modeleId&&defs('type_plateau').length&&defs('charge_point_7_charge_utilisee').length)return false;
  return defs('essai_cdq__recalcul').some(d=>d.actions?.has?.('Calculate')||d.actions?.Calculate)&&
    defs('essai_cdq_probleme_constate').some(d=>d.type==='listbox');
}

// Après l'action d'ouverture d'un rapport actif, le modèle vient de
// recalculer ces sorties. Réappliquer l'ancien bilan ici pourrait mélanger
// deux versions, en particulier après reprise d'un brouillon 30.65.
const generatedText=/^(?:essai_cdq_(?:resume_texte_(?:central|ecc|state)|resume_auto|problemes_(?:detail|nombre)|statut_global)|Statut_conformite)$/;
const indicator=/^(?:essai_cdq_(?:bloc3|bloc4|conclusion)_(?:green|red|gray|blue|pending)|(?:bloc3|excentricite)_statut_(?:non_)?conforme|Bouton_(?:NonConforme|Conforme|ACompleter))$/;
export function calculatedOpeningFields(updates,storage){
  const result=[];
  for(const update of updates){
    if(indicator.test(update.name))continue;
    if(!generatedText.test(update.name)){result.push(update);continue;}
    const {value}=storage.getValue(update.id,{value:update.value});
    result.push(typeof value==='string'&&(value!==update.value||update.formattedValue!=null&&value!==update.formattedValue)?{...update,value,formattedValue:value}:update);
  }
  return result;
}
