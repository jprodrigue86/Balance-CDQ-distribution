// Portée privée. Les identités et versions proviennent de l'inventaire côté serveur.
// Le navigateur ne choisit jamais la destination interne ni les fichiers par nom.
const requireTrue=(value,reason)=>{if(!value)throw new Error(reason)};
const id=value=>typeof value==='string'&&value.length>0&&value===value.trim()&&value.length<=240&&!/[\u0000-\u001f\u007f]/u.test(value);
const clean=value=>{
  requireTrue(id(value),'Libellé manquant');
  const safe=value.normalize('NFC').replace(/[\\/:*?"<>|\u202a-\u202e\u2066-\u2069]+/gu,'-').replace(/\s+/g,' ').replace(/[. ]+$/,'');
  requireTrue(safe&&safe!=='.'&&safe!=='..','Nom de dossier invalide');
  return safe;
};
const date=v=>{
  requireTrue(/^20\d\d-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v,'Date d’intervention invalide');
  return v;
};
const link=r=>['clientId','interventionId','sourceId','scaleId','indicatorId'].map(k=>{requireTrue(id(r[k]),'Identité incomplète');return r[k]});
export const eventKey=r=>JSON.stringify(link(r));
const versionKey=r=>{requireTrue(id(r.revision),'Révision absente');return JSON.stringify([...link(r),r.revision])};
function unique(list,key){
  const found=new Map();
  for(const row of list){
    const k=key(row);
    if(found.has(k))requireTrue(JSON.stringify(found.get(k))===JSON.stringify(row),'Deux versions en conflit');
    else found.set(k,row);
  }
  return [...found.values()];
}
// Les événements de saisie directe proviennent du lecteur. Les calculs, imports,
// anciennes valeurs et mises à jour de fond ne créent aucun événement de ce type.
export function finalDecision({report,action,entries=[],pendingKey,archived}){
  const key=eventKey(report);
  if(action==='draft')return 'continue';
  requireTrue(['save','close','finish'].includes(action),'Sortie inconnue');
  if(pendingKey)requireTrue(pendingKey===key,'Reprendre la bonne intervention');
  const last=new Map();
  for(const e of entries)if(e.origin==='technician'&&e.section==='after'&&e.interventionId===report.interventionId&&id(e.field))last.set(e.field,e.value);
  const entered=[...last.values()].some(v=>v!=null&&String(v).trim().length>0);
  const triggered=report.legal===true&&report.currentIntervention===true&&entered;
  if(!pendingKey&&!triggered)return 'finish';
  if(archived&&report.sealId===archived.sealId&&id(archived.sealId)&&archived.completed===true&&archived.saved===true&&archived.kind==='seal'&&versionKey(archived)===versionKey(report))return 'finish';
  return 'require-form';
}
export function archiveNames(s){
  eventKey(s);
  requireTrue(Number.isSafeInteger(s.sequence)&&s.sequence>0,'Numéro de copie absent');
  const suffix=s.sequence===1?'':' - '+String(s.sequence).padStart(2,'0');
  const client=clean(s.client),file=[clean(s.scale),clean(s.technician),date(s.date)].join(' - ')+suffix+'.pdf';
  return {folders:['CDQ Système','Bris de sceau',client,s.date],file,attachment:client+' - '+file};
}
