// Normalize the V34 prefixed schema only at this input boundary. Existing
// rational arithmetic and manual point ownership remain unchanged.
const rangeFieldNameV2819=name=>name==='essai_cdq_unite'?'unite_mesure':String(name||'').replace(/^essai_cdq_/,'');
// Exact rational arithmetic: the increment is a constraint, never a rounding hint.
const gcd=(a,b)=>b?gcd(b,a%b):a;
const ratio=(n,d=1n)=>{const g=gcd(n,d);return {n:n/g,d:d/g};};
const mul=(a,b)=>ratio(a.n*b.n,a.d*b.d);
const div=(a,b)=>ratio(a.n*b.d,a.d*b.n);
const less=(a,b)=>a.n*b.d<b.n*a.d;
const aligned=(a,e)=>!e||(a.n*e.d)%(a.d*e.n)===0n;
function decimal(value){
  const s=String(value??'').trim().replace(/[\u00a0\u202f]/g,' ');
  if(!/^(?:\d{1,3}(?: \d{3})+|\d+)(?:[.,]\d{1,12})?$/.test(s))return null;
  const [i,f='']=s.replace(/ /g,'').replace(',','.').split('.');
  if(i.length>15)return null;
  const r=ratio(BigInt(i+f),10n**BigInt(f.length));return r.n>0n?r:null;
}
function textNumber(r){
  let rem=r.n%r.d,s=String(r.n/r.d);if(!rem)return s;
  s+='.';for(let i=0;rem&&i<12;i++){rem*=10n;s+=String(rem/r.d);rem%=r.d;}
  return rem?null:s;
}
function massUnit(value){
  const s=String(value||'').trim().toLowerCase();
  if(/^(kg|kgs|kilogrammes?|kilos?)$/.test(s))return ratio(1000n);
  if(/^(g|gr|grammes?)$/.test(s))return ratio(1n);
  if(s==='mg')return ratio(1n,1000n);
  if(/^(t|tonnes?)$/.test(s))return ratio(1000000n);
  if(/^(lb|lbs|livres?)$/.test(s))return ratio(45359237n,100000n);
  if(/^(oz|onces?)$/.test(s))return ratio(45359237n,1600000n);
  return null;
}
export function capacityErrorV2874(value,capacity,unit=''){
  if(!String(value??'').trim())return '';
  if(!String(unit||'').trim()&&/[a-zé]/i.test(String(value)+String(capacity)))return 'Sélectionnez l’unité de mesure avant de comparer les charges.';
  function quantity(raw){
    const m=String(raw??'').trim().match(/^([\d\s\u00a0\u202f.,]+?)\s*([a-zé]+)?$/i);
    if(!m)return null;
    const numeric=String(m[1]).trim(),amount=/^0(?:[.,]0+)?$/.test(numeric)?ratio(0n):decimal(numeric);
    const specified=m[2]||String(unit||'').trim(),u=specified?massUnit(specified):ratio(1n);
    return amount&&u?mul(amount,u):null;
  }
  const load=quantity(value),max=quantity(capacity);
  if(!max||max.n<=0n)return 'Entrez une capacité maximale valide avant de poursuivre.';
  if(!load)return 'Entrez une charge positive ou nulle, avec une unité valide.';
  return less(max,load)?'La charge ou l’étendue vérifiée ne doit pas dépasser la capacité maximale de '+String(capacity).trim()+(unit?' '+unit:'')+'.':'';
}

