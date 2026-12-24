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
 const bris=installBris3013(doc,publish,email,button,render);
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
if(typeof window!=='undefined'&&typeof document!=='undefined'){
  // Lot 1.3 (C-1) : toujours exposer le module. Si les éléments de la
  // modale manquent au chargement, les fonctions pures (complete,
  // validActions, assertTicket) restent utilisables et read() échoue
  // avec le message clair existant au lieu de planter chez l'appelant.
  let installed=null;
  try{installed=installDeliveryActions();}catch{installed=null;}
  window.cdqDeliveryActionsV2866=installed||{read(){throw Error('Les options de livraison ne sont pas disponibles.');},render(){},reset(){},assertTicket,complete,validActions,bris:null};
}

// The signed report plan deliberately keeps its two historical actions.
// The separate list is always re-resolved by the server at submission.
function installBris3013(doc, publish, email, button, render) {
  const byId = id => doc.getElementById(id);
  const enabled = byId('cdqBrisV3013');
  if (!enabled) return null;
  const view = doc.defaultView, list = byId('cdqBrisPieces3013'), info = byId('cdqBrisInfo3013');
  const box = byId('cdqBrisBox3013'), refresh = byId('cdqBrisRefresh3013');
  const recipient = byId('emailDestinataire'), zipLabel = byId('cdqZipLabel3013');
  const review = byId('cdqBrisReview3013'), detail = byId('cdqBrisDetail3013');
  const labels = {
    new:'Nouveau', sent:'Envoi accepté · cocher pour renvoyer', failed:'Échec · cocher pour réessayer',
    pending:'En attente', uncertain:'Reçu à vérifier', missing:'PDF manquant · en attente'
  };
  let qrOnly=false, session=null, samuel='', entries=[], loading=false, problem='', problemDetail='', touched=false;
  const picked = () => enabled.checked ? entries.filter(e => e.input.checked && e.allowed) : [];
  function reset(){
    if(qrOnly)email.disabled=false;
    qrOnly=false;session=null;samuel='';entries=[];loading=false;problem='';problemDetail='';touched=false;
    enabled.disabled=true;enabled.checked=false;enabled.closest('label').hidden=box.hidden=true;
    list.replaceChildren();info.textContent='';detail.textContent='';review.hidden=true;
    zipLabel.textContent='Envoyer le ZIP des rapports par courriel';
  }
  function update(){
    if(!session)return;
    const selected=picked(), reports=publish.checked || email.checked;
    const address=recipient.value.trim().toLowerCase();
    const copies=Array.from(byId('cdqCcList2993')?.querySelectorAll('input')||[]).some(input=>input.value.trim());
    const different=!!address&&(!samuel||address!==samuel.toLowerCase());
    zipLabel.textContent=!samuel||different||copies?'Envoyer le ZIP des rapports aux destinataires indiqués':'Envoyer le ZIP des rapports à Samuel';
    if(qrOnly)zipLabel.textContent='Envoi du ZIP désactivé en mode code QR';
    enabled.disabled=loading||!entries.some(e=>e.allowed);
    for(const e of entries)e.input.disabled=!enabled.checked||!e.allowed;
    refresh.disabled=loading;
    refresh.hidden=!problem;
    if(problem)refresh.textContent='Réessayer';
    info.textContent=loading?'Recherche des bris associés aux rapports…':problem||(!entries.length
      ? 'Aucun bris de sceau associé à cette sélection.'
      : selected.length+' sur '+entries.length+' · Samuel uniquement'+(samuel?' ('+samuel+')':''));
    if(problemDetail&&!loading){const s=doc.createElement('small');s.textContent=' Détail technique : '+problemDetail;info.append(s);}
    const only=!reports&&selected.length;
    if(only){
      button.disabled=false;
      button.textContent=selected.some(e=>e.status==='sent')?'Confirmer le renvoi':'Envoyer les bris à Samuel';
      byId('sendModeHelp').textContent='Seuls les PDF cochés seront envoyés à Samuel.';
    } else if(selected.length){
      button.textContent=publish.checked?'Publier et envoyer':'Convertir et envoyer';
      byId('sendModeHelp').textContent+=' '+(email.checked
        ? different||copies?'Les bris partiront dans un courriel distinct à Samuel.':'Chaque bris sera joint séparément, hors du ZIP.'
        :'Les bris seront envoyés à Samuel après confirmation de la publication.');
    }
    if(loading || (enabled.checked && !selected.length))button.disabled=true;
  }
  function add(item){
    const label=doc.createElement('label'), input=doc.createElement('input');
    const title=doc.createElement('span'), status=doc.createElement('small');
    const allowed=!!samuel&&['new','failed','sent'].includes(item.status);
    input.type='checkbox';input.checked=allowed&&item.status==='new';
    input.addEventListener('change',render);
    title.textContent=item.name;status.textContent=labels[item.status];title.append(status);
    label.append(input,title);list.append(label);
    entries.push({id:item.id,name:item.name,status:item.status,input,allowed});
  }
  function read(){
    if(loading)throw Error('Vérification des bris en cours.');
    if(qrOnly&&email.checked)throw Error('Le mode code QR exclut le ZIP.');
    if(!session||!enabled.checked)return null;
    const selected=picked();
    if(!selected.length)throw Error('Cochez au moins un PDF ou désactivez l’envoi de bris.');
    const repeat=selected.filter(e=>e.status==='sent');
    if(repeat.length&&!view.confirm('Renvoyer volontairement à Samuel les PDF déjà transmis ?\n\n'+repeat.map(e=>e.name).join('\n')))return false;
    return {storage:'cdq-drive',seals:selected.map(e=>e.id).sort(),repeat:repeat.map(e=>e.id).sort()};
  }
  async function open(params){
    const current=()=>session===params&&params.current();
    const first=session!==params;
    session=params;loading=true;problem='';problemDetail='';enabled.disabled=true;enabled.checked=false;
    box.hidden=enabled.closest('label').hidden=false;
    list.replaceChildren();entries=[];review.hidden=true;
    render();
    let timer;
    try{
      const response=await Promise.race([params.preview(),new Promise((_,reject)=>{
        timer=setTimeout(()=>reject(Error('Délai dépassé')),10000);
      })]);
      if(!current())return;
      const {data,history}=response;
      if(data?.ok!==true||!Array.isArray(data.seals)||new Set(data.seals.map(e=>e.id)).size!==data.seals.length||
        data.seals.some(e=>typeof e?.id!=='string'||!e.id||typeof e.name!=='string'||!e.name.trim()||
          !Object.hasOwn(labels,e.status)))throw Error('Sélection de bris invalide.');
      if(data.mode==='qr'){
        qrOnly=true;email.checked=false;email.disabled=true;
      }else if(qrOnly&&data.mode==='zip'){
        qrOnly=false;email.disabled=false;
      }
      samuel=typeof data.samuel==='string'?data.samuel.trim():'';
      if(!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(samuel))samuel='';
      if(samuel)params.defaultEmail(samuel);
      for(const item of data.seals)add(item);
      if(entries.length&&!samuel)problem='L’adresse interne de Samuel est indisponible. Aucun bris ne sera envoyé.';
      enabled.checked=entries.some(e=>e.input.checked);
      if(history){
        const sent=history.page==='confirmed';
        detail.textContent='Demande précédente · Page client '+(sent?'publiée':history.page==='pending'?'à vérifier':'non demandée')+
          ' · ZIP '+(history.zip==='confirmed'?'accepté':history.zip==='pending'?'à vérifier':'non demandé');
        review.hidden=false;
        if(first&&!touched&&sent&&entries.some(e=>history.ids?.includes(e.id)&&e.status!=='sent')){
          publish.checked=false;
          detail.textContent+=' · Pour reprendre les bris, laissez la publication décochée.';
        }
      }
    }catch(error){
      if(!current())return;
      entries=[];list.replaceChildren();samuel='';
      problem='Liste des bris indisponible. Les rapports peuvent être traités seuls.';
      problemDetail=String(error?.code||error?.message||error||'Erreur inconnue');
    }finally{
      clearTimeout(timer);
      if(session===params){loading=false;render();}
    }
  }
  email.addEventListener('change',()=>{touched=true;});
  publish.addEventListener('change',()=>{touched=true;});
  recipient.addEventListener('input',render);
  byId('cdqCcList2993')?.addEventListener('input',render);
  byId('cdqCcList2993')?.addEventListener('click',()=>queueMicrotask(render));
  enabled.addEventListener('change',()=>{
    if(enabled.checked&&!entries.some(e=>e.input.checked))
      for(const item of entries)if(item.allowed&&item.status==='new')item.input.checked=true;
    render();
  });
  refresh.addEventListener('click',()=>{
    if(session?.current()&&!loading)void open(session);
  });
  return {open,reset,update,read,get samuel(){return samuel;}};
}
