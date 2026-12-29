// Public shape of the creation *receipt*, not of a portal link. No URL,
// digest, bearer, or portal credential crosses this boundary.
const id=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{10,200}$/.test(v);
export function requireCompletion(reply){
  const x=reply?.creation2972;
  if(!id(reply?.id)||reply.trashed!==false||x?.v!==1||x.clientId!==reply.id||x.privatePage!==true||!id(x.contractId)||!id(x.planId)||new Set([x.clientId,x.contractId,x.planId]).size!==3)
    throw Error('Dossier non confirmé : Contrat / Plan d’usine ou page privée en attente.');
  return reply;
}
