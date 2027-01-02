/* V25.45 — faster client opening/rendering + integrated mobile progress.
 * Keeps V25.43 startup/biometric/icon stabilization unchanged.
 * - Recent client caches are warmed from IndexedDB after unlock.
 * - A client tap shares one local-cache read and one server request.
 * - If IndexedDB is slow/missing, the optimized server read starts after a
 *   short grace period instead of waiting for the local miss to finish.
 * - The existing global progress control is mounted in normal mobile flow,
 *   immediately before the client file list, instead of floating over content.
 */
(() => {
  'use strict';

  if(window.cdqClientSpeedV2544)return;

  const HOT_LIMIT=5;
  const SERVER_GRACE_MS=110;
  const warmJobs=new Map();
  const serverJobs=new Map();
  let prewarmBatch=null,accessGeneration=0;

  const account=()=>String(typeof utilisateurCourantEmail!=='undefined'?utilisateurCourantEmail:'').trim().toLowerCase();
  const client=()=>String(typeof compagnieSelectionnee!=='undefined'?compagnieSelectionnee:'');
  const ready=()=>String(typeof cdqAccessState!=='undefined'?cdqAccessState:'')==='ready'&&!!account()&&(!window.cdqDriveEntryV2632||window.cdqDriveEntryV2632.canRead());

  function storageKey(){
    return 'cdqRecentClientsV2544:'+(account()||'sans-compte');
  }

  function recentIds(){
    try{
      const a=JSON.parse(localStorage.getItem(storageKey())||'[]');
      return Array.isArray(a)?a.map(String).filter(Boolean).slice(0,HOT_LIMIT):[];
    }catch(_){return [];}
  }

  function remember(id){
    id=String(id||'');if(!id||!ready())return;
    try{
      const next=[id,...recentIds().filter(x=>x!==id)].slice(0,HOT_LIMIT);
      localStorage.setItem(storageKey(),JSON.stringify(next));
    }catch(_){}
  }

  function sameAccess(email,generation){return generation===accessGeneration&&ready()&&account()===email;}
  function current(id,email,generation=accessGeneration){
    return sameAccess(email,generation)&&client()===String(id);
  }

  function folderGeneration(id){return cdqFolderGenerationV20261115.get(String(id))||0;}
  function serverKey(id,email){return JSON.stringify([email,String(id),folderGeneration(id)]);}

  function clearMessage(){
    const message=document.getElementById('message');
    if(message&&/Chargement des fichiers/i.test(String(message.textContent||''))){
      message.textContent='';
      message.className='message';
    }
  }

  function displayCached(id,email){
    if(!current(id,email))return false;
    const content=(typeof cacheContenuCompagnies!=='undefined'&&cacheContenuCompagnies[String(id)]);
    if(!content)return false;
    afficherContenu(content);
    clearMessage();
    const k=serverKey(id,email);
    if(!serverJobs.has(k)&&typeof planifierActualisationCompagnie==='function'){
      planifierActualisationCompagnie(
        String(id),
        Number((typeof cacheDerniereVerificationCompagnies!=='undefined'?cacheDerniereVerificationCompagnies[String(id)]:0)||0)
      );
    }
    return true;
  }

  function warm(id,email=account()){
    id=String(id||'');
    if(!id||!email||!ready()||account()!==email)return Promise.resolve(null);
    if((typeof cacheContenuCompagnies!=='undefined'&&cacheContenuCompagnies[id])){
      return Promise.resolve({
        contenu:cacheContenuCompagnies[id],
        verifiedAt:Number((typeof cacheDerniereVerificationCompagnies!=='undefined'?cacheDerniereVerificationCompagnies[id]:0)||0)
      });
    }
    const key=serverKey(id,email),generation=accessGeneration;
    if(warmJobs.has(key))return warmJobs.get(key);
    if(typeof lireCachePersistantClient!=='function')return Promise.resolve(null);

    const job=Promise.resolve()
      .then(()=>lireCachePersistantClient(id))
      .then(record=>{
        if(!sameAccess(email,generation)||key!==serverKey(id,email))return null;
        if(record?.contenu&&cacheContenuCompagnies[id]&&Number(cacheDerniereVerificationCompagnies[id]||0)>=Number(record.verifiedAt||0))return {contenu:cacheContenuCompagnies[id],verifiedAt:cacheDerniereVerificationCompagnies[id]};
        if(record?.contenu){
          cacheContenuCompagnies[id]=record.contenu;
          cacheDerniereVerificationCompagnies[id]=Number(record.verifiedAt)||0;
        }
        return record||null;
      })
      .catch(()=>null)
      .finally(()=>{if(warmJobs.get(key)===job)warmJobs.delete(key);});
    warmJobs.set(key,job);
    return job;
  }

  function requestServer(id,email=account()){
    id=String(id||'');
    if(!id||!email||!ready()||account()!==email)return Promise.resolve(null);
    const key=serverKey(id,email),generation=accessGeneration;
    if(serverJobs.has(key))return serverJobs.get(key);

    const job=new Promise((resolve,reject)=>{
      try{
        cdqApiRun()
          .withSuccessHandler(resolve)
          .withFailureHandler(reject)
          .obtenirContenuClientOptimise(id,false);
      }catch(error){reject(error);}
    }).then(result=>{
      if(!sameAccess(email,generation)||key!==serverKey(id,email))return null;
      let content=result&&result.contenu?result.contenu:result;
      const verifiedAt=result&&result.genereLe?Number(result.genereLe):Date.now();
      const source=result&&result.source?String(result.source):'drive';
      if(!content)return null;
      const cached=cacheContenuCompagnies[id], latest=Number(cacheDerniereVerificationCompagnies[id]||0);
      if(cached && result?.genereLe && latest>verifiedAt){
        if(current(id,email,generation)){afficherContenu(cached);clearMessage();}
        if(source==='cache' && typeof planifierActualisationCompagnie==='function')planifierActualisationCompagnie(id,latest);
        return cached;
      }

      if(window.cdqInstantFiles2530?.overlay){
        content=window.cdqInstantFiles2530.overlay(id,content);
      }
      const old=(typeof cacheContenuCompagnies!=='undefined'&&cacheContenuCompagnies[id]);
      if(old&&window.cdqMergeClientV2527){
        content=window.cdqMergeClientV2527(old,content);
      }

      cacheContenuCompagnies[id]=content;
      cacheDerniereVerificationCompagnies[id]=verifiedAt;
      try{sauvegarderCachePersistantClient(id,content,verifiedAt);}catch(_){}

      if(current(id,email)){
        afficherContenu(content);
        clearMessage();
      }
      if(source==='cache'&&typeof planifierActualisationCompagnie==='function'){
        setTimeout(()=>{
          if(sameAccess(email,generation)){
            planifierActualisationCompagnie(id,verifiedAt);
          }
        },0);
      }
      return content;
    }).catch(error=>{
      if(!sameAccess(email,generation)||key!==serverKey(id,email))return null;
      if(current(id,email,generation)&&!(typeof cacheContenuCompagnies!=='undefined'&&cacheContenuCompagnies[id])){
        afficherErreur(error);
      }else{
        try{console.log('Chargement client V25.45 :',error);}catch(_){}
      }
      return null;
    }).finally(()=>{if(serverJobs.get(key)===job)serverJobs.delete(key);});

    serverJobs.set(key,job);
    return job;
  }

  async function loadClient(){
    if(typeof compagnieSelectionnee==='undefined'||!compagnieSelectionnee)return;
    const id=client(),email=account(),generation=accessGeneration;
    if(!id||!email||!ready())return;
    const provisional=window.cdqOfflineProvisionalV3025===true;
    const grant=provisional&&window.cdqDriveEntryV2632?.offlineGrantV3025?.();
    const choice=provisional&&cdqChoiceEpochField;
    let windowReady=!!window.cdqClientDayCacheV2746?.peek(id),serverStarted=false,serverContent=null,serverVerifiedAt=0;
    const startServer=()=>{
      if(provisional||serverStarted||!current(id,email,generation)||(windowReady&&cacheContenuCompagnies[id]))return;
      serverStarted=true;
      requestServer(id,email).then(content=>{
        if(!current(id,email,generation)||!content)return;
        serverContent=content;serverVerifiedAt=Number(cacheDerniereVerificationCompagnies[id]||0);
      });
    };
    // Start the network fallback before a blocked cache-window read or write.
    const timer=setTimeout(startServer,SERVER_GRACE_MS);
    if(!windowReady){
      try{await window.cdqClientDayCacheV2746?.open(id);}catch(_){ }
    }
    if(!current(id,email,generation)){clearTimeout(timer);return;}
    windowReady=true;
    remember(id);
    // Expiring the previous window may finish after the fresh server response.
    // Restore only that response, never a rejected/expired disk snapshot.
    if(serverContent&&!cacheContenuCompagnies[id]){
      cacheContenuCompagnies[id]=serverContent;
      cacheDerniereVerificationCompagnies[id]=serverVerifiedAt;
    }
    if(cacheContenuCompagnies[id]){
      clearTimeout(timer);displayCached(id,email);return;
    }
    if(window.cdqActivityStatusV2745?.startFolder)window.cdqActivityStatusV2745.startFolder();
    else if(typeof afficherMessage==='function')afficherMessage('Chargement des fichiers...',false);
    // The network fallback may have started while IndexedDB opened its cache window.
    // A slow connection must not hide an authorized copy already on this device.
    warm(id,email).then(record=>{
      clearTimeout(timer);
      if(!current(id,email,generation))return;
      if(record?.contenu||cacheContenuCompagnies[id]){
        if(!serverContent||serverContent!==cacheContenuCompagnies[id])displayCached(id,email);
        return;
      }
      if(provisional){
        if(choice!==cdqChoiceEpochField||!grant||grant!==window.cdqDriveEntryV2632?.offlineGrantV3025?.())return;
        clearMessage();
        return window.cdqOffline24.afficherCopiesPreparees(id,grant).catch(error=>{
          if(current(id,email,generation)&&choice===cdqChoiceEpochField&&grant===window.cdqDriveEntryV2632?.offlineGrantV3025?.())afficherErreur(error);
        });
      }
      startServer();
    }).catch(()=>{clearTimeout(timer);startServer();});
  }

  function prewarm(){
    if(!ready())return Promise.resolve();
    const email=account();
    const ids=recentIds().filter(id=>!(typeof cacheContenuCompagnies!=='undefined'&&cacheContenuCompagnies[id]));
    if(!ids.length)return Promise.resolve();
    if(prewarmBatch)return prewarmBatch;

    const job=Promise.all(ids.map(id=>warm(id,email))).finally(()=>{if(prewarmBatch===job)prewarmBatch=null;});
    prewarmBatch=job;
    return job;
  }

  function mobile(){
    const root=document.documentElement;
    return root.classList.contains('android')||root.classList.contains('ios')||root.classList.contains('mobile-device');
  }

  function mountProgress(){
    if(!mobile())return;
    const box=document.getElementById('cdqGlobalProgressV2293');
    if(!box)return;
    const tasks=window.cdqPendingTasksV20261112;
    if(typeof tasks?.placeActivity==='function'){
      tasks.placeActivity(box);
      // The task control owns its layout; keep these mobile styles for the fallback only.
      const legacy=box.parentNode?.id==='cdqSendPendingOpenV20261112'?'0':'1';
      if(box.dataset.cdqIntegratedV2544!==legacy)box.dataset.cdqIntegratedV2544=legacy;
      return;
    }
    const files=document.getElementById('filesContainer');
    if(!files||!files.parentNode)return;
    box.dataset.cdqIntegratedV2544='1';
    if(box.parentNode!==files.parentNode||box.nextSibling!==files){
      files.parentNode.insertBefore(box,files);
    }
  }

  function installProgressStyle(){
    if(document.getElementById('cdqProgressIntegratedV2544'))return;
    const style=document.createElement('style');
    style.id='cdqProgressIntegratedV2544';
    style.textContent=`
html:is(.android,.ios,.mobile-device) #cdqGlobalProgressV2293[data-cdq-integrated-v2544="1"]{
  position:relative!important;right:auto!important;bottom:auto!important;left:auto!important;
  z-index:2!important;width:100%!important;min-width:0!important;max-width:none!important;
  box-sizing:border-box!important;margin:2px 0 8px!important;padding:4px 5px 6px!important;
  border:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;
  transform:none!important;pointer-events:none!important;
}
html:is(.android,.ios,.mobile-device) #cdqGlobalProgressV2293[data-cdq-integrated-v2544="1"]:not(.show){
  display:none!important;
}
html:is(.android,.ios,.mobile-device) #cdqGlobalProgressV2293[data-cdq-integrated-v2544="1"].show:not([hidden]){
  display:block!important;opacity:1!important;transform:none!important;
}
html:is(.android,.ios,.mobile-device) #cdqGlobalProgressV2293[data-cdq-integrated-v2544="1"] .cdq-progress-head{
  padding:0 3px 3px!important;gap:8px!important;
}
html:is(.android,.ios,.mobile-device) #cdqGlobalProgressV2293[data-cdq-integrated-v2544="1"] .cdq-progress-label{
  font-size:11px!important;font-weight:750!important;color:#cdd9e3!important;
}
html:is(.android,.ios,.mobile-device) #cdqGlobalProgressV2293[data-cdq-integrated-v2544="1"] .cdq-progress-pct{
  font-size:11px!important;min-width:34px!important;color:#d9f8ff!important;
}
html:is(.android,.ios,.mobile-device) #cdqGlobalProgressV2293[data-cdq-integrated-v2544="1"] .cdq-progress-track{
  height:5px!important;margin-top:1px!important;border-radius:999px!important;
  background:rgba(139,160,178,.22)!important;
}
html:is(.android,.ios,.mobile-device) #cdqGlobalProgressV2293[data-cdq-integrated-v2544="1"] .cdq-progress-fill{
  border-radius:999px!important;background:#269dff!important;
}
html:is(.android,.ios,.mobile-device) #cdqGlobalProgressV2293[data-cdq-integrated-v2544="1"].failed .cdq-progress-fill{
  background:#ff6969!important;
}
`;
    document.head.appendChild(style);
  }

  installProgressStyle();
  mountProgress();
  new MutationObserver(mountProgress).observe(document.body,{childList:true,subtree:true});

  document.addEventListener('pointerdown',event=>{
    const row=event.target?.closest?.('.company-item');
    if(!row||row.classList.contains('company-reset-item'))return;
    let id=String(row.dataset.companyId||'');
    if(!id&&typeof toutesLesCompagnies!=='undefined'){
      const name=String(row.textContent||'').replace(/\s+/g,' ').trim();
      const match=(toutesLesCompagnies||[]).find(c=>String(c?.nom||'').replace(/\s+/g,' ').trim()===name);
      id=String(match?.id||'');
      if(id)row.dataset.companyId=id;
    }
    if(id&&ready())warm(id,account());
  },true);

  window.addEventListener('cdq:access-ready',()=>setTimeout(prewarm,30));
  window.addEventListener('cdq:drive-ready-v2632',()=>setTimeout(prewarm,30));
  function resetAccess(){accessGeneration++;warmJobs.clear();serverJobs.clear();prewarmBatch=null;}
  window.addEventListener('cdq:drive-cleared-v2632',resetAccess);
  window.addEventListener('cdq:access-state-v2527',event=>{
    if(event.detail==='ready')setTimeout(prewarm,30);
    else resetAccess();
  });

  // Replace only the client-list loading path. Startup, authentication,
  // rendering, file opening and the V25.43 first-frame gate remain untouched.
  if(typeof window.chargerFichiers==='function'){
    window.chargerFichiers=loadClient;
    try{chargerFichiers=loadClient;}catch(_){}
  }
  if(typeof window.chargerContenuServeurRapide==='function'){
    window.chargerContenuServeurRapide=function(id){return requestServer(id,account());};
    try{chargerContenuServeurRapide=window.chargerContenuServeurRapide;}catch(_){}
  }

  window.cdqClientSpeedV2544={
    warm,requestServer,prewarm,mountProgress,remember,
    state:{warmJobs,serverJobs},
    version:'25.45'
  };

  setTimeout(prewarm,80);
})();
