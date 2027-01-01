const oldLoads = "function CDQ_autoLoads(span,e){\n  if(span===null||!isFinite(span)||span<=0)return null;\n  // Preserve the explicitly approved six-point sequence for 200 kg.\n  if(span===200)return [20,40,80,120,160,200];\n  // Exact integer tenths: never round a proposed load or invent hundredths.\n  var scaled=span*10,tenths=Math.round(scaled);\n  if(tenths>9007199254740991||Math.abs(scaled-tenths)>1e-8||tenths%6!==0)return null;\n  var step=tenths/6,out=[];\n  for(var i=1;i<=6;i++)out.push(step*i/10);\n  return out;\n}";
const newLoads = "function CDQ_autoLoads(span,e,unit,input){\n  function grams(symbol){\n    symbol=String(symbol||'').trim().toLowerCase();\n    if(/^(kg|kgs|kilogrammes?|kilos?)$/.test(symbol))return 1000;\n    if(/^(g|gr|grammes?)$/.test(symbol))return 1;\n    if(symbol==='mg')return 0.001;\n    if(/^(t|tonnes?)$/.test(symbol))return 1000000;\n    if(/^(lb|lbs|livres?)$/.test(symbol))return 453.59237;\n    if(/^(oz|onces?)$/.test(symbol))return 28.349523125;\n    return null;\n  }\n  var suffix=String(input||'').trim().match(/[a-zé]+$/i);\n  var source=suffix&&grams(suffix[0]),target=grams(unit);\n  if((unit&&!target)||(suffix&&!source))return null;\n  if(suffix&&target&&span!==null)span=span*source/target;\n  if(span===null||!isFinite(span)||span<=0)return null;\n  function aligned(value){\n    if(e===null)return true;\n    if(!isFinite(e)||e<=0)return false;\n    var steps=value/e;\n    return Math.abs(steps-Math.round(steps))<=Math.min(1e-7,4.44e-16*Math.max(1,Math.abs(steps)));\n  }\n  var factor=target||source;\n  if(factor){\n    var oneBlock=20000/factor, blocks=span/oneBlock;\n    function representable(value){\n      var t=Math.round(value*1e12)/1e12;\n      return t===value && aligned(value);\n    }\n    if(blocks===10){\n      var approved=[1,2,4,6,8,10].map(function(n){return oneBlock*n;});\n      if(approved.every(representable))return approved;\n    }\n    if(blocks>=4){\n      var exactBlockSeries=null;\n      for(var k=6;k>=4;k--){\n        if(!isFinite(blocks)||blocks%k!==0)continue;\n        var series=[];\n        for(var b=1;b<=k;b++)series.push(span/k*b);\n        if(!series.every(representable))continue;\n        if(series.every(function(v){return v%1===0;}))return series;\n        if(exactBlockSeries===null)exactBlockSeries=series;\n      }\n      if(exactBlockSeries)return exactBlockSeries;\n      // Use exact integer nanograms for the block/unit ratio. Cancel common\n      // factors before multiplying so an unusually large value can fail safely.\n      function gcdInt(a,b){while(b){var rest=a%b;a=b;b=rest;}return a;}\n      var blockNano=20000000000000,unitNano=Math.round(factor*1e9),common=gcdInt(blockNano,unitNano);\n      var num=blockNano/common,den=unitNano/common,q=1;\n      if(e!==null){\n        if(!isFinite(e)||e<=0)return null;\n        var decimals=1;\n        while(decimals<1e12 && Math.abs(e*decimals-Math.round(e*decimals))>1e-9)decimals*=10;\n        var en=Math.round(e*decimals),ed=decimals;\n        if(!en||en>9007199254740991)return null;\n        common=gcdInt(en,ed);en/=common;ed/=common;\n        common=gcdInt(num,en);en/=common;\n        common=gcdInt(den,ed);var reducedDen=den/common;\n        q=en*reducedDen;\n      }\n      var printable=den/gcdInt(den,1e12);\n      q=q/gcdInt(q,printable)*printable;\n      var group=q*oneBlock;\n      if(isFinite(group)&&group>0&&aligned(span)&&q<=9007199254740991){\n        var spanGroups=span/group, near=Math.round(spanGroups);\n        if(Math.abs(near-spanGroups)<4.44e-16*Math.max(1,spanGroups))spanGroups=near;\n        var interior=Math.ceil(spanGroups)-1, count=Math.min(6,interior+1);\n        if(count>=4){\n          var loads=[],previous=0;\n          for(var i=1;i<count;i++){\n            var next=Math.min(interior-(count-1-i),Math.max(previous+1,Math.round(spanGroups*i/count)));\n            loads.push(Number((next*group).toFixed(12)));previous=next;\n          }\n          loads.push(span);\n          if(loads.every(representable))return loads;\n        }\n      }\n    }\n  }\n  var scaled=span*10,tenths=Math.round(scaled);\n  if(tenths>9007199254740991||Math.abs(scaled-tenths)>1e-8)return null;\n  var fractional=null;\n  for(var count=6;count>=4;count--){\n    if(tenths%count===0 && aligned(tenths/count/10)){\n      var points=[];\n      for(var i=1;i<=count;i++)points.push(tenths/count*i/10);\n      if(tenths%(count*10)===0)return points;\n      if(fractional===null)fractional=points;\n    }\n    if(count===6 && span===200 && (target||source)===1000){\n      var special=[20,40,80,120,160,200];\n      if(special.every(aligned))return special;\n    }\n  }\n  return fractional;\n}";
const expectedHash = "2e4bcbabe473c099b4b2093ed611c391b588303c2a325aa0199082f2097cb456";

// Le modèle de plancher possède trois cadres par phase. Le cadre nommé
// « gray » est son tracé bleu neutre. Conserver le vrai statut de l’essai
// pour la conclusion, les flèches et les mesures individuelles.
function cadresTroisCouleurs(objects) {
  const has=name=>objects instanceof Map?objects.has(name):Object.hasOwn(objects||{},name);
  return ['avant','apres'].every(phase=>{
    const prefix='essai_cdq_cadre_'+phase+'_';
    return ['gray','red','green'].every(c=>has(prefix+c))&&!has(prefix+'blue')&&!has(prefix+'pending');
  });
}

export async function updateLegacyFloorActions(actions,objects) {
  const cadres=cadresTroisCouleurs(objects);
  const appel='CDQ_status(d,"cadre_"+phase,st);';
  for (const scripts of (actions instanceof Map ? actions.values() : Object.values(actions))) {
    if (!Array.isArray(scripts)) continue;
    for (let i=0;i<scripts.length;i++) {
      let script=scripts[i];
      if (typeof script!=='string') continue;
      if (script.includes(oldLoads)) {
        const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(script)));
        if (Array.from(hash,byte=>byte.toString(16).padStart(2,'0')).join('')===expectedHash)
          script=script.replace(oldLoads,()=>newLoads).replace('CDQ_autoLoads(span,e);',"CDQ_autoLoads(span,e,CDQ_get(d,'unite'),CDQ_get(d,'etendue_verifiee'));");
      }
      if (cadres && script.includes('var CDQ_prefix = "essai_cdq_";') && script.split(appel).length===2)
        script=script.replace(appel,'CDQ_status(d,"cadre_"+phase,st==="blue"||st==="pending"?"gray":st);');
      scripts[i]=script;
    }
  }
}
