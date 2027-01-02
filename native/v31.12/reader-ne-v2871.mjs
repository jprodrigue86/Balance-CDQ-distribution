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
// Une ancienne capture peut avoir masqué les trois cadres d’une phase.
// Comme les voyants, leur visibilité appartient au calcul de réouverture.
const indicator=/^(?:essai_cdq_cadre_(?:avant|apres)_(?:green|red|gray)|essai_cdq_(?:bloc3|bloc4|conclusion)_(?:green|red|gray|blue|pending)|(?:bloc3|excentricite)_statut_(?:non_)?conforme|Bouton_(?:NonConforme|Conforme|ACompleter))$/;
export function calculatedOpeningFields(updates,storage,refreshResults=false){
  const result=[];
  for(const update of updates){
    const computed=refreshResults&&calculatedResult3088.test(update.name);
    // Plancher écrit directement « 0e ». Les hybrides ont une valeur brute
    // « 0 » et une présentation « 0e » détenue par le moteur PDF.
    if(indicator.test(update.name)||(computed&&!update.name.startsWith('essai_cdq_')))continue;
    if(!generatedText.test(update.name)&&!computed){result.push(update);continue;}
    const {value}=storage.getValue(update.id,{value:update.value});
    result.push(typeof value==='string'&&(value!==update.value||update.formattedValue!=null&&value!==update.formattedValue)?{...update,value,formattedValue:value}:update);
  }
  return result;
}

// Seulement dans le lecteur CDQ et sur le gabarit exact du rapport actif.
// Un point initialement hors tolérance sans Après conforme reste rouge.
// Une fois ces écarts corrigés, les autres mesures attendues rendent la
// reprise incomplète. Le verdict ne peut passer au vert qu'à série complète.
export function installerReprise3088(actions,engine,layouts){
  const family=engine?.family;
  if(!actions||!family||family==='precision'||family!==engine.template?.modeleId||
     !layouts[family]?.sha256||layouts[family].sha256!==engine.template.sha256)return false;
  const scripts=[];
  for(const list of actions instanceof Map?actions.values():Object.values(actions)){
    if(!Array.isArray(list))continue;
    list.forEach((source,i)=>{
      if(typeof source==='string'&&source.includes('function CDQ_update(d,selectedProblem)'))scripts.push({list,i,source});
    });
  }
  if(scripts.length!==1)return false;
  const {list,i,source}=scripts[0];
  const edits=family==='plancher'?[
    ['if(pendingCentral){central.complete=false;central.bad=groups.central_avant.bad||central.bad;central.state=central.bad?"red":"pending";}',
     'if(pendingCentral){\n'+
     '        var failedPoint=groups.central_avant.points.some(function(v,n){return v==="red"&&groups.central_apres.points[n]!=="green";});\n'+
     '        central.complete=false;central.bad=failedPoint||central.bad;central.state=central.bad?"red":"pending";\n'+
     '      }'],
    ['var first=CDQ_summaryRow(d,"central",firstKey);',
     'var first=CDQ_summaryRow(d,"central",firstKey,!unresolved&&centralActive==="apres"&&!central.bad&&central.count>0&&central.count<central.needed?"Reprise incomplète ("+central.count+"/"+central.needed+"). Compléter les points Après.":undefined);']
  ]:[
    ['if(after&&beforeFailure&&missingPair){bad=true;pending=true;}',
     'if(after&&beforeFailure&&missingPair){parameters=false;pending=true;}'],
    ["if(g.pending)return 'un ou plusieurs points non conformes avant correction restent à corriger.';",
     "if(g.after&&!g.bad&&g.count>0&&g.count<g.needed)return 'Reprise incomplète ('+g.count+'/'+g.needed+'). Compléter les points Après.';"+
     "if(g.pending&&g.bad)return 'Un ou plusieurs points restent hors tolérance ou à reprendre.';"]
  ];
  let next=source;
  for(const [from,to] of edits){
    if(next.split(from).length!==2)return false;
    next=next.replace(from,()=>to);
  }
  list[i]=next;
  return true;
}

// Ne jamais réinjecter une ancienne erreur au-dessus d'un calcul neuf.
// Conserver les saisies de mesures et la mise en forme du modèle.
const calculatedResult3088=/^(?:essai_cdq_)?(?:charge_point_\d+_(?:erreur_(?:avant|apres)|tolerance|conforme)(?:_2)?|tolerance_excentricite)$/;
