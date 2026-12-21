/* Courte délégation du sélecteur authentifié. Ne jamais conserver de jeton
   CDQ One en stockage ni transmettre le secret de l'hôte à la fenêtre One. */
(() => {
  'use strict';
  const platform=document.currentScript?.dataset.oneHost;
  if(!window.isSecureContext || location.protocol!=='https:' ||
     !['android','pc'].includes(platform) || window.cdqDurableResumeV2751?.headless) return;
  const main=parent===window;
  if(!main && (top!==parent || parent.location.origin!==location.origin ||
    frameElement!==parent.document.getElementById('app')))return;
  const selector=() => main ? document.getElementById('app')?.contentWindow || window : window;
  const validId=s=>typeof s==='string'&&/^[a-zA-Z0-9_.:-]{1,160}$/.test(s);
  const denied=(status=401)=>Object.assign(Error('Session CDQ One indisponible.'),{status});
  function catalog(rows){
    if(rows===undefined)return {};
    const allowed=['id','family','name','detail','sku','unit'];
    const ids=new Set();
    if(!Array.isArray(rows)||rows.length>1000)throw denied(422);
    return {references:Object.freeze(rows.map(r=>{
      if(!r||!validId(r.id)||ids.has(r.id)||Object.keys(r).length!==allowed.length||
          !allowed.every(k=>Object.hasOwn(r,k)&&typeof r[k]==='string'&&r[k].length<=1000))throw denied(422);
      ids.add(r.id);
      return Object.freeze(Object.fromEntries(allowed.map(k=>[k,r[k]])));
    }))};
  }
  const onSelector=!main || !document.getElementById('app');
  if(onSelector){
    // Only the global lexical scope of the real Selector knows the short
    // RPC session. Device and activation tokens are never used here.
    const endpoint='https://cdq-report-engine.balance-cdq.workers.dev';
    function state(){
      try{
        const rpc=window.cdqEmbeddedRpcV2529;
        const email=String(utilisateurCourantEmail||'').trim().toLowerCase();
        const drive=window.cdqDriveEntryV2632;
        if(cdqAccessState!=='ready' || !email || !drive?.canRead() ||
          drive.approvedEmail()!==email || window.cdqOfflineProvisionalV3025 ||
          !['admin','technicien'].includes(utilisateurCourantRole) ||
          rpc?.schema!=='cdq-cloudflare-only-v2884' || rpc.storageSchema!==1 ||
          rpc.endpoint!==endpoint || !window.CDQStorage?.accepts(endpoint) ||
          typeof cdqSessionRpcV58!=='string'||!/^\S{1,256}$/.test(cdqSessionRpcV58))return;
        return {email,role:utilisateurCourantRole,token:cdqSessionRpcV58};
      }catch{}
    }
    let suspended=false;
    let last, stamp=0, lease=null, pending=null;
    const interrupted=new Set();
    const changed=()=>parent.dispatchEvent(new CustomEvent('cdq-one:authority',{detail:window}));
    function reset(){
      ++stamp;
      lease=null;pending=null;last=null;
      for(const c of interrupted)c.abort();
      interrupted.clear();
    }
    function current(){
      const s=suspended?null:state();
      if(!s || s.email!==last?.email || s.role!==last?.role || s.token!==last?.token){
        if(last) reset();
        last=s;
      }
      return s ? stamp : null;
    }
    async function send(s,route,body,signal,extra){
      if(!s||s!==last||current()===null||last!==s)throw denied();
      const controller=new AbortController();
      const abort=()=>controller.abort();
      signal?.addEventListener('abort',abort,{once:true});
      if(signal?.aborted)abort();
      const expiry=setTimeout(abort,18000);
      interrupted.add(controller);
      try{
        const response=await window.fetch(endpoint+'/v2/app/one/'+route,{
          method:body===undefined?'GET':'POST',mode:'cors',credentials:'omit',cache:'no-store',
          redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal,
          headers:{'Content-Type':'application/json',...extra},body
        });
        if(current()===null||s!==last||controller.signal.aborted)throw denied();
        if(response.status===401||response.status===403){suspended=true;reset();changed();throw denied(response.status)}
        if(!response.ok)return {status:response.status,ok:false};
        if(response.redirected || !/^application\/json\b/i.test(response.headers.get('content-type')||''))throw denied(502);
        const result=await response.json();
        if(current()===null||s!==last||controller.signal.aborted)throw denied();
        return {status:response.status,ok:true,json:async()=>result};
      }catch(e){if(e.status)throw e;throw denied(503)}
      finally{
        clearTimeout(expiry);
        signal?.removeEventListener('abort',abort);
        interrupted.delete(controller);
      }
    }
    async function session(force=false){
      if(current()===null)throw denied();
      const s=last;
      const live=lease&&lease.expiresAt>Date.now();
      if(live&&(!navigator.onLine||(!force&&lease.expiresAt>Date.now()+60000)))return lease;
      if(!pending){
        const request=(async()=>{
          const r=await send(s,'session',JSON.stringify({platform}),null,{Authorization:'Bearer '+s.token});
          if(!r.ok)throw denied(r.status);
          const v=await r.json();
          const now=Date.now();
          if(!v||v.ok!==true||v.stage!=='cdq-one-v1'||!validId(v.actor)||!validId(v.space)||
             v.role!==(platform==='android'?'terrain':'bureau')||typeof v.token!=='string'||
             !/^[\w-]{40,128}$/.test(v.token)||!Number.isSafeInteger(v.expiresAt)||
             v.expiresAt<=now||v.expiresAt>now+20*60000||current()===null||last!==s)throw denied();
          if(lease&&(lease.actor!==v.actor||lease.space!==v.space||lease.role!==v.role)){
            suspended=true;reset();changed();throw denied();
          }
          return lease=Object.freeze({actor:v.actor,role:v.role,space:v.space,token:v.token,
            expiresAt:v.expiresAt,...catalog(v.references)});
        })();
        pending=request;
        request.finally(()=>{if(pending===request)pending=null}).catch(()=>{});
      }
      return pending;
    }
    async function dispatch(path,options){
      const match=typeof path==='string' &&
        /^\/cdq-one\/qualification\/team(\?(?:file=[a-f\d]{64}|signal|since=[1-9]\d{0,15}))?$/.exec(path);
      if(!match||current()===null||!lease||lease.expiresAt<=Date.now())throw denied();
      const {method,body,signal,headers}=options;
      if(method!==(body===undefined?'GET':'POST')||body!==undefined&&typeof body!=='string'||
        headers?.Authorization!=='Bearer '+lease.token||headers['X-One-Space']!==lease.space||
        headers['X-One-Actor']!==lease.actor)throw denied(403);
      return send(last,'team'+(match[1]||''),body,signal,{
        'Authorization':'Bearer '+lease.token,'X-One-Space':lease.space,
        'X-One-Actor':lease.actor,'X-CDQ-Session':last.token
      });
    }
    // Seul le sélecteur de l'hôte peut choisir un client. Ne pas effacer
    // un autre dossier ni déclencher une sélection à partir d'un libellé.
    function selectCompany(id,name,stamp){
      if(current()!==stamp||stamp===null||!lease||lease.expiresAt<=Date.now()||
          !validId(id)||typeof name!=='string'||!name)return 'unavailable';
      const host=window.cdqReaderWorkspaceV2767?.();
      const root=document.documentElement;
      const button=document.getElementById('companyButton');
      if(!host?.ready || host.owner!==last.email || host.clientId!==String(compagnieSelectionnee||'') ||
          !button?.getClientRects().length || button.disabled || getComputedStyle(button).visibility!=='visible' ||
          !['','home','accueil'].includes(String(root.dataset.cdqWorkspace||'').toLowerCase()) ||
          root.classList.contains('cdq-workspace-reader-open') ||
          root.hasAttribute('data-cdq-workspace-reader-open') ||
          document.querySelector('dialog[open],#cdqReaderFrame,#legacy-pdf-reader') ||
          Array.from(document.querySelectorAll('[aria-modal="true"],.modal-overlay'))
            .some(el=>el.getClientRects().length && getComputedStyle(el).visibility!=='hidden') ||
          document.activeElement?.matches('input,textarea,select,[contenteditable]') ||
          window.cdqFieldWorkV2729?.state?.()?.active || window.cdqDriveWritesPendingV2746?.() ||
          fichierOuvertPourModification || actualisationEnCours ||
          modeSelectionFichiers || dossiersSelectionnes.size || fichierEnCoursDeRenommage ||
          dossierEnCoursDeRenommage || fichierEnCoursDeNote || dossierEnCoursDeSuppression ||
          typeCopieEnAttente || cdqCopieEnCours)return 'busy';
      const matches=toutesLesCompagnies.filter(c=>c.id===id);
      if(matches.length!==1 || matches[0].nom!==name)return 'missing';
      if(host.clientId)return host.clientId===id?'ok':'other';
      if(cdqDossierOuvertId || document.querySelector('#filesContainer .file-row,#filesContainer .folder-header') ||
          Array.from(document.querySelectorAll('textarea,input:not([type=hidden]),[contenteditable=true]'))
            .some(el=>el.getClientRects().length && !el.disabled && !el.readOnly &&
              (el.isContentEditable ? el.textContent.trim() : !['radio','checkbox','button','range','color','submit'].includes(el.type) &&
               el.value!==el.defaultValue)))return 'busy';
      choisirCompagnie(matches[0]);
      return current()===stamp && window.cdqReaderWorkspaceV2767()?.clientId===id ? 'ok':'unavailable';
    }
    let editing=false;
    for(const event of ['pointerdown','keydown'])document.addEventListener(event,()=>{
      if(current()!==null)editing=true;
    },true);
    Object.defineProperty(window,'cdqOneDelegate',{value:Object.freeze({current,session,dispatch,selectCompany,
      suspended:()=>suspended,editing:()=>editing})});
    for(const event of ['cdq:access-state-v2527','cdq:drive-cleared-v2632','cdq:drive-ready-v2632','cdq:rpc-ready-v2529']){
      window.addEventListener(event,()=>{if(event==='cdq:drive-ready-v2632')suspended=false;current();changed()});
    }
    window.addEventListener('pagehide',()=>{suspended=true;reset();changed()});
    window.addEventListener('storage',event=>{
      if(event.key && !['cdqLastUnlockEmailV2511','cdq_auth_device_token_v2'].includes(event.key))return;
      // La fenêtre Horaire peut inscrire l’adresse du compte déjà ouvert
      // pour la première fois. Un remplacement, même nominal, reste bloquant.
      const seen=state();
      if(event.key==='cdqLastUnlockEmailV2511' && event.oldValue===null &&
         event.storageArea===window.localStorage && last && seen?.token===last.token &&
         seen.email===last.email && seen.role===last.role &&
         event.newValue?.trim().toLowerCase()===last.email)return;
      suspended=true;reset();changed();
    });
    if(!main)changed();
  }
  if(!main)return;
  Object.defineProperty(window,'cdqOneSource',{value:()=>{
    try{return selector()?.cdqOneDelegate}catch{return null}
  }});
})();
// Install on the top-level QA shell only. The embedded Selector remains the host's.
(() => {
  'use strict';
  const script = document.currentScript;
  const platform = script?.dataset.oneHost;
  const origin = location.origin;
  if (!window.cdqOneSource || top !== self || !['pc', 'android'].includes(platform) ||
      !origin || origin === 'null' || document.querySelector('#cdq-one-launcher')) return;
  const moduleURL = new URL('./index.html', script.src);
  if (moduleURL.origin !== origin) return;
  moduleURL.searchParams.set('host', platform);

  const style = document.createElement('style');
  style.textContent = `
  html[data-one-shell] #app:is(iframe) {
    height: calc((100% - var(--cdq-one-bar)) / var(--interface-scale, 1)) !important;
    max-height: calc((100dvh - var(--cdq-one-bar)) / var(--interface-scale, 1)) !important;
    bottom: var(--cdq-one-bar) !important;
  }
  html[data-one-shell] { --cdq-one-bar: calc(49px + env(safe-area-inset-bottom,0px)) }
  #cdq-one-launcher {
    position:fixed; left:0; bottom:0; margin:0; box-sizing:border-box;
    border:0; border-top:1px solid #348bda; border-radius:0;
    width:100%; height:var(--cdq-one-bar); padding:0 8px env(safe-area-inset-bottom,0px);
    display:flex; justify-content:center; align-items:center; gap:12px;
    z-index:2147483600; cursor:pointer; color:#eaf6ff;
    background:linear-gradient(#103866,#081a35 50%,#061327);
    box-shadow:inset 0 1px 0 #328fe460;
    font:700 16px/1.1 system-ui,sans-serif;
  }
  #cdq-one-launcher span {color:#a9cdee;font:500 13px/1.15 system-ui,sans-serif}
  #cdq-one-launcher::after {content:'›';color:#52baff;font-size:24px}
  #cdq-one-launcher:focus-visible{outline:2px solid #61c6ff;outline-offset:-4px}
  #cdq-one-layer {position:fixed; inset:0; width:100%; height:100%; max-width:none;
    max-height:none; border:0; padding:0; margin:0; background:#030d20; color:white;
    color-scheme:dark; overflow:hidden; box-sizing:border-box; }
  #cdq-one-layer:not([open]) {display:none!important}
  #cdq-one-layer iframe {width:100%;height:100%;border:0;display:block}
  #cdq-one-layer section:not([hidden]) {position:absolute;inset:0;display:grid;
    place-content:center; justify-items:center; gap:1em; padding:1em;
    font:500 16px/1.4 system-ui,sans-serif; text-align:center; background:#05132a; color:white}
  #cdq-one-layer button {color:white; background:#084580; border:1px solid #47adff;
    min-height:44px; padding:.6em 1.2em; border-radius:12px; font:inherit;cursor:pointer}
  `;
  document.head.append(style);
  const launcher = document.createElement('button');
  launcher.id = 'cdq-one-launcher';
  launcher.type = 'button';
  launcher.textContent = 'CDQ One';
  const label = document.createElement('span');
  label.textContent = 'Essai privé en équipe';
  launcher.append(label);
  launcher.setAttribute('aria-haspopup', 'dialog');
  const dialog = document.createElement('dialog');
  dialog.id = 'cdq-one-layer';
  dialog.setAttribute('aria-label', 'CDQ One');
  const wait = document.createElement('section');
  const status = document.createElement('div');
  status.setAttribute('role', 'status');
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = 'Retour à Étalonnage';
  wait.append(status, close);
  dialog.append(wait);
  document.documentElement.dataset.oneShell = platform;
  document.body.append(launcher, dialog);
  let frame = null;
  let timer;
  let ready = false;
  let oldBack;

  function leave() {
    clearTimeout(timer);
    if (window.cdqHandleAndroidBackV2602 === handleBack) {
      if (oldBack === undefined) delete window.cdqHandleAndroidBackV2602;
      else window.cdqHandleAndroidBackV2602 = oldBack;
    }
    if (dialog.open) dialog.close();
    if (frame) {
      frame.inert = true;
      // Don't retain a failed boot. Ready sessions preserve unfinished edits.
      if (!ready) {
        frame.remove();
        frame = null;
      }
    }
    launcher.focus({preventScroll:true});
  }

  function handleBack() {
    if (!dialog.open) return oldBack?.call(window) ?? false;
    if (ready && frame?.contentWindow?.location.origin === origin) {
      const one = frame.contentWindow.One;
      if (typeof one?.hostBack === 'function' && one.hostBack() !== false) return true;
      const modal = frame.contentDocument?.querySelector('dialog[open]');
      if (one?.current && one?.back && (modal || !['day','ops'].includes(one.current()?.name))) {
        one.back();
        return true;
      }
    }
    leave();
    return true;
  }

  function enter() {
    if (!valid() || dialog.open) return;
    if (!frame) {
      status.textContent = 'Ouverture de CDQ One…';
      wait.hidden = false;
      frame = document.createElement('iframe');
      frame.title = appTitle;
      frame.referrerPolicy = 'no-referrer';
      frame.src = moduleURL.href;
      dialog.prepend(frame);
      timer = setTimeout(() => {
        status.textContent = 'CDQ One n’a pas terminé son ouverture. Vous pouvez revenir au dossier et réessayer.';
      }, 10000);
    }
    frame.inert = false;
    dialog.showModal();
    oldBack = window.cdqHandleAndroidBackV2602;
    window.cdqHandleAndroidBackV2602 = handleBack;
    if (ready) frame.focus();
  }
  window.addEventListener('message', event => {
    if (!dialog.open || !frame || event.source !== frame.contentWindow ||
        event.origin !== origin || event.data?.v !== 1) return;
    if (event.data.type === 'cdq-one:return') return leave();
    if (event.data.type !== 'cdq-one:ready') return;
    clearTimeout(timer);
    ready = true;
    wait.hidden = true;
    frame.focus();
  });
  launcher.addEventListener('click', enter);
  close.addEventListener('click', leave);
  dialog.addEventListener('cancel', e => {e.preventDefault(); handleBack();});
  dialog.addEventListener('close', () => { if (!dialog.open) leave(); });
  let active=null,epoch=0,initial=true;
  const schedule=platform==='pc'&&location.hash==='#cdq-one-horaire';
  if(schedule) moduleURL.hash='plan?view=work';
  const originalTitle=document.title;
  const appTitle=platform==='pc'?'CDQ Bureau':'CDQ Terrain';
  launcher.textContent=appTitle;
  label.textContent='CDQ One';
  launcher.append(label);
  dialog.setAttribute('aria-label',appTitle);
  const source=()=>window.cdqOneSource?.();
  function valid(){
    try{return !!active&&active.api===source()&&active.stamp===active.api.current()}catch{return false}
  }
  function lock(){
    ++epoch;
    active=null;
    launcher.style.display='none';
    if(dialog.open)leave();
    frame?.remove();frame=null;ready=false;
    document.documentElement.removeAttribute('data-one-shell');
    document.title=originalTitle;
  }
  lock();
  const gate=()=>Object.assign(Error('Session CDQ One interrompue.'),{status:401});
  async function relay(method,args){
    const pinned=active;
    if(!frame||!frame.isConnected||!valid())throw gate();
    const value=await pinned.api[method](...args);
    if(pinned!==active||!valid())throw gate();
    return value;
  }
  Object.defineProperty(window,'CDQOneQualification',{value:Object.freeze({
    stage:'qualification',team:true,separateFiles:true,
    async openCompany(child){
      const pinned=active;
      const host=()=>valid() && active===pinned && ready && dialog.open && frame?.isConnected &&
        child===frame.contentWindow && !frame.inert && frame.style.visibility!=='hidden' &&
        !document.hidden && !window.cdqReaderBusyV2679?.() &&
        !document.querySelector('dialog[open]:not(#cdq-one-layer),#legacy-pdf-reader,#cdqReaderFrame') &&
        !document.documentElement.classList.contains('cdq-workspace-reader-open') &&
        !child.document.querySelector('dialog[open],#team-locked');
      if(!host())return 'busy';
      const one=child.One, route=one.current();
      const jobId=route.params.order;
      if(!one.team?.active || route.name!=='order' || !jobId || !one.canSee(jobId))return 'unavailable';
      const state=one.remote(), row=state.original?.orders?.find(o=>o.id===jobId);
      const company=state.original?.clients?.find(c=>c.id===row?.clientId);
      if(!company || !state.scope || !Number.isSafeInteger(state.base)||state.base<1)return 'pending';
      const unchanged=()=>{
        if(!host() || child.One!==one || one.current().name!=='order' || one.current().params.order!==jobId ||
           one.order(jobId)?.clientId!==company.id || one.client(company.id)?.name!==company.name ||
           !one.canSee(jobId) || one.who()?.id!==state.scope.actor)return false;
        const latest=one.remote();
        return latest.base===state.base && latest.scope?.actor===state.scope.actor &&
          latest.scope?.space===state.scope.space && latest.scope?.role===state.scope.role;
      };
      if(!unchanged() || !navigator.onLine)return 'unavailable';
      // Confirmer la révision et les droits actuels. La vérification n'archive
      // aucun document, ne synchronise aucun brouillon et ne change pas le bon.
      const session=await relay('session',[]);
      if(!unchanged() || session.actor!==state.scope.actor || session.role!==state.scope.role ||
         session.space!==state.scope.space)return 'unavailable';
      const result=await relay('dispatch',['/cdq-one/qualification/team?since='+state.base,{
        method:'GET',headers:{Authorization:'Bearer '+session.token,'X-One-Space':session.space,'X-One-Actor':session.actor}
      }]);
      const reply=result.ok?await result.json():null;
      if(!reply?.unchanged || reply.rev!==state.base || reply.space!==session.space ||
         reply.actor!==session.actor || reply.role!==session.role || !unchanged())return 'pending';
      const status=pinned.api.selectCompany(company.id,company.name,pinned.stamp);
      if(status==='ok' && host())leave();
      return status;
    },
    authorize:()=>relay('session',[]),
    dispatch:(path,options)=>relay('dispatch',[path,options])
  })});
  function priority(){
    const child=(document.getElementById('app')?.contentWindow||window);
    return [window,child].some(w=>w.document.documentElement.classList.contains('cdq-workspace-reader-open')||
      w.document.querySelector('dialog[open]')||w.document.activeElement?.matches('input,textarea,select,[contenteditable]'))||
      child.cdqReaderWorkspaceV2767?.().clientId || child.cdqOneDelegate?.editing();
  }
  async function check(force=false){
    const api=source();
    const stamp=api?.current();
    if(active&&!valid())lock();
    if(stamp==null)return;
    if(active&&!force)return;
    const ticket=++epoch;
    try{
      const user=await api.session(force);
      if(ticket!==epoch||api!==source()||stamp!==api.current())return;
      if(!active)active={api,stamp};
      document.documentElement.dataset.oneShell=platform;
      launcher.style.display='';
      document.title=appTitle;
      if(initial&&!document.hidden){
        initial=false;
        if(schedule||!priority())enter();
      }
    }catch(e){
      if(ticket===epoch&&(e.status===401||e.status===403||!valid()))lock();
    }
  }
  window.addEventListener('cdq-one:authority',event=>{
    if(event.detail!==(document.getElementById('app')?.contentWindow||window))return;
    if(event.detail.cdqOneDelegate?.suspended()){lock();return}
    check();
  });
  window.addEventListener('online',()=>check(true));
  window.addEventListener('pageshow',()=>check());
  window.addEventListener('pagehide',lock);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)check(true)});
  document.getElementById('app')?.addEventListener('load',()=>check());
  check();
})();
