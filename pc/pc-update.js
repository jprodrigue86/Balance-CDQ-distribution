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
  let androidCheck={busy:false,message:''};
  function androidControls(center){
    let button=center.querySelector('#cdqCompareAndroid3096');
    if(!button){
      const actions=center.querySelector('.cdq-update-actions');
      if(!actions)return;
      button=document.createElement('button');
      button.id='cdqCompareAndroid3096';button.type='button';
      button.textContent='Vérifier avec Android';
      button.title='Comparer avec la version Android publiée pour l’équipe';
      button.addEventListener('click',compareAndroid);
      actions.append(button);
    }
    button.disabled=androidCheck.busy;
    let info=center.querySelector('#cdqCompareResult3096');
    if(!info){
      info=document.createElement('div');info.id='cdqCompareResult3096';
      info.setAttribute('role','status');center.append(info);
    }
    info.hidden=!androidCheck.message;
    text(info,androidCheck.message);
  }
  // Le manifeste Android est à la racine de la distribution. Il ne décrit
  // pas les installations individuelles. Aucune URL d'APK n'est utilisée.
  async function compareAndroid(){
    if(androidCheck.busy)return;
    androidCheck={busy:true,message:'Vérification de la version Android publiée…'};
    render();
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
    try{
      // Le résumé de l’APK vérifié est publié avec la version PC, dans le périmètre autorisé.
      const response=await fetch(new URL('release.json',canonicalBase),
        {cache:'no-store',credentials:'omit',redirect:'error',signal:controller.signal});
      if(!response.ok)throw Error();
      const release=await response.json(),meta=release?.androidRelease;
      if(release?.published!==true||release.candidateOnly!==false||release.channel!=='production'||
         release.platform!=='pc-pwa'||release.version!==meta?.versionName||release.versionCode!==meta?.versionCode||
         meta?.channel!=='stable'||typeof meta.versionName!=='string'||
         !/^[1-9]\d\.\d{2}$/.test(meta.versionName)||
         meta.versionCode!==Number(meta.versionName.replace('.',''))||
         !/^[0-9a-f]{64}$/.test(meta.sha256))throw Error();
      androidCheck.message='PC installé '+version+' · Android publié '+meta.versionName+
        (version===meta.versionName?' · Même version.':' · Versions différentes.');
    }catch{
      androidCheck.message='Version Android publiée indisponible. Vérifie la connexion et réessaie.';
    }finally{
      clearTimeout(timer);androidCheck.busy=false;render();
    }
  }
  function render(){
    scheduled=false;
    const center=document.querySelector('.cdq-update-center');
    if(center){
      androidControls(center);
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
          if(latest.channel!=='production'||latest.pcOrigin!==origin||latest.platform!=='pc-pwa'||latest.published!==true||latest.candidateOnly!==false||!Number.isSafeInteger(latest.versionCode)||latest.versionCode<3106||!/^[a-f0-9]{64}$/.test(latest.release)||typeof latest.version!=='string')throw Error('Informations de mise à jour invalides.');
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
