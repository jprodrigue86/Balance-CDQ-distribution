// CDQ Drive présente aussi les XLSX sous le type « Google Sheets ».
// Un identifiant métier, un nom ou un type MIME n'est pas une URL Google.
function portalTarget({id,cdqNode}) {
  const node = cdqNode || id;
  const url = window.CDQStorage.url('f',node);
  return {node,url};
}
export function sheetWebUrl(data) { return portalTarget(data).url; }
export function openSheet(data) {
  // open() sans UUID ouvrirait la racine du portail au lieu du document.
  const {node} = portalTarget(data);
  return window.CDQStorage.open('f',node);
}

const xlsx = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
export function workbookLabel(file) {
  if (file.kind === 'folder') return '';
  const name = String(file.nom || file.name || '').trim();
  const mime = String(file.cdqMime || file.mimeType || file.type || '').toLowerCase();
  if (/\.xlsm$/i.test(name)) return 'XLSM · lire une copie locale ou ouvrir CDQ Drive';
  if (/\.xlsx$/i.test(name) || mime === xlsx) return 'XLSX · copie modifiable dans un tableur';
  if (/\.gsheet$/i.test(name)) return 'Raccourci Google Sheets · fichier XLSX requis pour la lecture locale';
  if (mime === 'application/vnd.google-apps.spreadsheet' || file.type === 'GOOGLE_SHEETS')
    return 'Feuille CDQ · aperçu des valeurs';
  return '';
}

// Le chargement du dossier remplace les objets du cache. Une même ligne
// confirmée en ligne reste consultable, sans suivre une autre version.
export function sameWorkbook(file,next) {
  if (file===next) return true;
  if (!next || !file?.id || !file.cdqNode || !workbookLabel(file)) return false;
  return ['id','cdqNode','inClientTree','canRead','kind','nom','name','mimeType','cdqMime','type',
    'version','modifiedTime','dateModification','headRevisionId','sha256Checksum','size']
    .every(key=>file[key]===next[key]);
}

function element(parent,tag,text,kind) {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  if (kind) el.className = 'cdq-offline-sheet-'+kind+'-v2863';
  parent.append(el);
  return el;
}
function button(parent,text,action) {
  const el = element(parent,'button',text);
  el.type = 'button';
  el.onclick = action;
  return el;
}

