import {deadlineGroup} from './dates-echeance.mjs';
export const categories = {red:'En retard',orange:'1 mois ou moins',yellow:'Entre 1 et 6 mois',green:'Dans 6 mois et plus',verify:'Dates à vérifier'};
export const localDay = (at=new Date()) => new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit'}).format(at);
const french = (value,partial) => new Intl.DateTimeFormat('fr-CA',{timeZone:'UTC',year:'numeric',month:'long',...(partial?{}:{day:'numeric'})}).format(new Date(value+(partial?'-01':'')+'T12:00:00Z'));
export function describeDue(due,today) {
  const info=deadlineGroup(due,today);
  if (!info.date) return {...info,label:'Date à vérifier'};
  if (info.partial) {
    const text=info.date===today.slice(0,7)?'Échéance ce mois-ci':info.overdue?'En retard':'Priorité provisoire';
    return {...info,label:french(info.date,true)+' · '+text+' · Jour non précisé'};
  }
  const days=Math.round((Date.parse(info.date+'T12:00:00Z')-Date.parse(today+'T12:00:00Z'))/86400000);
  return {...info,label:french(info.date,false)+' · '+(days<0?'En retard de '+(-days)+' j':days===0?'Aujourd’hui':'Dans '+days+' j')};
}
export function indexedRows(company,result) {
  if(result?.clientId!==company.id || result.deadlineIndex!==1 || result.sourcePolicy!==3 || !Array.isArray(result.items)) throw Error('Index d’échéances indisponible');
  const seen=new Set();
  return result.items.filter(row=>['google-sheet','editable-pdf'].includes(row.sourceKind)).map(row=>{
    if(!/^(native|legacy):[\w-]+$/.test(row.identity) || seen.has(row.identity)) throw Error('Identité de balance incohérente');
    seen.add(row.identity);
    return {...row,clientId:company.id,client:company.nom,city:company.ville||'',region:company.region||'',
      archived:company.archived===true || company.archive===true};
  });
}

// Un client peut apparaître dans plusieurs périodes. La recherche retrouve
// sa ligne sans faire disparaître des balances du même groupe d’échéances.
const fold=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
const sortName=new Intl.Collator('fr-CA',{numeric:true,sensitivity:'base'});
export function periodGroups(companies,records,today,{term='',sector='',follow=''}={}){
  const groups=new Map(['red','orange','yellow','green','verify'].map(key=>[key,new Map()]));
  const query=fold(term);
  const sorted=[];
  for(const company of companies){
    if(sector&&sector!==(company.ville||company.region||'').trim())continue;
    for(const row of records.get(company.id)?.rows||[]){
      if(row.clientId!==company.id)continue;
      sorted.push({...row,due:deadlineGroup(row.prochaineDate,today),plan:row.plan||{}});
    }
  }
  sorted.sort((a,b)=>(a.due.date||'9999').localeCompare(b.due.date||'9999')||
    sortName.compare(a.client,b.client)||sortName.compare(a.identification||'',b.identification||''));
  for(const row of sorted){
    const band=groups.get(row.due.group);
    if(!band.has(row.clientId))band.set(row.clientId,[]);
    band.get(row.clientId).push(row);
  }
  if(query||follow)for(const band of groups.values()){
    for(const [id,rows] of band){
      if(!rows.some(r=>(!follow||(r.plan.state||'À contacter')===follow)&&
        (!query||fold([r.client,r.city,r.region,r.site,r.lot,r.identification,r.type,r.name,r.source,r.serie].join(' ')).includes(query))))band.delete(id);
    }
  }
  return groups;
}

export function pageOfClients(entries,requested,restoreId){
  const size=6,pages=Math.ceil(entries.length/size);
  const target=restoreId?entries.findIndex(([id])=>id===restoreId):-1;
  const page=target<0?Math.max(0,Math.min(requested,pages-1)):Math.floor(target/size);
  const start=page*size;
  return {page,pages,start,items:entries.slice(start,start+size)};
}

export function contactNumber(value){
  // Même règle que la fiche de visite. Le poste reste visible pour l'appelant.
  const digits=String(value||'').trim().replace(/\s*(?:poste|ext\.?|x|#)\s*\d+$/i,'').replace(/[\s().-]/g,'');
  return /^\+?\d{7,15}$/.test(digits)?digits:'';
}
