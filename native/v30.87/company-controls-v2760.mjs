import {awaitCompanyReceipt} from './company-receipt.mjs';
// Company identities are Drive IDs. Equal names never identify one company.
export function installCompanyControlsV2760({window,document,getOwner,canCreate,canTrash,
  getCompanies,readCreation,rpc,onCreated,onTrashed,onRestored,onError,onMessage,
  storage,holdMs=550}={}){
  const owner=()=>String(getOwner()||'').trim().toLowerCase();
  const cleanId=id=>/^[A-Za-z0-9_-]{10,200}$/.test(String(id||''));
  const selected=new Set(),key='cdq-company-requests-v2760';
  let creation=null,mutation=null,gesture=null,swallow=null,lastTrash=null,generation=0;
  const menu=document.getElementById('companyMenu'),list=document.getElementById('companyList');
  if(!menu||!list)throw Error('La liste des compagnies est introuvable.');
  const store=()=>storage||window.localStorage;
  function readRequests(){
    const raw=store().getItem(key);if(!raw)return [];
    let records;try{records=JSON.parse(raw);}catch{throw Error('Le suivi de création doit être récupéré avant une nouvelle demande.');}
    if(!Array.isArray(records)||records.length>100||records.some(r=>!r||typeof r.owner!=='string'||typeof r.name!=='string'||!/^company-[a-f0-9-]{36}$/.test(r.requestId||'')))throw Error('Le suivi de création est invalide.');
    return records;
  }
  function rememberRequest(account,name){
    const records=readRequests(),previous=records.find(r=>r.owner===account&&r.name===name);
    if(previous)return {...previous,retry:true};
    if(records.length>=100)throw Error('Terminez les créations en attente avant de créer une autre compagnie.');
    const record={owner:account,name,requestId:'company-'+window.crypto.randomUUID()};
    store().setItem(key,JSON.stringify([...records,record]));return record;
  }
  function forgetRequest(record){
    const records=readRequests().filter(r=>r.owner!==record.owner||r.requestId!==record.requestId);
    if(records.length)store().setItem(key,JSON.stringify(records));else store().removeItem(key);
  }
  function creationBusy(busy){
    const input=document.getElementById('createFolderInput'),confirm=document.getElementById('createFolderConfirmButton'),cancel=document.getElementById('createFolderCancelButton');
    if(input)input.disabled=busy;if(confirm){confirm.disabled=busy;confirm.textContent=busy?'Création…':'Créer';}if(cancel)cancel.disabled=busy;
  }
  const progress=document.createElement('p');progress.setAttribute('role','status');progress.setAttribute('aria-live','polite');
  document.getElementById('createFolderConfirmButton')?.parentNode?.before(progress);
  function createCompany(){
    if(creation)return creation.promise;
    const account=owner(),entry=readCreation(),name=String(entry?.name||'').trim();
    if(!entry?.visible||entry.parentId||entry.bulk)return Promise.resolve(null);
    if(!account||!canCreate()){onError(Error('Accès en écriture requis.'));return Promise.resolve(null);}
    if(!name||name.length>200){onError(Error(!name?'Le nom du dossier ne peut pas être vide.':'Le nom du dossier est trop long.'));return Promise.resolve(null);}
    let request;try{request=rememberRequest(account,name);}catch(error){onError(error);return Promise.resolve(null);}
    const flight={account,generation,request,promise:null};creation=flight;creationBusy(true);
    flight.promise=(async()=>{
      try{
        const started=Date.now(),active=()=>creation===flight&&owner()===account&&generation===flight.generation&&canCreate();
        progress.textContent=request.retry?'Reprise de la même demande…':'Création du dossier, de son arborescence et de sa page privée…';
        const timer=window.setInterval(()=>{if(active())progress.textContent='Confirmation du serveur en attente · '+Math.floor((Date.now()-started)/1000)+' s';},1000);
        let result;
        try{result=await awaitCompanyReceipt({rpc,request,active});}finally{window.clearInterval(timer);}
        if(!active())return null;
        if(owner()!==account||generation!==flight.generation||!canCreate())return null;
        if(!result||!cleanId(result.id)||result.requestId!==request.requestId||result.owner!==account||result.trashed===true)throw Error(result?.trashed?'Cette compagnie est dans la corbeille. Restaurez-la au besoin.':'Le serveur n’a pas confirmé cette création. Réessayez la même demande.');
        progress.textContent='';onCreated(result);forgetRequest(request);
        onMessage(result.reused||request.retry?'Compagnie retrouvée et ajoutée à la liste.':'Compagnie créée avec succès.',true);
        return result;
      }catch(error){if(owner()===account&&generation===flight.generation){progress.textContent=(error?.message||'Création non confirmée.')+' Reprenez le même nom pour vérifier la même demande.';onError(error);}return null;}
      finally{if(creation===flight){creation=null;creationBusy(false);}}
    })();return flight.promise;
  }
  const style=document.createElement('style');style.id='cdq-company-controls-v2760-style';
  style.textContent='#companyList.cdq-company-selecting-v2760{box-sizing:border-box!important;padding-bottom:78px!important}#companyList .cdq-company-selected-v2760{background:rgba(68,158,222,.24)!important;outline:2px solid #61b9ef;outline-offset:-2px}.cdq-company-check-v2760{display:none;flex:0 0 25px;font:700 21px/1 sans-serif;color:#74c9ff}.cdq-company-selecting-v2760 .cdq-company-check-v2760{display:inline-block}#cdqCompanySelectionV2760{position:absolute;left:0;right:0;bottom:0;z-index:4;display:flex;align-items:center;gap:10px;min-height:58px;padding:8px 12px;background:#142536;color:#eff7ff;border-top:1px solid #55758e;box-sizing:border-box}#cdqCompanySelectionV2760[hidden]{display:none!important}#cdqCompanySelectionV2760 span{flex:1}#cdqCompanySelectionV2760 button{min-width:44px;min-height:44px;border:1px solid #71899d;border-radius:8px;background:#243f55;color:inherit;font:inherit;touch-action:manipulation}#cdqCompanyTrashV2760{color:#ff97a6!important}#cdqCompanyTrashV2760 svg{width:25px;height:25px;vertical-align:middle}#cdqCompanyRestoreV2760{margin:8px 12px;min-height:44px}';
  // Le crayon renomme un client et le + n'apparaît qu'après désélection.
  // Sur téléphone l'ancien bouton et la ligne du menu étaient tous deux cachés.
  const resetButton=document.getElementById('resetCompanyButton');
  const touchLayout=()=>document.documentElement.classList.contains('cdq-mobile-layout')&&!document.documentElement.classList.contains('cdq-desktop-v2676');
  function releaseCompany(){
    if(creation||mutation||readCreation()?.visible)return false;
    clear();cancelGesture();swallow=null;
    for(const row of document.querySelectorAll('[data-new-report-menu],[data-balance-list-menu]'))row.remove();
    for(const button of document.querySelectorAll('[data-client-report],[data-client-list]'))button.setAttribute('aria-expanded','false');
    window.cdqCompanyChooserV2674?.close?.();
    if(readCreation()?.parentId){
      window.quitterModeSelection?.();
      window.deselectionnerCompagnie();
      // Les deux variables appartiennent au script classique de Selector.
      if(typeof cdqDossierOuvertId!=='undefined')cdqDossierOuvertId=null;
      if(typeof cdqDossierOuvertNom!=='undefined')cdqDossierOuvertNom='';
    }
    return !readCreation()?.parentId;
  }
  if(resetButton){
    resetButton.title='Désélectionner la compagnie';
    resetButton.setAttribute('aria-label',resetButton.title);
    resetButton.onclick=()=>{
      if(releaseCompany())document.getElementById('companyButton')?.focus({preventScroll:true});
    };
    // Utiliser une cible indépendante des dimensions en ligne du crayon.
    resetButton.classList.remove('company-reset-button');
    resetButton.innerHTML='<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
    style.textContent+=`
      #resetCompanyButton{display:none!important}
      html.cdq-mobile-layout:not(.cdq-desktop-v2676) body .company-wrapper:has(#cdqCreateClientV2640[data-company-action="rename"]){
        grid-template-columns:minmax(0,1fr) 44px auto!important;
      }
      html.cdq-mobile-layout:not(.cdq-desktop-v2676) .company-wrapper:has(#cdqCreateClientV2640[data-company-action="rename"]) #resetCompanyButton{
        display:flex!important;align-items:center;justify-content:center;grid-row:1;grid-column:2;
        box-sizing:border-box!important;min-width:44px!important;width:44px!important;flex:0 0 44px!important;
        min-height:44px!important;align-self:stretch;overflow:hidden;cursor:pointer;padding:0!important;margin:0!important;
        color:var(--cdq-ink,#edf4f8);background:var(--cdq-surface,#0e2035);border:1.5px solid var(--cdq-personal-frame,#315b85);border-radius:10px;
      }
      html.cdq-mobile-layout:not(.cdq-desktop-v2676) .company-wrapper #cdqCreateClientV2640[data-company-action="rename"]{grid-column:3!important}
      html.android.cdq-mobile-layout[data-cdq-season=christmas] #resetCompanyButton{
        background-image:url('./assets/themes/home-3003/plus.webp')!important;background-size:100% 100%!important;
        border-color:transparent!important;background-origin:border-box!important;
      }
      #resetCompanyButton:focus-visible{outline:2px solid #69b6ff!important;outline-offset:1px!important}
      #companyList .cdq-company-shortcuts{display:flex;gap:6px;padding:6px;flex-wrap:wrap}
      #companyList .cdq-company-shortcuts button{min-width:0;flex:1 1 130px;min-height:44px;padding:5px;border:1px solid var(--cdq-personal-frame,#315b85);border-radius:8px;font:inherit;font-weight:600;background:#122942;color:white}
      #companyList.cdq-company-selecting-v2760 .cdq-company-shortcuts{display:none}
    `;
  }
  let shortcutContext='';
  function showShortcuts(){
    if(!resetButton||!touchLayout()||menu.style.display!=='block')return;
    const current=String(readCreation()?.parentId||''),account=owner(),write=canCreate();
    const existing=list.querySelector('.cdq-company-shortcuts');
    const context=JSON.stringify([generation,account,current,write]);
    if(existing&&shortcutContext===context)return;
    existing?.remove();
    if(!account||(!current&&!write))return;
    const row=document.createElement('div');row.className='cdq-company-shortcuts';
    shortcutContext=context;
    const add=(label,create)=>{
      const button=document.createElement('button');button.type='button';button.textContent=label;
      button.onclick=()=>{
        if(!button.isConnected||menu.style.display!=='block'||owner()!==account||String(readCreation()?.parentId||'')!==current||create&&!canCreate())return;
        if(!releaseCompany())return;
        if(create&&owner()===account&&canCreate())window.ouvrirCreationDossier();
        else document.getElementById('companyButton')?.focus({preventScroll:true});
      };
      row.append(button);
    };
    if(current)add('Désélectionner',false);
    if(write)add('Nouveau client',true);
    list.prepend(row);
  }
  document.head.append(style);
  const bar=document.createElement('div');bar.id='cdqCompanySelectionV2760';bar.hidden=true;bar.setAttribute('role','toolbar');bar.setAttribute('aria-label','Compagnies sélectionnées');
  const count=document.createElement('span');count.setAttribute('role','status');count.setAttribute('aria-live','polite');
  const trash=document.createElement('button');trash.id='cdqCompanyTrashV2760';trash.type='button';trash.title='Envoyer les compagnies sélectionnées à la corbeille';trash.setAttribute('aria-label',trash.title);
  trash.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8 3h8l1 3h4v2H3V6h4l1-3Zm-3 7h14l-1 11H6L5 10Zm4 1v8h2v-8H9Zm4 0v8h2v-8h-2Z"/></svg>';
  const finish=document.createElement('button');finish.type='button';finish.textContent='Terminer';
  bar.append(count,trash,finish);menu.append(bar);
  const restore=document.createElement('button');restore.id='cdqCompanyRestoreV2760';restore.type='button';restore.textContent='Restaurer';restore.title='Restaurer les compagnies envoyées à la corbeille';restore.hidden=true;bar.insertBefore(restore,finish);
  function rows(){return [...list.querySelectorAll('.cdq-company-row[data-company-id]')];}
  function paint(){
    showShortcuts();
    const active=selected.size>0&&canTrash(),undo=lastTrash?.owner===owner()&&canTrash();list.classList.toggle('cdq-company-selecting-v2760',active||undo);bar.hidden=!active&&!undo;
    count.textContent=active?selected.size+(selected.size===1?' compagnie sélectionnée':' compagnies sélectionnées'):(lastTrash?.ids.length||0)+' compagnie(s) à la corbeille';
    trash.disabled=finish.disabled=!!mutation;trash.hidden=!active;restore.disabled=!!mutation;restore.hidden=active||!undo;finish.textContent=active?'Terminer':'Fermer';
    for(const row of rows()){
      const id=String(row.dataset.companyId||''),checked=selected.has(id);row.tabIndex=0;row.setAttribute('role','option');row.setAttribute('aria-haspopup','menu');row.setAttribute('aria-selected',String(checked));row.classList.toggle('cdq-company-selected-v2760',checked);
      let icon=row.querySelector('.cdq-company-check-v2760');if(!icon){icon=document.createElement('span');icon.className='cdq-company-check-v2760';icon.setAttribute('aria-hidden','true');row.prepend(icon);}icon.textContent=checked?'☑':'☐';
    }
  }
  function clear(){selected.clear();paint();}
  function toggle(id){if(mutation||!canTrash()||!cleanId(id)||!(getCompanies()||[]).some(c=>String(c.id)===id))return;selected.has(id)?selected.delete(id):selected.add(id);paint();}
  const rowFrom=target=>target?.closest?.('.cdq-company-row[data-company-id]');
  function cancelGesture(){if(gesture?.timer)window.clearTimeout(gesture.timer);gesture=null;}
  // Le sélecteur rend le reste de la page inerte. Le menu doit rester dans la feuille.
  style.textContent+=`
    #companyList .cdq-company-row{-webkit-touch-callout:none;user-select:none}
    #cdqCompanyContextV2760{position:absolute;z-index:12;box-sizing:border-box;padding:6px;
      width:min(254px,calc(100% - 12px));max-height:calc(100% - 12px);overflow:auto;overscroll-behavior:contain;
      color:var(--cdq-ink,#eef6ff);background:var(--cdq-surface,#0a203d);
      border:1px solid var(--cdq-personal-frame,#468bd2);border-radius:14px;box-shadow:0 7px 22px #0009}
    #cdqCompanyContextV2760 button{display:block;width:100%;min-width:0;min-height:44px;padding:8px 12px;
      font:600 15px/1.25 system-ui;text-align:left;color:inherit;background:transparent;
      border:0;border-radius:8px;white-space:normal;cursor:pointer;touch-action:manipulation}
    #cdqCompanyContextV2760 button:is(:hover,:focus-visible){background:linear-gradient(100deg,#184576,#113252);color:white;outline:1px solid #69bdff}
    #cdqCompanyContextV2760 [data-company-action=trash]{color:#ffabb4!important}
    #cdqCompanyContextV2760 button:disabled{opacity:.6;cursor:wait}`;
  const company=id=>(getCompanies()||[]).find(c=>String(c.id)===id);
  const favorites=new Set();
  let context=null;
  function dismiss(focus=false){
    if(!context)return;
    const {box,row}=context;context=null;
    row.removeAttribute('aria-expanded');box.remove();
    if(focus&&row.isConnected)row.focus({preventScroll:true});
  }
  async function favorite(c){
    const account=owner(),stamp=generation,id=String(c.id),next=!c.favori;
    if(favorites.has(id)||!canCreate())return;
    favorites.add(id);
    const active=()=>account===owner()&&stamp===generation&&canCreate();
    try{
      await rpc('definirFavoriCompagnie',[id,next]);
      const live=company(id);
      if(!active()||!live)return;
      live.favori=next;
      window.filtrerCompagnies();
      window.cdqRefreshFavoriteModalIfOpen?.();
      onMessage(next?'Compagnie ajoutée aux favoris.':'Compagnie retirée des favoris.',true);
    }catch(error){if(active())onError(error);}
    finally{if(stamp===generation)favorites.delete(id);}
  }
  function showActions(row,x,y){
    const id=String(row.dataset.companyId),account=owner(),stamp=generation,c=company(id);
    if(!row.isConnected||!account||!c||mutation||menu.style.display==='none')return;
    dismiss();
    const box=document.createElement('div');
    box.id='cdqCompanyContextV2760';box.setAttribute('role','menu');box.setAttribute('aria-label',c.nom);
    context={box,row};row.setAttribute('aria-expanded','true');
    function item(action,label,run){
      const b=document.createElement('button');b.type='button';b.dataset.companyAction=action;
      b.setAttribute('role','menuitem');b.textContent=label;b.tabIndex=-1;
      b.onclick=e=>{
        e.stopPropagation();
        if(context?.box!==box)return;
        dismiss(true);
        if(account!==owner()||stamp!==generation||mutation||menu.style.display==='none'||
           !row.isConnected||company(id)!==c||String(row.dataset.companyId)!==id)return;
        run();
      };
      box.append(b);return b;
    }
    const close=()=>{clear();window.cdqCompanyChooserV2674?.close?.();};
    item('open','Ouvrir',()=>{close();window.choisirCompagnie(c);});
    if(canTrash()&&cleanId(id))item('select',selected.has(id)?'Désélectionner':'Sélectionner',()=>toggle(id));
    if(canCreate()){
      item('favorite',c.favori?'Retirer des favoris':'Ajouter aux favoris',()=>favorite(c)).disabled=favorites.has(id);
      if(canTrash()&&window.cdqClientRenameV2665?.open)item('rename','Renommer',()=>{
        if(!canTrash())return;
        close();window.cdqClientRenameV2665.open(c);
      });
    }
    if(canTrash()&&cleanId(id))item('trash','Mettre à la corbeille',()=>mutate(true,[id]));
    menu.append(box);
    const bounds=menu.getBoundingClientRect(),rect=row.getBoundingClientRect();
    const clamp=(p,max)=>Math.max(6,Math.min(p,max-6));
    box.style.left=clamp((x||rect.left+20)-bounds.left,menu.clientWidth-box.offsetWidth)+'px';
    // Garder le nom du client lisible quand il y a de la place sous ou au-dessus de la ligne.
    const below=rect.bottom-bounds.top+3,above=rect.top-bounds.top-box.offsetHeight-3;
    const top=below+box.offsetHeight<=menu.clientHeight-6?below:above>=6?above:(y||rect.bottom)-bounds.top;
    box.style.top=clamp(top,menu.clientHeight-box.offsetHeight)+'px';
    box.firstElementChild.focus({preventScroll:true});
  }
  window.addEventListener('pointerdown',e=>{if(context&&!context.box.contains(e.target))dismiss();},true);
  document.getElementById('companySearch')?.addEventListener('input',()=>{dismiss();cancelGesture();});
  list.addEventListener('scroll',()=>dismiss(),{passive:true});
  new window.MutationObserver(()=>{if(menu.style.display==='none'){dismiss();cancelGesture();}})
    .observe(menu,{attributes:true,attributeFilter:['style']});
  menu.addEventListener('pointerdown',event=>{
    cancelGesture();
    const row=rowFrom(event.target),touch=event.pointerType==='touch';
    if(!row||event.target.closest('button')||(!touch&&!canTrash())||mutation||event.button>0)return;
    swallow=null;
    const current={id:String(row.dataset.companyId),pointer:event.pointerId,x:event.clientX,y:event.clientY,row,timer:null};gesture=current;
    current.timer=window.setTimeout(()=>{
      if(gesture!==current||!row.isConnected)return;
      swallow={id:current.id,until:Date.now()+1200};
      if(touch)showActions(row,current.x,current.y);
      else if(canTrash()&&cleanId(current.id)&&company(current.id)){selected.add(current.id);paint();}
    },holdMs);
  },true);
  menu.addEventListener('pointermove',event=>{if(gesture&&event.pointerId===gesture.pointer&&Math.hypot(event.clientX-gesture.x,event.clientY-gesture.y)>12)cancelGesture();},true);
  for(const name of ['pointerup','pointercancel','scroll'])menu.addEventListener(name,cancelGesture,true);
  menu.addEventListener('contextmenu',event=>{
    const row=rowFrom(event.target);
    if(!row)return;
    event.preventDefault();event.stopImmediatePropagation();cancelGesture();
    swallow={id:String(row.dataset.companyId),until:Date.now()+1200};
    if(context?.row!==row)showActions(row,event.clientX,event.clientY);
  },true);
  menu.addEventListener('click',event=>{
    const row=rowFrom(event.target);if(!row||event.target.closest('button'))return;const id=String(row.dataset.companyId);
    if(swallow?.id===id&&Date.now()<swallow.until){swallow=null;event.preventDefault();event.stopImmediatePropagation();return;}
    if(selected.size&&canTrash()){event.preventDefault();event.stopImmediatePropagation();toggle(id);}
  },true);
  menu.addEventListener('keydown',event=>{
    if(context){
      const items=[...context.box.querySelectorAll('button:not(:disabled)')];
      const i=items.indexOf(event.target);
      if(event.key==='Escape'||event.key==='Tab'){
        event.preventDefault();event.stopImmediatePropagation();dismiss(true);return;
      }
      const key=event.key;
      if(['Home','End','ArrowUp','ArrowDown'].includes(key)){
        event.preventDefault();event.stopImmediatePropagation();
        const at=key==='Home'?0:key==='End'?items.length-1:(i+(key==='ArrowUp'?-1:1)+items.length)%items.length;
        items[at]?.focus();
      }
      return;
    }
    if(event.key==='Escape'&&selected.size){event.preventDefault();event.stopImmediatePropagation();clear();return;}
    const row=rowFrom(event.target);if(!row||event.target.closest('button'))return;
    if(event.key==='ContextMenu'||event.key==='F10'&&event.shiftKey){
      event.preventDefault();event.stopImmediatePropagation();showActions(row);return;
    }
    if(event.key===' '||event.key==='Enter'&&selected.size){event.preventDefault();event.stopImmediatePropagation();toggle(String(row.dataset.companyId));}
    else if(event.key==='Enter'){event.preventDefault();swallow=null;row.click();}
  },true);
  let refusal;
  function showRefusal(error){
    refusal?.close();
    const box=document.createElement('dialog');
    if(typeof box.showModal!=='function'){onError(error);return;}
    refusal=box;
    box.id='cdqCompanyRefusal';box.setAttribute('aria-labelledby','cdqCompanyRefusalTitle');
    box.setAttribute('aria-describedby','cdqCompanyRefusalBody');
    box.style.cssText='margin:auto;width:min(90vw,400px);max-height:85dvh;overflow:auto;box-sizing:border-box;padding:20px;color:var(--cdq-text,#edf6ff);background:linear-gradient(145deg,#112f5c,#060f21);border:1px solid #498fdb;border-radius:16px;box-shadow:0 20px 55px #0008;text-align:left;';
    const title=document.createElement('strong'),body=document.createElement('p'),dismiss=document.createElement('button');
    title.id='cdqCompanyRefusalTitle';title.textContent='Répertoire des clients';
    body.id='cdqCompanyRefusalBody';body.textContent=error.message;
    body.style.cssText='white-space:pre-line;overflow-wrap:anywhere;line-height:1.45;margin:12px 0 18px';
    dismiss.type='button';dismiss.textContent='Fermer';
    dismiss.style.cssText='width:100%;min-height:44px;background:#15467b;border:1px solid #4ba4fa;border-radius:9px;color:white;font:inherit';
    dismiss.onclick=()=>box.close();
    box.addEventListener('keydown',event=>{
      event.stopPropagation();
      if(event.key==='Escape'){event.preventDefault();box.close();}
      if(event.key==='Tab'){event.preventDefault();dismiss.focus();}
    });
    box.addEventListener('close',()=>{if(refusal===box)refusal=null;box.remove()},{once:true});
    // Le sélecteur neutralise tous ses frères, y compris les ajouts tardifs.
    box.append(title,body,dismiss);
    (menu.style.display==='block'?menu:document.body).append(box);
    box.showModal();
  }
  async function mutate(trashing,ids){
    if(mutation||!canTrash()||!ids.length)return null;
    const account=owner(),stamp=generation;
    const names=ids.map(id=>(getCompanies()||[]).find(c=>String(c.id)===id)?.nom||lastTrash?.names?.[id]||'Compagnie');
    const question=trashing?'Envoyer '+ids.length+(ids.length===1?' compagnie et son contenu':' compagnies et leur contenu')+' à la corbeille ?\n\n'+names.slice(0,8).join('\n')+(names.length>8?'\n…':'')+'\n\nLa restauration restera possible.':'Restaurer '+ids.length+(ids.length===1?' compagnie':' compagnies')+' depuis la corbeille ?';
    const warning=trashing?'\n\nLes dossiers liés à un bon, à une facture ou à d’autres données de travail seront conservés.':'';
    if(!window.confirm(question+warning))return null;
    if(owner()!==account||generation!==stamp||!canTrash())return null;
    const flight={account,stamp};mutation=flight;paint();
    try{
      if(window.cdqOneDelegate?.directoryReady){
        const ready=await window.cdqOneDelegate.directoryReady();
        if(owner()!==account||generation!==stamp||!canTrash())return null;
        if(!ready)throw Error('Répertoire partagé indisponible. Vérifiez la connexion avant de réessayer.');
      }
      const result=await rpc(trashing?'supprimerCompagniesV2760':'restaurerCompagniesV2760',[{ids,owner:account}]);
      if(owner()!==account||generation!==stamp||!canTrash())return null;
      if(result?.owner!==account||result?.trash!==trashing||!Array.isArray(result?.dossiers)||result.dossiers.some(id=>!ids.includes(id))||new Set(result.dossiers).size!==result.dossiers.length)throw Error('La corbeille n’a pas confirmé ces compagnies.');
      const confirmed=result.dossiers;
      if(confirmed.length){
        if(trashing){lastTrash={owner:account,ids:confirmed.slice(),names:Object.fromEntries(ids.map((id,i)=>[id,names[i]]))};onTrashed(confirmed);}
        else{onRestored(confirmed);if(lastTrash)lastTrash.ids=lastTrash.ids.filter(id=>!confirmed.includes(id));if(!lastTrash?.ids.length)lastTrash=null;}
        for(const id of confirmed)selected.delete(id);
        window.dispatchEvent(new window.CustomEvent('cdq:directory-changed'));
      }
      if(confirmed.length!==ids.length||result.complete!==true){
        const causes={
          CDQ_DIRECTORY_IN_USE:'Dossier conservé. Des bons, factures ou autres données de travail y sont encore liés.',
          CDQ_NAME_CONFLICT:'Une compagnie porte déjà ce nom. Vérifiez le dossier avant de restaurer.',
          CDQ_ACCESS_DENIED:'Votre compte ne peut pas effectuer cette opération.',
          CDQ_DIRECTORY_BUSY:'Une modification est en cours. Actualisez le répertoire avant de réessayer.',
          CDQ_DIRECTORY_OFFICE_REQUIRED:'Cette opération exige un compte administrateur ayant accès au Bureau.',
          CDQ_DIRECTORY_CAPACITY:'Le répertoire manque d’espace. Prévenez le Bureau.',
          CDQ_DIRECTORY_CONFLICT:'La fiche a changé. Actualisez le répertoire.',
          CDQ_DIRECTORY_UNAVAILABLE:'Le répertoire partagé est indisponible. Vérifiez la connexion.',
          CDQ_DIRECTORY_UNCONFIRMED:'Confirmation du Bureau en attente. Actualisez le répertoire avant de réessayer.'
        };
        const details=(result.erreurs||[]).map(e=>{
          const i=ids.indexOf(e.id);
          return (i>=0&&ids.length>1?names[i]+' · ':'')+(causes[e.code]||e.message||'Modification non confirmée.');
        });
        showRefusal(Error((confirmed.length?confirmed.length+' sur '+ids.length+' confirmées.\n':'')+
          (details.join('\n')||'Certaines compagnies restent à vérifier.')));
      }
      else onMessage(confirmed.length+(confirmed.length===1?' compagnie ':' compagnies ')+(trashing?'envoyée'+(confirmed.length===1?'':'s')+' à la corbeille.':'restaurée'+(confirmed.length===1?'':'s')+'.'),true);
      return result;
    }catch(error){if(owner()===account&&generation===stamp)showRefusal(error);return null;}
    finally{if(mutation===flight){mutation=null;paint();}}
  }
  trash.onclick=()=>mutate(true,[...selected]);finish.onclick=()=>{if(!selected.size)lastTrash=null;clear();};restore.onclick=()=>mutate(false,lastTrash?.ids?.slice()||[]);
  const observer=new window.MutationObserver(()=>{if(context&&!context.row.isConnected)dismiss();paint();});observer.observe(list,{childList:true});
  if(resetButton)new window.MutationObserver(showShortcuts).observe(menu,{attributes:true,attributeFilter:['style']});
  function reset(){refusal?.close();dismiss();favorites.clear();progress.textContent='';generation++;creation=null;mutation=null;lastTrash=null;swallow=null;cancelGesture();clear();creationBusy(false);}
  window.addEventListener('cdq:drive-cleared-v2632',reset);
  window.addEventListener('cdq:access-state-v2527',event=>{if(event.detail!=='ready')reset();else paint();});
  paint();return {createCompany,showRefusal,busy:()=>!!creation,selected:()=>[...selected],clear,reset,refresh:paint};
}
