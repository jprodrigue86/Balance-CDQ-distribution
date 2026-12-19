import {requireCompletion} from './company-completion.mjs';
// A list hit by name, elapsed time or a folder ID alone is not a commit.
// Allow the measured slow path to finish. Timeout means unknown, never undo.
export async function awaitCompanyReceipt({rpc,request,active,limitMs=150000}) {
  if(!active())throw Error('Autorisation de création requise.');
  let timer;
  try {
    const reply=await Promise.race([rpc('creerDossierClient',[request.name,request.requestId]), new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(Error('Réponse non reçue. La création peut être engagée sur Drive.')),limitMs);
    })]);
    if(!active())throw Error('Le compte ou les droits ont changé.');
    if(reply?.ok===false||reply?.trashed===true)throw Error(reply?.message||'Création non confirmée ou dossier dans la corbeille.');
    if(reply?.requestId!==request.requestId||reply.owner!==request.owner||reply.nom!==request.name)
      throw Error('Le reçu du serveur ne correspond pas à cette compagnie.');
    return requireCompletion(reply);
  }finally{clearTimeout(timer);}
}
