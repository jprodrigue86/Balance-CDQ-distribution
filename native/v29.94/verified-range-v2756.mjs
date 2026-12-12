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
// Select full physical blocks using exact masses. The unit printed on a
// report can differ from the unit of the technician's test weights.
function blockTargets(range,reportUnit,e,family){
  const blockGrams=family==='plancher'?20000n:['camion','train'].includes(family)?500000n:0n;
  if(!blockGrams||!reportUnit)return null;
  const block=div(ratio(blockGrams),reportUnit);
  const blockCount=div(range,block);
  if(blockCount.n<4n*blockCount.d)return null;
  const targets=indices=>indices.map(i=>mul(block,ratio(i)));
  const usable=loads=>loads.every(p=>aligned(p,e)&&textNumber(p)!==null);
  if(family==='plancher' && blockCount.n===10n && blockCount.d===1n){
    const approved=targets([1n,2n,4n,6n,8n,10n]);
    if(usable(approved))return approved;
  }
  let printable=null;
  for(const count of [6n,5n,4n]){
    if(blockCount.n%(blockCount.d*count)!==0n)continue;
    const blocksPerPoint=blockCount.n/(blockCount.d*count);
    const loads=targets(Array.from({length:Number(count)},(_,i)=>BigInt(i+1)*blocksPerPoint));
    if(!usable(loads))continue;
    if(loads.every(p=>p.d===1n))return loads;
    printable??=loads;
  }
  if(printable)return printable;
  if(!aligned(range,e)||!textNumber(range))return null;
  // Find the smallest whole-block group that the scale can display exactly.
  const perIncrement=e?div(block,e).d:1n;
  const perDecimal=ratio(block.n*10n**12n,block.d).d;
  const blocksPerGroup=perIncrement/gcd(perIncrement,perDecimal)*perDecimal;
  const group=mul(block,ratio(blocksPerGroup));
  const span=div(range,group);
  const lastInterior=(span.n-1n)/span.d;
  const count=lastInterior>=5n?6n:lastInterior+1n;
  if(count<4n)return null;
  const loads=[];
  let previous=0n;
  for(let i=1n;i<count;i++){
    const denominator=span.d*count;
    const nearest=(2n*span.n*i+denominator)/(2n*denominator);
    const maximum=lastInterior-(count-1n-i);
    const next=nearest>maximum?maximum:nearest<=previous?previous+1n:nearest;
    loads.push(mul(group,ratio(next)));
    previous=next;
  }
  loads.push(range);
  return usable(loads)?loads:null;
}
export function verifiedRangePointsV2756(value,names,{family='',unit='',echelon=''}={}){
  const fields=new Set(names.map(rangeFieldNameV2819)),loads=[...fields].filter(n=>/^charge_point_\d+_charge_utilisee(?:_2)?$/.test(n));
  const precision=family==='precision'||fields.has('type_plateau')||fields.has('_cdq_precision12_last_focus');
  // Truck and rail have one additional manual row. Multi-head pairs belong
  // to individual heads and are not a series of increasing test loads.
  const rows=loads.length;
  const extraRow=rows===7 && (family==='camion'||family==='train'||fields.has('B4_Aller_P1_AvantCorrection'));
  if(precision ? rows!==7 : rows!==6 && !extraRow)return null;
  if(!Array.from({length:rows},(_,i)=>`charge_point_${i+1}_charge_utilisee`).every(n=>fields.has(n)))return null;
  const match=String(value??'').trim().match(/^([\d\s\u00a0\u202f.,]+?)\s*([a-zé]+)?$/i);
  if(!match)return null;
  let range=decimal(match[1]);if(!range)return null;
  const targetUnit=massUnit(unit),sourceUnit=match[2]?massUnit(match[2]):targetUnit;
  if(match[2]&&!sourceUnit||String(unit).trim()&&!targetUnit)return null;
  if(match[2]&&targetUnit)range=mul(range,div(sourceUnit,targetUnit));
  const reportUnit=targetUnit||sourceUnit;
  const e=String(echelon??'').trim()?decimal(echelon):null;
  if(String(echelon??'').trim()&&!e)return null;
  let points;
  if(precision){
    if(!reportUnit)return null;
    const quarter=div(range,ratio(4n));if(!aligned(quarter,e))return null;
    // Prefer 1 g, 10 g, 100 g. Shift decades only when range/increment requires it.
    const candidates=[];
    for(let exponent=-9;exponent<=12;exponent++){
      const grams=exponent<0?ratio(1n,10n**BigInt(-exponent)):ratio(10n**BigInt(exponent));
      const p=div(grams,reportUnit);
      if(less(p,quarter)&&aligned(p,e)&&textNumber(p)!==null)candidates.push({p,exponent});
    }
    if(candidates.length<3)return null;
    let start=candidates.findIndex(c=>c.exponent>=0);if(start<0)start=candidates.length-3;
    start=Math.min(start,candidates.length-3);
    points=[...candidates.slice(start,start+3).map(c=>c.p),...Array.from({length:4},(_,i)=>mul(quarter,ratio(BigInt(i+1))))];
  }else{
    // Older floor forms expose the same first-party field names before their
    // optional report-engine context is loaded.
    const kind=family || names.familyHint || (names.includes('essai_cdq_etendue_verifiee')?'plancher':extraRow?'camion':'');
    points=blockTargets(range,reportUnit,e,kind);
    let fractional;
    for(const count of [6,5,4]){
      if(points)break;
      const step=div(range,ratio(BigInt(count)));
      if((step.n*10n)%step.d===0n && aligned(step,e)){
        const candidate=Array.from({length:count},(_,i)=>mul(step,ratio(BigInt(i+1))));
        if(step.d===1n){points=candidate;break;}
        fractional??=candidate;
      }
      if(count===6 && reportUnit?.n===1000n && reportUnit.d===1n && range.n===200n && range.d===1n){
        const approved=[20n,40n,80n,120n,160n,200n].map(n=>ratio(n));
        if(approved.every(p=>aligned(p,e))){points=approved;break;}
      }
    }
    points??=fractional;
    if(!points)return null;
  }
  if(points.some(p=>!aligned(p,e)))return null;
  const values=points.map(textNumber);return values.includes(null)?null:values;
}