// Whole nominal grams only. Quantities apply to one load, and weights may
// be reused at the next test point. The numbered series are separate assets.
const XYZ=[[10,1],[20,2],[50,1],[100,1],[200,2],[500,5],[1000,1],[2000,2],[5000,2]];
const CDQ=[[1,1],[2,2],[5,1],...XYZ];
// Kit CDQ2-1: nominal inventory only. No certificate or validity implied.
// The eleven sub-gram masses remain manual, as for the other kits.
const CDQ21=[[1,1],[2,2],[5,1],[10,1],[20,2],[50,1],[100,1],[200,2],[500,1],[1000,1],[2000,2],[5000,1]];
const inventory=new Map([
  ['KIT X',XYZ],['KIT Y',XYZ],['KIT Z',XYZ],
  ['CDQ1882020',CDQ],['CDQ1882022',CDQ],['KIT CDQ2-1',CDQ21],
  ['X1-X10',[[20000,10]]],['Y1-Y10',[[20000,10]]],['Z1-Z10',[[20000,10]]],
  ['C1-C50',[[20000,50]]],['B1-B20',[[500000,20]]]
]);
function equipment(input){
  // Normalize this kit before deduplication so an alias never doubles its stock.
  const kitKey=v=>/^(?:KIT )?CDQC?2\s*[-‐‑]\s*1$/.test(v)?'KIT CDQ2-1':v;
  const selections=[...new Set([input].flat().flatMap(v=>String(v??'').split(/[+|;,\n]/))
    .map(v=>v.trim().toUpperCase().replace(/\s+/g,' ').replace(/\s*(?:[-–—]| À )\s*/g,'-')).map(kitKey).filter(Boolean))];
  const stock=new Map();
  let unknown=false;
  for(const key of selections){
    const item=inventory.get(key);
    if(!item){unknown=true;continue;}
    for(const [grams,qty] of item)stock.set(grams,qty+(stock.get(grams)||0));
  }
  return {stock,unknown};
}

// Bounded subset sums as disjoint intervals on the smallest common grid.
// A gap between two blocks must never be interpolated into a usable weight.
function sums(stock){
  const weights=[...stock].sort(([a],[b])=>a-b);
  const grid=weights.reduce((g,[v])=>gcd(g,BigInt(v)),0n);
  let spans=[[0,0]];
  for(const [mass,count] of weights){
    const candidates=[];
    for(const [lo,hi] of spans){
      for(let i=0;i<=count;i++)candidates.push([lo+i*mass,hi+i*mass]);
    }
    spans=[];
    for(const pair of candidates.sort(([a],[b])=>a-b)){
      const last=spans.at(-1);
      if(last&&pair[0]<=last[1]+Number(grid))last[1]=Math.max(last[1],pair[1]);
      else spans.push(pair);
    }
  }
  return {grid,spans};
}
const lcm=(a,b)=>a/gcd(a,b)*b;
const min=(a,b)=>a<b?a:b;
const max=(a,b)=>a>b?a:b;

// Intersect the real stock with the scale increment and the report's exact
// decimal representation. Avoid enumerating millions of gram combinations.
function usableLoads(stock,limit,unit,e){
  let {grid,spans}=sums(stock);
  if(e)grid=lcm(grid,mul(unit,e).n);
  grid=lcm(grid,div(unit,ratio(10n**12n)).n);
  const segments=[];
  let count=0n;
  for(const [start,end] of spans){
    const lo=max(1n,(BigInt(start)+grid-1n)/grid),hi=min(limit,BigInt(end))/grid;
    if(hi<lo)continue;
    segments.push({lo,hi,offset:count});
    count+=hi-lo+1n;
  }
  function at(i){
    for(const {lo,hi,offset} of segments)if(i<=offset+hi-lo)return grid*(lo+i-offset);
    throw RangeError('Indice de charge invalide');
  }
  // Smallest admissible rank at least as heavy as the target; cap at the end.
  function lower(n,d=1n){
    const tick=(n+grid*d-1n)/(grid*d);
    for(const {lo,hi,offset} of segments)if(tick<=hi)return offset+max(0n,tick-lo);
    return count;
  }
  function nearest(n,d,first,last){
    const right=min(last,max(first,lower(n,d)));
    if(right===first)return first;
    return (at(right)+at(right-1n))*d>2n*n?right-1n:right;
  }
  return {count,at,lower,nearest,has:g=>{const i=lower(g);return i<count&&at(i)===g;}};
}

function chooseLoads(stock,loads,precision){
  const {count,at,has,lower,nearest}=loads;
  const high=at(count-1n);
  if(count<=BigInt(precision?7:6))return Array.from({length:Number(count)},(_,i)=>at(BigInt(i)));
  if(!precision){
    // Retain CDQ's 200 kg series when using 20 kg blocks.
    const approved=[20000n,40000n,80000n,120000n,160000n,200000n];
    if(high===200000n&&stock.has(20000)&&approved.every(has))return approved;
    for(const n of [6n,5n,4n]){
      if(high%n)continue;
      const points=Array.from({length:Number(n)},(_,i)=>high*BigInt(i+1)/n);
      if(points.every(has))return points;
    }
  }
  const result=[];
  let start=0n;
  if(precision){
    // Prefer three decades followed by four quarters. If the early loads
    // are unavailable, keep distinct, ascending, attainable low-end points.
    const lowCount=min(count-4n,lower(high,4n));
    const anchor=at(0n);
    const targets=lowCount>=3n&&anchor*400n<high?[anchor,anchor*10n,anchor*100n]:
      [anchor,high/8n,high/5n];
    for(let i=0n;i<3n;i++){
      const last=max(3n,lowCount)-3n+i;
      const rank=nearest(targets[Number(i)],1n,start,last);
      result.push(at(rank));start=rank+1n;
    }
  }
  const n=precision?4n:6n;
  for(let i=1n;i<=n;i++){
    const rank=nearest(high*i,n,start,count-1n-(n-i));
    result.push(at(rank));start=rank+1n;
  }
  return result;
}

