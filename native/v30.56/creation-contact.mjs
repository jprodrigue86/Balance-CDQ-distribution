// The key is the selected Drive folder ID, never the label (which may be digits).
const keys = ['client_adresse','client_ville','client_province','client_code_postal','client_telephone'];
function text(value) {
  if(value == null) return '';
  if(typeof value !== 'string' || value.length > 1000) throw Error('Coordonnée de site invalide.');
  return value.trim();
}
const missingRpc = error => /cdqLireCoordonneesClientV2866/i.test(String(error?.message)) && /introuvable|not found|is not a function/i.test(error.message);
const empty = () => Object.fromEntries(keys.map(k=>[k,'']));

export function selectedSite(card,clientId) {
  if(card?.ok!==true || card.clientId!==clientId || !Number.isSafeInteger(card.revision) || card.revision<0 || !Array.isArray(card.sites))
    throw Error('Lecture des coordonnées non confirmée pour ce dossier.');
  const sites=card.sites.filter(s=>s && s.id===card.selectedSiteId);
  if(typeof card.selectedSiteId!=='string'||!card.selectedSiteId||sites.length!==1)throw Error('Site client ambigu ou absent.');
  const site=sites[0], verified=site.verification==='verifiee';
  const values=empty();
  if(verified){
    values.client_adresse=[text(site.adresse),text(site.complement)].filter(Boolean).join(', ');
    for(const [k,f] of [['client_ville','ville'],['client_province','province'],['client_code_postal','codePostal'],['client_telephone','telephone']]) values[k]=text(site[f]);
  }
  return {values,siteId:site.id,revision:card.revision,verified};
}
export async function loadCreationContact({clientId,owner,guard,readCard,readContext}) {
  guard();let contact;
  try {const card=await readCard(clientId);guard();contact=selectedSite(card,clientId);}
  catch(error){guard();if(!missingRpc(error))throw error;}
  // A reviewed but empty/partial site is authoritative. Never complete its
  // missing lines from another revision, another site, or a historical PDF.
  if(!contact || contact.revision===0&&!contact.verified){
    const old=await readContext(clientId);guard();
    if(!old || old.ok===false || (old.clientId!=null && String(old.clientId)!==clientId))throw Error('Contexte de création non confirmé.');
    const verified=!old.cdqContactNeedsReviewV2866 && !!(old.cdqContactReference||old.cdqContactRevisionV2866);
    contact={values:verified?Object.fromEntries(keys.map(k=>[k,text(old[k])])):empty(),verified,
      revision:Number.isSafeInteger(old.cdqContactRevisionV2866)?old.cdqContactRevisionV2866:0,siteId:''};
  }
  guard();return {...contact,clientId,owner,readAt:Date.now(),schema:'creation-site-1'};
}
export function cachedCreationContact(raw,owner,clientId,now=Date.now()) {
  if(raw?.schema!=='creation-site-1'||raw.owner!==owner||raw.clientId!==clientId||raw.verified!==true||!Number.isFinite(raw.readAt)||raw.readAt>now||now-raw.readAt>=12*3600e3)return {};
  try{return Object.fromEntries(keys.map(k=>[k,text(raw.values[k])]));}catch{return {};}
}
