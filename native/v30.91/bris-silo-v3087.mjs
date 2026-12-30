// Le catalogue de création donne l’empreinte du document vierge, jamais celle des réponses.
import {silos} from './silos-cdq-v3086.mjs';
const points=n=>Array.from({length:n},(_,i)=>i+1);
const models=new Map(silos.map(({id,sha256})=>{
  const n=Number(id.slice(-1));
  return [id,Object.freeze({sha256,legal:'legal_pour_commerce',unit:'unite_mesure',prefix:'',n,
    after:Object.freeze([...points(6).map(i=>'charge_point_'+i+'_apres_correction'),
                         ...points(n).map(i=>'excentricite_apres_p'+i)])})];
}));
export const modeleSiloBris=id=>models.get(id);
const text=value=>String(value?.value??value??'').trim();
export function verifierSiloBris(c,context,fields){
  const m=models.get(c.model);
  if(!m||c.silo!==true||!context||c.local!==false||context.localCopy||
     !c.readerSession||c.readerSession!==context.sessionId||!c.owner||c.owner!==context.owner||
     !c.clientId||context.clientId!==c.clientId||!c.fileId||c.fileId!==c.reportId||context.fileId!==c.fileId||
     !c.driveRevision||c.confirmOnly&&(!c.confirmedDriveRevision||!c.request||c.confirmedDriveRevision===c.driveRevision)||
     context.revision!==JSON.stringify(['',null,c.confirmOnly?c.confirmedDriveRevision:c.driveRevision])||
     !Number.isSafeInteger(c.baseRevision)||c.baseRevision<1||c.baseRevision>=Number.MAX_SAFE_INTEGER||
     m.sha256!==c.templateSha256||m.sha256!==c.sourceSha256||
     text(fields.type_balance)!=='Balance à silo'||text(fields.points_test)!==String(m.n)||
     m.after.some(k=>!Object.hasOwn(fields,k))||
     ['avant','apres'].some(side=>points(9).some(i=>Object.hasOwn(fields,'excentricite_'+side+'_p'+i)!==(i<=m.n))))
    throw Error('La copie de silo ne correspond pas à la visite confirmée. Rouvrez le rapport dans CDQ Drive.');
  return m;
}

// Si Drive ne peut pas attester la visite, les mesures ne peuvent pas partir
// en tant que rapport légal corrigé sans la fiche de bris correspondante.
export function protegerSiloSansPreuve(fields,surface,restaure){
  if(text(fields.type_balance)!=='Balance à silo')return;
  const m=models.get('silo-'+text(fields.points_test));
  if(!m)return;
  const saisies=new Set();
  const listen=e=>{
    if(e.isTrusted&&m.after.includes(e.target?.name)&&!e.target.readOnly&&!e.target.disabled)
      saisies.add(e.target.name);
  };
  surface.addEventListener('input',listen,true);
  surface.addEventListener('beforeinput',listen,true);
  return {
    detach(){for(const k of ['input','beforeinput'])surface.removeEventListener(k,listen,true)},
    verifier(current){
      const statut=text(current[m.legal]);
      if(statut==='Non')return;
      if(!m.after.some(k=>(restaure||saisies.has(k)||text(current[k])!==text(fields[k]))&&
          !['','-','N/É'].includes(text(current[k]).toUpperCase())))return;
      if(!statut)throw Object.assign(Error('Légal pour le commerce ? Choisissez Oui ou Non pour terminer.'),
        {code:'CDQ_BRIS_STATUT_REQUIS',field:m.legal});
      throw Error('Bris de sceau non confirmé. Gardez le brouillon et rouvrez le silo depuis CDQ Drive avec une connexion.');
    }
  };
}
