(function(){
'use strict';
// One request budget shared by foreground actions and speculative reads.
function createRpcBudgetV2751({limit=3,backgroundLimit=1,context=()=>'',defer=queueMicrotask,trace=()=>{}}={}){
  const queue=[];let running=0,normalRunning=0,backgroundRunning=0,sequence=0,dispatchCount=0,priority='foreground',scheduled=false;
  function pump(){scheduled=false;
    while(running<limit){
      // Age by actual dispatches so repeated clicks cannot indefinitely pass a
      // waiting write or receipt check. No active request is cancelled.
      const rank=job=>Math.max(-1,job.rank-Math.floor((dispatchCount-job.enqueuedAt)/3));
      queue.sort((a,b)=>rank(a)-rank(b)||a.sequence-b.sequence);
      const index=queue.findIndex(job=>(job.interactive||job.confirmation||normalRunning<Math.max(1,limit-1))&&(job.confirmation||job.priority!=='background'||backgroundRunning<backgroundLimit));if(index<0)break;
      const job=queue.splice(index,1)[0];job.detachAbort?.();if(job.owner!==context()||!job.valid()||job.signal?.aborted){trace(job.sequence,'settled',job.label);job.reject(Error('Le compte ou l’accès a changé.'));continue;}
      running++;dispatchCount++;if(!job.interactive&&!job.confirmation)normalRunning++;if(job.priority==='background'&&!job.confirmation)backgroundRunning++;trace(job.sequence,'dispatch',job.label);
      Promise.resolve().then(()=>{if(job.owner!==context()||!job.write&&(!job.valid()||job.signal?.aborted))throw Error('Le compte ou l’accès a changé.');return job.send();}).then(job.resolve,job.reject).finally(()=>{running--;if(!job.interactive&&!job.confirmation)normalRunning--;if(job.priority==='background'&&!job.confirmation)backgroundRunning--;trace(job.sequence,'settled',job.label);schedule();});
    }
  }
  function schedule(){if(!scheduled){scheduled=true;defer(pump);}}
  // Reserve one slot for a click or an actual receipt check while uploads run.
  // Aging gives queued writes and confirmations a turn under sustained reads.
  function run(send,{kind=priority,write=false,maintenance=false,interactive=false,confirmation=false,label='rpc',traceId,readKey='',valid=()=>true,signal=null}={}){if(maintenance)kind='background';else if(write)kind='foreground';interactive=interactive&&kind==='foreground'&&!write;confirmation=confirmation&&!write&&!maintenance;return new Promise((resolve,reject)=>{
    if(signal?.aborted){reject(Object.assign(Error('Lecture annulée.'),{name:'AbortError',code:'READ_CANCELLED'}));return;}
    const id=traceId??sequence++,job={send,resolve,reject,owner:context(),priority:kind,write,maintenance,interactive,confirmation,label,valid,signal,readKey:write?'':readKey,rank:interactive?-1:confirmation?0:maintenance?2:write?0:kind==='background'?2:1,sequence:id,enqueuedAt:dispatchCount};
    if(signal){const abort=()=>{const index=queue.indexOf(job);if(index<0)return;queue.splice(index,1);job.detachAbort();trace(id,'settled',label);reject(Object.assign(Error('Lecture annulée.'),{name:'AbortError',code:'READ_CANCELLED'}));schedule();};job.detachAbort=()=>signal.removeEventListener('abort',abort);signal.addEventListener('abort',abort,{once:true});}
    trace(id,'queued',label);queue.push(job);schedule();});}
  // Promote the already coalesced read in this queue, without a second RPC.
  // Running jobs retain their dispatch classification for correct accounting.
  function promote(readKey){const matches=queue.filter(item=>readKey&&item.readKey===readKey&&item.owner===context()&&item.valid()&&!item.signal?.aborted);for(const job of matches){job.priority='foreground';job.interactive=true;job.rank=-1;trace(job.sequence,'promoted',job.label);}if(matches.length)schedule();return !!matches.length;}
  function withPriority(kind,fn){const prior=priority;priority=kind;try{return fn();}finally{priority=prior;}}
  return {run,promote,withPriority,state:()=>({running,normalRunning,backgroundRunning,queued:queue.length})};
}

// The permission event can precede creation of the clients promise. Recheck
// both owner and promise, rather than awaiting undefined or a prior account.
async function waitForHomeClientsV2751({allowed,owner,promise,loadedOwner,delay=()=>new Promise(resolve=>setTimeout(resolve,20))}){
  while(allowed()){
    const email=owner(),ready=promise();
    if(!email)return;
    if(!ready){await delay();continue;}
    const result=await Promise.race([Promise.resolve(ready).then(value=>({value}),error=>({error})),delay().then(()=>null)]);
    if(!allowed())return;
    if(email!==owner()||ready!==promise())continue;
    if(result?.error)throw result.error;
    if(result?.value?.ok===false)throw Error('Impossible de charger les compagnies. Réessayez.');
    if(result?.value?.ok&&String(result.value.email||'').trim().toLowerCase()===email&&loadedOwner()===email)return result.value;
    await delay();
  }
}

function createLazyPageV2751({load,current,owner=()=>'',report=()=>{}}){
  let loading=null,epoch=0;
  function ensure(){if(!loading){loading=Promise.resolve().then(load).then(()=>{const target=current();if(!target)throw Error('Section indisponible. Réessayez.');return target;}).catch(error=>{loading=null;throw error;});}return loading;}
  function call(method,args=[],{visible=false,stillCurrent}={}){
    const token=visible?++epoch:epoch,account=owner();
    return ensure().then(target=>{
      if(account!==owner()||token!==epoch||(stillCurrent&&!stillCurrent()))return;
      return target[method]?.(...args);
    });
  }
  const visible=method=>(...args)=>{const account=owner();return call(method,args,{visible:true}).catch(error=>{if(account===owner())report(error);});};
  // L’onglet présente lui-même l’erreur. Les autres appels conservent leur gestionnaire.
  const resumeForNavigation=stillCurrent=>call('resume',[],{visible:true,stillCurrent});
  return {cdqLazyV2751:true,ensure,resumeForNavigation,open:visible('open'),resume:visible('resume'),toggle:visible('toggle'),openArticle:visible('openArticle'),close:()=>{epoch++;current()?.close?.();},snapshot:()=>current()?.snapshot?.()||null,
    cachedRead:(...args)=>call('cachedRead',args),refresh:(...args)=>call('refresh',args),refreshQuiet:(...args)=>call('refreshQuiet',args),applyZohoMeta:(...args)=>call('applyZohoMeta',args)};
}

// Preserve the callback runner protocol; defer only its final dispatch. The
// original runner still owns session routing and all access checks.
function wrapRpcRunnerV2751(original,budget,{report=()=>{}}={}){
  let transportSequence=0;
  function wrapped(){let success,failure,userObject,started,readSignal=null,interactiveRead=false,hasUser=false,proxy;
    proxy=new Proxy({}, {get(_,name){
      if(name==='withStartHandler')return fn=>(started=fn,proxy);
      if(name==='withInteractiveReadV2893')return ()=>{interactiveRead=true;return proxy;};
      if(name==='withQueuedReadSignalV2792')return signal=>(readSignal=signal,proxy);
      if(name==='withSuccessHandler')return fn=>(success=fn,proxy);
      if(name==='withFailureHandler')return fn=>(failure=fn,proxy);
      if(name==='withUserObject')return value=>(userObject=value,hasUser=true,proxy);
      if(typeof name!=='string'||name==='then')return undefined;
      return(...args)=>{const ok=success,fail=failure,value=userObject,hasValue=hasUser,onStart=started,traceId=++transportSequence;
        // Only these idempotent reads can be removed before dispatch; never a write.
        const cancellable=/^(?:obtenirMetaFichier|obtenirContenuClientOptimise|obtenirContenuDossierParesseux|obtenirPdfLecteurCDQV2520|cdqReadPdfDirectV20261114|obtenirChunkDocumentPdfCDQ|obtenirMetaDocumentPdfCDQ|obtenirMetaFichier|obtenirDossiersClients|cdqLireConformiteRapportV2775|obtenirSnapshotGoogleSheetHorsLigne|cdqEtatListeBalanceV2638)$/.test(name)||name==='cdqReportEngineV2754'&&String(args[0])==='readMany',signal=cancellable?readSignal:null;
        const label=name==='cdqReportEngineV2754'?name+':'+String(args[0]||'').replace(/[^a-zA-Z]/g,'').slice(0,20):name;
        const send=()=>new Promise((resolve,reject)=>{
          // A queued read may be cancelled. Once sent, GAS has no cancellation
          // protocol: retain its slot until its actual result/transport timeout.
          if(signal?.aborted){reject(Object.assign(Error('Lecture annulée.'),{name:'AbortError',code:'READ_CANCELLED'}));return;}
          try{onStart?.();let runner=original().withSuccessHandler((...values)=>resolve(values)).withFailureHandler((...values)=>reject({rpcValues:values}));if(hasValue)runner=runner.withUserObject(value);const previous=window.cdqRpcDispatchTraceV2765;window.cdqRpcDispatchTraceV2765={schema:'cdq-rpc-timing-v2765',id:traceId};try{runner[name](...args);}finally{window.cdqRpcDispatchTraceV2765=previous;}}catch(error){reject(error);}
        });
        const options={write:/^(?:enregistrer|sauvegarder|creer|supprimer|renommer|deplacer|copier|dupliquer|envoyer|restaurer|retirer|ajouter|modifier|definir|cdq(?:Enregistrer|Creer|Supprimer|Restaurer|Renommer|Deplacer|Dupliquer|Envoyer|Retirer|Ajouter|Modifier|Inventory(?:Create|Move|Save|Set|Delete)))/i.test(name)};
        // The engine multiplexes reads and writes through one RPC name.
        // Treat an actual save/delete as a write, and receipt polling as
        // background work, so polling cannot occupy every foreground slot.
        if(name==='cdqReportEngineV2754'){
          const action=String(args[0]||''),payload=args[1]||{};
          options.write=['save','delete','restore','importIndex','editAcquire','editRenew','editRelease'].includes(action)||action==='list'&&payload.repair===true||action==='status'&&payload.restore===true;
          // Repair remains a mutation (no cancellation or coalescing), but it
          // must not consume the slot reserved for a technician's next click.
          options.maintenance=action==='list'&&payload.repair===true;
          if(action==='status'&&!options.write){options.kind='background';options.confirmation=true;}
          if(action==='readMany'){options.kind='background';options.readKey=JSON.stringify(['report-read-many',String(payload.clientId||''),String(payload.destinationId||''),(payload.reports||[]).map(item=>[String(item.reportId||''),String(item.fileId||'')])]);}
        }
        if(/^(?:actualiserContenuClient|cdqStartupMaintenanceV2686)$/.test(name))options.kind='background';
        options.traceId=traceId;options.label=label;options.signal=signal;
        if(name==='obtenirContenuDossierParesseux')options.readKey=JSON.stringify(['folder',String(args[0]),String(args[1])]);
        if(/^(?:obtenirPdfLecteurCDQV2520|cdqReadPdfDirectV20261114|obtenirChunkDocumentPdfCDQ|obtenirMetaDocumentPdfCDQ)$/.test(name))options.readKey=JSON.stringify(['pdf',String(args[0])]);
        options.interactive=interactiveRead&&name==='obtenirMetaFichier'||/^(?:obtenirContenuClientOptimise|obtenirContenuDossierParesseux|obtenirDiagnosticApplication|obtenirPdfLecteurCDQV2520|cdqReadPdfDirectV20261114|obtenirChunkDocumentPdfCDQ|obtenirMetaDocumentPdfCDQ|obtenirDestinataireClientV2553|verifierEnvoiSelectionRecentV2553)$/.test(name)||name==='cdqReportEngineV2754'&&['read','portalLink'].includes(String(args[0]));
        const clientBound=interactiveRead&&name==='obtenirMetaFichier'||/^(?:obtenirContenuClientOptimise|obtenirContenuDossierParesseux|obtenirChunkDocumentPdfCDQ|obtenirPdfLecteurCDQV2520|cdqReadPdfDirectV20261114|obtenirMetaDocumentPdfCDQ|obtenirDestinataireClientV2553|verifierEnvoiSelectionRecentV2553)$/.test(name)||name==='cdqReportEngineV2754'&&['read','readMany'].includes(String(args[0]));
        if(clientBound){const selected=typeof compagnieSelectionnee==='undefined'?'':String(compagnieSelectionnee);options.valid=()=>selected===(typeof compagnieSelectionnee==='undefined'?'':String(compagnieSelectionnee));}
        budget.run(send,options).then(values=>{if(typeof ok==='function')ok(...values);},error=>{
          const values=error?.rpcValues||(hasValue?[error,value]:[error]);
          if(typeof fail==='function')fail(...values);else report(values[0]);
        }).catch(report);
      };
    }});return proxy;
  }
  Object.assign(wrapped,original);wrapped.cdqBudgetV2751=true;wrapped.cdqInteractiveReadV2893=true;wrapped.cdqReadQueueCancellationV2792=true;wrapped.cdqReadTransportTimeoutV2792=90000;return wrapped;
}

function installStartupPerformanceV2751(window,document){
  if(window.cdqStartupPerformanceV2751)return;
  let accessEpoch=0;
  const owner=()=>String(typeof utilisateurCourantEmail!=='undefined'?utilisateurCourantEmail:'').trim().toLowerCase()+'|'+String(typeof utilisateurCourantRole!=='undefined'?utilisateurCourantRole:'')+'|'+accessEpoch;
  const traceRows=[],traceStarts=new Map(),clock=()=>performance.now();
  const trace=(id,phase,method)=>{if(phase==='queued')traceStarts.set(id,clock());traceRows.push({id,phase,method,elapsedMs:Math.round(clock()-(traceStarts.get(id)??clock()))});if(traceRows.length>90)traceRows.shift();if(phase==='settled')traceStarts.delete(id);};
  window.cdqRpcQueueTimingV2765={snapshot:()=>({schema:'cdq-rpc-queue-v2765',events:traceRows.slice(),pending:traceStarts.size})};
  const budget=createRpcBudgetV2751({context:owner,trace});window.cdqRpcBudgetV2751=budget;
  const report=error=>{if(typeof window.afficherErreur==='function')window.afficherErreur(error);};
  function lazy(key,url,aliases){let facade;
    const current=()=>window[key]!==facade?window[key]:null;
    const route=key==='cdqInventoryModernV2592'?'inventory':'invoices';
    const failed=error=>{if(document.documentElement.dataset.cdqWorkspace===route)window.cdqWorkspaceV2638?.navigate?.('');report(error);};
    facade=createLazyPageV2751({owner,current,report:failed,load:()=>new Promise((resolve,reject)=>{
      const script=document.createElement('script');script.src=url;
      // Existing scripts install their guarded API synchronously after DOM ready.
      script.onload=()=>{if(!current()){window[key]=facade;script.remove();reject(Error('Section indisponible. Réessayez.'));return;}resolve();};
      script.onerror=()=>{window[key]=facade;script.remove();reject(Error('Impossible de charger cette section. Réessayez.'));};
      document.head.appendChild(script);
    })});
    window[key]=facade;for(const [alias,method]of Object.entries(aliases))window[alias]=(...args)=>facade[method](...args);
  }
  lazy('cdqInventoryModernV2592','./inventory-modern-v2592.js',{ouvrirInventaireCDQ:'open'});
  lazy('cdqFacturesV2590','./invoice-ui-v2590.js',{ouvrirFacturesCDQ:'open',fermerFacturesCDQ:'close'});
  // Check for saved work after the home screen is available. Never open
  // the invoice page, load photos, or create an empty database here.
  let invoiceTimer=0;
  async function resumeInvoices(){
    const facade=window.cdqFacturesV2590,db=window.indexedDB,session=owner(),email=session.split('|')[0];
    const live=()=>facade?.cdqLazyV2751&&facade===window.cdqFacturesV2590&&session===owner()&&
      window.cdqDriveEntryV2632?.canRead()===true&&typeof cdqAccessState!=='undefined'&&cdqAccessState==='ready'&&
      typeof utilisateurCourantRole!=='undefined'&&['admin','technicien'].includes(utilisateurCourantRole);
    if(!email||!db||!live())return;
    const name='cdq-invoice-outbox-3007';
    if(db.databases&&!(await db.databases()).some(item=>item.name===name))return;
    if(!live())return;
    const open=db.open(name);
    open.onupgradeneeded=()=>open.transaction.abort();
    open.onsuccess=()=>{
      const connection=open.result;
      try{
        if(!live()||connection.version!==1||!connection.objectStoreNames.contains('jobs'))return;
        const jobs=connection.transaction('jobs','readonly').objectStore('jobs');
        const pending=jobs.index('account').count(email);
        pending.onsuccess=()=>{if(pending.result&&live())void facade.ensure().catch(()=>{});};
      }finally{connection.close()}
    };
  }
  function scheduleInvoices(){
    clearTimeout(invoiceTimer);
    if(window.cdqFacturesV2590?.cdqLazyV2751)invoiceTimer=setTimeout(()=>resumeInvoices().catch(()=>{}),900);
  }
  window.addEventListener('cdq:drive-ready-v2632',scheduleInvoices);
  window.addEventListener('cdq:access-ready',scheduleInvoices);
  scheduleInvoices();

  function installRpc(){const original=window.cdqApiRun;if(typeof original!=='function'||original.cdqBudgetV2751)return;
    window.cdqApiRun=wrapRpcRunnerV2751(original,budget,{report});
  }
  // All inline guards install before this deferred module. Keep their checks
  // inside the dispatch operation, including while a request was queued.
  installRpc();
  const clearClients=()=>{accessEpoch++;window.cdqClientsReadyV2658=null;delete document.documentElement.dataset.cdqClientsOwnerV2658;};
  window.addEventListener('cdq:access-state-v2527',event=>{if(event.detail!=='ready')clearClients();});
  window.addEventListener('cdq:drive-cleared-v2632',clearClients);
  window.cdqStartupPerformanceV2751={budget,waitForHomeClients:()=>waitForHomeClientsV2751({allowed:()=>window.cdqDriveEntryV2632?.canRead()===true,
    owner:()=>owner().split('|')[0],promise:()=>window.cdqClientsReadyV2658,loadedOwner:()=>String(document.documentElement.dataset.cdqClientsOwnerV2658||'').trim().toLowerCase()})};
}

installStartupPerformanceV2751(window,document);
})();