function plan(value,names,{family='',unit='',echelon='',etalons='',capacity=''}={}){
  const fields=new Set(names.map(rangeFieldNameV2819));
  const rows=[...fields].filter(n=>/^charge_point_\d+_charge_utilisee(?:_2)?$/.test(n)).length;
  const precision=family==='precision'||fields.has('type_plateau')||fields.has('_cdq_precision12_last_focus');
  const extra=rows===7&&(['camion','train'].includes(family)||fields.has('B4_Aller_P1_AvantCorrection'));
  // No automatic series for head-specific pairs or a weights certificate.
  if(precision?rows!==7:rows!==6&&!extra)return {};
  for(let i=1;i<=rows;i++)if(!fields.has('charge_point_'+i+'_charge_utilisee'))return {};
  const m=String(value??'').trim().match(/^([\d\s\u00a0\u202f.,]+?)\s*([a-zé]+)?$/i);
  if(!m)return {};
  const amount=decimal(m[1]),target=massUnit(unit),source=m[2]?massUnit(m[2]):target;
  const display=target||source;
  if(!amount||!source||(!target&&String(unit).trim()))return {};
  if(source.n<source.d||display.n<display.d)return {message:'Milligrammes en saisie manuelle.'};
  const increment=String(echelon??'').trim()?decimal(echelon):null;
  if(String(echelon??'').trim()&&!increment)return {};
  if(String(capacity??'').trim()&&capacityErrorV2874(value,capacity,unit||m[2]))return {};
  const {stock,unknown}=equipment(etalons);
  if(!stock.size)return unknown?{message:'Étalon à confirmer. Saisissez les points manuellement.'}:{};
  const span=mul(amount,source);
  const possible=usableLoads(stock,span.n/span.d,display,increment);
  if(!possible.count)return {message:'Aucune charge possible avec ces étalons et cet échelon.'};
  const grams=chooseLoads(stock,possible,precision);
  const points=grams.map(g=>textNumber(div(ratio(g),display)));
  const messages=[];
  if(unknown)messages.push('Seuls les étalons reconnus sont utilisés.');
  if(grams.at(-1)*span.d!==span.n)messages.push('Étendue non atteinte. Dernier point possible à '+points.at(-1)+' '+(unit||m[2])+'.');
  return {points,message:messages.join(' ')};
}
export function verifiedRangePointsV2756(value,names,options){
  return plan(value,names,options).points??null;
}

// Plancher also proposes loads in its Open/Calculate actions. Only disable
// that specific second writer in the CDQ reader, never edit the source PDF.
export function useReaderLoads3013(actions){
  for(const scripts of actions instanceof Map?actions.values():Object.values(actions)){
    if(!Array.isArray(scripts))continue;
    for(let i=0;i<scripts.length;i++){
      const s=scripts[i];
      if(typeof s==='string'&&s.includes('function CDQ_autoCharges(d)')&&s.includes('var CDQ_prefix = "essai_cdq_";')){
        scripts[i]=s.replace(/^(\s*)CDQ_autoCharges\(d\);/m,'$1/* Charges gérées par le lecteur CDQ. */');
      }
    }
  }
}