// Ouvrir le document choisi à chaque fois. Aucun cache par nom de fichier,
// aucun envoi et aucune tentative de reconstruire un classeur avec les
// seules valeurs d'un instantané en lecture seule.
export function openLocalWorkbook({current,initialFile,allowChanges=true,onClose,versionGuide}) {
  if (typeof current !== 'function' || !current()) return false;
  const session = window.cdqAppSessionV2661?.id;
  const grant = () => window.cdqDriveEntryV2632?.offlineGrantV3025?.();
  const access = grant();
  if (typeof window.cdqDriveEntryV2632?.offlineGrantV3025==='function' && !access) return false;
  const id = 'cdq-local-workbook-3070';
  if (document.getElementById(id)) return false;
  const dialog = element(document.body,'dialog',null,'overlay');
  dialog.id = id;
  dialog.setAttribute('aria-label','Consulter une copie XLSX');
  Object.assign(dialog.style,{width:'100%',height:'100%',maxWidth:'100%',maxHeight:'100%',border:'0',margin:'0'});
  const box = element(dialog,'section',null,'panel');
  const heading = element(box,'header',null,'header');
  const title = element(heading,'div','Copie XLSX sur cet appareil','title');
  let pending = ()=>false, matches = ()=>false, removed;
  const discard = ()=>!pending() || window.confirm('Copie non vérifiée. Quitter et perdre les modifications qui ne sont pas enregistrées ?');
  const close = button(heading,'Fermer',()=>{if(discard())dismiss();});
  close.dataset.cancel = '';
  // Un seul défilement pour les commandes, distinct de celui de la feuille.
  // Replier ne reconstruit ni les cellules ni les contrôles d’enregistrement.
  const tools = element(box,'div');
  tools.id=id+'-tools';
  tools.setAttribute('role','region');
  tools.setAttribute('aria-label','Outils du classeur');
  Object.assign(box.style,{fontFamily:'system-ui, sans-serif',fontSize:'14px'});
  Object.assign(title.style,{minWidth:'0',whiteSpace:'nowrap',flex:'1'});
  Object.assign(tools.style,{maxHeight:'64%',overflow:'auto',flexShrink:'0',overscrollBehavior:'contain'});
  const toggle=button(heading,'Masquer les outils',()=>expand(tools.hidden));
  heading.insertBefore(toggle,close);
  toggle.setAttribute('aria-controls',tools.id);
  toggle.hidden=true;
  function expand(open){
    tools.hidden=!open;
    toggle.textContent=open?'Masquer les outils':'Afficher les outils';
    toggle.setAttribute('aria-expanded',String(open));
  }
  const action = element(tools,'div');
  action.className = 'cdq-sheet-actions-3065';
  const pick = element(action,'input');
  pick.type = 'file';
  pick.accept = '.xlsx,'+xlsx;
  pick.hidden = true;
  const choose = button(action,'Choisir une copie XLSX',()=>{if (valid()) pick.click();});
  const message = element(tools,'p','Après modification dans le tableur, enregistre le fichier .xlsx puis sélectionne-le ici. Cette copie ne se synchronise pas avec CDQ Drive.','notice');
  message.setAttribute('role','status');
  const editor = element(tools,'div');
  editor.style.marginTop='5px';
  const tabs = element(box,'nav',null,'tabs');
  tabs.setAttribute('aria-label','Feuilles visibles');
  const area = element(box,'div',null,'content');
  const pages = element(box,'div',null,'pages');
  Object.assign(pages.style,{gap:'4px',overflowX:'auto',flexShrink:'0'});
  const events = new AbortController();
  let generation = 0, selection = 0, selected = '', start = 0;
  const timer = setInterval(valid,1000);
  function dismiss() {
    if (events.signal.aborted) return;
    generation++;
    clearInterval(timer);
    events.abort();
    if (dialog.open) dialog.close();
    dialog.replaceChildren();
    dialog.remove();
    onClose?.();
  }
  function valid() {
    try {
      if (dialog.open && dialog.isConnected && session===window.cdqAppSessionV2661?.id &&
          grant()===access && current()) return true;
    } catch {}
    dismiss();
    return false;
  }
  window.addEventListener('beforeunload',event=>{
    if (!valid() || !pending()) return;
    event.preventDefault();
    event.returnValue=true;
  },{signal:events.signal});
  dialog.addEventListener('close',dismiss);
  dialog.addEventListener('cancel',event=>{event.preventDefault();if(discard())dismiss();});
  for (const name of ['pagehide','cdq:drive-cleared-v2632'])
    window.addEventListener(name,dismiss,{signal:events.signal});
  for (const name of ['focus','pageshow','cdq:access-state-v2527','cdq:drive-ready-v2632'])
    window.addEventListener(name,valid,{signal:events.signal});
  document.addEventListener('visibilitychange',valid,{signal:events.signal});
  let shelf=null,listVersion=0;
  const saved=document.createElement('details');
  const summary=element(saved,'summary','Mes copies sur cet appareil');
  const savedList=element(saved,'div');
  savedList.className='cdq-sheet-actions-3065';
  Object.assign(saved.style,{padding:'5px 0'});
  const redraw=async()=>{
    const version=++listVersion;
    if(!shelf||!valid())return;
    const fresh=()=>version===listVersion&&valid();
    try{
      const rows=await shelf.list();
      if(!fresh())return;
      savedList.replaceChildren();
      summary.textContent='Mes copies sur cet appareil ('+rows.length+')';
      if(!rows.length)element(savedList,'small','Aucune copie enregistrée dans CDQ sur cet appareil.');
      for(const row of rows) {
        const item=element(savedList,'div');
        item.style.cssText='width:100%;display:flex;gap:6px;flex-wrap:wrap;overflow-wrap:anywhere';
        const date=new Date(row.created).toLocaleString('fr-CA',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',fractionalSecondDigits:3});
        element(item,'small',date).style.width='100%';
        button(item,row.name,async()=>{
          if(!fresh())return;
          try{
            const file=await shelf.file(row);
            if(fresh()){saved.open=false;await showFile(file,true);}
          }catch{if(fresh())message.textContent='Cette copie ne peut pas être relue.';}
        });
        button(item,'Supprimer',async()=>{
          if(!fresh()||!window.confirm('Supprimer la copie « '+row.name+' » du '+date+' dans CDQ sur cet appareil ? Le fichier d’origine reste intact.'))return;
          try{await shelf.remove(row.id);if(valid())removed?.(row.id);if(fresh())await redraw();}
          catch{if(fresh())message.textContent='Suppression non confirmée. Rouvre la liste des copies.';}
        });
      }
    }catch{if(fresh())message.textContent='La liste des copies locales est indisponible.';}
  };
  saved.ontoggle=()=>{if(saved.open)redraw();};
  async function showFile(file,fromShelf=false){
    if (!file || !valid()) return;
    // Une sélection annulée, illisible ou dépassée ne doit jamais remplacer
    // la grille en cours ni abandonner les changements du technicien.
    const attempt = ++selection;
    const latest = () => attempt===selection && valid();
    const filename = file.name;
    if (!/\.xlsx$/i.test(filename)) {
      message.textContent = 'Sélectionne un fichier .xlsx. Un raccourci Google Sheets ne contient pas les données du classeur.';
      return;
    }
    if (file.size>16*1024*1024) {
      message.textContent = 'Cette copie dépasse 16 Mo. Ouvre le fichier dans son tableur.';
      return;
    }
    const previous = message.textContent;
    message.textContent = 'Lecture de la copie…';
    try {
      const {readWorkbook,layout3088,renderGrid3088} = await import('./xlsx-reader-v3070.mjs');
      if (!latest()) return;
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (!latest()) return;
      const workbook = await readWorkbook(bytes);
      if (!latest()) return;
      // La grille de l’onglet visible a toujours la priorité sur les autres
      // feuilles, y compris après le douzième onglet.
      const sheets = workbook.sheets.filter(s=>!s.hidden);
      const active = (title.textContent===filename && sheets.find(s=>s.title===selected)) || sheets[0];
      const loadLayout=async sheet=>{
        const layout=await layout3088(bytes,sheet).catch(()=>null);
        if(!layout||layout.width.length*layout.height.length>26000)return null;
        // Conserver la vue des formules pour les petites listes sans présentation.
        // Un rapport avec peu de valeurs peut aussi porter un logo et des champs.
        if(!initialFile&&!layout.images.length&&!layout.spans.size&&!layout.formats.size&&layout.gridLines&&
          sheet.rows.length<=5&&(layout.compact||sheet.rows.every(r=>r.cells.every(c=>c.column<=3))))return null;
        return layout;
      };
      let renderedSheet=active,layout=await loadLayout(active);
      if(!latest())return;
      // Garder la feuille voisine en mémoire si elle tient dans le même
      // budget. Le passage entre les onglets d’un petit classeur reste
      // immédiat même pendant la saisie et le défilement.
      const cost=view=>view?view.width.length*view.height.length:0;
      let neighbor;
      if(sheets.length===2 && cost(layout)<26000){
        const sheet=sheets.find(s=>s!==active);
        const view=await loadLayout(sheet);
        if(!latest())return;
        if(cost(view)+cost(layout)<=26000)neighbor={sheet,view};
      }
      let grid=true,zoom=0;
      const verified = matches(bytes);
      if (!verified && !discard()) {
        message.textContent = previous;
        return;
      }
      if (!latest()) return;
      pending = matches = ()=>false;
      removed=undefined;
      const ticket = ++generation;
      const live = () => generation===ticket && valid();
      if (title.textContent!==filename) {selected = ''; start = 0;}
      title.textContent = title.title = filename;
      tools.style.maxHeight='32%';
      toggle.hidden=false;
      expand(true);
      tools.scrollTop=0;
      choose.textContent = 'Rouvrir une copie XLSX';
      editor.replaceChildren();
      tabs.replaceChildren();
      pages.replaceChildren();
      area.replaceChildren();
      const perPage = 80;
      let decorate,previousGrid;
      const positions=new Map();
      const display = draw=>{
        if(!live())return;
        decorate=draw;
        show(renderedSheet);
        tools.scrollTop=editor.getBoundingClientRect().top-tools.getBoundingClientRect().top+tools.scrollTop;
      };
      const protect = (check,compare=()=>false,onRemoved)=>{if(live()){pending=check;matches=compare;removed=onRemoved;}};
      function show(sheet) {
        if (!live()) return;
        if(previousGrid)positions.set(previousGrid,[area.scrollLeft,area.scrollTop]);
        previousGrid=null;
        if (selected!==sheet.title) start = 0;
        selected = sheet.title;
        const cells = sheet.rows.flatMap(row=>row.cells);
        const total = cells.length;
        start = Math.min(start, Math.max(0,Math.ceil(total/perPage)-1)*perPage);
        for (const tab of tabs.children) tab.setAttribute('aria-selected',String(tab.textContent===selected));
        area.replaceChildren();
        area.scrollTop = area.scrollLeft = 0;
        pages.replaceChildren();
        if (!total&&!layout) {element(area,'p','Cette feuille est vide.');return;}
        if(layout){
          button(pages,grid?'Détails et formules':'Voir la grille',()=>{grid=!grid;show(sheet);});
          if(grid){
            const fit=Math.max(0.4,Math.min(1,(area.clientWidth-5)/(42+layout.width.reduce((a,b)=>a+b,0))));
            const root=renderGrid3088(area,layout,sheet,decorate,zoom||fit);
            previousGrid=sheet;
            if(positions.has(sheet))area.scrollTo(...positions.get(sheet));
            const setZoom=z=>{zoom=Math.max(.35,Math.min(2,z));root.style.zoom=String(zoom);value.textContent=Math.round(zoom*100)+' %';};
            const minus=button(pages,'−',()=>setZoom((zoom||fit)-.1));
            minus.setAttribute('aria-label','Réduire');
            const value=button(pages,Math.round((zoom||fit)*100)+' %',()=>setZoom(fit));
            value.title='Adapter à la largeur';
            button(pages,'+',()=>setZoom((zoom||fit)+.1)).setAttribute('aria-label','Agrandir');
            return;
          }
        }
        if(!total){element(area,'p','Aucune valeur enregistrée.');return;}
        const visible = cells.slice(start,start+perPage);
        // Les adresses sont explicites, même si des lignes ou colonnes
        // intermédiaires sont vides. Pas de matrice géante pour A1 et XFD1.
        const table = element(area,'table',null,'table');
        const head = element(element(table,'thead'),'tr');
        for (const text of ['Cellule','Valeur enregistrée','Formule']) element(head,'th',text).scope='col';
        const body = element(table,'tbody');
        for (const c of visible) {
          const tr = element(body,'tr');
          element(tr,'th',c.address+(c.hiddenRow?' · ligne masquée':'')).scope='row';
          const value = element(tr,'td',c.hasFormula&&!c.cached?'À recalculer':c.value);
          decorate?.(value,sheet,c);
          element(tr,'td',c.hasFormula?(c.formula?'='+c.formula:'Formule partagée ou matricielle'):'');
        }
        button(pages,'Précédent',()=>{start-=perPage;show(sheet);}).disabled=start===0;
        element(pages,'span',(1+start/perPage)+' / '+Math.ceil(total/perPage));
        button(pages,'Suivant',()=>{start+=perPage;show(sheet);}).disabled=start+perPage>=total;
      }
      // Pendant une lecture, garder la saisie visible. En cas de clics
      // rapides, honorer le dernier onglet sans lancer de lectures parallèles.
      let loading=false,requested;
      async function activate(sheet){
        requested=sheet;
        if(loading)return;
        loading=true;
        tabs.setAttribute('aria-busy','true');
        try{
          while(requested&&live()){
            const next=requested;
            requested=null;
            const view=next===renderedSheet?layout:next===neighbor?.sheet?neighbor.view:await loadLayout(next);
            if(!live()||requested)continue;
            if(next!==renderedSheet)
              neighbor=cost(view)+cost(layout)<=26000?{sheet:renderedSheet,view:layout}:null;
            layout=view;
            renderedSheet=next;
            show(next);
          }
        }finally{
          loading=false;
          if(live())tabs.removeAttribute('aria-busy');
        }
      }
      tabs.removeAttribute('aria-busy');
      for (const sheet of sheets) button(tabs,sheet.title,()=>activate(sheet));
      show(active);
      message.textContent = (verified?'Copie téléchargée vérifiée. ':'')+'Copie locale · résultats enregistrés, sans recalcul. Aucun envoi à CDQ Drive.'+
        (workbook.sheets.length!==sheets.length?' Les onglets masqués ne sont pas affichés.':'');
      if(initialFile===file&&versionGuide)versionGuide(editor);
      if(!allowChanges){message.textContent='Original en lecture seule. Les formules affichent leur dernier résultat enregistré.';return;}
      const container = element(editor,'div');
      try {
        const attach = window.cdqWorkbookCopy3070 || (await import('./xlsx-copy-v3070.mjs')).attachCopy;
        let external;
        if(access?.email&&access.canWrite&&!access.provisionalV3042){
          const {offerFile}=await import('./xlsx-device-v3072.mjs');
          if(live()&&shelf){
            const row=element(container,'div');
            row.className='cdq-sheet-actions-3065';
            let activeFile,detached;
            external=(copy=file)=>{
              if(!live()||copy===activeFile)return;
              activeFile=copy;
              row.replaceChildren();
              if(!copy)return;
              // Le fichier choisi peut rester lié au disque et son type MIME
              // peut manquer. Ne remettre que les octets vérifiés à la lecture.
              if(copy===file&&!detached&&(fromShelf||typeof navigator.share==='function'&&typeof navigator.canShare==='function')){
                const name=filename.replace(/(?:-copie)?\.xlsx$/i,'-copie.xlsx');
                detached=new File([bytes],name,{type:xlsx});
              }
              offerFile(row,copy===file?detached:copy,()=>live()&&activeFile===copy,fromShelf&&copy===file);
            };
            external();
          }
        }
        if (live()) await attach({bytes,filename,workbook,current:live,container,display,protect,shelf,redraw,external});
      } catch {
        if (live()) container.textContent='Modification indisponible. La copie reste consultable.';
      }
    } catch (error) {
      if (!latest()) return;
      message.textContent = error.code==='XLSX_LIMIT'?'Copie trop grande pour ce lecteur. Ouvre-la dans le tableur.':
        error.code==='XLSX_MACRO'?'Classeur avec macros non pris en charge.':
        'Lecture impossible. Vérifie que le fichier .xlsx est complet, non chiffré et enregistré par le tableur.';
    }
  }
  pick.onchange=()=>{
    const file=pick.files?.[0];
    pick.value='';
    return showFile(file);
  };
  try {dialog.showModal();choose.focus();} catch(error) {dismiss();throw error;}
  if(access?.email&&access.canWrite&&!access.provisionalV3042) {
    import('./xlsx-device-v3072.mjs').then(({localCopies})=>{
      if(!valid())return;
      shelf=localCopies(access,valid);
      if(shelf){action.after(saved);redraw();}
    }).catch(()=>{if(valid())message.textContent='Les copies dans CDQ sont indisponibles. La lecture reste possible.';})
      .finally(()=>{if(initialFile&&valid())void showFile(initialFile);});
  }else if(initialFile)void showFile(initialFile);
  return true;
}
