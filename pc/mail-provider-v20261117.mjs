// La connexion à l'application et le consentement de la boîte sont distincts.
// Aucune adresse d'expédition n'est fournie par le formulaire ou par le stockage local.
const error=(code,message)=>Object.assign(new Error(message),{code});
export function providerForActor(actor){
  if(typeof actor==='string'&&actor.trim().toLowerCase().endsWith('@balancecdq.com'))
    throw error('CDQ_SEND_REVIEW','Le fournisseur de courriel de @balancecdq.com doit être vérifié avant tout envoi. Votre session CDQ reste ouverte.');
  if(typeof actor!=='string'||actor.length>254||!/^[a-z0-9._%+-]+@(?:groupecdq|gmail|googlemail)\.com$/.test(actor))
    throw error('MAIL_ACTOR_INVALID','Aucune boîte autorisée pour ce compte CDQ. Vérifiez le compte connecté.');
  return actor.endsWith('@groupecdq.com')?'microsoft':'gmail';
}
export function mailModeForActor(actor){
  return providerForActor(actor)==='microsoft'?'microsoft-server-oauth-v1':'gmail-server-oauth-v2';
}

export function createMailAuthorization({host,context,rpc,now=()=>Date.now(),pollMs=3000,timeoutMs=300000}){
  let pending=false;
  function guard(ctx){
    if(!ctx?.token||!ctx.clientId||!['admin','technicien'].includes(ctx.role))
      throw error('MAIL_CONTEXT_CHANGED','La session CDQ est absente ou non autorisée.');
    const fresh=context(ctx.clientId);
    if(!fresh||fresh.owner!==ctx.owner||fresh.role!==ctx.role||fresh.token!==ctx.token||
       fresh.clientId!==ctx.clientId||fresh.appSession!==ctx.appSession)
      throw error('MAIL_CONTEXT_CHANGED','Le compte CDQ a changé. Rouvrez l’envoi.');
    providerForActor(ctx.owner);
  }
  async function ensure(input,interactive=true){
    const ctx=Object.freeze({...input});
    guard(ctx);
    if(!interactive)throw error('CDQ_SEND_REVIEW','Vérifiez cet envoi avant de le reprendre.');
    const provider=providerForActor(ctx.owner);
    const key=provider==='microsoft'?'cdqMicrosoftAuthorizationV20261117':'cdqGmailAuthorizationV2874';
    const state=await rpc(key,[ctx.clientId,'status',{}]);
    guard(ctx);
    if(state?.ok!==true||state.actor!==ctx.owner||state.connected!==true||
       (provider==='microsoft'?(state.provider!=='microsoft'||state.configured!==true):state.protocol!==2874))
      throw error('CDQ_SEND_REVIEW','La boîte courriel de ce compte doit être autorisée dans CDQ sur Android avant l’envoi sur PC.');
    return mailModeForActor(ctx.owner);
  }
  return Object.freeze({ensure,providerForActor,mailModeForActor});
}
if(typeof window!=='undefined')window.cdqMailTechnicienV20261117=createMailAuthorization({host:window,
  context:clientId=>cdqSendContextV2750(clientId),rpc:(name,args)=>cdqRpcV2553(name,args)});