export function installVerifiedRangeV2756({surface,names,enabled,read,write,changed,family=()=>'',commitDependency}){
  const sourceNames=names;
  names=()=>{
    const all=sourceNames();
    const familyHint=all.includes('essai_cdq_etendue_verifiee')?'plancher':'';
    return Object.assign(all.map(rangeFieldNameV2819),{identity:all.identity||all,familyHint});
  };
  let identity=null,eligible=false,writing=false;const owned=new Map(),manual=new Set();
  let dependencyEpoch=0;
  const loadName=/^charge_point_\d+_charge_utilisee(?:_2)?$/;
  const readingName=/^charge_point_\d+_(?:avant|apres)_correction(?:_2)?$/;
  const nonempty=v=>String(v??'').trim()!=='';
  function initialize(){
    const all=names(),next=all.identity||all;
    if(next!==identity){
      identity=next;owned.clear();manual.clear();
      // A saved/populated report never gains automatic ownership on reopening.
      eligible=!all.some(n=>(loadName.test(n)||readingName.test(n))&&nonempty(read(n)));
    }
    return all;
  }
  const focus=()=>{if(enabled())initialize();};
  const edit=event=>{
    if(writing||!enabled())return;
    initialize();const name=rangeFieldNameV2819(event.target?.name);
    if(loadName.test(name)){manual.add(name);owned.delete(name);}
  };
  const apply=event=>{
    if(writing||!enabled())return;
    const all=initialize(),name=rangeFieldNameV2819(event.target?.name);
    if(loadName.test(name)){edit(event);return;}
    if(!eligible||!['etendue_verifiee','echelon','unite_mesure','capacite_maximale'].includes(name))return;
    const current=n=>n===name?event.target.value:read(n);
    let points=verifiedRangePointsV2756(current('etendue_verifiee'),all,{family:family(),unit:current('unite_mesure'),echelon:current('echelon')});
    // Precision's existing PDF validation requires capacity before accepting rows
    // 1–4. Wait for it rather than bypassing that validation or losing ownership
    // when the sandbox rejects a premature proposal.
    if(points?.length===7){
      const capacity=decimal(current('capacite_maximale'));
      if(!capacity||less(capacity,decimal(points[6])))points=null;
    }
    let mutated=false;writing=true;
    try{for(const field of all.filter(n=>loadName.test(n))){
      if(manual.has(field))continue;
      const previous=String(read(field)??'');
      if(owned.has(field)&&previous!==owned.get(field)){manual.add(field);owned.delete(field);continue;}
      if(!owned.has(field)&&nonempty(previous))continue;
      const stem=field.replace('charge_utilisee','');
      if(['avant_correction','apres_correction'].some(s=>nonempty(read(stem+s)))){owned.delete(field);manual.add(field);continue;}
      const value=points?.[Number(field.match(/^charge_point_(\d+)/)[1])-1]??'';
      if(!value&&!owned.has(field))continue;
      owned.set(field,value);
      if(previous!==value){write(field,value);mutated=true;}
    }}finally{writing=false;}
    if(mutated)changed();
  };
  // Precision validates rows 1–4 against the sandbox's committed capacity.
  // A browser change/focusout can precede that commit. Keep the PDF validation
  // intact and wait for its actual dispatch before proposing dependent values.
  const dispatch=event=>{
    if(writing||!enabled())return;
    initialize();const name=rangeFieldNameV2819(event.target?.name),ticket=++dependencyEpoch;
    if(name!=='capacite_maximale'||typeof commitDependency!=='function'){apply(event);return;}
    const documentIdentity=identity,value=String(event.target.value??'');
    Promise.resolve(commitDependency(name,value)).then(accepted=>{
      if(accepted===false||ticket!==dependencyEpoch||!enabled())return;
      initialize();if(identity!==documentIdentity)return;
      if(String(read(name)??'')!==value)return; // Rejected capacity retains its previous value.
      apply({target:{name,value}});
    }).catch(()=>{}); // A failed commit must never supply dependent charges.
  };
  // PDF.js can acknowledge a live numeric commit before blur, suppressing the
  // browser's change event. Focusout also covers that committed-field path.
  const blur=event=>{if(['INPUT','TEXTAREA','SELECT'].includes(event.target?.tagName)&&!loadName.test(rangeFieldNameV2819(event.target?.name)))dispatch(event);};
  surface.addEventListener('focusin',focus);surface.addEventListener('input',edit);surface.addEventListener('change',dispatch);surface.addEventListener('focusout',blur);
  return ()=>{dependencyEpoch++;surface.removeEventListener('focusin',focus);surface.removeEventListener('input',edit);surface.removeEventListener('change',dispatch);surface.removeEventListener('focusout',blur);};
}
