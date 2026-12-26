/* PC automatic updates: activate only after verified download and a quiet, idle workspace. Never installs APKs, touches account permissions or clears user data. */
(() => {
  'use strict';
  const base=new URL('./',document.currentScript.src), canonicalBase=new URL('https://jprodrigue86.github.io/Balance-CDQ-distribution/pc/'), origin=location.origin;
  if(base.href!==canonicalBase.href || origin!==canonicalBase.origin || !location.pathname.startsWith(canonicalBase.pathname))
    throw Error('Origine de mise à jour PC non autorisée.');
  const current=document.documentElement.dataset.cdqPcRelease;
  const version=document.documentElement.dataset.cdqPcVersion;
  const inside=window.parent!==window;
  let state={available:false,checking:false,message:'Version PC '+version},scheduled=false;
  function text(node,value){if(node&&node.textContent!==value)node.textContent=value;}
  function render(){
    scheduled=false;
    const center=document.querySelector('.cdq-update-center');
    if(center){
      text(center.querySelector('.cdq-update-help'),'Application PC : les mises à jour se téléchargent automatiquement et s’installent après la fermeture de vos documents, pendant une période d’inactivité.');
      text(center.querySelector('#cdqUpdateInstalled'),'V'+version);
      text(center.querySelector('#cdqUpdateLatest'),state.latestVersion?'V'+state.latestVersion:'—');
      const status=center.querySelector('#cdqUpdateStatus');text(status,state.message);
      const install=center.querySelector('#cdqInstallUpdateButton');
      if(install){install.disabled=!state.available||state.checking;text(install,state.available?'Mettre à jour et relancer':'Mise à jour PC');install.title='Mise à jour PC';}
      const check=center.querySelector('#cdqCheckUpdateButton');if(check){check.disabled=state.checking;text(check,'Vérifier la mise à jour PC');}
    }
    const banner=document.getElementById('cdqUpdateBanner');
    if(banner){
      const footer=document.querySelector('#cdqPcAccount > div');
      if(footer && banner.parentElement!==footer)footer.append(banner);
      banner.classList.toggle('show',!!(footer && state.ready && state.available && !state.checking));
      text(banner.querySelector('span'),'Une mise à jour PC est prête.');}
    document.querySelectorAll('#cdqAndroidUpdaterBoxV2313,#cdqAndroidUpdaterButtonV2316').forEach(n=>{n.hidden=true;});
  }
  window.cdqRenderPcUpdate=render;
  function schedule(){if(scheduled)return;scheduled=true;setTimeout(render,60);}
  function parentRequest(type){window.parent.postMessage({type},origin);}
  function mountFrame(){
    const style=document.createElement('style');style.textContent='#cdqAndroidUpdaterBoxV2313,#cdqAndroidUpdaterButtonV2316{display:none!important}';document.head.append(style);
    new MutationObserver(schedule).observe(document.body,{subtree:true,childList:true});
    schedule();parentRequest('CDQ_PC_GET_STATUS');
    window.cdqMajApkV2502=()=>parentRequest('CDQ_PC_CHECK');
    window.cdqReinstallerApkV2502=()=>window.open(new URL('installer.html',base).href,'_blank','noopener');
  }
  if(inside){
    window.cdqPcUpdateSafetyV2695=async()=>{
      try{if(typeof cdqV19SyncRunning!=='undefined'&&cdqV19SyncRunning||window.cdqDriveMain23?.active())return false;const pending=await window.cdqSyncDetailsV2679?.pending?.();return !pending?.length;}catch{return false;}
    };
    window.addEventListener('message',e=>{
      if(e.source!==parent||e.origin!==origin||e.data?.type!=='CDQ_PC_STATUS')return;
      state=e.data.state;schedule();
    });
    document.addEventListener('click',e=>{
      const button=e.target.closest?.('button');if(!button)return;
      if(['cdqCheckUpdateButton','cdqAndroidUpdaterButtonV2313','cdqAndroidUpdaterButtonV2316'].includes(button.id)){
        e.preventDefault();e.stopImmediatePropagation();parentRequest('CDQ_PC_CHECK');
      }else if(button.id==='cdqInstallUpdateButton'||button.closest('#cdqUpdateBanner')){
        e.preventDefault();e.stopImmediatePropagation();parentRequest('CDQ_PC_APPLY');
      }
    },true);
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mountFrame,{once:true});else mountFrame();
    return;
  }
  let reg=null,checking=null,applying=false,latest=null,lastCheck=0,lastActivity=Date.now(),autoTimer=null,startupWindow=true,installFailed=false;
  let startupPending=document.documentElement.dataset.cdqPcBootGateV2717==='1',resolveStartup;
  window.cdqPcStartupReady=new Promise(resolve=>{resolveStartup=resolve;});
  function startupLabel(){if(startupPending)text(document.querySelector('#loading .loading-label'),state.message);}
  document.addEventListener('DOMContentLoaded',startupLabel,{once:true});
  function finishStartup(){updateScreenV3045(false);startupPending=false;document.documentElement.dataset.cdqPcStartupV2717='ready';text(document.querySelector('#loading .loading-label'),'Chargement');resolveStartup();}
  let pcDeferredUntil3025=0;
  if('serviceWorker' in navigator)navigator.serviceWorker.addEventListener('message',e=>{
    if(e.data?.type!=='CDQ_PC_DEFER_3025'||!reg?.waiting||e.source!==reg.waiting||
       e.origin!==origin||!latest||latest.release!==e.data.release||current===latest.release)return;
    applying=false;
    pcDeferredUntil3025=Date.now()+30000;
    if(startupPending)finishStartup();
    status('Mise à jour en attente. Terminez vos saisies et fermez les autres fenêtres CDQ.',true);
  });
  /* Lot 14 (30.45) : pendant le telechargement et l'installation au
     demarrage, l'ecran de chargement devient l'ecran noir « Mise a jour »
     de la vision cible — fond noir, titre seul, statut en dessous. Le
     parcours reste entierement automatique : detection, telechargement,
     activation, un seul rechargement. En cas d'echec de telechargement,
     l'ecran se retire et la version actuelle demarre normalement. */
  function updateScreenV3045(on){
    const rootEl=document.documentElement;
    if(on){
      rootEl.dataset.cdqPcUpdateV3045='1';
      const loading=document.getElementById('loading');
      if(loading&&!document.getElementById('cdqUpdateScreenV3045')){
        const el=document.createElement('div');el.id='cdqUpdateScreenV3045';el.textContent='Mise à jour';loading.append(el);
      }
    }else delete rootEl.dataset.cdqPcUpdateV3045;
  }
  async function startOnLaunch(){
    document.documentElement.dataset.cdqPcStartupV2717='checking';
    await check(true);
    if(!startupPending)return;
    if(!latest||latest.release===current){finishStartup();return;}
    updateScreenV3045(true);
    document.documentElement.dataset.cdqPcStartupV2717='downloading';
    status('Téléchargement de la mise à jour PC '+latest.version+'…',false,true);
    const deadline=Date.now()+180000;
    while(startupPending&&Date.now()<deadline&&!installFailed){
      if(await activeTarget()){
        if (!reloadVerifiedTarget()) finishStartup();
        return;
      }
      if(!applying && await waiting()){
        if(pdfOpen()){finishStartup();scheduleAutomatic();return;}
        const target=reg.waiting;
        if(target && verifiedWorkerReleases.get(target)===latest?.release){
          applying=true;document.documentElement.dataset.cdqPcStartupV2717='activating';
          status('Installation de la mise à jour PC…',false,true);
          try { target.postMessage({type:'CDQ_PC_ACTIVATE',release:latest.release}); }
          catch { applying=false; }
        }
      }else if(!applying && !reg?.installing){
        // Aucun transfert en cours et aucune version vérifiée à activer.
        // La vérification périodique reprendra sans bloquer la fenêtre.
        status('Mise à jour en attente. La version actuelle reste disponible.');
        finishStartup();return;
      }
      await new Promise(resolve=>setTimeout(resolve,250));
    }
    if(!startupPending)return;
    status('Mise à jour interrompue. La version actuelle reste disponible.');finishStartup();
  }
  setTimeout(()=>{startupWindow=false;},120000);
  function safeIdle(){
    if(document.visibilityState!=='visible'||!startupWindow&&Date.now()-lastActivity<15000||pdfOpen())return false;
    const documents=[document,document.getElementById('app')?.contentDocument].filter(Boolean);
    return documents.every(d=>{
      if(d.querySelector('dialog[open],#legacy-pdf-reader,#cdqReaderFrame,[aria-busy="true"]'))return false;
      const active=d.activeElement;if(active?.matches?.('input,textarea,select,[contenteditable="true"]'))return false;
      if([...d.querySelectorAll('.modal,.cdq-modal,#invoiceModal,#inventoryModal')].some(el=>!el.hidden&&el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden'))return false;
      const w=d.defaultView;
      try{if(w.cdqDriveMain23?.active()||w.cdqPdfSyncV2680?.active?.()||w.cdqPendingSaveV2691)return false;}catch{return false;}
      return true;
    });
  }
  async function transfersIdle(){try{const frame=document.getElementById('app')?.contentWindow;return !!frame?.cdqPcUpdateSafetyV2695&&await frame.cdqPcUpdateSafetyV2695();}catch{return false;}}
  function scheduleAutomatic(){
    if(startupPending||autoTimer||applying||!state.available)return;
    autoTimer=setTimeout(async()=>{autoTimer=null;if(Date.now()>=pcDeferredUntil3025&&safeIdle()&&await transfersIdle())await apply(true);else scheduleAutomatic();},5000);
  }
  function activity(){lastActivity=Date.now();startupWindow=false;}
  for(const type of ['pointerdown','keydown','input','change'])document.addEventListener(type,activity,true);
  function trackFrame(){const d=document.getElementById('app')?.contentDocument;if(!d||d.__cdqAutoUpdateTrackedV2695)return;d.__cdqAutoUpdateTrackedV2695=true;for(const type of ['pointerdown','keydown','input','change'])d.addEventListener(type,activity,true);}
  function pdfOpen(){if(document.querySelector('#legacy-pdf-reader,#cdqReaderFrame'))return true;try{return !!document.getElementById('app')?.contentDocument?.querySelector('#cdqReaderFrame');}catch{return false;}}
  function post(){
    const frame=document.getElementById('app');
    if(frame?.contentWindow)frame.contentWindow.postMessage({type:'CDQ_PC_STATUS',state},origin);
  }
  function status(message,available=false,busy=false){const ready=!!(available && !busy && latest?.release && latest.release!==current &&
      reg?.waiting && verifiedWorkerReleases.get(reg.waiting)===latest.release);
    state={message,available,ready,checking:busy,latestVersion:latest&&latest.release!==current?latest.version:null};post();startupLabel();if(available)scheduleAutomatic();}
  const verifiedWorkerReleases=new WeakMap();
  async function workerRelease(worker) {
    if (!worker) return '';
    if (verifiedWorkerReleases.has(worker)) return verifiedWorkerReleases.get(worker);
    return new Promise(resolve => {
      const ports = new MessageChannel();
      const finish = value => { clearTimeout(timer); ports.port1.close(); if(value) verifiedWorkerReleases.set(worker,value); resolve(value || ''); };
      const timer = setTimeout(() => finish(''), 4000);
      ports.port1.onmessage = event => finish(event.data?.release);
      try { worker.postMessage({type:'CDQ_PC_VERSION'}, [ports.port2]); }
      catch { ports.port2.close(); finish(''); }
    });
  }
  async function activeTarget() {
    const controller=navigator.serviceWorker?.controller;
    return !!controller && !!latest && current !== latest.release && reg?.active === controller &&
      await workerRelease(controller) === latest.release && navigator.serviceWorker.controller === controller;
  }
  function reloadVerifiedTarget() {
    if (pdfOpen()) return false;
    const key='cdq-pc-activated:'+latest.release;
    try {
      if (sessionStorage.getItem(key) === current) return false;
      sessionStorage.setItem(key,current);
    } catch {}
    location.reload();
    return true;
  }
  async function waiting(){
    if(reg?.waiting&&latest&&latest.release!==current){
      const expected=latest.release,worker=reg.waiting;
      const actual=await workerRelease(worker);
      if(actual!==expected||expected!==latest?.release||worker!==reg.waiting)return false;
      status('Mise à jour PC '+latest.version+' prête. Installation automatique lorsque vos documents sont fermés et que vous avez terminé.',true);return true;}
    return false;
  }
  function observeRegistration(registration){
    if(!registration.__cdqListening){
      registration.__cdqListening=true;
      registration.addEventListener('updatefound',()=>{
        const worker=registration.installing;if(!worker||reg!==registration)return;
        worker.addEventListener('statechange',async()=>{
          if (reg !== registration) return;
          if(worker.state==='installed'){if(!(await waiting())&&latest?.release===current)status('Version PC '+version+' à jour.');}
          if(worker.state==='redundant'){installFailed=true;status('La préparation de la mise à jour a échoué. Votre version actuelle reste disponible. Réessayez.');}
        });
      });
    }
  }
  async function check(force=false){
    if(checking)return checking;
    if(!force&&Date.now()-lastCheck<30000){post();return;}
    if(navigator.onLine===false){status('Hors ligne : connectez-vous à Internet pour vérifier les mises à jour.');return;}
    installFailed=false;lastCheck=Date.now();status('Vérification de la mise à jour PC…',false,true);
    checking=(async()=>{
      try{
        if(!('serviceWorker' in navigator))throw Error('Ce navigateur ne permet pas les mises à jour installables. Ouvrez CDQ dans Edge ou Chrome.');
        const sw = navigator.serviceWorker;
        const options = {scope:base.href,updateViaCache:'none'};
        const existing = await sw.getRegistration(base.href);
        const exact = existing && existing.scope === base.href;
        const known = exact && (existing.installing || existing.waiting || existing.active);
        const scriptURL = new URL('sw.js',base).href;
        const reuse = known && known.scriptURL === scriptURL;
        reg = reuse ? existing : await sw.register(scriptURL,options);
        observeRegistration(reg);
        const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
        try{
          const response=await fetch(new URL('release.json',base),{cache:'no-store',redirect:'error',signal:controller.signal});
          if(!response.ok)throw Error('Le serveur de mise à jour ne répond pas. Réessayez.');
          latest=await response.json();
          if(latest.channel!=='production'||latest.pcOrigin!==origin||latest.platform!=='pc-pwa'||latest.published!==true||latest.candidateOnly!==false||!Number.isSafeInteger(latest.versionCode)||latest.versionCode<3048||!/^[a-f0-9]{64}$/.test(latest.release)||typeof latest.version!=='string')throw Error('Informations de mise à jour invalides.');
        }finally{clearTimeout(timer);}
        if(await finishActive3007()||await waiting())return;
        // waiting() a déjà reconnu la bonne version. Une version intermédiaire
        // en attente ne doit pas empêcher la recherche de la plus récente.
        if(reuse && !reg.installing && (!reg.waiting || latest.release!==current) && reg.active) {
          if(startupPending && latest.release===current && sw.controller===reg.active)finishStartup();
          let limit;
          try {
            if(startupPending && reg.waiting){
              // Le navigateur peut laisser update() en suspens. Ne bloquer ni
              // le lancement ni les vérifications suivantes dans ce cas.
              const delayed=new Promise((_,reject)=>{
                limit=setTimeout(()=>reject(Error('Vérification différée. La version actuelle reste disponible.')),5000);
              });
              await Promise.race([reg.update(),delayed]);
            }else await reg.update();
          }
          catch (error) {
            if (error.name !== 'InvalidStateError') throw error;
            // The registration can retire while a previous release activates.
            reg = await sw.register(scriptURL,options);
            observeRegistration(reg);
          }finally{clearTimeout(limit);}
        }
        if(await finishActive3007()||await waiting())return;
        if(latest.release===current)status('Version PC '+version+' à jour. Vérifiée à '+new Date().toLocaleTimeString('fr-CA')+'.');
        else status('Préparation de la mise à jour PC… Vous pouvez continuer à travailler.');
      }catch(error){latest=null;installFailed=true;status(error?.message||'Vérification impossible. Réessayez.');}
      finally{checking=null;}
    })();
    return checking;
  }
  async function apply(automatic=false){
    if(applying||automatic&&!safeIdle())return;
    if(pdfOpen()){status('Fermez le PDF avant de relancer la mise à jour.',true);return;}
    if(!automatic)await check(true);
    if(await finishActive3007())return;
    if(!reg?.waiting||!latest||latest.release===current){await waiting();return;}
    if(!(await waiting()))return;
    if(pdfOpen()){status('Fermez le PDF avant de relancer la mise à jour.',true);return;}
    if(automatic&&(!safeIdle()||!await transfersIdle())){scheduleAutomatic();return;}
    if(!automatic&&(!await transfersIdle()||pdfOpen())){
      status('Mise à jour en attente. Terminez les saisies et les transferts en cours.',true);return;
    }
    if(!automatic&&!confirm('Enregistrez et fermez vos documents avant la mise à jour.\n\nRedémarrer CDQ maintenant ?'))return;
    applying=true;status('Installation de la mise à jour PC…',false,true);
    try{
      reg.waiting.postMessage({type:'CDQ_PC_ACTIVATE',release:latest.release});
      setTimeout(async()=>{
        if(applying&&!await finishActive3007()){
          applying=false;status('Activation non confirmée. Nouvelle vérification en cours.');void check(true);
        }
      },12000);
    }catch{applying=false;status('Activation interrompue. Réessayez.',true);}
  }
  // Registered before the legacy updater, only for the real same-origin Selector.
  window.addEventListener('message',e=>{
    const frame=document.getElementById('app');
    if(e.origin!==origin||!frame||e.source!==frame.contentWindow)return;
    const type=e.data?.type;
    if(type==='CDQ_PC_GET_STATUS'){e.stopImmediatePropagation();post();}
    else if(['CDQ_PC_CHECK','CDQ_CHECK_UPDATE'].includes(type)){e.stopImmediatePropagation();void check(true);}
    else if(['CDQ_PC_APPLY','CDQ_FORCE_UPDATE','CDQ_OPEN_SCRIPT_MANAGER'].includes(type)){e.stopImmediatePropagation();void apply();}
    else if(type==='CDQ_SELECTOR_READY'){trackFrame();post();if(!startupPending)void check();}
  },true);
  // Another window can activate the new worker, or the PDF can be opened while
// activation is in flight. An active worker no longer appears in reg.waiting.
let reloadCheck3007=false;
async function finishActive3007(){
  if(reloadCheck3007||startupPending||!latest||latest.release===current)return false;
  reloadCheck3007=true;
  const expected=latest.release;
  try{
    if(!(await activeTarget()))return false;
    if(!safeIdle()||!await transfersIdle()||!safeIdle()){
      applying=false;
      status('Mise à jour installée. CDQ redémarrera après la fermeture des documents et la fin des tâches.',true);
      return true;
    }
    if(latest?.release!==expected||!(await activeTarget())||!safeIdle())return false;
    applying=false;
    if(!reloadVerifiedTarget())status('Mise à jour installée. Rouvrez CDQ pour terminer.');
    return true;
  }catch{applying=false;return false;}
  finally{reloadCheck3007=false;}
}
if('serviceWorker' in navigator)navigator.serviceWorker.addEventListener('controllerchange',async()=>{
  if(startupPending)return;
  if(!await finishActive3007()&&applying){
    applying=false;
    status('Vérification de la version active…',true);
  }
});
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')void check();});
  window.addEventListener('online',()=>{void check(true);});
  window.addEventListener('load',()=>{if(!startupPending)void check();},{once:true});
  setInterval(()=>{trackFrame();if(document.visibilityState==='visible'){void check();scheduleAutomatic();}},60000);
  window.cdqPcUpdates={check:()=>check(true),apply,status:()=>({...state})};
  if(startupPending)void startOnLaunch();else resolveStartup();
})();

;(() => {
  if (window.top !== window) return;
  function installWindowIcon() {
    const head = document.head;
    const fallback = head.querySelector('link[rel="icon"][href^="./icons/icon-heavy-v3-192.png"]');
    if (!fallback || head.querySelector('link[data-cdq-window-icon]')) return;
    fallback.setAttribute('sizes', '192x192');
    const link = document.createElement('link');
    link.rel = 'icon';
    link.type = 'image/x-icon';
    link.setAttribute('sizes', '16x16 20x20 24x24 32x32 40x40 48x48 64x64');
    link.href = 'data:image/x-icon;base64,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';
    link.setAttribute('data-cdq-window-icon', '');
    head.append(link);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', installWindowIcon, {once:true});
  } else installWindowIcon();
})();
