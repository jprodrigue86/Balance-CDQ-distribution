// Journal de demandes, pas une file de téléversement. Ni image ni montant,
// identité, texte de la facture ou jeton n'y sont conservés. Pas de worker.
const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('');
const sha=async s=>hex(await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
const requestIdOk=id=>typeof id==='string'&&/^[-\w]{8,100}$/.test(id);
export async function invoiceFingerprints(owner,input){
  if(typeof owner!=='string'||!owner.trim()||typeof input?.dataUrl!=='string'||!input.dataUrl||!Number.isFinite(input.montant)||!input.date||!input.categorie)throw Error('Facture incomplète.');
  const key=await sha(JSON.stringify(['cdq-recu-1',owner.trim().toLowerCase(),await sha(input.dataUrl)]));
  const intent=await sha(JSON.stringify([key,input.montant,input.date,input.categorie,input.commercant??'',input.description??'']));
  return {key,intent};
}
export function sameInvoiceRequest(previous,key,intent,proposed){
  if(!requestIdOk(proposed))throw Error('Demande de facture invalide.');
  if(!previous)return {key,intent,requestId:proposed};
  if(previous.key!==key||previous.intent!==intent||!requestIdOk(previous.requestId))throw Error('Cette photo a déjà fait l’objet d’une demande différente. Vérifiez le reçu enregistré avant toute autre opération.');
  return previous;
}
export async function reserveInvoice(...args){
  return (await reserveInvoiceRecord(...args)).requestId;
}
export async function reserveInvoiceRecord(owner,input,proposed,dbFactory=globalThis.indexedDB,guard=()=>{}){
  guard();const {key,intent}=await invoiceFingerprints(owner,input);guard();
  if(!dbFactory)throw Error('Suivi local des factures indisponible. Aucun envoi.');
  return new Promise((resolve,reject)=>{
    const open=dbFactory.open('cdq-invoice-requests-2972',1);let failed=false;
    const fail=e=>{failed=true;reject(e||Error('Suivi local de la facture indisponible.'));};
    open.onupgradeneeded=()=>open.result.createObjectStore('requests',{keyPath:'key'});
    open.onerror=()=>fail(open.error);open.onblocked=()=>fail(Error('Fermez l’autre fenêtre Factures puis réessayez.'));
    open.onsuccess=()=>{
      const db=open.result;if(failed){db.close();return;}
      try{
        // Transaction unique pour les deux onglets. Le serveur (et non cet
        // index) doit rendre le reçu même pour une demande déjà confirmée.
        const tx=db.transaction('requests','readwrite'),store=tx.objectStore('requests'),get=store.get(key);let record,why;
        get.onsuccess=()=>{try{guard();record=sameInvoiceRequest(get.result,key,intent,proposed);if(!get.result)store.add(record);}catch(e){why=e;tx.abort();}};
        tx.oncomplete=()=>{db.close();resolve(Object.freeze(record));};
        tx.onabort=()=>{db.close();fail(why||tx.error);};
      }catch(e){db.close();fail(e);}
    };
  });
}
