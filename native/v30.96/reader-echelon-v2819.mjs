// CDQ V22 isolated mobile entry for the scale division (echelon).
// No change to the PDF's tolerance formulas or to other field types.
export const ECHELON_FIELD_V22='essai_cdq_echelon';
export function isEchelonDraftV22(name,value){
 if(name!==ECHELON_FIELD_V22)return false;
 const raw=String(value??'').replace(/[\s\u00a0\u202f]/g,'').replace(',','.');
 // While typing 0.5, "0", "0." and "0.0" are not valid
 // completed divisions. Do not dispatch a premature PDF.js calculation.
 return raw==='.'||raw==='+'||raw==='-'||/^\+?0+(?:\.0*)?$/.test(raw)||/^\+?\.0*$/.test(raw);
}
export function echelonErrorV22(name,value){
 if(name!==ECHELON_FIELD_V22&&name!=='echelon')return '';
 const raw=String(value??'').trim().replace(',','.');
 if(raw==='')return ''; // as in the V21 native form
 if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw)||!Number.isFinite(Number(raw))||Number(raw)<=0)
  return 'Entrez un échelon positif avec au plus une virgule ou un point. Exemples : 0,5 ou 0.5.';
 return '';
}


// Une division valide sur le plan syntaxique peut être une faute de frappe.
// Une plage qui ne tombe pas sur un échelon entier appelle une vérification,
// sans rejeter les appareils particuliers ou réécrire la mesure du technicien.
export function echelonAvis3088(value,capacity){
 const text=String(value??'').trim().replace(',','.');
 const cap=String(capacity??'').trim().replace(/[\s\u00a0\u202f]/g,'').replace(',','.');
 if(!text||echelonErrorV22('echelon',text))return '';
 const e=Number(text),maximum=Number(cap);
 if(Number.isFinite(maximum)&&maximum>0){
  if(e>maximum)return 'Vérifiez l’échelon. Il dépasse la capacité maximale.';
  const n=maximum/e;
  if(!Number.isFinite(n)||Math.abs(n-Math.round(n))>Math.max(1e-8,n*Number.EPSILON*4))
   return 'Vérifiez l’échelon. La capacité ne correspond pas à un nombre entier de divisions.';
 }else if(text.includes('.')&&text.split('.')[1].replace(/0+$/,'').length>=4&&
   text.replace(/[+.]/g,'').replace(/^0+|0+$/g,'').length>=3){
  return 'Échelon inhabituel. Vérifiez les décimales et la capacité maximale.';
 }
 return '';
}
