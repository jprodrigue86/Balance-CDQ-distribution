import './delivery-visits-v2866.mjs';
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o||{},k);
export function validActions(a){return !!a&&typeof a==='object'&&!Array.isArray(a)&&Object.keys(a).length===2&&typeof a.publish==='boolean'&&typeof a.email==='boolean'&&(a.publish||a.email);}
export function assertTicket(ticket,selected,visit){
 const actions=ticket?.plan?.actionsV2866;
 if(ticket?.capabilities?.actionsProtocol!==2866||!validActions(actions)||!validActions(selected)||actions.publish!==selected.publish||actions.email!==selected.email)
  throw Object.assign(Error('Les actions choisies ne sont pas confirmées par le serveur. Aucun traitement lancé.'),{code:'DELIVERY_ACTIONS_UNCONFIRMED'});
 if(selected.publish&&(ticket.capabilities.visitProtocol!==2866||!visit||!ticket.plan.visitV2866||Object.keys(ticket.plan.visitV2866).length!==5||!['mode','visitId','date','expectedHeadId','expectedHeadRevision'].every(k=>ticket.plan.visitV2866[k]===visit[k]))||!selected.publish&&Object.prototype.hasOwnProperty.call(ticket.plan,'visitV2866'))throw Object.assign(Error('La visite choisie n’est pas confirmée par le serveur.'),{code:'VISIT_UNCONFIRMED'});
}
export function complete(result){
 if(!result||result.status!=='complete'||result.deliveryStatus==='rejected'||result.errorCode==='MAIL_DELIVERY_REJECTED')return false;
 if(!own(result,'actionsV2866'))return result.mailSent===true&&result.portalDone===true;
 const actions=result.actionsV2866;
 return result.actionsProtocol===2866&&validActions(actions)&&result.archiveDone===true&&(!actions.email||result.mailSent===true)&&(!actions.publish||result.portalDone===true&&result.visitDone===true&&typeof result.visitId==='string'&&result.visitId.length>=8);
}
export function installDeliveryActions(doc=document){
 const publish=doc.getElementById('cdqPublishV2866'),email=doc.getElementById('cdqEmailV2866'),modal=doc.getElementById('modalOverlay');
 if(!publish||!email||!modal)throw Error('Les options de livraison ne sont pas disponibles.');
 const button=modal.querySelector('.confirm-button');
 const bris=null;
 function read(){const a={publish:publish.checked===true,email:email.checked===true};if(!validActions(a))throw Error('Choisissez publier, envoyer par courriel, ou les deux.');return a;}
function render() {
  const publication = publish.checked === true;
  const mail = email.checked === true;
  const visits = doc.defaultView?.cdqDeliveryVisitsV2866;
  visits?.show(publication);
  button.disabled = (!publication && !mail) || (publication && !visits?.ready);
  button.textContent = publication
    ? (mail ? 'Convertir, publier et envoyer' : 'Convertir et publier')
    : (mail ? 'Convertir et envoyer' : 'Convertir');
  for (const id of ['emailDestinataire', 'messageEmail']) {
    const field = doc.getElementById(id);
    field.disabled = !mail;
    field.closest('.modal-section').hidden = !mail;
  }
  const format = doc.getElementById('sendModeHelp');
  format.textContent = mail
    ? 'Les PDF seront archivés et joints au courriel dans un ZIP de 18 Mio maximum.'
    : (publication ? 'Une copie PDF non modifiable de chaque rapport sera archivée et publiée.' : 'Sélectionnez au moins une action.');
  bris?.update();
 }

 function reset(){bris?.reset();publish.checked=true;email.checked=false;render();}
 publish.addEventListener('change',render);email.addEventListener('change',render);
 reset();return {read,render,reset,assertTicket,complete,validActions,bris};
}
if(typeof window!=='undefined'&&typeof document!=='undefined'&&document.getElementById('cdqPublishV2866'))window.cdqDeliveryActionsV2866=installDeliveryActions();