export function installVerifiedRangeV2756({surface,names,enabled,read,write,changed,family=()=>'',commitDependency,notify=()=>{}}){
  let identity=null,eligible=false,writing=false,dependencyEpoch=0;
  const owned=new Map(),manual=new Set();
  const loadName=/^charge_point_\d+_charge_utilisee(?:_2)?$/;
  const readingName=/^charge_point_\d+_(?:avant|apres)_correction(?:_2)?$/;
  const drivers=new Set(['etendue_verifiee','echelon','unite_mesure','capacite_maximale','etalon_utilise','type_balance']);
  const nonempty=v=>String(v??'').trim()!=='';
  // N/É is reserved for the problem action. Unlike O.L, a dash or a numeric
  // reading, the marker does not make an automatically owned row manual.
  const measured=v=>nonempty(v)&&String(v).trim()!=='N/É';
  function initialize(){
    const fields=names(),next=fields.identity||fields,all=fields.map(rangeFieldNameV2819);
    if(next!==identity){
      identity=next;owned.clear();manual.clear();dependencyEpoch++;
      eligible=!all.some(n=>(loadName.test(n)&&nonempty(read(n)))||(readingName.test(n)&&measured(read(n))));
    }
    return all;
  }
  const focus=()=>{if(enabled())initialize();};
  const edit=event=>{
    if(writing||!enabled())return;
    const name=rangeFieldNameV2819(event.target?.name);
    if(loadName.test(name)){initialize();manual.add(name);owned.delete(name);}
  };
  function apply(name,value){
    const all=initialize();
    if(!eligible)return;
    const current=n=>n===name?value:read(n);
    const capacity=current('capacite_maximale');
    const kind=family();
    const precision=kind==='precision'||all.includes('type_plateau')||all.includes('_cdq_precision12_last_focus');
    // Keep the native precision form's capacity-before-rows validation.
    if(precision&&!nonempty(capacity)&&!owned.size)return;
    const {points,message}=precision&&!nonempty(capacity)?{}:plan(current('etendue_verifiee'),all,{
      family:kind,unit:current('unite_mesure'),echelon:current('echelon'),
      etalons:current('etalon_utilise'),capacity
    });
    let mutated=false;
    const rows=all.filter(n=>loadName.test(n)).map(field=>{
      const index=Number(field.split('_')[2])-1;
      const previous=String(read(field)??'');
      const stem=field.replace('charge_utilisee','');
      if((owned.has(field)?previous!==owned.get(field):nonempty(previous))||
        ['avant_correction','apres_correction'].some(s=>measured(read(stem+s)))){
        manual.add(field);owned.delete(field);
      }
      return {field,index,previous};
    });
    const anchors=rows.filter(r=>manual.has(r.field)&&r.index<(precision?7:6))
      .map(r=>({index:r.index,p:decimal(r.previous)})).filter(r=>r.p);
    writing=true;
    try{
      for(const {field,index,previous} of rows){
        if(manual.has(field))continue;
        let proposal=points?.[index]??'';
        if(proposal&&anchors.length){
          const p=decimal(proposal);
          if(anchors.some(a=>a.index<index?!less(a.p,p):!less(p,a.p)))proposal='';
        }
        if(!proposal&&!owned.has(field))continue;
        if(proposal)owned.set(field,proposal);else owned.delete(field);
        if(previous!==proposal){write(field,proposal);mutated=true;}
      }
    }finally{writing=false;}
    if(mutated)changed();
    if(message)notify(message);
  }
  const dispatch=event=>{
    if(writing||!enabled())return;
    const el=event.target,name=rangeFieldNameV2819(el?.name);
    if(loadName.test(name)){edit(event);return;}
    if(!drivers.has(name))return;
    initialize();
    const ticket=++dependencyEpoch,documentIdentity=identity;
    const value=name==='etalon_utilise'&&el.multiple&&el.selectedOptions?
      Array.from(el.selectedOptions,o=>o.value):el.value;
    if(name!=='capacite_maximale'||typeof commitDependency!=='function'){apply(name,value);return;}
    Promise.resolve(commitDependency(name,value)).then(accepted=>{
      if(accepted===false||ticket!==dependencyEpoch||!enabled())return;
      initialize();if(identity!==documentIdentity||String(read(name)??'')!==value)return;
      apply(name,value);
    }).catch(()=>{}); // Never calculate from a rejected capacity.
  };
  const blur=event=>{if(['INPUT','TEXTAREA','SELECT'].includes(event.target?.tagName)&&!loadName.test(rangeFieldNameV2819(event.target?.name)))dispatch(event);};
  const listeners=[['focusin',focus],['beforeinput',edit,true],['input',edit],['change',dispatch],['focusout',blur]];
  for(const args of listeners)surface.addEventListener(...args);
  return ()=>{dependencyEpoch++;for(const args of listeners)surface.removeEventListener(...args);};
}
