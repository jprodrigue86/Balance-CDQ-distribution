// New reports are classified before a durable local creation identity is made.
// Existing reports and explicit file moves retain their stored destinations.
const REPORT_FAMILIES = new Set(['plancher','table','cuve3','cuve4','chariot','convoyeur','multitete','tremie3','tremie4','train','suspendue','trackscale','camion','precision','examen-2-10','examen-3-10','examen-3-13','examen-4-10','examen-7-10','examen-9-10','examen-9-20','examen-9-30','silo-3','silo-4','silo-5','silo-6','silo-7','silo-8']);
const ROOT_NAMES = Object.freeze({report:'Rapports d’étalonnages',weights:'Certificats de poids étalons'});
const clean = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’'_]/g,' ').trim().toLowerCase().replace(/\s+/g,' ');
const failure = (message, code='CREATION_DESTINATION_UNCONFIRMED') => Object.assign(Error(message),{code});
const id = value => String(value || '');

export function creationKindV2978(family) {
  if (family === 'poids') return 'weights';
  if (REPORT_FAMILIES.has(family)) return 'report';
  throw failure('Type de rapport inconnu.','CREATION_TYPE_UNKNOWN');
}

export function isCreationRootV2978(folder, kind) {
  const name=clean(folder?.nom || folder?.name);
  if(kind==='weights')return /^(?:certificats?|certficats?) (?:de )?poids? etalons?$/.test(name);
  if(kind==='report')return /^rapports? d etalonnages?$/.test(name);
  return false;
}

export function completeCreationFolderV2978(folder, expectedId, {files=false}={}) {
  return !!folder && id(folder.id)===id(expectedId) && Array.isArray(folder.dossiers) &&
    (!files || Array.isArray(folder.fichiers)) && folder.charge!==false && folder.complete!==false &&
    !folder.partial && !folder.incomplete && !folder.tronque && !folder.truncated && !folder.nextPageToken;
}

export function creationRootV2978(root, clientId, kind) {
  if(!clientId || !completeCreationFolderV2978(root,clientId))
    throw failure('La liste des dossiers du client n’a pas été confirmée.');
  const matches=root.dossiers.filter(folder=>isCreationRootV2978(folder,kind));
  if(matches.length>1)throw failure('Plusieurs dossiers de cette catégorie existent pour ce client. Vérifiez leur classement dans Drive.','CREATION_ROOT_AMBIGUOUS');
  const folder=matches[0];
  if(!folder)return null;
  if(!folder.id || id(folder.id)===id(clientId) ||
      (folder.parents && (!Array.isArray(folder.parents)||folder.parents.length!==1||id(folder.parents[0])!==id(clientId))) ||
      (folder.mimeType && folder.mimeType!=='application/vnd.google-apps.folder'))
    throw failure('Le dossier attitré n’appartient pas au client sélectionné.');
  return folder;
}

// The cached tree supplies only a candidate path. Online creation verifies
// every edge of this path again against Drive before keeping a subfolder.
export function creationPathV2978(root, clientId, folderId) {
  if(!root || id(root.id)!==id(clientId) || !folderId)return null;
  const found=[];
  let count=0;
  function visit(node,path,seen) {
    if(!node?.id || ++count>10000 || path.length>32 || seen.has(id(node.id)))
      throw failure('Le chemin du dossier est ambigu. Rouvrez le dossier client.');
    const current=id(node.id),next=[...path,node],used=new Set(seen);used.add(current);
    if(current===id(folderId))found.push(next);
    for(const child of node.dossiers||[]){
      visit(child,next,used);
    }
  }
  visit(root,[],new Set());
  if(found.length>1)throw failure('Plusieurs chemins désignent le dossier ouvert. Actualisez le client.');
  const path=found[0];
  if(path)for(let index=1;index<path.length;index++){
    const child=path[index];
    if(child.parents && (!Array.isArray(child.parents)||child.parents.length!==1||id(child.parents[0])!==id(path[index-1].id)))
      throw failure('Le classement du dossier a changé. Actualisez le client.');
  }
  return path||null;
}

export async function resolveCreationDestinationV2978({family,clientId,requestedFolderId,cachedRoot,online,readFolder,ensureFolder,guard=()=>{}}) {
  const kind=creationKindV2978(family);clientId=id(clientId);requestedFolderId=id(requestedFolderId);
  if(!clientId)throw failure('Choisissez d’abord une compagnie.');
  guard();
  const read=async folderId=>{
    guard();const reply=await readFolder(folderId,clientId);guard();
    if(reply?.ok===false || reply?.complete===false || reply?.partial || reply?.incomplete || reply?.truncated || reply?.tronque || reply?.nextPageToken ||
        (reply?.source && !['drive','cdq-drive','cdq-cloudflare'].includes(String(reply.source).toLowerCase())) || !completeCreationFolderV2978(reply?.contenu,folderId,{files:true}))
      throw failure('Drive n’a pas confirmé le classement des dossiers de ce client.');
    return reply.contenu;
  };
  let root=online?await read(clientId):cachedRoot;
  let assigned=creationRootV2978(root,clientId,kind);
  if(!assigned && kind==='weights' && online){
    guard();const made=await ensureFolder(clientId,ROOT_NAMES.weights);guard();
    if(!made?.id || id(made.clientId)!==clientId || id(made.parentId)!==clientId || made.nom!==ROOT_NAMES.weights)
      throw failure('La création du dossier de certificats n’a pas été confirmée.');
    root=await read(clientId);assigned=creationRootV2978(root,clientId,kind);
    if(id(assigned?.id)!==id(made.id))throw failure('Drive n’a pas confirmé le nouveau dossier de certificats.');
  }
  if(!assigned)throw failure(online?'Le dossier attitré est absent. Aucun rapport créé.':'Connectez Drive une première fois pour confirmer le dossier attitré de ce client.','CREATION_ROOT_MISSING');
  const assignedId=id(assigned.id);
  let destination=assigned;
  if(requestedFolderId && requestedFolderId!==clientId && requestedFolderId!==assignedId){
    const path=creationPathV2978(cachedRoot,clientId,requestedFolderId);
    // A sibling category, stale client selection or unproven path uses the
    // assigned root; a same-named folder elsewhere never grants an exception.
    if(path && path.length>2 && id(path[1].id)===assignedId){
      if(online){
        let parentId=assignedId;
        for(const candidate of path.slice(2)){
          const parent=await read(parentId);
          const matches=parent.dossiers.filter(folder=>id(folder.id)===id(candidate.id));
          if(matches.length!==1 || (matches[0].parents && (!Array.isArray(matches[0].parents)||matches[0].parents.length!==1||id(matches[0].parents[0])!==parentId)))
            throw failure('Le sous-dossier ouvert a changé. Rouvrez-le avant de créer ce rapport.','CREATION_SUBFOLDER_CHANGED');
          destination=matches[0];parentId=id(destination.id);
        }
      }else destination=path[path.length-1];
    }
  }
  guard();
  return Object.freeze({id:id(destination.id),name:String(destination.nom||destination.name||ROOT_NAMES[kind]),rootId:assignedId,kind,subfolder:id(destination.id)!==assignedId});
}
