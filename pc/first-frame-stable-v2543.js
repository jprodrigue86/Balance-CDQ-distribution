/* V26.52: prepare the complete local interface before revealing the Selector.
 * The same readiness barrier serves pending authorization and approved access.
 * It never restores an identity, fetches Drive data or calls preference RPCs.
 * V27.97: artwork failures degrade instead of blocking the interface, the
 * artwork the preparation already decoded is not decoded a second time, and
 * the shell names the step that actually failed (see cdq/index.html). */
(() => {
  'use strict';
  if(window.top===window)return;
  const ARM='CDQ_FIRST_FRAME_ARM_V2543',READY='CDQ_FIRST_FRAME_STABLE_V2543';
  const routes=['home','dossier','calibration','calcul','inventory','catalog','invoices','opportunities','trash'];
  const labels=['Accueil','Dossier','Calibration','Calcul','Inventaire','Catalogue','Reçus et dépenses','Opportunités','Corbeille'];
  const paints=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  const domReady=document.readyState==='loading'?new Promise(resolve=>document.addEventListener('DOMContentLoaded',resolve,{once:true})):Promise.resolve();
  const STALE=Symbol(),ART_TIMEOUT=Symbol(),FONT_ERROR=Symbol();
  let current,latest;
  const homeScope=()=>cdqAccessState+'|'+(window.cdqDriveEntryV2632?.status?.()||'pending')+'|'+(window.cdqDriveEntryV2632?.canRead()===true?String(typeof utilisateurCourantEmail==='undefined'?'':utilisateurCourantEmail).trim().toLowerCase()+'|'+String(typeof utilisateurCourantRole==='undefined'?'':utilisateurCourantRole):'locked');
  function visible(el){if(!el)return false;const s=getComputedStyle(el),r=el.getBoundingClientRect();return s.display!=='none'&&s.visibility!=='hidden'&&Number(s.opacity||1)>0&&r.width>0&&r.height>0;}
  function controls(){return [...document.querySelectorAll('#appHeader,#cdqTopActionsV2204,.bottom-nav')];}
  function urls(){
    const found=new Set();
    for(const control of controls())for(const node of [control,...control.querySelectorAll('*')]){
      if(node instanceof HTMLImageElement&&node.getAttribute('src'))found.add(node.currentSrc||node.src);
      if(node.dataset.cdqArtSrcV2685)found.add(node.dataset.cdqArtSrcV2685);
      for(const pseudo of [null,'::before','::after']){
        const style=getComputedStyle(node,pseudo);
        for(const value of new Set([style.backgroundImage,style.maskImage,style.webkitMaskImage].filter(v=>typeof v==='string')))for(const match of value.matchAll(/url\(["']?([^"')]+)["']?\)/g))found.add(new URL(match[1],location.href).href);
      }
    }
    return [...found];
  }
  function readScope(){
    try{return homeScope()+'|'+pending();}catch(_){return null;}
  }
  function check(run){
    if(run!==current||run.generation!==latest||run.scope!==readScope())throw STALE;
    if(run.scope===null)throw Error('ACCESS');
  }
  async function retryDecode(run,load){
    check(run);
    try{return await load();}
    catch(error){
      if(error?.name!=='EncodingError')throw error;
      check(run);
      await paints();
      check(run);
      return load();
    }
  }
  async function decode(run,src){
    // A single five-second budget for both attempts, including the repaint.
    let timer,stop;
    const deadline=new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(ART_TIMEOUT),5000);
      stop=()=>reject(STALE);
      run.stops.add(stop);
    });
    try{
      await Promise.race([deadline,retryDecode(run,async()=>{
        const img=new Image();
        img.src=src;
        await img.decode();
        if(!img.naturalWidth)throw Error('Image non chargée');
      })]);
    }finally{
      clearTimeout(timer);
      run.stops.delete(stop);
    }
  }
  function alreadyDecoded(src){
    // The navigation-art preparation has already decoded part of what
    // decodeAll collects: the tile images it rendered into the document, and
    // the source sheet it cut those tiles from (the sheet had to be decoded
    // to produce them). Decoding any of those a second time — the sheet
    // alone is 1.9 MB — cannot change the outcome, only burn budget.
    for(const control of controls())for(const node of [control,...control.querySelectorAll('*')]){
      if(!(node instanceof HTMLImageElement))continue;
      const current=node.currentSrc||node.src;
      if(current===src&&node.complete&&node.naturalWidth)return true;
      if(node.dataset.cdqArtSrcV2685===src&&typeof current==='string'&&current.startsWith('blob:')&&node.complete&&node.naturalWidth)return true;
    }
    return false;
  }
  function decodeAll(run){
    check(run);
    run.step='ART_SCAN';
    const sources=urls();
    run.step='ART_DECODE';
    return Promise.all(sources.map(src=>{
      if(alreadyDecoded(src))return Promise.resolve();
      if(!run.decoded.has(src))run.decoded.set(src,decode(run,src));
      return run.decoded.get(src);
    }));
  }
  function snapshot(){
    const deadlines=window.cdqCanOpenDeadlinesV3059?.()===true;
    const nav=[...document.querySelectorAll('.bottom-nav > .bottom-nav-item')]
      .filter(button=>deadlines||!button.matches('button[data-open-deadlines]'));
    const locked=document.documentElement.dataset.cdqWorkspaceUnlocked==='false'&&document.documentElement.dataset.cdqConnectingV2648!=='true';
    const laidOut=el=>!!el&&getComputedStyle(el).display!=='none'&&el.getBoundingClientRect().width>0&&el.getBoundingClientRect().height>0;
    const shown=locked?laidOut:visible;
    // 27.94: accept Settings and user-customized order; reject duplicates/unknown routes.
    const expected=new Map(routes.map((route,i)=>[route,labels[i]]));
    // Échéance opens its own dialog; workspace routes handle the other buttons.
    if(deadlines)expected.set('deadlines','Échéance');
    // The authenticated team rail may attach before the first stable frame.
    // Only its original home command receives the Étalonnage caption.
    if(!locked&&cdqAccessState==='ready'&&window.cdqDriveEntryV2632?.canRead()===true
      &&window.cdqTerrainNav?.routes?.().includes('day')
      &&nav.some(b=>b.matches('button.home-nav-button[data-workspace-route="home"][data-cdq-etal][data-terrain-icon="calibration"]'))){
      expected.set('home','Étalonnage');
    }
    const keyOf=button=>button.matches('button[data-open-deadlines]') && !button.dataset.workspaceRoute
      ? 'deadlines' : button.dataset.workspaceRoute;
    if(nav.some(button=>button.dataset.workspaceRoute==='settings'))expected.set('settings','Réglages');
    // Le refus Drive garde les commandes dans le DOM pour pouvoir les
    // rétablir. Vérifier leur absence visuelle et les trois commandes utiles.
    const restricted=document.documentElement.hasAttribute?.('data-cdq-drive-restricted')
      &&cdqAccessState==='ready'&&window.cdqDriveEntryV2632?.canRead()===false
      &&['denied','error'].includes(window.cdqDriveEntryV2632.status());
    const terrain=document.querySelector?.('.bottom-nav')?.dataset.cdqMenuRole==='terrain';
    function available(button){
      const key=keyOf(button);
      if((restricted&&!['home','calcul','settings'].includes(key))||(terrain&&key==='opportunities')){
        return !laidOut(button);
      }
      return shown(button)&&shown(button.querySelector('small'))&&(!restricted||!button.disabled);
    }
    function restrictedReady(){
      if(!restricted)return true;
      const card=document.getElementById('cdqDriveStatusV2632');
      const retry=card?.querySelector('button');
      const settings=nav.find(b=>keyOf(b)==='settings')||document.getElementById('cdqPcSettingsNavV2871');
      return shown(card)&&shown(retry)&&!retry.disabled&&shown(settings)&&!settings.disabled
        &&shown(settings.querySelector('small'))&&settings.querySelector('small').textContent.trim()==='Réglages';
    }
    const ready=nav.length===expected.size&&restrictedReady()
      &&new Set(nav.map(keyOf)).size===nav.length
      &&nav.every(button=>expected.has(keyOf(button))
        &&available(button)
        &&button.querySelector('small')?.textContent.trim()===expected.get(keyOf(button))
        &&button.querySelector(':scope > span'))
      &&(() => {
        const topActions=[...document.querySelectorAll('#cdqTopActionsV2204 > button')];
        const portal=topActions.filter(button=>button.id==='cdqClientPortalButton20261028');
        // Four original actions plus one optional client portal.
        // A missing optional portal must not make all CDQ inaccessible.
        return portal.length<=1&&topActions.length===4+portal.length;
      })();
    // Only command geometry and artwork take part in the stability barrier.
    // Header clocks, activity text and animated status classes must not restart
    // it. Readiness above still requires the exact navigation and permissions.
    const signature=controls().map(control=>[control,...control.querySelectorAll('button,.bottom-nav-item,.bottom-nav-item > small,.bottom-nav-item > span')].map(node=>{
      const r=node.getBoundingClientRect(),s=getComputedStyle(node);
      return [node.tagName,node.id,node.dataset.workspaceRoute,node.getAttribute('src'),...['x','y','width','height'].map(key=>Math.round(r[key]*2)/2),s.font,s.display,s.visibility,s.backgroundImage].join('|');
    }).join('~')).join('##');
    return {ready,signature};
  }
  const events=['cdq:access-state-v2527','cdq:access-ready','cdq:drive-ready-v2632','cdq:drive-cleared-v2632','cdq:drive-settled-v2927'];
  const pending=()=>typeof cdqAccessState!=='undefined'&&(cdqAccessState==='pending'||cdqAccessState==='ready'&&window.cdqDriveEntryV2632?.status?.()==='pending');
  async function permissionsReady(run){
    while(pending()){
      await new Promise(resolve=>{
        const timer=setTimeout(resolve,1000);
        run.wake=()=>{clearTimeout(timer);resolve();};
      });
      run.wake=null;
      check(run);
    }
  }
  async function prepare(run){
    // DOMContentLoaded includes completion of the deferred navigation modules.
    await domReady;
    run.step='ACCESS';
    check(run);
    run.step='NAV';
    if(!window.cdqWorkspaceV2638?.prepareNavigation||!window.cdqCalibrationV2565?.prepareNavigation||!window.cdqIconThemesV2514?.refresh)throw Error('Navigation indisponible');
    window.cdqWorkspaceV2638.prepareNavigation();
    window.cdqIconThemesV2514.refresh();
    window.cdqCalibrationV2565.prepareNavigation();
    window.cdqWorkspaceV2638.prepareNavigation();
    window.cdqMobileLayout?.apply?.();
    // Fetch and decode the complete selected artwork while the current account
    // and its Drive access are being checked. The final barrier still verifies
    // the actual palette, labels and geometry before revealing anything.
    check(run);
    run.step='FONTS';
    const fonts=Promise.resolve(document.fonts?.ready).catch(()=>{throw FONT_ERROR;});
    run.step='ART_PREP';
    const artwork=paints().then(async()=>{
      await retryDecode(run,()=>window.cdqPrepareNavigationArtV2685());
      return decodeAll(run);
    }).catch(error=>{
      // Artwork is decorative: a theme image that cannot be prepared must
      // not block the whole interface. Remember the failure and let the
      // barrier finish in degraded mode (flag set in finish). A scope
      // change (STALE) still aborts the run.
      if(error===STALE)throw error;
      run.artError=error;
    });
    await Promise.all([artwork,fonts]);
    check(run);
    run.step='GEOMETRY';
    await paints();
    check(run);
    const prepared=snapshot();
    run.step='ACCESS';
    await permissionsReady(run);
    check(run);
    run.step='HOME';
    await window.cdqStartupPerformanceV2751.waitForHomeClients();
    check(run);
    let last=prepared.ready?prepared.signature:'',started=performance.now();
    for(;;){
      await decodeAll(run).catch(error=>{
        if(error===STALE)throw error;
        if(!run.artError)run.artError=error;
      });
      check(run);
      run.step='GEOMETRY';
      await paints();
      check(run);
      run.step='HOME';
      await window.cdqStartupPerformanceV2751.waitForHomeClients();
      check(run);
      run.step='GEOMETRY';
      const state=snapshot();
      if(!state.ready){
        if(performance.now()-started>10000){run.step='UI_INCOMPLETE';throw Error(run.step);}
        last='';continue;
      }
      if(state.signature===last)return;
      if(performance.now()-started>10000){run.step='UI_UNSTABLE';throw Error(run.step);}
      last=state.signature;
    }
  }
  function stop(run){
    run.wake?.();
    for(const cancel of run.stops)cancel();
  }
  function reset(){
    delete document.documentElement.dataset.cdqStartupReadyV2652;
    delete document.documentElement.dataset.cdqStartupArtworkDegradedV2797;
  }
  function announce(run){
    parent.postMessage({type:READY,generation:run.generation,state:cdqAccessState},location.origin);
  }
  function finish(run,ok,error){
    // The only commit point. Never transfer a result between scopes.
    if(run!==current||run.generation!==latest)return;
    const scope=readScope();
    if(error===STALE||scope!==run.scope){
      launch(scope,run.armed);
      return;
    }
    if(!ok){
      current=null;
      stop(run);
      const reason=error===ART_TIMEOUT?'ART_TIMEOUT':error===FONT_ERROR?'FONTS':run.step;
      if(reason==='ART_TIMEOUT'||reason==='ART_DECODE')document.documentElement.dataset.cdqStartupArtworkDegradedV2797='true';
      parent.postMessage({type:'CDQ_INTERFACE_FAILED_V2652',reason,generation:run.generation,state:cdqAccessState},location.origin);
      run.reject(Error(reason));
      return;
    }
    run.ready=true;
    document.documentElement.dataset.cdqStartupReadyV2652='true';
    // Degraded mode, wired at last: the interface opens even though some
    // theme artwork could not be prepared; the flag says so, and the art
    // module keeps preparing and repainting icons in the background.
    if(run.artError)document.documentElement.dataset.cdqStartupArtworkDegradedV2797='true';
    if(run.armed)announce(run);
    run.resolve();
  }
  function launch(scope,armed){
    const previous=current;
    if(previous?.armed&&!previous.ready)armed=true;
    const run={generation:latest,scope,armed,step:'DOM',stops:new Set(),decoded:new Map()};
    run.promise=new Promise((resolve,reject)=>{run.resolve=resolve;run.reject=reject;});
    current=run;
    reset();
    if(previous&&!previous.ready){
      // Local waiters follow the new barrier, not the abandoned operation.
      previous.resolve(run.promise);
      stop(previous);
    }
    prepare(run).then(()=>finish(run,true),error=>finish(run,false,error));
    return run.promise;
  }
  function request(armed){
    const scope=readScope(),run=current;
    if(!run||run.generation!==latest||run.scope!==scope)return launch(scope,armed);
    if(armed){
      if(run.ready)announce(run);
      else run.armed=true;
    }
    return run.promise;
  }
  function wait(){return request(false);}
  window.cdqStartupFrameV2652={wait};
  function accessChanged(){
    const run=current;
    if(!run)return;
    const scope=readScope();
    if(scope===run.scope){run.wake?.();return;}
    if(run.ready){current=null;reset();return;}
    launch(scope,run.armed);
  }
  for(const name of events)window.addEventListener(name,accessChanged);
  addEventListener('message',event=>{
    if(event.source!==parent||event.origin!==location.origin||event.data?.type!==ARM)return;
    const generation=Number(event.data.generation)||0;
    if(!Number.isFinite(generation)||(latest!==undefined&&generation<latest))return;
    latest=generation;
    request(true).catch(()=>{});
  });
})();
