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
// L’identifiant et le site restent obligatoires. Seuls les espaces autour
// du nom et la représentation Unicode des accents peuvent varier.
export function sameCreationName(a,b){
  return typeof a==='string'&&typeof b==='string'&&a.trim()!==''&&a.trim().normalize('NFC')===b.trim().normalize('NFC');
}
export async function loadCreationContact({clientId,owner,guard,readCard,readContext}) {
  guard();let contact,blankName='';
  try {
    const card=await readCard(clientId);guard();contact=selectedSite(card,clientId);
    // Seule la fiche vierge du moteur accepte l'adresse One. Une fiche
    // explicitement sélectionnée ou révisée reste prioritaire, même partielle.
    if(contact.revision===0&&contact.siteId==='principal'&&card.sites.length===1&&
       typeof card.clientName==='string'&&card.clientName.trim()&&
       ['adresse','complement','ville','province','codePostal','pays','telephone','verification'].every(k=>!card.sites[0][k]))
      blankName=card.clientName;
  }catch(error){guard();if(!missingRpc(error))throw error;}
  // A reviewed but empty/partial site is authoritative. Never complete its
  // missing lines from another revision, another site, or a historical PDF.
  if(!contact || contact.revision===0&&!contact.verified){
    const old=await readContext(clientId);guard();
    if(!old || old.ok===false || (old.clientId!=null && String(old.clientId)!==clientId))throw Error('Contexte de création non confirmé.');
    const verified=!old.cdqContactNeedsReviewV2866 && !!(old.cdqContactReference||old.cdqContactRevisionV2866);
    // Une référence historique sans choix d'utilisateur peut être remplacée
    // par l'adresse de service confirmée. Jamais une fiche ou un site explicite.
    const missing=old.cdqContactNeedsReviewV2866===true&&!old.cdqContactReference&&!keys.some(k=>old[k]);
    if(!sameCreationName(old.client_nom,blankName)||old.cdqContactLookupV2866!==true||old.cdqContactRevisionV2866||
       old.cdqContactSiteV2866||(!missing&&!verified))blankName='';
    contact={values:verified?Object.fromEntries(keys.map(k=>[k,text(old[k])])):empty(),verified,
      revision:Number.isSafeInteger(old.cdqContactRevisionV2866)?old.cdqContactRevisionV2866:0,siteId:''};
  }
  guard();return {...contact,...(blankName?{serviceSiteName:blankName}:{}),clientId,owner,readAt:Date.now(),schema:'creation-site-1'};
}
export function cachedCreationContact(raw,owner,clientId,now=Date.now()) {
  if(raw?.schema!=='creation-site-1'||raw.owner!==owner||raw.clientId!==clientId||raw.verified!==true||!Number.isFinite(raw.readAt)||raw.readAt>now||now-raw.readAt>=12*3600e3)return {};
  try{return Object.fromEntries(keys.map(k=>[k,text(raw.values[k])]));}catch{return {};}
}

// Ne séparer que les adresses canadiennes dont la rue, la municipalité,
// la province et, s’il est fourni, le code postal sont explicites.
const provinces=new Map([
  ['AB','Alberta'],['BC','Colombie-Britannique','British Columbia'],['MB','Manitoba'],
  ['NB','Nouveau-Brunswick','New Brunswick'],['NL','Terre-Neuve-et-Labrador','Newfoundland and Labrador'],
  ['NS','Nouvelle-Écosse','Nova Scotia'],['NT','Territoires du Nord-Ouest','Northwest Territories'],
  ['NU','Nunavut'],['ON','Ontario'],['PE','Île-du-Prince-Édouard','Prince Edward Island'],
  ['QC','Québec'],['SK','Saskatchewan'],['YT','Yukon']
].flatMap(([code,...names])=>[code,...names].map(name=>[provinceKey(name),code])))
function provinceKey(s){
  return s.normalize('NFD').replace(/[\u0300-\u036f.\s-]/g,'').toUpperCase()
}
export function serviceAddressFields(address){
  const full=text(address),raw={...empty(),client_adresse:full}
  const parts=full.replace(/,\s*Canada$/iu,'').split(',').map(v=>v.trim())
  if(/^\d+(?:[ -]?[a-z])?$/i.test(parts[0])&&parts.length>=3)parts.splice(0,2,parts[0]+', '+parts[1])
  // Une unité explicitement nommée fait partie de la ligne de rue.
  if(parts.length>=3&&/^(?:(?:local|suite|bureau|porte|unité|kiosque)\s+|parc industriel nº\s+)[a-z0-9-]+$/iu.test(parts[1]))
    parts.splice(0,2,parts[0]+', '+parts[1])
  // La province entre parenthèses reste explicite même sans code postal.
  const parenthesized=parts.length===2&&parts[1].match(/^(.+?)\s+\(([^()]+)\)$/);
  if(parenthesized)parts.splice(1,1,parenthesized[1],parenthesized[2]);
  if(parts.length===3)parts[2]=parts[2].replace(/^\(([^()]+)\)$/,'$1');
  if(parts.length===3&&parts.every(Boolean)&&/^\d/.test(parts[0])&&provinces.has(provinceKey(parts[2])))
    return {...raw,client_adresse:parts[0],client_ville:parts[1],client_province:provinces.get(provinceKey(parts[2]))}
  // « Ville (QC) J2T 3Y6 » et « Ville QC, J2T 3Y6 » sont également explicites.
  const city=parts[1]?.match(/^(.+?)\s+(\([^)]+\)|[a-z]{2})(\s+[a-z]\d[a-z]\s*\d[a-z]\d)?$/i)
  if(city&&((parts.length===2&&city[3])||(parts.length===3&&!city[3]&&/^[a-z]\d[a-z]\s*\d[a-z]\d$/i.test(parts[2]))))
    parts.splice(1,1,city[1],city[2]+(city[3]||''))
  if(parts.length<3||parts.length>4||parts.some(v=>!v))return raw
  const tail=parts.slice(2).join(' ').match(/^(.+?)\s+([ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z])\s*(\d[ABCEGHJ-NPRSTV-Z]\d)$/i)
  const province=tail&&provinces.get(provinceKey(tail[1].replace(/^\((.*)\)$/,'$1')))
  if(!province)return raw
  return {...raw,client_adresse:parts[0],client_ville:parts[1],client_province:province,
    client_code_postal:(tail[2]+' '+tail[3]).toUpperCase()}
}
